import { compile, stateAt, finalState, nextEventTime, prevEventTime } from './timeline.js';
import { createScene } from './scene.js';
import { createUI } from './ui.js';

const state = {
  config: { reactionId: 'ee', energy: 'high', offset: 0 },
  tl: null, t: 0, playing: false, speed: 1, mode: 'explorer',
};

const view = document.getElementById('view');
const scene = createScene(view);
const clamp = (t) => Math.min(Math.max(t, 0), state.tl.duration);

function refresh() {
  scene.render(state.tl, state.t, state.mode);
  ui.update(state.tl, state.t, state.playing, state.mode);
}

function setConfig(cfg) {
  state.config = { ...state.config, ...cfg };
  state.tl = compile(state.config);
  state.t = 0;
  state.playing = false;
  scene.setTimeline(state.tl);
  ui.setTimeline(state.tl);
  refresh();
}

function seek(t) {
  state.t = clamp(t);
  refresh();
}

function play() {
  if (state.t >= state.tl.duration) state.t = 0;
  state.playing = true;
}
function pause() { state.playing = false; }

const handlers = {
  onConfig: cfg => setConfig(cfg),
  onSeek: t => { state.playing = false; seek(t); },
  onPlayToggle: () => { state.playing ? pause() : play(); refresh(); },
  onStep: dir => {
    state.playing = false;
    seek(dir > 0 ? nextEventTime(state.tl, state.t) : prevEventTime(state.tl, state.t));
  },
  onJump: where => { state.playing = false; seek(where === 'start' ? 0 : state.tl.duration); },
  onSpeed: x => { state.speed = x; },
  onMode: m => { state.mode = m; refresh(); },
};

const ui = createUI(document.getElementById('app'), handlers);
setConfig(state.config);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.playing) {
    state.t += dt * state.speed;
    if (state.t >= state.tl.duration) { state.t = state.tl.duration; state.playing = false; }
  }
  refresh();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => scene.resize());
new ResizeObserver(() => scene.resize()).observe(view);

window.__sim = {
  get config() { return state.config; },
  setConfig,
  get timeline() { return state.tl; },
  stateAt: t => stateAt(state.tl, t),
  seek,
  play: () => { play(); refresh(); },
  pause: () => { pause(); refresh(); },
  get t() { return state.t; },
  get playing() { return state.playing; },
  get mode() { return state.mode; },
  setMode: m => handlers.onMode(m),
  finalState: () => finalState(state.tl),
  get events() { return state.tl.events; },
  objectCount: () => scene.objectCount(),
};
