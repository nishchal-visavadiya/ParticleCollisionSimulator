# Particle Collision Simulator — Design

Date: 2026-11-30 · Status: draft for approval

## 1. Intent

An interactive 3D web page where a learner picks a pair of particles, sets how they collide, and watches three phases: **collision → decay chain → what remains at rest**. A timeline lets them step forward and backward through every event so cause and effect is clear.

Audience: school children through university students. It must *feel* like real particle physics (glow, tracks, bursts, detector look) and be **correct in what it claims** (conservation laws, real decay products), without simulating real physics numerically.

Success: a student can pick a reaction, scrub back and forth, and explain in their own words what was created, what decayed into what, and why the leftovers are what they are.

## 2. Goals / Non-goals / Anti-goals

Goals
- Curated set of reactions (7 particle pairs, each with a Low/High energy outcome).
- Configurable: pair, energy (Low/High), impact offset (head-on → glancing).
- Deterministic timeline: play, pause, step to next/previous event, scrub, speed.
- Two explanation levels via a switch: **Explorer** (kids) and **Physicist** (uni).
- Live conservation readout (charge, baryon number, lepton number) that always balances.
- Final "at rest" summary: what stayed, what escaped, why.

Non-goals (prototype)
- Arbitrary pair selection / rules engine.
- Accounts, saving, quizzes, sound, i18n.
- Detailed 3D models. Particles are glowing spheres + trails.
- Mobile-phone layout (tablet gets basic touch; desktop/laptop first).

Anti-goals (failure even if it "works")
- Physically wrong claims (e.g. a decay that breaks charge conservation).
- Rewind that doesn't reproduce exactly the same picture as forward play.
- Text so dense that a 10-year-old gives up, or so vague that a uni student learns nothing.

## 3. Constraints

- Hosted as a static site (GitHub Pages or similar). Students open a URL.
- Plain HTML/CSS/JS ES modules. **No npm, no bundler, no build step.**
- Three.js loaded via import map from CDN, pinned: `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js` and `.../three@0.160.0/examples/jsm/` for addons (OrbitControls, CSS2DRenderer, EffectComposer + UnrealBloomPass).
- All paths relative (works under a GitHub Pages sub-path).
- Local dev: `python3 -m http.server` from project root.
- Low build/verify token cost: verification via a Node test script and a JS debug hook, minimal screenshots.

## 4. Approaches considered

Outcome model
- **A. Curated reactions (chosen).** Hand-written reaction data with energy branches. Always correct, each reaction carries teaching text. Limited to listed pairs — acceptable for prototype.
- B. Rules engine from conservation laws. Any pair, but much harder to build/verify and produces odd results. Rejected for now.

Technology
- **Plain web page + Three.js from CDN, no build (chosen).** Runs on any browser incl. school Chromebooks; cheapest for an agent to build and verify.
- React + react-three-fiber + Vite: nicer structure, but npm/build overhead for no capability gain. Rejected.
- Unity/Godot: heavy, install/export, hard to verify by agent. Rejected.

Explanations: **two-level switch (chosen)** over a single middle level that fits nobody.

Geometry: **head-on and glancing both, via one continuous "impact offset" parameter handled in code (chosen)** rather than separate scripted variants.

Delivery: **hosted link (chosen)** over a single-file offline bundle.

## 5. Decided design

### 5.1 Architecture (key idea: time is a pure input)

A reaction config `{reactionId, energy: 'low'|'high', offset: 0..1}` is **compiled once** into a `Timeline`:
- `tracks[]`: each particle instance with `id, type, parentId, tStart, tEnd, origin, velocity, fate ('decays'|'escapes'|'rests'|'annihilates')`.
- `events[]`: sorted `{t, kind, particleIds, text: {explorer, physicist}}` where kind ∈ `approach | collision | form | decay | miss | escape | rest | end`.
- `duration`.

`stateAt(t)` is a **pure function** of the compiled timeline and `t`: which particles are alive and where. Trails are drawn by sampling `stateAt` over `[t − trailLength, t]`. Therefore play, rewind, step and scrub are trivially exact and identical in both directions. No physics integration loop, no accumulated state.

