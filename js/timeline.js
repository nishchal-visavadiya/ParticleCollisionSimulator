// Timeline compiler and pure stateAt(). No DOM, no Three.js, no Math.random, no Date.
import { PARTICLES, quantumNumbers } from './catalog.js';
import { getReaction, expandNode } from './reactions.js';

export const ESCAPE_RADIUS = 25;
const T_COLLISION = 3;
const BEAM_SPEED = 4;
const MAX_DURATION = 20;
const EPS = 1e-6;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- motion ----------
// motion = { o:[x,y,z], v:[vx,vy,vz], omega, tau0 }. Path parameter s = tau, or eased s = tau0(1-e^(-tau/tau0)).
// In the xy-plane the velocity rotates at rate omega per unit s (constant magnetic field); z is straight.
function pathParam(m, tau) {
  const t = Math.max(0, tau);
  return m.tau0 ? m.tau0 * (1 - Math.exp(-t / m.tau0)) : t;
}

function pathPos(m, tau) {
  const s = pathParam(m, tau), w = m.omega, [vx, vy, vz] = m.v;
  let dx, dy;
  if (Math.abs(w) < 1e-9) { dx = vx * s; dy = vy * s; }
  else {
    const sn = Math.sin(w * s) / w, cs = (1 - Math.cos(w * s)) / w;
    dx = sn * vx - cs * vy; dy = cs * vx + sn * vy;
  }
  return [m.o[0] + dx, m.o[1] + dy, m.o[2] + vz * s];
}

function pathVel(m, tau) {
  const s = pathParam(m, tau), a = m.omega * s, c = Math.cos(a), sn = Math.sin(a);
  const f = m.tau0 ? Math.exp(-Math.max(0, tau) / m.tau0) : 1;
  return [(c * m.v[0] - sn * m.v[1]) * f, (sn * m.v[0] + c * m.v[1]) * f, m.v[2] * f];
}

const norm = v => Math.hypot(v[0], v[1], v[2]);
const r3 = x => Math.round(x * 1000) / 1000 + 0;

function escapeTau(m) {
  const rad = tau => { const p = pathPos(m, tau); return Math.hypot(p[0], p[1], p[2]); };
  if (rad(0) >= ESCAPE_RADIUS) return 0;
  let lo = 0, hi = 200;
  if (rad(hi) < ESCAPE_RADIUS) return hi;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (rad(mid) >= ESCAPE_RADIUS) hi = mid; else lo = mid; }
  return hi;
}

// ---------- helpers ----------
const MASSLESS = new Set(['photon', 'neutrino']);
const SPEEDS = {
  gamma: 7, nu_e: 6, nu_e_bar: 6, nu_mu: 6, nu_mu_bar: 6,
  'e-': 3.2, 'e+': 3.2, 'mu-': 3, 'mu+': 3,
  'pi+': 2.6, 'pi-': 2.6, pi0: 2.4, p: 2.2, p_bar: 2.2, n: 2.8,
  d: 1.6, Ba141: 1.5, Kr92: 1.8, alpha: 1.5,
};
const speedOf = type => SPEEDS[type] ?? 1.2;
const omegaBase = type => 0.5 / (1 + 4 * PARTICLES[type].size);

function unit(angle, z) {
  const v = [Math.cos(angle), Math.sin(angle), z];
  const n = norm(v);
  return [v[0] / n, v[1] / n, v[2] / n];
}

function balancedDirs(n, rng) {
  if (n === 2) {
    const d = unit(rng() * 2 * Math.PI, (rng() - 0.5) * 0.4);
    return [d, [-d[0], -d[1], -d[2]]];
  }
  const raw = Array.from({ length: n }, () => unit(rng() * 2 * Math.PI, (rng() - 0.5) * 0.6));
  const mean = [0, 1, 2].map(k => raw.reduce((s, d) => s + d[k], 0) / n);
  return raw.map(d => {
    const v = [d[0] - mean[0], d[1] - mean[1], d[2] - mean[2]];
    const m = norm(v);
    if (m < 0.2) return d;
    return [v[0] / m, v[1] / m, v[2] / m];
  });
}

function rotateZ(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}

