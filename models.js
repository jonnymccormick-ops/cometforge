// Cyberforge: builds the 3D mechs, drone and pickups out of simple shapes.
// Every mech is made from boxes and cylinders, so it stays fast on an iPad.
import * as THREE from 'three';
import { CHASSIS, DEFAULT_PARTS, partTier } from './data.js';
import { GFX, solid, metal, glow as glowMat, boxGeo, addOutlines, blobShadow } from './gfx.js';

const geoCache = new Map();
function box(w, h, d) { return boxGeo(w, h, d); }
function sphere(r) {
  const k = `s${r}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, 16, 12));
  return geoCache.get(k);
}
function cyl(rt, rb, h, seg = 10) {
  if (GFX.fancy) seg = Math.max(seg, 16);
  const k = `c${rt},${rb},${h},${seg}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
  return geoCache.get(k);
}
function cone(r, h, seg = 8) {
  if (GFX.fancy) seg = Math.max(seg, 12);
  const k = `o${r},${h},${seg}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.ConeGeometry(r, h, seg));
  return geoCache.get(k);
}

function part(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Gun barrel pointing forward (-z). Returns the muzzle point at its tip.
function gun(parent, mat, glowMat, x, y, z, len = 1.6, r = 0.22) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const b = new THREE.Mesh(cyl(r, r, len, 8), mat);
  b.rotation.x = Math.PI / 2;
  b.position.z = -len / 2;
  g.add(b);
  const tip = new THREE.Mesh(cyl(r * 1.25, r * 1.25, 0.25, 8), glowMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = -len;
  g.add(tip);
  const muzzle = new THREE.Object3D();
  muzzle.position.z = -len - 0.3;
  g.add(muzzle);
  return muzzle;
}

// opts: team ('ally'|'enemy'), accent (hex), parts ({legs, arms, head, back}),
// paint ({body, trim, visor} as '#rrggbb'), boss (hex colour or null)
export function buildMech(chassisKey, opts = {}) {
  const ch = CHASSIS[chassisKey] || CHASSIS.bulwark;
  const parts = Object.assign({}, DEFAULT_PARTS, opts.parts || {});
  const legsTier = partTier('legs', parts.legs);
  const armsTier = partTier('arms', parts.arms);
  const paint = opts.paint;
  const enemy = opts.team === 'enemy';
  const boss = opts.boss != null;
  const cls = boss ? 'Titan' : ch.cls;

  const hex = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? parseInt(c.slice(1), 16) : d;
  const bodyCol = boss ? 0x2b2630 : enemy ? 0x434852 : hex(paint?.body, 0xd9dee6);
  const trimCol = boss ? opts.boss : enemy ? (opts.accent ?? 0xff3b30) : hex(paint?.trim, opts.accent ?? 0xff7a1a);
  const darkCol = enemy || boss ? 0x22252b : 0x4a515c;
  const visorCol = enemy || boss ? 0xff3b30 : hex(paint?.visor, 0x5fe1ff);

  const body = metal(bodyCol);
  const trim = metal(trimCol, { roughness: 0.42 });
  const dark = metal(darkCol, { metalness: 0.5, roughness: 0.55 });
  const glass = metal(0x0c1018, { metalness: 0.9, roughness: 0.12 });
  const glow = glowMat(visorCol);
  const flame = glowMat(0x7fdcff, 1.6, { transparent: true, opacity: 0.85 });
  const mats = [body, trim, dark, glass];

  const root = new THREE.Group();
  const legs = new THREE.Group();
  const torso = new THREE.Group();
  root.add(legs, torso);
  torso.position.y = 3;

  const wide = cls === 'Heavy' || cls === 'Titan' ? 1.25 : cls === 'Light' ? 0.85 : 1;
  const legParts = [];
  const jets = [];

  // ----- Legs -----
  if (legsTier <= 1) {
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.85 * wide, 3, 0);
      legs.add(hip);
      if (legsTier === 0) {
        part(box(0.75 * wide, 1.5, 0.85), dark, 0, -0.75, 0, hip);
        part(box(0.95 * wide, 0.5, 0.95), trim, 0, -1.55, 0, hip);
        part(box(0.65 * wide, 1.3, 0.75), body, 0, -2.25, 0, hip);
        part(box(1.05 * wide, 0.35, 1.5), dark, 0, -2.85, -0.2, hip);
      } else {
        // Runner: bird-style legs with springs, built for speed.
        const thigh = part(box(0.55 * wide, 1.6, 0.6), body, 0, -0.7, -0.35, hip);
        thigh.rotation.x = -0.45;
        const spring = part(cyl(0.18, 0.18, 1.2, 6), trim, 0, -1.6, 0.25, hip);
        spring.rotation.x = 0.5;
        part(box(0.45 * wide, 1.3, 0.5), dark, 0, -2.2, 0.35, hip).rotation.x = -0.25;
        part(box(0.9 * wide, 0.3, 1.6), trim, 0, -2.85, -0.1, hip);
      }
      legParts.push(hip);
    }
  } else {
    // Hover skirt with a glowing jet underneath.
    part(cyl(1.3 * wide, 1.7 * wide, 1.1, 12), dark, 0, 2.1, 0, legs);
    part(cyl(1.75 * wide, 1.75 * wide, 0.25, 12), trim, 0, 1.5, 0, legs);
    const jet = part(cyl(1.4 * wide, 0.4, 1.2, 12), flame, 0, 0.8, 0, legs);
    jets.push(jet);
    if (legsTier === 3) {
      // Flight: wings and back jets.
      for (const side of [-1, 1]) {
        const wing = part(box(3.2, 0.18, 1.4), trim, side * (1.3 + 1.6) * wide, 4.4, 0.6, torso);
        wing.rotation.z = side * 0.25;
        wing.rotation.y = side * -0.3;
        part(box(0.2, 0.9, 1.0), body, side * (1.3 + 3.0) * wide, 4.75, 0.8, torso);
        const bj = part(cone(0.45, 1.4, 8), flame, side * 0.7, 3.1, 1.5, torso);
        bj.rotation.x = -Math.PI / 2 - 0.6;
        jets.push(bj);
      }
    }
  }

  // ----- Torso -----
  const tw = 2.5 * wide, th = cls === 'Light' ? 1.6 : 1.9;
  part(box(tw, th, 1.9), body, 0, 1.0, 0, torso);
  part(box(tw * 0.8, 0.35, 2.0), trim, 0, 1.0 + th / 2 + 0.05, 0, torso);
  part(box(tw * 0.9, 0.4, 0.3), dark, 0, 0.5, -1.0, torso);
  // Cockpit window, then the head part on top.
  // Cockpit: a dark glass canopy with a glowing visor slit and side lights.
  const canopy = part(box(1.5, 0.62, 0.2), glass, 0, 1.45, -0.98, torso);
  canopy.rotation.x = -0.12;
  const slit = part(box(1.12, 0.1, 0.08), glow, 0, 1.47, -1.1, torso);
  slit.userData.noOutline = true;
  for (const side of [-1, 1]) {
    const lamp = part(box(0.14, 0.32, 0.08), glow, side * 0.62, 1.1, -1.06, torso);
    lamp.userData.noOutline = true;
    part(box(0.5, 0.08, 0.06), dark, side * 0.42, 0.85, -1.04, torso);
  }
  const headY = 1.0 + th / 2 + 0.25;
  const head = parts.head;
  if (head === 'horns') {
    part(box(1.1, 0.6, 1.0), body, 0, headY + 0.3, -0.3, torso);
    for (const side of [-1, 1]) { const h = part(cone(0.22, 1.2, 6), trim, side * 0.6, headY + 0.8, -0.5, torso); h.rotation.z = -side * 0.7; h.rotation.x = -0.4; }
  } else if (head === 'hawk') {
    part(box(1.0, 0.55, 1.2), body, 0, headY + 0.3, -0.4, torso);
    part(box(0.9, 0.22, 0.2), glow, 0, headY + 0.35, -1.05, torso);
    part(cone(0.35, 0.8, 4), trim, 0, headY + 0.3, -1.35, torso).rotation.x = -Math.PI / 2;
  } else if (head === 'crest') {
    part(box(1.0, 0.6, 1.0), body, 0, headY + 0.3, -0.3, torso);
    part(box(0.18, 1.0, 1.6), trim, 0, headY + 0.9, -0.1, torso);
  } else if (head === 'antenna') {
    part(box(1.0, 0.5, 1.0), body, 0, headY + 0.25, -0.3, torso);
    const dish = part(cyl(0.55, 0.1, 0.3, 10), trim, 0.35, headY + 0.85, 0.1, torso); dish.rotation.x = -0.6;
    part(cyl(0.05, 0.05, 1.5, 4), dark, -0.4, headY + 1.0, 0.1, torso);
  } else {
    const dome = part(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, headY, -0.3, torso);
    dome.scale.set(1, 0.8, 1);
  }
  // Backpack part.
  const back = parts.back;
  if (back === 'plates') {
    part(box(tw + 0.3, th + 0.2, 0.4), dark, 0, 1.0, 1.15, torso);
    part(box(0.5, th + 0.3, 1.9), trim, 0, 1.0, 0, torso);
  } else if (back === 'booster') {
    part(cyl(0.45, 0.45, 1.4, 10), dark, 0, 1.2, 1.25, torso);
    part(cyl(0.3, 0.3, 1.45, 10), glow, 0, 1.2, 1.25, torso);
  } else if (back === 'repair') {
    part(box(1.6, 1.2, 0.8), body, 0, 1.1, 1.3, torso);
    part(box(0.9, 0.25, 0.1), trim, 0, 1.15, 1.72, torso); part(box(0.25, 0.9, 0.1), trim, 0, 1.15, 1.72, torso);
  } else if (back === 'rockets') {
    for (const side of [-1, 1]) {
      const pod = part(box(0.8, 1.0, 1.0), dark, side * 0.6, 2.0, 1.1, torso);
      pod.rotation.x = -0.3;
      for (let k = 0; k < 2; k++) part(cyl(0.12, 0.12, 0.2, 6), trim, side * 0.6 + (k - 0.5) * 0.35, 2.45, 0.9, torso);
    }
  }
  if (cls === 'Light') {
    const ant = part(cyl(0.05, 0.05, 1.4, 4), dark, 0.6, 2.6, 0.4, torso);
    ant.rotation.z = -0.2;
  }
  if (cls === 'Heavy' || cls === 'Titan') {
    part(box(tw + 0.4, 0.9, 0.5), dark, 0, 0.6, -1.05, torso);
    part(box(1.6, 0.9, 0.9), trim, 0, 2.2, 0.6, torso);
  }
  if (cls === 'Titan') {
    // Glowing core and shoulder spikes.
    part(cyl(0.45, 0.45, 0.3, 12), glow, 0, 0.6, -1.35, torso).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const sp = part(cone(0.35, 1.6, 6), trim, side * (tw / 2 + 0.5), 2.7, 0, torso);
      sp.rotation.z = -side * 0.4;
    }
    if (boss) {
      for (let k = -1; k <= 1; k++) part(cone(0.3, 1.3, 6), trim, k * 0.6, 2.6, -0.4, torso);
    }
  }

  // ----- Arms and guns -----
  const muzzles = [];
  for (const side of [-1, 1]) {
    const sx = side * (tw / 2 + 0.45);
    part(box(0.9, 0.9, 1.1), trim, sx, 1.5, 0, torso);
    if (armsTier >= 2) {
      // Guns built into the arms: a thick cannon instead of a forearm.
      part(box(0.75, 1.0, 0.8), dark, sx, 0.75, 0, torso);
      muzzles.push(gun(torso, dark, glow, sx, 0.4, -0.2, 2.2, 0.42));
    } else {
      part(box(0.6, 1.1, 0.6), dark, sx, 0.8, 0, torso);
      const holdsGun = side === 1 || armsTier >= 1;
      if (holdsGun) {
        part(box(0.55, 0.55, 1.1), body, sx, 0.2, -0.4, torso);
        muzzles.push(gun(torso, dark, glow, sx, 0.2, -0.9, 1.4, 0.2));
      } else {
        part(box(0.6, 0.6, 0.6), body, sx, 0.15, -0.1, torso);
      }
    }
    if (armsTier >= 3) {
      // Shoulder guns.
      part(box(0.7, 0.5, 0.9), dark, sx * 0.8, 2.25, 0.2, torso);
      muzzles.push(gun(torso, dark, glow, sx * 0.8 - side * 0.18, 2.3, -0.2, 1.3, 0.14));
      muzzles.push(gun(torso, dark, glow, sx * 0.8 + side * 0.18, 2.3, -0.2, 1.3, 0.14));
    }
  }
  // The Ultimate Titan wears a gold crown of fins and armoured shoulder plates.
  if (ch.ultimate && !boss) {
    const gold = metal(0xf2c230, { metalness: 0.85, roughness: 0.28 });
    mats.push(gold);
    for (const k of [-2, -1, 0, 1, 2]) {
      const fin = part(cone(0.18, 0.9 - Math.abs(k) * 0.12, 4), gold, k * 0.32, headY + 1.0, -0.2, torso);
      fin.rotation.z = -k * 0.18;
    }
    for (const side of [-1, 1]) {
      part(box(1.0, 0.3, 1.3), gold, side * 1.55 * wide, 1.95, 0, torso);
      part(box(0.5, 0.12, 0.08), glow, side * 1.55 * wide, 1.75, -0.66, torso).userData.noOutline = true;
    }
  }
  // Order muzzles right, left, shoulders so twin guns alternate.
  muzzles.sort((a, b) => a.parent.position.y - b.parent.position.y || b.parent.position.x - a.parent.position.x);

  // Thin ink outlines, then a soft shadow on the ground.
  const outlines = addOutlines(root, 0.055);
  root.add(blobShadow(2.6 * wide));

  // Team marker ring on the ground.
  const ringMat = new THREE.MeshBasicMaterial({ color: enemy || boss ? 0xff3b30 : 0x5fe1ff, transparent: true, opacity: 0.55 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  root.add(ring);

  root.scale.setScalar(boss ? 5.5 : ch.scale);
  return {
    root, legs, torso, legParts, jets, muzzles, mats, ring, glow, outlines,
    height: 5.6, radius: 1.9 * wide,
  };
}

export function buildDrone() {
  const g = new THREE.Group();
  const shell = solid(0xe8edf3);
  const glow = glowMat(0x5fe1ff);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), shell));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), glow);
  eye.position.set(0, 0.05, -0.5);
  g.add(eye);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 20), solid(0xff7a1a));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  addOutlines(g, 0.04);
  return g;
}

const pickupGeo = { cash: null, salvage: null };
const pickupMat = { cash: null, salvage: null };
export function buildPickup(type) {
  if (!pickupGeo.cash) {
    pickupGeo.cash = new THREE.OctahedronGeometry(0.7);
    pickupGeo.salvage = new THREE.TorusGeometry(0.6, 0.25, 6, 8);
    pickupMat.cash = glowMat(0xffd23f, 1.4);
    pickupMat.salvage = glowMat(0x3fe0c0, 1.4);
  }
  return new THREE.Mesh(pickupGeo[type], pickupMat[type]);
}

// Mission objects: the Mothership lander you defend and the convoy you escort.
export function buildStructure(type) {
  const g = new THREE.Group();
  const hull = metal(0xc9d0dc), dark = metal(0x2a3248, { roughness: 0.5 }), orange = metal(0xff7a1a, { roughness: 0.45 });
  const glow = glowMat(0x5fe1ff, 1.6), red = glowMat(0xff3b30, 2);
  if (type === 'dropship') {
    const body = part(box(10, 4, 14), hull, 0, 4.5, 0, g);
    part(box(10.4, 0.6, 14.4), orange, 0, 2.6, 0, g);
    part(box(6, 2.6, 8), hull, 0, 7.6, 1, g);
    part(box(5, 1, 0.3), glow, 0, 7.8, -3.1, g);
    for (const s of [-1, 1]) {
      part(box(5, 0.8, 8), hull, s * 7, 5, 1, g);
      part(cyl(1.3, 1.6, 3, 12), dark, s * 8.5, 5, 5, g).rotation.x = Math.PI / 2;
      part(cyl(1.1, 1.1, 0.3, 12), glow, s * 8.5, 5, 6.6, g).rotation.x = Math.PI / 2;
      for (const z of [-5, 5]) part(box(0.6, 3, 0.6), dark, s * 4, 1.5, z, g);
      part(sphere(0.35), red, s * 9.4, 5.6, -2, g);
    }
    part(box(4, 0.4, 5), dark, 0, 0.6, -8.4, g).rotation.x = 0.35;
    void body;
  } else {
    // Armoured six-wheel convoy truck pulling a cargo pod.
    part(box(4.6, 2.4, 6.5), hull, 0, 2.4, -1.5, g);
    part(box(4.2, 1.6, 2.6), hull, 0, 4.2, -3.2, g);
    part(box(3.6, 0.7, 0.2), glow, 0, 4.4, -4.55, g);
    part(box(4.8, 3.2, 6), orange, 0, 3, 5.2, g);
    part(box(5, 0.4, 6.2), dark, 0, 4.7, 5.2, g);
    const wheels = [];
    for (const z of [-3.6, -0.5, 4.2]) for (const s of [-1, 1]) {
      const w = part(cyl(1.1, 1.1, 0.8, 14), dark, s * 2.6, 1.1, z, g);
      w.rotation.z = Math.PI / 2;
      wheels.push(w);
    }
    part(sphere(0.3), red, 0, 5.2, -2, g);
    g.userData.wheels = wheels;
  }
  addOutlines(g, 0.06);
  g.add(blobShadow(type === 'dropship' ? 11 : 6));
  return g;
}
