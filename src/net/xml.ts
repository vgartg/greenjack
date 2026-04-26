/**
 * An old-fashioned XML reader: it honours DOCTYPE and external entities.
 * Returns the text of every leaf element by name.
 */
export function readXml(source: string, open: (uri: string) => string | null): Record<string, string> {
  const entities: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  let xml = source.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const doctype = /<!DOCTYPE\s+[\w.-]+\s*(?:\[([\s\S]*?)\])?\s*>/i.exec(xml);
  if (doctype) {
    xml = xml.replace(doctype[0], '');
    for (const m of (doctype[1] ?? '').matchAll(/<!ENTITY\s+([\w.-]+)\s+(SYSTEM\s+)?(?:"([^"]*)"|'([^']*)')\s*>/g)) {
      const value = m[3] ?? m[4];
      if (!m[2]) entities[m[1]] = value;
      else {
        const file = open(value);
        if (file === null) throw new Error(`failed to load external entity "${value}"`);
        entities[m[1]] = file;
      }
    }
  }
  const stack: { name: string; text: string; leaf: boolean }[] = [];
  const out: Record<string, string> = {};
  let elements = 0;
  for (const [, tag, chars] of xml.matchAll(/<([^>]*)>|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (chars !== undefined) {
      if (!top) {
        if (chars.trim()) throw new Error('text outside of the root element');
        continue;
      }
      top.text += chars.replace(/&([\w.-]+);/g, (_, name) => {
        if (!Object.hasOwn(entities, name)) throw new Error(`entity "${name}" is not defined`);
        return entities[name];
      });
    } else if (tag[0] === '/') {
      const name = tag.slice(1).trim();
      if (top?.name !== name) throw new Error(`unexpected </${name}>`);
      stack.pop();
      if (top.leaf) out[name] = top.text;
    } else {
      const name = /^[\w.-]+/.exec(tag)?.[0];
      if (!name) throw new Error(`bad tag <${tag}>`);
      if (top) top.leaf = false;
      elements++;
      if (tag.endsWith('/')) out[name] = '';
      else stack.push({ name, text: '', leaf: true });
    }
  }
  if (stack.length) throw new Error(`<${stack[stack.length - 1].name}> is not closed`);
  if (!elements) throw new Error('no root element');
  return out;
}
