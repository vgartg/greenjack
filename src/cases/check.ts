import type { Text } from '../ui/i18n';

/** Nobody does the same thing every night, so each case has somebody else who tries the patch. */
export type CheckKind = 'back' | 'drill' | 'copy' | 'bench' | 'bounty';

export interface Check {
  kind: CheckKind;
  /** Who it is and why, in the words of this case. */
  text: Text;
}

interface Words {
  name: Text;
  /** On the key that starts it. */
  go: Text;
  /** Below the map while the car is on its way. */
  way: Text;
  tried: Text;
  /** Above the verdict: got through with the car, got through without it, shut out the own people too, held. */
  through: Text;
  hole: Text;
  shutOut: Text;
  held: Text;
  /** The car on the map. Only the one of that night is orange. */
  paint?: string;
}

export const CHECKS: Record<CheckKind, Words> = {
  back: {
    name: { en: 'He comes back', ru: 'Он вернётся сам' },
    go: { en: 'Wait for the night', ru: 'Дождаться ночи' },
    way: { en: 'He is on the way, next is {id}', ru: 'Он едет, впереди {id}' },
    tried: { en: 'What he tried', ru: 'Что он пробовал' },
    through: { en: 'He got through again', ru: 'Он снова проехал' },
    hole: { en: 'The car is stuck, but the hole is open', ru: 'Машина застряла, но дыра открыта' },
    shutOut: { en: 'He is out, and so are your own people', ru: 'Он не прошёл, но и свои тоже' },
    held: { en: 'A quiet night', ru: 'Тихая ночь' },
  },
  drill: {
    name: { en: 'A drill', ru: 'Учения' },
    go: { en: 'Start the drill', ru: 'Начать учения' },
    way: { en: 'The tester is on the way, next is {id}', ru: 'Проверяющая машина едет, впереди {id}' },
    tried: { en: 'What the testers tried', ru: 'Что пробовали проверяющие' },
    through: { en: 'The testers got through', ru: 'Проверяющие проехали' },
    hole: { en: 'The car is stuck, but the testers found a way in', ru: 'Машина застряла, но проверяющие нашли лазейку' },
    shutOut: { en: 'The testers are out, and so are your own people', ru: 'Проверяющие не прошли, но и свои тоже' },
    held: { en: 'The drill is passed', ru: 'Учения пройдены' },
    paint: '#eef1ee',
  },
  copy: {
    name: { en: 'A copycat', ru: 'Подражатель' },
    go: { en: 'Wait for the copycat', ru: 'Дождаться подражателя' },
    way: { en: 'The copycat is on the way, next is {id}', ru: 'Подражатель едет, впереди {id}' },
    tried: { en: 'What the copycat tried', ru: 'Что пробовал подражатель' },
    through: { en: 'The copycat got through', ru: 'Подражатель проехал' },
    hole: { en: 'The copycat is stuck, but the hole is open', ru: 'Подражатель застрял, но дыра открыта' },
    shutOut: { en: 'The copycat is out, and so are your own people', ru: 'Подражатель не прошёл, но и свои тоже' },
    held: { en: 'The copycat went home with nothing', ru: 'Подражатель уехал ни с чем' },
    paint: '#4f9fe0',
  },
  bench: {
    name: { en: 'The test bench', ru: 'Стенд' },
    go: { en: 'Run it on the bench', ru: 'Прогнать на стенде' },
    way: { en: 'On the bench the car is on its way, next is {id}', ru: 'На стенде машина едет, впереди {id}' },
    tried: { en: 'What was run on the bench', ru: 'Что прогнали на стенде' },
    through: { en: 'On the bench the car got through', ru: 'На стенде машина проехала' },
    hole: { en: 'On the bench the car is stuck, but the hole is open', ru: 'На стенде машина застряла, но дыра открыта' },
    shutOut: { en: 'The attack is stopped, and so are your own people', ru: 'Атака не прошла, но и свои тоже' },
    held: { en: 'The bench is clean', ru: 'На стенде чисто' },
    paint: '#aeb9bf',
  },
  bounty: {
    name: { en: 'A reward', ru: 'Награда за взлом' },
    go: { en: 'Announce the reward', ru: 'Объявить награду' },
    way: { en: 'A bounty hunter is on the way, next is {id}', ru: 'Охотник за наградой едет, впереди {id}' },
    tried: { en: 'What the hunters tried', ru: 'Что пробовали охотники' },
    through: { en: 'The reward has been claimed', ru: 'Награду забрали' },
    hole: { en: 'The car is stuck, but a hunter found a way in', ru: 'Машина застряла, но охотник нашёл лазейку' },
    shutOut: { en: 'The hunters are out, and so are your own people', ru: 'Охотники не прошли, но и свои тоже' },
    held: { en: 'Nobody has claimed the reward', ru: 'Награду никто не забрал' },
    paint: '#f0cf5a',
  },
};
