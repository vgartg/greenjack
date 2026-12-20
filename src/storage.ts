/** The game was called Green Wave once, and progress saved then is still good. */
export const key = (name: string) => `greenjack.${name}`;

export function load(name: string): string | null {
  try {
    return localStorage.getItem(key(name)) ?? localStorage.getItem(`green-wave.${name}`);
  } catch {
    return null; // private mode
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
