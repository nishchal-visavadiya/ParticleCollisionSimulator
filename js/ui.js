// DOM controls, transport and text panels. Renders only what the timeline says.
import { PARTICLES, CATEGORY_COLORS, CATEGORY_LABELS } from './catalog.js';
import { REACTIONS } from './reactions.js';
import { stateAt } from './timeline.js';

const KIND_TITLE = {
  approach: 'The approach', collision: 'Collision!', miss: 'A miss', scatter: 'Scattering',
  decay: 'Decay', escape: 'Escape', rest: 'Coming to rest', end: 'The end', form: 'New particles',
};

const WHY = {
  'e-': T('Electrons never fall apart. It slows down and stays.', 'Stable: the lightest charged particle, so charge conservation forbids any decay.'),
  'e+': T('Stable on its own, but it will soon meet an electron and both will flash into light.', 'Stable in isolation; annihilates with any electron: e⁺ + e⁻ → γγ.'),
  p: T('Protons are extremely long-lasting. Nothing lighter can carry their "heaviness".', 'Stable: lightest baryon, so baryon-number conservation forbids decay (τ > 10³⁴ yr experimentally).'),
  p_bar: T('Stable alone, but it vanishes when it meets a proton.', 'Stable in isolation; annihilates with any proton.'),
  d: T('Heavy hydrogen. It stays, ready for the next step toward helium.', 'Stable nucleus (binding energy 2.2 MeV); the next step in the pp chain is d + p → ³He + γ.'),
  alpha: T('A helium core: very tightly bound, it stays.', 'Stable ⁴He nucleus (binding energy 28.3 MeV).'),
  Au197: T('Gold is a stable atom core.', 'The only stable isotope of gold.'),
  gamma: T('Light never falls apart. It just keeps flying until something catches it.', 'Massless and stable; travels until absorbed.'),
  nu_e: T('Ghost particle: passes through almost everything.', 'Stable; weak interaction only, so it escapes undetected.'),
  nu_e_bar: T('Ghost particle: passes through almost everything.', 'Stable; weak interaction only, so it escapes undetected.'),
  nu_mu: T('Ghost particle: passes through almost everything.', 'Stable; weak interaction only, so it escapes undetected.'),
  nu_mu_bar: T('Ghost particle: passes through almost everything.', 'Stable; weak interaction only, so it escapes undetected.'),
};
function T(explorer, physicist) { return { explorer, physicist }; }

