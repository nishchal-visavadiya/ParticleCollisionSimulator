// Three.js rendering of stateAt() snapshots. Owns all meshes/labels; holds no simulation state.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { PARTICLES, CATEGORY_COLORS } from './catalog.js';
import { stateAt, ESCAPE_RADIUS } from './timeline.js';

const TRAIL_POINTS = 44;
const TRAIL_DT = 0.07;

export function createScene(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.up.set(0, 0, 1);
  camera.position.set(0, -15, 12);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'css2d';
  container.appendChild(labelRenderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 0, 0);
  controls.maxDistance = 60;
  controls.minDistance = 4;
  controls.zoomSpeed = 3;

  // Labels appear only for the particle under the pointer (or last tap on touch screens).
  const HOVER_PX = 22;
  const canvas = renderer.domElement;
  const pointer = { x: 0, y: 0, inside: false };
  const setPointer = e => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.inside = true;
  };
  canvas.addEventListener('pointermove', setPointer);
  canvas.addEventListener('pointerdown', setPointer);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pointer.inside = false; });
  const projected = new THREE.Vector3();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.6, 0.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Static detector furniture.
  const furniture = new THREE.Group();
  const grid = new THREE.GridHelper(48, 24, 0x1a2745, 0x0f182c);
  grid.rotation.x = Math.PI / 2;
  grid.position.z = -1.5;
  furniture.add(grid);
  for (const r of [6, 12, 18]) {
    const pts = [];
    for (let i = 0; i <= 96; i++) pts.push(new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * r, Math.sin((i / 96) * Math.PI * 2) * r, 0));
    furniture.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x1d2b4d, transparent: true, opacity: 0.7 })));
  }
  furniture.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-ESCAPE_RADIUS, 0, 0), new THREE.Vector3(ESCAPE_RADIUS, 0, 0)]),
    new THREE.LineBasicMaterial({ color: 0x2a3a66, transparent: true, opacity: 0.6 })));
  scene.add(furniture);

  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const flash = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({
    color: 0xfff3d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  flash.visible = false;
  scene.add(flash);
  const baseChildren = scene.children.length;

  const objects = new Map(); // track id -> { mesh, label, trail, type }
  let currentTl = null;

  function makeObject(id, type) {
    const p = PARTICLES[type];
    const color = new THREE.Color(CATEGORY_COLORS[p.category]);
    const neutrino = p.category === 'neutrino';
    const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({
      color, transparent: neutrino || p.category === 'boson', opacity: neutrino ? 0.4 : p.category === 'boson' ? 0.8 : 1,
    }));
    mesh.scale.setScalar(p.size);
    scene.add(mesh);

    const div = document.createElement('div');
    div.className = 'plabel';
    div.style.color = '#' + color.getHexString();
    const label = new CSS2DObject(div);
    label.position.set(0, 0, p.size);
    label.visible = false;
    mesh.add(label);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    geo.setDrawRange(0, 0);
    const mat = neutrino
      ? new THREE.LineDashedMaterial({ vertexColors: true, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
      : new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const trail = new THREE.Line(geo, mat);
    trail.frustumCulled = false;
    scene.add(trail);

    const obj = { id, type, mesh, label, div, trail, color, neutrino };
    objects.set(id, obj);
    return obj;
  }

  function disposeAll() {
    for (const o of objects.values()) {
      scene.remove(o.trail);
      o.mesh.remove(o.label);
      scene.remove(o.mesh);
      o.mesh.material.dispose();
      o.trail.geometry.dispose();
      o.trail.material.dispose();
      o.div.remove();
    }
    objects.clear();
    flash.visible = false;
  }

  function setTimeline(tl) {
    disposeAll();
    currentTl = tl;
  }

  function render(tl, t, mode) {
    if (tl !== currentTl) setTimeline(tl);
    const state = stateAt(tl, t);
    const present = new Set();

    // Trail samples, newest first.
    const history = [];
    for (let k = 0; k < TRAIL_POINTS; k++) {
      const ts = state.t - k * TRAIL_DT;
      if (ts < 0) break;
      history.push(k === 0 ? state : stateAt(tl, ts));
    }

    for (const p of state.particles) {
      present.add(p.id);
      const info = PARTICLES[p.type];
      const obj = objects.get(p.id) ?? makeObject(p.id, p.type);
      const r = Math.hypot(p.pos[0], p.pos[1], p.pos[2]);
      const inView = r < ESCAPE_RADIUS + 1;
      obj.mesh.visible = inView;
      obj.trail.visible = inView;
      obj.mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      const text = mode === 'explorer' ? info.name : info.symbol;
      if (obj.div.textContent !== text) obj.div.textContent = text;
      const pulse = info.category === 'boson' ? 1 + 0.15 * Math.sin(state.t * 9) : 1;
      obj.mesh.scale.setScalar(info.size * pulse);

      const pos = obj.trail.geometry.attributes.position, col = obj.trail.geometry.attributes.color;
      let n = 0;
      for (let k = 0; k < history.length; k++) {
        const q = history[k].particles.find(x => x.id === p.id);
        if (!q) break;
        pos.setXYZ(n, q.pos[0], q.pos[1], q.pos[2]);
        const f = (1 - k / TRAIL_POINTS) * (obj.neutrino ? 0.55 : 0.9);
        col.setXYZ(n, obj.color.r * f, obj.color.g * f, obj.color.b * f);
        n++;
      }
      pos.needsUpdate = true; col.needsUpdate = true;
      obj.trail.geometry.setDrawRange(0, n);
      if (obj.neutrino) obj.trail.computeLineDistances();
    }
    for (const o of objects.values()) {
      const vis = present.has(o.id);
      if (!vis) { o.mesh.visible = false; o.trail.visible = false; }
    }

    // Collision flash.
    const u = (state.t - tl.tCollision) / 0.8;
    if (u >= 0 && u <= 1) {
      flash.visible = true;
      const strong = tl.outcome === 'react';
      flash.scale.setScalar(0.3 + u * (strong ? 3.2 : 1.2));
      flash.material.opacity = (1 - u) * (strong ? 0.9 : 0.25);
      flash.position.set(0, 0, 0);
    } else flash.visible = false;

    controls.update();
    composer.render();
    updateHover();
    labelRenderer.render(scene, camera);
  }

  function updateHover() {
    let hoveredId = null;
    if (pointer.inside) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      let best = HOVER_PX;
      for (const o of objects.values()) {
        if (!o.mesh.visible) continue;
        projected.copy(o.mesh.position).project(camera);
        if (projected.z < -1 || projected.z > 1) continue;
        const d = Math.hypot((projected.x + 1) / 2 * w - pointer.x, (1 - projected.y) / 2 * h - pointer.y);
        if (d < best) { best = d; hoveredId = o.id; }
      }
    }
    for (const o of objects.values()) o.label.visible = o.mesh.visible && o.id === hoveredId;
    canvas.style.cursor = hoveredId ? 'pointer' : '';
  }

  function resize() {
    const w = Math.max(container.clientWidth, 1), h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    labelRenderer.setSize(w, h);
  }

  function objectCount() {
    return scene.children.length - baseChildren + labelRenderer.domElement.childElementCount;
  }

  resize();
  return { setTimeline, render, resize, objectCount };
}
