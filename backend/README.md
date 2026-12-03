# Unanimous server

The backend for Unanimous, built with Express and Postgres. One server provides two sets of routes:

- **The room flow** (`/guests`, `/rooms`, WebSocket events): the playable guest-only mock. Guests create and join rooms, the host prompts and publishes options, everyone votes, and the server tallies the result.
- **The CRUD API** (`/api/...`): plain create, read, update and delete on the tables in the [data model](../docs/erd.md).

Both use the same tables through the same models, so a room created in the room flow is visible under `/api`, and the other way round.

| Folder or file | What's in it |
|---|---|
| `src/server.ts` | The entry point: room flow routes, guest tokens, WebSocket events, and mounting `/api` |
| `src/room.ts` | The room flow's rules: who can do what in which phase, tallying, retry rounds |
| `models/` | One file per table, with the queries for it |
| `routes/`, `middleware/` | The CRUD API |
| `migrations/` | The database schema, as numbered SQL files |
| `db.js`, `transaction.js` | The shared database connection, and a helper to run several queries as one transaction |

## Setup

Use Node 24 and PostgreSQL.

```sh
cd backend
npm i
cp .env.example .env              # then fill in your database settings
node test_connection.js           # check the database is reachable
npm run migrate                   # create or update the tables
npm start
```

The server listens on `PORT` (default `3000`).

`npm run migrate` applies the SQL files in [migrations/](migrations/) that the database hasn't had yet, and records them in a `schema_migrations` table. Run it again whenever a new file is added there. To change the schema, add a new numbered file instead of editing an old one.

| Command | What it does |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start the server and restart it when files change |
| `npm run migrate` | Apply any database migrations that haven't run yet |
| `npm run typecheck` | Check the TypeScript service |
| `npm test` | Start a temporary local PostgreSQL cluster and exercise the HTTP and WebSocket room flow with separate guest sessions (run as a non-root user) |

### Environment variables

Set either `DATABASE_URL` or the `DB_*` variables. `DATABASE_URL` wins if both are set.

| Variable | Description |
|---|---|
| `PORT` | Port the server listens on (default `3000`) |
| `DATABASE_URL` | PostgreSQL connection URL, e.g. your Render Postgres internal URL |
| `DB_URL` | Database host, e.g. your RDS endpoint (connects over SSL) |
| `DB_PORT` | Database port (default `5432`) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASS` | Database password |

### Deploying on Render

On Render use root **`backend`**, build **`npm i`**, start **`npm run migrate && npm start`**, and health check **`/healthz`**. Set `DATABASE_URL` to your Render Postgres internal URL. Run a single instance: WebSocket broadcasts are local to the service. No AI or places keys are needed.

## Room flow

Full reference with example requests and responses: [docs/api.md](../docs/api.md). These paths start at `/`, not `/api`.

A guest is an anonymous row in `user` plus a hashed token in `guest_session`. A room's state is spread over `room`, `participant`, `room_option`, `room_prompt`, `vote` and `feedback`. Each change runs in one transaction that locks the room's row, so two requests can't change the same room at once.

Send JSON bodies with `Content-Type: application/json`. `POST /guests` returns `{id, token}`. Save the token and send `Authorization: Bearer <token>` with every room request. Create a different guest for each phone.

| Method and path | Who / body |
|---|---|
| `POST /rooms` | Host: `{"displayName":"Sam","decisionMode":"majority"}` (`unanimous` also supported). Returns `id` and `code` in the snapshot. |
| `POST /rooms/join` | Guest: `{"code":"<code>","displayName":"Jo"}`. New members may only join the lobby. |
| `POST /rooms/:id/start` | Host: lock roster and open prompting. |
| `POST /rooms/:id/prompt` | Host: `{"text":"Weekend ideas?"}`. Get a canned reply and three fixture options. |
| `POST /rooms/:id/publish` | Host: make the draft visible and start voting. |
| `PUT /rooms/:id/votes/:optionId` | Member: `{"accepted":true,"reason":"Sounds fun"}`. Send once after entering or skipping the optional reason. A vote cannot be changed. |
| `GET /rooms/:id` | Member: restore roster, options, own votes, progress and winner IDs. Host also sees conversation, draft and retry summary. |
| `POST /rooms/:id/cancel` | Host: close an unfinished room without a winner. |

After all members vote on all options, majority returns every top-scoring option; unanimous returns every option accepted by everyone. If nobody agrees in unanimous mode, the same members start a new round at prompting. Old option IDs cannot be reused.

Connect to `wss://<service>/rooms/:id/events` (`ws://` locally) with the same bearer header using a native client. Fetch the snapshot when connected and again on `{"type":"room.updated"}`. On disconnect, reconnect and fetch; events are not replayed. Browser WebSocket clients cannot attach custom headers. Treat tokens as credentials. This is a guest-only demo: use fictional feedback, not personal data.

## CRUD API

All CRUD routes are under `/api`; `GET /api` returns `{ "message": "OK" }`.

### Conventions

- Request and response bodies are JSON. Fields use camelCase, for example `joinCode`.
- Records that belong to a room or participant are created under it, for example `POST /api/rooms/:roomId/options`. After that, each record has its own path, for example `/api/options/:id`.
- `PATCH` changes only the fields you send. Sending `null` keeps the current value.
- Fields marked as booleans must be JSON `true` or `false`, not strings.
- Lists are sorted oldest first, except a user's participations, which are newest first.

#### Responses

| Status | When |
|---|---|
| `200` | Read or update succeeded; the body is the record or list |
| `201` | Create succeeded; the body is the new record |
| `204` | Delete succeeded; no body |
| `400` | Missing field, invalid value, malformed JSON, or a reference to a record that doesn't exist |
| `404` | The record or route doesn't exist |
| `409` | Duplicate: join code in use, user already in the room, second host, or second vote on an option |
| `500` | Unexpected server error |

