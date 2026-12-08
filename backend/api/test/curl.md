# Play one majority game with curl

Start the API using the [backend instructions](../README.md). Run these commands in Bash with `curl` and `jq` in an empty private directory outside the checkout. The two files hold session credentials: do not print, share or commit them. For isolated staging, substitute the staging HTTPS origin below.

```bash
set -euo pipefail
umask 077
BASE_URL='http://localhost:3000'
curl -fsS "$BASE_URL/healthz" | jq -e '.ready == true'

# Usage: api <cookie jar> <path> [curl arguments]
api() {
  local jar=$1 path=$2
  shift 2
  curl -fsS -b "$jar" -c "$jar" -H "Origin: $BASE_URL" -H 'Content-Type: application/json' \
    "$@" "$BASE_URL$path"
}

for jar in sam.cookies jo.cookies; do
  : > "$jar"
  api "$jar" /api/auth/sign-in/anonymous -d '{}' >/dev/null
  api "$jar" /me | jq -e '.playerId'
done
```

Sam and Jo should have different player IDs. Create the room and join:

```bash
room=$(api sam.cookies /rooms -d '{"displayName":"Sam","decisionMode":"majority"}')
id=$(jq -er '.id' <<< "$room")
code=$(jq -er '.code' <<< "$room")
api jo.cookies /rooms/join -d "$(jq -nc --arg c "$code" '{code:$c,displayName:"Jo"}')" | jq .roster
```

For the WebSocket smoke check, now connect a member's client to `/rooms/$id/events` using the session cookie from that member's jar. See the [upgrade contract](../../../docs/api.md#11-websocket-roomsidevents--know-when-to-refresh). Keep the connection open while Sam starts the room:

```bash
api sam.cookies "/rooms/$id/start" -X POST | jq .phase
api jo.cookies "/rooms/$id" | jq '{phase,roster}'
api sam.cookies "/rooms/$id/prompt" -d '{"text":"Weekend ideas?"}' | jq .draft
published=$(api sam.cookies "/rooms/$id/publish" -X POST)
jq .options <<< "$published"
```

Expect a `room.updated` notification, not a room snapshot. Both players now accept Picnic and reject the other options:

```bash
for jar in sam.cookies jo.cookies; do
  while read -r option accepted; do
    api "$jar" "/rooms/$id/votes/$option" -X PUT -d "{\"accepted\":$accepted}" | jq .progress
  done < <(jq -r '.options[] | "\(.id) \(.title == "Picnic")"' <<< "$published")
done
api jo.cookies "/rooms/$id" | jq '{phase,winners,ownVotes}'
# Keep the old jar unchanged to verify server-side invalidation.
curl -fsS -b jo.cookies -H "Origin: $BASE_URL" -H 'Content-Type: application/json' \
  -d '{}' "$BASE_URL/api/auth/sign-out" >/dev/null
curl -sS -o /dev/null -w '%{http_code}\n' -b jo.cookies "$BASE_URL/me" # 401
api sam.cookies /api/auth/sign-out -d '{}' >/dev/null
rm sam.cookies jo.cookies
```

The final room snapshot should show `completed` and Picnic's ID as the only winner.

**Smoke-test verification and a guest upgrade:** Before the sign-out commands above, note Sam's `/me` player ID. Using `api sam.cookies` for every request, POST to `/api/auth/sign-up/email` with `name`, a controlled inbox `email`, and a fresh `password`; `/me` should still show the guest. POST to `/api/auth/email-otp/verify-email` with that `email` and the six-digit `otp` from the message (as a string). Confirm `/api/auth/get-session` still identifies the guest. POST to `/api/auth/sign-in/email` with the email and password. `/me` must return the original player ID and `/rooms/mine` must include Sam's room. Don't save the password or code in shell history.
