import { expect, test } from 'vitest';
import { inThread, type Case } from '../server/referee';

const job = (id: string): Case => ({ id, deed: { do: 'drive', id, trace: [] } });
const thread = `import { parentPort } from 'node:worker_threads';
parentPort.on('message', ({ id }) => {
  if (id === 'hang') for (;;);
  if (id === 'throw') throw new Error('broken');
  if (id === 'leave') process.exit(1);
  parentPort.postMessage({ id });
});`;
const referee = () => inThread(new URL(`data:text/javascript,${encodeURIComponent(thread)}`), 400);

test('one thread answers job after job, in order', async () => {
  const ask = referee();
  expect(await Promise.all(['a', 'b', 'c'].map((id) => ask(job(id))))).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  expect(await ask(job('d'))).toEqual({ id: 'd' });
});

test.each(['hang', 'throw', 'leave'])('a job that makes the thread %s costs nobody else an answer', async (bad) => {
  const ask = referee();
  expect(await Promise.all([ask(job('a')), ask(job(bad)), ask(job('b'))])).toEqual([{ id: 'a' }, null, { id: 'b' }]);
});

test('the queue is not endless', async () => {
  const ask = referee();
  const all = await Promise.allSettled(Array.from({ length: 40 }, (_, i) => ask(job(String(i)))));
  expect(all.filter((r) => r.status === 'rejected')).toHaveLength(10);
});
