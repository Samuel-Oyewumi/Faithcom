import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from './queue';

test('never more than the limit at once, in turn, and a failure frees its place', async () => {
  const queue = createQueue(2);
  let now = 0;
  let most = 0;
  const order: number[] = [];
  const job = (n: number) => queue(async () => {
    most = Math.max(most, ++now);
    order.push(n);
    await new Promise((r) => setTimeout(r, 5));
    now--;
    if (n === 1) throw new Error('failed');
    return n;
  });
  const results = await Promise.allSettled([0, 1, 2, 3, 4, 5].map(job));
  assert.equal(most, 2);
  assert.deepEqual(order, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(results.map((r) => r.status === 'fulfilled'), [true, false, true, true, true, true]);
  assert.equal(await job(9), 9);
});
