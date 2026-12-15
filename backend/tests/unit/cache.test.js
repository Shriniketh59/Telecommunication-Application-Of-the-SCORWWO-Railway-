const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cached, invalidate } = require('../../src/utils/cache');

test('simultaneous and repeated reads run one load', async () => {
  let loads = 0;
  const load = async () => ++loads;
  assert.deepEqual(await Promise.all([cached('a', 60, load), cached('a', 60, load)]), [1, 1]);
  assert.equal(await cached('a', 60, load), 1);
  invalidate('a');
  assert.equal(await cached('a', 60, load), 2);
});

test('expired entries reload', async () => {
  let loads = 0;
  await cached('b', 0, async () => ++loads);
  await cached('b', 0, async () => ++loads);
  assert.equal(loads, 2);
});

test('failed loads are not cached', async () => {
  await assert.rejects(cached('c', 60, async () => { throw new Error('down'); }));
  assert.equal(await cached('c', 60, async () => 'ok'), 'ok');
});
