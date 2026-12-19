// Cyberforge: the 3D rooms behind the menus.
// The Hangar is a big mech hangar with a launch door, catwalks, docking
// five numbered squad bays and a raised Titan bay. The Mech Workshop has robot
// welding arms, scaffolding, a crane hook, a tool wall and a blueprint screen.
import * as THREE from 'three';
import { GFX, solid, metal, glow, boxGeo, addOutlines } from './gfx.js';
import { buildMech } from './models.js';
import { CHASSIS, PAINTS } from './data.js';

const FLOOR = -0.8;

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
// Signs and pictures drawn on a canvas. Returns null where there is no canvas.
function canvasTex(w, h, draw) {
  try {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  } catch (e) { return null; }
}
function hazardTex() {
  const t = canvasTex(128, 32, (g) => {
    g.fillStyle = '#ffc61a'; g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#1b1b22';
    for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
  });
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function hazardStrip(len, depth, x, z, rotY = 0) {
  const t = hazardTex();
  if (t) t.repeat.set(len / 4, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, depth), t ? new THREE.MeshBasicMaterial({ map: t }) : solid(0xffc61a));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rotY;
  m.position.set(x, FLOOR + 0.03, z);
  m.userData.noOutline = true;
  return m;
}
function signTex(text, bg, fg) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg; g.font = '54px "Russo One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 3);
  });
}
function sign(text, w, h, bg, fg) {
  const t = signTex(text, bg, fg);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), t ? new THREE.MeshBasicMaterial({ map: t }) : glow(0xffc61a, 1.1));
  m.userData.noOutline = true;
  return m;
}
// A soft beam of light shining down.
function lightBeam(rTop, rBottom, h, color, opacity = 0.09) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 24, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.userData.noOutline = true;
  m.renderOrder = 5;
  return m;
}
function railing(len, mat, x, y, z, alongX = true) {
  const g = new THREE.Group();
  const top = alongX ? box(len, 0.25, 0.25, mat) : box(0.25, 0.25, len, mat);
  top.position.y = 1.6; g.add(top);
  const mid = alongX ? box(len, 0.18, 0.18, mat) : box(0.18, 0.18, len, mat);
  mid.position.y = 0.8; g.add(mid);
  for (let k = 0; k <= len; k += 3) {
    const p = box(0.22, 1.7, 0.22, mat);
    if (alongX) p.position.set(k - len / 2, 0.8, 0); else p.position.set(0, 0.8, k - len / 2);
    g.add(p);
  }
  g.position.set(x, y, z);
  return g;
}
function finish(group) {
  if (GFX.fancy) {
    const list = [];
    group.traverse(o => { if (o.isMesh && !o.userData.big) list.push(o); });
    for (const o of list) if (!o.userData.noOutline) addOutlines(o, 0.07);
  }
}
// Remove the child meshes' outlines that addOutlines puts on children of children.
function room(group, opts) {
  const { wallCol, floorCol, backZ, sideX, height } = opts;
  const wall = solid(wallCol), floorMat = solid(floorCol);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(sideX * 2 + 20, 120), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 20);
  floor.userData.big = floor.userData.noOutline = true;
  group.add(floor);
  const back = box(sideX * 2 + 4, height, 1.5, wall, 0, FLOOR + height / 2, backZ);
  const left = box(1.5, height, 90, wall, -sideX, FLOOR + height / 2, backZ + 44);
  const right = box(1.5, height, 90, wall, sideX, FLOOR + height / 2, backZ + 44);
  const roof = box(sideX * 2 + 4, 1.5, 90, wall, 0, FLOOR + height, backZ + 44);
  for (const m of [back, left, right, roof]) { m.userData.big = m.userData.noOutline = true; group.add(m); }
  return { wall };
}

// The sets are laid out facing the menu camera, which looks at the mech from
// the front right. VIEW_YAW turns them to face it.
export const VIEW_YAW = Math.atan2(0.55, 1);

