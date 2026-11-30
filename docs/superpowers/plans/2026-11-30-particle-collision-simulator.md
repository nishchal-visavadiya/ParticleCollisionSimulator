# Particle Collision Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static 3D web page where learners pick a particle pair, energy and impact offset, then step/scrub through collision → decays → final state, with Explorer/Physicist explanations.

**Architecture:** Pure data (`catalog.js`, `reactions.js`) is compiled by a pure, DOM-free `timeline.js` into tracks + events; `stateAt(tl, t)` is a pure function of time, so rewind/step/scrub are exact. `scene.js` (Three.js) and `ui.js` (DOM) only render what `stateAt` returns. `main.js` wires them and exposes `window.__sim` for cheap verification.

**Tech Stack:** HTML, CSS, JS ES modules, no build. Three.js 0.160.0 via import map from jsDelivr (OrbitControls, CSS2DRenderer, EffectComposer, RenderPass, UnrealBloomPass). Tests: Node built-in `node:test` + `node:assert/strict`, no npm.

**Spec:** `docs/superpowers/specs/2026-11-30-particle-collision-simulator-design.md` — read it first; §5.4 (reactions), §5.5 (offset), §5.7 (UI) are referenced below.

## Global Constraints

- No npm, no bundler, no `package.json`. Tests run with `node --test tests/`.
- Import map URLs exactly: `three` → `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js`, `three/addons/` → `https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/`.
- All asset paths relative (GitHub Pages sub-path safe).
- `catalog.js`, `reactions.js`, `timeline.js` import nothing browser-specific (no DOM, no Three.js).
- Local serve: `python3 -m http.server 8000` from project root.
- Physics claims must be correct; nothing `longLived` is ever labelled "stable".
- Determinism: no `Math.random`, no `Date.now` in compile/stateAt; use seeded `mulberry32`.
- Token economy: verify in the browser with `javascript_tool` against `window.__sim` and DOM text; at most 3 screenshots in the whole build.
- Do not run `git init` or commit; the user decides on version control.

## Review Focus

1. Changing pair/energy/offset rapidly (incl. while playing) → resets to t=0 paused, no leaked meshes/labels (Task 4 test).
2. Seeking outside `[0, duration]` or exactly onto an event time → clamped, no flicker/missing particles (Task 3 test).
3. Offset exactly equal to `missCutoff` → reacts (`≤`); offset 0 and 1 give finite positions, no NaN (Task 3 test).
4. Switching Explorer/Physicist mid-timeline → text and labels change, `t` and playing state unchanged (Task 5 test).
5. 1280×720 laptop and 768×1024 tablet → panels readable, no overlap, 3D view not collapsed (Task 6 check).

---

### Task 1: Particle catalog + quantum-number helper

**Files:**
- Create: `js/catalog.js`
- Test: `tests/catalog.test.mjs`

**Interfaces:**
- Produces:
  - `export const PARTICLES: Record<string, Particle>` where `Particle = { symbol, name, category: 'lepton'|'neutrino'|'photon'|'hadron'|'boson'|'nucleus', charge, baryon, leptonE, leptonMu, stability: 'stable'|'longLived'|'unstable', size, displayLifetime?: number /*s*/, realLifetime?: string, defaultDecay?: string[], decayText?: {explorer, physicist} }`
  - `export function quantumNumbers(types: string[]): {Q, B, Le, Lmu}`
  - `export const CATEGORY_COLORS: Record<category, number /*hex*/>` (spec §5.3 palette)

Type ids and values (Q, B, Le, Lmu; stability):

