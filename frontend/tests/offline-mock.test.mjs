import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Node does not resolve Metro's extensionless .ts imports or React Native. Stub
// the platform and the real session transport, never the demo adapters.
registerHooks({
  resolve(specifier, context, next) {
    const parent = context.parentURL ?? '';
    const module = (code) => ({ shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(code)}` });
    if (specifier === 'react-native') return module('export const Platform = {get OS(){return globalThis.demoTestPlatform}}');
    if (specifier === '@/config') return module('export const API_URL = "http://offline.invalid"');
    if (specifier === './session-client') return module('export async function sessionRequest(){throw Error("Unexpected network access")}');
    if (specifier.startsWith('.') && parent.includes('/src/api/')) {
      const url = new URL(`${specifier}.ts`, parent);
      url.search = new URL(parent).search;
      return { shortCircuit: true, url: url.href };
    }
    return next(specifier, context);
  },
});

let boots = 0;
async function boot() {
  const suffix = `?boot=${++boots}`;
  const { mockAuth: auth, demoInboxCode } = await import('../src/api/mock/auth.ts' + suffix);
  const { mockRooms: rooms } = await import('../src/api/mock/rooms.ts' + suffix);
  return { auth, rooms, demoInboxCode };
}

function setup(t, platform = 'web') {
  globalThis.demoTestPlatform = platform;
  const entries = new Map();
  globalThis.window = { localStorage: {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  } };
  const bots = [];
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) =>
    ms >= 1000 ? bots.push(callback) : timer(callback, 0, ...args));
  t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected network request'));
  t.after(() => { delete globalThis.window; delete globalThis.demoTestPlatform; });
  return { entries, bots };
}

const credentials = { email: 'demo@example.invalid', password: 'passphrase-for-this-test', displayName: 'Demo' };
const pending = { status: 'verificationPending', email: credentials.email };
async function createVerifiedAccount({ auth, demoInboxCode }) {
  await auth.signUp(credentials);
  await auth.verifyEmail(credentials.email, demoInboxCode(credentials.email));
  await auth.logIn(credentials);
}

test('guest signup preserves the voting seat, history and votes across a browser restart', async t => {
  const { entries, bots } = setup(t);
  const { auth, rooms, demoInboxCode } = await boot();
  await auth.continueAsGuest();
  const guest = await auth.restore();
  assert.notEqual(guest.user.id, guest.playerId);
  const room = await rooms.create({ displayName: 'Host', decisionMode: 'majority' });
  await assert.rejects(rooms.listMine(), { status: 403 });
  let changes = 0;
  const cleanup = rooms.subscribe(room.id, () => changes++, assert.fail);
  bots.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(changes, 1);
  cleanup();
  await rooms.start(room.id);
  await rooms.prompt(room.id, 'Dinner?');
  const { options } = await rooms.publish(room.id);
  assert.deepEqual(await auth.signUp(credentials), pending);
  assert.deepEqual(await auth.restore(), guest);
  assert.deepEqual(await auth.signUp(credentials), pending);
  await assert.rejects(auth.signUp({ ...credentials, email: 'different@example.invalid' }), { code: 'GUEST_UPGRADE_PENDING' });
  await rooms.vote(room.id, options[0].id, { accepted: true });
  assert.equal(changes, 1);
  const original = demoInboxCode(credentials.email);
  const resumed = await boot();
  assert.deepEqual(await resumed.auth.logIn(credentials), pending);
  await resumed.auth.resendVerification(credentials.email);
  const latest = resumed.demoInboxCode(credentials.email);
  assert.notEqual(latest, original);
  await assert.rejects(resumed.auth.verifyEmail(credentials.email, original), { code: 'INVALID_OTP' });
  await resumed.auth.verifyEmail(credentials.email, latest);
  await assert.rejects(resumed.auth.verifyEmail(credentials.email, latest), { code: 'INVALID_OTP' });
  assert.deepEqual(await resumed.auth.restore(), guest);
  assert.deepEqual(await resumed.auth.logIn(credentials), { status: 'signedIn' });
  const upgraded = await auth.restore();
  assert.equal(upgraded.playerId, guest.playerId);
  assert.notEqual(upgraded.sessionId, guest.sessionId);
  assert.notEqual(upgraded.user.id, guest.user.id);
  assert.ok(!JSON.stringify([...entries]).includes(credentials.password));
  const restarted = await boot();
  assert.deepEqual(await restarted.auth.restore(), upgraded);
  const snapshot = await restarted.rooms.get(room.id);
  assert.deepEqual(snapshot.ownVotes, [{ option: options[0].id, accepted: true }]);
  assert.equal(snapshot.roster.find(p => p.role === 'host').id, guest.playerId);
  assert.equal((await restarted.rooms.listMine())[0].id, room.id);
});

test('a returning host gets one private draft per failed round without starting another vote', async t => {
  setup(t);
  const { auth, rooms } = await boot();
  await auth.continueAsGuest();
  const { id } = await rooms.create({ displayName: 'Host', decisionMode: 'unanimous' });
  await rooms.start(id);
  await rooms.prompt(id, 'A low-cost evening');
  const secret = 'My uniquely identifiable reason';
  for (const round of [1, 2]) {
    const ballot = await rooms.publish(id);
    for (const [i, option] of ballot.options.entries()) {
      await rooms.vote(id, option.id, { accepted: false, reason: round === 1 && i === 0 ? secret : undefined });
    }
    const resumed = (await boot()).rooms;
    const pending = await resumed.get(id);
    assert.equal(pending.retryStatus, 'pending');
    assert.equal(pending.conversation.at(-1).published, true);
    assert.deepEqual(pending.conversation.at(-1).ideas, ballot.options.map(({ title, details }) => ({ title, details })));
    await assert.rejects(resumed.retry(id, round), { status: 409 });
    const [fresh, duplicate] = await Promise.all([resumed.retry(id, round + 1), resumed.retry(id, round + 1)]);
    assert.deepEqual(duplicate, fresh);
    assert.equal(fresh.phase, 'prompting');
    assert.equal(fresh.conversation[0].text, 'A low-cost evening');
    assert.equal(fresh.conversation.length, round + 1);
    assert.equal(fresh.conversation.at(-1).text, undefined);
    assert.equal(fresh.retryStatus, null);
    assert.ok(fresh.draft.length && !fresh.options.length);
    assert.ok(!JSON.stringify(fresh).includes(secret));
    assert.equal(fresh.conversation.at(-1).reply.includes('No one shared a reason'), round === 2);
  }
});

test('failed login and duplicate signup keep the guest; account login does not merge rooms', async t => {
  setup(t);
  const client = await boot();
  const { auth, rooms } = client;
  await createVerifiedAccount(client);
  const account = await auth.restore();
  await auth.signOut();
  await auth.continueAsGuest();
  const guest = await auth.restore();
  const room = await rooms.join({ code: 'DEMO', displayName: 'Guest' });
  assert.equal(room.roster.length, 3);
  await assert.rejects(auth.logIn({ ...credentials, password: 'incorrect' }), { status: 401 });
  assert.deepEqual(await auth.signUp(credentials), pending);
  assert.deepEqual(await auth.restore(), guest);
  await auth.logIn(credentials);
  assert.equal((await auth.restore()).playerId, account.playerId);
  assert.deepEqual(await rooms.listMine(), []);
  await assert.rejects(rooms.get(room.id), { status: 403 });
  await auth.signOut();
  assert.equal(await (await boot()).auth.restore(), null);
});

test('legacy browser password and tokens are scrubbed; login recovers the historical player id', async t => {
  const { entries } = setup(t);
  entries.set('unanimous.session', 'unrelated old session');
  entries.set('unanimous.mockDb', JSON.stringify({
    users: [{ id: 'legacy-seat', username: 'Host', displayName: 'Old host', isGuest: false, password: credentials.password }],
    sessions: { 'old-bearer': 'legacy-seat' }, rooms: [],
  }));
  const { auth } = await boot();
  assert.equal(await auth.restore(), null);
  assert.doesNotMatch(entries.get('unanimous.mockDb'), /passphrase-for-this-test|old-bearer|"password"/);
  await auth.logIn({ email: 'host@demo.invalid', password: credentials.password });
  assert.equal((await auth.restore()).playerId, 'legacy-seat');
  assert.equal(entries.get('unanimous.session'), 'unrelated old session');
});

test('native demo sessions and rooms disappear on process restart', async t => {
  const { entries } = setup(t, 'ios');
  const { auth, rooms } = await boot();
  await auth.continueAsGuest();
  await rooms.create({ displayName: 'Host', decisionMode: 'unanimous' });
  assert.equal(entries.size, 0);
  const restarted = await boot();
  assert.equal(await restarted.auth.restore(), null);
  await restarted.auth.continueAsGuest();
  await assert.rejects(restarted.rooms.listMine(), { status: 403 });
  await createVerifiedAccount(restarted);
  assert.deepEqual(await restarted.rooms.listMine(), []);
});

test('a session-storage failure during claim leaves the guest and the pending claim intact', async t => {
  setup(t);
  const { auth, demoInboxCode } = await boot();
  await auth.continueAsGuest();
  const guest = await auth.restore();
  const storage = globalThis.window.localStorage;
  const write = storage.setItem;
  const failSession = t.mock.method(storage, 'setItem', (key, value) => {
    if (key === 'unanimous.mockSession') throw new Error('Storage unavailable');
    write(key, value);
  });
  await auth.signUp(credentials);
  await auth.verifyEmail(credentials.email, demoInboxCode(credentials.email));
  await assert.rejects(auth.logIn(credentials), /Storage unavailable/);
  failSession.mock.restore();
  const restarted = await boot();
  assert.deepEqual(await restarted.auth.restore(), guest);
  await restarted.auth.logIn(credentials);
  assert.equal((await restarted.auth.restore()).playerId, guest.playerId);
});

test('a different tab can revoke the current session while a room mutation is pending', async t => {
  setup(t);
  const first = await boot();
  await createVerifiedAccount(first);
  const second = await boot();
  assert.deepEqual(await second.auth.restore(), await first.auth.restore());
  const room = await second.rooms.create({ displayName: 'Host', decisionMode: 'majority' });
  assert.equal((await first.rooms.listMine())[0].id, room.id);
  const pending = Promise.withResolvers();
  const timer = globalThis.setTimeout;
  const pause = t.mock.method(globalThis, 'setTimeout', (fn, ms, ...args) =>
    ms === 400 ? pending.resolve(fn) : timer(fn, ms, ...args));
  const cancel = first.rooms.cancel(room.id);
  const resume = await pending.promise;
  await second.auth.signOut();
  resume();
  await assert.rejects(cancel, { status: 409 });
  assert.equal(await first.auth.restore(), null);
  pause.mock.restore();
  await first.auth.logIn(credentials);
  assert.equal((await second.rooms.get(room.id)).phase, 'lobby');
});

test('verification on another device cannot claim the guest; conflict offers cancel or credential-checked switch', async t => {
  const { entries } = setup(t);
  const phone = await boot();
  await phone.auth.continueAsGuest();
  const guest = await phone.auth.restore();
  const guestRoom = await phone.rooms.create({ displayName: 'Host', decisionMode: 'majority' });
  await phone.auth.signUp(credentials);
  const code = phone.demoInboxCode(credentials.email);
  const guestCookie = entries.get('unanimous.mockSession');
  entries.delete('unanimous.mockSession'); // Same demo DB, independent device session.
  const tablet = await boot();
  await tablet.auth.verifyEmail(credentials.email, code);
  assert.equal(await tablet.auth.restore(), null);
  await tablet.auth.logIn(credentials);
  const other = await tablet.auth.restore();
  assert.notEqual(other.playerId, guest.playerId);
  const accountRoom = await tablet.rooms.create({ displayName: 'Tablet', decisionMode: 'majority' });

  entries.set('unanimous.mockSession', guestCookie);
  assert.deepEqual(await phone.auth.logIn(credentials), { status: 'guestSeatConflict' });
  assert.deepEqual(await phone.auth.restore(), guest);
  assert.equal((await phone.rooms.get(guestRoom.id)).roster[0].id, guest.playerId);
  await assert.rejects(phone.auth.logIn({ ...credentials, password: 'wrong' }, true), { status: 401 });
  assert.equal(entries.get('unanimous.mockSession'), guestCookie);
  await phone.auth.logIn(credentials, true);
  assert.equal((await phone.auth.restore()).playerId, other.playerId);
  assert.deepEqual((await phone.rooms.listMine()).map(r => r.id), [accountRoom.id]);
  await assert.rejects(phone.rooms.get(guestRoom.id), { status: 403 });
});

test('demo codes expire, limit attempts and throttle resends without verifying or persisting codes', async t => {
  const { entries } = setup(t);
  const { auth, demoInboxCode } = await boot();
  await auth.signUp(credentials);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const verify = code => auth.verifyEmail(credentials.email, code);
  const resend = () => auth.resendVerification(credentials.email);
  const initial = demoInboxCode(credentials.email);
  assert.ok(!entries.get('unanimous.mockDb').includes(`"${initial}"`));
  now += 300_001;
  await assert.rejects(verify(initial), { code: 'OTP_EXPIRED' });
  await resend();
  for (let i = 0; i < 3; i++) await assert.rejects(verify('incorrect'), { code: 'INVALID_OTP' });
  await assert.rejects(verify(demoInboxCode(credentials.email)), { code: 'TOO_MANY_ATTEMPTS' });
  assert.deepEqual(await auth.logIn(credentials), pending);
  await resend();
  await resend();
  await assert.rejects(resend(), { status: 429 });
  await verify(demoInboxCode(credentials.email));
  assert.equal(await auth.restore(), null);
});
