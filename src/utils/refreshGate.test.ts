import test from 'node:test';
import assert from 'node:assert/strict';
import { createRefreshGate } from './refreshGate';

test('automatic refreshes are visible, throttled and never overlap; manual refresh remains available', () => {
  const gate = createRefreshGate(120, 900);
  gate.noteLoaded(1000);
  assert.equal(gate.start(false, true, 1100), false);
  assert.equal(gate.start(false, false, 1200), false);
  assert.equal(gate.start(false, true, 1200), true);
  assert.equal(gate.start(true, true, 1201), false);
  gate.finish(true, 1210);
  assert.equal(gate.start(false, true, 2000), false);
  assert.equal(gate.start(true, true, 2000), true);
  gate.finish(false, 2001);
  assert.equal(gate.start(false, true, 2120), true);
});