| id | Q | B | Le | Lmu | stability |
|----|---|---|----|-----|-----------|
| e- / e+ | −1 / +1 | 0 | +1 / −1 | 0 | stable |
| mu- / mu+ | −1 / +1 | 0 | 0 | +1 / −1 | unstable, 2.2 μs |
| nu_e / nu_e_bar | 0 | 0 | +1 / −1 | 0 | stable |
| nu_mu / nu_mu_bar | 0 | 0 | 0 | +1 / −1 | stable |
| gamma | 0 | 0 | 0 | 0 | stable |
| p / p_bar | +1 / −1 | +1 / −1 | 0 | 0 | stable |
| n | 0 | 1 | 0 | 0 | longLived (~15 min) |
| pi+ / pi- / pi0 | +1 / −1 / 0 | 0 | 0 | 0 | unstable (26 ns / 26 ns / 85 as) |
| Z0, H | 0 | 0 | 0 | 0 | unstable (3×10⁻²⁵ s, 1.6×10⁻²² s) |
| d | 1 | 2 | 0 | 0 | stable |
| alpha | 2 | 4 | 0 | 0 | stable |
| Au197 | 79 | 197 | 0 | 0 | stable |
| U235 | 92 | 235 | 0 | 0 | longLived (~700 million years) |
| U236* | 92 | 236 | 0 | 0 | unstable (~10⁻¹⁴ s) |
| Ba141 / Kr92 | 56 / 36 | 141 / 92 | 0 | 0 | longLived (~18 min / ~2 s, β⁻) |

`defaultDecay`: `pi0→[gamma,gamma]`, `pi+→[mu+,nu_mu]`, `pi-→[mu-,nu_mu_bar]`, `mu-→[e-,nu_e_bar,nu_mu]`, `mu+→[e+,nu_e,nu_mu_bar]`, `U236*→[Ba141,Kr92,n,n,n]`. Z0 and H have none (set per reaction).

- [x] **Step 1: Write failing tests** in `tests/catalog.test.mjs`:
  - `every unstable particle has displayLifetime>0 and realLifetime` (Z0/H may lack `defaultDecay`).
  - `every defaultDecay conserves Q,B,Le,Lmu`: `assert.deepEqual(quantumNumbers([parent]), quantumNumbers(defaultDecay))` for each.
  - `quantumNumbers(['e-','e+'])` deepEquals `{Q:0,B:0,Le:0,Lmu:0}`; `quantumNumbers(['n','U235'])` deepEquals `{Q:92,B:236,Le:0,Lmu:0}`.
  - `no longLived particle is stable`: `PARTICLES.n.stability === 'longLived'`, same for `Ba141`, `Kr92`, `U235`.
- [x] **Step 2: Run** `node --test tests/` → FAIL (module not found).
- [x] **Step 3: Implement** `js/catalog.js` with the table above. Write `decayText` (Explorer: one vivid sentence; Physicist: equation + real lifetime) for each default decay.
- [x] **Step 4: Run** `node --test tests/` → all PASS.

---

### Task 2: Reaction data + decay-tree expansion

**Files:**
- Create: `js/reactions.js`, `tests/expected.mjs` (exports `EXPECTED`, below; also used by Task 3)
- Test: `tests/reactions.test.mjs`

**Interfaces:**
- Consumes: `PARTICLES`, `quantumNumbers` (Task 1).
- Produces:
  - `export const REACTIONS: Reaction[]`, `Reaction = { id, a, b, label: {explorer, physicist}, intro: {explorer, physicist}, branches: { low: Branch, high: Branch } }`
  - `Branch = { label: string /*with real energy*/, kind: 'react'|'scatter', missCutoff?: number, products?: ProductNode[], collisionText, missText?, scatterText? }` (all `*Text` = `{explorer, physicist}`)
  - `ProductNode = { type, escapes?: boolean, group?: string /*e.g. 'jet1','jet2': members share a spray direction*/, decay?: ProductNode[] /*override*/, text?: {explorer, physicist} }`
  - `export function getReaction(id): Reaction` (throws on unknown id)
  - `export function expandNode(node): ExpandedNode` — fills `decay` from `PARTICLES[type].defaultDecay` recursively when unstable, not `escapes`, and no override. `ExpandedNode = { type, escapes, group, text, decay: ExpandedNode[] }` (`decay` empty for leaves).
  - `export function leafTypes(nodes: ProductNode[]): string[]` — sorted leaf type ids.

Reaction ids, order, `kind`, `missCutoff` and labels (spec §5.4, §5.5):

