export function b64encode(s: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(s)));
}

/** Accepts both alphabets, with or without padding. Null if it is not base64. */
export function b64decode(s: string): string | null {
  try {
    const raw = atob(s.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''));
    return new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}
