import type { Slot, Wear } from '../garage';
import { h } from './dom';

/**
 * The car from the side, and the garage around it. Flat shapes and an ink line, like the portraits. They are pictures of
 * their own, so the page keeps its strict rules.
 */
const INK = '#171d1f';
const CREAM = '#f1f2e6';
const GOLD = '#f2b632';
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d: string, fill: string, more = LINE) => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, width = 3, color = INK) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const dot = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;

export const PAINT: Record<string, string> = {
  orange: '#ff7a1a',
  lemon: '#f4d03a',
  mint: '#8fd6b4',
  cherry: '#a3213a',
  odd: '#ff7a1a',
  ivory: '#f4ecd6',
  ink: '#2b3440',
  chrome: '#c9d3d8',
  chameleon: '#3fa39a',
  gold: '#e3ad2f',
};
export const GLOW: Record<string, string[]> = { green: ['#39e288'], blue: ['#4aa8ff'], pink: ['#ff6fae'], cycle: ['#ff4a36', '#ffc531', '#39e288'] };

const gradient = (id: string, stops: string[], upright = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${upright ? 0 : 1}" y2="${upright ? 1 : 0}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

const DEFS =
  gradient('chrome', ['#f5f9fa', '#aebcc3', '#5d6c74', '#dfe7ea', '#8b9aa2']) +
  gradient('gold', ['#fff0b0', '#e3ad2f', '#a8741a', '#f6cf62', '#c08a22']) +
  gradient('chameleon', ['#7b4fc4', '#3f78c9', '#33b08f', '#a7c944'], false);

/** Everything below the windows. The car looks to the right, its wheels stand at 78 and 242 on a street at 128. */
const BODY = 'M20 98Q16 76 30 70L74 63L104 38Q110 33 120 33H184Q194 33 201 39L228 63L282 70Q302 73 304 90L305 101Q305 106 299 106H26Q20 106 20 98Z';
const BACK = 'M84 64L110 42Q113 40 118 40H144V64Z';
const FRONT = 'M153 40H182Q189 40 194 44L216 64H153Z';

const STRIPE: Record<string, string> = {
  twin: `<path d="M16 76H306V81H16ZM16 85H306V90H16Z" fill="${CREAM}"/>`,
  checks: `<path d="M16 74H306V90H16Z" fill="${CREAM}"/><g fill="${INK}">${Array.from({ length: 37 }, (_, i) => `<rect x="${16 + i * 8}" y="${i % 2 ? 82 : 74}" width="8" height="8"/>`).join('')}</g>`,
  number: dot(172, 83, 17, CREAM, `stroke="${INK}" stroke-width="2"`) + `<path d="M161 74L157 86H168M165 79V93M180 74L176 86H187M184 79V93" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>`,
  lights: `<rect x="112" y="73" width="62" height="21" rx="10" fill="${INK}"/>` + dot(124, 83.5, 7, '#ff4a36') + dot(143, 83.5, 7, '#ffc531') + dot(162, 83.5, 7, '#39e288'),
  wave: `<path d="M14 94Q50 66 86 84T158 84T230 82T306 74V86Q268 78 230 93T158 95T86 95T14 104Z" fill="#22b267"/>`,
  flames: `<path d="M306 70C280 66 262 72 244 68C252 76 236 78 214 74C224 82 204 86 176 80C188 88 176 92 150 90C174 98 200 98 220 95C236 102 266 100 280 98L306 102Z" fill="#ffcf3f"/><path d="M306 78C286 76 270 82 254 78C258 85 244 87 226 84C236 91 226 93 212 91C232 97 262 96 282 92L306 96Z" fill="#f2502c"/>`,
};

const wheel = (x: number, kind: string | undefined) => {
  const tyre = dot(x, 106, 22, '#20262a', `stroke="${INK}" stroke-width="3"`);
  const spokes = (n: number, r: number, color: string, width: number) => Array.from({ length: n }, (_, i) => `<path d="M${x} 106L${x + Math.cos((i * 2 * Math.PI) / n) * r} ${106 + Math.sin((i * 2 * Math.PI) / n) * r}" stroke="${color}" stroke-width="${width}"/>`).join('');
  switch (kind) {
    case 'white':
      return tyre + dot(x, 106, 16.5, CREAM) + dot(x, 106, 10, '#8d989c', `stroke="${INK}" stroke-width="2"`) + dot(x, 106, 3, INK);
    case 'spokes':
      return tyre + dot(x, 106, 15, '#dfe5e6', `stroke="${INK}" stroke-width="2"`) + spokes(16, 14, '#59666b', 1.2) + dot(x, 106, 4, '#59666b');
    case 'records':
      return tyre + `<g fill="none" stroke="#4b565b" stroke-width="1">${[12, 15, 18].map((r) => `<circle cx="${x}" cy="106" r="${r}"/>`).join('')}</g>` + dot(x, 106, 8, '#d6503a') + dot(x, 106, 1.8, CREAM);
    case 'cart':
      return dot(x, 106, 22, '#8a5a30', `stroke="${INK}" stroke-width="3"`) + dot(x, 106, 15.5, '#3b2a1c') + spokes(8, 17, '#b67b45', 4.5) + dot(x, 106, 5.5, '#b67b45', `stroke="${INK}" stroke-width="2"`);
    case 'gold':
      return tyre + dot(x, 106, 15, 'url(#gold)', `stroke="${INK}" stroke-width="2"`) + spokes(5, 14, '#8f6214', 4) + dot(x, 106, 4, '#fff0b0');
    default:
      return tyre + dot(x, 106, 12, '#aab4b6', `stroke="${INK}" stroke-width="2"`) + dot(x, 106, 4, '#5b666a');
  }
};

/** Stands on the roof, whose middle is at 152, 33. */
const ROOF: Record<string, string> = {
  case: p('M118 9H186Q190 9 190 13V33H114V13Q114 9 118 9Z', '#9a5f36') + line('M128 9V33M176 9V33', 3, '#5d361c') + line('M142 9Q142 2 152 2T162 9'),
  ladder: line('M84 20H236M84 30H236', 4, '#c98d4e') + line(Array.from({ length: 8 }, (_, i) => `M${98 + i * 18} 20V30`).join(''), 4, '#c98d4e'),
  duck: p('M122 33Q114 16 130 15Q140 20 146 12Q142 -6 158 -8Q174 -8 172 8Q184 7 184 12Q180 17 170 16Q182 24 176 33Z', '#ffd23c') + p('M171 4Q186 3 187 9Q182 14 171 12Z', '#f07a26') + dot(162, 1, 2.6, INK),
  melon: p('M116 20Q118 3 152 3T188 20Q186 33 152 33T116 20Z', '#e9c64e') + line('M130 6Q122 20 130 31M152 3V33M174 6Q182 20 174 31', 2, '#b88f25') + line('M104 33L124 5M200 33L180 5', 2.5, '#4a3323'),
  pizza: p('M98 6H206V31H98Z', CREAM) + p('M102 28L116 9L130 28Z', '#f2b632', `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`) + dot(113, 24, 2.4, '#c8402c') + dot(120, 22, 2.4, '#c8402c') + `<path d="M138 25V12H142Q146 12 146 15.500T142 19H138M152 12V25M158 12H166L158 25H166M172 12H180L172 25H180M185 25L190 12L195 25M187 21H193" fill="none" stroke="#c8402c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`,
  boat: p('M70 12H250Q238 33 214 33H100Q80 33 70 12Z', '#3f6f8f') + p('M70 12H250L246 18H74Z', CREAM) + p('M140 12V-2H184L194 12Z', '#c9693f') + line('M112 33V12M210 33V12', 2.5, '#4a3323'),
  ball: line('M152 33V27') + dot(152, 10, 17, '#b9c8cf', `stroke="${INK}" stroke-width="3"`) + `<g stroke="#6f828b" stroke-width="1.4" fill="none"><path d="M136 4H168M135 10H169M136 16H168M140 22H164M152 -7V27"/><ellipse cx="152" cy="10" rx="9" ry="17"/></g>` + `<path d="M141 0h6v4h-6zM156 11h6v5h-6z" fill="#fff"/>`,
  crown: p('M122 33L116 4L134 18L152 -4L170 18L188 4L182 33Z', 'url(#gold)') + dot(152, -5, 4, '#d6503a', `stroke="${INK}" stroke-width="2"`) + dot(116, 3, 3.4, '#39a06b', `stroke="${INK}" stroke-width="2"`) + dot(188, 3, 3.4, '#39a06b', `stroke="${INK}" stroke-width="2"`) + line('M124 27H180', 2.4, '#8f6214'),
};

const TRAIL: Record<string, string> = {
  smoke: [
    [4, 92, 8],
    [-12, 84, 11],
    [-32, 74, 14],
  ]
    .map(([x, y, r]) => dot(x, y, r, '#8e999c', 'opacity=".7"'))
    .join(''),
  petals: `<g fill="#f19bb4" stroke="${INK}" stroke-width="1.5">${[
    [4, 98],
    [-10, 84],
    [-20, 104],
    [-32, 90],
    [-42, 76],
  ]
    .map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="4" transform="rotate(${i * 47} ${x} ${y})"/>`)
    .join('')}</g>`,
  bubbles: [
    [4, 92, 6],
    [-10, 78, 9],
    [-24, 96, 7],
    [-38, 72, 11],
  ]
    .map(([x, y, r]) => dot(x, y, r, '#bfe6f2', 'fill-opacity=".35" stroke="#bfe6f2" stroke-width="2"') + dot(x - r / 3, y - r / 3, r / 5, '#fff'))
    .join(''),
  sparks: line('M14 112L-8 104M10 118L-24 117M14 108L-14 88M6 122L-36 126', 3, '#ffc531') + line('M8 114L-18 110', 2, '#fff3c4'),
  bills: [
    [2, 96, 14],
    [-16, 78, -20],
    [-26, 104, 35],
    [-40, 86, -8],
  ]
    .map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})"><rect x="${x - 11}" y="${y - 6}" width="22" height="12" fill="#8fc79b" stroke="${INK}" stroke-width="1.8"/><circle cx="${x}" cy="${y}" r="3.2" fill="#3f7a50"/></g>`)
    .join(''),
};