| id | a + b | low | high |
|----|-------|-----|------|
| `ee` | e- + e+ | react 0.6, products `[gamma,gamma]` | react 0.6, `[Z0 → decay [mu-, mu+]]` |
| `pp-lhc` "Proton + Proton (collider)" | p + p | react 0.5, `[p,p,pi0]` | react 0.5, `[H → [gamma,gamma]]` + `{p, pi+ escapes, pi- escapes}` with `group:'jet1'` + the same three with `group:'jet2'` |
| `ppbar` | p + p_bar | react 0.6, `[pi+,pi-,pi0]` | react 0.6, `[pi+,pi+,pi-,pi-,pi0]` |
| `nU` | n + U235 | react 0.7, `[U236*]` | scatter |
| `pp-sun` "Proton + Proton (inside the Sun)" | p + p | scatter | react 0.4, `[d, e+, nu_e]` |
| `alphaAu` | alpha + Au197 | scatter | scatter |
| `ep` | e- + p | scatter | react 0.5, `[e-, p, pi+ escapes, pi- escapes, pi0]` with the three pions `group:'jet1'` |

Energy labels: ee 1 MeV / 91 GeV; pp-lhc 3 GeV / 13 TeV; ppbar near rest / 2 GeV; nU 0.025 eV / 2 MeV; pp-sun "room temperature" / "Sun's core, 15 million °C"; alphaAu 5 MeV / 20 MeV; ep 10 MeV / "27.5 GeV e⁻ on 920 GeV p (√s ≈ 318 GeV)". Text content per spec §5.4 notes and §5.5 (miss text names the correct force).

- [x] **Step 1: Write failing tests** in `tests/reactions.test.mjs`:
  - `7 reactions with ids ee, pp-lhc, ppbar, nU, pp-sun, alphaAu, ep`.
  - `collision vertex conserves`: for every `react` branch, `quantumNumbers([a,b])` deepEquals `quantumNumbers(products.map(n=>n.type))`.
  - `every decay vertex conserves`: walk `expandNode` trees; each node with `decay.length` → parent numbers equal children numbers.
  - `leaves are stable, longLived or escapes`.
  - `react branches have 0<missCutoff<1 and products; scatter branches have neither` .
  - `final-state table`: `leafTypes(products)` deepEquals sorted `EXPECTED[id][energy]` for react branches:
    ```js
    const EXPECTED = {
      ee:{low:['gamma','gamma'], high:['e+','e-','nu_e','nu_e_bar','nu_mu','nu_mu_bar']},
      'pp-lhc':{low:['gamma','gamma','p','p'], high:['gamma','gamma','p','p','pi+','pi+','pi-','pi-']},
      ppbar:{low:['e+','e-','gamma','gamma','nu_e','nu_e_bar','nu_mu','nu_mu','nu_mu_bar','nu_mu_bar'],
             high:['e+','e+','e-','e-','gamma','gamma','nu_e','nu_e','nu_e_bar','nu_e_bar',...Array(4).fill('nu_mu'),...Array(4).fill('nu_mu_bar')]},
      nU:{low:['Ba141','Kr92','n','n','n']},
      'pp-sun':{high:['d','e+','nu_e']},
      ep:{high:['e-','gamma','gamma','p','pi+','pi-']},
    }; // compare after .sort()
    ```
  - `every branch has explorer and physicist text, non-empty` for each `*Text` present.
- [x] **Step 2: Run** `node --test tests/` → reactions tests FAIL.
- [x] **Step 3: Implement** `js/reactions.js` per table above.
- [x] **Step 4: Run** `node --test tests/` → all PASS.

---

### Task 3: Timeline compiler + pure `stateAt`

**Files:**
- Create: `js/timeline.js`
- Test: `tests/timeline.test.mjs`

