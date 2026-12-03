# Unanimous server

The REST API for Unanimous, built with Express and Postgres. The data model is in [docs/erd.md](../docs/erd.md).

## Setup

You need Node 24 or later (see `.nvmrc`) and a Postgres database.

```sh
cd server
npm install
cp .env.example .env              # then fill in your database settings
node test_connection.js           # check the database is reachable
```

To create the tables, run [migration.sql](migration.sql) once against an empty database.

| Command | What it does |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start the server and restart it when files change |

The server listens on `PORT`, which defaults to 3000. All routes are under `/api`; `GET /api` returns `{ "message": "OK" }`.

### Environment variables

| Variable | Description |
|---|---|
| `PORT` | Port the server listens on (default `3000`) |
| `DB_URL` | Database host, e.g. your RDS endpoint |
| `DB_PORT` | Database port (default `5432`) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASS` | Database password |

## Conventions

- Request and response bodies are JSON. Fields use camelCase, for example `joinCode`.
- Records that belong to a room or participant are created under it, for example `POST /api/rooms/:roomId/options`. After that, each record has its own path, for example `/api/options/:id`.
- `PATCH` changes only the fields you send. Sending `null` keeps the current value.
- Fields marked as booleans must be JSON `true` or `false`, not strings.
- Lists are sorted oldest first, except a user's participations, which are newest first.

### Responses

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

## Routes

All paths below start with `/api`.

### Users

The user table is owned by Better Auth. These routes are mainly for development and testing.

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/users` | | All users |
| `POST` | `/users` | `id?`, `isAnonymous?` (boolean) | `id` defaults to a random UUID; `isAnonymous` to `false` |
| `GET` | `/users/:id` | | |
| `PATCH` | `/users/:id` | `isAnonymous` (boolean) | |
| `DELETE` | `/users/:id` | | Fails with `400` while the user is still a participant in a room |

User fields: `id`, `isAnonymous`, `createdAt`.

### Rooms

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/rooms` | | All rooms |
| `GET` | `/rooms?joinCode=ABC123` | | `[room]`, or `[]` if no room has that code |
| `POST` | `/rooms` | `joinCode`, `decisionMode`, `phase?` | |
| `GET` | `/rooms/:id` | | |
| `PATCH` | `/rooms/:id` | `joinCode?`, `decisionMode?`, `phase?` | |
| `DELETE` | `/rooms/:id` | | Also deletes the room's participants, options, votes and feedback |

Room fields: `id`, `joinCode` (unique), `decisionMode` (`unanimous` or `majority`), `phase` (`lobby`, `prompting`, `voting` or `completed`; defaults to `lobby`), `createdAt`.

### Participants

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

### Options

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/rooms/:roomId/options` | | The room's options |
| `POST` | `/rooms/:roomId/options` | `title`, `details?` | |
| `DELETE` | `/rooms/:roomId/options` | | Deletes all of the room's options and their votes, for a Unanimous retry. Returns `{ "deleted": n }` |
| `GET` | `/options/:id` | | |
| `PATCH` | `/options/:id` | `title?`, `details?` | |
| `DELETE` | `/options/:id` | | Also deletes the option's votes |

Option fields: `id`, `roomId`, `title`, `details`, `createdAt`.

### Votes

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

### Feedback

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/participants/:participantId/feedback` | | The participant's feedback |
| `GET` | `/rooms/:roomId/feedback` | | All feedback given in the room |
| `POST` | `/participants/:participantId/feedback` | `optionContext`, `accepted` (boolean), `reason?` | |
| `GET` | `/feedback/:id` | | |
| `PATCH` | `/feedback/:id` | `optionContext?`, `accepted?`, `reason?` | |
| `DELETE` | `/feedback/:id` | | |

Feedback fields: `id`, `participantId`, `optionContext` (what was swiped, for example `restaurant, reject`), `accepted`, `reason`, `createdAt`. Feedback isn't linked to an option, so clearing a room's options keeps it.

## Example

```sh
# Create a user and a room, then join the room as host
curl -X POST localhost:3000/api/users -H 'Content-Type: application/json' -d '{}'
curl -X POST localhost:3000/api/rooms -H 'Content-Type: application/json' \
  -d '{"joinCode": "ABC123", "decisionMode": "unanimous"}'
curl -X POST localhost:3000/api/rooms/<roomId>/participants -H 'Content-Type: application/json' \
  -d '{"userId": "<userId>", "displayName": "Ana", "role": "host"}'
```

## Not yet implemented

- **Authentication.** Any caller can read or change any record. The plan is to check Better Auth sessions and host permissions in the routes.
- **CORS.** Not needed by the React Native app, but a browser client would need it.
