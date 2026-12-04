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

// Room types are added in step 3.