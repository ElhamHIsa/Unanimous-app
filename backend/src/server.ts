import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { HttpError, createRoom, getRoom, hostAction, joinRoom, member, snapshot, text, vote } from './room.ts';
// Shared pool (also loads .env), the models, and the CRUD API on the same tables
import db from '../db.js';
import transaction from '../transaction.js';
import Users from '../models/user.js';
import GuestSessions from '../models/guestSession.js';
import apiRoutes from '../routes/index.js';
import apiErrors from '../middleware/errors.js';

const app = express();
app.use(express.json({limit: '8kb'}));
app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const server = createServer(app);
const sockets = new WebSocketServer({noServer: true, maxPayload: 1024});
const subscriptions = new Map<WebSocket, string>();
function notify(id: string) {
  for (const [ws, room] of subscriptions) {
    if (room === id && ws.readyState === WebSocket.OPEN) ws.send('{"type":"room.updated"}');
  }
}
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
async function authenticate(header?: string): Promise<string> {
  const token = /^Bearer ([\w-]+)$/.exec(header ?? '')?.[1];
  const user = token && await GuestSessions.findUserId(hash(token));
  if (user) return user;
  throw new HttpError(401, 'Guest token required');
}

app.get('/healthz', async (_req, res) => {
  try { await db.query('SELECT 1'); res.json({ready: true}); }
  catch (error) { console.error('Readiness check failed', error); res.status(503).json({ready: false}); }
});
// A guest is an anonymous user plus a session token; only the token's hash is stored
app.post('/guests', async (_req, res) => {
  const token = randomBytes(32).toString('base64url');
  const id: string = await transaction(async tx => {
    const user = await Users.create({ isAnonymous: true }, tx);
    await GuestSessions.create({ tokenHash: hash(token), userId: user.id }, tx);
    return user.id;
  });
  res.status(201).json({id, token});
});
app.use('/rooms', async (req, res, next) => { res.locals.user = await authenticate(req.headers.authorization); next(); });
app.post('/rooms', async (req, res) => {
  const name = text(req.body?.displayName, 'displayName', 50);
  const room = await createRoom(res.locals.user, name, req.body.decisionMode);
  res.status(201).json(snapshot(room, res.locals.user));
});
app.post('/rooms/join', async (req, res) => {
  const name = text(req.body?.displayName, 'displayName', 50);
  const code = text(req.body?.code, 'code', 8).toUpperCase();
  const room = await joinRoom(res.locals.user, code, name);
  notify(room.id);
  res.json(snapshot(room, res.locals.user));
});
app.get('/rooms/:id', async (req, res) => res.json(snapshot(await getRoom(req.params.id), res.locals.user)));
for (const action of ['start', 'prompt', 'publish', 'cancel']) {
  app.post(`/rooms/:id/${action}`, async (req, res) => {
    const room = await hostAction(req.params.id, res.locals.user, action, req.body?.text);
    notify(room.id);
    res.json(snapshot(room, res.locals.user));
  });
}
app.put('/rooms/:id/votes/:optionId', async (req, res) => {
  const room = await vote(req.params.id, res.locals.user, req.params.optionId, req.body?.accepted, req.body?.reason);
  notify(room.id);
  res.json(snapshot(room, res.locals.user));
});
// CRUD API (see README): its own 404 and error handling, scoped to /api
app.use('/api', apiRoutes, apiErrors.errorHandler);
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err instanceof HttpError ? err.status : err.status === 400 || err.status === 413 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({error: err instanceof HttpError ? err.message : status === 500 ? 'Internal error' : 'Invalid request body'});
};
app.use(errors);
server.on('upgrade', async (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  try {
    const id = /^\/rooms\/([^/]+)\/events$/.exec(req.url ?? '')?.[1];
    if (!id) throw new HttpError(404, 'Unknown subscription');
    member(await getRoom(id), await authenticate(req.headers.authorization));
    sockets.handleUpgrade(req, socket, head, ws => {
      subscriptions.set(ws, id);
      ws.on('error', () => ws.terminate());
      ws.on('close', () => subscriptions.delete(ws));
    });
  } catch (error) {
    if (!(error instanceof HttpError)) console.error(error);
    socket.end(`HTTP/1.1 ${error instanceof HttpError ? error.status : 500} Upgrade rejected\r\nConnection: close\r\n\r\n`);
  }
});
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => {
  const address = server.address();
  if (address && typeof address !== 'string') console.log(`Listening on port ${address.port}`);
});
