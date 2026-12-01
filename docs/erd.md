# Unanimous: proposed data model

```mermaid
erDiagram
    USER ||--o{ PARTICIPANT : identifies
    ROOM ||--|{ PARTICIPANT : includes
    ROOM ||--o{ ROOM_OPTION : offers
    PARTICIPANT ||--o{ VOTE : casts
    ROOM_OPTION ||--o{ VOTE : receives
    PARTICIPANT ||--o{ FEEDBACK : gives
    USER {
        string id PK
        boolean isAnonymous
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
        string user_id FK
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

`USER` is the Better Auth identity, including for guests. A guest joins with a code and nickname without signing up: the app gets an anonymous session, then the backend creates one participant per `(room_id, user_id)`. The nickname is for display, not proof of identity.

Each room has one host. **Start room** locks the participant list, including during retries. Existing participants can reconnect, but nobody new can join. Each participant can accept or reject each current option in their room once. Swiping up reads the details without casting a vote.

Feedback is optional and stores its own context (for example, *restaurant, reject, too expensive*). It does not depend on an option or vote surviving a retry. Guest feedback stays within its room; the host sees an anonymous group summary, not individual reasons.

Once everyone finishes, count accepts per option. Majority mode returns every option tied for the highest count. Unanimous mode returns options everyone accepted; if none qualify, retain the room, participants, and feedback, clear the old votes and options, and return the host to prompting. For completed rooms, membership links a signed-in user to their recent rooms, and the final options and votes explain the result.

See also: [Architecture](architecture.md).
