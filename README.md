# Unanimous

Group decisions, settled by swiping. The host prompts an AI planning assistant for options, everyone swipes on them, and the room decides by unanimous agreement or majority vote.

## App flow

### 1. Onboarding
- **Welcome**: continue as a guest, sign up, or log in with email and password.
- **Guest accounts**: signing up keeps your current seat and votes. Switching to an existing account or signing out can cost you access to your guest rooms.

### 2. Rooms
- **Rooms home**: create a room or join by code. Recent room history is available only in the offline demo for now.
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
