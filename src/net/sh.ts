/** The part of a server's shell that matters for injections: lists, pipes, substitution and quotes. */
export type Commands = Record<string, (args: string[]) => string>;

/** Position of the `)` that closes a `$(` whose body starts at `from`. */
export function closing(line: string, from: number): number {
  let depth = 1;
  let quote = '';
  for (let i = from; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === "'" || c === '"') quote = c;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  return -1;
}

function parse(line: string, commands: Commands): string[][] {
  const list: string[][] = [[]];
  let cur: string | null = null;
  let quote = '';
  const end = () => {
    if (cur !== null) list[list.length - 1].push(cur);
    cur = null;
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote !== "'" && (c === '`' || (c === '$' && line[i + 1] === '('))) {
      const from = c === '`' ? i + 1 : i + 2;
      const to = c === '`' ? line.indexOf('`', from) : closing(line, from);
      if (to < 0) throw new Error('sh: unexpected end of file');
      cur = (cur ?? '') + sh(line.slice(from, to), commands);
      i = to;
    } else if (quote) {
      if (c === quote) quote = '';
      else cur += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      cur ??= '';
    } else if (/[;&|\n]/.test(c)) {
      end();
      list.push([]);
    } else if (/\s/.test(c)) end();
    else cur = (cur ?? '') + c;
  }
  if (quote) throw new Error(`sh: unterminated ${quote}`);
  end();
  return list.filter((words) => words.length);
}

export function sh(line: string, commands: Commands): string {
  return parse(line, commands)
    .map(([cmd, ...args]) => (Object.hasOwn(commands, cmd) ? commands[cmd](args) : `sh: ${cmd}: not found`))
    .filter(Boolean)
    .join('\n');
}
