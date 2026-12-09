import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { WebSocket } from "ws";

async function freePort() {
	const probe = createServer().listen(0, "127.0.0.1");
	await once(probe, "listening");
	const { port } = probe.address();
	await new Promise((resolve) => probe.close(resolve));
	return port;
}

export async function setup(t) {
	const databaseDir = await mkdtemp(join(tmpdir(), "unanimous-test-"));
	const dbPort = await freePort();
	const postgres = new EmbeddedPostgres({
		databaseDir,
		port: dbPort,
		persistent: false,
		autoRehydrateSymlinks: true,
		postgresFlags: ["-c", `unix_socket_directories=${databaseDir}`],
		onLog: () => {},
	});
	const databaseUrl = `postgres://postgres:password@127.0.0.1:${dbPort}/postgres`;
	const db = new pg.Pool({ connectionString: databaseUrl });
	let proc;
	const mail = new Map();
	const plannerCalls = [];
	const sockets = new Set();
	async function stop() {
		if (proc && proc.exitCode === null && proc.signalCode === null) {
			const exited = once(proc, "exit");
			proc.kill();
			await exited;
		}
	}
	t.after(async () => {
		for (const ws of sockets) ws.terminate();
		await stop();
		await db.end();
		await postgres.stop();
		await rm(databaseDir, { recursive: true, force: true });
	});
	await postgres.initialise();
	await postgres.start();
	const port = await freePort();
	const base = `http://127.0.0.1:${port}`;
	const secret = randomBytes(32).toString("base64");
	async function start({ stubPlanner = false } = {}) {
		proc = spawn(process.execPath, ["--import", "./test/capture-mail.js", "src/server.ts"], {
			env: {
				...process.env,
				NODE_ENV: "test",
				PORT: String(port),
				DATABASE_URL: databaseUrl,
				PGSSLMODE: "disable",
				BETTER_AUTH_URL: base,
				BETTER_AUTH_SECRET: secret,
				RESEND_API_KEY: "test-only",
				RESEND_FROM_EMAIL: "sender@example.com",
				// Never call paid AI / Maps APIs from tests (blank values win over backend/.env).
				CLOUDFLARE_API_TOKEN: "",
				GEMMA_API_KEY: stubPlanner ? "test-stub" : "",
				GOOGLE_MAPS_API_KEY: stubPlanner ? "test-stub" : "",
			},
			stdio: ["ignore", "pipe", "inherit", "ipc"],
		});
		proc.on("message", ({ email, otp, plannerCall }) => {
			if (plannerCall) {
				plannerCalls.push(plannerCall);
				return;
			}
			const codes = mail.get(email) ?? [];
			codes.push(otp);
			mail.set(email, codes);
		});
		const lines = createInterface({ input: proc.stdout });
		for await (const line of lines) {
			if (line.includes(`Listening on port ${port}`)) return;
		}
		assert.fail("API exited before listening");
	}

	// Each Map represents a different client's cookies for this one origin.
	async function api(method, path, jar, body, status = 200, headers = {}) {
		const res = await fetch(base + path, {
			method,
			headers: {
				...(jar && { Cookie: cookieHeader(jar) }),
				...(body !== undefined && { "Content-Type": "application/json" }),
				Origin: base,
				...headers,
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(10000),
		});
		for (const header of res.headers.getSetCookie()) {
			const pair = header.split(";", 1)[0];
			const i = pair.indexOf("=");
			if (!jar || i < 1) continue;
			const name = pair.slice(0, i);
			const value = pair.slice(i + 1);
			if (!value || /;\s*max-age=0(?:;|$)/i.test(header)) jar.delete(name);
			else jar.set(name, value);
		}
		const text = await res.text();
		assert.ok([status].flat().includes(res.status), `${method} ${path}: expected ${status}, got ${res.status}`);
		return res.headers.get("content-type")?.includes("application/json") && text
			? JSON.parse(text)
			: text;
	}
	function socket(path, jar, headers = {}) {
		const ws = new WebSocket(base.replace("http:", "ws:") + path + "/events", {
			headers: { ...(jar && { Cookie: cookieHeader(jar) }), ...headers },
			handshakeTimeout: 5000,
		});
		sockets.add(ws);
		ws.on("close", () => sockets.delete(ws));
		return ws;
	}
	return { db, start, stop, base, api, socket, mail, plannerCalls };
}

function cookieHeader(jar) {
	return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}
