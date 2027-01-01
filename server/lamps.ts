import { missions } from '../src/cities';
import { lamps, type Mark } from '../src/marks';

/** What counts in the rating: lamps of the missions. Shifts of the day have a table of their own. */
export const countLamps = (marks: Record<string, Mark>) => missions.reduce((n, m) => n + (Object.hasOwn(marks, m.id) ? lamps(marks[m.id], !!(m.fix || m.case)).filter(Boolean).length : 0), 0);
