/**
 * Just enough SQL to be injectable for real: SELECT with WHERE, AND, OR, NOT,
 * comparisons, LIKE, parentheses, UNION SELECT, LIMIT and comments.
 */
export type Value = string | number | null;
export type Row = Record<string, Value>;
export type Db = Record<string, Row[]>;

export class SqlError extends Error {}

interface Tok {
  kind: 'word' | 'num' | 'str' | 'op' | 'end';
  text: string;
}

type Expr = (row: Row) => Value | boolean;

function tokenize(sql: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < sql.length) {
    const rest = sql.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^(\s+|--[^\n]*|\/\*[\s\S]*?\*\/)/.exec(rest))) {
      i += m[0].length;
    } else if (rest[0] === "'") {
      m = /^'((?:[^']|'')*)'/.exec(rest);
      if (!m) throw new SqlError(`unterminated string near "${rest.slice(0, 24)}"`);
      out.push({ kind: 'str', text: m[1].replace(/''/g, "'") });
      i += m[0].length;
    } else if ((m = /^\d+/.exec(rest))) {
      out.push({ kind: 'num', text: m[0] });
      i += m[0].length;
    } else if ((m = /^[a-z_][\w]*/i.exec(rest))) {
      out.push({ kind: 'word', text: m[0] });
      i += m[0].length;
    } else if ((m = /^(<>|!=|<=|>=|[=<>(),*;])/.exec(rest))) {
      out.push({ kind: 'op', text: m[0] });
      i += m[0].length;
    } else throw new SqlError(`syntax error near "${rest.slice(0, 24)}"`);
  }
  out.push({ kind: 'end', text: 'end of query' });
  return out;
}

const truthy = (v: Value | boolean) => v !== null && v !== false && v !== 0 && v !== '' && v !== '0';

/** `%` is anything, `_` one character. Goes back to the last `%` only, so no pattern can make it slow. */
function like(text: string, pattern: string): boolean {
  let [i, j, star, from] = [0, 0, -1, 0];
  while (i < text.length) {
    if (pattern[j] === '%') {
      star = j++;
      from = i;
    } else if (pattern[j] === '_' || pattern[j] === text[i]) {
      i++;
      j++;
    } else if (star >= 0) {
      j = star + 1;
      i = ++from;
    } else return false;
  }
  while (pattern[j] === '%') j++;
  return j === pattern.length;
}

function compare(op: string, a: Value | boolean, b: Value | boolean): boolean {
  if (a === null || b === null) return false;
  const same = typeof a === typeof b;
  const x = same ? a : String(a);
  const y = same ? b : String(b);
  switch (op) {
    case '=':
      return x === y;
    case '<>':
    case '!=':
      return x !== y;
    case '<':
      return x < y;
    case '>':
      return x > y;
    case '<=':
      return x <= y;
    case '>=':
      return x >= y;
    default:
      return like(String(a).toLowerCase(), String(b).toLowerCase());
  }
}

export function query(db: Db, sql: string): Row[] {
  const toks = tokenize(sql);
  let pos = 0;
  const peek = () => toks[pos];
  const is = (word: string) => peek().kind !== 'str' && peek().text.toUpperCase() === word;
  const accept = (word: string) => is(word) && !!++pos;
  const fail = (): never => {
    throw new SqlError(`syntax error near "${peek().text}"`);
  };
  const expect = (word: string) => accept(word) || fail();
  const ident = () => (peek().kind === 'word' ? toks[pos++].text : fail());

  let columns: string[] = [];

  function primary(): Expr {
    const t = peek();
    if (accept('(')) {
      const e = or();
      expect(')');
      return e;
    }
    if (t.kind === 'str' || t.kind === 'num') {
      pos++;
      const v = t.kind === 'num' ? Number(t.text) : t.text;
      return () => v;
    }
    if (accept('NULL')) return () => null;
    if (accept('TRUE')) return () => true;
    if (accept('FALSE')) return () => false;
    const name = ident();
    if (!columns.includes(name)) throw new SqlError(`no such column: ${name}`);
    return (row) => row[name];
  }
  function comparison(): Expr {
    const a = primary();
    const op = peek().text.toUpperCase();
    if (peek().kind === 'str' || !['=', '<>', '!=', '<', '>', '<=', '>=', 'LIKE'].includes(op)) return a;
    pos++;
    const b = primary();
    return (row) => compare(op, a(row), b(row));
  }
  function not(): Expr {
    if (!accept('NOT')) return comparison();
    const e = not();
    return (row) => !truthy(e(row));
  }
  function and(): Expr {
    let e = not();
    while (accept('AND')) {
      const l = e;
      const r = not();
      e = (row) => truthy(l(row)) && truthy(r(row));
    }
    return e;
  }
  function or(): Expr {
    let e = and();
    while (accept('OR')) {
      const l = e;
      const r = and();
      e = (row) => truthy(l(row)) || truthy(r(row));
    }
    return e;
  }

  function select(): { names: string[]; rows: Value[][] } {
    expect('SELECT');
    const start = pos;
    // Column names are only known after FROM, so skip the list and come back.
    while (peek().kind !== 'end' && !['FROM', 'UNION', 'LIMIT', ';'].some(is)) pos++;
    const listEnd = pos;
    let source: Row[] = [{}];
    columns = [];
    if (accept('FROM')) {
      const table = ident();
      if (!db[table]) throw new SqlError(`no such table: ${table}`);
      source = db[table];
      columns = Object.keys(source[0] ?? {});
    }
    const after = pos;
    pos = start;
    const names: string[] = [];
    const exprs: Expr[] = [];
    if (accept('*')) {
      for (const c of columns) {
        names.push(c);
        exprs.push((row) => row[c]);
      }
    } else {
      do {
        names.push(peek().text);
        exprs.push(or());
      } while (accept(','));
    }
    if (pos !== listEnd) fail();
    pos = after;
    const where = accept('WHERE') ? or() : () => true;
    const rows = source.filter((row) => truthy(where(row)));
    return {
      names,
      rows: rows.map((row) =>
        exprs.map((e) => {
          const v = e(row);
          return typeof v === 'boolean' ? Number(v) : v;
        }),
      ),
    };
  }

  const first = select();
  let rows = first.rows;
  while (accept('UNION')) {
    accept('ALL');
    const more = select();
    if (more.names.length !== first.names.length) {
      throw new SqlError('SELECTs to the left and right of UNION do not have the same number of result columns');
    }
    rows = rows.concat(more.rows);
  }
  if (accept('LIMIT')) rows = rows.slice(0, peek().kind === 'num' ? Number(toks[pos++].text) : fail());
  accept(';');
  if (peek().kind !== 'end') fail();
  return rows.map((r) => Object.fromEntries(first.names.map((n, i) => [n, r[i]])));
}
