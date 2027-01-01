/** The game was called Green Wave once, and progress saved then is still good. */
export const key = (name: string) => `greenjack.${name}`;

export function load(name: string): string | null {
  try {
    return localStorage.getItem(key(name)) ?? localStorage.getItem(`green-wave.${name}`);
  } catch {
    return null; // private mode
  }
}

/** The run in progress. Every tab remembers its own, and a new tab begins with the last one of all. */
const RUN = key('run');

export function loadRun(): string | null {
  try {
    return sessionStorage.getItem(RUN) ?? localStorage.getItem(RUN);
  } catch {
    return null;
  }
}

export function storeRun(value: string) {
  for (const place of ['sessionStorage', 'localStorage'] as const) {
    try {
      window[place].setItem(RUN, value);
    } catch {
      /* no room or no permission: then it ends with the page */
    }
  }
}

/** An empty value forgets the entry, under the old name too. */
export function store(name: string, value: string) {
  try {
    if (value) localStorage.setItem(key(name), value);
    else localStorage.removeItem(key(name));
    localStorage.removeItem(`green-wave.${name}`);
  } catch {
    /* private mode: kept until reload */
  }
}
