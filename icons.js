// Cyberforge: small pictures for the menus.
// Mechs and mech parts are real 3D snapshots of the model; weapons, strikes,
// drone modules, upgrades and medals are drawn icons.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildMech } from './models.js';
import { GFX } from './gfx.js';

const SIZE = 192;
let R = null, scene = null, cam = null, tried = false;
const cache = new Map();   // key -> data URL
const jobs = new Map();    // key -> job waiting to be drawn

function renderer() {
  if (R || tried) return R;
  tried = true;
  if (window.__CF_TEST_RENDERER) return null;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1);
    R.setSize(SIZE, SIZE, false);
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.2;
    R.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdde8ff, 0x303850, 1.1));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.4); key.position.set(6, 10, 12); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fd8ff, 1.4); rim.position.set(-10, 6, -8); scene.add(rim);
    try {
      const pm = new THREE.PMREMGenerator(R);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.55;
      pm.dispose();
    } catch (e) { /* plain lights are fine */ }
    cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  } catch (e) { R = null; }
  return R;
}

// Which part of the mech to show for each kind of picture.
const VIEWS = {
  full: { lo: 0, hi: 1, turn: Math.PI + 0.5 },
  legs: { lo: 0, hi: 0.5, turn: Math.PI + 0.6 },
  arms: { lo: 0.35, hi: 0.85, turn: Math.PI + 0.35 },
  head: { lo: 0.68, hi: 1.02, turn: Math.PI + 0.35 },
  back: { lo: 0.3, hi: 1.0, turn: 0.6 },
};

function draw(job) {
  const r = renderer();
  if (!r) return null;
  const v = VIEWS[job.view] || VIEWS.full;
  const m = buildMech(job.chassis, { team: 'ally', accent: job.accent, parts: job.parts, paint: job.paint });
  if (m.ring) m.ring.visible = false;
  m.root.rotation.y = v.turn;
  scene.add(m.root);
  m.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  m.root.traverse(o => { if (o.isMesh && o.visible && !o.userData.outline && o !== m.ring) box.expandByObject(o); });
  const h = box.max.y - box.min.y;
  const lo = box.min.y + h * v.lo, hi = box.min.y + h * v.hi;
  const cy = (lo + hi) / 2, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const span = Math.max(hi - lo, (box.max.x - box.min.x) * (v.lo > 0 || v.hi < 1 ? 0.9 : 1), 1.5);
  const dist = span / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.12;
  cam.position.set(cx, cy + dist * 0.18, cz + dist);
  cam.lookAt(cx, cy, cz);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(m.root);
  m.root.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); });
  return url;
}

// A picture of a mech (or one of its parts) for a card. data is a saved mech
// or { chassis, parts, paint }. Returns HTML; the picture fills in a moment later.
export function mechPic(data, view = 'full', accent = 0xff7a1a, cls = '') {
  const key = [data.chassis, view, JSON.stringify(data.parts || {}), JSON.stringify(data.paint || {}), accent, GFX.fancy].join('|');
  const url = cache.get(key);
  if (!url) jobs.set(key, { chassis: data.chassis, parts: data.parts, paint: data.paint, accent, view });
  return `<span class="pic mechpic ${cls}">${MECH_SVG}<img alt="" data-pk="${escAttr(key)}"${url ? ` src="${url}" class="in"` : ''}></span>`;
}
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Draw waiting pictures a few at a time so the menu stays smooth.
let pumping = false;
export function fillPics(root = document) {
  if (!jobs.size || pumping) { place(root); return; }
  if (!renderer()) { jobs.clear(); return; }
  pumping = true;
  const tick = () => {
    const t0 = performance.now();
    for (const [key, job] of jobs) {
      jobs.delete(key);
      let url = null;
      try { url = draw(job); } catch (e) { url = null; }
      if (url) cache.set(key, url);
      if (performance.now() - t0 > 24) break;
    }
    place(document);
    if (jobs.size) requestAnimationFrame(tick); else pumping = false;
  };
  requestAnimationFrame(tick);
}
function place(root) {
  root.querySelectorAll?.('img[data-pk]:not(.in)').forEach(img => {
    const url = cache.get(img.dataset.pk);
    if (url) { img.src = url; img.classList.add('in'); }
  });
}

