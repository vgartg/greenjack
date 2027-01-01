import type { Look } from '../story/cast';
import { h } from './dom';

/**
 * Portraits down to the chest, drawn from a few words about a person. Flat colours, an ink line and a lamp
 * from the left, on a field of 96 by 112. They are pictures of their own, so the page keeps its strict rules.
 */
const INK = '#1f2724';
const PAPER = '#f1f2e6';
const LINE = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const SHADE = 'fill="#10201c" fill-opacity=".2"';

const SKIN: Record<Look['skin'], string> = { pale: '#f0d2b6', warm: '#e0b08a', tan: '#c98f63', brown: '#9a643f', dark: '#6b4430' };
/** Half width at the temples, at the jaw, at the chin, and where the chin ends. */
const HEADS: Record<Look['head'], [number, number, number, number]> = {
  oval: [17, 15, 6, 72],
  long: [15.5, 13, 6, 76],
  round: [19, 19, 8, 71],
  square: [17.5, 18, 11, 73],
  thin: [15.5, 11, 4, 75],
  heavy: [18.5, 22, 12, 74],
};

const p = (d: string, fill: string, more = LINE) => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, width = 2, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const both = (f: (side: -1 | 1) => string) => f(-1) + f(1);
/** A curve given for the left side, mirrored for the other. */
const X = (side: number, x: number) => 48 + side * x;

function headPath([w, j, c, y]: [number, number, number, number]) {
  return `M${48 - w} 44C${48 - w} 19 ${48 + w} 19 ${48 + w} 44C${48 + w} 56 ${48 + j} ${y - 7} ${48 + c} ${y - 1.5}Q48 ${y + 1.5} ${48 - c} ${y - 1.5}C${48 - j} ${y - 7} ${48 - w} 56 ${48 - w} 44Z`;
}

const BODY = 'M6 114C6 94 20 88 36 84L48 92L60 84C76 88 90 94 90 114Z';

function clothes(l: Look, skin: string): string {
  const c = l.cloth;
  const neck = p('M39 64V84Q48 94 57 84V64Z', skin) + `<path d="M39 70Q50 80 57 72V84Q52 90 48 90Z" ${SHADE}/>`;
  const base = p(BODY, c);
  const shade = `<path d="M50 92L60 84C76 88 90 94 90 114H52Z" ${SHADE}/>`;
  const open = p('M36 84L48 104L60 84L57 80Q48 92 39 80Z', skin);
  const shirt = p('M38 82L48 90L58 82L62 86L54 114H42L34 86Z', PAPER);
  switch (l.wear) {
    case 'coat':
      return neck + base + shirt + shade + p('M35 83L29 92L40 97L45 114H30L24 90ZM61 83L67 92L56 97L51 114H66L72 90Z', c);
    case 'suit':
      return neck + base + shirt + p('M45.5 90H50.500L52 95L50.5 114H45.500L44 95Z', l.trim ?? '#a33b2c') + shade + p('M35 84L30 96L36 99L43 114H28L24 89ZM61 84L66 96L60 99L53 114H68L72 89Z', c);
    case 'bow':
      return neck + base + shirt + shade + p('M35 84L30 97L44 114H28L24 89ZM61 84L66 97L52 114H68L72 89Z', c) + p('M48 91L40 87V96ZM48 91L56 87V96Z', l.trim ?? INK);
    case 'roll':
      return base + shade + p('M37 70Q48 78 59 70L61 86Q48 95 35 86Z', c) + line('M38 79Q48 86 59 79', 1.4);
    case 'stripes':
      return neck + base + `<g stroke="${l.trim ?? '#2b4a66'}" stroke-width="4.5" fill="none"><path d="M12 101Q48 112 84 101M22 92Q48 103 74 92M14 111H82"/></g>` + shade + line(BODY) + p('M36 84Q48 98 60 84L57 80Q48 92 39 80Z', skin);
    case 'hood':
      return p('M26 92Q20 62 34 58H62Q76 62 70 92Q48 104 26 92Z', c) + neck + base + shade + p('M30 86Q48 104 66 86L60 82Q48 96 36 82Z', c) + line('M43 95V106M53 95V104', 1.6, PAPER);
    case 'fur':
      return neck + open + base + shade + p('M37 82Q30 80 28 86Q20 86 21 93Q14 98 20 103Q18 111 26 114H44Q50 104 40 96Q42 88 37 82ZM59 82Q66 80 68 86Q76 86 75 93Q82 98 76 103Q78 111 70 114H52Q46 104 56 96Q54 88 59 82Z', l.trim ?? '#8a6a4f');
    case 'dress':
      return neck + base + open + shade + both((s) => dot(X(s, 8), 90, 1.8, l.trim ?? '#f2b632') + dot(X(s, 3), 94, 1.8, l.trim ?? '#f2b632'));
    case 'apron':
      return neck + base + shade + p('M34 92L40 84L42 96H54L56 84L62 92L64 114H32Z', PAPER) + line('M40 104H56', 1.6);
    case 'uniform':
      return neck + base + shirt + p('M45.5 90H50.500L52 95L50.5 114H45.500L44 95Z', INK) + shade + p('M35 84L30 96L43 114H28L24 89ZM61 84L66 96L53 114H68L72 89Z', c) + both((s) => p(`M${X(s, 30)} 91L${X(s, 38)} 96L${X(s, 36)} 100L${X(s, 27)} 95Z`, l.trim ?? '#f2b632'));
    case 'scarf':
      return neck + base + shade + p('M33 76Q48 88 63 76L65 86Q48 99 31 86Z', l.trim ?? '#a33b2c') + p('M52 90L62 87L66 108L56 110Z', l.trim ?? '#a33b2c');
    case 'vest':
      return neck + p(BODY, PAPER) + p('M34 86L44 106V114H24L27 89ZM62 86L52 106V114H72L69 89Z', c) + `<path d="M50 92L60 84C76 88 90 94 90 114H52Z" ${SHADE}/>`;
    case 'robe':
      return neck + base + open + shade + line('M36 84L50 114M60 84L46 114', 3, l.trim ?? PAPER);
  }
}

