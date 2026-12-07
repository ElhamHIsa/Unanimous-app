# Unanimous: proposed architecture

```mermaid
flowchart LR
    app["React Native app: host and participants"]
    subgraph backend["Render web service: Express and TypeScript"]
        api["Room API and WebSocket handler"]
        auth["Better Auth"]
    end
    db[("Render Postgres")]
    ai["AI planning assistant"]
    places["Places API"]

    app -->|HTTPS: join, prompt, publish, vote| api
    app -->|Email and password, or anonymous session| auth
    api -->|WebSocket: lobby, options ready, progress, results| app
    api -->|Validate session| auth
    auth <-->|Users and sessions| db
    api <-->|Membership, options, votes, feedback| db
    api -->|Host prompt and relevant preference summary| ai
    ai -->|Reply and suggested options| api
    api -->|Search when the host requests real venues| places
    places -->|Matching venues and details| api
```

For the backend prototype, Better Auth handles email/password accounts and anonymous sessions. The room API resolves the session to a stable game player ID to check membership and role. Only the host can start the room or publish options. Client integration in this diagram is proposed, not deployed.

When the host taps **Done**, the backend saves the options and room phase before notifying the room over WebSockets. Connected phones open the preview automatically. After a disconnect, the app opens a new WebSocket using its existing session. If the session is valid and the user is already a participant, the app fetches the current room state and their saved votes. This restores their seat without reopening the room.

The backend tallies the votes, not the AI assistant. It sends completion progress while people are swiping, then publishes the result or returns the host to prompting with an anonymous feedback summary.

One Express service on Render handles both HTTPS and WebSockets. Render Postgres holds the authoritative room state and votes, so a service restart does not erase the group's decisions.

General suggestions need no venue lookup. When the host asks for real places, Express searches a places API and uses the returned venue details rather than treating model-generated details as facts. The places provider and AI provider are undecided; Cloudflare remains an option for AI inference.

See also: [Data model](erd.md).
