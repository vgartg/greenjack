import { hmac } from './sha256';

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? enc.encode(data) : data;
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function unb64url(s: string): string {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return dec.decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
}

export interface Token {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signed: string;
  signature: string;
}

/** Splits a token into parts. Does not check the signature. */
export function decodeJwt(token: string): Token | null {
  const [h, p, signature] = token.trim().split('.');
  if (!h || !p || signature === undefined) return null;
  try {
    const header = JSON.parse(unb64url(h));
    const payload = JSON.parse(unb64url(p));
    if (!header || !payload || typeof header !== 'object' || typeof payload !== 'object') return null;
    return { header, payload, signed: `${h}.${p}`, signature };
  } catch {
    return null;
  }
}

export const hs256 = (signed: string, secret: string) =>
  b64url(hmac(enc.encode(secret), enc.encode(signed)));

/** `alg: none` gives a token with an empty signature. */
export function signJwt(header: object, payload: object, secret = ''): string {
  const signed = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const alg = String((header as { alg?: unknown }).alg).toLowerCase();
  return `${signed}.${alg === 'none' ? '' : hs256(signed, secret)}`;
}