**Interfaces:**
- Consumes: `getReaction`, `expandNode` (Task 2); `PARTICLES`, `quantumNumbers` (Task 1).
- Produces:
  - `export function mulberry32(seed: number): () => number`
  - `export function compile(config: {reactionId, energy: 'low'|'high', offset: number}): Timeline`
  - `Timeline = { config, outcome: 'react'|'miss'|'scatter', duration, tCollision, initial: {Q,B,Le,Lmu}, tracks: Track[], events: Event[] }`
  - `Track = { id: string, type, parentId: string|null, tStart, tEnd /*exclusive; duration if survives*/, fate: 'collides'|'decays'|'escapes'|'rests', escapes: boolean, motion: object /*opaque*/ }`
  - `Event = { t, kind: 'approach'|'collision'|'miss'|'scatter'|'form'|'decay'|'escape'|'rest'|'end', particleIds: string[], text: {explorer, physicist} }` sorted by `t`.
  - `export function stateAt(tl, t): { t, particles: {id, type, pos: [x,y,z]}[] /*visible, sorted by id, pos rounded 3 dp*/, totals: {Q,B,Le,Lmu} }` — clamps `t` to `[0, duration]`; alive = `tStart ≤ t < tEnd` (or `t === duration` and fate rests/escapes); `totals` sums alive + escaped-out-of-view leaves.
  - `export function finalState(tl): { stillHere: string[], escaped: string[] }` sorted type ids.
  - `export function nextEventTime(tl, t): number`, `export function prevEventTime(tl, t): number` (strictly after/before `t` with 1e-6 tolerance; clamp to 0/duration).

Rules (spec §5.1, §5.5, §5.6):
- Incoming: `a` from −x, `b` from +x, lateral separation ∝ `offset`, straight lines, meet at `tCollision ≈ 3 s`. Their tracks end at `tCollision` with fate `collides`.
- `react` and `offset ≤ missCutoff`: products start at `tCollision` at the vertex; emission axis tilted by angle ∝ offset; directions from `mulberry32(hash(reactionId+energy+offset))`. Unstable non-escaping products decay at `tStart + displayLifetime`; children start at the parent's position at that moment.
- `react` and `offset > missCutoff` → `outcome 'miss'`; `scatter` branch → `outcome 'scatter'`. Both: outgoing tracks of types `a`,`b` (`parentId` = incoming id) with deflection `θ = 2·atan(k / max(b, 1e-3))` for charged pairs (attract if opposite charge, repel if same); neutral neutron in a miss passes straight; neutron in `nU` high uses a fixed believable bounce angle.
- Charged products curve in a constant B field (analytic arc in the x-y plane, curvature sign = charge sign); incoming beams never curve.
- `rests`: massive non-escaping leaves ease to a stop (e.g. `pos = o + v·τ0·(1−e^(−τ/τ0))`). Photons, neutrinos and `escapes` leaves fly straight outward; fate `escapes`, with an `escape` event when they cross radius 25.
- Event text: `approach` (t=0) = reaction `intro`; `collision` = branch `collisionText`; `miss`/`scatter` = `missText`/`scatterText`; `decay` = node `text` or catalog `decayText`; `escape`/`rest`/`end` = short builder-written text in both modes.
- `duration` ≤ 20 s; final `rest` then `end` events.

- [x] **Step 1: Write failing tests** in `tests/timeline.test.mjs`. Let `CONFIGS` = every reaction × energy × offset ∈ `{0, 0.3, 0.95, 1}`, plus each `react` branch at exactly its `missCutoff`.
  - `deterministic`: `assert.deepEqual(compile(c), compile(c))` and `stateAt(tl,5)` twice equal.
  - `events sorted and end at duration ≤ 20`.
  - `conservation at every t`: for t from 0 to duration step 0.25, `stateAt(tl,t).totals` deepEquals `tl.initial`.
  - `final state`: react and offset ≤ cutoff → `stillHere ∪ escaped` (sorted) equals `EXPECTED[id][energy]` from `tests/expected.mjs`; miss or scatter → equals sorted `[a, b]`.
  - `offset exactly at missCutoff reacts`: `compile({..., offset: cutoff}).outcome === 'react'`.
  - `miss produces a miss event and no product tracks`.
  - `positions finite`: every `pos` component `Number.isFinite` for all CONFIGS at 50 sampled t.
  - `seek clamps`: `stateAt(tl, -5)` equals `stateAt(tl, 0)`; `stateAt(tl, duration+5)` equals `stateAt(tl, duration)`.
  - `forward equals backward`: build list of `stateAt` for t ascending and for t descending over the same samples; reversed lists deepEqual.
  - `step navigation`: `nextEventTime(tl, 0)` equals first event time > 0; `prevEventTime(tl, nextEventTime(tl, 0))` equals the previous event time (or 0).
  - `alphaAu head-on bounces back`: at `offset 0`, the alpha's final x-velocity sign is opposite to its incoming sign.
