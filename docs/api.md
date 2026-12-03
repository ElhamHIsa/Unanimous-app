# Unanimous mock API

Use the Render **web service URL** as the base URL. For example, `https://your-service.onrender.com`. Paths start at `/`, not `/api`. For requests with a JSON body, set `Content-Type: application/json`. Where the reference says **no body**, leave the request body empty.

`/healthz` and `/guests` are public. For every `/rooms` request, including the WebSocket handshake, send `Authorization: Bearer <token>` using the token from `POST /guests`. Each player needs a separate token. Keep it private and save it to resume the same seat; a display name is not a credential.

The examples follow Sam (host) and Jo (guest) in one majority room. IDs, join code and token are illustrative. Share the **code** to invite someone; use the **room `id`** for `:id` in paths and a published **option `id`** for `:optionId`. Room endpoints return the room as seen by the caller. Only the host sees `conversation`, `draft` and `retrySummary`; each member sees only their own votes.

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

## 2. `POST /guests` — get a guest identity

**Public · No body.** Call once per player, not once per room. The response `id` identifies that player in the roster. Use `token`, not `id`, in the bearer header.

**201 Created**
```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "token": "example-only-replace-with-your-returned-token"
}
```

**500 Internal Server Error** — the service could not create the guest:
```json
{"error": "Internal error"}
```

## 3. `POST /rooms` — create a room

**Guest token required.** The creator becomes host. `displayName` must be 1–50 characters after trimming; `decisionMode` is either `"majority"` or `"unanimous"`.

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
  "conversation": [], "draft": [], "retrySummary": null
}
```

**400 Bad Request** — unsupported or missing mode:
```json
{"error": "Invalid decisionMode"}
```

**401 Unauthorized** — missing or invalid bearer token (applies to all room routes):
```json
{"error": "Guest token required"}
```

## 4. `POST /rooms/join` — take a seat

**Guest token required.** Send the shared join code and a display name (1–50 characters). The code is case-insensitive. Only new members are blocked after the host starts; an existing member using the same token gets their current seat back.

**Request** — sent with Jo’s token:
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
  "conversation": [], "draft": [], "retrySummary": null
}
```

**403 Forbidden** — a non-host member tried to start the room:
```json
{"error": "Host only"}
```

## 6. `POST /rooms/:id/prompt` — preview suggestions privately

**Host only · Prompting phase.** Send `text` (1–1000 characters). The mock appends a canned reply and replaces the draft with three fixture options; it does not interpret the prompt. Guests cannot see the conversation or draft.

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
  "conversation": [{"text": "Weekend ideas?", "reply": "Here are three sample ideas."}],
  "draft": [
    {"id": "20000000-0000-4000-8000-000000000001", "title": "Picnic", "details": "Bring lunch to a park."},
    {"id": "20000000-0000-4000-8000-000000000002", "title": "Board games", "details": "Play a game together."},
    {"id": "20000000-0000-4000-8000-000000000003", "title": "Movie night", "details": "Pick a film to watch."}
  ],
  "retrySummary": null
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
  "conversation": [{"text": "Weekend ideas?", "reply": "Here are three sample ideas."}],
  "draft": [], "retrySummary": null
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

The final required vote triggers the tally. In **majority**, every option tied for the most accepts wins (even if all got zero). In **unanimous**, every option everyone accepted wins. If none qualify, the response is already back in `prompting`: `round` increments, old votes/options are cleared, and the host sees an anonymous `retrySummary`. Use newly published option IDs for the next round.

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

**403 Forbidden** — valid guest token, but the caller has no seat in this room:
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
  "conversation": [], "draft": [], "retrySummary": null
}
```

**409 Conflict** — cannot cancel a completed room:
```json
{"error": "Cannot cancel in the current room state"}
```

## 11. `WebSocket /rooms/:id/events` — know when to refresh

**Room member only.** Connect to `wss://your-service.onrender.com/rooms/:id/events` (`ws://` locally). Use a client that supports the bearer header on the upgrade request. Do not put the token in the URL. No request body or subscription message is needed.

**101 Switching Protocols** — the successful handshake has no JSON body. When room state changes, the server sends this JSON **message** to connected members:
```json
{"type": "room.updated"}
```

Fetch `GET /rooms/:id` when connected and again when a message arrives. If disconnected, reconnect with the saved token and fetch again; missed events are not replayed.

**Rejected handshake examples** (HTTP status, **no JSON body**): `401 Unauthorized` for a missing or invalid token on an existing room, `403 Forbidden` for a nonmember, or `404 Not Found` for an unknown room.