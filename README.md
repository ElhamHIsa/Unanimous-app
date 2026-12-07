# Unanimous

Group decisions, settled by swiping. The host prompts an AI planning assistant for options, everyone swipes on them, and the room decides by unanimous agreement or majority vote.

## App flow

### 1. Onboarding
- **Welcome**: choose **Sign up** or **Log in**.
- **Log in**: enter a username and password, or continue with a social account.
- **Create account**: enter your info to sign up.

### 2. Rooms
- **Rooms home**: create a room or join one, and see your recent rooms along with the choices made in each.
- **Create a room**: pick how the group decides.
  - **Unanimous**: everyone must agree on the same option.
  - **Majority**: the option with the most votes wins.
- **Room ready** (host): shows the room ID, participant count, a share link, and a **Start room** button.
- **Join a room**: enter the room code and the name you want to join as.
- **Lobby** (guests): shows who has joined and that the host is currently prompting.

### 3. Planning
- **Prompt** (host): a chat-style conversation with the planning assistant to refine options. Tap **Done** when finished.
- **Options preview** (everyone): browse the generated options, then tap **Next** to start swiping.

### 4. Swiping
- Swipe **right** to accept, **left** to reject, or **up** for a detailed view of the option.
- After a swipe, you can say why you accepted or rejected it. Reasons are saved and used to personalize future suggestions.

### 5. Results
- **Your decisions**: a summary of your choices, shown while you wait for others to finish.
- **Results**: depending on the room mode, the app shows the winning option, tied options, or, if a Unanimous room has no agreement, sends the group back to prompting.

See the [data model](docs/erd.md) and [architecture](docs/architecture.md) for the diagrams behind this flow.

For the backend session API, see the [local setup and isolated staging instructions](backend/api/README.md). Frontend session integration is a separate step.