Randomness (spray directions, jet cones) uses a seeded PRNG seeded from the config, so the same config always looks the same.

### 5.2 File layout

```
index.html            import map, layout skeleton
css/style.css         dark "detector" theme, tokens, layout
js/catalog.js         particle definitions (no Three.js)
js/reactions.js       reaction data (no Three.js)
js/timeline.js        compile(config) → Timeline; stateAt(t) (pure, no Three.js, no DOM)
js/scene.js           Three.js rendering of a state snapshot
js/ui.js              controls, panels, text, mode switch
js/main.js            wiring + animation loop + window.__sim debug hook
tests/check-reactions.mjs   node test, no deps
README.md             how to run locally and deploy to GitHub Pages
```
`catalog.js`, `reactions.js`, `timeline.js` must import nothing browser-specific so Node can run the tests.

### 5.3 Particle catalog

Each entry: `symbol` (Physicist label, e.g. `e⁻`), `name` (Explorer label, e.g. "electron"), `category`, `charge`, `baryon`, `leptonE`, `leptonMu` (nuclei: charge = Z, baryon = A, e.g. Ba-141 → 56, 141), `stability` (`'stable' | 'longLived' | 'unstable'`), `displayLifetime` (seconds of animation before decaying, for unstable), `realLifetime` (text, e.g. "2.2 μs"), `defaultDecay` (array of product types, for unstable), `size`.

Categories and colours (with legend; labels always shown so colour is never the only cue):
- Leptons (e, μ): blue
- Neutrinos: faint, translucent, dashed trail ("ghost" particles)
- Photons: bright yellow-white, fast streak
- Hadrons/quarks (p, n, π, jets): orange
- Heavy bosons (Z, H): purple, larger pulsing blob at the vertex
- Nuclei (U, Ba, Kr, d, α, Au): red/grey, size scaled loosely by mass

Needed types: `e-, e+, mu-, mu+, nu_e, nu_e_bar, nu_mu, nu_mu_bar, gamma, p, p_bar, n, pi+, pi-, pi0, Z0, H, d, alpha, Au197, U235, U236*, Ba141, Kr92`.

Default decays: `pi0 → γγ`, `pi+ → μ⁺ ν_μ`, `pi- → μ⁻ ν̄_μ`, `mu- → e⁻ ν̄_e ν_μ`, `mu+ → e⁺ ν_e ν̄_μ`, `U236* → Ba141 Kr92 n n n`. Z and H decays are set per reaction. A product can be flagged `escapes: true` to fly out of view before decaying (note: "leaves the detector before decaying").

`longLived` = decays far beyond the animation's time scale, so it is a valid leaf but never labelled "stable": free neutron (~15 min), Ba-141 (~18 min, β⁻), Kr-92 (~2 s, β⁻), U-235 (~700 million years). The Final State card shows these as "Still here — radioactive, will decay later (real half-life …)". Truly `stable`: e±, p, d, α, Au-197, γ, all neutrinos.

### 5.4 Reactions (7 pairs × 2 energies)

Each reaction: `id, a, b, energy.low/high {label (with real value), primaryProducts, overrides, text}`, `missCutoff` (offset above which no reaction occurs), `intro text`. Decays of unstable products come from the catalog unless overridden.

