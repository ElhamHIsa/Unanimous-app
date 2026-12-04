# Play one majority game with curl

Follow Sam (host) and Jo (guest) through the [API reference](../../../docs/api.md).
Run the commands in order in the same Bash terminal with `curl` and `jq` installed.
Each request pipes its response to `jq .` for indentation and a trailing newline.

### 1. Check readiness

Start the API using the [backend instructions](../README.md), or replace the local
URL below with your Render service URL (no trailing slash or `/api`).

```bash
BASE_URL='http://localhost:3000'
curl -sS "$BASE_URL/healthz" | jq .
```

Continue when `ready` is `true`.

### 2. Create two identities

Create Sam first. Copy the `token` value, **not** the `id`. At the hidden prompt,
paste the token without quotes and press Enter. Keep both players' tokens private.

```bash
curl -sS -X POST "$BASE_URL/guests" | jq .
read -rs -p "Sam's token: " SAM_TOKEN; echo
```

Repeat for Jo using the **new** response:

```bash
curl -sS -X POST "$BASE_URL/guests" | jq .
read -rs -p "Jo's token: " JO_TOKEN; echo
```

### 3. Create the room as Sam

```bash
curl -sS "$BASE_URL/rooms" -H "Authorization: Bearer $SAM_TOKEN" \
  -H 'Content-Type: application/json' -d '{"displayName":"Sam","decisionMode":"majority"}' | jq .
```

Replace the placeholders with the top-level `id` and `code` from Sam's lobby.
Use the code to join and the ID for room URLs.

```bash
ROOM_ID='<room id>'
JOIN_CODE='<room code>'
```

### 4. Join as Jo

```bash
curl -sS "$BASE_URL/rooms/join" -H "Authorization: Bearer $JO_TOKEN" \
  -H 'Content-Type: application/json' -d "{\"code\":\"$JOIN_CODE\",\"displayName\":\"Jo\"}" | jq .
```

Check that `roster` includes both Sam and Jo before starting.

### 5. Start the room as Sam

```bash
curl -sS -X POST "$BASE_URL/rooms/$ROOM_ID/start" -H "Authorization: Bearer $SAM_TOKEN" | jq .
```

### 6. Ask for suggestions as Sam

```bash
curl -sS "$BASE_URL/rooms/$ROOM_ID/prompt" -H "Authorization: Bearer $SAM_TOKEN" \
  -H 'Content-Type: application/json' -d '{"text":"Weekend ideas?"}' | jq .
```

Sam can see the three suggestions in `draft`. Voting is not open yet.

### 7. Publish the options as Sam

```bash
curl -sS -X POST "$BASE_URL/rooms/$ROOM_ID/publish" -H "Authorization: Bearer $SAM_TOKEN" | jq .
```

Check for `phase: "voting"`. In the **published `options`**, find each title
and copy its `id` into the matching variable below.

```bash
PICNIC_ID='<Picnic id>'
GAMES_ID='<Board games id>'
MOVIE_ID='<Movie night id>'
```

### 8. Cast all six votes

Sam accepts Picnic and rejects the other two:

```bash
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$PICNIC_ID" -H "Authorization: Bearer $SAM_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":true}' | jq .
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$GAMES_ID" -H "Authorization: Bearer $SAM_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":false}' | jq .
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$MOVIE_ID" -H "Authorization: Bearer $SAM_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":false}' | jq .
```

Jo makes the same choices using Jo's token. The last vote triggers the tally.

```bash
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$PICNIC_ID" -H "Authorization: Bearer $JO_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":true}' | jq .
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$GAMES_ID" -H "Authorization: Bearer $JO_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":false}' | jq .
curl -sS -X PUT "$BASE_URL/rooms/$ROOM_ID/votes/$MOVIE_ID" -H "Authorization: Bearer $JO_TOKEN" \
  -H 'Content-Type: application/json' -d '{"accepted":false}' | jq .
```

### 9. Read the result as Jo

```bash
curl -sS "$BASE_URL/rooms/$ROOM_ID" -H "Authorization: Bearer $JO_TOKEN" | jq .
```

Look for `phase: "completed"` and `progress: {"cast":6,"required":6}`.
The only ID in `winners` should match the `options` entry titled `Picnic`.