import assert from 'node:assert/strict';
import test from 'node:test';
import configure from '../app.config.js';

test('live native profiles reject a missing or local origin and cannot select the demo', () => {
  process.env.REQUIRE_LIVE_API = 'true';
  delete process.env.EXPO_PUBLIC_API_URL;
  const config = { scheme: 'unanimous' };
  const resolve = () => configure({ config });
  assert.throws(resolve, /HTTPS origin/);
  for (const origin of ['https://localhost', 'http://example.test', 'https://example.test/api']) {
    process.env.EXPO_PUBLIC_API_URL = origin;
    assert.throws(resolve, /HTTPS origin/);
  }
  process.env.EXPO_PUBLIC_API_URL = 'https://example.test';
  process.env.EXPO_PUBLIC_USE_MOCK_API = 'true';
  assert.throws(resolve, /mock/i);
  process.env.EXPO_PUBLIC_USE_MOCK_API = 'false';
  assert.equal(resolve(), config);
});
