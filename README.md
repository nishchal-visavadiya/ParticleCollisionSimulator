# Particle Collision Simulator

**[Try it live](https://nishchal-visavadiya.github.io/ParticleCollisionSimulator/)** · **[Watch the 45-second demo](https://nishchal-visavadiya.github.io/ParticleCollisionSimulator/demo/particle-collision-demo.mp4)**

[![Demo: an LHC proton collision makes a Higgs boson, shown in Physicist mode](demo/poster.jpg)](https://nishchal-visavadiya.github.io/ParticleCollisionSimulator/demo/particle-collision-demo.mp4)

*Click the picture to play the demo video.*

<a href="https://nishchal-visavadiya.github.io/ParticleCollisionSimulator/"><img src="demo/qr-live-site.png" width="180" alt="QR code that opens the live simulator"></a>

*Scan to open the simulator on a phone or tablet.*

An interactive 3D page for learning particle physics. Pick a pair of particles, an energy and an impact offset (head-on to glancing), then play, step or scrub through the collision, the decay chain and the final state. A switch toggles between **Explorer** (plain language for kids) and **Physicist** (equations, conservation laws, real lifetimes). A live panel checks that charge, baryon number and lepton numbers stay balanced at every moment.

It is a static site: plain HTML, CSS and JS modules, with Three.js 0.160.0 loaded from a CDN. No npm, no build.

## Run locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` directly will not work because browsers block ES modules on `file://`.)

## Deploy to GitHub Pages

The live site is https://nishchal-visavadiya.github.io/ParticleCollisionSimulator/, served from the root of `main`. Every push to `main` redeploys it within about a minute.

To host your own copy:

1. Push this folder to a GitHub repository.
2. In the repository: Settings, Pages, deploy from branch, root folder.
3. Open the URL GitHub gives you. All paths are relative, so sub-path hosting works.

## Tests

```
node --test
```

(Equivalent: `node --test tests/*.test.mjs`. Plain `node --test tests/` fails on Node 22 because it treats the directory as a module path.) The tests check conservation laws at every vertex and every moment, final states, determinism, clamped seeking and the miss/scatter rules. The page also exposes `window.__sim` for quick inspection from the browser console.

## Layout

- `js/catalog.js` particles, `js/reactions.js` reaction data, `js/timeline.js` pure `compile()` and `stateAt()`.
- `js/scene.js` Three.js view, `js/ui.js` controls and panels, `js/main.js` wiring.
