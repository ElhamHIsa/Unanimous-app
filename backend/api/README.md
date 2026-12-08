# Room API: local setup and staging

The API uses self-hosted Better Auth sessions for anonymous players and verified email/password accounts. Auth and rooms share one Postgres database (`DATABASE_URL`). Resend delivers account verification codes; anonymous play does not send mail.

## Run locally

Use Node 24. From the repository root:

```sh
cd backend/api
npm ci
export DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/DB_NAME'
export BETTER_AUTH_URL='http://localhost:3000'
# Generate once; keep the secret private and reuse it across restarts.
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
npm start
```

**Verification email:** Verify a sending domain in Resend, create a sending-only API key, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (an address on that domain) in `backend/.env` locally or the API service's secret environment on Render. Never put either setting in the Expo bundle. Without delivery, users cannot complete account creation; correct the configuration and use resend, not a verification bypass. Before rollout, use a controlled inbox on a phone to confirm delivery, enter the code, sign in, and verify that the guest's room and player ID are unchanged. Automated tests capture messages without calling Resend.

**Expo Go on a phone:** set `BETTER_AUTH_URL` to your computer's LAN address (e.g. `http://192.168.1.20:3000`, the same value as the app's `EXPO_PUBLIC_API_URL`) and also export `DEV_TRUSTED_ORIGINS='exp://192.168.1.20:8081'` (the `exp://` address Expo prints). Without it, login fails with "Invalid origin": Expo Go reports its own `exp://` origin instead of `unanimous://`. It accepts only exact `exp://` origins and is ignored when `NODE_ENV=production`.

`BETTER_AUTH_URL` is the public origin (scheme, host, and optional port), not the `/api/auth` path. Match it to the listener (`PORT` defaults to `3000`) or public proxy. For a remote Render database accessed from your laptop, use its external database URL and set `PGSSLMODE=verify-full` to verify the server's identity.

Start with an **empty schema** in the dedicated demo database. On startup the API applies its baseline idempotently: Better Auth tables, the auth-user-to-player mapping, and room state. Restarting with the same database and secret preserves sessions and rooms. There is no separate migration command, destructive reset, legacy `guests` table migration, or token conversion.

## Isolated staging checklist (not a live deployment)

1. In `backend/api`, run `npm run typecheck` and `npm test` (tests use disposable local Postgres; run as a non-root user).
2. For a staging Render web service, use root `backend/api`, build `npm ci`, start `npm start`, and health check `/healthz`. Use a **single instance**: room notifications are process-local. Configure `DATABASE_URL` with the staging database's internal URL, `BETTER_AUTH_SECRET` with a persistent staging-only secret, and `BETTER_AUTH_URL` with the public HTTPS origin.
3. Check `GET /healthz` for `{"ready":true}`. With [separate cookie jars](test/curl.md), sign in two players, verify `/me`, then create and join a room. Connect a member's WebSocket with its session cookie. Make a room change, observe `room.updated`, and fetch that member's snapshot. Sign out: `/me` and a new socket handshake must reject the old session, and its open socket must receive no further notifications.
4. Restart the staging service and confirm the other player's session and room still work. Do not use production data or change frontend hosting/configuration as part of this check.

Better Auth applies its production OTP limits (three send requests per minute and three verify requests per minute per resolved client IP). Check the API logs for a shared-IP-bucket warning on the deployed proxy path before rollout. Do not trust a client-supplied forwarding header or disable rate limiting to work around that warning.

For [Render frontend staging](../../README.md#deploy-staging-on-render), use one browser-facing HTTPS origin that proxies `/api/auth/*`, `/me`, `/rooms/*` (including WebSocket upgrades), and `/rooms` to the backend. A browser upgrade must have an `Origin` exactly matching `BETTER_AUTH_URL`. An authenticated native client may omit `Origin` but must still supply the session cookie. Never put credentials in the WebSocket URL.

See the [API reference](../../docs/api.md) for session, player identity, room and reconnect contracts. Browser/device integration and production rollout are separate work.
