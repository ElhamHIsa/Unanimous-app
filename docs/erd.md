# Unanimous: proposed data model

```mermaid
erDiagram
    USER ||--o| PLAYER : identifies
    PLAYER ||--o{ PARTICIPANT : occupies
    ROOM ||--|{ PARTICIPANT : includes
    ROOM ||--o{ ROOM_OPTION : offers
    PARTICIPANT ||--o{ VOTE : casts
    ROOM_OPTION ||--o{ VOTE : receives
    PARTICIPANT ||--o{ FEEDBACK : gives
    USER {
        string id PK
        boolean isAnonymous
        timestamp createdAt "Managed by Better Auth"
    }
    PLAYER {
        string id PK
        string user_id FK, UK
    }
    ROOM {
        string id PK
        string join_code UK
        string decision_mode
        enum phase "lobby, prompting, voting, completed"
        timestamptz created_at
    }
    PARTICIPANT {
        string id PK
        string room_id FK
        string player_id FK
        string display_name
        string role
        timestamptz created_at
    }
    ROOM_OPTION {
        string id PK
        string room_id FK
        string title
        string details
        timestamptz created_at
    }
    VOTE {
        string participant_id PK, FK
        string option_id PK, FK
        boolean accepted "NOT NULL"
        timestamptz created_at
    }
    FEEDBACK {
        string id PK
        string participant_id FK
        string option_context
        boolean accepted "NOT NULL"
        string reason
        timestamptz created_at
    }
```

`USER` is the Better Auth identity, including for guests. A validated session maps to a stable `PLAYER`; creating a new account from an anonymous session preserves that player ID. A room has at most one seat per player. The nickname is for display, not proof of identity. The diagram is a logical model: the backend stores the roster, options and votes in room-state JSONB, not separate participant, option and vote tables.

Each room has one host. **Start room** locks the participant list, including during retries. Existing participants can reconnect, but nobody new can join. Each participant can vote once per current option: `accepted` is `true` for a right swipe and `false` for a left swipe. No vote row means the participant has not voted on that option. Swiping up reads the details without casting a vote.

Feedback is optional and stores its own context (for example, *restaurant, reject, too expensive*). It does not depend on an option or vote surviving a retry. Guest feedback stays within its room; the host sees an anonymous group summary, not individual reasons.

Once everyone finishes, count accepts per option. Majority mode returns every option tied for the highest count. Unanimous mode returns options everyone accepted; if none qualify, retain the room, participants, and feedback, clear the old votes and options, and return the host to prompting. For completed rooms, membership links a signed-in user to their recent rooms, and the final options and votes explain the result.

See also: [Architecture](architecture.md).
