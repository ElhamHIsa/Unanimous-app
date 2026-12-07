import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionLifecycle } from '../src/auth/lifecycle.ts';

const guest = {
  sessionId: 'session-one', playerId: 'seat-one',
  user: { id: 'guest-user', email: null, displayName: 'Guest', isGuest: true },
};
const account = {
  sessionId: 'session-two', playerId: guest.playerId,
  user: { id: 'new-user', email: 'new@example.com', displayName: 'New', isGuest: false },
};
const expired = Object.assign(new Error('Expired'), { status: 401 });

test('outage during restore is retryable; expiry is signed out; neither creates nor revokes a session', async () => {
  let response = new TypeError('Network unavailable');
  const session = createSessionLifecycle({
    async restore() {
      if (response instanceof Error) throw response;
      return response;
    },
  }, () => {});
  assert.equal(session.snapshot().status, 'loading');
  await session.revalidate();
  assert.equal(session.snapshot().status, 'error');
  response = guest;
  await session.revalidate();
  assert.equal(session.snapshot().session.playerId, 'seat-one');
  assert.equal(session.snapshot().session.user.id, 'guest-user');
  response = expired;
  await session.revalidate();
  assert.deepEqual(session.snapshot(), { status: 'signedOut', session: null });
});

test('invalid credentials and failed revocation leave the guest in place', async () => {
  const session = createSessionLifecycle({
    restore: async () => guest,
    logIn: async () => { throw expired; },
    signUp: async () => { throw new Error('Already registered'); },
    signOut: async () => { throw new Error('Network unavailable'); },
  }, () => assert.fail('Failed changes must not be announced'));
  await session.revalidate();
  await assert.rejects(session.logIn({}), expired);
  await assert.rejects(session.signUp({}), /Already registered/);
  await assert.rejects(session.signOut(), /Network unavailable/);
  assert.deepEqual(session.snapshot(), { status: 'ready', session: guest });
});

test('new signup resolves the existing seat; switching resolves the other account without signing out', async () => {
  let current = guest;
  let announced = 0;
  const session = createSessionLifecycle({
    restore: async () => current,
    signUp: async () => { current = account; },
    logIn: async () => { current = { ...account, sessionId: 'switched', playerId: 'another-seat' }; },
  }, () => announced++);
  await session.revalidate();
  await session.signUp({});
  assert.deepEqual(session.snapshot().session, account);
  await session.logIn({});
  assert.equal(session.snapshot().session.playerId, 'another-seat');
  assert.equal(announced, 2);
});

test('a late restore cannot republish private state after revocation', async () => {
  const old = Promise.withResolvers();
  const session = createSessionLifecycle({ restore: () => old.promise, signOut: async () => {} }, () => {});
  const stale = session.revalidate();
  await session.signOut();
  old.resolve(guest);
  await stale;
  assert.equal(session.snapshot().status, 'signedOut');
});

test('a newer foreground restore supersedes an older error and teardown ignores late reads', async () => {
  const slow = Promise.withResolvers();
  const pending = Promise.withResolvers();
  const reads = [slow.promise, Promise.resolve(account), pending.promise];
  const session = createSessionLifecycle({ restore: () => reads.shift() }, () => {});
  const older = session.revalidate();
  await session.revalidate();
  slow.reject(expired);
  await older;
  assert.deepEqual(session.snapshot().session, account);
  const stale = session.revalidate();
  session.invalidate();
  pending.resolve(guest);
  await stale;
  assert.deepEqual(session.snapshot().session, account);
});

test('an account change arriving during post-login verification suppresses the obsolete result', async () => {
  const checking = Promise.withResolvers();
  const obsolete = Promise.withResolvers();
  let first = true;
  const session = createSessionLifecycle({
    logIn: async () => {},
    restore: async () => {
      if (!first) return account;
      first = false;
      checking.resolve();
      return obsolete.promise;
    },
  }, () => {});
  const seen = [];
  session.subscribe(() => seen.push(session.snapshot().session));
  const login = session.logIn({});
  await checking.promise;
  await assert.rejects(session.signOut(), /in progress/);
  await session.revalidate();
  obsolete.resolve(guest);
  await login;
  assert.deepEqual(seen, [account]);
});
