import type { Text } from '../ui/i18n';
import type { Level } from './types';

/** What every level of a case is called, and what the game keeps to itself there. */
export const LEVELS: Record<Level, { name: Text; how: Text }> = {
  1: {
    name: { en: 'Easy', ru: 'Лёгкий' },
    how: { en: 'One hole. The game says which log to read and explains every patch that fails.', ru: 'Одна дыра. Игра подсказывает, в каком журнале искать, и объясняет каждую неудачную заплатку.' },
  },
  2: {
    name: { en: 'Medium', ru: 'Средний' },
    how: { en: 'Which log to read is up to you. Sometimes two places in the code have to be changed.', ru: 'В каком журнале искать, решаешь ты. Иногда править надо в двух местах.' },
  },
  3: {
    name: { en: 'Hard', ru: 'Сложный' },
    how: { en: 'Four questions and several places in the code. Hints give no ready filters, and why a patch has failed is for you to find out.', ru: 'Четыре вопроса и несколько мест в коде. В подсказках нет готовых фильтров, а почему заплатка не выдержала, разбираешься без объяснений.' },
  },
  4: {
    name: { en: 'With a star', ru: 'Со звёздочкой' },
    how: { en: 'As in the hard ones, and the report only counts the attacks that got through, without naming them.', ru: 'Всё как в сложных, а в отчёте о проверке только число прошедших атак, без названий.' },
  },
};
