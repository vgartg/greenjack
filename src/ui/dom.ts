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

/** Commands with something to run. A bare `xor` in a sentence is just its name. */
export const RUNNABLE = /^(http:|sniff$|[A-Z]=|(curl|jwt|bus|crc|fuzz|together|b64|xor) .*[^A-Z ])/;

/** A marker ends at `}}`, unless the braces belong to JSON inside the command. */
export const CODE = /\{\{(.+?)\}\}(?![}'])/;

const PLACE = /(M-\d\d(?::M-\d\d)?|\b[TBPGKYC]\d\b)/;
/** The whole text is the name of something on the map. */
export const REF = new RegExp(`^${PLACE.source}$`);

/** Names of junctions, streets and devices light up on the map while the mouse is over them. */
export const refs = (text: string): (Node | string)[] =>
  text.split(PLACE).map((part, i) => (i % 2 ? h('span', { class: 'ref', 'data-ref': part }, part) : part));

export interface Uses {
  /** A command goes to the console. */
  run(code: string): void;
  /** In the logs every code is a filter. */
  filter?(code: string): void;
  /** Anything else is copied. */
  copy(text: string, el: HTMLElement): void;
  titles: { run: string; copy: string };
}

/** Text with {{code}} in it. Code that can be run goes to the console on click, the rest is copied. */
export function rich(text: string, use: Uses): (Node | string)[] {
  // Splitting by a group puts every code on an odd place.
  return text.split(CODE).flatMap((code, i) => {
    if (i % 2 === 0) return refs(code);
    const place = /M-\d\d(?!.*M-\d\d)/s.exec(code)?.[0];
    if (use.filter) return h('button', { class: 'code', type: 'button', title: use.titles.run, onclick: () => use.filter!(code) }, code);
    // The name of a field or a file is no use in the clipboard.
    if (/^[a-z.-]+$/i.test(code) && !RUNNABLE.test(code)) return h('code', {}, code);
    if (!RUNNABLE.test(code)) {
      const b: HTMLElement = h('button', { class: 'copy', type: 'button', title: use.titles.copy, 'data-ref': place, onclick: () => use.copy(code, b) }, code);
      return b;
    }
    const line = code.startsWith('http:') ? `curl "${code}"` : code;
    return h('button', { class: 'code', type: 'button', title: use.titles.run, 'data-ref': place, onclick: () => use.run(line) }, code);
  });
}
