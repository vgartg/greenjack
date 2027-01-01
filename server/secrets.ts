import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
/** Each hash takes 32 MB, and the free instance has 512. */
const AT_ONCE = 3;
const QUEUE = 30;

export class Busy extends Error {}

let running = 0;
const waiting: (() => void)[] = [];

async function derive(password: string, salt: Buffer): Promise<Buffer> {
  if (running >= AT_ONCE) {
    if (waiting.length >= QUEUE) throw new Busy();
    await new Promise<void>((go) => waiting.push(go));
  } else running++;
  try {
    return await new Promise((ok, fail) =>
      scrypt(password.normalize('NFKC'), salt, 32, COST, (e, key) => (e ? fail(e) : ok(key))),
    );
  } finally {
    // Hand the place over, or free it.
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}

/** With no user there is still the same amount of work, so the answer time says nothing. */
export async function checkPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [, salt = '', want = ''] = (stored ?? '').split('$');
  const got = await derive(password, Buffer.from(salt, 'base64'));
  const wanted = Buffer.from(want, 'base64');
  return wanted.length === got.length && timingSafeEqual(got, wanted);
}

/** Compares without telling by the time how much was right. */
export const same = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => createHash('sha256').update(s).digest());
  return timingSafeEqual(x, y);
};

export const newToken = () => randomBytes(32).toString('base64url');

export const sha256 = (s: string) => createHash('sha256').update(s).digest('base64url');

// No letters that look like digits.
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';

/** Four groups of four, about 78 random bits. */
export function newRecoveryCode(): string {
  const out: string[] = [];
  while (out.length < 16) {
    for (const b of randomBytes(32)) if (b < 240 && out.length < 16) out.push(LETTERS[b % 30]);
  }
  return out.join('').replace(/(.{4})(?=.)/g, '$1-');
}

/** The end of a public address, about 59 random bits: says nothing about its owner and cannot be counted through. */
export function newHandle(): string {
  let out = '';
  while (out.length < 12) for (const b of randomBytes(24)) if (b < 240 && out.length < 12) out += LETTERS[b % 30];
  return out.toLowerCase();
}

export const hashRecovery = (code: string) => sha256(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
