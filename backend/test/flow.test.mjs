import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { WebSocket } from 'ws';

test('guests play, reconnect, retry and cancel using the public API', {timeout: 60000}, async t => {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const databaseDir = await mkdtemp(join(tmpdir(), 'unanimous-test-'));
  const pg = new EmbeddedPostgres({
    port, databaseDir, persistent: false, autoRehydrateSymlinks: true,
    postgresFlags: ['-c', `unix_socket_directories=${databaseDir}`],
  });
  await pg.initialise();
  await pg.start();
  const env = {...process.env, PORT: '0', DATABASE_URL: `postgres://postgres:password@127.0.0.1:${port}/postgres`};
  assert.equal(spawnSync(process.execPath, ['migrate.js'], {env, stdio: 'inherit'}).status, 0, 'migrations failed');
  let proc, base;
  async function stop() {
    if (proc && proc.exitCode === null && proc.signalCode === null) {
      const exited = once(proc, 'exit');
      proc.kill();
      await exited;
    }
  }
  t.after(async () => { await stop(); await pg.stop(); });
  async function start() {
    proc = spawn(process.execPath, ['src/server.ts'], {
      env,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const [line] = await Promise.race([
      once(proc.stdout, 'data'),
      once(proc, 'exit').then(() => [Buffer.from('server exited')]),
    ]);
    assert.match(line.toString(), /Listening on port \d+/);
    base = `http://127.0.0.1:${line.toString().match(/\d+/)[0]}`;
  }
  async function api(method, path, token, body, status = 200) {
    const res = await fetch(base + path, {method, headers: {
      ...(token && {Authorization: `Bearer ${token}`}), 'Content-Type': 'application/json',
    }, body: JSON.stringify(body)});
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data));
    return data;
  }
  await start();
  await api('GET', '/healthz');
  const guest = async () => (await api('POST', '/guests', null, undefined, 201)).token;
  const host = await guest(), player = await guest(), outsider = await guest();
  for (const decisionMode of ['majority', 'unanimous']) {
    const room = await api('POST', '/rooms', host, {displayName: 'Host', decisionMode}, 201);
    const path = `/rooms/${room.id}`;
    await api('GET', path, null, undefined, 401);
    await api('GET', path, outsider, undefined, 403);
    await api('POST', '/rooms/join', player, {code: room.code, displayName: 'Player'});
    const url = base.replace('http:', 'ws:') + path + '/events';
    const rejected = new WebSocket(url, {headers: {Authorization: `Bearer ${outsider}`}});
    const [error] = await once(rejected, 'error');
    assert.match(error.message, /403/);
    const ws = new WebSocket(url, {headers: {Authorization: `Bearer ${player}`}});
    await once(ws, 'open');
    const changed = once(ws, 'message');
    await api('POST', path + '/start', player, undefined, 403);
    await api('POST', path + '/start', host);
    assert.deepEqual(JSON.parse((await changed)[0]), {type: 'room.updated'});
    ws.close();
    await api('POST', '/rooms/join', outsider, {code: room.code, displayName: 'Late'}, 409);
    await api('POST', path + '/prompt', host, {text: 'Ideas?'});
    assert.equal((await api('GET', path, player)).draft, undefined);
    const {options} = await api('POST', path + '/publish', host);
    const cast = (token, i, accepted) => api('PUT', `${path}/votes/${options[i].id}`, token, {accepted, reason: 'Demo'});
    await cast(host, 0, true);
    await cast(host, 0, true);
    await stop();
    await start();
    assert.equal((await api('GET', path, host)).ownVotes.length, 1);
    await Promise.all([cast(host, 1, false), cast(host, 2, false), cast(player, 0, false),
      cast(player, 1, true), cast(player, 2, false)]);
    const state = await api('GET', path, player);
    // The CRUD API reads the same rows the room flow wrote
    const stored = await api('GET', `/api${path}`);
    assert.equal(stored.joinCode, room.code);
    assert.equal(stored.phase, state.phase);
    assert.equal((await api('GET', `/api${path}/participants`)).length, 2);
    assert.equal((await api('GET', `/api${path}/feedback`)).length, 6);
    if (decisionMode === 'majority') {
      assert.equal(state.phase, 'completed');
      assert.deepEqual(state.winners, options.slice(0, 2).map(o => o.id));
      assert.deepEqual((await api('GET', path, host)).winners, state.winners);
      await api('POST', path + '/cancel', host, undefined, 409);
    } else {
      assert.equal(state.phase, 'prompting');
      assert.deepEqual(state.ownVotes, []);
      assert.deepEqual(state.options, []);
      const retry = await api('POST', path + '/prompt', host, {text: 'More?'});
      assert.match(retry.retrySummary, /Reasons submitted/);
      assert.notEqual(retry.draft[0].title, options[0].title);
      await api('POST', path + '/cancel', player, undefined, 403);
      assert.equal((await api('POST', path + '/cancel', host)).phase, 'cancelled');
      await api('POST', path + '/publish', host, undefined, 409);
    }
  }
});