// ---------- Drawn icons ----------
const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
const svg = (body, cls = '') => `<span class="pic ${cls}"><svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg></span>`;
const MECH_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#3a4766" stroke="#5fe1ff" stroke-width="1.5" stroke-linejoin="round">
  <rect x="22" y="12" width="20" height="14" rx="3"/><rect x="18" y="26" width="28" height="14" rx="3"/>
  <rect x="10" y="27" width="7" height="14" rx="2"/><rect x="47" y="27" width="7" height="14" rx="2"/>
  <rect x="21" y="40" width="8" height="16" rx="2"/><rect x="35" y="40" width="8" height="16" rx="2"/></g>
  <rect x="26" y="17" width="12" height="3" fill="#5fe1ff"/></svg>`;

export function weaponIcon(w) {
  const c = hex(w.color ?? 0x5fe1ff);
  const metalBody = 'fill="#59667f" stroke="#0c1220" stroke-width="1.5"';
  let b = '';
  switch (w.kind) {
    case 'rocket':
      b = `<rect x="10" y="24" width="30" height="22" rx="3" ${metalBody}/>
        ${[0, 1, 2].map(i => `<g transform="translate(0 ${i * 7})"><rect x="38" y="25.5" width="14" height="5" rx="1" fill="#e8ecf2"/><path d="M52 25.5 L58 28 L52 30.5Z" fill="${c}"/></g>`).join('')}
        <path d="M12 28 h24" stroke="${c}" stroke-width="2"/>`;
      break;
    case 'flame':
      b = `<rect x="6" y="30" width="26" height="12" rx="3" ${metalBody}/><path d="M32 32 h8 v8 h-8z" fill="#2c3548"/>
        <path d="M40 36 C48 24 52 32 60 22 C58 32 62 36 58 44 C54 50 46 46 40 40Z" fill="${c}"/><path d="M41 37 C47 31 50 36 55 32 C54 38 52 42 47 42Z" fill="#fff3b0"/>
        <rect x="10" y="42" width="8" height="10" rx="2" ${metalBody}/>`;
      break;
    case 'beam':
      b = `<path d="M4 34 L30 28 L30 40Z" ${metalBody}/><rect x="28" y="31" width="20" height="6" ${metalBody}/>
        <rect x="46" y="32.5" width="16" height="3" fill="${c}"/><rect x="46" y="31" width="16" height="6" fill="${c}" opacity=".35"/>
        <circle cx="18" cy="34" r="3" fill="${c}"/>`;
      break;
    case 'lob':
      b = `<rect x="16" y="20" width="12" height="28" rx="2" transform="rotate(35 22 34)" ${metalBody}/>
        <rect x="8" y="44" width="28" height="8" rx="2" fill="#2c3548" stroke="#0c1220" stroke-width="1.5"/>
        <path d="M30 18 Q44 4 56 22" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="3 3"/><circle cx="56" cy="26" r="5" fill="${c}"/>`;
      break;
    default: // bolt guns
      b = `<rect x="8" y="28" width="32" height="12" rx="3" ${metalBody}/><rect x="38" y="31" width="10" height="6" fill="#2c3548"/>
        <rect x="14" y="38" width="8" height="12" rx="2" ${metalBody}/><path d="M14 31 h18" stroke="${c}" stroke-width="2"/>
        <circle cx="54" cy="34" r="7" fill="${c}"/><circle cx="54" cy="34" r="3" fill="#fff"/>`;
  }
  if (w.fused) b += `<path d="M10 8 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z" fill="#ffc61a"/>`;
  if (w.titan) b += `<rect x="44" y="4" width="16" height="14" rx="2" fill="#ff7a1a"/><text x="52" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#1a0d02">T</text>`;
  return svg(b, w.titan ? 'titanw' : '');
}