// ---------- compile ----------
export function compile(config) {
  const { reactionId, energy, offset } = config;
  const reaction = getReaction(reactionId);
  const branch = reaction.branches[energy];
  const rng = mulberry32(hashString(`${reactionId}|${energy}|${offset}`));
  const initial = quantumNumbers([reaction.a, reaction.b]);

  const reacts = branch.kind === 'react' && offset <= branch.missCutoff;
  const outcome = reacts ? 'react' : branch.kind === 'react' ? 'miss' : 'scatter';

  let collisionIds;
  const tracks = [];
  const decayEvents = [];
  const sep = offset * 2.4;
  const tc = T_COLLISION;

  // Incoming beams along +-x.
  const incoming = [
    { id: 'in-a', type: reaction.a, sign: 1, y: sep / 2 },
    { id: 'in-b', type: reaction.b, sign: -1, y: -sep / 2 },
  ];
  const inMotions = incoming.map(inc => {
    const start = [-inc.sign * BEAM_SPEED * tc, inc.y, 0];
    const v = reacts
      ? [(0 - start[0]) / tc, (0 - start[1]) / tc, 0]
      : [inc.sign * BEAM_SPEED, 0, 0];
    return { o: start, v, omega: 0, tau0: null };
  });
  incoming.forEach((inc, i) => tracks.push({
    id: inc.id, type: inc.type, parentId: null, tStart: 0, tEnd: tc, fate: 'collides',
    escapes: false, motion: inMotions[i],
  }));

  function addNode(node, parentId, id, tStart, origin, vel) {
    const p = PARTICLES[node.type];
    const massless = MASSLESS.has(p.category);
    const q = Math.sign(p.charge);
    const track = { id, type: node.type, parentId, tStart, tEnd: null, fate: null, escapes: node.escapes, motion: null };
    tracks.push(track);

    if (node.decay.length) {
      const life = p.displayLifetime * (0.85 + 0.3 * rng());
      const tDecay = tStart + life;
      const omega = q * omegaBase(node.type) * (norm(vel) > 0 ? 1 : 0);
      track.motion = { o: origin, v: vel, omega, tau0: null };
      track.tEnd = tDecay;
      track.fate = 'decays';
      const pos = pathPos(track.motion, life);
      const pv = pathVel(track.motion, life);
      const dirs = balancedDirs(node.decay.length, rng);
      const childIds = [];
      node.decay.forEach((child, i) => {
        const cp = PARTICLES[child.type];
        const sp = speedOf(child.type);
        const base = MASSLESS.has(cp.category) ? [0, 0, 0] : pv.map(x => x * 0.6);
        const cv = [0, 1, 2].map(k => base[k] + dirs[i][k] * sp);
        const cid = `${id}.${i + 1}`;
        childIds.push(cid);
        addNode(child, id, cid, tDecay, pos, cv);
      });
      decayEvents.push({ t: tDecay, kind: 'decay', particleIds: [id, ...childIds], text: node.text });
      return;
    }

    if (massless || node.escapes) {
      const speed = norm(vel);
      const w0 = Math.min(omegaBase(node.type), speed / 40);
      track.motion = { o: origin, v: vel, omega: massless ? 0 : q * w0, tau0: null };
      track.fate = 'escapes';
      track.tEscape = tStart + escapeTau(track.motion);
    } else {
      const tau0 = 1.1;
      track.motion = { o: origin, v: vel, omega: q * omegaBase(node.type), tau0 };
      track.fate = 'rests';
      track.tRest = tStart + 3.5 * tau0;
    }
  }

  if (reacts) {
    const tilt = offset * 0.9;
    const nodes = branch.products.map(expandNode);
    const ungrouped = nodes.filter(n => !n.group);
    const hasGroups = nodes.some(n => n.group);
    const origin = [0, 0, 0];
    const vels = new Map();
    if (ungrouped.length === 1) vels.set(ungrouped[0], [0, 0, 0]);
    else if (ungrouped.length === 2) {
      const ang = tilt + (hasGroups ? 1.2 : 0) + (rng() - 0.5) * 0.3 + (rng() < 0.5 ? 0 : Math.PI);
      const d = unit(ang, (rng() - 0.5) * 0.2);
      vels.set(ungrouped[0], d.map(x => x * speedOf(ungrouped[0].type)));
      vels.set(ungrouped[1], d.map(x => -x * speedOf(ungrouped[1].type)));
    } else if (ungrouped.length > 2) {
      const dirs = balancedDirs(ungrouped.length, rng);
      ungrouped.forEach((n, i) => vels.set(n, dirs[i].map(x => x * speedOf(n.type))));
    }
    nodes.forEach(n => {
      if (!n.group) return;
      const axis = (n.group === 'jet2' ? Math.PI : 0) + tilt;
      const d = unit(axis + (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.3);
      const sp = n.escapes ? 4.5 : 2.4;
      vels.set(n, d.map(x => x * sp));
    });
    const rootIds = [];
    nodes.forEach((n, i) => { const id = `p${i + 1}`; rootIds.push(id); addNode(n, null, id, tc, origin, vels.get(n)); });
    collisionIds = rootIds;
  } else {
    // Elastic-like scattering seen in the centre-of-mass frame: both velocities rotate by the same angle.
    const [ta, tb] = [PARTICLES[reaction.a], PARTICLES[reaction.b]];
    let theta = 0;
    const charged = ta.charge !== 0 && tb.charge !== 0;
    if (reactionId === 'nU' && energy === 'high') theta = 2.4 - 0.6 * offset;
    else if (charged) {
      const k = branch.k ?? (reactionId === 'alphaAu' ? (energy === 'low' ? 0.3 : 0.1) : (energy === 'low' ? 0.2 : 0.08));
      const dir = Math.sign(ta.charge) === Math.sign(tb.charge) ? 1 : -1;
      theta = dir * 2 * Math.atan(k / Math.max(offset, 1e-3));
    }
    const ids = ['out-a', 'out-b'];
    incoming.forEach((inc, i) => {
      const p0 = pathPos(inMotions[i], tc);
      const v = rotateZ([inc.sign * BEAM_SPEED, 0, 0], theta);
      const heavyTarget = PARTICLES[inc.type].category === 'nucleus' && PARTICLES[inc.type].baryon >= 100;
      const track = heavyTarget
        ? { id: ids[i], type: inc.type, parentId: inc.id, tStart: tc, tEnd: null, fate: 'rests',
            escapes: false, motion: { o: p0, v: v.map(x => x * 0.1), omega: 0, tau0: 1.1 }, tRest: tc + 3.5 * 1.1 }
        : { id: ids[i], type: inc.type, parentId: inc.id, tStart: tc, tEnd: null, fate: 'escapes',
            escapes: true, motion: { o: p0, v, omega: 0, tau0: null } };
      if (!heavyTarget) track.tEscape = tc + escapeTau(track.motion);
      tracks.push(track);
    });
    collisionIds = [incoming[0].id, incoming[1].id];
  }

  // ---------- duration ----------
  let last = tc;
  tracks.forEach(t => { last = Math.max(last, t.tRest ?? 0, t.tEscape ?? 0, t.fate === 'decays' ? t.tEnd : 0); });
  const duration = Math.min(MAX_DURATION, Math.round((last + 1.2) * 100) / 100);
  tracks.forEach(t => { if (t.fate === 'rests' || t.fate === 'escapes') t.tEnd = duration; });

  // ---------- events ----------
  const events = [];
  const push = (t, kind, particleIds, text) => events.push({ t: Math.round(Math.min(t, duration) * 1000) / 1000, kind, particleIds, text });
  push(0, 'approach', incoming.map(i => i.id), reaction.intro);
  if (outcome === 'react') push(tc, 'collision', collisionIds, branch.collisionText);
  else if (outcome === 'miss') push(tc, 'miss', collisionIds, branch.missText);
  else push(tc, 'scatter', collisionIds, branch.scatterText);
  decayEvents.forEach(e => push(e.t, 'decay', e.particleIds, e.text));

  const cluster = (items, kind, timeKey, textFn) => {
    const sorted = items.filter(t => t[timeKey] !== undefined).sort((x, y) => x[timeKey] - y[timeKey] || (x.id < y.id ? -1 : 1));
    let group = [];
    const flush = () => { if (group.length) push(group[0][timeKey], kind, group.map(g => g.id), textFn(group)); group = []; };
    sorted.forEach(t => { if (group.length && t[timeKey] - group[group.length - 1][timeKey] > 0.6) flush(); group.push(t); });
    flush();
  };
  cluster(tracks, 'escape', 'tEscape', g => escapeText(g, outcome));
  cluster(tracks, 'rest', 'tRest', g => restText(g));
  push(duration, 'end', [], T(
    'That is the end of the show. Slide the bar back to watch any moment again, or change the particles and try something new!',
    'End of timeline. The totals of Q, B, Lₑ and Lμ are the same as at the start: nothing was created or lost, only rearranged.'
  ));
  events.sort((x, y) => x.t - y.t); // stable sort keeps insertion order for ties; 'end' last as inserted last

  const clean = tracks.map(t => ({
    id: t.id, type: t.type, parentId: t.parentId, tStart: t.tStart, tEnd: t.tEnd, fate: t.fate,
    escapes: !!t.escapes, motion: t.motion,
  }));

  return { config: { reactionId, energy, offset }, outcome, duration, tCollision: tc, initial, tracks: clean, events };
}

// ---------- text builders ----------
function T(explorer, physicist) { return { explorer, physicist }; }

function countList(types, key) {
  const counts = new Map();
  types.forEach(t => counts.set(t, (counts.get(t) ?? 0) + 1));
  return [...counts].map(([t, c]) => (c > 1 ? `${c} × ` : '') + PARTICLES[t][key]).join(', ');
}

function escapeText(group, outcome) {
  const types = group.map(g => g.type);
  if (outcome !== 'react') {
    return T(
      'The two particles fly away in their new directions and leave the picture. They are still the same two particles that came in.',
      `Outgoing ${countList(types, 'symbol')} leave the interaction region. The final state has the same particles as the initial state; only the directions of motion changed.`
    );
  }
  const hasNu = types.some(t => PARTICLES[t].category === 'neutrino');
  const hasPion = group.some(g => g.type.startsWith('pi') && g.escapes);
  let explorer = `${countList(types, 'name')} zoom out of view.`;
  let physicist = `${countList(types, 'symbol')} leave the detector volume.`;
  if (hasNu) {
    explorer += ' Neutrinos are ghost particles: they pass through almost everything, even the whole Earth, without being noticed.';
    physicist += ' Neutrinos interact only weakly, so they escape undetected and show up as missing energy.';
  }
  if (hasPion) {
    explorer += ' These pions would break apart later, far from here.';
    physicist += ' The charged pions exit before decaying (cτ ≈ 7.8 m for π±).';
  }
  return T(explorer, physicist);
}

function restText(group) {
  const types = group.map(g => g.type);
  const longLived = [...new Set(types.filter(t => PARTICLES[t].stability === 'longLived'))];
  let explorer = `${countList(types, 'name')} slow down and stop near the middle.`;
  let physicist = `${countList(types, 'symbol')} lose their kinetic energy (in a real detector by ionisation) and come to rest.`;
  if (longLived.length) {
    explorer += ' Some of these are radioactive: they are not stable, and will fall apart much later.';
    physicist += ' Long-lived but not stable: ' + longLived.map(t => `${PARTICLES[t].symbol} (${PARTICLES[t].realLifetime})`).join('; ') + '.';
  }
  if (types.includes('e+')) {
    explorer += ' The positron will meet an electron one day and both will vanish in a flash.';
    physicist += ' The e⁺ will later annihilate with an electron in matter: e⁺ + e⁻ → γγ.';
  }
  return T(explorer, physicist);
}

// ---------- stateAt ----------
function isAlive(tr, t, duration) {
  if (t < tr.tStart) return false;
  if (t < tr.tEnd) return true;
  return t === duration && tr.tEnd === duration && (tr.fate === 'rests' || tr.fate === 'escapes');
}

export function stateAt(tl, tRaw) {
  const t = Math.min(Math.max(tRaw, 0), tl.duration);
  const particles = [];
  const totals = { Q: 0, B: 0, Le: 0, Lmu: 0 };
  for (const tr of tl.tracks) {
    if (!isAlive(tr, t, tl.duration)) continue;
    const p = PARTICLES[tr.type];
    totals.Q += p.charge; totals.B += p.baryon; totals.Le += p.leptonE; totals.Lmu += p.leptonMu;
    particles.push({ id: tr.id, type: tr.type, pos: pathPos(tr.motion, t - tr.tStart).map(r3) });
  }
  particles.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { t, particles, totals };
}

export function finalState(tl) {
  const stillHere = [], escaped = [];
  for (const tr of tl.tracks) {
    if (tr.fate === 'rests') stillHere.push(tr.type);
    else if (tr.fate === 'escapes') escaped.push(tr.type);
  }
  return { stillHere: stillHere.sort(), escaped: escaped.sort() };
}

export function nextEventTime(tl, t) {
  for (const e of tl.events) if (e.t > t + EPS) return e.t;
  return tl.duration;
}

export function prevEventTime(tl, t) {
  let best = 0;
  for (const e of tl.events) if (e.t < t - EPS) best = e.t;
  return best;
}