const hairBack: Partial<Record<Look['hair'], (c: string) => string>> = {
  long: (c) => p('M29 42Q26 20 48 19Q70 20 67 42Q70 70 74 88Q62 94 57 86H39Q34 94 22 88Q26 70 29 42Z', c),
  waves: (c) => p('M28 40Q24 18 48 18Q72 18 68 40Q78 48 72 58Q80 68 72 78Q62 88 58 78H38Q34 88 24 78Q16 68 24 58Q18 48 28 40Z', c),
  bob: (c) => p('M28 42Q25 18 48 18Q71 18 68 42L71 66Q64 72 58 67H38Q32 72 25 66Z', c),
  afro: (c) => p('M48 8Q58 5 63 12Q73 12 74 22Q82 28 78 38Q82 48 73 54Q66 62 58 58H38Q30 62 23 54Q14 48 18 38Q14 28 22 22Q23 12 33 12Q38 5 48 8Z', c),
  bun: (c) => dot(48, 15, 9, c, LINE),
  tail: (c) => p('M62 26Q82 24 80 48Q80 64 72 70Q74 50 62 40Z', c),
  braids: (c) => both((s) => p(`M${X(s, 15)} 50Q${X(s, 25)} 56 ${X(s, 20)} 66Q${X(s, 27)} 74 ${X(s, 21)} 84Q${X(s, 24)} 92 ${X(s, 19)} 98L${X(s, 15)} 92Q${X(s, 12)} 70 ${X(s, 15)} 50Z`, c)),
};