export function strikeIcon(k) {
  if (k === 'emp') return svg(`<circle cx="32" cy="34" r="24" fill="none" stroke="#5fe1ff" stroke-width="3" opacity=".5"/><circle cx="32" cy="34" r="14" fill="none" stroke="#5fe1ff" stroke-width="3"/>
    <path d="M34 14 L24 36 H31 L27 54 L42 30 H34 L38 14Z" fill="#fff27a" stroke="#0c1220" stroke-width="1"/>`);
  if (k === 'hammer') return svg(`<rect x="20" y="4" width="24" height="28" rx="2" fill="#8a94a8" stroke="#0c1220" stroke-width="1.5"/><path d="M24 10 h16 M24 16 h16" stroke="#c9d2e3" stroke-width="2"/>
    <path d="M26 32 L32 40 L38 32" fill="#ff7a1a"/><path d="M4 58 Q32 40 60 58Z" fill="#ffc61a"/><path d="M12 58 L20 46 M52 58 L44 46 M32 58 V46" stroke="#ff7a1a" stroke-width="3"/>`);
  if (k === 'sweep') return svg(`${[8, 20, 32, 44, 56].map((x, i) => `<rect x="${x - 2.5}" y="${4 + i * 3}" width="5" height="${50 - i * 3}" fill="#ffb020" opacity="${0.45 + i * 0.12}"/>`).join('')}
    <path d="M4 58 H60" stroke="#ff7a1a" stroke-width="4"/>`);
  if (k === 'rain') return svg(`${[[14, 6], [30, 14], [46, 4]].map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(20)"><rect x="-3" y="0" width="6" height="18" rx="2" fill="#e8ecf2"/><path d="M-3 18 L0 24 L3 18Z" fill="#ff3b30"/><path d="M-2 0 L0 -6 L2 0Z" fill="#ffc61a"/></g>`).join('')}
    <path d="M6 56 Q32 44 58 56" fill="#ff7a1a" opacity=".8"/>`);
  return svg(`<rect x="22" y="6" width="20" height="10" rx="2" fill="#59667f" stroke="#0c1220" stroke-width="1.5"/>
    <rect x="6" y="8" width="14" height="6" fill="#2f6fd6"/><rect x="44" y="8" width="14" height="6" fill="#2f6fd6"/>
    <path d="M28 16 L36 16 L44 58 L20 58Z" fill="#ff3b30" opacity=".35"/><rect x="30" y="16" width="4" height="42" fill="#ff6a5a"/>
    <ellipse cx="32" cy="58" rx="14" ry="4" fill="#ffc61a"/>`);
}

export function droneIcon(k) {
  const extra = k === 'zapper'
    ? `<path d="M36 36 L28 48 L34 48 L28 60 L42 44 L35 44 L40 36Z" fill="#5fe1ff"/>`
    : `<path d="M22 40 v10 a10 10 0 0 0 20 0 v-10 h-6 v10 a4 4 0 0 1 -8 0 v-10z" fill="#ff3b30"/><rect x="22" y="40" width="6" height="4" fill="#e8ecf2"/><rect x="36" y="40" width="6" height="4" fill="#e8ecf2"/>`;
  return svg(`<ellipse cx="14" cy="14" rx="10" ry="3" fill="#9fb0cc"/><ellipse cx="50" cy="14" rx="10" ry="3" fill="#9fb0cc"/>
    <path d="M14 16 L24 24 M50 16 L40 24" stroke="#59667f" stroke-width="3"/>
    <rect x="20" y="20" width="24" height="16" rx="6" fill="#59667f" stroke="#0c1220" stroke-width="1.5"/><circle cx="32" cy="28" r="4" fill="#5fe1ff"/>${extra}`);
}

export function upgradeIcon(k) {
  const up = `<path d="M50 30 L58 40 H53 V50 H47 V40 H42Z" fill="#3fae5a" stroke="#0c1220" stroke-width="1"/>`;
  if (k === 'power') return svg(`<path d="M30 6 L14 36 H28 L22 58 L44 24 H30 L38 6Z" fill="#ffc61a" stroke="#0c1220" stroke-width="1.5"/>` + up);
  if (k === 'speed') return svg(`<path d="M8 22 H30 M4 32 H34 M8 42 H30" stroke="#5fe1ff" stroke-width="4" stroke-linecap="round"/><path d="M34 20 L46 32 L34 44Z" fill="#5fe1ff"/>` + up);
  if (k === 'range') return svg(`<circle cx="26" cy="32" r="20" fill="none" stroke="#9b6bff" stroke-width="2" stroke-dasharray="4 3"/><circle cx="26" cy="32" r="11" fill="none" stroke="#9b6bff" stroke-width="3"/><circle cx="26" cy="32" r="3.5" fill="#fff"/>` + up);
  if (k === 'ultimate') return svg(`<path d="M8 46 L12 18 L22 30 L32 10 L42 30 L52 18 L56 46Z" fill="#f2c230" stroke="#0c1220" stroke-width="2"/><rect x="8" y="46" width="48" height="8" rx="2" fill="#c89a20" stroke="#0c1220" stroke-width="2"/><circle cx="32" cy="36" r="4" fill="#ff3b30"/>`);
  if (k === 'shield') return svg(`<path d="M8 46 A24 24 0 0 1 56 46" fill="#5fe1ff" opacity=".25" stroke="#5fe1ff" stroke-width="3"/>
    <rect x="22" y="32" width="20" height="16" rx="3" fill="#59667f"/><rect x="26" y="36" width="12" height="3" fill="#5fe1ff"/>` + up);
  if (k === 'weapon') return svg(`<circle cx="26" cy="32" r="16" fill="none" stroke="#ff7a1a" stroke-width="3"/><path d="M26 10 v12 M26 42 v12 M4 32 h12 M36 32 h12" stroke="#ff7a1a" stroke-width="3"/><circle cx="26" cy="32" r="4" fill="#ff3b30"/>` + up);
  return svg(`<path d="M24 8 L42 14 V30 C42 42 34 50 24 56 C14 50 6 42 6 30 V14Z" fill="#59667f" stroke="#c9d2e3" stroke-width="2.5"/>
    <path d="M24 16 L34 20 V30 C34 37 30 42 24 46Z" fill="#8a97b0"/>` + up);
}

export function medalIcon(got) {
  const c = got ? '#ffc61a' : '#5a6378';
  return svg(`<path d="M20 4 L32 26 L44 4 H36 L32 12 L28 4Z" fill="${got ? '#ff3b30' : '#3a4256'}"/>
    <circle cx="32" cy="40" r="18" fill="${c}" stroke="#0c1220" stroke-width="2"/>
    <path d="M32 28 l3.5 7.5 8 1 -6 5.5 1.6 8 -7.1 -4 -7.1 4 1.6 -8 -6 -5.5 8 -1z" fill="${got ? '#fff3b0' : '#7c869c'}"/>`);
}

export function salvageIcon() {
  return svg(`<circle cx="32" cy="32" r="14" fill="none" stroke="#9fb0cc" stroke-width="8" stroke-dasharray="6 5"/><circle cx="32" cy="32" r="6" fill="#59667f"/>`);
}
export const picsPending = () => jobs.size > 0 && !pumping;
