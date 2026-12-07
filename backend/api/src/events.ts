import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { authenticate, checkOrigin } from "./auth.ts";
import { db } from "./db/database.ts";
import { findRoom } from "./db/rooms.ts";
import { HttpError } from "./errors.ts";
import { requireMember } from "./rooms/room.ts";

export function attachRoomEvents(server: Server) {
	const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
	const subscriptions = new Map<WebSocket, { roomId: string; sessionId: string }>();

	server.on("upgrade", async (req, socket, head) => {
		socket.on("error", () => socket.destroy());
		try {
			const roomId = /^\/rooms\/([^/]+)\/events$/.exec(
				req.url ?? "",
			)?.[1];
			if (!roomId) throw new HttpError(404, "Unknown subscription");
			checkOrigin(req.headers.origin);
			const { playerId, sessionId, expiresAt } = await authenticate(req.headers);
			requireMember(await findRoom(roomId), playerId);

			sockets.handleUpgrade(req, socket, head, (ws) => {
				subscriptions.set(ws, { roomId, sessionId });
				const expiry = setTimeout(() => ws.close(1008, "Session expired"), Math.max(0, expiresAt.getTime() - Date.now()));
				ws.on("error", () => ws.terminate());
				ws.on("close", () => {
					clearTimeout(expiry);
					subscriptions.delete(ws);
				});
			});
		} catch (error) {
			if (!(error instanceof HttpError)) console.error(error);
			const status = error instanceof HttpError ? error.status : 500;
			socket.end(
				`HTTP/1.1 ${status} Upgrade rejected\r\nConnection: close\r\n\r\n`,
			);
		}
	});

	return async function notify(roomId: string) {
		const targets = [...subscriptions].filter(([, sub]) => sub.roomId === roomId);
		if (!targets.length) return;
		try {
			const { rows } = await db.query<{ id: string }>(
				`SELECT id FROM session WHERE id = ANY($1::text[]) AND "expiresAt" > now()`,
				[targets.map(([, sub]) => sub.sessionId)],
			);
			const active = new Set(rows.map(({ id }) => id));
			for (const [ws, sub] of targets) {
				if (ws.readyState !== WebSocket.OPEN) continue;
				if (active.has(sub.sessionId)) ws.send('{"type":"room.updated"}');
				else ws.close(1008, "Session ended");
			}
		} catch (error) {
			console.error("Could not verify room subscriptions", error);
			for (const [ws] of targets) ws.close(1011, "Session check unavailable");
		}
	};
}
