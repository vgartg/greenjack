/** Keeps small things in the browser. In private mode nothing is kept, and nothing breaks. */
export const key = (name: string) => `green-wave.${name}`;

export function load(name: string): string | null {
  try {
    return localStorage.getItem(key(name));
  } catch {
    return null; // private mode
  }
}

/** An empty value forgets the entry. */
export function store(name: string, value: string) {
  try {
    if (value) localStorage.setItem(key(name), value);
    else localStorage.removeItem(key(name));
  } catch {
    /* private mode: kept until reload */
  }
}
