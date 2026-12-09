import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const KEYLEN = 64;

/** Salted scrypt. Stored as "scrypt$<salt>$<hash>" (both base64). The password itself is never stored. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  // Always do the same work, even for an unknown account, so timing does not reveal which emails exist.
  const parts = (stored ?? '').split('$');
  const valid = parts.length === 3 && parts[0] === 'scrypt';
  const salt = valid ? Buffer.from(parts[1], 'base64') : Buffer.alloc(16);
  const expected = valid ? Buffer.from(parts[2], 'base64') : Buffer.alloc(KEYLEN);
  const key = await scrypt(password, salt, KEYLEN);
  return valid && key.length === expected.length && timingSafeEqual(key, expected);
}

const COMMON = new Set(['password', 'password1', '12345678', '123456789', '1234567890', 'qwertyuiop', 'qwerty123', 'iloveyou', '11111111', 'abc12345', 'paytight']);

/** Returns a message if the password is too weak, otherwise null. Length matters more than symbols. */
export function passwordProblem(password: string, email?: string): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'Use at least 8 characters.';
  if (password.length > 128) return 'That password is too long (128 characters at most).';
  const lower = password.toLowerCase();
  if (COMMON.has(lower)) return 'That password is too common. Pick something harder to guess.';
  const local = (email ?? '').split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'Do not put your email name in your password.';
  if (/^(.)\1+$/.test(password)) return 'Use more than one repeated character.';
  return null;
}
