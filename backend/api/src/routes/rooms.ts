import { randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { authenticate, checkOrigin } from "../auth.ts";
import { findRoom, insertRoom, listPlayerRooms, updateRoom } from "../db/rooms.ts";
import {
	assertCanPrompt,
	cancelRoom,
	joinRoom,
	newRoom,
	postMessage,
	promptRoom,
	publishDraft,
	startRoom,
	type Room,
} from "../rooms/room.ts";
import { snapshot } from "../rooms/snapshot.ts";
import { claimRetry, finishRetry, retryGuidance } from "../rooms/retry.ts";
import { recordVote } from "../rooms/voting.ts";
import type { Near } from "../services/ai_retrieval_service.ts";
import { planIdeas } from "../services/planner.ts";
import { HttpError } from "../errors.ts";
import { requireText } from "../validation.ts";

// The host's location, if their phone shared it. Optional; anything malformed is ignored.
function parseNear(value: unknown): Near | undefined {
	const near = value as { latitude?: unknown; longitude?: unknown } | null;
	const { latitude, longitude } = near ?? {};
	if (typeof latitude !== "number" || typeof longitude !== "number") return undefined;
	if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
	return { latitude, longitude };
}

function planningContext(room: Room, near: unknown) {
	return {
		conversation: room.conversation ?? [],
		previousIdeas: room.draft.map(({ title, details }) => ({ title, details })),
		near: parseNear(near), // per request only; never stored
	};
}

const plannerFailure = () => new HttpError(502, "The planning assistant couldn't come up with ideas. Try again.");

export function createRoomRoutes(notify: (roomId: string) => void) {
	const router = Router();

	async function updateAndNotify(
		key: "code" | "id",
		value: string,
		change: (room: Room) => void,
	) {
		const room = await updateRoom(key, value, change);
		notify(room.id);
		return room;
	}

	router.use(async (req, res, next) => {
		checkOrigin(req.headers.origin);
		const { playerId, isAnonymous } = await authenticate(req.headers);
		res.locals.playerId = playerId;
		res.locals.isAnonymous = isAnonymous;
		next();
	});

	router.post("/", async (req, res) => {
		const playerId = res.locals.playerId;
		const displayName = requireText(
			req.body?.displayName,
			"displayName",
			50,
		);
		let room: Room;
		do {
			const code = randomBytes(4).toString("hex").toUpperCase();
			room = newRoom(playerId, displayName, code, req.body.decisionMode);
		} while (!(await insertRoom(room)));
		res.status(201).json(snapshot(room, playerId));
	});

	router.post("/join", async (req, res) => {
		const playerId = res.locals.playerId;
		const displayName = requireText(
			req.body?.displayName,
			"displayName",
			50,
		);
		const code = requireText(req.body?.code, "code", 8).toUpperCase();
		const room = await updateAndNotify("code", code, (room) =>
			joinRoom(room, playerId, displayName),
		);
		res.json(snapshot(room, playerId));
	});

	router.get("/mine", async (_req, res) => {
		if (res.locals.isAnonymous) throw new HttpError(403, "An account is required to view recent rooms.");
		res.json(await listPlayerRooms(res.locals.playerId));
	});

	router.get("/:id", async (req, res) => {
		const room = await findRoom(req.params.id);
		res.json(snapshot(room, res.locals.playerId));
	});

	router.post("/:id/start", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			startRoom(room, playerId),
		);
		res.json(snapshot(room, playerId));
	});

	// Body: { text, near?: { latitude, longitude } }. The AI call takes seconds, so it runs
	// before the room row is locked; the result is saved in a short locked update afterwards.
	router.post("/:id/prompt", async (req, res) => {
		const playerId = res.locals.playerId;
		const text = requireText(req.body?.text, "text", 1000);
		const current = await findRoom(req.params.id);
		assertCanPrompt(current, playerId);

		let plan: Awaited<ReturnType<typeof planIdeas>>;
		try {
			plan = await planIdeas({
				prompt: text,
				...planningContext(current, req.body?.near),
			});
		} catch {
			throw plannerFailure();
		}

		const room = await updateAndNotify("id", req.params.id, (room) => {
			if (room.round !== current.round || room.conversation?.length !== current.conversation?.length)
				throw new HttpError(409, "The draft changed. Refresh and try again.");
			promptRoom(room, playerId, text, plan);
		});
		res.json(snapshot(room, playerId));
	});

	router.post("/:id/retry", async (req, res) => {
		const playerId = res.locals.playerId;
		const token = randomUUID();
		const current = await updateRoom("id", req.params.id, (room) => {
			claimRetry(room, playerId, req.body?.round, token);
		});
		if (current.retry?.status !== "generating" || current.retry.claim !== token) {
			res.json(snapshot(current, playerId));
			return;
		}
		notify(current.id);

		const guidance = retryGuidance(current.feedback ?? [], current.round - 1);
		let result = null;
		try {
			const plan = await planIdeas({
				prompt: `Suggest different options for round ${current.round}. The previous vote had no shared choice.`,
				...planningContext(current, req.body?.near),
				constraints: guidance.constraints,
			});
			result = { guidance, plan };
		} catch {
			// A provider/context-limit error is retryable; never log a payload or error body.
		}
		let changed = false;
		const room = await updateRoom("id", current.id, (room) => {
			changed = finishRetry(room, current.round, token, result);
		});
		if (changed) {
			notify(current.id);
			if (!result) throw plannerFailure();
		}
		res.json(snapshot(room, playerId));
	});

	router.post("/:id/publish", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			publishDraft(room, playerId),
		);
		res.json(snapshot(room, playerId));
	});

	router.post("/:id/cancel", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			cancelRoom(room, playerId),
		);
		res.json(snapshot(room, playerId));
	});

	// Room chat. Body: { text } (1-500 characters). Everyone in the room is told to refresh.
	router.post("/:id/messages", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			postMessage(room, playerId, req.body?.text),
		);
		res.status(201).json(snapshot(room, playerId));
	});

	router.put("/:id/votes/:optionId", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) => {
			recordVote(
				room,
				playerId,
				req.params.optionId,
				req.body?.accepted,
				req.body?.reason,
			);
		});
		res.json(snapshot(room, playerId));
	});

	return router;
}
