# Mock room API

To run the API on your laptop against Render Postgres, use Node 24 and run the following from the repository root. Replace the example connection string with your dedicated demo database's **External Database URL** from Render. Keep it private.

```sh
cd backend/api
npm i
export DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/DB_NAME'
export PGSSLMODE=verify-full
npm start
```

`DATABASE_URL` selects the database; `PGSSLMODE=verify-full` tells the driver to encrypt the connection and verify the database server's identity. Run both exports in the same terminal as `npm start`. To use an existing local database instead, use `localhost` as the host and omit the TLS export if your local server does not use TLS (`unset PGSSLMODE` if already set).

The API creates its two demo tables on startup and listens on `PORT` (default `3000`). Guest identities and hashed tokens live in `guests`; each `rooms` row holds one game's state, locked during updates.

On Render use root **`backend/api`**, build **`npm i`**, start **`npm start`**, and health check **`/healthz`**. Set `DATABASE_URL` to your Render Postgres internal URL. Run a single instance: WebSocket broadcasts are local to the service. No AI or places keys are needed.

## Play through a room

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

`npm run typecheck` checks the TypeScript service. `npm test` starts a temporary local PostgreSQL cluster and exercises the HTTP and WebSocket flow with separate guest sessions (run as a non-root user).