| # | Pair | Low energy → | High energy → | Expected final state (leaves) |
|---|------|--------------|---------------|-------------------------------|
| 1 | e⁻ + e⁺ | (~1 MeV) annihilate → γ γ back-to-back | (91 GeV, "Z factory") → Z⁰ → μ⁻ μ⁺, muons decay | Low: γ γ · High: e⁻ e⁺ ν_e ν̄_e ν_μ ν̄_μ |
| 2 | p + p | (~3 GeV) → p p π⁰, π⁰ → γγ | (13 TeV, LHC) → H → γγ, plus two forward jets each {p, π⁺, π⁻}, pions `escapes` | Low: p p γ γ · High: γ γ p p π⁺ π⁺ π⁻ π⁻ |
| 3 | p + p̄ | (near rest) → π⁺ π⁻ π⁰, all decay via catalog | (~2 GeV) → π⁺ π⁺ π⁻ π⁻ π⁰, all decay | Low: γ γ e⁺ e⁻ ν_e ν̄_e 2ν_μ 2ν̄_μ · High: γ γ 2e⁺ 2e⁻ 2ν_e 2ν̄_e 4ν_μ 4ν̄_μ |
| 4 | n + U-235 | (thermal, 0.025 eV) → U-236* wobbles → Ba-141 Kr-92 3n | (fast, 2 MeV) → neutron scatters off; we show the common outcome, Physicist note says "fission can still happen but is far less likely; slow neutrons work better" | Low: Ba-141 Kr-92 n n n · High: n U-235 |
| 5 | p + p | ("room temperature") repel and bounce apart | ("Sun's core, 15 million °C") fuse via tunnelling → d e⁺ ν_e | Low: p p · High: d e⁺ ν_e |
| 6 | α + Au-197 | (5 MeV) Rutherford scattering | (20 MeV) scattering, smaller deflection | Both: α Au-197 |
| 7 | e⁻ + p | (10 MeV) elastic scatter | (HERA-like: 27.5 GeV e⁻ on 920 GeV p, √s ≈ 318 GeV) deep inelastic → e⁻ + p remnant + jet {π⁺, π⁻, π⁰→γγ}, π± `escapes` | Low: e⁻ p · High: e⁻ p π⁺ π⁻ γ γ |

Note: reaction 2 and 5 are both p + p; the pair menu shows them as "Proton + Proton (collider)" and "Proton + Proton (inside the Sun)".

Text notes for Physicist mode should include, where relevant: real lifetime vs. animation time, rarity ("~1 in a billion LHC collisions makes a Higgs; we're showing a lucky one"), energy released (fission ~200 MeV), and that ν escape undetected and e⁺ will later annihilate with an electron.

### 5.5 Impact offset (head-on ↔ glancing)

Slider 0 (head-on) → 1 (barely touching). Incoming particles travel along ±x with lateral separation proportional to offset.

Each energy branch is one of two kinds:
- **Reacting branch** (has `missCutoff`): 1-low, 1-high, 2-low, 2-high, 3-low, 3-high, 4-low, 5-high, 7-high.
  - `offset ≤ missCutoff`: reaction happens. Product emission axis is tilted by an angle that grows with offset; spray is less symmetric.
  - `offset > missCutoff`: **miss** event, no products. Final state = the two incoming particles. Charged pairs deflect (attract if opposite charge, repel if same; larger deflection the closer they pass). A neutral particle (neutron) passes straight through.
  - Starting cutoffs (builder may tune): 1: 0.6 · 2: 0.5 · 3: 0.6 · 4-low: 0.7 · 5-high: 0.4 · 7-high: 0.5.
- **Scattering branch** (no cutoff; outcome is always a scatter, offset only changes deflection): 4-high, 5-low, 6-low, 6-high, 7-low. Final state = the two incoming particles at every offset.
  - Deflection angle `θ = 2·atan(k / max(b, ε))`, so head-on (b = 0) gives θ = 180° (bounces straight back). `k` is smaller at higher energy. Same formula used for any charged-pair deflection; neutron in 4-high uses a believable nuclear-bounce angle instead.

Miss/scatter explanation text is **per reaction** (`missText` / scatter text), with the correct force: strong force range for 2, 3, 4, 5-high; electromagnetic "they flew past without meeting" for 1 and 7; Coulomb repulsion for 5-low and 6.

### 5.6 Timeline & motion