const hairFront: Partial<Record<Look['hair'], (c: string, w: number) => string>> = {
  short: (c, w) => p(`M${47 - w} 46Q${43 - w} 18 48 18Q${53 + w} 18 ${49 + w} 46L${45 + w} 40Q${46 + w} 32 ${38 + w} 32Q48 36 ${52 - w} 32Q${50 - w} 36 ${51 - w} 40Z`, c),
  part: (c, w) => p(`M${47 - w} 46Q${42 - w} 18 46 17Q${55 + w} 17 ${49 + w} 46L${45 + w} 38Q58 36 42 25Q40 34 ${51 - w} 39Z`, c),
  slick: (c, w) => p(`M${47 - w} 46Q${42 - w} 19 48 18Q${54 + w} 19 ${49 + w} 46L${46 + w} 38Q60 27 48 27Q36 27 ${50 - w} 38Z`, c) + line('M40 21Q38 23 37 26M48 19V25M56 21Q58 23 59 26', 1, PAPER),
  sides: (c, w) => both((s) => p(`M${X(s, w + 1)} 50Q${X(s, w + 5)} 36 ${X(s, w - 2)} 32Q${X(s, w - 1)} 40 ${X(s, w - 2)} 48Z`, c)),
  tuft: (c, w) => p(`M${48 - w} 38Q40 20 30 16Q42 16 44 10Q50 16 58 9Q57 16 68 15Q58 20 ${48 + w} 38Q48 26 ${48 - w} 38Z`, c),
  curls: (c, w) => `<g fill="${c}" ${LINE}>${[[-w, 38, 6], [w, 38, 6], [-w + 3, 28, 7], [w - 3, 28, 7], [-6, 22, 7.5], [6, 22, 7.5]].map(([x, y, r]) => `<circle cx="${48 + x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M${52 - w} 34Q48 24 ${44 + w} 34L54 26H42Z" fill="${c}"/>`,
  long: (c, w) => p(`M${47 - w} 50Q${43 - w} 19 48 18Q${53 + w} 19 ${49 + w} 50Q${47 + w} 34 48 25Q${49 - w} 34 ${47 - w} 50Z`, c),
  waves: (c, w) => p(`M${46 - w} 52Q${41 - w} 17 50 17Q${56 + w} 18 ${50 + w} 52Q${50 + w} 36 42 24Q42 36 ${46 - w} 52Z`, c),
  bob: (c, w) => p(`M${47 - w} 48Q${43 - w} 18 48 18Q${53 + w} 18 ${49 + w} 48L${46 + w} 37H${50 - w}Z`, c),
  afro: (c, w) => p(`M${47 - w} 44Q${46 - w} 22 48 21Q${50 + w} 22 ${49 + w} 44Q${46 + w} 33 48 31Q${50 - w} 33 ${47 - w} 44Z`, c),
  bun: (c, w) => p(`M${47 - w} 46Q${43 - w} 19 48 19Q${53 + w} 19 ${49 + w} 46Q${46 + w} 31 48 29Q${50 - w} 31 ${47 - w} 46Z`, c),
  tail: (c, w) => p(`M${47 - w} 44Q${43 - w} 18 48 18Q${53 + w} 18 ${49 + w} 44Q${46 + w} 30 48 29Q${50 - w} 30 ${47 - w} 44Z`, c),
  braids: (c, w) => p(`M${46 - w} 52Q${42 - w} 18 48 18Q${54 + w} 18 ${50 + w} 52Q${48 + w} 34 48 22Q${48 - w} 34 ${46 - w} 52Z`, c),
};

const mouths: Record<Look['mouth'], string> = {
  flat: line('M42.5 64H53.5'),
  smile: line('M41 62Q48 69 55 62'),
  smirk: line('M42.5 65Q50 65 55 61'),
  down: line('M42 66Q48 61.5 54 66'),
  open: p('M43 62H53Q52 68.5 48 68.500Q44 68.5 43 62Z', '#7c2f28'),
  lips: p('M42 63.500Q45.5 60.5 48 62.500Q50.5 60.5 54 63.500Q48 69 42 63.500Z', '#b23a35'),
  grin: p('M41 61.500H55Q53 68 48 68Q43 68 41 61.500Z', PAPER) + line('M48 62V68', 1),
};

const noses: Record<Look['nose'], string> = {
  small: line('M47 55Q48.5 57 50.5 55.5', 1.8),
  straight: line('M49 46L51.5 56Q49 58 46.5 56.5', 1.8),
  big: line('M49 45Q55 55 51.5 57.500Q48 59 45.5 57', 2),
  round: p('M44.5 55Q44 51 48 50.500Q52.5 51 52 55Q51 58.5 48 58.500Q45 58.5 44.5 55Z', '#d5664a', `fill-opacity=".38" ${LINE}`),
};

function eyes(l: Look): string {
  const [x, y] = [7.5, 47];
  switch (l.eyes) {
    case 'plain':
      return both((s) => dot(X(s, x), y, 2, INK));
    case 'wide':
      return both((s) => dot(X(s, x), y, 4, PAPER, `stroke="${INK}" stroke-width="1.6"`) + dot(X(s, x) + 0.8, y, 1.7, INK));
    case 'tired':
      return both((s) => dot(X(s, x), y, 2, INK) + line(`M${X(s, x - 4)} ${y - 2}H${X(s, x + 4)}M${X(s, x - 3)} ${y + 4.5}Q${X(s, x)} ${y + 6} ${X(s, x + 3)} ${y + 4.5}`, 1.4));
    case 'closed':
      return both((s) => line(`M${X(s, x - 3.5)} ${y}Q${X(s, x)} ${y + 3} ${X(s, x + 3.5)} ${y}`));
    case 'wink':
      return dot(48 - x, y, 2, INK) + line(`M${48 + x - 3.5} ${y + 1}Q${48 + x} ${y - 2} ${48 + x + 3.5} ${y + 1}`);
    case 'lashes':
      return both((s) => dot(X(s, x), y, 2.1, INK) + line(`M${X(s, x - 3.5)} ${y - 1}Q${X(s, x)} ${y - 4.5} ${X(s, x + 4)} ${y - 1}L${X(s, x + 6)} ${y - 3}`, 1.8));
  }
}

const brows = (l: Look, c: string) => both((s) => line(`M${X(s, 3.5)} ${41.5 + (l.brow ?? 0)}Q${X(s, 8)} ${39 - Math.abs(l.brow ?? 0) / 2} ${X(s, 12)} ${41.5 - (l.brow ?? 0)}`, l.head === 'heavy' || l.beard ? 2.8 : 2, c));

function beard(l: Look, c: string, [w, j, , y]: [number, number, number, number]): string {
  switch (l.beard) {
    case 'full':
      return p(`M${48 - w} 48Q${48 - w + 3} 58 42 59Q48 56 54 59Q${48 + w - 3} 58 ${48 + w} 48Q${49 + j} ${y + 3} 48 ${y + 9}Q${47 - j} ${y + 3} ${48 - w} 48Z`, c) + line('M43 64.500Q48 67 53 64.5', 2, '#7c2f28');
    case 'stubble':
      return `<path d="M${49 - w} 52Q40 60 48 58Q56 60 ${47 + w} 52Q${47 + j} ${y - 4} 48 ${y - 1}Q${49 - j} ${y - 4} ${49 - w} 52Z" fill="${INK}" fill-opacity=".22"/>`;
    case 'goatee':
      return p(`M43 68Q48 66 53 68Q53 ${y + 5} 48 ${y + 8}Q43 ${y + 5} 43 68Z`, c);
    case 'moustache':
      return p('M48 59Q42 57 37.5 62Q43 63.5 48 61.500Q53 63.5 58.5 62Q54 57 48 59Z', c);
    case 'curled':
      return line('M48 60Q41 63 36 60Q33 57 35 54M48 60Q55 63 60 60Q63 57 61 54', 3, c);
    case 'walrus':
      return p('M48 57Q38 56 35 68Q42 66 48 64Q54 66 61 68Q58 56 48 57Z', c);
  }
  return '';
}

const glasses: Record<NonNullable<Look['glasses']>, string> = {
  round: both((s) => dot(X(s, 7.8), 47, 6, PAPER, `fill-opacity=".35" stroke="${INK}" stroke-width="1.8"`)) + line('M46.2 46H49.800M34 46L31 45M62 46L65 45', 1.8),
  square: both((s) => `<rect x="${X(s, 7.8) - 6.5}" y="42" width="13" height="9.5" rx="1.5" fill="${PAPER}" fill-opacity=".35" stroke="${INK}" stroke-width="2.2"/>`) + line('M46.5 45H49.500M33 45H31M63 45H65'),
  dark: both((s) => p(`M${X(s, 1.5)} 43H${X(s, 15)}Q${X(s, 14.5)} 53 ${X(s, 8)} 53Q${X(s, 2)} 53 ${X(s, 1.5)} 43Z`, INK)) + line('M46 43.500H50') + line('M37 46L40 50M53 46L56 50', 1.2, '#8fa39b'),
  monocle: dot(55.8, 47, 6, PAPER, `fill-opacity=".35" stroke="#b98a1e" stroke-width="1.8"`) + line('M61 50Q66 64 62 84', 1.2, '#b98a1e'),
  cat: both((s) => p(`M${X(s, 2)} 44Q${X(s, 10)} 42 ${X(s, 17)} 39Q${X(s, 15)} 53 ${X(s, 8)} 52.500Q${X(s, 2.5)} 52 ${X(s, 2)} 44Z`, '#f5f6ea', `fill-opacity=".4" stroke="#a3343c" stroke-width="2"`)) + line('M46 45H50', 2, '#a3343c'),
};

const hats: Record<NonNullable<Look['hat']>, (c: string) => string> = {
  cap: (c) => p('M29 36Q28 15 48 15Q68 15 67 36Q48 30 29 36Z', c) + p('M29 36Q48 29 67 36Q72 40 68 42Q48 34 28 42Q24 40 29 36Z', c),
  flat: (c) => p('M26 36Q22 20 46 17Q72 15 72 32Q72 37 66 37Q48 32 30 38Q26 39 26 36Z', c) + line('M32 35Q48 29 66 34', 1.4),
  fedora: (c) => p('M31 32Q32 12 41 12Q48 16 55 12Q64 12 65 32Z', c) + p('M31 27Q48 33 65 27V33Q48 38 31 33Z', INK) + p('M18 36Q30 31 48 32Q66 31 78 36Q66 42 48 41Q30 42 18 36Z', c),
  top: (c) => p('M33 32L31 4Q48 1 65 4L63 32Z', c) + p('M32.5 24Q48 29 63.5 24L63 31H33Z', '#a33b2c') + p('M21 33Q48 27 75 33Q70 40 48 39Q26 40 21 33Z', c),
  beanie: (c) => p('M29 36Q27 13 48 13Q69 13 67 36Z', c) + p('M27 32Q48 26 69 32V40Q48 34 27 40Z', c) + line('M36 31V36M44 29.500V35M52 29.500V35M60 31V36', 1.4),
  scarf: (c) => p('M48 15Q24 16 28 48Q30 66 40 77L48 82L56 77Q66 66 68 48Q72 16 48 15ZM48 27Q62 27 63 46Q62 64 48 74Q34 64 33 46Q34 27 48 27Z', c, `fill-rule="evenodd" ${LINE}`) + p('M44 78L36 90L46 86L52 92L53 79Z', c),
  chef: (c) => p('M32 34L31 24Q20 20 27 11Q34 6 39 10Q48 2 57 10Q62 6 69 11Q76 20 65 24L64 34Q48 29 32 34Z', c),
  hard: (c) => p('M28 36Q28 12 48 12Q68 12 68 36Z', c) + p('M22 37Q48 28 74 37Q48 41 22 37Z', c) + p('M44 11H52V32H44Z', c),
  captain: (c) => p('M26 28Q24 14 48 13Q72 14 70 28Q60 32 48 31Q36 32 26 28Z', PAPER) + p('M30 28Q48 33 66 28L66 35Q48 31 30 35Z', c) + p('M30 35Q48 30 66 35Q62 42 48 40Q34 42 30 35Z', INK) + dot(48, 26, 3.5, '#f2b632', LINE),
  police: (c) => p('M22 26Q30 12 48 13Q66 12 74 26Q66 32 48 31Q30 32 22 26Z', c) + p('M30 29Q48 34 66 29L66 36Q48 32 30 36Z', INK) + p('M30 36Q48 30 66 36Q62 43 48 41Q34 43 30 36Z', INK) + dot(48, 24, 3.5, '#f2b632', LINE),
  ushanka: (c) => p('M26 40Q22 16 48 15Q74 16 70 40L74 62Q66 68 64 56L62 38H34L32 56Q30 68 22 62Z', c) + p('M30 37Q28 21 48 21Q68 21 66 37Q48 32 30 37Z', '#b98f66'),
  beret: (c) => p('M26 31Q18 22 34 15Q56 8 72 20Q78 30 66 32Q46 27 26 31Z', c) + line('M50 12L52 8', 2.6),
  straw: (c) => p('M33 31Q32 14 48 14Q64 14 63 31Z', c) + p('M33 26Q48 31 63 26V31Q48 35 33 31Z', '#a33b2c') + p('M10 36Q30 28 48 30Q66 28 86 36Q66 43 48 41Q30 43 10 36Z', c) + line('M18 36Q48 31 78 36', 1, '#9a7a2c'),
  turban: (c) => p('M28 38Q20 14 48 12Q76 14 68 38Q58 28 48 30Q38 28 28 38Z', c) + line('M30 32Q44 14 62 17M34 34Q52 20 67 26', 1.6),
  veil: (c) => p('M30 30Q34 12 48 13Q62 12 66 30Q82 60 78 96Q68 92 64 60Q64 34 48 27Q32 34 32 60Q28 92 18 96Q14 60 30 30Z', c, `fill-opacity=".88" ${LINE}`) + [38, 48, 58].map((x) => dot(x, 24 - (x === 48 ? 3 : 0), 3, '#e58a9a', LINE)).join(''),
  phones: (c) => line('M29 46Q26 15 48 15Q70 15 67 46', 4) + both((s) => p(`M${X(s, 15)} 40Q${X(s, 23)} 38 ${X(s, 23)} 47Q${X(s, 23)} 56 ${X(s, 15)} 54Z`, c)) + line('M30 54Q34 66 42 66', 1.8),
  goggle: (c) => p('M29 34Q48 26 67 34L66 26Q48 18 30 26Z', INK) + both((s) => dot(X(s, 8.5), 28, 6.5, c, LINE)),
};

const shadow = (l: Look, id: string, path: string) => `<clipPath id="${id}"><path d="${path}"/></clipPath><path d="M52 10H90V90H47Q56 74 52 62Q56 54 50 44Q54 28 52 10Z" clip-path="url(#${id})" ${SHADE}/>${l.head ? '' : ''}`;

/** Faces nobody is meant to see. Each of them covers the whole head. */
const masks: Record<NonNullable<Look['mask']>, string> = {
  fox: p('M24 20L36 30Q48 25 60 30L72 20Q75 42 68 54Q60 72 48 78Q36 72 28 54Q21 42 24 20Z', '#d9672b') + p('M28 54Q40 52 48 66Q56 52 68 54Q60 72 48 78Q36 72 28 54Z', PAPER) + p('M28 27L35 33L29 39ZM68 27L61 33L67 39Z', '#2d3532') + both((s) => p(`M${X(s, 4)} 50Q${X(s, 9)} 42 ${X(s, 16)} 44Q${X(s, 12)} 52 ${X(s, 4)} 50Z`, INK)) + p('M44.5 71H51.500L48 76Z', INK) + line('M36 62H30M36 65L31 67M60 62H66M60 65L65 67', 1.2) + `<path d="M48 27Q56 27 60 30L72 20Q75 42 68 54Q60 72 48 78Z" ${SHADE}/>`,
  helmet: p('M24 48Q22 14 48 14Q74 14 72 48Q73 72 62 78H34Q23 72 24 48Z', '#b53327') + p('M44 14H52L53 34H43Z', PAPER) + p('M27 42Q48 32 69 42Q71 56 65 60Q48 66 31 60Q25 56 27 42Z', '#22323a') + line('M33 46Q40 41 48 41M34 51L38 48', 2, '#8fb3bf') + p('M38 68H58V74H38Z', INK) + `<path d="M50 14Q74 14 72 48Q73 72 62 78H50Z" ${SHADE}/>`,
  ski: p('M28 46Q26 17 48 17Q70 17 68 46Q68 70 58 78H38Q28 70 28 46Z', '#2b4a66') + `<g stroke="${PAPER}" stroke-width="2.4" fill="none" stroke-dasharray="3 3"><path d="M30 31Q48 25 66 31"/></g>` + p('M26 40Q48 33 70 40V47Q72 57 60 57Q52 57 48 52Q44 57 36 57Q24 57 26 47Z', '#f2b632') + line('M32 45L38 41M33 50L43 42', 2, '#fff3c4') + p('M43 66Q48 64 53 66Q51 70 48 70Q45 70 43 66Z', '#c97e63') + dot(48, 14, 5, PAPER, LINE) + `<path d="M50 17Q70 17 68 46Q68 70 58 78H50Z" ${SHADE}/>`,
  theatre: p('M26 40Q24 16 48 16Q72 16 70 40Q70 66 48 80Q26 66 26 40Z', '#f4efdd') + both((s) => p(`M${X(s, 3)} 46Q${X(s, 9)} 37 ${X(s, 17)} 42Q${X(s, 11)} 51 ${X(s, 3)} 46Z`, INK)) + line('M35 35Q39 31 45 35M51 35Q57 31 61 35') + line('M48 46V56L45 58', 1.8) + p('M37 61Q48 69 59 61Q56 74 48 74Q40 74 37 61Z', INK) + p('M31 50L36 55L33 60L29 55ZM65 50L60 55L63 60L67 55Z', '#b23a35', '') + line('M36 24Q48 20 60 24', 1.6, '#b98a1e') + `<path d="M50 16Q72 16 70 40Q70 66 48 80Z" ${SHADE}/>`,
  welder: p('M27 30Q28 14 48 14Q68 14 69 30L71 62Q66 78 48 80Q30 78 25 62Z', '#59636a') + p('M32 38H64V54H32Z', INK) + p('M35 41H61V51H35Z', '#274b3a') + line('M38 48L43 43M43 49L49 43', 1.8, '#7fc79b') + both((s) => dot(X(s, 22), 30, 3, '#f2b632', LINE)) + line('M38 64H58M40 69H56', 1.8) + `<path d="M50 14Q68 14 69 30L71 62Q66 78 50 80Z" ${SHADE}/>`,
  robot: line('M48 14V6', 2.4) + dot(48, 6, 3.5, '#e2503c', LINE) + p('M24 18Q24 14 28 14H68Q72 14 72 18V74Q72 78 68 78H28Q24 78 24 74Z', '#c9a46e') + line('M24 24L30 14M66 78L72 70M40 14V20', 1, '#8a6a3c') + both((s) => dot(X(s, 11), 38, 7.5, PAPER, LINE) + dot(X(s, 11), 38, 2.8, INK)) + p('M34 58H62V68H34Z', INK) + `<g fill="${PAPER}">${[36, 43, 50, 57].map((x) => `<rect x="${x}" y="60" width="4" height="6"/>`).join('')}</g>` + p('M20 36H24V50H20ZM72 36H76V50H72Z', '#8d978c') + `<path d="M50 14H68Q72 14 72 18V74Q72 78 68 78H50Z" ${SHADE}/>`,
  bag: p('M25 12L31 16L37 11L44 15L52 11L59 16L66 11L71 14L73 80L62 84L48 82L34 85L23 80Z', '#c9a877') + line('M30 18V78M66 17L68 78M31 26L40 30M58 72L66 68', 1.1, '#9a7a4c') + both((s) => dot(X(s, 9), 44, 5, INK) + dot(X(s, 9) + 1.2, 43.2, 1.3, PAPER)) + p('M42 64H54V67H42Z', INK) + line('M36 24Q48 21 60 24', 1.2, '#9a7a4c') + `<path d="M50 11L59 16L66 11L71 14L73 80L62 84L50 82Z" ${SHADE}/>`,
  goggles: p('M28 44Q24 15 48 14Q72 15 68 44Q70 70 60 82H36Q26 70 28 44Z', '#d8c39a') + line('M31 30Q46 20 65 27M30 37Q40 29 52 27', 1.4, '#8f7a50') + p('M27 42H69V50H27Z', INK) + both((s) => dot(X(s, 9), 46, 8, '#7c5a2c', LINE) + dot(X(s, 9), 46, 5.5, '#e0a03c', LINE) + line(`M${X(s, 9) - 3} 47L${X(s, 9)} 43`, 1.6, '#fff3c4')) + p('M30 58Q48 52 66 58Q68 74 60 84Q48 90 36 84Q28 74 30 58Z', '#b5673c') + line('M34 66Q48 60 62 66M36 74Q48 69 60 74', 1.4) + `<path d="M50 14Q72 15 68 44Q70 70 60 84L50 88Z" ${SHADE}/>`,
};

/** One moment of somebody talking. The first field is how far the mouth is open. */
export interface Pose {
  mouth: 0 | 1 | 2;
  /** Which of the ways to hold the head. */
  head: number;
  blink?: boolean;
}

/** Head to the side, head down, a tilt in degrees and brows going up. The first one is how people sit for a photograph. */
const TILTS: [x: number, y: number, turn: number, brow: number][] = [[0, 0, 0, 0], [-0.8, 0.6, -2.6, 0], [0.9, 0, 2.2, 0.8], [0.3, 1.6, 0.8, 0], [-0.5, -0.9, -1.2, 1.4], [1, 0.8, 3.2, 0]];
export const HEADS_HELD = TILTS.length;

const speaking = (open: 1 | 2) =>
  open === 1
    ? p('M43 63Q48 61.5 53 63Q52 67 48 67Q44 67 43 63Z', '#7c2f28')
    : p('M42.5 62.5Q48 60.5 53.5 62.5Q54 71.5 48 71.5Q42 71.5 42.5 62.5Z', '#7c2f28') + `<path d="M44.2 63.2Q48 62 51.800 63.2L51.4 65H44.600Z" fill="${PAPER}"/><path d="M45 70Q48 67.5 51 70Q48 71 45 70Z" fill="#d5664a"/>`;

function art(l: Look, pose: Pose): string {
  const back = `<path d="M0 0H96V112H0Z" fill="${l.back}"/><path d="M0 112V0H30L62 112Z" fill="#fff" fill-opacity=".13"/>`;
  const skin = SKIN[l.skin];
  const head = HEADS[l.head];
  const [dx, dy, turn, lift] = TILTS[pose.head];
  // A mask hides the mouth, so it nods more.
  const k = l.mask ? 1.7 : 1;
  const still = !pose.head;
  const held = (s: string) => (still || !s ? s : `<g transform="translate(${dx * k} ${dy * k}) rotate(${turn * k} 48 80)">${s}</g>`);
  const body = still ? clothes(l, skin) : `<g transform="translate(0 ${Math.max(0, dy) * 0.5})">${clothes(l, skin)}</g>`;
  if (l.mask) return back + body + held(masks[l.mask]);
  const hair = l.hairColor ?? '#3a2a22';
  const path = headPath(head);
  const bare = l.hat && !['phones', 'veil', 'goggle'].includes(l.hat);
  const ears = l.hat === 'scarf' || l.hat === 'ushanka' ? '' : both((s) => p(`M${X(s, head[0] - 1)} 44Q${X(s, head[0] + 5)} 41 ${X(s, head[0] + 4)} 49Q${X(s, head[0] + 2)} 55 ${X(s, head[0] - 1)} 53Z`, skin));
  const mouth = pose.mouth ? speaking(pose.mouth) : l.beard === 'full' ? '' : mouths[l.mouth];
  return (
    back +
    held(hairBack[l.hair]?.(hair) ?? '') +
    body +
    held(
      ears +
      p(path, skin) +
      (l.beard === 'stubble' || l.beard === 'full' ? beard(l, hair, head) : '') +
      mouth +
      noses[l.nose] +
      (l.beard && l.beard !== 'stubble' && l.beard !== 'full' ? beard(l, hair, head) : '') +
      eyes(pose.blink ? { ...l, eyes: 'closed' } : l) +
      brows(lift ? { ...l, brow: (l.brow ?? 0) - lift } : l, l.hair === 'bald' && !l.hairColor ? INK : hair) +
      (l.mark === 'scar' ? line('M35 50L40 59M35.5 55L38.5 53', 1.6, '#8d3b2c') : l.mark === 'mole' ? dot(55.5, 58.5, 1.2, INK) : l.mark === 'freckles' ? [[38, 54], [41, 56], [44, 54], [52, 54], [55, 56], [58, 54]].map(([x, y]) => dot(x, y, 0.8, '#9a5a38')).join('') : l.mark === 'blush' ? both((s) => dot(X(s, 11), 56, 3.6, '#e0705a', 'fill-opacity=".45"')) : l.mark === 'flour' ? `<path d="M34 52l6 2-3 5-5-2zM55 60l5-1 1 4-4 2z" fill="#fff" fill-opacity=".85"/>` : '') +
      (l.glasses ? glasses[l.glasses] : '') +
      (bare && !['beanie', 'cap', 'flat', 'fedora', 'beret', 'straw', 'top', 'captain', 'police', 'hard', 'chef'].includes(l.hat!) ? '' : bare ? (hairFront.sides!(hair, head[0]) ?? '') : (hairFront[l.hair]?.(hair, head[0]) ?? '')) +
      shadow(l, 'f', path) +
      (l.hat ? hats[l.hat](l.hatColor ?? '#3c4a44') : '') +
      (l.ring ? both((s) => dot(X(s, head[0] + 2), 58, 2.4, l.ring!, LINE)) : '')
    )
  );
}

const SITTING: Pose = { mouth: 0, head: 0 };
const done = new Map<Look, Map<string, HTMLImageElement>>();

/** A picture of this moment. All of them are kept, so a face can change many times a second without going out. */
function shot(l: Look, pose: Pose): HTMLImageElement {
  let all = done.get(l);
  if (!all) done.set(l, (all = new Map()));
  const key = `${pose.mouth}${pose.head}${pose.blink ? 'b' : ''}`;
  let img = all.get(key);
  if (!img) {
    img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 112">${art(l, pose)}</svg>`)}`;
    all.set(key, img);
  }
  return img;
}

/** The name stands beside it. */
export const face = (l: Look, className = 'face') => h('img', { class: className, alt: '', width: 96, height: 112, src: shot(l, SITTING).src });

/** Gets every picture ready that is needed for talking. */
export function rehearse(l: Look) {
  for (let head = 0; head < HEADS_HELD; head++) for (const mouth of l.mask ? ([0] as const) : ([0, 1, 2] as const)) shot(l, { mouth, head });
  if (!l.mask) for (let head = 0; head < HEADS_HELD; head++) shot(l, { mouth: 0, head, blink: true });
}

/** Changes the picture, once the new one can be shown. */
export function pull(img: HTMLImageElement, l: Look, pose: Pose = SITTING) {
  const next = shot(l, l.mask ? { mouth: 0, head: pose.head } : pose.blink ? { ...pose, mouth: 0 } : pose);
  if (next.complete && img.src !== next.src) img.src = next.src;
}
