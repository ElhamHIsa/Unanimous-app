import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

// Offline verifiers only. Salt with the unique account id; never keep the input.
export async function verifier(password: string, id: string) {
  return bytesToHex(await pbkdf2Async(sha256, password, id, { c: 120_000 }));
}
