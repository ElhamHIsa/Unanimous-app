# Unanimous: proposed design

## Data model

```mermaid
erDiagram
    ACCOUNT o|--o{ PARTICIPANT : identifies
    ROOM ||--|{ PARTICIPANT : includes
    ROOM ||--o{ ROOM_OPTION : offers
    PARTICIPANT ||--o{ VOTE : casts
    ROOM_OPTION ||--o{ VOTE : receives
    PARTICIPANT ||--o{ FEEDBACK : gives
    ACCOUNT {
        string id PK
        string username UK
    }
    ROOM {
        string id PK
        string join_code UK
        string decision_mode
        string phase
    }
    PARTICIPANT {
        string id PK
        string room_id FK
        string account_id FK "nullable for guests"
        string display_name
        string role
    }
    ROOM_OPTION {
        string id PK
        string room_id FK
        string title
        string details
    }
    VOTE {
        string participant_id PK, FK
        string option_id PK, FK
        string decision
    }
    FEEDBACK {
        string id PK
        string participant_id FK
        string option_context
        string decision
        string reason
    }
```

Each room has one host. Joining by code creates a participant; a guest needs no account, and a nickname is not an identity across rooms. **Start room** locks the participant list, including during retries. Existing participants can reconnect, but nobody new can join. Each participant can accept or reject each current option in their room once. Swiping up reads the details without casting a vote.

Feedback is optional and stores its own context (for example, *restaurant, reject, too expensive*). It does not depend on an option or vote surviving a retry. Guest feedback stays within its room; the host sees an anonymous group summary, not individual reasons.

Once everyone finishes, count accepts per option. Majority mode returns every option tied for the highest count. Unanimous mode returns options everyone accepted; if none qualify, retain the room, participants, and feedback, clear the old votes and options, and return the host to prompting. For completed rooms, membership links a signed-in user to their recent rooms, and the final options and votes explain the result.

## Architecture

```mermaid
flowchart LR
    app["React Native app: host and participants"]
    api["TypeScript backend"]
    auth["Account authentication"]
    db[("Room and account data")]
    ai["AI planning assistant"]

    app -->|HTTPS: join, prompt, publish, vote| api
    api -->|WebSocket: lobby, options ready, progress, results| app
    api -->|Verify account sessions| auth
    api <-->|Membership, options, votes, feedback| db
    api -->|Host prompt and relevant preference summary| ai
    ai -->|Reply and suggested options| api
```

The backend authorizes room actions using an account session or a guest session tied to a participant. Only the host can start the room or publish options. When the host taps **Done**, the backend saves the options and room phase before notifying the room over WebSockets. Connected phones open the same preview automatically; a reconnecting phone fetches the saved state rather than relying on a missed event.

The backend tallies the votes, not the AI assistant. It sends completion progress while people are swiping, then publishes the result or returns the host to prompting with an anonymous feedback summary.

React Native, TypeScript, and WebSockets are design choices. Express, PostgreSQL, and Better Auth are candidates rather than requirements. Cloudflare is a possible host for AI inference; the model provider is undecided.