// ---------------- Hangar ----------------
export function buildHangar() {
  const root = new THREE.Group();
  root.rotation.y = VIEW_YAW;
  const g = new THREE.Group();
  root.add(g);
  const backZ = -24, sideX = 22, H = 24;
  room(g, { wallCol: 0x2e3850, floorCol: 0x3a404e, backZ, sideX, height: H });
  const steel = metal(0x6a7898), dark = metal(0x2a3248, { roughness: 0.5 }), yellow = metal(0xffc61a, { roughness: 0.45 }), orange = metal(0xff7a1a, { roughness: 0.45 }), red = metal(0xc8382e, { roughness: 0.4 });

  // Wall ribs.
  for (let x = -sideX + 2; x <= sideX - 2; x += 6) g.add(box(1.2, H, 1.2, steel, x, FLOOR + H / 2, backZ + 1.2));
  for (let z = backZ + 6; z <= 30; z += 6) for (const s of [-1, 1]) g.add(box(1.2, H, 1.2, steel, s * (sideX - 1.2), FLOOR + H / 2, z));
  // Launch door with a window to the stars.
  const doorX = -2, doorW = 13, doorH = 10;
  g.add(box(doorW + 2.4, doorH + 1.8, 0.8, orange, doorX, FLOOR + doorH / 2 + 0.8, backZ + 1.9));
  for (const s of [-1, 1]) {
    g.add(box(doorW / 2 - 0.3, doorH, 1, dark, doorX + s * (doorW / 4 + 0.08), FLOOR + doorH / 2, backZ + 2.4));
    for (let y = 1.6; y < doorH - 2.5; y += 1.8) g.add(box(doorW / 2 - 1.2, 0.32, 0.4, steel, doorX + s * (doorW / 4 + 0.08), FLOOR + y, backZ + 3));
  }
  const win = box(doorW - 2.4, 1.8, 0.3, glow(0x1a2a6a, 1.2), doorX, FLOOR + doorH - 1.6, backZ + 3.05);
  win.userData.noOutline = true; g.add(win);
  const starPos = new Float32Array(40 * 3);
  for (let k = 0; k < 40; k++) { starPos[k * 3] = doorX + (Math.random() - 0.5) * (doorW - 3); starPos[k * 3 + 1] = FLOOR + doorH - 1.6 + (Math.random() - 0.5) * 1.5; starPos[k * 3 + 2] = backZ + 3.3; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false })));
  const bay = sign('LAUNCH BAY', 7.5, 1.8, '#1b1b22', '#ffc61a');
  bay.position.set(doorX, FLOOR + doorH + 2.6, backZ + 2.3); g.add(bay);
  g.add(hazardStrip(doorW + 1, 1.4, doorX, backZ + 4));
  const beacons = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), glow(0xff7a1a, 2.4));
    b.position.set(doorX + s * (doorW / 2 + 2), FLOOR + doorH + 0.6, backZ + 2.6);
    b.userData.noOutline = true; g.add(b); beacons.push(b);
    g.add(box(1, 0.5, 1, dark, b.position.x, b.position.y - 0.6, b.position.z));
  }

  // Catwalk along the back wall.
  const cwY = FLOOR + 14.5;
  g.add(box(sideX * 2 - 2, 0.5, 2.6, steel, 0, cwY, backZ + 3.6));
  g.add(railing(sideX * 2 - 4, yellow, 0, cwY + 0.25, backZ + 4.8));
  for (let x = -sideX + 5; x < sideX; x += 8) g.add(box(0.4, 14.5, 0.4, steel, x, FLOOR + 7.25, backZ + 4.8));
  for (let y = 1; y < 14.5; y += 1.1) g.add(box(1.6, 0.16, 0.16, yellow, -11, FLOOR + y, backZ + 2.6));
  g.add(box(0.2, 14.5, 0.2, yellow, -11.8, FLOOR + 7.25, backZ + 2.6));
  g.add(box(0.2, 14.5, 0.2, yellow, -10.2, FLOOR + 7.25, backZ + 2.6));

  // Hanging lamps and roof beams.
  for (let z = backZ + 4; z <= 20; z += 8) g.add(box(sideX * 2, 0.8, 0.8, steel, 0, FLOOR + H - 3, z));
  for (const [x, z] of [[-9, -14], [9, -14], [0, -2]]) {
    g.add(box(0.15, H - 13.5, 0.15, dark, x, FLOOR + 13.5 + (H - 13.5) / 2, z));
    g.add(box(3, 0.8, 1.6, dark, x, FLOOR + 13.1, z));
    const lamp = box(2.6, 0.15, 1.3, glow(0xfff2c8, 1.8), x, FLOOR + 12.6, z);
    lamp.userData.noOutline = true; g.add(lamp);
  }
  const beam = lightBeam(2.2, 5.5, 15, 0x9fe8ff, 0.07);
  beam.position.set(0, FLOOR + 7.5, 0); beam.visible = false; g.add(beam);

  // Crates and fuel barrels.
  const crateMat = solid(0x5f7834), crate2 = solid(0x7d5a36);
  for (const [x, z, y, m] of [[-16, -21, 0, crateMat], [-13.3, -21.6, 0, crate2], [-14.8, -21.2, 2.6, crateMat], [12, -20, 0, crate2]]) {
    const c = box(2.6, 2.6, 2.6, m, x, FLOOR + 1.3 + y, z); c.rotation.y = (x * 7) % 0.4; g.add(c);
    const band = box(2.7, 0.35, 2.7, dark, x, FLOOR + 1.3 + y, z); band.rotation.y = c.rotation.y; g.add(band);
  }
  for (const [x, z] of [[-18, -9], [-18.4, -6.8], [18, -9]]) {
    g.add(cyl(0.8, 0.8, 2.2, red, x, FLOOR + 1.1, z));
    g.add(cyl(0.84, 0.84, 0.22, dark, x, FLOOR + 1.8, z));
  }
  // Floor markings.
  const ringT = hazardTex();
  if (ringT) ringT.repeat.set(14, 1);
  const hz = new THREE.Mesh(new THREE.RingGeometry(8.2, 9.2, 64, 1), ringT ? new THREE.MeshBasicMaterial({ map: ringT }) : yellow);
  hz.rotation.x = -Math.PI / 2; hz.position.y = FLOOR + 0.03; hz.userData.noOutline = true; g.add(hz);
  finish(g);

  // The squad lines up in five numbered bays, with a big Titan bay on a
  // raised deck behind them. Mechs appear and leave as the squad changes.
  const BAYS = [0, 1, 2, 3, 4].map(i => ({ x: (i - 2) * 6.4, z: -9 - Math.abs(i - 2) * 1.4, rot: Math.PI - (i - 2) * 0.12 }));
  const TITAN = { x: 0, z: -17, y: 2.6, rot: Math.PI };
  const bayMarks = [];
  BAYS.forEach((b, i) => {
    const frame = new THREE.Group();
    const pad = cyl(2.6, 2.8, 0.3, dark, 0, FLOOR + 0.15, 0, 32); frame.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.09, 8, 40), glow(0x5fe1ff, 1.4));
    ring.rotation.x = Math.PI / 2; ring.position.y = FLOOR + 0.33; ring.userData.noOutline = true; frame.add(ring);
    frame.add(box(0.5, 10.5, 0.5, steel, -3, FLOOR + 5.25, -2.2), box(0.5, 10.5, 0.5, steel, 3, FLOOR + 5.25, -2.2), box(6.5, 0.5, 0.5, steel, 0, FLOOR + 10.5, -2.2));
    const num = sign(String(i + 1), 1.3, 1.3, '#1b1b22', '#ffc61a'); num.position.set(0, FLOOR + 9.6, -1.9); frame.add(num);
    frame.position.set(b.x, 0, b.z); frame.rotation.y = b.rot - Math.PI;
    finish(frame); g.add(frame);
    bayMarks.push({ ring, frame });
  });
  {
    const deck = new THREE.Group();
    deck.add(box(13, TITAN.y + 0.8, 8, dark, 0, FLOOR + (TITAN.y + 0.8) / 2, 0));
    deck.add(box(13.4, 0.3, 8.4, steel, 0, FLOOR + TITAN.y + 0.85, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.12, 8, 48), glow(0xff7a1a, 1.6));
    ring.rotation.x = Math.PI / 2; ring.position.y = FLOOR + TITAN.y + 1.05; ring.userData.noOutline = true; deck.add(ring);
    const t1 = sign('TITAN BAY', 6, 1.4, '#1b1b22', '#ff7a1a'); t1.position.set(0, FLOOR + 1.7, 4.05); deck.add(t1);
    deck.position.set(TITAN.x, 0, TITAN.z);
    finish(deck); g.add(deck);
    bayMarks.push({ ring, frame: deck, titan: true });
  }
  const parkGroup = new THREE.Group();
  g.add(parkGroup);
  const spots = new Map(); // uid -> { x, y, z, h } in the set's own space
  let parkedKey = '', selected = null;
  function nameTag(text, col) {
    const t = canvasTex(512, 112, (c, w, h) => {
      c.fillStyle = 'rgba(10,14,26,0.88)'; c.fillRect(0, 0, w, h);
      c.fillStyle = col; c.fillRect(0, h - 10, w, 10);
      let size = 64; c.font = `${size}px "Russo One", Impact, sans-serif`;
      while (c.measureText(text).width > w - 30 && size > 24) { size -= 4; c.font = `${size}px "Russo One", Impact, sans-serif`; }
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 - 3);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.14), t ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : glow(0x5fe1ff, 1));
    m.userData.noOutline = true; m.userData.noShadow = true;
    return m;
  }
  // list: the squad's regular mechs in order; titan: the squad's Titan or null.
  function park(list, accent, titan) {
    const all = list.slice(0, BAYS.length).map((d, i) => [d, BAYS[i], false]);
    if (titan) all.push([titan, TITAN, true]);
    const key = all.map(([m, , big]) => m.uid + big + m.chassis + m.name + JSON.stringify(m.parts) + JSON.stringify(m.paint)).join('|') + accent;
    if (key === parkedKey) return;
    parkedKey = key;
    for (const c of [...parkGroup.children]) {
      parkGroup.remove(c);
      c.traverse(o => { if (o.material && !o.userData.outline && !Array.isArray(o.material)) { o.material.map?.dispose?.(); o.material.dispose?.(); } });
    }
    spots.clear();
    for (const [d, b, big] of all) {
      const m = buildMech(d.chassis, { team: 'ally', accent, parts: d.parts, paint: d.paint });
      m.ring.visible = false;
      const sc = big ? 15 / 5.6 : Math.min(1.5, (CHASSIS[d.chassis]?.scale || 1)) * 1.3;
      m.root.scale.setScalar(sc);
      const lift = (d.parts?.legs === 'flight' ? 1.2 : d.parts?.legs === 'hover' ? 0.6 : 0) * (big ? 1.8 : 1);
      const y = (big ? b.y : 0.3) + lift;
      m.root.position.set(b.x, y, b.z);
      m.root.rotation.y = b.rot;
      parkGroup.add(m.root);
      const h = m.height * sc + y;
      const tag = nameTag(d.name || CHASSIS[d.chassis].name, big ? '#ff7a1a' : '#5fe1ff');
      tag.position.set(b.x, h + 1.6, b.z + 0.5);
      tag.rotation.y = -VIEW_YAW;
      parkGroup.add(tag);
      spots.set(d.uid, { x: b.x, y, z: b.z, h: h - y, top: h, big });
    }
    mark(selected);
  }
  function mark(uid) {
    selected = uid;
    const s = uid && spots.get(uid);
    beam.visible = !!s;
    if (s) { beam.position.set(s.x, FLOOR + 7.5 + (s.big ? 4 : 0), s.z); beam.scale.setScalar(s.big ? 1.8 : 1); }
  }
  // Where a squad mech stands, in world space, for the camera.
  function spotOf(uid) {
    const s = spots.get(uid);
    if (!s) return null;
    const v = new THREE.Vector3(s.x, s.y, s.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), VIEW_YAW);
    return { pos: v, h: s.h, top: s.top, big: s.big };
  }

  let t = 0;
  function update(dt) {
    t += dt;
    const on = Math.sin(t * 4) > 0;
    beacons.forEach((b, i) => { b.visible = i ? on : !on; });
    beam.material.opacity = 0.06 + Math.sin(t * 3) * 0.02;
  }
  return { group: root, update, park, mark, spotOf, fog: [0x1e2640, 40, 110], bg: 0x1e2640 };
}

