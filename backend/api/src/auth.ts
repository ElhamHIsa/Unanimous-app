import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { findGuestId, insertGuest } from './db/guests.ts';
import { HttpError } from './errors.ts';

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createGuest() {
  const token = randomBytes(32).toString('base64url');
  const id = randomUUID();
  await insertGuest(id, hashToken(token));
  return { id, token };
}

export async function authenticate(header?: string): Promise<string> {
  const token = /^Bearer ([\w-]+)$/.exec(header ?? '')?.[1];
  if (token) {
    const guestId = await findGuestId(hashToken(token));
    if (guestId) return guestId;
  }
  throw new HttpError(401, 'Guest token required');
}
