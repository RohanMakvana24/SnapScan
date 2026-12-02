import { randomInt } from 'node:crypto';
import argon2 from 'argon2';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const TEMP_UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const TEMP_LOWERCASE = 'abcdefghijkmnopqrstuvwxyz';
const TEMP_DIGITS = '23456789';
const TEMP_SYMBOLS = '!@#$%^&*-_=+';
const TEMP_ALL_CHARS = `${TEMP_UPPERCASE}${TEMP_LOWERCASE}${TEMP_DIGITS}${TEMP_SYMBOLS}`;

// Valid Argon2id digest used to equalize timing when an email is not registered.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$YWFhYWFhYWFhYWFhYWFhYQ$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export async function hashPassword(password: string): Promise<string> {
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(
      `Password length must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
    );
  }
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
    raw: false,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if (!hash || password.length === 0 || password.length > PASSWORD_MAX_LENGTH) {
    return false;
  }
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export async function verifyDummyPassword(password: string): Promise<void> {
  if (password.length === 0 || password.length > PASSWORD_MAX_LENGTH) {
    return;
  }
  try {
    await argon2.verify(DUMMY_PASSWORD_HASH, password);
  } catch {
    // Ignore verification errors on dummy hash.
  }
}

export function generateTemporaryPassword(length = 16): string {
  const safeLength = Math.max(PASSWORD_MIN_LENGTH, Math.min(length, PASSWORD_MAX_LENGTH));
  const pick = (charset: string) => charset[randomInt(0, charset.length)] as string;

  const chars: string[] = [
    pick(TEMP_UPPERCASE),
    pick(TEMP_UPPERCASE),
    pick(TEMP_LOWERCASE),
    pick(TEMP_LOWERCASE),
    pick(TEMP_DIGITS),
    pick(TEMP_DIGITS),
    pick(TEMP_SYMBOLS),
    pick(TEMP_SYMBOLS),
  ];

  while (chars.length < safeLength) {
    chars.push(pick(TEMP_ALL_CHARS));
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const temp = chars[i] as string;
    chars[i] = chars[j] as string;
    chars[j] = temp;
  }

  return chars.join('');
}
