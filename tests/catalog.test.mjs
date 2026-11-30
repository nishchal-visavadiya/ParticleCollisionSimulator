import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTICLES, quantumNumbers, CATEGORY_COLORS } from '../js/catalog.js';

test('every unstable particle has displayLifetime>0 and realLifetime', () => {
  for (const [id, p] of Object.entries(PARTICLES)) {
    if (p.stability === 'unstable') {
      assert.ok(p.displayLifetime > 0, id);
      assert.ok(p.realLifetime, id);
      if (id !== 'Z0' && id !== 'H') assert.ok(p.defaultDecay?.length, id);
    }
  }
});

test('every defaultDecay conserves Q,B,Le,Lmu', () => {
  for (const [id, p] of Object.entries(PARTICLES)) {
    if (p.defaultDecay) assert.deepEqual(quantumNumbers([id]), quantumNumbers(p.defaultDecay), id);
  }
});

test('quantumNumbers examples', () => {
  assert.deepEqual(quantumNumbers(['e-', 'e+']), { Q: 0, B: 0, Le: 0, Lmu: 0 });
  assert.deepEqual(quantumNumbers(['n', 'U235']), { Q: 92, B: 236, Le: 0, Lmu: 0 });
});

test('no longLived particle is stable', () => {
  for (const id of ['n', 'Ba141', 'Kr92', 'U235']) assert.equal(PARTICLES[id].stability, 'longLived');
});

test('catalog is complete and typed', () => {
  const ids = 'e- e+ mu- mu+ nu_e nu_e_bar nu_mu nu_mu_bar gamma p p_bar n pi+ pi- pi0 Z0 H d alpha Au197 U235 U236* Ba141 Kr92'.split(' ');
  for (const id of ids) {
    const p = PARTICLES[id];
    assert.ok(p, id);
    assert.ok(p.symbol && p.name && p.size > 0, id);
    assert.ok(CATEGORY_COLORS[p.category] !== undefined, id);
  }
});
