import { h, REF } from './dom';

/** An answer with the values of its JSON made clickable, so that nobody has to retype a token. */
export function answerBody(body: string, pick: (value: string) => void, title: string): (Node | string)[] {
  try {
    JSON.parse(body);
  } catch {
    return [body];
  }
  const out: (Node | string)[] = [];
  let at = 0;
  // A key is a string followed by a colon.
  for (const m of body.matchAll(/("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null|-?\d[\d.e+-]*)\b/g)) {
    out.push(body.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[2] !== undefined) out.push(h('span', { class: 'key-name' }, m[1]), m[2]);
    else if (m[3] !== undefined) out.push(h('span', { class: 'num' }, m[3]));
    else {
      const value = JSON.parse(m[1]) as string;
      if (!value) out.push(m[1]);
      else {
        const take = () => {
          // Selecting a part with the mouse is not a click.
          if (!getSelection()?.toString()) pick(value);
        };
        const onKey = (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          pick(value);
        };
        out.push('"', h('span', { class: 'value', 'data-ref': REF.test(value) && value, role: 'button', tabindex: '0', title, onclick: take, onkeydown: onKey }, m[1].slice(1, -1)), '"');
      }
    }
  }
  out.push(body.slice(at));
  return out;
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Copies and says so on the thing that was clicked. */
export async function copyFrom(el: HTMLElement, text: string) {
  // Refused by the browser: select it, so that Ctrl+C is enough.
  if (!(await copy(text))) return getSelection()?.selectAllChildren(el);
  el.classList.add('copied');
  setTimeout(() => el.classList.remove('copied'), 1200);
}

/** A button that says "copied" for a moment. */
export function copyButton(text: () => string, label: string, done: string): HTMLButtonElement {
  const b = h('button', { type: 'button', class: 'mini' }, label);
  b.addEventListener('click', async () => {
    if (!(await copy(text()))) return;
    b.textContent = done;
    setTimeout(() => (b.textContent = label), 1200);
  });
  return b;
}