function carArt(wear: Wear): string {
  const paint = wear.paint ?? 'orange';
  const fill = ['chrome', 'gold', 'chameleon'].includes(paint) ? `url(#${paint})` : PAINT[paint];
  const glow = wear.glow ? GLOW[wear.glow] : null;
  return (
    (glow ? glow.map((c, i) => `<ellipse cx="${glow.length > 1 ? 66 + i * 94 : 160}" cy="126" rx="${glow.length > 1 ? 72 : 168}" ry="15" fill="${c}" opacity=".6"/>`).join('') : `<ellipse cx="160" cy="128" rx="150" ry="7" fill="#000" opacity=".35"/>`) +
    (wear.trail ? TRAIL[wear.trail] : '') +
    (wear.roof ? ROOF[wear.roof] : '') +
    `<clipPath id="b"><path d="${BODY}"/></clipPath><path d="${BODY}" fill="${fill}"/><g clip-path="url(#b)">` +
    (paint === 'odd' ? '<path d="M149 30H226V110H149Z" fill="#4f7f96"/>' : '') +
    (wear.stripe ? STRIPE[wear.stripe] : '') +
    `<path d="M16 96H306V108H16Z" fill="#000" opacity=".16"/></g>` +
    `<path d="${BODY}" fill="none" ${LINE}/>` +
    p(BACK, '#27363d') +
    p(FRONT, '#27363d') +
    '<path d="M166 62L184 42H190L172 62Z" fill="#fff" opacity=".22"/>' +
    // The driver: a hat and a nose
    `<path d="M166 64V58Q166 50 174 50Q181 50 181 56L184 59L181 60Q181 64 178 64Z" fill="#c98f63"/><path d="M163 52Q166 44 174 45Q182 45 183 51L187 53H162Z" fill="${INK}"/>` +
    line('M148.500 64V103M222 66Q228 84 224 103M82 66Q78 84 84 92') +
    line('M198 75H209M130 75H141', 4) +
    p('M288 74Q302 75 303 88H292Q286 82 288 74Z', '#fff3c4') +
    p('M21 74H31V88H19Z', '#d6362c') +
    wheel(78, wear.wheels) +
    wheel(242, wear.wheels)
  );
}

