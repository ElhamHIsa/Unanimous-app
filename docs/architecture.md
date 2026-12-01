# Unanimous: proposed architecture

```mermaid
flowchart LR
    app["React Native app: host and participants"]
    subgraph backend["TypeScript backend"]
        api["Room API and WebSocket handler"]
        auth["Better Auth"]
    end
    db[("Room and account data")]
    ai["AI planning assistant"]

    app -->|HTTPS: join, prompt, publish, vote| api
    app -->|Username and password, Google, or guest| auth
    api -->|WebSocket: lobby, options ready, progress, results| app
    api -->|Validate session| auth
    auth <-->|Users and sessions| db
    api <-->|Membership, options, votes, feedback| db
    api -->|Host prompt and relevant preference summary| ai
    ai -->|Reply and suggested options| api
```

For the prototype, Better Auth handles username/password sign-in (Username plugin), Google sign-in, and guests (Anonymous plugin). The room API uses the authenticated user ID to check membership and role. Only the host can start the room or publish options.

When the host taps **Done**, the backend saves the options and room phase before notifying the room over WebSockets. Connected phones open the preview automatically. After a disconnect, the app opens a new WebSocket using its existing session. If the session is valid and the user is already a participant, the app fetches the current room state and their saved votes. This restores their seat without reopening the room.

The backend tallies the votes, not the AI assistant. It sends completion progress while people are swiping, then publishes the result or returns the host to prompting with an anonymous feedback summary.

React Native, TypeScript, WebSockets, and Better Auth are design choices. Express and PostgreSQL are candidates rather than requirements. Cloudflare is a possible host for AI inference; the model provider is undecided.

See also: [Data model](erd.md).
