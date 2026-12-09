# Unanimous mock API

Use the configured public origin as the base URL (e.g. `http://localhost:3000` locally). Only Better Auth routes use the `/api/auth` prefix. For requests with a JSON body, set `Content-Type: application/json`. Where the reference says **no body**, leave the request body empty.

`/healthz` is public. `/me`, all room endpoints and the WebSocket handshake use the same Better Auth session cookie. Preserve `Set-Cookie` responses in a cookie jar; use separate jars for independent players. Neither `Authorization: Bearer` nor `POST /guests` is supported.

The examples follow Sam (host) and Jo (guest) in one majority room. Share the **code** to invite someone; use the **room `id`** for `:id` in paths and a published **option `id`** for `:optionId`. Only the host sees `conversation`, `draft` and `retryStatus`; each member sees only their own votes. No member receives individual feedback notes.

## 1. `GET /healthz` — check readiness

**Public · No body.** Checks that the API can query Postgres.

**200 OK**
```json
{"ready": true}
```

**503 Service Unavailable** — database check failed:
```json
{"ready": false}
```

## 2. Establish a session and read your player ID

| Better Auth endpoint | Request / purpose |
|---|---|
| `POST /api/auth/sign-in/anonymous` | Send `{}` to start playing without an account. |
| `POST /api/auth/sign-up/email` | Send `{"name":"Sam","email":"sam@example.com","password":"<new password>"}`. A new account receives an email code, not a session. Include the guest cookie to reserve a seat transfer; duplicate signups do not reserve one. |
| `POST /api/auth/email-otp/send-verification-otp` | Resend with `{"email":"sam@example.com","type":"email-verification"}`. Use the newest code. Respect `429` responses. |
| `POST /api/auth/email-otp/verify-email` | Send `{"email":"sam@example.com","otp":"<six digits>"}`. A code lasts five minutes and allows three attempts. Success verifies the address without changing the current session. |
| `POST /api/auth/sign-in/email` | Send `{"email":"sam@example.com","password":"<password>"}`. An unverified account with the correct password receives `403 EMAIL_NOT_VERIFIED`. Sign in from the original guest session to claim the reserved seat. An unrelated account never inherits guest activity. |
| `GET /api/auth/get-session` | Read Better Auth's session and user. This is not the game roster identity. |
| `POST /api/auth/sign-out` | Send `{}` with the session cookie to invalidate the session. |

Use the cookie from successful sign-in, not a token from the JSON body. Browser and command-line clients use `Origin: <public origin>`; Expo can send its `expo-origin` for `unanimous://`. Keep the guest cookie during signup, verification, resend, and failed login. There is no passwordless login or password-reset flow.

A guest session can reserve one account upgrade at a time. While it is pending, signing up with another address returns `409 GUEST_UPGRADE_PENDING`; it does not replace the first reservation. To finish the original upgrade, request a fresh code for its address if needed.

If the new account already has a separate player (for example it opened the app on another device first), a pending guest claim returns `409 GUEST_SEAT_CONFLICT`. Cancel to keep playing as the guest. Only after explicit confirmation, retry password sign-in with `x-unanimous-switch-account: 1` to switch without importing guest rooms, votes, or host rights. Access to the old guest seat may be lost.

**`GET /me` · Session required · No body.** Returns the stable game `playerId` used in the roster, host checks and votes. Do not send a player ID to prove identity. After a successful guest seat transfer, `/me` returns the same ID, even on a later login.

**200 OK**
```json
{"playerId":"00000000-0000-4000-8000-000000000001"}
```

**401 Unauthorized** — missing, expired or revoked session.

### `GET /rooms/mine` — recent rooms

**Registered account · No body.** Returns all rooms the current player created or joined, in all phases, newest room activity first (room ID ascending for ties). Creating a room or changing its saved state advances activity; reads and repeated unchanged actions do not. Example:

```json
[{"id":"10000000-0000-4000-8000-000000000001","code":"A1B2C3D4","decisionMode":"majority","phase":"lobby","role":"host","memberCount":2,"winnerTitles":[],"updatedAt":"2026-01-01T12:00:00.000Z"}]
```

Returns `200 []` for no rooms, `401` without a valid session, or `403` for an anonymous session. The roster role `guest` means non-host, not anonymous. Claiming the seat on verified sign-in preserves that player's rooms; switching accounts does not merge them. To resume an active room, open it by ID with the account session: no join request or new seat is needed. Completed and cancelled rooms are history-only on Home.

## 3. `POST /rooms` — create a room

**Session required.** The creator becomes host. `displayName` must be 1–50 characters after trimming; `decisionMode` is either `"majority"` or `"unanimous"`.

