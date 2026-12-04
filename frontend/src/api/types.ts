// API types (see docs/api.md). Shared by the real API client and the mock, so they stay interchangeable.

export interface User {
  id: string;
  username: string | null; // null for guests
  displayName: string;
  isGuest: boolean;
}

// What log in, sign up and "continue as guest" all return.
export interface AuthResponse {
  token: string; // send as "Authorization: Bearer <token>"
  user: User;
}

export interface SignUpInput {
  displayName: string;
  username: string;
  password: string;
}

export interface LogInInput {
  username: string;
  password: string;
}

export interface AuthApi {
  signUp(input: SignUpInput): Promise<AuthResponse>;
  logIn(input: LogInInput): Promise<AuthResponse>;
  continueAsGuest(): Promise<AuthResponse>;
}

// ---------------------------------------------------------------------------
// Rooms (docs/api.md)
// ---------------------------------------------------------------------------

export type DecisionMode = 'majority' | 'unanimous';
export type RoomPhase = 'lobby' | 'prompting' | 'voting' | 'completed' | 'cancelled';

export interface RosterMember {
  id: string; // user id
  displayName: string;
  role: 'host' | 'guest';
}

export interface RoomOption {
  id: string;
  title: string;
  details: string;
}

export interface PromptTurn {
  text: string; // what the host asked
  reply: string; // what the planning assistant answered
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
  ownVotes: { option: string; accepted: boolean }[];
  progress: { cast: number; required: number };

  // NOT in the backend yet: yes votes per option id, once phase is "completed" (for "4 / 6 votes").
  // Optional: Results works without it, just without the numbers.
  acceptCounts?: Record<string, number>;
  
  // Host only:
  conversation?: PromptTurn[];
  draft?: RoomOption[];
  retrySummary?: string | null;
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
  create(token: string, input: { displayName: string; decisionMode: DecisionMode }): Promise<Room>;
  join(token: string, input: { code: string; displayName: string }): Promise<Room>;
  get(token: string, roomId: string): Promise<Room>;
  listMine(token: string): Promise<RoomSummary[]>;
  start(token: string, roomId: string): Promise<Room>;
  prompt(token: string, roomId: string, text: string): Promise<Room>;
  publish(token: string, roomId: string): Promise<Room>;
  vote(token: string, roomId: string, optionId: string, input: { accepted: boolean; reason?: string }): Promise<Room>;
  cancel(token: string, roomId: string): Promise<Room>;
  // Calls onChange whenever the room may have changed. Returns a function that stops listening.
  subscribe(token: string, roomId: string, onChange: () => void): () => void;
}