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

test('signup, resumed login, resend and verification do not change signed-out or guest sessions', async () => {
  const pending = { status: 'verificationPending', email: 'new@example.com' };
  for (const original of [null, guest]) {
    let active = original, verified = false, announced = 0, reads = 0;
    const calls = [];
    const session = createSessionLifecycle({
      restore: async () => { reads++; return active; },
      signUp: async () => pending,
      resendVerification: async email => { calls.push(email); },
      verifyEmail: async (email, otp) => { calls.push(email, otp); verified = true; },
      logIn: async () => {
        if (!verified) return pending;
        active = account;
        return { status: 'signedIn' };
      },
    }, () => announced++);
    await session.revalidate();
    assert.deepEqual(await session.signUp({}), pending);
    assert.deepEqual(await session.logIn({}), pending);
    await session.resendVerification(pending.email);
    await session.verifyEmail(pending.email, '123456');
    assert.deepEqual(calls, [pending.email, pending.email, '123456']);
    assert.equal(session.snapshot().session, original);
    assert.equal(announced, 0);
    assert.equal(reads, 1);
    assert.deepEqual(await session.logIn({}), { status: 'signedIn' });
    assert.equal(session.snapshot().session, account);
    assert.equal(announced, 1);
  }
});

test('a guest-seat conflict keeps the guest until an explicit password retry', async () => {
  const other = { ...account, playerId: 'another-seat' };
  let active = guest, announced = 0;
  const session = createSessionLifecycle({
    restore: async () => active,
    logIn: async (credentials, switchAccount) => {
      if (!switchAccount) return { status: 'guestSeatConflict' };
      assert.equal(credentials.password, 'supplied-again');
      active = other;
      return { status: 'signedIn' };
    },
  }, () => announced++);
  await session.revalidate();
  assert.deepEqual(await session.logIn({}), { status: 'guestSeatConflict' });
  assert.equal(session.snapshot().session, guest);
  assert.equal(announced, 0);
  await session.logIn({ password: 'supplied-again' }, true);
  assert.equal(session.snapshot().session, other);
  assert.equal(announced, 1);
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
    logIn: async () => ({ status: 'signedIn' }),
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
