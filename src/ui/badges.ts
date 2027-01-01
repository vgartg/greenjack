import { h } from './dom';

/**
 * Awards drawn as road signs in enamel: a shield for a city, a round plate for a deed, a diamond for knowledge,
 * a leaf of the calendar for the shift. Everything on a field of 96 by 96.
 */
const INK = '#26302c';
const CREAM = '#f1f2e6';
const ORANGE = '#ff7a1a';
const GREEN = '#22b267';
const NIGHT = '#20323b';
const WATER = '#3f86a8';
const GOLD = '#f2b632';
const STONE = '#8d978c';

const shield = (field: string, art: string) =>
  `<clipPath id="c"><path d="M48 9 82 17v33c0 19-16 31-34 38C30 81 14 69 14 50V17z"/></clipPath><path d="M48 3 88 12v38c0 23-19 37-40 44C27 87 8 73 8 50V12z" fill="${INK}"/><path d="M48 6.5 85 15v35c0 21-17.5 34-37 41C28.5 84 11 71 11 50V15z" fill="${CREAM}"/><g clip-path="url(#c)"><path d="M0 0h96v96H0z" fill="${field}"/>${art}</g>`;
const round = (field: string, art: string) =>
  `<clipPath id="c"><circle cx="48" cy="48" r="37"/></clipPath><circle cx="48" cy="48" r="45" fill="${INK}"/><circle cx="48" cy="48" r="41.5" fill="${CREAM}"/><g clip-path="url(#c)"><path d="M0 0h96v96H0z" fill="${field}"/>${art}</g>`;
const diamond = (field: string, art: string) =>
  `<g transform="rotate(45 48 48)"><rect x="14" y="14" width="68" height="68" rx="8" fill="${INK}"/><rect x="17" y="17" width="62" height="62" rx="6" fill="${CREAM}"/><rect x="21" y="21" width="54" height="54" rx="3" fill="${field}"/></g>${art}`;
const leaf = (band: string, art: string) =>
  `<rect x="13" y="10" width="70" height="80" rx="6" fill="${INK}"/><rect x="16.5" y="13.5" width="63" height="73" rx="3" fill="${CREAM}"/><path d="M16.5 16.500a3 3 0 0 1 3-3h57a3 3 0 0 1 3 3V32h-63z" fill="${band}"/><path d="M16.5 32h63v2.500h-63z" fill="${INK}"/><g fill="${INK}"><rect x="29" y="5" width="6" height="15" rx="3"/><rect x="61" y="5" width="6" height="15" rx="3"/></g>${art}`;

