import { randomBytes } from "node:crypto";
import { Router } from "express";
import { authenticate, checkOrigin } from "../auth.ts";
import { findRoom, insertRoom, updateRoom } from "../db/rooms.ts";
import {
	cancelRoom,
	joinRoom,
	newRoom,
	promptRoom,
	publishDraft,
	startRoom,
	type Room,
} from "../rooms/room.ts";
import { snapshot } from "../rooms/snapshot.ts";
import { recordVote } from "../rooms/voting.ts";
import { requireText } from "../validation.ts";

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
		res.locals.playerId = (await authenticate(req.headers)).playerId;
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

	router.post("/:id/prompt", async (req, res) => {
		const playerId = res.locals.playerId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			promptRoom(room, playerId, req.body?.text),
		);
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
