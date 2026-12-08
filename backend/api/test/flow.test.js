import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setup } from "./harness.js";

test("Better Auth room flows against disposable Postgres", { timeout: 90000 }, async (t) => {
	const { api, start, stop, base, db, socket } = await setup(t);
	const auth = "/api/auth";
	const credentials = (name) => ({
		name, email: `${name}@example.com`, password: "a-test-password-42",
	});
	const signup = (jar, name, status = 200) =>
		api("POST", `${auth}/sign-up/email`, jar, credentials(name), status);
	const login = (jar, name) =>
		api("POST", `${auth}/sign-in/email`, jar, credentials(name));
	const logout = (jar) => api("POST", `${auth}/sign-out`, jar, {});
	const session = (jar) => api("GET", `${auth}/get-session`, jar);
	const me = (jar) => api("GET", "/me", jar);
	async function guest() {
		const jar = new Map();
		await api("POST", `${auth}/sign-in/anonymous`, jar, {});
		assert.equal((await session(jar)).user.isAnonymous, true);
		return jar;
	}
	const createRoom = (jar, decisionMode = "majority") =>
		api("POST", "/rooms", jar, { displayName: "Host", decisionMode }, 201);
	const join = (room, jar, displayName = "Player", status = 200) =>
		api("POST", "/rooms/join", jar, { code: room.code, displayName }, status);
	const socketEvent = (ws, event) => once(ws, event, { signal: AbortSignal.timeout(6000) });
	async function open(path, jar, headers) {
		const ws = socket(path, jar, headers);
		await socketEvent(ws, "open");
		return ws;
	}
	async function denied(path, jar, status, headers) {
		const ws = socket(path, jar, headers);
		const [error] = await socketEvent(ws, "error");
		assert.match(error.message, new RegExp(`response: ${status}\\b`));
	}
	async function close(ws) {
		const closed = socketEvent(ws, "close");
		ws.close();
		await closed;
	}
	const notice = { type: "room.updated" };
	const empty = await db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
	assert.deepEqual(empty.rows, []);
	await start();
	await api("GET", "/healthz");

	await t.test("recent rooms use the account's seat, actual activity and stable ordering", async () => {
		const host = await guest(), member = new Map(), outsider = new Map();
		await signup(member, "history-member");
		await signup(outsider, "history-outsider");
		const mine = (jar, status = 200) => api("GET", "/rooms/mine", jar, undefined, status);
		await mine(null, 401);
		const a = await createRoom(host), b = await createRoom(host);
		await join(a, member);
		await mine(host, 403);
		await signup(host, "history-host");
		const instant = "2024-01-02T03:04:05.000Z";
		await db.query("UPDATE rooms SET updated_at = $1 WHERE id = ANY($2::uuid[])", [instant, [a.id, b.id]]);
		assert.deepEqual((await mine(host)).map(r => r.id), [a.id, b.id].sort());
		assert.deepEqual(await mine(member), [{
			id: a.id, code: a.code, phase: "lobby", decisionMode: "majority",
			role: "guest", memberCount: 2, winnerTitles: [], updatedAt: instant,
		}]);
		assert.deepEqual(await mine(outsider), []);
		await createRoom(outsider);
		await join(a, member);
		await api("GET", `/rooms/${a.id}`, host);
		await api("POST", `/rooms/${a.id}/start`, member, undefined, 403);
		assert.equal((await mine(member))[0].updatedAt, instant);
		await join(b, member);
		assert.deepEqual((await mine(host)).map(r => r.id), [b.id, a.id]);
		assert.notEqual((await mine(host))[0].updatedAt, instant);
		await api("POST", `/rooms/${a.id}/start`, host);
		await api("POST", `/rooms/${a.id}/prompt`, host, { text: "Save my draft" });
		await logout(host);
		await mine(host, 401);
		await login(host, "history-host");
		const [active] = await mine(host);
		assert.equal(active.id, a.id);
		assert.equal(active.role, "host");
		assert.equal(active.phase, "prompting");
		const resumed = await api("GET", `/rooms/${active.id}`, host);
		assert.equal(resumed.draft.length, 3);
		assert.equal(resumed.roster.length, 2);
		assert.equal((await mine(host))[0].updatedAt, active.updatedAt);
		await api("POST", `/rooms/${a.id}/cancel`, host);
		const cancelled = (await mine(member))[0];
		assert.equal(cancelled.phase, "cancelled");
		await api("POST", `/rooms/${a.id}/cancel`, host);
		assert.deepEqual((await mine(member))[0], cancelled);
	});

	await t.test("startup preserves room, player and cookie; never creates legacy guests", async () => {
		const host = await guest();
		const identity = await me(host);
		const room = await createRoom(host);
		assert.deepEqual(identity, { playerId: room.roster[0].id });
		await stop();
		await start();
		assert.deepEqual(await me(host), identity);
		assert.deepEqual(await api("GET", `/rooms/${room.id}`, host), room);
		assert.equal((await db.query("SELECT to_regclass('public.guests') AS legacy")).rows[0].legacy, null);
		await api("POST", "/guests", null, {}, 404);
	});

	await t.test("failed signup preserves guest; existing-account login does not inherit guest activity", async () => {
		const account = new Map();
		await signup(account, "returning");
		const accountMe = await me(account);
		const accountRoom = await createRoom(account);
		const anon = await guest();
		const anonMe = await me(anon);
		const room = await createRoom(anon);
		const path = `/rooms/${room.id}`;
		assert.notDeepEqual(accountMe, anonMe);
		await api("GET", path, account, undefined, 403);
		await api("GET", `/rooms/${accountRoom.id}`, anon, undefined, 403);
		await signup(anon, "returning", [400, 409, 422]);
		await api("POST", `${auth}/sign-in/email`, anon, {
			...credentials("returning"), password: "wrong-password",
		}, 401);
		assert.equal((await session(anon)).user.isAnonymous, true);
		assert.deepEqual(await me(anon), anonMe);
		assert.deepEqual(await api("GET", path, anon), room);
		await login(anon, "returning");
		assert.deepEqual((await api("GET", "/rooms/mine", anon)).map(r => r.id), [accountRoom.id]);
		assert.deepEqual(await me(anon), accountMe);
		assert.deepEqual(await api("GET", `/rooms/${accountRoom.id}`, anon), accountRoom);
		await api("GET", path, anon, undefined, 403);
		await api("POST", path + "/start", anon, undefined, 403);
		const replay = new Map(anon);
		await logout(anon);
		assert.equal(await session(replay), null);
		await api("GET", "/me", replay, undefined, 401);
		assert.deepEqual(await me(account), accountMe);
	});

	await t.test("a failed identity transfer keeps the original guest cookie and seat usable", async () => {
		const anon = await guest();
		const identity = await me(anon);
		const room = await createRoom(anon);
		// Interrupt the actual mapping write, not the earlier email validation.
		await db.query(`
			CREATE FUNCTION reject_test_transfer() RETURNS trigger LANGUAGE plpgsql AS $$
			BEGIN RAISE EXCEPTION 'injected player transfer failure'; END $$;
			CREATE TRIGGER reject_test_transfer BEFORE UPDATE OR DELETE ON players
			FOR EACH ROW EXECUTE FUNCTION reject_test_transfer();
		`);
		try {
			await signup(anon, "transfer-failure", [409, 500, 503]);
		} finally {
			await db.query("DROP TRIGGER reject_test_transfer ON players; DROP FUNCTION reject_test_transfer()");
		}
		assert.equal((await session(anon)).user.isAnonymous, true);
		assert.deepEqual(await me(anon), identity);
		assert.deepEqual(await api("GET", `/rooms/${room.id}`, anon), room);
		await signup(anon, "transfer-failure");
		assert.equal((await session(anon)).user.email, credentials("transfer-failure").email);
		assert.deepEqual(await me(anon), identity);
		assert.deepEqual(await api("GET", `/rooms/${room.id}`, anon), room);
	});

	for (const mode of ["majority", "unanimous"]) {
		await t.test(`${mode}: locked host and voter survive signup, login and concurrent votes`, async () => {
			let host = await guest(), player = await guest();
			const outsider = await guest();
			const room = await createRoom(host, mode);
			const path = `/rooms/${room.id}`;
			const get = (jar) => api("GET", path, jar);
			const hostMe = await me(host), playerMe = await me(player);
			const { roster } = await join(room, player);
			assert.deepEqual(roster.map(({ id }) => id), [hostMe.playerId, playerMe.playerId]);
			await api("GET", path, null, undefined, 401);
			const { session: { token } } = await session(host);
			assert.ok(token);
			await api("GET", path, null, undefined, 401, { Authorization: `Bearer ${token}` });
			await api("POST", path + "/start", host, undefined, 403, { Origin: "https://foreign.example" });
			await api("POST", path + "/start", player, { playerId: hostMe.playerId }, 403);
			await api("POST", path + "/start", host);
			assert.deepEqual((await join(room, player, "Renamed")).roster, roster);
			await join(room, outsider, "Late", 409);
			const prompted = await api("POST", path + "/prompt", host, { text: "Ideas?" });
			async function upgrade(jar, name, identity, snapshot) {
				const previous = new Map(jar);
				await signup(jar, name);
				assert.equal((await session(jar)).user.email, credentials(name).email);
				assert.deepEqual(await me(jar), identity);
				assert.deepEqual(await get(jar), snapshot);
				await api("GET", path, previous, undefined, [401, 403]);
				await logout(jar);
				const fresh = new Map();
				await login(fresh, name);
				assert.deepEqual(await me(fresh), identity);
				assert.deepEqual(await get(fresh), snapshot);
				return fresh;
			}
			host = await upgrade(host, `${mode}-host`, hostMe, prompted);
			const { options } = await api("POST", path + "/publish", host);
			const cast = (jar, i, accepted) =>
				api("PUT", `${path}/votes/${options[i].id}`, jar, { accepted, reason: "Demo" });
			await cast(host, 0, true);
			await cast(player, 0, false);
			const voted = await cast(player, 0, false);
			assert.deepEqual(voted.roster, roster);
			assert.deepEqual(voted.ownVotes, [{ option: options[0].id, accepted: false }]);
			assert.equal(voted.progress.cast, 2);
			for (const privateField of ["conversation", "draft", "retrySummary"]) {
				assert.equal(privateField in voted, false);
			}
			player = await upgrade(player, `${mode}-player`, playerMe, voted);
			const [history] = await api("GET", "/rooms/mine", player);
			assert.equal(history.phase, "voting");
			assert.equal(history.id, room.id);
			await cast(player, 0, false);
			assert.deepEqual(await api("GET", "/rooms/mine", player), [history]);
			await api("POST", path + "/cancel", player, undefined, 403);
			await Promise.all([
				cast(host, 1, false), cast(host, 2, false),
				cast(player, 1, true), cast(player, 2, false),
			]);
			const state = await get(player);
			if (mode === "majority") {
				assert.equal(state.phase, "completed");
				assert.deepEqual(state.winners, options.slice(0, 2).map((o) => o.id));
				const [finished] = await api("GET", "/rooms/mine", player);
				assert.equal(finished.phase, "completed");
				assert.deepEqual(finished.winnerTitles, options.slice(0, 2).map(o => o.title));
				assert.deepEqual((await get(host)).winners, state.winners);
				await api("POST", path + "/cancel", host, undefined, 409);
			} else {
				assert.equal(state.phase, "prompting");
				assert.deepEqual(state.ownVotes, []);
				assert.deepEqual(state.options, []);
				const retry = await api("POST", path + "/prompt", host, { text: "More?" });
				assert.match(retry.retrySummary, /Reasons submitted/);
				assert.notEqual(retry.draft[0].title, options[0].title);
				assert.equal((await api("POST", path + "/cancel", host)).phase, "cancelled");
				await api("POST", path + "/publish", host, undefined, 409);
			}
		});
	}

	await t.test("origin, membership, room scoping, reconnect and active session revocation", async () => {
		const host = await guest(), player = new Map(), outsider = await guest();
		await signup(player, "subscriber");
		const room = await createRoom(host), other = await createRoom(outsider);
		const path = `/rooms/${room.id}`, otherPath = `/rooms/${other.id}`;
		await join(room, player);
		await denied(path, null, 401);
		await denied(path, outsider, 403);
		await denied(path, player, 403, { Origin: base.replace("127.0.0.1", "localhost") });
		const native = await open(path, host);
		const browser = await open(path, player, { Origin: base });
		const observed = [];
		browser.on("message", (buf) => observed.push(JSON.parse(buf)));
		const otherWs = await open(otherPath, outsider);
		const otherNotice = socketEvent(otherWs, "message");
		await api("POST", otherPath + "/start", outsider);
		assert.deepEqual(JSON.parse((await otherNotice)[0]), notice);
		const first = socketEvent(browser, "message");
		await api("POST", path + "/start", host);
		assert.deepEqual(JSON.parse((await first)[0]), notice);
		await close(browser);
		assert.deepEqual(observed, [notice]);
		await api("POST", path + "/prompt", host, { text: "While disconnected" });
		const published = await api("POST", path + "/publish", host);
		const reconnected = await open(path, player, { Origin: base });
		const snapshot = await api("GET", path, player);
		assert.equal(snapshot.phase, "voting");
		assert.deepEqual(snapshot.options, published.options);
		assert.equal("draft" in snapshot, false);
		const revokedMessages = [];
		reconnected.on("message", (buf) => revokedMessages.push(buf));
		const closed = socketEvent(reconnected, "close");
		const stolen = new Map(player);
		await logout(player);
		await denied(path, stolen, 401);
		await api("GET", path, stolen, undefined, 401);
		const live = socketEvent(native, "message");
		await api("PUT", `${path}/votes/${snapshot.options[0].id}`, host, { accepted: true });
		assert.deepEqual(JSON.parse((await live)[0]), notice);
		await closed;
		assert.deepEqual(revokedMessages, []);
		await close(native);
		await close(otherWs);
	});

	await t.test("session expiration closes idle sockets and denies cookie replay", async () => {
		const host = await guest();
		const room = await createRoom(host);
		const path = `/rooms/${room.id}`;
		const { session: { id } } = await session(host);
		// Compress time only for this session; the API still authenticates a real cookie.
		const result = await db.query(
			`UPDATE "session" SET "expiresAt" = now() + interval '2 seconds' WHERE id = $1`, [id],
		);
		assert.equal(result.rowCount, 1);
		const ws = await open(path, host);
		await socketEvent(ws, "close");
		await denied(path, host, 401);
		await api("GET", path, host, undefined, 401);
	});
});
