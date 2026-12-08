import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Use the pinned web session client with a recording transport, without initializing Expo.
registerHooks({
  resolve(specifier, context, next) {
    const source = code => ({ shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(code)}` });
    if (specifier === '@/config') return source('export const API_URL = "https://api.example.invalid", USE_MOCK_API = false');
    if (specifier === './mock/auth') return source('export const mockAuth = {}');
    if (specifier.startsWith('.') && context.parentURL?.includes('/src/api/')) {
      return { shortCircuit: true, url: new URL(`${specifier}.ts`, context.parentURL).href };
    }
    return next(specifier, context);
  },
});

test('real client sends only verification OTP requests and requires an explicit retry for a seat switch', async t => {
  const requests = [];
  let status = 200, response = {};
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ path: new URL(url).pathname, headers: new Headers(init.headers), body: JSON.parse(init.body) });
    return Response.json(response, { status });
  });
  const { authApi } = await import('../src/api/auth.ts');
  const credentials = { email: 'new@example.invalid', password: 'example-password' };
  const pending = { status: 'verificationPending', email: credentials.email };
  assert.deepEqual(await authApi.signUp({ ...credentials, displayName: 'Demo' }), pending);
  status = 409;
  response = { code: 'GUEST_UPGRADE_PENDING', message: 'Finish verifying the account you already created.' };
  await assert.rejects(authApi.signUp({ ...credentials, displayName: 'Demo' }), response);
  status = 403;
  response = { code: 'EMAIL_NOT_VERIFIED', message: 'Not verified' };
  assert.deepEqual(await authApi.logIn(credentials), pending);
  status = 429;
  response = { message: 'Rate limited' };
  await assert.rejects(authApi.resendVerification(credentials.email), { status: 429, message: /Wait/ });
  assert.deepEqual(requests.at(-1).body, { email: credentials.email, type: 'email-verification' });
  status = 400;
  response = { code: 'OTP_EXPIRED', message: 'OTP expired' };
  await assert.rejects(authApi.verifyEmail(credentials.email, '123456'), { code: 'OTP_EXPIRED', message: /new code/ });
  assert.deepEqual(requests.at(-1).body, { email: credentials.email, otp: '123456' });
  status = 200;
  response = {};
  await authApi.verifyEmail(credentials.email, '654321');
  status = 409;
  response = { code: 'GUEST_SEAT_CONFLICT', message: 'This account has a player' };
  assert.deepEqual(await authApi.logIn(credentials), { status: 'guestSeatConflict' });
  status = 200;
  response = {};
  assert.deepEqual(await authApi.logIn(credentials, true), { status: 'signedIn' });
  assert.deepEqual(requests.map(r => r.path), [
    '/api/auth/sign-up/email', '/api/auth/sign-up/email', '/api/auth/sign-in/email', '/api/auth/email-otp/send-verification-otp',
    '/api/auth/email-otp/verify-email', '/api/auth/email-otp/verify-email',
    '/api/auth/sign-in/email', '/api/auth/sign-in/email',
  ]);
  assert.ok(requests.slice(0, -1).every(r => !r.headers.has('x-unanimous-switch-account')));
  assert.equal(requests.at(-1).headers.get('x-unanimous-switch-account'), '1');
  assert.deepEqual(requests.at(-1).body, credentials);
});