- Phases at 1× speed: approach ~3 s → collision flash → products and decays at catalog `displayLifetime` → settle ~2 s → end. Target total ≤ 20 s.
- Charged **products** curve gently in a constant magnetic field (detector feel; sign of curvature shows sign of charge). Analytic helix/arc so `stateAt` stays pure. Incoming beams travel straight (they're in the "beam pipe"); the field applies only after the collision vertex.
- "At rest" phase: massive survivors ease to a stop near the centre region; photons and neutrinos fly off-view and fade; `escapes` particles fly off-view.
- Collision: expanding flash sphere + brief light burst. Heavy bosons: pulsing blob at vertex until decay.

### 5.7 UI

```
┌───────────────────────────────────────────────┬──────────────┐
│ [Pair ▼]  Energy ○Low ●High  Offset ──●── [Explorer|Physicist]│
├───────────────────────────────────────────────┬──────────────┤
│                                               │ NOW: event   │
│   3D view: orbit (drag), zoom (scroll/pinch)  │ text (mode)  │
│   glowing spheres · trails · bursts · labels  │ CONSERVATION │
│                                               │ Q  B  L  ✓   │
│                                               │ FINAL STATE  │
├───────────────────────────────────────────────┤ (at the end) │
│ ⏮  ◀ step  ▶/⏸  step ▶  ⏭   speed 0.25/0.5/1/2×  │ LEGEND       │
│ ──●────|──────|────|──── scrubber with clickable event markers │
└───────────────────────────────────────────────┴──────────────┘
```
- Changing pair/energy/offset recompiles and resets to t = 0 (paused). Mode switch only swaps text and labels; does not reset.
- Step ◀/▶ jumps to previous/next event time. Markers on the scrubber are clickable.
- Keyboard: Space = play/pause, ←/→ = step, Home/End.
- Explorer mode labels use names ("electron"); Physicist uses symbols (`e⁻`).
- Conservation panel: sums over particles alive + already escaped at time t, computed from catalog values (self-checking). Physicist mode shows four rows: Charge Q, Baryon number B, Electron-lepton number L_e, Muon-lepton number L_μ, each "start → now ✓". Explorer mode shows one row "Electric charge: balanced ✓" plus "Everything else balances too ✓".
- Final State card at end: groups "Still here" / "Escaped" / "Turned into something else" with a one-line why per item in the current mode.

### 5.8 Debug hook (for cheap verification)

`window.__sim = { config, setConfig(cfg), timeline, stateAt(t), seek(t), events, finalState() }`. `stateAt` returns plain JSON (ids, types, positions rounded to 3 dp). Lets an agent verify via JS evaluation instead of screenshots.

## 6. Verification / acceptance

1. `node tests/check-reactions.mjs` passes. For every reaction × energy × offset ∈ {0, 0.3, 0.95}: Q, B, L_e, L_μ conserved at every vertex — the collision vertex (incoming pair → primary products, including jets) and every decay — and overall; every leaf is `stable`, `longLived`, or `escapes`; events sorted; final-state leaves match the expected set: §5.4 table when the branch reacts (offset ≤ cutoff), or the incoming pair for a miss or a scattering branch; `stateAt(t)` twice gives identical output (determinism).
2. Page served locally loads with zero console errors.
3. Via `__sim`: for each reaction × energy at offset 0, `finalState()` matches §5.4; `stateAt(t)` reached by seeking forward equals by seeking backward.
4. Reacting branch with offset above `missCutoff` produces a `miss` event and no products.
5. Mode toggle changes the NOW text and labels.
6. One or two screenshots to confirm the look (glow, trails, panels readable).

## 7. Left to the builder

- Exact colours, bloom strength, sizes, trail lengths, camera framing.
- Exact `displayLifetime` values and phase timings within §5.6 targets.
- Exact `missCutoff` per reaction and deflection formulas (believable, signs correct).
- Writing all Explorer/Physicist text, following §5.4 notes and §2 anti-goals (Explorer: short, vivid, no jargon; Physicist: reaction equation, energy, conservation, real lifetime).
- Internal code structure within the file layout.

## 8. Calls made by Claude (for review)

- Reaction list and energy branches in §5.4.
- Magnetic-field curved tracks.
- Pinned Three.js 0.160.0 via jsDelivr import map; bloom for glow.
- Desktop-first, basic tablet touch, no phone layout.
- Debug hook `window.__sim` shipped in the page (harmless, useful for teachers too).
- Out of scope: sound, quizzes, saving, accounts.
- Reacting vs scattering branches and starting miss cutoffs (§5.5).
- `longLived` class so Ba-141, Kr-92, free neutrons are never called "stable".
- Magnetic field acts on products only; beams straight.
- Conservation panel: Q, B, L_e, L_μ in Physicist; simplified in Explorer.
- Fast-neutron branch shows the common outcome (scatter), with a note that fission is still possible.
