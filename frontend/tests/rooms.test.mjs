import assert from 'node:assert/strict';
import test from 'node:test';
import { startRoomFeed } from '../src/room/feed.ts';
import { subscribeToRoomSocket } from '../src/room/socket.ts';

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('a late GET cannot publish a previous seat or start a socket after cleanup', async () => {
  const slow = Promise.withResolvers();
  const seen = [];
  const old = startRoomFeed({
    get: () => slow.promise,
    subscribe: () => assert.fail('old socket opened'),
  }, 'room', (room) => seen.push(room), assert.fail);
  old.stop();
  const current = startRoomFeed({
    get: async () => ({ roster: ['current-seat'] }),
    subscribe: () => () => {},
  }, 'room', (room) => seen.push(room), assert.fail);
  slow.resolve({ roster: ['previous-seat'], draft: ['host only'] });
  await settle();
  assert.deepEqual(seen, [{ roster: ['current-seat'] }]);
  current.stop();
});

test('late action errors and queued events from a departed room do not affect its successor', async () => {
  const change = Promise.withResolvers();
  const socketRead = Promise.withResolvers();
  const snapshots = [];
  let gets = 0, closed = 0, notify;
  const feed = startRoomFeed({
    get: async () => ++gets === 1 ? 'before' : socketRead.promise,
    subscribe: (_, refresh) => { notify = refresh; return () => closed++; },
  }, 'room', (snapshot) => snapshots.push(snapshot), assert.fail);
  await settle();
  const action = feed.run(() => change.promise);
  notify();
  feed.stop();
  notify();
  socketRead.reject(Object.assign(new Error('late GET'), { status: 401 }));
  change.reject(Object.assign(new Error('late action'), { status: 401 }));
  await assert.rejects(action, /no longer active/);
  await settle();
  assert.deepEqual(snapshots, ['before']);
  assert.equal(closed, 1);
  assert.equal(gets, 2);
});

test('an older live GET cannot overwrite a newer room and loss of membership stops the feed', async () => {
  const old = Promise.withResolvers();
  const forbidden = Object.assign(new Error('No seat'), { status: 403 });
  const snapshots = [], errors = [];
  let closed = 0, notify;
  const reads = [() => 'first', () => old.promise, () => 'newest', () => { throw forbidden; }];
  const feed = startRoomFeed({
    get: async () => reads.shift()(),
    subscribe: (_, refresh) => { notify = refresh; return () => closed++; },
  }, 'room', (snapshot) => snapshots.push(snapshot), (err) => errors.push(err));
  await settle();
  const stale = notify();
  await notify();
  old.resolve('stale');
  await stale;
  await notify();
  await notify();
  feed.stop();
  assert.deepEqual(snapshots, ['first', 'newest']);
  assert.deepEqual(errors, [forbidden]);
  assert.equal(closed, 1);
});

test('cleanup closes a socket whose native cookie lookup was still pending', async () => {
  const pending = Promise.withResolvers();
  let closed = 0;
  const stop = subscribeToRoomSocket(() => pending.promise, assert.fail, assert.fail);
  stop();
  const socket = { close() { closed++; } };
  pending.resolve(socket);
  await settle();
  assert.equal(closed, 1);
  assert.equal(socket.onopen, undefined);
});

test('a transient refresh failure can recover; an action 401 closes the feed and reports expiry once', async () => {
  const offline = Object.assign(new Error('Offline'), { status: 0 });
  const expired = Object.assign(new Error('Session ended'), { status: 401 });
  let notify, closed = 0;
  const events = [];
  const reads = [() => 'first', () => { throw offline; }, () => 'reconnected'];
  const feed = startRoomFeed({
    get: async () => reads.shift()(),
    subscribe: (_, refresh) => { notify = refresh; return () => closed++; },
  }, 'room', (snapshot) => events.push(snapshot), (err) => events.push(err));
  await settle();
  await notify();
  await notify();
  assert.equal(closed, 0);
  await assert.rejects(feed.run(async () => { throw expired; }), expired);
  await notify();
  feed.stop();
  assert.deepEqual(events, ['first', offline, 'reconnected', expired]);
  assert.equal(closed, 1);
});

test('socket refreshes on open and room.updated; cleanup prevents late reconnects or notifications', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sockets = [];
  let changes = 0;
  const stop = subscribeToRoomSocket(async () => {
    const ws = { close() {} };
    sockets.push(ws);
    return ws;
  }, () => changes++, assert.fail);
  await settle();
  const [ws] = sockets;
  ws.onopen();
  ws.onmessage({ data: '{"type":"other"}' });
  ws.onmessage({ data: '{' });
  ws.onmessage({ data: '{"type":"room.updated"}' });
  assert.equal(changes, 2);
  ws.onclose({ code: 1006 });
  t.mock.timers.tick(1000);
  await settle();
  assert.equal(sockets.length, 2);
  sockets[1].onopen();
  const message = sockets[1].onmessage;
  sockets[1].onclose({ code: 1006 });
  const before = changes;
  stop();
  message({ data: '{"type":"room.updated"}' });
  t.mock.timers.tick(30000);
  await settle();
  assert.equal(sockets.length, 2);
  assert.equal(changes, before);
});

test('a session-expiry socket close is terminal, not a reconnect loop', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let opens = 0;
  const ws = { close() {} }, failures = [];
  const stop = subscribeToRoomSocket(async () => { opens++; return ws; }, assert.fail, (expired) => failures.push(expired));
  await settle();
  ws.onclose({ code: 1008 });
  t.mock.timers.tick(30000);
  await settle();
  assert.equal(opens, 1);
  assert.deepEqual(failures, [true]);
  stop();
});

test('unmount closes a connected socket and invalidates already queued callbacks', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let closed = 0, opens = 0;
  const ws = { close() { closed++; } };
  const stop = subscribeToRoomSocket(async () => { opens++; return ws; }, assert.fail, assert.fail);
  await settle();
  const { onopen, onmessage, onclose } = ws;
  stop();
  stop();
  onopen();
  onmessage({ data: '{"type":"room.updated"}' });
  onclose({ code: 1006 });
  t.mock.timers.tick(30000);
  await settle();
  assert.equal(closed, 1);
  assert.equal(opens, 1);
});
