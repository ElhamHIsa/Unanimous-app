import { ApiError } from '../client';
import type { AuthApi } from '../types';
import { verifier } from './credentials';
import { currentSession, db, newId, ready, save, setSession, type MockUser } from './db';

function activeUser() {
  const session = currentSession();
  return session && db.users.find(u => u.id === session.userId);
}

export function requirePlayer(registeredOnly = false) {
  const user = activeUser();
  if (!user) throw new ApiError(401, 'Your session expired. Please log in again.');
  if (registeredOnly && user.isGuest) throw new ApiError(403, 'An account is required to view recent rooms.');
  return user.playerId;
}

function startSession(user: MockUser) {
  setSession({ sessionId: newId(), userId: user.id });
}

function addUser(user: MockUser, replaces?: MockUser) {
  const previous = db.users;
  db.users = [...previous.filter(u => u !== replaces), user];
  try {
    save();
    startSession(user);
  } catch (error) {
    db.users = previous;
    save();
    throw error;
  }
}

export const mockAuth: AuthApi = {
  async restore() {
    await ready();
    const active = activeUser();
    const session = currentSession();
    if (!active || !session) return null;
    const { id, playerId, displayName, email, isGuest } = active;
    return { sessionId: session.sessionId, playerId, user: { id, displayName, email, isGuest } };
  },

  async signUp({ email, displayName, password }) {
    await ready();
    const address = email.trim().toLowerCase();
    const name = displayName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new ApiError(400, 'Enter a valid email address.');
    if (!name || name.length > 50) throw new ApiError(400, 'Enter a name between 1 and 50 characters.');
    if (password.length < 8 || password.length > 128) throw new ApiError(400, 'Use a password between 8 and 128 characters.');
    const id = newId();
    const sessionId = currentSession()?.sessionId;
    const hash = await verifier(password, id);
    await ready();
    if (sessionId !== currentSession()?.sessionId) throw new ApiError(409, 'Your demo session changed. Try again.');
    const guest = activeUser();
    if (db.users.some(u => u.email === address)) throw new ApiError(409, 'That email is already in use.');
    const user = { id, playerId: guest?.isGuest ? guest.playerId : newId(), displayName: name,
      email: address, isGuest: false, verifier: hash };
    addUser(user, guest?.isGuest ? guest : undefined);
  },

  async logIn({ email, password }) {
    await ready();
    const sessionId = currentSession()?.sessionId;
    const user = db.users.find(u => !u.isGuest && u.email === email.trim().toLowerCase());
    if (!user || await verifier(password, user.id) !== user.verifier) throw new ApiError(401, 'Wrong email or password.');
    await ready();
    if (sessionId !== currentSession()?.sessionId || !db.users.some(u => u.id === user.id && u.verifier === user.verifier)) {
      throw new ApiError(409, 'Your demo session changed. Try again.');
    }
    startSession(user);
  },

  async continueAsGuest() {
    await ready();
    if (activeUser()) return;
    const user = { id: newId(), playerId: newId(), email: null, displayName: 'Guest', isGuest: true, verifier: null };
    addUser(user);
  },

  async signOut() {
    await ready();
    setSession(null);
  },
};
