// API types (see docs/api.md). Shared by the real API client and the mock, so they stay interchangeable.

export interface User {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
}

export interface AuthResponse {
  sessionId: string;
  playerId: string;
  user: User;
}

export interface SignUpInput {
  displayName: string;
  email: string;
  password: string;
}

export interface LogInInput {
  email: string;
  password: string;
}

export type VerificationPending = { status: 'verificationPending'; email: string };
export type LoginResult = { status: 'signedIn' } | VerificationPending | { status: 'guestSeatConflict' };

export interface AuthApi {
  restore(): Promise<AuthResponse | null>;
  signUp(input: SignUpInput): Promise<VerificationPending>;
  logIn(input: LogInInput, switchAccount?: boolean): Promise<LoginResult>;
  verifyEmail(email: string, otp: string): Promise<void>;
  resendVerification(email: string): Promise<void>;
  continueAsGuest(): Promise<void>;
  signOut(): Promise<void>;
}

// ---------------------------------------------------------------------------
// Rooms (docs/api.md)
// ---------------------------------------------------------------------------

export type DecisionMode = 'majority' | 'unanimous';
export type RoomPhase = 'lobby' | 'prompting' | 'voting' | 'completed' | 'cancelled';

export interface RosterMember {
  id: string; // player id, not the auth user id
  displayName: string;
  role: 'host' | 'guest';
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

// The real place behind an option, from Google Maps (backend/api/src/services/ai_retrieval_service.ts).
export interface OptionPlace {
  name: string;
  address: string;
  description: string | null;
  descriptionIsAiGenerated: boolean; // Google requires "Summarized with Gemini" next to it when true
  reviewSummary: string | null; // always Gemini-written
  photoUrl: string | null;
  photoAuthor: { name: string; profileUrl: string } | null; // Google requires this credit next to the photo
  location: LatLng | null; // each phone works out its own distance from this
  price: string | null; // display-ready, e.g. "$10–20" or "$$"
  rating: number | null; // out of 5
  mapsUrl: string | null;
}

export interface RoomOption {
  id: string;
  title: string;
  details: string;
  place?: OptionPlace | null; // missing for ideas that aren't at a place (e.g. movie night at home)
}

// A room chat message (backend/api/src/rooms/room.ts).
export interface RoomMessage {
  id: string;
  from: string; // sender's player id (compare with your own to tell your messages apart)
  name: string; // sender's display name in this room
  text: string;
  sentAt: string; // ISO date, set by the server
}

export interface PromptTurn {
  text?: string; // absent when the assistant opens a retry round
  reply: string; // what the planning assistant answered
  round?: number;
  ideas?: Pick<RoomOption, 'title' | 'details'>[];
  published?: boolean;
}

// GET /rooms/:id and every room action return this, as seen by the caller.
export interface Room {
  id: string;
  code: string; // share this to invite people
  decisionMode: DecisionMode;
  phase: RoomPhase;
  round: number;
  roster: RosterMember[];
  options: RoomOption[]; // published options (visible to everyone while voting)
  winners: string[]; // option ids, once phase is "completed"
  messages?: RoomMessage[]; // room chat, oldest first (the latest 200)
  ownVotes: { option: string; accepted: boolean }[];
  progress: { cast: number; required: number };

  // NOT in the backend yet: yes votes per option id, once phase is "completed" (for "4 / 6 votes").
  // Optional: Results works without it, just without the numbers.
  acceptCounts?: Record<string, number>;
  
  // Host only:
  conversation?: PromptTurn[];
  draft?: RoomOption[];
  retryStatus?: 'pending' | 'generating' | 'failed' | null;
}

// One row in "Recent rooms".
export interface RoomSummary {
  id: string;
  code: string;
  decisionMode: DecisionMode;
  phase: RoomPhase;
  role: 'host' | 'guest';
  memberCount: number;
  winnerTitles: string[];
  updatedAt: string; // ISO date
}

export interface RoomsApi {
  create(input: { displayName: string; decisionMode: DecisionMode }): Promise<Room>;
  join(input: { code: string; displayName: string }): Promise<Room>;
  get(roomId: string): Promise<Room>;
  listMine(): Promise<RoomSummary[]>;
  start(roomId: string): Promise<Room>;
  // near: the host's location, if shared, so suggestions are nearby. Not stored by the server.
  prompt(roomId: string, text: string, near?: LatLng): Promise<Room>;
  retry(roomId: string, round: number, near?: LatLng): Promise<Room>;
  publish(roomId: string): Promise<Room>;
  // Room chat: any member, any phase except cancelled. 1-500 characters.
  sendMessage(roomId: string, text: string): Promise<Room>;
  vote(roomId: string, optionId: string, input: { accepted: boolean; reason?: string }): Promise<Room>;
  cancel(roomId: string): Promise<Room>;
  // Calls onChange whenever the room may have changed. Returns a function that stops listening.
  subscribe(roomId: string, onChange: () => void, onError: (error: unknown) => void): () => void;
}