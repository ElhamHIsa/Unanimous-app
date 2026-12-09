// One-command local backend: `npm run dev` (phone with Expo Go) or `npm run dev -- --web` (browser via Caddy).
// Starts a local Postgres (data kept in backend/api/.dev/, git-ignored), then the API, configured for this
// computer's current Wi-Fi address. Changed networks? Stop it (Ctrl+C) and run it again.
// AI and Maps keys still come from backend/.env.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import EmbeddedPostgres from "embedded-postgres";

const API_PORT = Number(process.env.PORT ?? 3000);
const DB_PORT = 5433; // not 5432, so it doesn't clash with a Postgres you may already run
const METRO_PORT = Number(process.env.METRO_PORT ?? 8081);
const web = process.argv.includes("--web");

const devDir = new URL("../.dev/", import.meta.url).pathname;
mkdirSync(devDir, { recursive: true });

// A stable secret, so sessions survive restarts.
const secretFile = `${devDir}auth-secret`;
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString("base64"), { mode: 0o600 });
const secret = readFileSync(secretFile, "utf8").trim();

// This computer's address on the current network (LAN_HOST overrides it).
function lanAddress(): string {
	if (process.env.LAN_HOST) return process.env.LAN_HOST;
	const candidates = Object.entries(networkInterfaces())
		.flatMap(([name, addresses]) => (addresses ?? []).map((a) => ({ name, ...a })))
		.filter((a) => a.family === "IPv4" && !a.internal);
	// Prefer Wi-Fi/Ethernet (en0, en1...) over VPN or virtual adapters.
	const best = candidates.find((a) => a.name.startsWith("en")) ?? candidates[0];
	if (!best) throw new Error("No network connection found. Connect to Wi-Fi, or set LAN_HOST.");
	return best.address;
}

const host = lanAddress();
const publicUrl = web ? "http://localhost:8080" : `http://${host}:${API_PORT}`;

// A second copy (e.g. in another terminal) would crash with an unhelpful error; say what's wrong instead.
async function portInUse(port: number): Promise<boolean> {
	const { createServer } = await import("node:net");
	return new Promise((resolve) => {
		const probe = createServer()
			.once("error", () => resolve(true))
			.once("listening", () => probe.close(() => resolve(false)))
			.listen(port);
	});
}
for (const [port, what] of [[DB_PORT, "the local database"], [API_PORT, "the API"]] as const) {
	if (await portInUse(port)) {
		console.error(`Port ${port} (${what}) is already in use: the backend is probably already running in another terminal.`);
		console.error(`Stop that one with Ctrl+C, or find it with: lsof -i :${port}`);
		process.exit(1);
	}
}

const dbDir = `${devDir}db`;
const postgres = new EmbeddedPostgres({
	databaseDir: dbDir,
	port: DB_PORT,
	user: "postgres",
	password: "devpassword",
	persistent: true,
	onLog: () => {},
});
if (!existsSync(dbDir)) await postgres.initialise();
await postgres.start();

const server = spawn(process.execPath, ["src/server.ts"], {
	cwd: new URL("..", import.meta.url).pathname,
	stdio: "inherit",
	env: {
		...process.env,
		PORT: String(API_PORT),
		DATABASE_URL: `postgres://postgres:devpassword@127.0.0.1:${DB_PORT}/postgres`,
		PGSSLMODE: "disable",
		BETTER_AUTH_SECRET: secret,
		BETTER_AUTH_URL: publicUrl,
		// Expo Go reports its own exp:// address instead of unanimous:// (see src/auth.ts).
		DEV_TRUSTED_ORIGINS: `exp://${host}:${METRO_PORT}`,
	},
});

console.log(`\nLocal API: ${publicUrl}`);
console.log(web
	? "Browser: build the app (npx expo export --platform web), run Caddy in frontend/, open http://localhost:8080"
	: `Phone: run \`npx expo start\` in frontend/ on this same Wi-Fi (${host}); the app finds this API by itself.`);
console.log("Stop with Ctrl+C.\n");

let stopping = false;
async function stop(code = 0) {
	if (stopping) return;
	stopping = true;
	server.kill();
	await postgres.stop();
	process.exit(code);
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
server.on("exit", (code) => void stop(code ?? 1));
