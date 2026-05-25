import { closing } from '../net/sh';

/** Splits a command line the way a POSIX shell would, minus the exotic parts. */
export function words(
  line: string,
  vars: Record<string, string>,
  /** Runs what is inside `$(...)`. */
  sub?: (line: string) => string,
): string[] {
  const out: string[] = [];
  let cur: string | null = null;
  let i = 0;
  const variable = () => {
    if (sub && line[i + 1] === '(') {
      const end = closing(line, i + 2);
      if (end < 0) throw new Error('missing closing )');
      cur = (cur ?? '') + sub(line.slice(i + 2, end));
      i = end + 1;
      return;
    }
    const m = /^\$(?:\{(\w+)\}|([A-Za-z_]\w*))/.exec(line.slice(i));
    if (!m) {
      cur = (cur ?? '') + '$';
      i++;
      return;
    }
    cur = (cur ?? '') + (vars[m[1] ?? m[2]] ?? '');
    i += m[0].length;
  };
  while (i < line.length) {
    const c = line[i];
    if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end < 0) throw new Error("missing closing '");
      cur = (cur ?? '') + line.slice(i + 1, end);
      i = end + 1;
    } else if (c === '"') {
      cur ??= '';
      i++;
      while (line[i] !== '"') {
        if (i >= line.length) throw new Error('missing closing "');
        if (line[i] === '\\' && '"\\$'.includes(line[i + 1])) {
          cur += line[i + 1];
          i += 2;
        } else if (line[i] === '$') variable();
        else cur += line[i++];
      }
      i++;
    } else if (c === '\\' && line[i + 1] === '\n') {
      i += 2;
    } else if (c === '\\' && i + 1 < line.length) {
      cur = (cur ?? '') + line[i + 1];
      i += 2;
    } else if (c === '$') variable();
    else if (/\s/.test(c)) {
      if (cur !== null) out.push(cur);
      cur = null;
      i++;
    } else {
      cur = (cur ?? '') + c;
      i++;
    }
  }
  if (cur !== null) out.push(cur);
  return out;
}

/** Splits pasted text into commands. A line break inside quotes, `$(...)` or after a backslash does not count. */
export function commands(source: string): string[] {
  const text = source.replace(/\r\n?/g, '\n');
  const out: string[] = [];
  let quote = '';
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && quote !== "'") i++;
    else if (quote) {
      if (c === quote) quote = '';
    } else if (c === "'" || c === '"') quote = c;
    else if (c === '$' && text[i + 1] === '(') {
      depth++;
      i++;
    } else if (c === ')' && depth) depth--;
    else if (c === '\n' && !depth) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out.map((l) => l.trim()).filter(Boolean);
}
