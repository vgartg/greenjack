import { parentPort } from 'node:worker_threads';
import { judge, type Case } from './referee';

// Nobody may leave anything behind for the next one.
for (const o of [Object, Array, String, Number, Function, RegExp, Map, Set, Date]) Object.freeze(o.prototype);

parentPort!.on('message', (job: Case) => {
  let finding = null;
  try {
    finding = judge(job);
  } catch {
    /* not something the game could have sent */
  }
  parentPort!.postMessage(finding);
});