const WALL: Record<string, string> = {
  map: p('M0 0H132V86H0Z', CREAM) + '<path d="M0 30H132M0 58H132M34 0V86M74 0V86M106 0V86" stroke="#a9b3a4" stroke-width="4"/><path d="M52 0Q62 44 50 86" stroke="#7fb3c8" stroke-width="9" fill="none"/>' + line('M10 72L34 58H74V30H118', 3, '#ff7a1a') + [[34, 58], [74, 58], [74, 30], [106, 30]].map(([x, y]) => dot(x, y, 5, '#22b267', `stroke="${INK}" stroke-width="2"`)).join(''),
  guitar: `<g transform="translate(66 46) rotate(24)">` + p('M-6 -66H6V-10H-6Z', '#5d361c') + p('M-9 -82H9L6 -64H-6Z', '#8a5a30') + p('M0 -14C20 -16 22 2 16 10C30 20 26 46 0 46C-26 46 -30 20 -16 10C-22 2 -20 -16 0 -14Z', '#d08a42') + dot(0, 12, 8, INK) + line('M-2 -64V34M2 -64V34', 1.2, CREAM) + '</g>',
  landscape: p('M0 0H132V86H0Z', 'url(#gold)') + p('M12 12H120V74H12Z', '#a9cbd3') + '<path d="M12 56Q40 34 66 50T120 42V74H12Z" fill="#7f9c5f"/><path d="M12 66Q50 54 120 62V74H12Z" fill="#54743f"/>' + dot(98, 28, 7, '#f6dc8a'),
  sign: `<rect x="0" y="14" width="140" height="58" rx="10" fill="#1a1f26" stroke="${INK}" stroke-width="3"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 43A10 13 0 1 0 38 43A10 13 0 1 0 18 43M50 56V30H58A7.500 7.500 0 0 1 58 45H50M90 30H78V56H90M78 43H88M102 56V30L120 56V30" stroke="#ff6fae" stroke-width="9" opacity=".3"/><path d="M18 43A10 13 0 1 0 38 43A10 13 0 1 0 18 43M50 56V30H58A7.500 7.500 0 0 1 58 45H50M90 30H78V56H90M78 43H88M102 56V30L120 56V30" stroke="#ffd1e4" stroke-width="3.4"/></g>`,
};
const CORNER: Record<string, string> = {
  cactus: p('M22 84H62L57 116H27Z', '#b3593a') + p('M34 84V44Q34 34 42 34T50 44V84Z', '#4f8f5a') + p('M34 68H24Q16 68 16 60V52Q16 47 20 47T24 52V59H34Z', '#4f8f5a') + p('M50 62H58V50Q58 45 62 45T66 50V62Q66 70 58 70H50Z', '#4f8f5a') + dot(42, 33, 4, '#f19bb4'),
  samovar: p('M26 116H62L56 104H32Z', '#a8741a') + p('M20 62Q20 50 44 50T68 62L60 104H28Z', 'url(#gold)') + p('M32 50H56L52 38H36Z', '#c08a22') + p('M36 26Q34 38 52 38L54 28Z', CREAM) + line('M20 66Q8 64 12 76M68 66Q80 64 76 76', 4, '#8f6214') + p('M40 84H48V92H40Z', '#8f6214'),
  jukebox: p('M4 116V44Q4 8 44 8T84 44V116Z', '#8a3a34') + p('M14 62V44Q14 18 44 18T74 44V62Z', '#ffd98a') + line('M24 44Q24 28 44 28T64 44', 4, '#39a0c8') + `<rect x="14" y="68" width="60" height="38" fill="#3b211d" stroke="${INK}" stroke-width="3"/>` + line('M24 72V102M34 72V102M44 72V102M54 72V102M64 72V102', 2.5, '#d08a42'),
  bandit: p('M8 116V34Q8 14 42 14T76 34V116Z', '#c8402c') + p('M16 42H68V68H16Z', CREAM) + line('M33 42V68M51 42V68', 2) + dot(24.500, 55, 5.500, '#39a06b') + dot(42, 55, 5.500, '#39a06b') + dot(59.500, 55, 5.500, '#39a06b') + p('M20 86H64V102H20Z', '#3b211d') + line('M76 76H88V44', 5, '#8d989c') + dot(88, 40, 7, '#f2b632', `stroke="${INK}" stroke-width="3"`) + dot(42, 27, 5, GOLD),
};
const FLOOR: Record<string, string> = {
  rug: p('M20 0H420L450 46H-10Z', '#8d2f3a') + `<path d="M40 7H400L420 39H20Z" fill="none" stroke="${GOLD}" stroke-width="3"/><path d="M220 11L262 23L220 35L178 23ZM110 13L138 23L110 33L82 23ZM330 13L358 23L330 33L302 23Z" fill="#26495c" stroke="${GOLD}" stroke-width="2"/>` + line('M-10 46L-16 54M30 46L26 54M70 46L67 54M110 46L108 54M150 46L149 54M190 46V54M230 46V54M270 46V54M310 46L311 54M350 46L352 54M390 46L393 54M430 46L434 54M450 46L456 54', 2.4, GOLD),
  cat: p('M6 54Q2 24 26 22Q26 4 36 6L42 14H54L60 6Q70 4 69 26Q76 34 70 54Z', '#3a3f42') + dot(42, 26, 3, '#a7e06a') + dot(57, 26, 3, '#a7e06a') + line('M47 33L50 35L53 33', 2, '#f19bb4') + line('M8 50Q-18 52 -14 34', 7, '#3a3f42') + line('M30 34L18 32M30 38L19 40M68 34L80 32M68 38L79 40', 1.3, '#aab4b6'),
  safe: p('M0 -44H92V46H0Z', '#56666e') + p('M12 -32H80V34H12Z', '#6d8089') + dot(46, 1, 15, '#9fb0b7', `stroke="${INK}" stroke-width="3"`) + line('M46 -10V12M35 1H57', 3.5) + line('M76 -20V-6M76 10V24', 4) + p('M6 46H20V54H6ZM72 46H86V54H72Z', INK),
};