/** The car of the game from above, nose up. */
const car = (x: number, y: number, turn = 0, size = 1, colour = ORANGE) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><rect x="-8" y="-15" width="16" height="30" rx="5" fill="${INK}"/><rect x="-6.5" y="-13.5" width="13" height="27" rx="4" fill="${colour}"/><path d="M-5-5.500q5-3.5 10 0l-1 4.500h-8z" fill="${INK}"/><path d="M-4 7h8l1 3.500H-5z" fill="${INK}"/></g>`;
const lamp = (x: number, y: number, r: number, on: string) => `<circle cx="${x}" cy="${y}" r="${r + 1.8}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${on}"/>`;

const ART: Record<string, string> = {
  // The very first: a light that has just turned green, and a road straight on
  first: round('#a9c48f', `<path d="M36 96 44 52h8l8 44z" fill="#4c5356"/><path d="M47 60h2v7h-2zM46.5 73h3v9h-3z" fill="${CREAM}"/><rect x="34" y="14" width="28" height="42" rx="8" fill="${INK}"/><circle cx="48" cy="26" r="7" fill="#5a2b24"/><circle cx="48" cy="43.5" r="8.5" fill="#39e288"/><circle cx="45" cy="40.5" r="2.4" fill="#d6ffe7"/>`),
  // Heather on a hill
  veresk: shield('#cfd9b4', `<path d="M0 74q26-18 50-10t46 2v34H0z" fill="#7f9c5f"/><g fill="none" stroke="#4d6b3b" stroke-width="2.6" stroke-linecap="round"><path d="M48 80V28M48 66 33 46M48 62l16-20M48 52 38 34"/></g><g fill="#a3568c"><circle cx="48" cy="24" r="4.5"/><circle cx="43" cy="31" r="4"/><circle cx="53" cy="31" r="4"/><circle cx="48" cy="37" r="4"/><circle cx="31" cy="42" r="4.2"/><circle cx="36" cy="48" r="3.6"/><circle cx="28" cy="49" r="3.4"/><circle cx="66" cy="38" r="4.2"/><circle cx="61" cy="45" r="3.6"/><circle cx="69" cy="45" r="3.4"/><circle cx="36" cy="31" r="3.4"/></g><g fill="#c98bb7"><circle cx="46.5" cy="22.5" r="1.6"/><circle cx="30" cy="40.5" r="1.5"/><circle cx="65" cy="36.5" r="1.5"/><circle cx="52" cy="29.5" r="1.4"/></g>`),
  // Salt and sea
  solonets: shield('#9cc3cf', `<path d="M0 62q12-6 24 0t24 0 24 0 24 0v40H0z" fill="${WATER}"/><path d="M0 72q12-6 24 0t24 0 24 0 24 0" fill="none" stroke="#a8d2de" stroke-width="2.6"/><path d="M48 20 67 31v22L48 64 29 53V31z" fill="#fdfefb"/><path d="M48 42 67 31v22L48 64z" fill="#c9dadd"/><path d="M48 42 29 31v22l19 11z" fill="#e6efef"/><path d="M48 20 67 31v22L48 64 29 53V31zM48 42v22M48 42 29 31M48 42l19-11" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`),
  // A fortress of flint, and a spark
  kremen: shield('#e0b98a', `<path d="M0 78h96v20H0z" fill="#6d5a47"/><path d="M26 78V40h7v6h6v-6h7v6h5v-6h7v6h5v-6h7v38z" fill="${STONE}"/><path d="M26 78V40h7v6h6v-6h7v6h5v-6h7v6h5v-6h7v38z" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/><path d="M41 78V66a7 7 0 0 1 14 0v12z" fill="${INK}"/><path d="M30 55h9M49 54h9M58 64h7M31 67h6" stroke="#5f695f" stroke-width="2.4"/><path d="m48 12 3 8.5 8.5 3-8.5 3-3 8.5-3-8.5-8.5-3 8.5-3z" fill="${ORANGE}" stroke="${INK}" stroke-width="2"/>`),
  // A gilded dome over the roofs
  zlatov: shield('#5a7d86', `<path d="M0 74h96v24H0z" fill="#31454b"/><path d="M14 74V60l9-7 9 7v14zM64 74V60l9-7 9 7v14z" fill="#b96a4a" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 74V54h28v20z" fill="${CREAM}" stroke="${INK}" stroke-width="2.6"/><path d="M43 74V65a5 5 0 0 1 10 0v9z" fill="${INK}"/><path d="M32 54q-3-13 8-19 6-3.5 8-10 2 6.5 8 10 11 6 8 19z" fill="${GOLD}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M39 50q-1-9 6-13" fill="none" stroke="#fdeab0" stroke-width="2.6" stroke-linecap="round"/><path d="M48 25V15" stroke="${INK}" stroke-width="2.6"/><circle cx="48" cy="14" r="2.8" fill="${GOLD}" stroke="${INK}" stroke-width="1.8"/>`),
  // Backwater: an open bridge
  zaton: shield('#d9dcc6', `<path d="M0 62h96v36H0z" fill="${WATER}"/><path d="M8 72q8-4 16 0t16 0 16 0 16 0 16 0M20 82q8-4 16 0t16 0 16 0" fill="none" stroke="#8fc2d4" stroke-width="2.6"/><path d="M12 46h14v26H12zM70 46h14v26H70z" fill="${STONE}" stroke="${INK}" stroke-width="2.6"/><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="m26 52 18-27 6 4-18 27z" fill="${ORANGE}"/><path d="M70 52 52 25l-6 4 18 27z" fill="${ORANGE}"/></g><path d="m40 66 16 0-3.5 7h-9z" fill="${CREAM}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M48 66V54l7 9z" fill="${CREAM}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`),
  // A toll gate in the steppe
  polyn: shield(NIGHT, `<path d="M0 64q24-9 48-4t48-5v43H0z" fill="#c9a85a"/><path d="M36 98 46 60h5l12 38z" fill="${INK}"/><circle cx="71" cy="27" r="8" fill="${GOLD}"/><path d="M20 62V40h5v22zM71 60V40h5v20z" fill="${CREAM}"/><path d="M18 40h60v7H18z" fill="${CREAM}" stroke="${INK}" stroke-width="2.4"/><path d="M26 40l5 7M38 40l5 7M50 40l5 7M62 40l5 7" stroke="#e0602a" stroke-width="5"/>`),
  // Summer lightning over a lake
  zarnitsa: shield(NIGHT, `<path d="M8 30q3-11 15-10 5-9 17-7 11-7 20 2 13-3 17 7 12 0 12 10 0 9-11 9H17Q7 41 8 30z" fill="#4f6b78"/><path d="M0 70h96v28H0z" fill="#2f6b86"/><path d="M50 36 36 58h10l-5 18 20-25H50l8-15z" fill="${GOLD}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M30 84h14M52 80h16M40 90h20" stroke="#9fc8d8" stroke-width="2.4" stroke-linecap="round"/><g fill="${CREAM}"><circle cx="22" cy="54" r="1.5"/><circle cx="74" cy="50" r="1.5"/><circle cx="68" cy="61" r="1.2"/></g>`),
  // Posts across an old street, a tram behind them
  yasen: shield(NIGHT, `<path d="M0 50V30l12-9 12 9v-8l13-10 13 10v10l11-8 11 8v-6l12-9 12 9v26z" fill="#a8432e"/><path d="M0 48h96v50H0z" fill="#c98f6c"/><path d="M0 60h96M0 73h96M20 48v12M50 48v12M78 48v12M34 60v13M64 60v13" stroke="#a87050" stroke-width="1.8"/><rect x="25" y="27" width="46" height="31" rx="6" fill="${CREAM}" stroke="${INK}" stroke-width="2.8"/><path d="M26 47h44v6q0 4-5 4H31q-5 0-5-4z" fill="#d9472f"/><path d="M31 33h15v10H31zM50 33h15v10H50z" fill="#48606b"/><circle cx="34" cy="51.500" r="2.400" fill="${GOLD}"/><circle cx="62" cy="51.500" r="2.400" fill="${GOLD}"/><path d="M48 27v-6M41 21h14" stroke="${INK}" stroke-width="2.800"/>${[22, 39, 57, 74].map((x) => `<path d="M${x - 5} 84V65a5 5 0 0 1 10 0v19z" fill="#dfe4de" stroke="${INK}" stroke-width="2.600"/><path d="M${x - 5} 68h10v5h-10z" fill="${ORANGE}"/>`).join('')}`),
  // Towers, and a roundabout in front of them
  gromada: shield(NIGHT, `<path d="M0 62V40h14V28h14v34zM96 62V36H84V24H70v38z" fill="#48606b"/><path d="M36 62V26h6v-8h12v8h6v36z" fill="#90a1ab" stroke="${INK}" stroke-width="2.6"/><path d="M48 18V9" stroke="${INK}" stroke-width="2.6"/><circle cx="48" cy="10" r="2.6" fill="#e2503c"/><path d="M42 32h3M51 32h3M42 39h3M51 46h3M42 46h3M51 39h3M18 36h3M24 44h3M76 32h3M78 42h3M6 48h3" stroke="${GOLD}" stroke-width="3.4"/><path d="M0 60h96v40H0z" fill="#59636a"/><ellipse cx="48" cy="75" rx="27" ry="12" fill="none" stroke="${CREAM}" stroke-width="2.2" stroke-dasharray="7 6"/><ellipse cx="48" cy="75" rx="13" ry="5.500" fill="${GREEN}" stroke="${INK}" stroke-width="2.4"/><path d="M62 82l9-4-2 8" fill="none" stroke="${ORANGE}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`),
  // The other side: a lantern in the night
  watch: shield('#1a2430', `<circle cx="48" cy="52" r="34" fill="#3b3a2c"/><circle cx="48" cy="52" r="24" fill="#6b5a2c"/><path d="M40 27a8 8 0 0 1 16 0" fill="none" stroke="${CREAM}" stroke-width="3"/><path d="M36 35q12-11 24 0z" fill="${CREAM}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M37 37h22l3 27H34z" fill="${GOLD}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M48 60q-7-5-1-13 1 4 3 5 2-2 1-5 7 8-3 13z" fill="${ORANGE}"/><path d="M33 64h30v7H33z" fill="${CREAM}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M48 37v6" stroke="${INK}" stroke-width="2"/>`),
  // No map needed: a blindfold would be a cliché, so the map is folded away
  blind: diamond('#dfe4cf', `<g stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"><path d="m26 38 15-6v28l-15 6z" fill="#b7cf9c"/><path d="m41 32 14 6v28l-14-6z" fill="${CREAM}"/><path d="m55 38 15-6v28l-15 6z" fill="#b7cf9c"/></g><path d="M31 56q9-12 17-5t17-9" fill="none" stroke="${ORANGE}" stroke-width="3.4" stroke-dasharray="5 4"/><path d="M28 68 68 28" stroke="${INK}" stroke-width="8"/><path d="M28 68 68 28" stroke="#e2503c" stroke-width="4"/>`),
  // A patch on the first try: a rivet and a wrench
  mechanic: diamond('#f4c56a', `<g transform="rotate(-45 48 48)"><path d="M41 30a12 12 0 0 1 4-9v10h6V21a12 12 0 0 1 4 18v23a7 7 0 0 1-14 0V39a12 12 0 0 1 0-9z" fill="#dfe4de" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/><circle cx="48" cy="62" r="2.8" fill="${INK}"/></g><path d="m29 61 6 6 11-13" fill="none" stroke="${INK}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="m29 61 6 6 11-13" fill="none" stroke="${GREEN}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>`),
  // Nobody noticed: the gauge at zero
  silent: round('#d9e0cb', `<path d="M17 62a31 31 0 0 1 62 0" fill="none" stroke="${INK}" stroke-width="13"/><path d="M17 62a31 31 0 0 1 13-25" fill="none" stroke="${GREEN}" stroke-width="8"/><path d="M33 35a31 31 0 0 1 30 0" fill="none" stroke="${GOLD}" stroke-width="8"/><path d="M66 37a31 31 0 0 1 13 25" fill="none" stroke="#e2503c" stroke-width="8"/><path d="M50 66 25 52" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><circle cx="49" cy="65" r="6.5" fill="${INK}"/><path d="M38 77h22" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`),
  // The tail is gone: the car turns off, the patrol goes straight on
  tail: round('#59636a', `<path d="M30 96V0M66 96V58Q66 40 96 40" fill="none" stroke="${CREAM}" stroke-width="2.2" stroke-dasharray="8 7"/>${car(30, 32, 0, 1, '#eef2f4')}<rect x="25.5" y="30" width="4.5" height="4" fill="#e2503c"/><rect x="30" y="30" width="4.5" height="4" fill="#4a90d9"/>${car(69, 52, 32, 1.1)}<path d="M62 84q-1-7 0-13M70 86q-1-7 0-13" stroke="#333b40" stroke-width="3" stroke-linecap="round" fill="none"/>`),
  // Seven tools in one box
  toolbox: round('#c8d3c0', `<path d="M37 38v-6q0-5 5-5h12q5 0 5 5v6" fill="none" stroke="${INK}" stroke-width="4.5"/><rect x="20" y="38" width="56" height="34" rx="4" fill="#d9572f" stroke="${INK}" stroke-width="3"/><path d="M20 51h56" stroke="${INK}" stroke-width="3"/><rect x="41" y="46" width="14" height="10" rx="2" fill="${CREAM}" stroke="${INK}" stroke-width="2.6"/>${[27, 34, 41, 48, 55, 62, 69].map((x, i) => `<circle cx="${x}" cy="63.5" r="2.5" fill="${[GREEN, GOLD, CREAM][i % 3]}"/>`).join('')}`),
  // Every way round
  ways: diamond('#a8bf93', `<path d="M48 72V56M48 58Q48 46 32 44M48 58q0-12 16-14M48 58V30" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M48 72V56M48 58Q48 46 32 44M48 58q0-12 16-14M48 58V30" fill="none" stroke="${CREAM}" stroke-width="5" stroke-linecap="round"/><g fill="${ORANGE}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="m48 20 7.5 10h-15z"/><path d="m22 43 10.5-7v14z"/><path d="m74 43-10.5-7v14z"/></g>`),
  // One of each: nine little plates
  kinds: diamond('#2f4a52', `<g stroke="${INK}" stroke-width="1.8">${[CREAM, ORANGE, GREEN, GOLD, '#e2503c', WATER, '#a3568c', STONE, '#b7cf9c'].map((c, i) => `<rect x="${27.5 + (i % 3) * 14.5}" y="${27.5 + Math.floor(i / 3) * 14.5}" width="12" height="12" rx="2.5" fill="${c}"/>`).join('')}</g>`),
  // Seven days
  week: leaf(ORANGE, `<path d="M33 46h30v7L49 79h-10l13-25H33z" fill="${INK}"/>`),
  // Thirty shifts
  month: leaf(GREEN, `<g fill="#bcc7b4">${Array.from({ length: 30 }, (_, i) => `<rect x="${22 + (i % 6) * 9}" y="${39 + Math.floor(i / 6) * 9}" width="6.5" height="6.5" rx="1.5" ${i === 29 ? `fill="${ORANGE}"` : i % 7 === 3 ? `fill="${GREEN}"` : ''}/>`).join('')}</g>`),
  // Five minutes flat
  sprint: leaf(INK, `<path d="m62 41 4-4" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="48" cy="60" r="21" fill="${INK}"/><circle cx="48" cy="60" r="17" fill="#fff"/><path d="M48 60V43a17 17 0 0 1 8.5 2.300z" fill="${ORANGE}"/><path d="M48 46v14l6-9" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 75v-2M33 60h2M61 60h2" stroke="${INK}" stroke-width="2.4"/>`),
  // The first shift: a pen over the log
  shift: leaf('#4a7f93', `<path d="M25 44h46M25 53h46M25 62h20" stroke="#b9c2b6" stroke-width="3.2" stroke-linecap="round"/><path d="M26 75q6-9 10-2t9-3 8 2" fill="none" stroke="${ORANGE}" stroke-width="3.4" stroke-linecap="round"/><g transform="translate(64 62) rotate(38)"><path d="M-4-22h8v30l-4 9-4-9z" fill="${GOLD}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-4-15h8" stroke="${INK}" stroke-width="2.4"/></g>`),
  // Ten shifts: a badge on a ribbon
  shifts: leaf(NIGHT, `<path d="M38 35h20l-5 11H43z" fill="${ORANGE}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><rect x="27" y="46" width="42" height="32" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.8"/><circle cx="39" cy="58" r="5" fill="${STONE}" stroke="${INK}" stroke-width="2"/><path d="M31 72q0-7 8-7t8 7z" fill="${STONE}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M52 56h12M52 63h12M52 70h8" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>`),
  // A mission with an asterisk: two locks, one behind the other, under a star
  star: round(NIGHT, `<path d="m48 13 6 13.500 14.500 1.500-11 9.700 3.200 14.300L48 44.600 35.300 52l3.200-14.300-11-9.700L42 26.500z" fill="${GOLD}" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/><g stroke="${INK}" stroke-width="2.400"><path d="M30 66v-4a6 6 0 0 1 12 0v4M54 66v-4a6 6 0 0 1 12 0v4" fill="none" stroke="${CREAM}" stroke-width="3.600"/><rect x="26" y="65" width="20" height="15" rx="2.500" fill="${ORANGE}"/><rect x="50" y="65" width="20" height="15" rx="2.500" fill="${ORANGE}"/></g><path d="M36 70v5M60 70v5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`),
  // The same without a hint: a lamp of one's own
  pure: round('#c9b27c', `<path d="M48 17a21 21 0 0 1 12 38q-4 3-4 8H40q0-5-4-8a21 21 0 0 1 12-38z" fill="#fff6d2" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="m48 26 3.600 8 8.700.9-6.600 5.800 2 8.600L48 44.800l-7.700 4.500 2-8.600-6.600-5.800 8.700-.9z" fill="${GOLD}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M40 67h16M41 73h14" stroke="${INK}" stroke-width="4.200" stroke-linecap="round"/><path d="M44 79h8" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`),
  // Five of them
  stars: round('#1a2647', `<path d="M24 58 38 32l20 9 15-15M58 41l7 27" fill="none" stroke="#8fa3c9" stroke-width="2.400"/>${[[24, 58, 1], [38, 32, 1.2], [58, 41, 0.9], [73, 26, 1], [65, 68, 1.25]].map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="m0-9 2.300 6.700L9 0 2.300 2.300 0 9-2.300 2.300-9 0l6.700-2.300z" fill="${GOLD}" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"/>`).join('')}<g fill="${CREAM}"><circle cx="50" cy="20" r="1.300"/><circle cx="28" cy="44" r="1.200"/><circle cx="45" cy="72" r="1.400"/><circle cx="77" cy="50" r="1.200"/></g>`),
  // In other people's towns: a guest at the town limit
  guest: round('#a9cbd3', `<path d="M0 70q24-12 48-6t48-2v40H0z" fill="#87a566"/><path d="M34 46v32M62 46v32" stroke="${INK}" stroke-width="4"/><rect x="21" y="26" width="54" height="25" rx="3" fill="${CREAM}" stroke="${INK}" stroke-width="3"/><path d="M28 44v-8h6v-4h7v12M44 44V34l5-4 5 4v10M58 44v-7h9v7" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${car(48, 76, 0, .8)}`),
  // Town planner
  maker: round('#2c5a70', `<g stroke="#5d8a9f" stroke-width="1.6"><path d="M0 24h96M0 36h96M0 48h96M0 60h96M0 72h96M24 0v96M36 0v96M48 0v96M60 0v96M72 0v96"/></g><path d="M20 66h17V42h24V28h20" fill="none" stroke="${CREAM}" stroke-width="5" stroke-linejoin="round"/><circle cx="37" cy="66" r="4" fill="${ORANGE}"/><circle cx="61" cy="42" r="4" fill="${ORANGE}"/><g transform="translate(62 64) rotate(40)"><path d="M-4-24h8v34l-4 9-4-9z" fill="${GOLD}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-4 10h8l-4 9z" fill="${CREAM}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M-4-18h8" stroke="${INK}" stroke-width="2.4"/></g>`),
  // Every lamp
  all: round('#1d3a2e', `<g stroke="#39e288" stroke-width="2.6" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => `<path d="M48 17v${i % 2 ? 5 : 9}" transform="rotate(${i * 22.5} 48 48)"/>`).join('')}</g>${lamp(48, 37, 8.5, '#39e288')}${lamp(37, 56, 8.5, '#39e288')}${lamp(59, 56, 8.5, '#39e288')}<g fill="#d6ffe7"><circle cx="45" cy="34" r="2.2"/><circle cx="34" cy="53" r="2.2"/><circle cx="56" cy="53" r="2.2"/></g>`),
};

export const hasBadge = (id: string) => Object.hasOwn(ART, id);

/** A picture of its own file, so the page keeps its strict rules. The name stands beside it. */
export const badge = (id: string, size = 96) =>
  h('img', { class: 'badge', alt: '', width: size, height: size, src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${ART[id]}</svg>`)}` });
