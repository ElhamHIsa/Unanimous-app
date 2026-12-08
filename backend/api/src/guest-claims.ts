import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth";
import { getCurrentAdapter, runWithTransaction } from "@better-auth/core/context";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import type { DBTransactionAdapter } from "@better-auth/core/db/adapter";
import { db } from "./db/database.ts";

const sessionRead = { disableCookieCache: true, disableRefresh: true };

function pendingUpgradeError() {
	return new APIError("CONFLICT", {
		code: "GUEST_UPGRADE_PENDING",
		message: "Finish verifying and signing in to the account you already started from this guest session before creating another.",
	});
}

function lockActiveSession(tx: DBTransactionAdapter, sessionId: string, guestId: string) {
	return tx.updateMany({
		model: "session",
		where: [{ field: "id", value: sessionId }, { field: "userId", value: guestId },
			{ field: "expiresAt", operator: "gt", value: new Date() }],
		update: { userId: guestId },
	});
}

export const guestBindingHooks = {
	account: {
		create: {
			async before(account, ctx) {
				if (ctx?.path !== "/sign-up/email" || account.providerId !== "credential") return;
				const guest = await getSessionFromCtx(ctx, sessionRead);
				if (!guest?.user.isAnonymous) return;
				// linkAccount is inside the real signup transaction; synthetic duplicate
				// responses never create a credential account or reach this hook.
				const tx = await getCurrentAdapter(ctx.context.adapter);
				const sessionId = guest.session.id;
				const active = await lockActiveSession(tx, sessionId, guest.user.id);
				if (!active) return;
				if (await tx.findOne({ model: "guestUpgrade", where: [{ field: "id", value: sessionId }] })) {
					throw pendingUpgradeError();
				}
				await tx.create({
					model: "guestUpgrade", forceAllowId: true,
					data: { id: sessionId, accountId: account.userId },
				});
			},
		},
	},
} satisfies NonNullable<BetterAuthOptions["databaseHooks"]>;

export const guestClaims = {
	id: "guest-claims",
	schema: {
		players: { fields: { userId: { type: "string", fieldName: "user_id", unique: true } } },
		guestUpgrade: {
			modelName: "pending_guest_upgrades",
			fields: { accountId: { type: "string", fieldName: "account_id", unique: true } },
		},
	},
	hooks: {
		before: [{
			matcher: ctx => ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email",
			handler: createAuthMiddleware(async ctx => {
				const guest = await getSessionFromCtx(ctx, sessionRead);
				if (!guest?.user.isAnonymous) return;
				if (ctx.path === "/sign-up/email") {
					// Compare only with this session's bound address, not the requested
					// address in the user table: existing and new addresses behave alike.
					if (typeof ctx.body?.email !== "string") return;
					const pending = await db.query<{ email: string }>(
						`SELECT u.email FROM pending_guest_upgrades g JOIN "user" u ON u.id = g.account_id
						 WHERE g.id = $1`, [guest.session.id]);
					if (pending.rows[0] && pending.rows[0].email !== ctx.body.email.toLowerCase()) {
						throw pendingUpgradeError();
					}
					return;
				}
				const explicitSwitch = ctx.headers?.get("x-unanimous-switch-account") === "1";
				const { adapter, internalAdapter } = ctx.context;
				// In 1.7.29 signInEmail checks the password and emailVerified first,
				// then creates a session without a transaction, then writes the cookie.
				// Wrap *this request's* createSession so failure rolls everything back.
				const createSession: typeof internalAdapter.createSession = async (...args) =>
					runWithTransaction(adapter, async () => {
						const tx = await getCurrentAdapter(adapter);
						const accountId = args[0];
						const sessionWhere = [{ field: "id", value: guest.session.id }];
						const active = await lockActiveSession(tx, guest.session.id, guest.user.id);
						const binding = active && await tx.findOne({
							model: "guestUpgrade",
							where: [...sessionWhere, { field: "accountId", value: accountId }],
						});
						if (active && binding) {
							// Lock both user rows (including the case of absent player rows).
							// /me takes the same user lock before allocating a player.
							await tx.updateMany({ model: "user", where: [{ field: "id", value: guest.user.id }],
								update: { isAnonymous: true } });
							await tx.updateMany({ model: "user", where: [{ field: "id", value: accountId }, { field: "emailVerified", value: true }],
								update: { emailVerified: true } });
							const destination = await tx.findOne({ model: "players", where: [{ field: "userId", value: accountId }] });
							if (destination && !explicitSwitch) throw new APIError("CONFLICT", {
								code: "GUEST_SEAT_CONFLICT", message: "This account already has a player. Keep playing as guest or switch to the account.",
							});
							if (!destination) {
								await tx.updateMany({ model: "players", where: [{ field: "userId", value: guest.user.id }],
									update: { userId: accountId } });
								await tx.delete({ model: "user", where: [{ field: "id", value: guest.user.id }] });
							} else {
								await tx.delete({ model: "session", where: sessionWhere });
							}
						} else if (active) {
							// Preserve the anonymous plugin's normal existing-account login:
							// discard the unrelated guest, never import its player.
							await tx.delete({ model: "user", where: [{ field: "id", value: guest.user.id }] });
						}
						return internalAdapter.createSession(...args);
					});
				return { context: { context: { internalAdapter: { createSession } } } };
			}),
		}],
	},
} satisfies BetterAuthPlugin;
