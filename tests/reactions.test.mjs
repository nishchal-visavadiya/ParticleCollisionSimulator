import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTICLES, quantumNumbers } from '../js/catalog.js';
import { REACTIONS, getReaction, expandNode, leafTypes } from '../js/reactions.js';
import { EXPECTED } from './expected.mjs';

const branches = () => REACTIONS.flatMap(r => ['low', 'high'].map(e => [r, e, r.branches[e]]));

test('7 reactions with expected ids', () => {
  assert.deepEqual(REACTIONS.map(r => r.id), ['ee', 'pp-lhc', 'ppbar', 'nU', 'pp-sun', 'alphaAu', 'ep']);
  assert.throws(() => getReaction('nope'));
});

test('collision vertex conserves', () => {
  for (const [r, e, b] of branches()) {
    if (b.kind !== 'react') continue;
    assert.deepEqual(quantumNumbers([r.a, r.b]), quantumNumbers(b.products.map(n => n.type)), `${r.id} ${e}`);
  }
});

function walk(n, fn) { fn(n); n.decay.forEach(c => walk(c, fn)); }

test('every decay vertex conserves', () => {
  for (const [r, e, b] of branches()) {
    if (b.kind !== 'react') continue;
    for (const p of b.products) walk(expandNode(p), n => {
      if (n.decay.length) assert.deepEqual(quantumNumbers([n.type]), quantumNumbers(n.decay.map(c => c.type)), `${r.id} ${e} ${n.type}`);
    });
  }
});

test('leaves are stable, longLived or escapes', () => {
  for (const [r, e, b] of branches()) {
    if (b.kind !== 'react') continue;
    for (const p of b.products) walk(expandNode(p), n => {
      if (!n.decay.length) assert.ok(PARTICLES[n.type].stability !== 'unstable' || n.escapes, `${r.id} ${e} ${n.type}`);
    });
  }
});

test('react branches have cutoff and products; scatter have neither', () => {
  for (const [r, e, b] of branches()) {
    if (b.kind === 'react') {
      assert.ok(b.missCutoff > 0 && b.missCutoff < 1, `${r.id} ${e}`);
      assert.ok(b.products?.length > 0);
    } else {
      assert.equal(b.kind, 'scatter');
      assert.equal(b.missCutoff, undefined);
      assert.equal(b.products, undefined);
    }
  }
});

test('final-state table', () => {
  for (const [id, byEnergy] of Object.entries(EXPECTED)) {
    for (const [energy, leaves] of Object.entries(byEnergy)) {
      const b = getReaction(id).branches[energy];
      assert.equal(b.kind, 'react', `${id} ${energy}`);
      assert.deepEqual(leafTypes(b.products), [...leaves].sort(), `${id} ${energy}`);
    }
  }
});

test('texts present in both modes', () => {
  const ok = t => t && t.explorer?.length > 0 && t.physicist?.length > 0;
  const long = t => ok(t) && t.explorer.length > 30 && t.physicist.length > 30;
  for (const r of REACTIONS) {
    assert.ok(ok(r.label) && long(r.intro), r.id);
    for (const e of ['low', 'high']) {
      const b = r.branches[e];
      assert.ok(b.label, `${r.id} ${e}`);
      if (b.kind === 'react') assert.ok(long(b.collisionText) && long(b.missText), `${r.id} ${e}`);
      else assert.ok(long(b.scatterText), `${r.id} ${e}`);
      for (const k of ['collisionText', 'missText', 'scatterText']) if (b[k]) assert.ok(long(b[k]), `${r.id} ${e} ${k}`);
      for (const p of b.products ?? []) walk(expandNode(p), n => {
        if (n.decay.length) assert.ok(long(n.text ?? PARTICLES[n.type].decayText), `${r.id} ${e} decay text ${n.type}`);
      });
    }
  }
});
