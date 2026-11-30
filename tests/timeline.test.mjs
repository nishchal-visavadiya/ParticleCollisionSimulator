import test from 'node:test';
import assert from 'node:assert/strict';
import { REACTIONS } from '../js/reactions.js';
import { compile, stateAt, finalState, nextEventTime, prevEventTime } from '../js/timeline.js';
import { EXPECTED } from './expected.mjs';

const CONFIGS = [];
for (const r of REACTIONS) for (const energy of ['low', 'high']) {
  for (const offset of [0, 0.3, 0.95, 1]) CONFIGS.push({ reactionId: r.id, energy, offset });
  const b = r.branches[energy];
  if (b.kind === 'react') CONFIGS.push({ reactionId: r.id, energy, offset: b.missCutoff });
}
const reactionOf = id => REACTIONS.find(r => r.id === id);
const label = c => `${c.reactionId} ${c.energy} ${c.offset}`;
const sample = (tl, n) => Array.from({ length: n + 1 }, (_, i) => (tl.duration * i) / n);

test('deterministic', () => {
  for (const c of CONFIGS) {
    assert.deepEqual(compile(c), compile(c), label(c));
    const tl = compile(c);
    assert.deepEqual(stateAt(tl, 5), stateAt(tl, 5));
  }
});

test('events sorted and end at duration <= 20', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    assert.ok(tl.duration <= 20 && tl.duration > 0, label(c));
    for (let i = 1; i < tl.events.length; i++) assert.ok(tl.events[i].t >= tl.events[i - 1].t, label(c));
    assert.equal(tl.events.at(-1).kind, 'end');
    assert.equal(tl.events.at(-1).t, tl.duration);
    assert.equal(tl.events[0].kind, 'approach');
    assert.ok(tl.events.every(e => e.t >= 0 && e.t <= tl.duration), label(c));
  }
});

test('conservation at every t', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    for (let t = 0; t <= tl.duration + 1e-9; t += 0.25) assert.deepEqual(stateAt(tl, t).totals, tl.initial, `${label(c)} t=${t}`);
    assert.deepEqual(stateAt(tl, tl.duration).totals, tl.initial, label(c));
    assert.deepEqual(stateAt(tl, tl.tCollision).totals, tl.initial, label(c));
  }
});

test('final state', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    const r = reactionOf(c.reactionId), b = r.branches[c.energy];
    const fs = finalState(tl);
    const all = [...fs.stillHere, ...fs.escaped].sort();
    if (tl.outcome === 'react') assert.deepEqual(all, [...EXPECTED[c.reactionId][c.energy]].sort(), label(c));
    else assert.deepEqual(all, [r.a, r.b].sort(), label(c));
    assert.equal(tl.outcome, b.kind === 'react' ? (c.offset <= b.missCutoff ? 'react' : 'miss') : 'scatter', label(c));
  }
});

test('offset exactly at missCutoff reacts', () => {
  for (const r of REACTIONS) for (const e of ['low', 'high']) {
    const b = r.branches[e];
    if (b.kind === 'react') assert.equal(compile({ reactionId: r.id, energy: e, offset: b.missCutoff }).outcome, 'react');
  }
});

test('miss produces miss event and no product tracks', () => {
  for (const c of CONFIGS) {
    const r = reactionOf(c.reactionId), b = r.branches[c.energy];
    if (b.kind !== 'react' || c.offset <= b.missCutoff) continue;
    const tl = compile(c);
    assert.equal(tl.outcome, 'miss');
    assert.ok(tl.events.some(e => e.kind === 'miss'), label(c));
    assert.ok(!tl.events.some(e => e.kind === 'collision'));
    assert.ok(tl.tracks.every(t => t.type === r.a || t.type === r.b), label(c));
  }
});

test('positions finite', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    for (const t of sample(tl, 50)) for (const p of stateAt(tl, t).particles) {
      assert.ok(p.pos.length === 3 && p.pos.every(Number.isFinite), `${label(c)} t=${t}`);
    }
  }
});

test('seek clamps', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    assert.deepEqual(stateAt(tl, -5), stateAt(tl, 0));
    assert.deepEqual(stateAt(tl, tl.duration + 5), stateAt(tl, tl.duration));
  }
});

test('no particle missing or duplicated exactly on event times', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    for (const e of tl.events) {
      const ids = stateAt(tl, e.t).particles.map(p => p.id);
      assert.equal(new Set(ids).size, ids.length, label(c));
      assert.ok(ids.length > 0, `${label(c)} t=${e.t}`);
    }
  }
});

test('forward equals backward', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    const ts = sample(tl, 40);
    const fwd = ts.map(t => stateAt(tl, t));
    const bwd = [...ts].reverse().map(t => stateAt(tl, t)).reverse();
    assert.deepEqual(fwd, bwd, label(c));
  }
});

test('step navigation', () => {
  for (const c of CONFIGS) {
    const tl = compile(c);
    const n = nextEventTime(tl, 0);
    assert.equal(n, tl.events.find(e => e.t > 1e-6).t);
    const before = tl.events.filter(e => e.t < n - 1e-6).map(e => e.t);
    assert.equal(prevEventTime(tl, n), before.length ? Math.max(...before) : 0);
    assert.equal(nextEventTime(tl, tl.duration), tl.duration);
    assert.equal(prevEventTime(tl, 0), 0);
  }
});

test('alphaAu head-on bounces back', () => {
  for (const energy of ['low', 'high']) {
    const tl = compile({ reactionId: 'alphaAu', energy, offset: 0 });
    const alphaX = t => stateAt(tl, t).particles.find(p => p.type === 'alpha').pos[0];
    assert.ok(alphaX(tl.tCollision - 1) > alphaX(tl.tCollision - 2), 'incoming moves +x');
    assert.ok(alphaX(tl.duration) < alphaX(tl.duration - 1), 'outgoing moves -x');
  }
});

test('charged products curve with the sign of charge', () => {
  const tl = compile({ reactionId: 'ee', energy: 'high', offset: 0 });
  const tr = tl.tracks.filter(t => t.type === 'mu-' || t.type === 'mu+');
  assert.equal(tr.length, 2);
  const mu = tr.find(t => t.type === 'mu-'), mup = tr.find(t => t.type === 'mu+');
  assert.ok(mu.motion.omega * mup.motion.omega < 0);
});
