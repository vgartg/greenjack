/** A template engine with `<%= ... %>`: names with dots, numbers, strings and + - * /. */
export function render(template: string, scope: Record<string, unknown>): string {
  return template.replace(/<%=([\s\S]*?)%>/g, (_, source: string) => show(evaluate(source, scope)));
}

const show = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v));

function evaluate(source: string, scope: Record<string, unknown>): unknown {
  const toks = source.match(/\d+(?:\.\d+)?|"[^"]*"|'[^']*'|[A-Za-z_]\w*|\S/g) ?? [];
  let i = 0;
  const fail = (): never => {
    throw new Error(`template: unexpected ${toks[i] ? `"${toks[i]}"` : 'end'} in <%=${source}%>`);
  };
  function primary(): unknown {
    const t = toks[i++];
    if (t === undefined) return i--, fail();
    if (t === '(') {
      const v = sum();
      return toks[i++] === ')' ? v : (i--, fail());
    }
    if (/^\d/.test(t)) return Number(t);
    if (/^["']/.test(t)) return t.slice(1, -1);
    if (!/^[A-Za-z_]/.test(t)) return i--, fail();
    if (!Object.hasOwn(scope, t)) throw new Error(`template: ${t} is not defined, known names: ${Object.keys(scope).join(', ')}`);
    let v = scope[t];
    while (toks[i] === '.' || toks[i] === '[') {
      const bracket = toks[i++] === '[';
      const name = bracket ? String(sum()) : toks[i++];
      if (bracket && toks[i++] !== ']') return i--, fail();
      if (name === undefined) return fail();
      v = v !== null && typeof v === 'object' && Object.hasOwn(v, name) ? (v as Record<string, unknown>)[name] : undefined;
    }
    return v;
  }
  function product(): unknown {
    let v = primary();
    while (toks[i] === '*' || toks[i] === '/') v = toks[i++] === '*' ? Number(v) * Number(primary()) : Number(v) / Number(primary());
    return v;
  }
  function sum(): unknown {
    let v = product();
    while (toks[i] === '+' || toks[i] === '-') {
      if (toks[i++] === '-') v = Number(v) - Number(product());
      else {
        const w = product();
        v = typeof v === 'number' && typeof w === 'number' ? v + w : show(v) + show(w);
      }
    }
    return v;
  }
  const v = sum();
  return i < toks.length ? fail() : v;
}
