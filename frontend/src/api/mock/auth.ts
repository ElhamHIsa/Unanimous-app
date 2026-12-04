// Mock auth endpoints: same inputs, outputs and errors the real API will have.
import { ApiError } from '../client';
import type { AuthApi, AuthResponse, User } from '../types';
import { db, delay, newId, newToken, save, type MockUser } from './db';

function toUser({ id, username, displayName, isGuest }: MockUser): User {
  return { id, username, displayName, isGuest };
}

function startSession(user: MockUser): AuthResponse {
  const token = newToken();
  db.sessions[token] = user.id;
  save();
  return { token, user: toUser(user) };
}

// For the mock room endpoints (step 3): who does this bearer token belong to?
export function userForToken(token: string | null | undefined): MockUser {
  const id = token ? db.sessions[token] : undefined;
  const user = id ? db.users.find((u) => u.id === id) : undefined;
  if (!user) throw new ApiError(401, 'Your session expired. Please log in again.');
  return user;
}

export const mockAuth: AuthApi = {
  async signUp({ displayName, username, password }) {
    await delay();
    const handle = username.trim().toLowerCase();
    if (db.users.some((u) => u.username === handle)) {
      throw new ApiError(409, 'That username is taken. Try another one.');
    }
    const user: MockUser = { id: newId(), username: handle, displayName: displayName.trim(), isGuest: false, password };
    db.users.push(user);
    return startSession(user);
  },

  async logIn({ username, password }) {
    await delay();
    const user = db.users.find((u) => u.username === username.trim().toLowerCase());
    if (!user || user.password !== password) {
      throw new ApiError(401, 'Wrong username or password.');
    }
    return startSession(user);
  },

  async continueAsGuest() {
    await delay();
    const user: MockUser = { id: newId(), username: null, displayName: 'Guest', isGuest: true, password: null };
    db.users.push(user);
    return startSession(user);
  },
};