**Request**
```json
{"displayName": "Sam", "decisionMode": "majority"}
```

**201 Created** — host’s lobby:
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4",
  "decisionMode": "majority",
  "phase": "lobby",
  "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"}
  ],
  "options": [], "winners": [], "ownVotes": [],
  "progress": {"cast": 0, "required": 0},
  "conversation": [], "draft": [], "retryStatus": null
}
```

**400 Bad Request** — unsupported or missing mode:
```json
{"error": "Invalid decisionMode"}
```

**401 Unauthorized** — missing or invalid session (applies to all room routes).

## 4. `POST /rooms/join` — take a seat

**Session required.** Send the shared join code and a display name (1–50 characters). The code is case-insensitive. Only new members are blocked after the host starts; an existing member with the same player ID gets their current seat back.

**Request** — sent with Jo’s session cookie:
```json
{"code": "A1B2C3D4", "displayName": "Jo"}
```

**200 OK** — Jo’s lobby, without host-only fields:
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "lobby", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [], "winners": [], "ownVotes": [],
  "progress": {"cast": 0, "required": 0}
}
```

**404 Not Found** — unknown code:
```json
{"error": "Room not found"}
```

**409 Conflict** — new member joining after the lobby closed:
```json
{"error": "Roster locked"}
```

## 5. `POST /rooms/:id/start` — lock the roster

**Host only · No body.** Moves the room from `lobby` to `prompting`. Starting does not publish options.

**200 OK**
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "prompting", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [], "winners": [], "ownVotes": [],
  "progress": {"cast": 0, "required": 0},
  "conversation": [], "draft": [], "retryStatus": null
}
```

**403 Forbidden** — a non-host member tried to start the room:
```json
{"error": "Host only"}
```

## 6. `POST /rooms/:id/prompt` — preview suggestions privately

**Host only · Prompting phase.** Send `text` (1–1000 characters). Each turn records the reply, round and suggested ideas; only the latest draft can be published. The example uses the no-provider sample ideas and omits the per-turn `ideas` array for brevity. Guests cannot see the conversation or draft.

**Request**
```json
{"text": "Weekend ideas?"}
```

**200 OK**
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "prompting", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [], "winners": [], "ownVotes": [],
  "progress": {"cast": 0, "required": 0},
  "conversation": [{"round": 1, "text": "Weekend ideas?", "reply": "Here are three sample ideas."}],
  "draft": [
    {"id": "20000000-0000-4000-8000-000000000001", "title": "Picnic", "details": "Bring lunch to a park."},
    {"id": "20000000-0000-4000-8000-000000000002", "title": "Board games", "details": "Play a game together."},
    {"id": "20000000-0000-4000-8000-000000000003", "title": "Movie night", "details": "Pick a film to watch."}
  ],
  "retryStatus": null
}
```

**400 Bad Request** — missing or invalid prompt:
```json
{"error": "Expected text (1-1000 characters)"}
```

## 7. `POST /rooms/:id/publish` — open voting

**Host only · No body.** Publishes the latest draft. Everyone can now read the option titles and details; opening details does not cast a vote.

**200 OK**
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "voting", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [
    {"id": "20000000-0000-4000-8000-000000000001", "title": "Picnic", "details": "Bring lunch to a park."},
    {"id": "20000000-0000-4000-8000-000000000002", "title": "Board games", "details": "Play a game together."},
    {"id": "20000000-0000-4000-8000-000000000003", "title": "Movie night", "details": "Pick a film to watch."}
  ],
  "winners": [], "ownVotes": [], "progress": {"cast": 0, "required": 6},
  "conversation": [{"round": 1, "text": "Weekend ideas?", "reply": "Here are three sample ideas.", "published": true}],
  "draft": [], "retryStatus": null
}
```

**409 Conflict** — no draft yet, or room is not in `prompting`:
```json
{"error": "Cannot publish in the current room state"}
```

## 8. `PUT /rooms/:id/votes/:optionId` — accept or reject an option

**Room member only.** `accepted` is a JSON boolean. Omit `reason` to skip feedback; otherwise send 1–500 characters. A matching repeat does not double-count or edit the original vote. A recorded choice cannot be changed.

**Request** — Jo votes on Picnic (`:optionId` = `20000000-0000-4000-8000-000000000001`):
```json
{"accepted": true, "reason": "I'd like to be outdoors."}
```

**200 OK** — `progress` counts votes across the room, not just Jo’s:
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "voting", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [
    {"id": "20000000-0000-4000-8000-000000000001", "title": "Picnic", "details": "Bring lunch to a park."},
    {"id": "20000000-0000-4000-8000-000000000002", "title": "Board games", "details": "Play a game together."},
    {"id": "20000000-0000-4000-8000-000000000003", "title": "Movie night", "details": "Pick a film to watch."}
  ],
  "winners": [],
  "ownVotes": [{"option": "20000000-0000-4000-8000-000000000001", "accepted": true}],
  "progress": {"cast": 1, "required": 6}
}
```