Errors look like this:

```json
{ "error": "Already exists", "detail": "Key (join_code)=(ABC123) already exists." }
```

`detail` is included only for database errors.

### Routes

All paths below start with `/api`.

#### Users

The user table is owned by Better Auth. These routes are mainly for development and testing.

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/users` | | All users |
| `POST` | `/users` | `id?`, `isAnonymous?` (boolean) | `id` defaults to a random UUID; `isAnonymous` to `false` |
| `GET` | `/users/:id` | | |
| `PATCH` | `/users/:id` | `isAnonymous` (boolean) | |
| `DELETE` | `/users/:id` | | Fails with `400` while the user is still a participant in a room |

User fields: `id`, `isAnonymous`, `createdAt`.

#### Rooms

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/rooms` | | All rooms |
| `GET` | `/rooms?joinCode=ABC123` | | `[room]`, or `[]` if no room has that code |
| `POST` | `/rooms` | `joinCode`, `decisionMode`, `phase?` | |
| `GET` | `/rooms/:id` | | |
| `PATCH` | `/rooms/:id` | `joinCode?`, `decisionMode?`, `phase?`, `round?` | |
| `DELETE` | `/rooms/:id` | | Also deletes the room's participants, options, votes and feedback |

Room fields: `id`, `joinCode` (unique), `decisionMode` (`unanimous` or `majority`), `phase` (`lobby`, `prompting`, `voting`, `completed` or `cancelled`; defaults to `lobby`), `round` (starts at 1; a Unanimous room with no agreement moves to the next round), `createdAt`.

#### Participants

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/rooms/:roomId/participants` | | Everyone in the room |
| `GET` | `/rooms/:roomId/participants?userId=…` | | `[participant]` for that user, or `[]` |
| `POST` | `/rooms/:roomId/participants` | `userId`, `displayName`, `role?` | `role` defaults to `guest` |
| `GET` | `/users/:userId/participants` | | A user's participations, newest first (recent rooms) |
| `GET` | `/participants/:id` | | |
| `PATCH` | `/participants/:id` | `displayName?`, `role?` | |
| `DELETE` | `/participants/:id` | | Also deletes their votes and feedback |

Participant fields: `id`, `roomId`, `userId`, `displayName`, `role` (`host` or `guest`), `createdAt`. A user can join a room only once, and a room can have only one host.

#### Options

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/rooms/:roomId/options` | | The room's options, drafts included, in `position` order |
| `POST` | `/rooms/:roomId/options` | `title`, `details?`, `published?` (boolean), `position?` | |
| `DELETE` | `/rooms/:roomId/options` | | Deletes all of the room's options and their votes, for a Unanimous retry. Returns `{ "deleted": n }` |
| `GET` | `/options/:id` | | |
| `PATCH` | `/options/:id` | `title?`, `details?`, `published?` (boolean), `position?` | |
| `DELETE` | `/options/:id` | | Also deletes the option's votes |

Option fields: `id`, `roomId`, `title`, `details`, `published` (`false` = the host's private draft, `true` = visible to everyone; defaults to `false`), `position` (sort order within the room; defaults to 0), `createdAt`.

#### Votes

A vote is identified by its participant and option, so it has no `id` of its own.

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/participants/:participantId/votes` | | The participant's votes |
| `GET` | `/options/:optionId/votes` | | Votes on the option, for counting |
| `POST` | `/participants/:participantId/votes` | `optionId`, `accepted` (boolean) | `true` = right swipe, `false` = left swipe. One vote per option |
| `GET` | `/participants/:participantId/votes/:optionId` | | |
| `PATCH` | `/participants/:participantId/votes/:optionId` | `accepted` (boolean) | |
| `DELETE` | `/participants/:participantId/votes/:optionId` | | |

Vote fields: `participantId`, `optionId`, `accepted`, `createdAt`.

#### Feedback

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/participants/:participantId/feedback` | | The participant's feedback |
| `GET` | `/rooms/:roomId/feedback` | | All feedback given in the room |
| `POST` | `/participants/:participantId/feedback` | `optionContext`, `accepted` (boolean), `reason?`, `round?` | |
| `GET` | `/feedback/:id` | | |
| `PATCH` | `/feedback/:id` | `optionContext?`, `accepted?`, `reason?` | |
| `DELETE` | `/feedback/:id` | | |

Feedback fields: `id`, `participantId`, `optionContext` (what was swiped, for example `restaurant, reject`), `accepted`, `reason`, `round` (the room's round when it was given; defaults to 1), `createdAt`. Feedback isn't linked to an option, so clearing a room's options keeps it.

### Example

```sh
# Create a user and a room, then join the room as host
curl -X POST localhost:3000/api/users -H 'Content-Type: application/json' -d '{}'
curl -X POST localhost:3000/api/rooms -H 'Content-Type: application/json' \
  -d '{"joinCode": "ABC123", "decisionMode": "unanimous"}'
curl -X POST localhost:3000/api/rooms/<roomId>/participants -H 'Content-Type: application/json' \
  -d '{"userId": "<userId>", "displayName": "Ana", "role": "host"}'
```

## Not yet implemented

- **Authentication on the CRUD API.** Any caller can read or change any record under `/api`, including rooms that are being played. The room flow already requires a guest token. The plan is to check Better Auth sessions and host permissions in the routes.
- **Better Auth.** Guest tokens in `guest_session` stand in for Better Auth sessions.
- **Real suggestions.** The planning assistant's reply and options are fixed samples.
- **CORS.** Not needed by the React Native app, but a browser client would need it.
