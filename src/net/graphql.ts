import { json, readBody, type Req, type Res } from './http';

export interface Field {
  name: string;
  /** How the field is described to somebody who asks for the schema. */
  args: string[];
  about: string;
  run(args: Record<string, string>): unknown;
}

const parseArgs = (s = ''): Record<string, string> =>
  Object.fromEntries([...s.matchAll(/(\w+)\s*:\s*(?:"([^"]*)"|([\w.-]+))/g)].map((m) => [m[1], m[2] ?? m[3]]));

/** As much of GraphQL as a small company needs: one field per request, and the schema for everybody. */
export function graphql(req: Req, queries: Field[], mutations: Field[]): Res {
  if (req.method !== 'POST') return json(405, { error: 'POST {"query": "{ ... }"}' });
  const query = String(readBody(req)?.query ?? '').trim();
  const m = /^(query|mutation)?\s*\w*\s*\{\s*(\w+)\s*(?:\(([\s\S]*?)\))?/.exec(query);
  if (!m) return json(400, { errors: ['body must be {"query": "{ field }"}'] });
  const [, kind = 'query', name, args] = m;
  if (name === '__schema') {
    const list = (fields: Field[]) => fields.map((f) => `${f.name}${f.args.length ? `(${f.args.join(', ')})` : ''}  # ${f.about}`);
    return json(200, { data: { __schema: { query: list(queries), mutation: list(mutations) } } });
  }
  const field = (kind === 'mutation' ? mutations : queries).find((f) => f.name === name);
  if (!field) return json(400, { errors: [`no field "${name}" in ${kind}`] });
  const data = field.run(parseArgs(args));
  return data instanceof Error ? json(200, { data: null, errors: [data.message] }) : json(200, { data: { [name]: data } });
}