The final required vote triggers the tally. In **majority**, every option tied for the most accepts wins (even if all got zero). In **unanimous**, every option everyone accepted wins. If none qualify, the response is already back in `prompting`: `round` increments, old votes/options are cleared, the host’s planning thread is retained, and `retryStatus` is `pending`. Use newly published option IDs for the next round.

**`POST /rooms/:id/retry` (host only).** On return to planning, send `{"round": 2}` using the current round number, optionally with the host's `near` location as for `/prompt`. The assistant uses the planning history and broad preferences from rejection notes, not the group chat. Its opening turn has no host `text`. Repeated calls for the same round do not add another turn. A host may see `generating` while a request is underway or `failed` if it needs a manual retry. On success, the host gets a private draft and `retryStatus: null`; voting resumes only after `/publish`.

**409 Conflict** — changing an existing vote or trying to cast a new one outside voting:
```json
{"error": "Vote is locked"}
```

## 9. `GET /rooms/:id` — read the room, progress or results

**Room member only · No body.** Use this throughout the game and after reconnecting. There is no separate results endpoint. Match `winners` IDs to `options` for display.

**200 OK** — Jo’s view after both players finish, with Picnic winning:
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "completed", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [
    {"id": "20000000-0000-4000-8000-000000000001", "title": "Picnic", "details": "Bring lunch to a park."},
    {"id": "20000000-0000-4000-8000-000000000002", "title": "Board games", "details": "Play a game together."},
    {"id": "20000000-0000-4000-8000-000000000003", "title": "Movie night", "details": "Pick a film to watch."}
  ],
  "winners": ["20000000-0000-4000-8000-000000000001"],
  "ownVotes": [
    {"option": "20000000-0000-4000-8000-000000000001", "accepted": true},
    {"option": "20000000-0000-4000-8000-000000000002", "accepted": false},
    {"option": "20000000-0000-4000-8000-000000000003", "accepted": false}
  ],
  "progress": {"cast": 6, "required": 6}
}
```

**403 Forbidden** — valid session, but the caller has no seat in this room:
```json
{"error": "Not a room member"}
```

## 10. `POST /rooms/:id/cancel` — end without a winner

**Host only · No body.** This is an alternative to finishing the game. A host may cancel in the lobby, during prompting, or while waiting for votes.

**200 OK** — alternative example: Sam cancels in the lobby just after Jo joins:
```json
{
  "id": "10000000-0000-4000-8000-000000000001",
  "code": "A1B2C3D4", "decisionMode": "majority", "phase": "cancelled", "round": 1,
  "roster": [
    {"id": "00000000-0000-4000-8000-000000000001", "displayName": "Sam", "role": "host"},
    {"id": "00000000-0000-4000-8000-000000000002", "displayName": "Jo", "role": "guest"}
  ],
  "options": [], "winners": [], "ownVotes": [],
  "progress": {"cast": 0, "required": 0},
  "conversation": [], "draft": [], "retryStatus": null
}
```

**409 Conflict** — cannot cancel a completed room:
```json
{"error": "Cannot cancel in the current room state"}
```

## 11. `WebSocket /rooms/:id/events` — know when to refresh

**Room member only.** Connect to `wss://<public-host>/rooms/:id/events` (`ws://` locally). Use the same session cookie as for HTTP. Browsers send the cookie on same-origin upgrades; the browser's `Origin` must exactly match `BETTER_AUTH_URL` (scheme, host and port). Native clients may omit `Origin` but must still send the cookie on the upgrade. Do not put credentials in the URL. No request body or subscription message is needed.

**101 Switching Protocols** — the successful handshake has no JSON body. When room state changes, the server sends this JSON **message** to connected members:
```json
{"type": "room.updated"}
```

Fetch `GET /rooms/:id` when connected and again when a message arrives. If disconnected, reconnect with a valid session and fetch again; missed events are not replayed. Expired and revoked sessions cannot continue receiving notifications.

**Rejected handshake examples** (HTTP status, **no JSON body**): `401 Unauthorized` for a missing or invalid session, `403 Forbidden` for a foreign Origin or a nonmember, or `404 Not Found` for an unknown room with an otherwise valid request.