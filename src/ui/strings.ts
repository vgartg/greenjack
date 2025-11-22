import type { Text } from './i18n';

const s = <T extends Record<string, Text>>(x: T) => x;

export const S = s({
  title: { en: 'Green Wave', ru: 'Зелёная волна' },
  subtitle: { en: 'Veresk traffic control, training board', ru: 'Дорожный центр города Вереск, учебный щит' },
  launch: { en: 'Send the car', ru: 'Пустить машину' },
  countdown: { en: 'The car leaves in {n}', ru: 'Машина выезжает через {n}' },
  driving: { en: 'On the way, next is {id}', ru: 'В пути, впереди {id}' },
  board: {
    en: 'Map of the city with traffic lights. The same commands work in the console.',
    ru: 'Карта города со светофорами. Те же команды работают в консоли.',
  },
});

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
