import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { ApiError } from '../client';
import type { AuthApi } from '../types';
import { verifier } from './credentials';
import { currentSession, db, newId, ready, save, setSession, type MockSession, type MockUser } from './db';

function activeUser() {
  const session = currentSession();
  return session && db.users.find(u => u.id === session.userId);
}

export function requirePlayer(registeredOnly = false) {
  const user = activeUser();
  if (!user?.playerId) throw new ApiError(401, 'Your session expired. Please log in again.');
  if (registeredOnly && user.isGuest) throw new ApiError(403, 'An account is required to view recent rooms.');
  return user.playerId;
}

function commit(users: MockUser[], session?: MockSession | null) {
  const previous = db.users;
  db.users = users;
  try {
    save();
    if (session !== undefined) setSession(session);
  } catch (error) {
    db.users = previous;
    save();
    throw error;
  }
}

function replaceUser(user: MockUser) {
  commit(db.users.map(u => u.id === user.id ? user : u));
}

// An in-memory inbox for the explicitly selected offline demo. Only a digest is saved.
const inbox = new Map<string, string>();
export function demoInboxCode(email: string) { return inbox.get(email.toLowerCase()); }
const digest = (id: string, otp: string) => bytesToHex(sha256(utf8ToBytes(`${id}:${otp}`)));
function issueCode(user: MockUser) {
  let n = Math.floor(Math.random() * 1_000_000);
  const format = () => String(n).padStart(6, '0');
  if (digest(user.id, format()) === user.challenge?.digest) n = (n + 1) % 1_000_000;
  const otp = format();
  return { otp, challenge: { digest: digest(user.id, otp), expires: Date.now() + 300_000, attempts: 0 } };
}
let resends: number[] = [];

export const mockAuth: AuthApi = {
  async restore() {
    await ready();
    const active = activeUser();
    const session = currentSession();
    if (!active?.playerId || !session) return null;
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
    if (guest?.isGuest && db.users.some(u => u.pendingGuest?.sessionId === sessionId && u.email !== address)) {
      throw new ApiError(409, 'This guest already started creating an account. Log in with that email to finish verification.', 'GUEST_UPGRADE_PENDING');
    }
    // Better Auth returns the same generic response for duplicates, without creating a guest binding.
    if (db.users.some(u => u.email === address)) return { status: 'verificationPending', email: address };
    const user: MockUser = { id, playerId: null, displayName: name, email: address, isGuest: false,
      verifier: hash, emailVerified: false, pendingGuest: guest?.isGuest ? currentSession()! : undefined };
    const { otp, challenge } = issueCode(user);
    commit([...db.users, { ...user, challenge }]);
    inbox.set(address, otp);
    return { status: 'verificationPending', email: address };
  },

  async resendVerification(email) {
    await ready();
    resends = resends.filter(t => t > Date.now() - 60_000);
    if (resends.length >= 3) throw new ApiError(429, 'Too many requests. Wait a little before trying again.');
    resends.push(Date.now());
    const address = email.trim().toLowerCase();
    const user = db.users.find(u => u.email === address);
    if (!user || user.emailVerified) return;
    const { otp, challenge } = issueCode(user);
    replaceUser({ ...user, challenge });
    inbox.set(address, otp);
  },

  async verifyEmail(email, otp) {
    await ready();
    const address = email.trim().toLowerCase();
    const user = db.users.find(u => u.email === address);
    const challenge = user?.challenge;
    if (challenge && challenge.expires <= Date.now()) throw new ApiError(400, 'That code expired. Request a new code.', 'OTP_EXPIRED');
    if (challenge && challenge.attempts >= 3) throw new ApiError(403, 'Too many incorrect attempts. Request a new code.', 'TOO_MANY_ATTEMPTS');
    if (!user || !challenge || digest(user.id, otp) !== challenge.digest) {
      if (user && challenge) replaceUser({ ...user, challenge: { ...challenge, attempts: challenge.attempts + 1 } });
      throw new ApiError(400, 'That code is not valid. Enter the newest code or request another.', 'INVALID_OTP');
    }
    replaceUser({ ...user, emailVerified: true, challenge: undefined });
    inbox.delete(address);
  },

  async logIn({ email, password }, switchAccount = false) {
    await ready();
    const sessionId = currentSession()?.sessionId;
    const user = db.users.find(u => !u.isGuest && u.email === email.trim().toLowerCase());
    if (!user || await verifier(password, user.id) !== user.verifier) throw new ApiError(401, 'Wrong email or password.');
    await ready();
    const account = db.users.find(u => u.id === user.id && u.verifier === user.verifier);
    if (sessionId !== currentSession()?.sessionId || !account) {
      throw new ApiError(409, 'Your demo session changed. Try again.');
    }
    if (!account.emailVerified) return { status: 'verificationPending', email: account.email! };
    const guest = activeUser();
    const bound = guest?.isGuest && account.pendingGuest?.userId === guest.id && account.pendingGuest.sessionId === sessionId;
    if (bound && account.playerId && !switchAccount) return { status: 'guestSeatConflict' };
    const playerId = account.playerId ?? (bound ? guest.playerId : null) ?? newId();
    const users = db.users.filter(u => !(bound && !account.playerId && u.id === guest.id)).map(u => {
      const updated = u.id === account.id ? { ...u, playerId } : u;
      return updated.pendingGuest && updated.pendingGuest.sessionId === sessionId ? { ...updated, pendingGuest: undefined } : updated;
    });
    commit(users, { sessionId: newId(), userId: user.id });
    return { status: 'signedIn' };
  },

  async continueAsGuest() {
    await ready();
    if (activeUser()) return;
    const user = { id: newId(), playerId: newId(), email: null, displayName: 'Guest', isGuest: true, verifier: null, emailVerified: false };
    commit([...db.users, user], { sessionId: newId(), userId: user.id });
  },

  async signOut() {
    await ready();
    const sessionId = currentSession()?.sessionId;
    commit(db.users.map(u => u.pendingGuest?.sessionId === sessionId ? { ...u, pendingGuest: undefined } : u), null);
  },
};