// ---------------- Mech Workshop ----------------
export function buildWorkshop() {
  const root = new THREE.Group();
  root.rotation.y = VIEW_YAW;
  const g = new THREE.Group();
  root.add(g);
  const backZ = -22, sideX = 20, H = 22;
  room(g, { wallCol: 0x2f3444, floorCol: 0x353c4a, backZ, sideX, height: H });
  const steel = metal(0x7a83a0), dark = metal(0x262a38, { roughness: 0.5 }), yellow = metal(0xffc61a, { roughness: 0.45 }), orange = metal(0xff7a1a, { roughness: 0.45 }), wood = solid(0x8a6a4a);

  // Wall panels.
  for (let x = -sideX + 2; x <= sideX - 2; x += 5) g.add(box(0.6, H, 0.8, dark, x, FLOOR + H / 2, backZ + 1));
  g.add(box(sideX * 2, 0.6, 0.9, steel, 0, FLOOR + 3, backZ + 1.1));
  // Floor tiles and glowing rings round the work pad.
  const tileMat = metal(0x48505f, { roughness: 0.6, metalness: 0.4 });
  for (let x = -sideX + 3; x < sideX; x += 6) for (let z = backZ + 3; z < 24; z += 6) {
    if (Math.hypot(x, z) < 10) continue;
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 5.7), tileMat);
    tl.rotation.x = -Math.PI / 2; tl.position.set(x, FLOOR + 0.02, z); tl.userData.noOutline = true; g.add(tl);
  }
  const holo = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.14, 8, 72), glow(0x5fe1ff, 2));
  holo.rotation.x = Math.PI / 2; holo.position.y = FLOOR + 0.1; holo.userData.noOutline = true; g.add(holo);
  const holo2 = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.06, 6, 72), glow(0x5fe1ff, 1.5));
  holo2.rotation.x = Math.PI / 2; holo2.position.y = FLOOR + 0.1; holo2.userData.noOutline = true; g.add(holo2);

  // Scaffolding behind the mech.
  for (const x of [-7.5, 7.5]) g.add(box(0.5, 17, 0.5, yellow, x, FLOOR + 8.5, -8));
  g.add(box(15.5, 0.5, 0.5, yellow, 0, FLOOR + 16.7, -8));
  for (const y of [6, 11.5]) {
    g.add(box(15.5, 0.4, 2.2, steel, 0, FLOOR + y, -8.6));
    g.add(railing(15, yellow, 0, FLOOR + y + 0.2, -9.6));
  }
  for (const x of [-7.5, 7.5]) { const d = box(0.22, 7, 0.22, yellow, x, FLOOR + 3, -8); d.rotation.z = x < 0 ? 0.6 : -0.6; g.add(d); }

  // Robot welding arms either side of the mech.
  const arms = [];
  const sparks = [];
  for (const [x, z, face] of [[-6.2, -4, -0.9], [5.6, -5.5, 0.9]]) {
    const base = new THREE.Group();
    base.position.set(x, FLOOR, z);
    base.add(cyl(1.3, 1.6, 1, dark, 0, 0.5, 0));
    const turn = new THREE.Group(); turn.position.y = 1; base.add(turn);
    turn.add(cyl(0.8, 1, 1.3, orange, 0, 0.65, 0));
    const shoulder = new THREE.Group(); shoulder.position.y = 1.7; turn.add(shoulder);
    shoulder.add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), steel));
    shoulder.add(box(0.75, 4.4, 0.75, orange, 0, 2.2, 0));
    const elbow = new THREE.Group(); elbow.position.y = 4.4; shoulder.add(elbow);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), steel));
    elbow.add(box(0.6, 3.6, 0.6, orange, 0, 1.8, 0));
    const tip = new THREE.Group(); tip.position.y = 3.7; elbow.add(tip);
    tip.add(cyl(0.2, 0.36, 0.8, dark, 0, 0.25, 0));
    const torch = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), glow(0x9fe8ff, 3));
    torch.position.y = 0.75; torch.userData.noOutline = true; tip.add(torch);
    turn.rotation.y = face;
    g.add(base);
    arms.push({ turn, shoulder, elbow, face });
    const pos = new Float32Array(24 * 3), vel = new Float32Array(24 * 3), life = new Float32Array(24);
    for (let k = 0; k < 24; k++) pos[k * 3 + 1] = -99;
    const sp = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: glowColorFor(0xffc861), size: 3, sizeAttenuation: false, transparent: true }));
    sp.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sp.frustumCulled = false;
    root.add(sp); // sparks are placed in world space, so they skip the turn.
    sp.matrixAutoUpdate = false; sp.matrix.copy(new THREE.Matrix4().makeRotationY(-VIEW_YAW));
    sparks.push({ sp, pos, vel, life, torch, seed: x });
  }

  // Overhead crane with a hook.
  g.add(box(sideX * 2, 0.9, 1, steel, 0, FLOOR + 18, -3));
  const trolley = box(2, 1.1, 2, orange, -4, FLOOR + 17.2, -3); g.add(trolley);
  const chain = new THREE.Group();
  for (let k = 0; k < 9; k++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 6, 12), steel);
    link.position.y = -k * 0.45; link.rotation.y = k % 2 ? Math.PI / 2 : 0; chain.add(link);
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.17, 8, 16, Math.PI * 1.4), dark);
  hook.position.y = -4.5; hook.rotation.z = Math.PI * 0.8; chain.add(hook);
  chain.position.set(-4, FLOOR + 16.6, -3); g.add(chain);

  // Tool wall on the back wall, left of the mech.
  const pegX = -10, pegY = FLOOR + 6.5, pegZ = backZ + 1.5;
  const pegT = canvasTex(128, 96, (c, w, h) => {
    c.fillStyle = '#6b5a44'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3e3326';
    for (let x = 6; x < w; x += 10) for (let y = 6; y < h; y += 10) { c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); }
  });
  const peg = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), pegT ? new THREE.MeshStandardMaterial({ map: pegT, roughness: 0.9 }) : wood);
  peg.position.set(pegX, pegY, pegZ); peg.userData.noOutline = true; g.add(peg);
  const toolMats = [metal(0xc8382e), metal(0x2f74e0), metal(0x3fb86a), metal(0xe0a81a)];
  for (let k = 0; k < 5; k++) {
    const x = pegX - 3.4 + k * 1.7, m = toolMats[k % 4];
    if (k % 3 === 0) { // spanner
      g.add(box(0.36, 2.8, 0.2, steel, x, pegY - 0.4, pegZ + 0.2));
      const head = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 6, 14, Math.PI * 1.5), steel);
      head.position.set(x, pegY + 1.35, pegZ + 0.2); head.rotation.z = -Math.PI * 0.25; g.add(head);
    } else if (k % 3 === 1) { // hammer
      g.add(box(0.28, 2.6, 0.28, m, x, pegY - 0.5, pegZ + 0.2));
      g.add(box(1.3, 0.55, 0.55, steel, x, pegY + 1, pegZ + 0.3));
    } else { // screwdriver
      g.add(cyl(0.25, 0.25, 1.1, m, x, pegY + 0.6, pegZ + 0.2, 10));
      g.add(cyl(0.08, 0.08, 1.7, steel, x, pegY - 0.8, pegZ + 0.2, 8));
    }
  }
  g.add(box(9.4, 0.3, 0.9, dark, pegX, pegY - 2.6, pegZ + 0.4));
  for (let k = 0; k < 4; k++) g.add(cyl(0.4, 0.4, 0.7, toolMats[k], pegX - 3.2 + k * 2.1, pegY - 2.1, pegZ + 0.5, 12));
  const wsSign = sign('MECH WORKSHOP', 8.5, 1.8, '#14161e', '#ff7a1a');
  wsSign.position.set(pegX, FLOOR + 11, backZ + 1.6); g.add(wsSign);

  // Blueprint screen showing a mech plan, high on the wall.
  const bpX = 4, bpY = FLOOR + 10.5, bpZ = backZ + 1.4;
  g.add(box(10.6, 6.6, 0.5, dark, bpX, bpY, bpZ));
  const bpT = canvasTex(256, 160, (c, w, h) => {
    c.fillStyle = '#0d2c6e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(160,220,255,.3)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#dff6ff'; c.lineWidth = 3;
    const r = (x, y, ww, hh) => c.strokeRect(x, y, ww, hh);
    r(108, 18, 40, 24); r(96, 46, 64, 42); r(70, 50, 22, 44); r(164, 50, 22, 44);
    r(102, 92, 20, 44); r(134, 92, 20, 44); r(96, 138, 28, 10); r(132, 138, 28, 10);
    c.font = '16px "Russo One", Impact, sans-serif'; c.fillStyle = '#dff6ff'; c.fillText('MK-01', 14, 24);
    c.beginPath(); c.moveTo(190, 62); c.lineTo(226, 42); c.stroke(); c.fillText('ARM', 206, 36);
  });
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), bpT ? new THREE.MeshBasicMaterial({ map: bpT }) : glow(0x2a6aff, 1.2));
  bp.position.set(bpX, bpY, bpZ + 0.3); bp.userData.noOutline = true; g.add(bp);

  // Workbench with spare parts and paint cans.
  const bx = -10, bz = -17.5;
  g.add(box(7, 0.6, 3, wood, bx, FLOOR + 3, bz));
  for (const [dx, dz] of [[-3.1, -1.2], [3.1, -1.2], [-3.1, 1.2], [3.1, 1.2]]) g.add(box(0.45, 3, 0.45, dark, bx + dx, FLOOR + 1.5, bz + dz));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), metal(0xd9dee6)); helmet.position.set(bx - 2, FLOOR + 4, bz); g.add(helmet);
  const slit = box(0.9, 0.12, 0.1, glow(0x5fe1ff, 2), bx - 2, FLOOR + 4.05, bz + 0.78); slit.userData.noOutline = true; g.add(slit);
  const spareArm = cyl(0.4, 0.4, 2.6, metal(0xff7a1a), bx + 0.8, FLOOR + 3.7, bz, 12); spareArm.rotation.z = Math.PI / 2; g.add(spareArm);
  g.add(box(1, 1, 1, dark, bx + 2.6, FLOOR + 3.8, bz));
  PAINTS.slice(0, 6).forEach((p, k) => {
    const col = parseInt(p.body.slice(1), 16), trim = parseInt(p.trim.slice(1), 16);
    const x = 4.5 + (k % 3) * 1.4, y = FLOOR + 0.55 + Math.floor(k / 3) * 1.15, z = -17 + (k % 2) * 0.2;
    g.add(cyl(0.55, 0.55, 1.1, metal(trim, { roughness: 0.5 }), x, y, z, 14));
    g.add(cyl(0.57, 0.57, 0.2, metal(col, { roughness: 0.5 }), x, y + 0.45, z, 14));
  });

  // Lamps.
  for (const [x, z] of [[-9, -12], [5, -13], [0, -1]]) {
    g.add(box(0.12, H - 13, 0.12, dark, x, FLOOR + 13 + (H - 13) / 2, z));
    g.add(cyl(0.4, 1.7, 1.1, dark, x, FLOOR + 12.6, z, 16));
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(1.55, 20), glow(0xfff2c8, 1.8));
    bulb.rotation.x = Math.PI / 2; bulb.position.set(x, FLOOR + 12.02, z); bulb.userData.noOutline = true; g.add(bulb);
  }
  const beam = lightBeam(1.6, 7.5, 14, 0xcfefff, 0.05);
  beam.position.set(0, FLOOR + 7, 0); g.add(beam);
  finish(g);

  const glowCyan = holo.material.color.clone();
  const wp = new THREE.Vector3();
  let t = 0;
  function update(dt) {
    t += dt;
    arms.forEach((a, i) => {
      const s = t * 0.9 + i * 2.1;
      a.turn.rotation.y = a.face + Math.sin(s * 0.7) * 0.3;
      a.shoulder.rotation.x = 0.5 + Math.sin(s) * 0.15;
      a.elbow.rotation.x = 0.85 + Math.sin(s * 1.3 + 1) * 0.22;
    });
    holo.material.color.copy(glowCyan).multiplyScalar(0.85 + Math.sin(t * 3) * 0.15);
    chain.position.x = -4 + Math.sin(t * 0.25) * 3; trolley.position.x = chain.position.x;
    chain.rotation.z = Math.sin(t * 0.9) * 0.05;
    for (const s of sparks) {
      const welding = Math.sin(t * 2 + s.seed) > -0.2;
      s.torch.visible = welding;
      s.torch.getWorldPosition(wp);
      for (let k = 0; k < s.life.length; k++) {
        if (s.life[k] <= 0) {
          if (!welding || Math.random() > 0.3) { s.pos[k * 3 + 1] = -99; continue; }
          s.life[k] = 0.3 + Math.random() * 0.4;
          s.pos[k * 3] = wp.x; s.pos[k * 3 + 1] = wp.y; s.pos[k * 3 + 2] = wp.z;
          s.vel[k * 3] = (Math.random() - 0.5) * 7; s.vel[k * 3 + 1] = Math.random() * 5; s.vel[k * 3 + 2] = (Math.random() - 0.5) * 7;
        }
        s.life[k] -= dt;
        s.vel[k * 3 + 1] -= 20 * dt;
        s.pos[k * 3] += s.vel[k * 3] * dt; s.pos[k * 3 + 1] += s.vel[k * 3 + 1] * dt; s.pos[k * 3 + 2] += s.vel[k * 3 + 2] * dt;
        if (s.pos[k * 3 + 1] < FLOOR) s.life[k] = 0;
      }
      s.sp.geometry.attributes.position.needsUpdate = true;
    }
  }
  return { group: root, update, fog: [0x1c2030, 40, 110], bg: 0x1c2030 };
}

function glowColorFor(hex) {
  const c = new THREE.Color(hex);
  if (GFX.fancy) c.multiplyScalar(2.2);
  return c;
}