const svg = (box: string, art: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><defs>${DEFS}</defs>${art}</svg>`)}`;

/** The car alone. */
export const carPicture = (wear: Wear, label = '') => h('img', { class: 'side-car', alt: label, width: 372, height: 164, src: svg('-50 -18 372 164', carArt(wear)) });

/** One thing of the shop: on the car, or by itself. */
export function thingPicture(slot: Slot, id: string): HTMLElement {
  const pic = (box: string, art: string) => h('img', { class: 'thing', alt: '', width: 200, height: 92, src: svg(box, art) });
  if (slot === 'wall') return pic('-76 -44 284 172', WALL[id]);
  if (slot === 'corner') return pic('-91 -6 270 130', CORNER[id]);
  if (slot === 'floor') return id === 'rug' ? pic('-40 -90 520 230', FLOOR.rug) : pic('-98 -62 290 130', FLOOR[id]);
  if (slot === 'wheels') return pic('18 70 120 62', wheel(78, id));
  if (slot === 'horn') return pic('-60 0 200 92', p('M8 38H24L64 16V76L24 54H8Z', '#c9a23a') + line('M76 34Q84 46 76 58M90 26Q104 46 90 66', 4, '#c9a23a'));
  if (slot === 'glow') return pic('-30 10 380 142', carArt({ glow: id }));
  return pic('-50 -18 372 164', carArt({ [slot]: id }));
}

/** The whole garage. */
export function garagePicture(wear: Wear, label: string): HTMLElement {
  const bricks = Array.from({ length: 6 }, (_, r) => `<path d="M0 ${30 + r * 34}H900" stroke="#232c2f" stroke-width="2"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 82 + (r % 2 ? 41 : 0)} ${30 + r * 34}V${64 + r * 34}" stroke="#232c2f" stroke-width="2"/>`).join('')}`).join('');
  const art =
    `<rect width="900" height="400" fill="#2c3639"/>${bricks}<rect y="234" width="900" height="166" fill="#3a4447"/><path d="M0 234H900" stroke="${INK}" stroke-width="5"/>` +
    // The gate, half up, with the town behind it
    `<rect x="286" y="52" width="334" height="182" fill="#16212b"/><path d="M286 234V176H326V150H362V186H400V160H446V190H492V144H530V178H574V164H620V234Z" fill="#0d151c"/><g fill="#ffd98a">${[[334, 164], [346, 172], [414, 172], [430, 184], [500, 158], [514, 170], [590, 184], [300, 190], [544, 196]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="7"/>`).join('')}</g>` +
    `<path d="M286 52H620V92H286ZM286 66H620M286 79H620" fill="#4a565a" stroke="${INK}" stroke-width="3"/><path d="M276 234V44H630V234" fill="none" stroke="#1c2426" stroke-width="12"/>` +
    // A lamp, and what it lights
    `<path d="M450 0V20" stroke="${INK}" stroke-width="4"/><path d="M426 34Q428 18 450 18T474 34Z" fill="#5f6d70" stroke="${INK}" stroke-width="3"/><path d="M428 36H472L690 400H210Z" fill="#ffe2a0" opacity=".08"/>` +
    // A bench with tools
    `<path d="M40 188H210V200H40ZM52 200V262M198 200V262" fill="#7a5a38" stroke="${INK}" stroke-width="5"/><path d="M60 188V170H92V188ZM104 188V178H140V188Z" fill="#b2402f" stroke="${INK}" stroke-width="3"/><path d="M152 186L186 172" stroke="#9aa7ab" stroke-width="6" stroke-linecap="round"/>` +
    (wear.wall ? `<g transform="translate(58 62)">${WALL[wear.wall]}</g>` : '') +
    (wear.corner ? `<g transform="translate(700 74) scale(1.55)">${CORNER[wear.corner]}</g>` : '') +
    (wear.floor === 'rug' ? `<g transform="translate(232 312)">${FLOOR.rug}</g>` : '') +
    `<g transform="translate(248 196) scale(1.24)">${carArt(wear)}</g>` +
    (wear.floor && wear.floor !== 'rug' ? `<g transform="translate(${wear.floor === 'cat' ? '120 320' : '96 318'})">${FLOOR[wear.floor]}</g>` : '');
  return h('img', { class: 'garage-view', alt: label, width: 900, height: 400, src: svg('0 0 900 400', art) });
}
