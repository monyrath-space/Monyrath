import assert from 'node:assert/strict';
import test from 'node:test';
import { runWithConcurrency } from './asyncPool';

test('runWithConcurrency completes every task and never exceeds its limit', async () => {
  let active = 0;
  let maxActive = 0;
  const completed: number[] = [];
  const progress: number[] = [];

  await runWithConcurrency(
    [1, 2, 3, 4, 5, 6, 7],
    3,
    async (value) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, value % 2 === 0 ? 5 : 1));
      completed.push(value);
      active -= 1;
    },
    (count) => progress.push(count)
  );

  assert.deepEqual(completed.sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(maxActive, 3);
  assert.deepEqual(progress, [1, 2, 3, 4, 5, 6, 7]);
});