const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function countTypes(types) {
  const m = new Map();
  types.forEach(t => m.set(t, (m.get(t) ?? 0) + 1));
  return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export function createUI(root, handlers) {
  const $ = sel => root.querySelector(sel);
  const ctl = $('#controls'), transport = $('#transport');
  let tl = null, mode = null, lastKey = {}, markersFor = null;

  ctl.innerHTML = `
    <div class="ctl"><label for="pair">Particles</label><select id="pair"></select></div>
    <fieldset class="ctl"><legend>Energy</legend><div class="energy-opts">
      <label><input type="radio" name="energy" value="low"><span id="energy-low"></span></label>
      <label><input type="radio" name="energy" value="high"><span id="energy-high"></span></label>
    </div></fieldset>
    <div class="ctl"><label for="offset">Impact offset</label>
      <div class="slider"><span>Head-on</span><input type="range" id="offset" min="0" max="1" step="0.01" value="0"><span>Glancing</span><output id="offset-out" for="offset">0.00</output></div>
    </div>
    <div id="mode-toggle" role="group" aria-label="Explanation level">
      <button type="button" data-mode="explorer" aria-pressed="true">Explorer</button>
      <button type="button" data-mode="physicist" aria-pressed="false">Physicist</button>
    </div>`;
  transport.innerHTML = `
    <div class="transport-row">
      <button type="button" id="btn-start" aria-label="Jump to start" title="Jump to start (Home)">⏮</button>
      <button type="button" id="btn-prev" aria-label="Previous event" title="Previous event (←)">◀ Step</button>
      <button type="button" id="btn-play" aria-label="Play" title="Play / pause (Space)">▶</button>
      <button type="button" id="btn-next" aria-label="Next event" title="Next event (→)">Step ▶</button>
      <button type="button" id="btn-end" aria-label="Jump to end" title="Jump to end (End)">⏭</button>
      <span class="spacer"></span>
      <span class="time" id="time">0.0 / 0.0 s</span>
      <label for="speed">Speed</label>
      <select id="speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
    </div>
    <div id="scrubber"><div id="markers"></div><input type="range" id="scrub" min="0" max="1" step="0.01" value="0" aria-label="Timeline"></div>`;

  const pair = $('#pair'), offset = $('#offset'), offsetOut = $('#offset-out'), scrub = $('#scrub');
  const radios = [...root.querySelectorAll('input[name="energy"]')];

  REACTIONS.forEach(r => pair.append(new Option('', r.id)));

  pair.addEventListener('change', () => handlers.onConfig({ reactionId: pair.value }));
  radios.forEach(r => r.addEventListener('change', () => r.checked && handlers.onConfig({ energy: r.value })));
  offset.addEventListener('input', () => handlers.onConfig({ offset: Number(offset.value) }));
  $('#mode-toggle').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]');
    if (b) handlers.onMode(b.dataset.mode);
  });
  scrub.addEventListener('input', () => handlers.onSeek(Number(scrub.value)));
  $('#btn-start').addEventListener('click', () => handlers.onJump('start'));
  $('#btn-prev').addEventListener('click', () => handlers.onStep(-1));
  $('#btn-play').addEventListener('click', () => handlers.onPlayToggle());
  $('#btn-next').addEventListener('click', () => handlers.onStep(1));
  $('#btn-end').addEventListener('click', () => handlers.onJump('end'));
  $('#speed').addEventListener('change', e => handlers.onSpeed(Number(e.target.value)));

  document.addEventListener('keydown', e => {
    const tag = e.target.tagName;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (e.key === ' ') { if (tag === 'BUTTON') return; e.preventDefault(); handlers.onPlayToggle(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); handlers.onStep(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); handlers.onStep(-1); }
    else if (e.key === 'Home') { e.preventDefault(); handlers.onJump('start'); }
    else if (e.key === 'End') { e.preventDefault(); handlers.onJump('end'); }
  });

  // Only write to the DOM when the value changed.
  const setHTML = (el, html, key) => { if (lastKey[key] !== html) { lastKey[key] = html; el.innerHTML = html; } };
  const setText = (el, text, key) => { if (lastKey[key] !== text) { lastKey[key] = text; el.textContent = text; } };

  function buildMarkers() {
    const box = $('#markers');
    box.innerHTML = '';
    const seen = new Set();
    for (const e of tl.events) {
      if (e.kind === 'approach') continue;
      const key = e.t.toFixed(3);
      if (seen.has(key)) continue;
      seen.add(key);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'marker';
      b.dataset.t = e.t;
      b.title = `${KIND_TITLE[e.kind] ?? e.kind} (${e.t.toFixed(1)} s)`;
      b.setAttribute('aria-label', b.title);
      b.style.left = `calc(8px + (100% - 16px) * ${e.t / tl.duration})`;
      b.addEventListener('click', () => handlers.onSeek(e.t));
      box.append(b);
    }
  }

  function setTimeline(newTl) {
    tl = newTl;
    lastKey = {};
    scrub.max = tl.duration;
    buildMarkers();
    const cfg = tl.config;
    pair.value = cfg.reactionId;
    radios.forEach(r => { r.checked = r.value === cfg.energy; });
    offset.value = cfg.offset;
    offsetOut.textContent = cfg.offset.toFixed(2);
    const r = REACTIONS.find(x => x.id === cfg.reactionId);
    $('#energy-low').textContent = r.branches.low.label;
    $('#energy-high').textContent = r.branches.high.label;
  }

  const nameOf = (type) => PARTICLES[type][mode === 'explorer' ? 'name' : 'symbol'];

  function listItem(type, n, why) {
    return `<li><b>${n > 1 ? n + ' × ' : ''}${esc(nameOf(type))}</b> <span>— ${esc(why)}</span></li>`;
  }
  const whyStill = type => {
    const p = PARTICLES[type];
    if (p.stability === 'longLived') return `radioactive, will decay later (real ${p.realLifetime})`;
    return WHY[type]?.[mode] ?? 'stable';
  };
  const whyEscaped = type => {
    const p = PARTICLES[type];
    if (p.stability === 'unstable') return mode === 'explorer'
      ? `flew out of view; it would fall apart later (real lifetime ${p.realLifetime})`
      : `leaves the detector before decaying (real lifetime ${p.realLifetime})`;
    if (p.category === 'photon' || p.category === 'neutrino') return WHY[type]?.[mode] ?? 'flew out of view';
    return mode === 'explorer' ? `it doesn't fall apart; it just zoomed away out of view` : `stable; left the field of view`;
  };

  function finalHTML() {
    const rests = [], escaped = [], decayed = [];
    for (const tr of tl.tracks) {
      if (tr.fate === 'rests') rests.push(tr.type);
      else if (tr.fate === 'escapes') escaped.push(tr.type);
      else if (tr.fate === 'decays') decayed.push(tr);
    }
    let html = `<h3>${mode === 'explorer' ? 'What is left?' : 'Final state'}</h3>`;
    if (tl.outcome !== 'react') {
      const word = tl.outcome === 'miss' ? 'missed each other' : 'bounced off each other';
      html += `<p>${mode === 'explorer' ? `The two particles ${word}. Nothing new was made.` : `No reaction (${tl.outcome}); the final state equals the initial state with changed momenta.`}</p>`;
      if (rests.length) html += `<div class="group"><h4>Still here</h4><ul>${countTypes(rests).map(([t, n]) => listItem(t, n, whyStill(t))).join('')}</ul></div>`;
      if (escaped.length) html += `<div class="group"><h4>Flew away</h4><ul>${countTypes(escaped).map(([t, n]) => listItem(t, n, whyEscaped(t))).join('')}</ul></div>`;
      return html;
    }
    if (rests.length) html += `<div class="group"><h4>Still here</h4><ul>${countTypes(rests).map(([t, n]) => listItem(t, n, whyStill(t))).join('')}</ul></div>`;
    if (escaped.length) html += `<div class="group"><h4>Escaped</h4><ul>${countTypes(escaped).map(([t, n]) => listItem(t, n, whyEscaped(t))).join('')}</ul></div>`;
    if (decayed.length) {
      const seen = new Map();
      for (const tr of decayed) {
        const kids = tl.tracks.filter(k => k.parentId === tr.id).map(k => k.type).sort();
        const key = tr.type + '>' + kids.join(',');
        const e = seen.get(key) ?? { type: tr.type, kids, n: 0 };
        e.n++; seen.set(key, e);
      }
      html += `<div class="group"><h4>Turned into something else</h4><ul>${[...seen.values()].map(e =>
        `<li><b>${e.n > 1 ? e.n + ' × ' : ''}${esc(nameOf(e.type))}</b> <span>→ ${esc(e.kids.map(nameOf).join(', '))} (real lifetime ${esc(PARTICLES[e.type].realLifetime)})</span></li>`).join('')}</ul></div>`;
    }
    return html;
  }

  function nowHTML(t) {
    let latest = tl.events[0].t;
    for (const e of tl.events) if (e.t <= t + 1e-6) latest = e.t;
    const evs = tl.events.filter(e => e.t === latest);
    const texts = [...new Set(evs.map(e => e.text[mode]))];
    return `<h3>Now · <span class="ev">${esc(KIND_TITLE[evs[0].kind] ?? evs[0].kind)}</span> · ${latest.toFixed(1)} s</h3>${texts.map(x => `<p>${esc(x)}</p>`).join('')}`;
  }

  function conservationHTML(t) {
    const now = stateAt(tl, t).totals, s = tl.initial;
    const fmt = v => (v > 0 ? '+' + v : String(v));
    if (mode === 'explorer') {
      const ok = now.Q === s.Q && now.B === s.B && now.Le === s.Le && now.Lmu === s.Lmu;
      return `<h3>Balance check</h3>
        <div class="cons-row"><span>Electric charge</span><span class="ok">balanced ${now.Q === s.Q ? '✓' : '✗'}</span></div>
        <div class="cons-row"><span>Everything else</span><span class="ok">balances too ${ok ? '✓' : '✗'}</span></div>`;
    }
    const rows = [['Charge Q', 'Q'], ['Baryon number B', 'B'], ['Electron-lepton number Lₑ', 'Le'], ['Muon-lepton number Lμ', 'Lmu']];
    return `<h3>Conservation (start → now)</h3>${rows.map(([name, k]) =>
      `<div class="cons-row"><span>${name}</span><span>${fmt(s[k])} → ${fmt(now[k])} <span class="ok">${s[k] === now[k] ? '✓' : '✗'}</span></span></div>`).join('')}`;
  }

  function legendHTML() {
    return `<h3>Legend</h3><ul>${Object.keys(CATEGORY_COLORS).map(c =>
      `<li><span class="swatch" style="color:#${CATEGORY_COLORS[c].toString(16).padStart(6, '0')}"></span>${esc(CATEGORY_LABELS[c][mode])}</li>`).join('')}</ul>
      <p class="hint">${mode === 'explorer' ? 'Point at a particle (or tap it) to see its name.' : 'Hover or tap a particle to show its label.'}</p>`;
  }

  function update(newTl, t, playing, newMode) {
    if (newTl !== tl) setTimeline(newTl);
    if (newMode !== mode) {
      mode = newMode;
      lastKey = {};
      root.querySelectorAll('#mode-toggle button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      REACTIONS.forEach((r, i) => { pair.options[i].textContent = r.label[mode]; });
    }
    const dur = tl.duration;
    if (document.activeElement !== scrub) scrub.value = t;
    setText($('#time'), `${t.toFixed(1)} / ${dur.toFixed(1)} s`, 'time');
    const play = $('#btn-play');
    setText(play, playing ? '⏸' : '▶', 'play');
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    offsetOut.textContent = tl.config.offset.toFixed(2);
    setHTML($('#panel-now'), nowHTML(t), 'now');
    setHTML($('#panel-conservation'), conservationHTML(t), 'cons');
    setHTML($('#legend'), legendHTML(), 'legend');
    const fin = $('#panel-final'), atEnd = t >= dur - 1e-9;
    fin.hidden = !atEnd;
    if (atEnd) setHTML(fin, finalHTML(), 'final');
  }

  return { setTimeline, update };
}
