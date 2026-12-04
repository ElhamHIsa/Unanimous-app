import { randomBytes } from "node:crypto";
import { Router } from "express";
import { authenticate } from "../auth.ts";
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
		res.locals.guestId = await authenticate(req.headers.authorization);
		next();
	});

	router.post("/", async (req, res) => {
		const guestId = res.locals.guestId;
		const displayName = requireText(
			req.body?.displayName,
			"displayName",
			50,
		);
		let room: Room;
		do {
			const code = randomBytes(4).toString("hex").toUpperCase();
			room = newRoom(guestId, displayName, code, req.body.decisionMode);
		} while (!(await insertRoom(room)));
		res.status(201).json(snapshot(room, guestId));
	});

	router.post("/join", async (req, res) => {
		const guestId = res.locals.guestId;
		const displayName = requireText(
			req.body?.displayName,
			"displayName",
			50,
		);
		const code = requireText(req.body?.code, "code", 8).toUpperCase();
		const room = await updateAndNotify("code", code, (room) =>
			joinRoom(room, guestId, displayName),
		);
		res.json(snapshot(room, guestId));
	});

	router.get("/:id", async (req, res) => {
		const room = await findRoom(req.params.id);
		res.json(snapshot(room, res.locals.guestId));
	});

	router.post("/:id/start", async (req, res) => {
		const guestId = res.locals.guestId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			startRoom(room, guestId),
		);
		res.json(snapshot(room, guestId));
	});

	router.post("/:id/prompt", async (req, res) => {
		const guestId = res.locals.guestId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			promptRoom(room, guestId, req.body?.text),
		);
		res.json(snapshot(room, guestId));
	});

	router.post("/:id/publish", async (req, res) => {
		const guestId = res.locals.guestId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			publishDraft(room, guestId),
		);
		res.json(snapshot(room, guestId));
	});

	router.post("/:id/cancel", async (req, res) => {
		const guestId = res.locals.guestId;
		const room = await updateAndNotify("id", req.params.id, (room) =>
			cancelRoom(room, guestId),
		);
		res.json(snapshot(room, guestId));
	});

	router.put("/:id/votes/:optionId", async (req, res) => {
		const guestId = res.locals.guestId;
		const room = await updateAndNotify("id", req.params.id, (room) => {
			recordVote(
				room,
				guestId,
				req.params.optionId,
				req.body?.accepted,
				req.body?.reason,
			);
		});
		res.json(snapshot(room, guestId));
	});

	return router;
}
