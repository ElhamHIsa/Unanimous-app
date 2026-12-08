import type { IncomingHttpHeaders } from "node:http";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { fromNodeHeaders } from "better-auth/node";
import { anonymous } from "better-auth/plugins";
import { db } from "./db/database.ts";
import { HttpError } from "./errors.ts";
import { guestBindingHooks, guestClaims } from "./guest-claims.ts";
import { emailVerificationOptions, verificationPlugin } from "./verification.ts";

const baseURL = process.env.BETTER_AUTH_URL;
const secret = process.env.BETTER_AUTH_SECRET;
if (!baseURL) throw new Error("BETTER_AUTH_URL is required");
if (!secret || secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
const url = new URL(baseURL);
if (!["http:", "https:"].includes(url.protocol) || (process.env.NODE_ENV === "production" && url.protocol !== "https:")) {
	throw new Error("BETTER_AUTH_URL must be an HTTP origin (HTTPS in production)");
}
export const webOrigin = url.origin;

// Local development only: Expo Go reports its own address (e.g. exp://192.168.1.20:8081), not
// unanimous://. List exact origins, comma-separated, in DEV_TRUSTED_ORIGINS. Never used in production.
const devOrigins =
	process.env.NODE_ENV === "production"
		? []
		: (process.env.DEV_TRUSTED_ORIGINS ?? "")
				.split(",")
				.map((origin) => origin.trim())
				.filter((origin) => origin.startsWith("exp://"));

export const auth = betterAuth({
	baseURL: webOrigin,
	secret,
	database: db,
	...emailVerificationOptions,
	emailAndPassword: { enabled: true, requireEmailVerification: true },
	trustedOrigins: [webOrigin, "unanimous://", ...devOrigins],
	plugins: [
		expo(),
		anonymous({ disableDeleteAnonymousUser: true }),
		verificationPlugin,
		guestClaims,
	],
	databaseHooks: guestBindingHooks,
});

export function checkOrigin(origin: string | undefined) {
	if (origin !== undefined && origin !== webOrigin) throw new HttpError(403, "Untrusted origin");
}

export async function authenticate(headers: IncomingHttpHeaders) {
	const identity = await auth.api.getSession({
		headers: fromNodeHeaders(headers),
		query: { disableRefresh: true, disableCookieCache: true },
	});
	if (!identity) throw new HttpError(401, "Session required");
	const userId = identity.user.id;
	const found = await db.query<{ id: string }>("SELECT id FROM players WHERE user_id = $1", [userId]);
	const player = found.rows[0] ?? await allocatePlayer(userId);
	return { playerId: player.id, isAnonymous: identity.user.isAnonymous === true,
		sessionId: identity.session.id, expiresAt: identity.session.expiresAt };
}

async function allocatePlayer(userId: string) {
	const client = await db.connect();
	try {
		await client.query("BEGIN");
		const user = await client.query('SELECT id FROM "user" WHERE id = $1 FOR UPDATE', [userId]);
		if (!user.rowCount) throw new HttpError(401, "Session required");
		const result = await client.query<{ id: string }>(
			`INSERT INTO players (user_id) VALUES ($1)
			 ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id RETURNING id`, [userId]);
		await client.query("COMMIT");
		return result.rows[0];
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}
