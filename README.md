# Unanimous

Group decisions, settled by swiping. The host prompts an AI planning assistant for options, everyone swipes on them, and the room decides by unanimous agreement or majority vote.

## App flow

### 1. Onboarding
- **Welcome**: continue as a guest, or create an account, enter the emailed verification code, then sign in with your password. Verification alone does not interrupt guest play. Configure Resend on the API using the [backend instructions](backend/api/README.md).
- **Guest accounts**: signing up keeps your current seat and votes. Switching to an existing account or signing out can cost you access to your guest rooms.

### 2. Rooms
- **Rooms home**: create a room, join by code, or resume a recent room.
- **Create a room**: pick how the group decides.
  - **Unanimous**: everyone must agree on the same option.
  - **Majority**: the option with the most votes wins.
- **Room ready** (host): shows the room ID, participant count, a share link, and a **Start room** button.
- **Join a room**: enter the room code and the name you want to join as.
- **Lobby** (guests): shows who has joined and that the host is currently prompting.

### 3. Planning
- **Prompt** (host): a chat-style conversation with the planning assistant to refine options. Tap **Done** when finished.
- **Options preview** (everyone): browse the generated options, then tap **Next** to start swiping.

### 4. Swiping
- Swipe **right** to accept, **left** to reject, or **up** for a detailed view of the option.
- After a swipe, you can say why you accepted or rejected it. Reasons are saved and used to personalize future suggestions.

### 5. Results
- **Your decisions**: a summary of your choices, shown while you wait for others to finish.
- **Results**: depending on the room mode, the app shows the winning option, tied options, or, if a Unanimous room has no agreement, sends the group back to prompting.

See the [data model](docs/erd.md) and [architecture](docs/architecture.md) for the diagrams behind this flow.

## Deploy staging on Render

1. Reuse the existing staging API and Postgres. Follow the [API deployment checklist](backend/api/README.md) with a revision containing Better Auth. Confirm `/healthz` returns `{"ready":true}` **and** `/me` without cookies returns JSON with status 401. An HTML 404 on `/me` or `/api/auth/get-session` means the deployed routes do not match this frontend; check the deployed branch, commit and service root before proceeding. Preserve the database and secret; if upgrading from the old API, back up the database and use a clean schema rather than resetting it.
2. On the pushed deployment branch, create a Render **Web Service** in the API's region, with root directory `frontend`, runtime **Docker**, Dockerfile `./Dockerfile`, build context `.`, and health check `/healthz`. Set `API_UPSTREAM` on this service to the API's internal HTTP origin including its port, or its public HTTPS origin if private networking is unavailable. Use an origin only, without a path or trailing slash. Do not use the frontend's own address. Render supplies `PORT`; the container serves the web export and proxies HTTP and WebSocket requests.
3. Set `BETTER_AUTH_URL` **on the API** to the new **frontend** public HTTPS origin, then redeploy the API. Keep one API instance. No frontend secret, cross-origin cookie setting, or custom domain is needed. Through the frontend origin, verify `/healthz`, `/me` (JSON 401 before login), and a `/room/...` deep-link reload (frontend HTML).
4. For device builds, set `EXPO_PUBLIC_API_URL` in the EAS **preview** environment to the same frontend origin, with plain-text visibility so it is available during config resolution. Leave `EXPO_PUBLIC_USE_MOCK_API` unset or false. From `frontend`, use `npx eas-cli@latest build --profile staging --platform all` with your configured Expo project and signing credentials. Rebuild when changing origins. The staging and production profiles reject missing, non-HTTPS or loopback origins and explicit mock mode. The URL in a distributed app is public; do not put credentials in it.
5. Before any rollout, use separate guest sessions on web, iOS and Android to create/join a room, vote, receive a live update on the other client, disconnect/reconnect, upgrade a guest, resume a recent room and sign out. Verify native cold restore and background/foreground. Keep the offline demo a separate opt-in check. If deployment fails, restore the previous service revision and environment together; do not clear Postgres or rotate the session secret as a rollback step.

## Run the app locally

Use Node 24 and run `npm ci` in `frontend`. The default mode requires the [local API and Postgres](backend/api/README.md). Start each service in its own terminal.

**Web:** Start the backend with `PORT=3000` and `BETTER_AUTH_URL=http://localhost:8080` (keep the database and secret settings from the backend instructions). In `frontend`, run:

```sh
npx expo export --platform web
caddy run --config Caddyfile
```

Install [Caddy 2](https://caddyserver.com/docs/install) if needed. Open **http://localhost:8080**. The proxy serves `dist`, falls back to the app for `/room/...` deep links, and forwards `/api/auth/*`, `/me`, `/rooms`, `/rooms/*` (including WebSocket upgrades), and `/healthz`. Use the same hostname throughout, not a mix of `localhost` and `127.0.0.1`. Opening the real app on Metro's web port alone won't provide this routing.

**iOS / Android:** In `frontend/.env`, set `EXPO_PUBLIC_API_URL` to an absolute, device-reachable API origin, e.g. `http://192.168.1.20:3000` on a trusted development LAN. For that run set the backend's `BETTER_AUTH_URL` to the same origin; Android can send it as the WebSocket Origin. For simultaneous web/device testing use one reachable HTTPS proxy origin for both. Restart Expo after environment changes. Run `npm run ios` or `npm run android` with an SDK 58-compatible client. Use a development build if the installed client lacks a required native module. Prefer HTTPS where the OS disallows cleartext; do not relax production origin or transport checks.

**Offline demo:** Explicitly set `EXPO_PUBLIC_USE_MOCK_API=true` in `frontend/.env`, restart Expo (or re-export web), and leave the API stopped. Demo identities are separate; don't enter real credentials. Remove the flag or set it to `false` and restart/re-export to return to real mode. A connection error never switches modes.

The web demo persists rooms in the browser; the native demo resets on a cold start. On first demo use, legacy username-only accounts migrate to `username@demo.invalid` with their existing room history. Old bearer sessions are retired; a guest from the old demo cannot recover that seat by logging in.

**Verification before rollout:** Local Firefox testing used two isolated browser identities, Caddy, the exported app, and disposable Postgres. It covered guest create/join, live updates and reconnect, signup after locking/voting, failed and cancelled switches, successful login, logout, and separate offline room resume. iOS and Android export successfully, but on-device HTTP and WebSocket cookies, cold restore, foregrounding, and account switching remain unverified. Repeat the two-player flow through the actual same-origin staging proxy before directing users there; no staging or production deployment is part of this change.