- [x] **Step 2: Run** `node --test tests/` → FAIL.
- [x] **Step 3: Implement** `js/timeline.js`.
- [x] **Step 4: Run** `node --test tests/` → all PASS.

---

### Task 4: Page shell, 3D scene, main loop, debug hook

**Files:**
- Create: `index.html`, `css/style.css`, `js/scene.js`, `js/main.js`, `.claude/launch.json`

**Interfaces:**
- Consumes: `compile`, `stateAt`, `finalState`, `nextEventTime`, `prevEventTime` (Task 3); `PARTICLES`, `CATEGORY_COLORS` (Task 1).
- Produces:
  - `export function createScene(container: HTMLElement): { setTimeline(tl), render(tl, t, mode: 'explorer'|'physicist'), resize(), objectCount(): number }`. It owns meshes/labels per track id, creating them lazily and disposing all on `setTimeline`. Trails come from sampling `stateAt(tl, t − k·dt)` (k = 0..N), not stored history. Flash at `tCollision`; heavy-boson pulse; neutrino translucent; labels via CSS2DRenderer (name in explorer, symbol in physicist); bloom via UnrealBloomPass.
  - `window.__sim = { get config, setConfig(cfg), get timeline, stateAt(t), seek(t), play(), pause(), get t, get playing, get mode, setMode(m), finalState(), get events, objectCount() }`
  - `main.js` state `{config, tl, t, playing, speed, mode}`; `requestAnimationFrame` loop advances `t += dt·speed` while playing and stops at `duration`; `setConfig` recompiles and sets `t=0, playing=false`.
- `index.html`: import map (Global Constraints), DOM regions with ids `#view`, `#controls`, `#transport`, `#scrubber`, `#panel-now`, `#panel-conservation`, `#panel-final`, `#legend`, `#mode-toggle`. Dark theme tokens on `:root` in CSS.
- `.claude/launch.json`: `{"version":"0.0.1","configurations":[{"name":"sim","runtimeExecutable":"python3","runtimeArgs":["-m","http.server","8000"],"port":8000}]}`

- [x] **Step 1: Implement** the files above. Default config `{reactionId:'ee', energy:'high', offset:0}`.
- [x] **Step 2: Verify load** — `preview_start` name `sim`, then `read_console_messages` with `onlyErrors: true` → none.
- [x] **Step 3: Verify via JS** (`javascript_tool`):
  ```js
  __sim.seek(__sim.timeline.duration); JSON.stringify(__sim.finalState())
  ```
  → `{"stillHere":["e+","e-"],"escaped":["nu_e","nu_e_bar","nu_mu","nu_mu_bar"]}` (order within lists sorted).
- [x] **Step 4: Review Focus 1 — no leaks**:
  ```js
  const ids=['ee','pp-lhc','ppbar','nU','pp-sun','alphaAu','ep'];
  __sim.play(); for(let i=0;i<20;i++) __sim.setConfig({reactionId:ids[i%7],energy:i%2?'high':'low',offset:0});
  __sim.setConfig({reactionId:'ee',energy:'high',offset:0}); __sim.seek(5);
  const a=__sim.objectCount(); for(let i=0;i<10;i++){__sim.setConfig({reactionId:'ee',energy:'high',offset:0}); __sim.seek(5);}
  [a===__sim.objectCount(), __sim.t, __sim.playing]
  ```
  → `[true, 5, false]`.
- [x] **Step 5: One screenshot** at `seek(4)` for `pp-lhc` high: glow, trails, labels visible.

---

### Task 5: Controls, transport, panels, mode switch

