import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import pg from 'pg';
import { WebSocket, WebSocketServer } from 'ws';
import { HttpError, hostAction, member, newRoom, snapshot, text, vote } from './room.ts';
import type { Room } from './room.ts';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// One locked JSONB row per room keeps the demo's entire transition atomic.
await db.query(`
  CREATE TABLE IF NOT EXISTS guests (id uuid PRIMARY KEY, token_hash text NOT NULL UNIQUE);
  CREATE TABLE IF NOT EXISTS rooms (id uuid PRIMARY KEY, code text NOT NULL UNIQUE, state jsonb NOT NULL);
`);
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
async function authenticate(header?: string) {
  const token = /^Bearer ([\w-]+)$/.exec(header ?? '')?.[1];
  if (token) {
    const { rows } = await db.query<{id: string}>('SELECT id FROM guests WHERE token_hash=$1', [hash(token)]);
    if (rows[0]) return rows[0].id;
  }
  throw new HttpError(401, 'Guest token required');
}
async function findRoom(id: string) {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) throw new HttpError(404, 'Room not found');
  const { rows } = await db.query<{state: Room}>('SELECT state FROM rooms WHERE id=$1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Room not found');
  return rows[0].state;
}
async function mutate(key: 'code' | 'id', value: string, change: (room: Room) => void) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const {rows} = await client.query<{state: Room}>(
      `SELECT state FROM rooms WHERE ${key === 'code' ? 'code' : 'id::text'}=$1 FOR UPDATE`, [value]);
    if (!rows[0]) throw new HttpError(404, 'Room not found');
    const room = rows[0].state;
    change(room);
    await client.query('UPDATE rooms SET state=$1 WHERE id=$2', [room, room.id]);
    await client.query('COMMIT');
    notify(room.id);
    return room;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

app.get('/healthz', async (_req, res) => {
  try { await db.query('SELECT 1'); res.json({ready: true}); }
  catch (error) { console.error('Readiness check failed', error); res.status(503).json({ready: false}); }
});
app.post('/guests', async (_req, res) => {
  const token = randomBytes(32).toString('base64url');
  const id = randomUUID();
  await db.query('INSERT INTO guests VALUES ($1,$2)', [id, hash(token)]);
  res.status(201).json({id, token});
});
app.use('/rooms', async (req, res, next) => { res.locals.user = await authenticate(req.headers.authorization); next(); });
app.post('/rooms', async (req, res) => {
  const name = text(req.body?.displayName, 'displayName', 50);
  for (;;) {
    const room = newRoom(res.locals.user, name, randomBytes(4).toString('hex').toUpperCase(), req.body.decisionMode);
    const inserted = await db.query('INSERT INTO rooms VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING', [room.id, room.code, room]);
    if (inserted.rowCount) { res.status(201).json(snapshot(room, res.locals.user)); return; }
  }
});
app.post('/rooms/join', async (req, res) => {
  const name = text(req.body?.displayName, 'displayName', 50);
  const code = text(req.body?.code, 'code', 8).toUpperCase();
  const user = res.locals.user;
  const room = await mutate('code', code, r => {
    if (r.roster.some(p => p.id === user)) return;
    if (r.phase !== 'lobby') throw new HttpError(409, 'Roster locked');
    r.roster.push({ id: user, displayName: name, role: 'guest' });
  });
  res.json(snapshot(room, user));
});
app.get('/rooms/:id', async (req, res) => res.json(snapshot(await findRoom(req.params.id), res.locals.user)));
for (const action of ['start', 'prompt', 'publish', 'cancel']) {
  app.post(`/rooms/:id/${action}`, async (req, res) => {
    const room = await mutate('id', req.params.id, r => hostAction(r, res.locals.user, action, req.body?.text));
    res.json(snapshot(room, res.locals.user));
  });
}
app.put('/rooms/:id/votes/:optionId', async (req, res) => {
  const room = await mutate('id', req.params.id, r =>
    vote(r, res.locals.user, req.params.optionId, req.body?.accepted, req.body?.reason));
  res.json(snapshot(room, res.locals.user));
});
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
    member(await findRoom(id), await authenticate(req.headers.authorization));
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
