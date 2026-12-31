import { createHash } from 'node:crypto';

/** The OAuth app of this site. */
export interface GithubApp {
  id: string;
  secret: string;
  /** Replaced in tests. */
  fetch?: typeof fetch;
}

export interface GithubUser {
  id: string;
  login: string;
}

const challenge = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');

/** No scope is asked for: the site only learns the public name and the number of the account. */
export function authorizeUrl(app: GithubApp, state: string, verifier: string): string {
  const u = new URL('https://github.com/login/oauth/authorize');
  u.search = new URLSearchParams({
    client_id: app.id,
    state,
    code_challenge: challenge(verifier),
    code_challenge_method: 'S256',
  }).toString();
  return u.href;
}

/** Trades the code for a token, asks who it belongs to and forgets the token. Null if GitHub says no. */
export async function whoIs(app: GithubApp, code: string, verifier: string): Promise<GithubUser | null> {
  const ask = app.fetch ?? fetch;
  const json = async (url: string, init: RequestInit) => {
    const res = await ask(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(10000) });
    return res.ok ? ((await res.json()) as Record<string, unknown>) : null;
  };
  const answer = await json('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, code, code_verifier: verifier }).toString(),
  });
  if (typeof answer?.access_token !== 'string') return null;
  const user = await json('https://api.github.com/user', {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${answer.access_token}`, 'user-agent': 'greenjack' },
  });
  if (!user || !Number.isSafeInteger(user.id) || typeof user.login !== 'string') return null;
  // The name may change and be taken by somebody else, the number stays.
  return { id: String(user.id), login: user.login.replace(/[^\w-]/g, '').slice(0, 39) };
}
