// Cometforge: the "Full" graphics look.
// Full (the default) uses brushed-metal materials with reflections, bevelled
// armour plates, thin ink outlines, real shadows, a gradient sky and glow on
// lasers, visors and explosions. "Fast" is the plain look for older iPads.
// The game turns things down by itself if a battle starts to stutter.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const GFX = { fancy: true, bloom: true, shadows: true, env: null };

export function setGfx(fancy) {
  GFX.fancy = !!fancy;
  GFX.bloom = GFX.fancy;
  GFX.shadows = GFX.fancy;
}

// Soft studio reflections for the metal. Made once per renderer.
export function makeEnv(renderer) {
  if (GFX.env || !renderer || !renderer.isWebGLRenderer) return GFX.env;
  try {
    const pm = new THREE.PMREMGenerator(renderer);
    GFX.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  } catch (e) { GFX.env = null; }
  return GFX.env;
}
export function useEnv(scene, strength = 0.55) {
  if (GFX.fancy && GFX.env) { scene.environment = GFX.env; scene.environmentIntensity = strength; }
}

// Colours get a small boost in Full mode.
export function toonColor(hex, sat = 0.12, light = 0.03) {
  const c = new THREE.Color(hex);
  if (GFX.fancy) c.offsetHSL(0, sat * 0.3, light * 0.3);
  return c;
}

// Solid (lit) material.
export function solid(hex, extra = {}) {
  if (!GFX.fancy) { const { metalness, roughness, ...rest } = extra; return new THREE.MeshLambertMaterial(Object.assign({ color: hex }, rest)); }
  return new THREE.MeshStandardMaterial(Object.assign({ color: hex, metalness: 0.15, roughness: 0.72 }, extra));
}
// Painted armour: shiny metal that picks up reflections.
export function metal(hex, extra = {}) {
  if (!GFX.fancy) return new THREE.MeshLambertMaterial({ color: hex });
  return new THREE.MeshStandardMaterial(Object.assign({ color: hex, metalness: 0.62, roughness: 0.36 }, extra));
}
// Turn on real shadows for a whole scene's solid objects.
export function castShadows(root, receive = true) {
  if (!GFX.shadows) return;
  root.traverse(o => {
    if (!o.isMesh || o.userData.outline || o.userData.noShadow) return;
    if (o.material && (o.material.isMeshBasicMaterial || o.material.transparent || o.material.isShaderMaterial)) return;
    o.castShadow = true; o.receiveShadow = receive;
  });
}

// Glowing things (visors, shots, lava, lasers). In Full mode the colour
// goes brighter than white so the glow effect makes it shine.
export function glowColor(hex, boost = 1.7) {
  const c = new THREE.Color(hex);
  if (GFX.fancy) {
    // Dark colours like red need a bigger push before they glow.
    const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    c.multiplyScalar(Math.min(7, Math.max(boost, 1.25 / Math.max(lum, 0.05))));
  }
  return c;
}
export function glow(hex, boost = 1.7, extra = {}) {
  return new THREE.MeshBasicMaterial(Object.assign({ color: glowColor(hex, boost) }, extra));
}

// Bevelled boxes in Full mode, sharp boxes in Fast mode.
const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = `${GFX.fancy ? 'r' : 'b'}${w},${h},${d}`;
  if (!geoCache.has(k)) {
    const r = Math.min(w, h, d) * 0.12;
    geoCache.set(k, GFX.fancy ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
  }
  return geoCache.get(k);
}

// Thin ink outlines: a dark copy of each part, puffed out along its normals and
// drawn inside out, so only the rim shows.
const outlineMats = new Map();
export function outlineMat(width = 0.06, instanced = false) {
  const k = width + (instanced ? 'i' : '');
  if (!outlineMats.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x05060a, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.outlineW = { value: width * 0.45 };
      sh.vertexShader = 'uniform float outlineW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * outlineW;');
    };
    m.customProgramCacheKey = () => 'outline' + k;
    outlineMats.set(k, m);
  }
  return outlineMats.get(k);
}
export function addOutlines(root, width = 0.06) {
  const outs = [];
  if (!GFX.fancy) return outs;
  const list = [];
  root.traverse(o => { if (o.isMesh && !o.userData.noOutline && o.material && !o.material.isMeshBasicMaterial) list.push(o); });
  for (const o of list) {
    const ol = new THREE.Mesh(o.geometry, outlineMat(width));
    ol.userData.noOutline = true;
    ol.userData.outline = true;
    o.add(ol);
    outs.push(ol);
  }
  return outs;
}

// Soft round shadow under a mech.
let blobTex = null;
export function blobShadow(radius) {
  if (blobTex === null) {
    blobTex = false;
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext && c.getContext('2d');
      if (g) {
        const grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
        grd.addColorStop(0, 'rgba(0,0,0,0.4)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
        blobTex = new THREE.CanvasTexture(c);
      }
    } catch (e) { blobTex = false; }
  }
  const mat = blobTex ? new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })
    : new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.05;
  m.userData.noOutline = true;
  m.renderOrder = 1;
  return m;
}

// A sky dome that fades from the sky colour overhead to the fog colour at
// the horizon, with stars on dark worlds.
export function skyDome(skyHex, fogHex, radius = 600) {
  const g = new THREE.Group();
  const top = toonColor(skyHex, 0.2, 0.02), bottom = toonColor(fogHex, 0.15, 0.04);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: top }, bottom: { value: bottom } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.8 + 0.05, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0);\n#include <colorspace_fragment>\n}',
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  dome.renderOrder = -10;
  g.add(dome);
  const hsl = {}; top.getHSL(hsl);
  if (hsl.l < 0.3) {
    const n = 700, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, y = 0.15 + Math.random() * 0.85, r = Math.sqrt(1 - y * y);
      pos[k * 3] = Math.cos(a) * r * radius * 0.95; pos[k * 3 + 1] = y * radius * 0.95; pos[k * 3 + 2] = Math.sin(a) * r * radius * 0.95;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false })));
  }
  return g;
}

// Ground texture: worn tiles.
export function groundTexture(hex) {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    const base = toonColor(hex, 0.1, 0.02);
    g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, 128, 128);
    const col = base.clone();
    for (let k = 0; k < 40; k++) {
      col.copy(base).offsetHSL(0, 0, (Math.random() - 0.5) * 0.06);
      g.fillStyle = '#' + col.getHexString();
      const s = 6 + Math.random() * 14;
      g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, s / 2, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 125, 125);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  } catch (e) { return null; }
}
