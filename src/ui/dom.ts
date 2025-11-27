type Child = Node | string | null | false;
type Props = Record<string, unknown>;

/** h('button', { class: 'x', onclick: f }, 'text') */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'value') (el as unknown as HTMLInputElement).value = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== false) el.append(c);
  return el;
}

const RUNNABLE = /^(curl|http:|jwt|sniff|bus|crc)/;

/** Text with {{code}} in it. Code that can be run goes to the console on click. */
export function rich(text: string, use: (code: string) => void): (Node | string)[] {
  return text.split(/(\{\{.+?\}\}(?!\}))/).map((part) => {
    if (!part.startsWith('{{')) return part;
    const code = part.slice(2, -2);
    if (!RUNNABLE.test(code)) return h('code', {}, code);
    const line = code.startsWith('http:') ? `curl "${code}"` : code;
    return h('button', { class: 'code', type: 'button', onclick: () => use(line) }, code);
  });
}