**Files:**
- Create: `js/ui.js`
- Modify: `js/main.js` (wire UI), `css/style.css`

**Interfaces:**
- Consumes: Task 3 functions, `REACTIONS` (Task 2), `quantumNumbers`/`PARTICLES` (Task 1), `__sim` state from Task 4.
- Produces: `export function createUI(root: HTMLElement, handlers: { onConfig(cfg), onSeek(t), onPlayToggle(), onStep(dir: -1|1), onJump(where: 'start'|'end'), onSpeed(x: 0.25|0.5|1|2), onMode(m) }): { setTimeline(tl), update(tl, t, playing, mode) }`

Behaviour (spec §5.7):
- Pair `<select id="pair">` (labels in current mode), energy radios `name="energy"` showing branch labels, offset `<input type="range" id="offset" min=0 max=1 step=0.01>` with "Head-on … Glancing" ends, mode toggle `#mode-toggle` with two buttons.
- Transport buttons ids `#btn-start #btn-prev #btn-play #btn-next #btn-end`, speed `<select id="speed">`. Scrubber `<input type="range" id="scrub">` plus clickable markers `.marker[data-t]` per event.
- Keyboard: Space play/pause, ←/→ step, Home/End jump (ignore when focus is in a `<select>`/text input).
- `#panel-now` shows the text of the latest event with `t_event ≤ t` in the current mode. `#panel-conservation`: Physicist → four rows Q, B, L_e, L_μ "start → now ✓"; Explorer → "Electric charge: balanced ✓" and "Everything else balances too ✓". `#panel-final` visible only when `t === duration`: groups "Still here" (longLived items say "radioactive, will decay later (real half-life …)"), "Escaped", "Turned into something else" (decayed types), one-line why each. `#legend` lists categories with colours.

- [x] **Step 1: Implement** `js/ui.js` and wire in `main.js`.
- [x] **Step 2: Verify console clean** — `read_console_messages` `onlyErrors: true` after reload → none.
- [x] **Step 3: Verify transport via JS**:
  ```js
  __sim.setConfig({reactionId:'ee',energy:'high',offset:0});
  document.querySelector('#btn-next').click(); const t1=__sim.t;
  document.querySelector('#btn-next').click(); document.querySelector('#btn-prev').click();
  [t1===__sim.events.find(e=>e.t>0).t, __sim.t===t1]
  ```
  → `[true, true]`.
- [x] **Step 4: Review Focus 4 — mode switch keeps time**:
  ```js
  __sim.seek(4); const before=document.querySelector('#panel-now').textContent;
  document.querySelector('#mode-toggle [data-mode="physicist"]').click();
  [__sim.t===4, __sim.playing===false, before!==document.querySelector('#panel-now').textContent, __sim.mode]
  ```
  → `[true, true, true, 'physicist']`.
- [x] **Step 5: Verify miss UI** — set `#offset` to 0.95 for `ee` high (dispatch `input`), `__sim.seek(__sim.timeline.duration)` → `__sim.timeline.outcome==='miss'` and `#panel-final` text contains the incoming pair names.
- [x] **Step 6: Verify all final cards** — loop all 7 reactions × 2 energies at offset 0, seek end, collect `#panel-final` text length > 0 and no "undefined"/"NaN" substrings → all true.

---

### Task 6: README, responsive check, final verification

**Files:**
- Create: `README.md` (what it is, `python3 -m http.server 8000`, GitHub Pages deploy: push repo, Settings → Pages → deploy from branch root, `node --test tests/`).
- Modify: `css/style.css` only if checks below fail.

- [x] **Step 1: Review Focus 5** — `resize_window` 1280×720, then 768×1024 (preset tablet): check via JS that `#view` `getBoundingClientRect()` width and height are > 300 and that panel rects don't intersect the transport bar; one screenshot at 768×1024. Reset with preset `desktop`.
- [x] **Step 2: Run** `node --test tests/` → all PASS (paste summary line).
- [x] **Step 3: Reload page, console errors** → none.
- [x] **Step 4: Report** to the parent: test summary, the JS check results from Tasks 4–6, screenshots taken, any spec deviation and why.
