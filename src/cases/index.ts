import { veresk } from '../cities/veresk';
import type { City } from '../cities/types';
import { clocks } from './c4-clocks';
import { forged } from './c6-forged';
import { loud } from './c1-loud';
import { sprayed } from './c2-spray';
import { surname } from './c3-surname';
import { twins } from './c5-twins';
import { nightpass } from './c7-nightpass';
import { cellar } from './c8-cellar';
import { echo } from './c9-echo';
import { extra } from './c10-extra';
import { snapshot } from './c11-snapshot';
import { letterhead } from './c12-letterhead';
import { pinger } from './c13-pinger';
import { farewell } from './c14-farewell';
import { stamps } from './c15-stamps';
import { errand } from './c16-errand';
import { shopwindow } from './c17-shopwindow';
import { tearoom } from './c18-tearoom';
import { blotter } from './c19-blotter';
import { everybody } from './c20-everybody';
import { nightOf } from './people';

/** The other side of the board: the night after, and you work for the city. */
export const watch: City = {
  ...nightOf(veresk),
  id: 'watch',
  name: { en: 'The other side', ru: 'Обратная сторона' },
  about: {
    en: 'The city has hired you. The orange car has already got through, and all that is left is logs. Find out how it was done, close the hole, and let somebody try your patch: the thief, a hired tester, a copycat.',
    ru: 'Теперь город нанял тебя. Оранжевая машина уже проехала, остались только журналы. Выясни, как это сделали, закрой дыру и дай проверить заплатку: самому взломщику, нанятой бригаде или подражателю.',
  },
  after: 'veresk',
  // From easy to hard, four levels: see `level` in every case.
  missions: [
    ...[loud, sprayed, surname, clocks, extra, farewell, snapshot],
    ...[twins, forged, pinger, nightpass, echo, cellar, letterhead],
    ...[tearoom, shopwindow, stamps, errand],
    ...[blotter, everybody],
  ],
};
