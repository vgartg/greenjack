/** Splits a command line the way a POSIX shell would, minus the exotic parts. */
export function words(line: string, vars: Record<string, string>): string[] {
  const out: string[] = [];
  let cur: string | null = null;
  let i = 0;
  const variable = () => {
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
