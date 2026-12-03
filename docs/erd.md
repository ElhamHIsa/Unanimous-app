# Unanimous: proposed data model

```mermaid
erDiagram
    USER ||--o{ PARTICIPANT : identifies
    USER ||--o{ GUEST_SESSION : authenticates
    ROOM ||--o{ ROOM_PROMPT : records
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
    ROOM {
        string id PK
        string join_code UK
        string decision_mode
        enum phase "lobby, prompting, voting, completed, cancelled"
        int round "Starts at 1"
        timestamptz created_at
    }
    GUEST_SESSION {
        string token_hash PK
        string user_id FK
        timestamptz created_at
    }
    ROOM_PROMPT {
        string id PK
        string room_id FK
        string text
        string reply
        timestamptz created_at
    }
    PARTICIPANT {
        string id PK
        string room_id FK
        string user_id FK
        string display_name
        string role
        timestamptz created_at
    }
    ROOM_OPTION {
        string id PK
        string room_id FK
        string title
        string details
        boolean published "false = host's draft"
        int position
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
        int round
        timestamptz created_at
    }
```

`USER` is the Better Auth identity, including for guests. A guest joins with a code and nickname without signing up: the app gets an anonymous session, then the backend creates one participant per `(room_id, user_id)`. The nickname is for display, not proof of identity.

Until Better Auth is wired in, `GUEST_SESSION` stands in for its session table: it holds the hash of each guest's bearer token.

The host can cancel a room that hasn't completed. While prompting, the host's conversation with the planning assistant is kept in `ROOM_PROMPT`, and suggested options stay a private draft (`published` is false) until the host publishes them.

Each room has one host. **Start room** locks the participant list, including during retries. Existing participants can reconnect, but nobody new can join. Each participant can vote once per current option: `accepted` is `true` for a right swipe and `false` for a left swipe. No vote row means the participant has not voted on that option. Swiping up reads the details without casting a vote.

Feedback is optional and stores its own context (for example, *restaurant, reject, too expensive*). It does not depend on an option or vote surviving a retry. Guest feedback stays within its room; the host sees an anonymous group summary, not individual reasons.

Once everyone finishes, count accepts per option. Majority mode returns every option tied for the highest count. Unanimous mode returns options everyone accepted; if none qualify, retain the room, participants, and feedback, clear the old votes, options and conversation, move the room to its next `round`, and return the host to prompting. Feedback records the round it was given in, so the host's summary covers the round that just ended. For completed rooms, membership links a signed-in user to their recent rooms, and the final options and votes explain the result.

See also: [Architecture](architecture.md).
