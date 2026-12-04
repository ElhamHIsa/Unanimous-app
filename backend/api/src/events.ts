import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { authenticate } from './auth.ts';
import { findRoom } from './db/rooms.ts';
import { HttpError } from './errors.ts';
import { requireMember } from './rooms/room.ts';

export function attachRoomEvents(server: Server) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const subscriptions = new Map<WebSocket, string>();

  server.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    try {
      const roomId = /^\/rooms\/([^/]+)\/events$/.exec(req.url ?? '')?.[1];
      if (!roomId) throw new HttpError(404, 'Unknown subscription');
      const room = await findRoom(roomId);
      const guestId = await authenticate(req.headers.authorization);
      requireMember(room, guestId);

      sockets.handleUpgrade(req, socket, head, ws => {
        subscriptions.set(ws, roomId);
        ws.on('error', () => ws.terminate());
        ws.on('close', () => subscriptions.delete(ws));
      });
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error);
      const status = error instanceof HttpError ? error.status : 500;
      socket.end(`HTTP/1.1 ${status} Upgrade rejected\r\nConnection: close\r\n\r\n`);
    }
  });

  return function notify(roomId: string) {
    for (const [ws, subscribedRoomId] of subscriptions) {
      if (subscribedRoomId === roomId && ws.readyState === WebSocket.OPEN) {
        ws.send('{"type":"room.updated"}');
      }
    }
  };
}
