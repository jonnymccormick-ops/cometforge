// Cyberforge: one battle. Builds the map, runs the mechs, shots, hazards,
// Mothership strikes and pickups, and reports the result when it ends.
import * as THREE from 'three';
import { diffOf,
  CLANS, CHASSIS, WEAPONS, STRIKES, GRID, CELL, HALF, MAX_H,
  mechStats, makeEnemyMech, upgradedWeapon, weaponLevels,
} from './data.js';
import { buildMech, buildDrone, buildPickup, buildStructure } from './models.js';
import { GFX, solid, glow as glowMat, glowColor, toonColor, boxGeo, outlineMat, skyDome, groundTexture, useEnv, castShadows } from './gfx.js';

const V = () => new THREE.Vector3();
const tmp1 = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const BOUND = HALF - 2.5;
const GRAV = 30;
const BLOCK_HP = 30;

function rand(a, b) { return a + Math.random() * (b - a); }
function angleDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
// Dangers that fall on some worlds: how often, how big and the warning colour.
export const BOSS_MOVES = { stomp: 'Mega Stomp', missiles: 'Missile Swarm', warp: 'Teleport', gravity: 'Gravity Pull', firestorm: 'Firestorm', freeze: 'Deep Freeze', guard: 'Thorn Armour' };

const HAZARD_STRIKES = {
  bolt:   { every: [2, 3.5], r: 6,  color: 0xffe066 },
  meteor: { every: [2.4, 4], r: 7,  color: 0xff7a1a },
  geyser: { every: [2, 3.2], r: 5,  color: 0x7ff0ff },
  shard:  { every: [2.2, 3.6], r: 6, color: 0xff7ae0 },
  flare:  { every: [3, 4.5], r: 10, color: 0xffd040 },
};

function cellOf(x) { return Math.floor((x + HALF) / CELL); }
function cellCentre(i) { return -HALF + i * CELL + CELL / 2; }
function forward(yaw, out = V()) { return out.set(-Math.sin(yaw), 0, -Math.cos(yaw)); }

// ---------------- Destructible buildings ----------------
class Blocks {
  constructor(scene, map, theme, onDestroyed) {
    this.onDestroyed = onDestroyed;
    this.cols = [];
    let total = 0;
    for (let k = 0; k < GRID * GRID; k++) total += Math.min(map.h[k] || 0, MAX_H);
    const geo = GFX.fancy ? boxGeo(CELL * 0.95, CELL * 0.95, CELL * 0.95) : new THREE.BoxGeometry(CELL * 0.97, CELL * 0.97, CELL * 0.97);
    const mat = solid(0xffffff, { map: windowTexture(theme.win), metalness: 0.35, roughness: 0.55 });
    this.mat = mat;
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(total, 1));
    this.mesh.count = total;
    if (GFX.shadows) { this.mesh.castShadow = true; this.mesh.receiveShadow = true; }
    if (GFX.fancy) {
      // Thin outlines share the same block positions.
      this.outline = new THREE.InstancedMesh(geo, outlineMat(0.1, true), Math.max(total, 1));
      this.outline.instanceMatrix = this.mesh.instanceMatrix;
      this.outline.count = total;
      this.outline.frustumCulled = false;
      scene.add(this.outline);
    }
    this.dummy = new THREE.Object3D();
    this.tweens = [];
    const col = new THREE.Color();
    let n = 0;
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      const h = Math.min(map.h[j * GRID + i] || 0, MAX_H);
      const c = { ids: [], hp: [], y: [] };
      const tint = toonColor(theme.block[(i * 7 + j * 3) % theme.block.length], 0.1, 0.04).getHex();
      for (let l = 0; l < h; l++) {
        c.ids.push(n); c.hp.push(BLOCK_HP); c.y.push(l * CELL + CELL / 2);
        this.place(n, cellCentre(i), l * CELL + CELL / 2, cellCentre(j), 1);
        col.setHex(tint).offsetHSL(0, 0, (l % 2) * 0.03 - 0.015);
        this.mesh.setColorAt(n, col);
        n++;
      }
      this.cols.push(c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }
  place(id, x, y, z, s) {
    this.dummy.position.set(x, y, z);
    this.dummy.scale.setScalar(s);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(id, this.dummy.matrix);
  }
  col(i, j) { return (i < 0 || j < 0 || i >= GRID || j >= GRID) ? null : this.cols[j * GRID + i]; }
  height(i, j) { const c = this.col(i, j); return c ? c.ids.length : 0; }
  solidAt(x, y, z) {
    if (y < 0) return false;
    const c = this.col(cellOf(x), cellOf(z));
    return !!c && y < c.ids.length * CELL;
  }
  // Damage one block. Blocks above drop down when one is knocked out.
  damage(i, j, level, dmg) {
    const c = this.col(i, j);
    if (!c || level < 0 || level >= c.ids.length) return false;
    c.hp[level] -= dmg;
    if (c.hp[level] > 0) return false;
    const id = c.ids[level];
    this.place(id, 0, -999, 0, 0.0001);
    c.ids.splice(level, 1); c.hp.splice(level, 1); c.y.splice(level, 1);
    for (let l = level; l < c.ids.length; l++) {
      this.tweens.push({ id: c.ids[l], i, j, from: c.y[l], to: l * CELL + CELL / 2, t: 0 });
      c.y[l] = l * CELL + CELL / 2;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.onDestroyed(cellCentre(i), level * CELL + CELL / 2, cellCentre(j));
    return true;
  }
  damageAtPoint(x, y, z, dmg) {
    const i = cellOf(x), j = cellOf(z), l = Math.floor(y / CELL);
    return this.damage(i, j, l, dmg);
  }
  splash(x, y, z, r, dmg) {
    const i0 = cellOf(x - r), i1 = cellOf(x + r), j0 = cellOf(z - r), j1 = cellOf(z + r);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const c = this.col(i, j);
      if (!c || !c.ids.length) continue;
      const dx = cellCentre(i) - x, dz = cellCentre(j) - z;
      for (let l = c.ids.length - 1; l >= 0; l--) {
        const dy = c.y[l] - y;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < r + CELL * 0.5) this.damage(i, j, l, dmg * (d < r * 0.5 ? 1 : 0.6));
      }
    }
  }
  crush(i, j) {
    const c = this.col(i, j);
    if (!c) return 0;
    let n = 0;
    while (c.ids.length) { c.hp[0] = 0; this.damage(i, j, 0, 1); n++; }
    return n;
  }
  update(dt) {
    if (!this.tweens.length) return;
    for (const t of this.tweens) {
      t.t = Math.min(1, t.t + dt * 4);
      const y = t.from + (t.to - t.from) * (t.t * t.t);
      this.place(t.id, cellCentre(t.i), y, cellCentre(t.j), 1);
    }
    this.tweens = this.tweens.filter(t => t.t < 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const winTexs = new Map();
function windowTexture(lit) {
  const key = lit || 'std';
  if (winTexs.has(key)) return winTexs.get(key) || null;
  winTexs.set(key, false);
  let winTex = false;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext && c.getContext('2d');
    if (!g) return null;
    // Sci-fi wall panel: armour plates, seams, a lit window band and vents.
    c.width = c.height = 128;
    g.fillStyle = '#d8dbe0'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c2c6cd'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
    g.fillStyle = '#7d828c'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 125, 128, 3); g.fillRect(0, 0, 3, 128); g.fillRect(125, 0, 3, 128); g.fillRect(62, 0, 3, 40);
    g.fillStyle = '#2b2f38'; g.fillRect(8, 44, 112, 30);
    for (let x = 0; x < 4; x++) {
      const lit2 = Math.random() < 0.55;
      g.fillStyle = lit2 ? (lit || (Math.random() < 0.5 ? '#ffd88a' : '#8fd6ff')) : '#3c4658';
      g.fillRect(11 + x * 27.5, 47, 24, 24);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(11 + x * 27.5, 47, 24, 4);
    }
    g.fillStyle = '#9aa0aa';
    for (let k = 0; k < 6; k++) g.fillRect(14 + k * 8, 92, 5, 18);
    g.fillStyle = '#ff8a2a'; g.fillRect(84, 96, 30, 6);
    g.fillStyle = '#7d828c'; g.fillRect(80, 88, 38, 2);
    winTex = new THREE.CanvasTexture(c);
    winTex.colorSpace = THREE.SRGBColorSpace;
  } catch (e) { winTex = false; }
  winTexs.set(key, winTex);
  return winTex || null;
}

// ---------------- Particles (debris, sparks, flames) ----------------
class Particles {
  constructor(scene, max = 700) {
    this.max = max;
    const pgeo = GFX.fancy ? new THREE.IcosahedronGeometry(0.7, 0) : new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(pgeo, new THREE.MeshBasicMaterial({ color: GFX.fancy ? glowColor(0xffffff, 1.15) : 0xffffff }), max);
    this.p = [];
    this.free = [];
    this.dummy = new THREE.Object3D();
    const c = new THREE.Color(0xffffff);
    for (let k = 0; k < max; k++) {
      this.p.push({ alive: false, pos: V(), vel: V(), life: 0, max: 1, size: 1, grav: 0 });
      this.free.push(k);
      this.dummy.scale.setScalar(0.0001); this.dummy.position.set(0, -999, 0); this.dummy.updateMatrix();
      this.mesh.setMatrixAt(k, this.dummy.matrix);
      this.mesh.setColorAt(k, c);
    }
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.col = new THREE.Color();
  }
  spawn(x, y, z, vx, vy, vz, life, size, color, grav = GRAV) {
    const k = this.free.pop();
    if (k === undefined) return;
    const p = this.p[k];
    p.alive = true; p.pos.set(x, y, z); p.vel.set(vx, vy, vz); p.life = p.max = life; p.size = size; p.grav = grav;
    this.mesh.setColorAt(k, this.col.setHex(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  burst(x, y, z, n, speed, color, size = 0.6, life = 0.8, grav = GRAV) {
    for (let k = 0; k < n; k++) {
      this.spawn(x, y, z, rand(-1, 1) * speed, rand(0.2, 1.2) * speed, rand(-1, 1) * speed, life * rand(0.6, 1.2), size * rand(0.6, 1.3), color, grav);
    }
  }
  update(dt) {
    for (let k = 0; k < this.max; k++) {
      const p = this.p[k];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false; this.free.push(k);
        this.dummy.position.set(0, -999, 0); this.dummy.scale.setScalar(0.0001);
      } else {
        p.vel.y -= p.grav * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < 0.2 && p.grav > 0) { p.pos.y = 0.2; p.vel.multiplyScalar(0.5); p.vel.y = Math.abs(p.vel.y) * 0.3; }
        this.dummy.position.copy(p.pos);
        this.dummy.scale.setScalar(p.size * Math.min(1, p.life / p.max * 1.5));
        this.dummy.rotation.set(p.life * 5, p.life * 3, 0);
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(k, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------- The battle ----------------
export class Battle {
  // mission: { kind: 'battle'|'boss'|'custom', world (theme object), worldIndex, map, enemies: [specs], boss, title }
  // save: the player's save (read only here). hooks: { sfx(name), toast(text) }
  constructor(mission, save, hooks = {}) {
    this.mission = mission;
    this.save = save;
    this.hooks = hooks;
    this.theme = mission.world;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 700);
    this.time = 0;
    this.state = 'play';
    this.mechs = [];
    this.shots = [];
    this.fx = [];
    this.patches = [];
    this.pickups = [];
    this.warnings = [];
    this.tally = { credits: 0, salvage: 0, blocks: 0, kills: 0, lost: 0, strikes: 0, bossDown: false };
    this.strikeCharge = mission.strikeStart ?? (mission.kind === 'boss' ? 50 : 0);
    this.skillCd = 3;
    this.camYaw = Math.PI; // facing north (towards -z) is yaw 0; we start looking north
    this.camYaw = 0;
    this.camPitch = -0.12;
    this.aimPoint = V();
    this.assist = null;
    this.endTimer = 0;
    this.stormTimer = 3;
    this.enemySkillTimer = 12;
    this.diff = diffOf(save);
    this.radio = (ev, name) => this.hooks.radio?.(ev, name);
    this.enemyDmg = (mission.enemyDmg ?? 0.75) * this.diff.dmg;

    this.buildWorld();
    this.spawnSquads();
    this.setupObjective();
    setTimeoutLike(this, 1.2, () => this.radio(this.obj ? this.obj.kind : mission.kind === 'boss' ? 'bossfight' : 'start', mission.boss?.name));
    if (mission.enemies.some(e => !e.boss && CHASSIS[e.chassis]?.cls === 'Titan')) setTimeoutLike(this, 7, () => this.radio('titan'));
    this.drone = { mesh: buildDrone(), pos: V(), zapCd: 1, magnet: 9 + 6 * (save.drone?.magnet || 0), zap: save.drone?.zapper || 0 };
    this.scene.add(this.drone.mesh);
    this.drone.pos.copy(this.player.pos).add(new THREE.Vector3(2, 8, 2));
    this.updateCamera(1);
  }

  // ----- World -----
  buildWorld() {
    const th = this.theme, sc = this.scene;
    sc.background = toonColor(th.sky, 0.2, 0.02);
    sc.fog = new THREE.Fog(toonColor(th.fog, 0.15, 0.04), th.fogNear || 80, th.fogFar || 320);
    this.strikeKind = th.strikes || (th.hazard === 'storm' ? 'bolt' : null);
    const dark = th.atmo === 'dark';
    if (GFX.fancy) { this.sky = skyDome(th.sky, th.fog); sc.add(this.sky); }
    sc.add(new THREE.HemisphereLight(dark ? 0x8aa8d8 : 0xffffff, th.ground, (GFX.fancy ? 0.9 : 1.15) * (dark ? 0.75 : 1)));
    const sun = new THREE.DirectionalLight(dark ? 0xa8c8ff : 0xfff4e6, (GFX.fancy ? 2.4 : 1.6) * (dark ? 0.55 : 1));
    sun.position.set(60, 120, 40);
    sc.add(sun);
    useEnv(sc, 0.6);
    if (GFX.shadows) {
      // Real shadows in a box that follows the player around.
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const sh = sun.shadow.camera;
      sh.left = -75; sh.right = 75; sh.top = 75; sh.bottom = -75; sh.near = 20; sh.far = 320;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35;
      sc.add(sun.target);
      this.sun = sun;
    }
    this.flash = new THREE.PointLight(0xccddff, 0, 120);
    sc.add(this.flash);

    const gsize = HALF * 2 + 400;
    const gtex = GFX.fancy ? groundTexture(th.ground) : null;
    if (gtex) gtex.repeat.set(gsize / (CELL * 2), gsize / (CELL * 2));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(gsize, gsize), gtex ? solid(0xffffff, { map: gtex }) : new THREE.MeshLambertMaterial({ color: th.ground }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = GFX.shadows;
    sc.add(ground);
    if (!gtex) {
      // Street grid lines so the ground does not look empty.
      const grid = new THREE.GridHelper(HALF * 2, GRID / 2, 0x000000, 0x000000);
      grid.material.transparent = true; grid.material.opacity = 0.12;
      grid.position.y = 0.03;
      sc.add(grid);
    }
    // Glowing border.
    const edgeMat = glowMat(0xff7a1a, 1.5);
    for (const [x, z, w, d] of [[0, -HALF, HALF * 2, 0.6], [0, HALF, HALF * 2, 0.6], [-HALF, 0, 0.6, HALF * 2], [HALF, 0, 0.6, HALF * 2]]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), edgeMat);
      e.position.set(x, 0.3, z);
      sc.add(e);
    }
    // Distant mountains.
    const mtnMat = GFX.fancy ? solid(new THREE.Color(th.ground).multiplyScalar(0.75).getHex()) : new THREE.MeshLambertMaterial({ color: new THREE.Color(th.ground).multiplyScalar(0.7) });
    const hillGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let k = 0; k < 26; k++) {
      const a = k / 26 * Math.PI * 2 + rand(-0.1, 0.1), r = rand(140, 220);
      const h = rand(30, 90);
      let m;
      if (GFX.fancy) { m = new THREE.Mesh(hillGeo, mtnMat); const w = rand(28, 55); m.scale.set(w, h, w * rand(0.8, 1.2)); m.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); }
      else { m = new THREE.Mesh(new THREE.ConeGeometry(rand(25, 50), h, 6), mtnMat); m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); }
      sc.add(m);
    }
    // A big moon or planet in the sky.
    const moon = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.planet || '#ffffff'), fog: false }));
    moon.position.set(-180, 160, -320);
    sc.add(moon);
    if (GFX.fancy) {
      // Planet ring.
      const pr = new THREE.Mesh(new THREE.TorusGeometry(48, 3, 6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.planet || '#ffffff').offsetHSL(0.05, 0, 0.1), fog: false }));
      pr.position.copy(moon.position); pr.rotation.set(1.2, 0.3, 0.2);
      sc.add(pr);
    }

    this.particles = new Particles(sc);
    this.blocks = new Blocks(sc, this.mission.map, th, (x, y, z) => this.onBlockDown(x, y, z));

    // Hazard ground tiles.
    const g = this.mission.map.g;
    this.lavaMat = glowMat(0xff5a10, 1.5);
    const iceMat = GFX.fancy ? solid(0xbfe8ff) : new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x335566 });
    const tileGeo = new THREE.PlaneGeometry(CELL, CELL);
    tileGeo.rotateX(-Math.PI / 2);
    const acidMat = glowMat(th.poolColor || 0x7cff4a, 1.3);
    this.acidMat = acidMat;
    const mudMat = GFX.fancy ? solid(th.poolColor || 0x6a5030, { roughness: 0.95 }) : new THREE.MeshLambertMaterial({ color: th.poolColor || 0x6a5030 });
    for (const [type, mat] of [[1, this.lavaMat], [2, iceMat], [3, acidMat], [4, mudMat]]) {
      const cells = [];
      for (let k = 0; k < g.length; k++) if (g[k] === type && !(this.mission.map.h[k] > 0)) cells.push(k);
      if (!cells.length) continue;
      const inst = new THREE.InstancedMesh(tileGeo, mat, cells.length);
      const d = new THREE.Object3D();
      cells.forEach((k, n) => { d.position.set(cellCentre(k % GRID), 0.06, cellCentre(Math.floor(k / GRID))); d.updateMatrix(); inst.setMatrixAt(n, d.matrix); });
      sc.add(inst);
    }

    // Weather and floating bits in the air: snow, spores, sand, ash, bubbles...
    const atmo = th.atmo || (th.hazard === 'ice' ? 'snow' : null);
    const AT = {
      snow:    { n: 900, color: 0xffffff, size: 0.5, vy: -6 },
      spores:  { n: 500, color: 0xb8ff6a, size: 0.45, vy: 0.8, drift: 1.2, glow: true },
      sand:    { n: 1100, color: 0xe0b878, size: 0.4, vy: -1, vx: 22 },
      ash:     { n: 600, color: 0xff9a5a, size: 0.4, vy: -2.5, drift: 1, glow: true },
      bubbles: { n: 500, color: 0xa8f4ff, size: 0.5, vy: 3 },
      motes:   { n: 500, color: th.mote || 0xffffff, size: 0.45, vy: 0.6, drift: 1.5, glow: true },
      embers:  { n: 600, color: 0xffc04a, size: 0.45, vy: 4, drift: 1, glow: true },
      dark:    { n: 300, color: 0x9ae8ff, size: 0.35, vy: 0.4, drift: 0.6, glow: true },
    }[atmo];
    if (AT) {
      const n = GFX.fancy ? AT.n : Math.floor(AT.n * 0.6), pos = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { pos[k * 3] = rand(-60, 60); pos[k * 3 + 1] = rand(0, 50); pos[k * 3 + 2] = rand(-60, 60); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const col = AT.glow && GFX.fancy ? glowColor(AT.color, 1.4) : new THREE.Color(AT.color);
      this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: AT.size }));
      this.snowFx = AT;
      sc.add(this.snow);
    }

    // Shared shot meshes.
    this.shotGeo = new THREE.SphereGeometry(0.35, 6, 4);
    this.rocketGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.4, 6);
    this.rocketGeo.rotateX(Math.PI / 2);
    this.shotMats = new Map();
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    this.beamGeo.translate(0, 0.5, 0);
    this.sphereGeo = new THREE.SphereGeometry(1, 12, 8);
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 32);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 16);
    this.discGeo.rotateX(-Math.PI / 2);
  }

  groundAt(x, z) { const i = cellOf(x), j = cellOf(z); if (i < 0 || j < 0 || i >= GRID || j >= GRID) return 0; return this.mission.map.g[j * GRID + i] || 0; }

  freeSpot(i, j) {
    for (let r = 0; r < 10; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
      const a = i + di, b = j + dj;
      if (a < 1 || b < 1 || a >= GRID - 1 || b >= GRID - 1) continue;
      if (this.blocks.height(a, b) === 0 && !this.taken?.has(a + ',' + b)) { this.taken.add(a + ',' + b); return [a, b]; }
    }
    return [i, j];
  }

  spawnSquads() {
    this.taken = new Set();
    const save = this.save;
    const accent = CLANS[save.clan || 'thornroot'].color;
    const squad = save.squad.map(uid => save.mechs.find(m => m.uid === uid)).filter(Boolean);
    const st = this.mission.map.start;
    squad.forEach((m, n) => {
      const [i, j] = this.freeSpot(st.i + (n - 2) * 3, st.j);
      this.addMech(m, 0, cellCentre(i), cellCentre(j), { accent, clan: save.clan });
    });
    const enemyClan = this.theme.clan;
    const eAccent = CLANS[enemyClan].color;
    const specs = this.mission.enemies;
    specs.forEach((sp, n) => {
      let i, j;
      if (sp.i != null) [i, j] = this.freeSpot(sp.i, sp.j);
      else [i, j] = this.freeSpot(6 + ((n * 7) % (GRID - 12)), 2 + (n % 3) * 2);
      const m = makeEnemyMech(sp);
      this.addMech(m, 1, cellCentre(i), cellCentre(j), { accent: eAccent, clan: enemyClan, boss: sp.boss ? this.mission.boss : null });
    });
    this.player = this.mechs.find(m => m.team === 0);
    this.player.isPlayer = true;
  }

  addMech(data, team, x, z, o) {
    const boss = o.boss;
    const st = mechStats(data);
    const model = buildMech(data.chassis, { team: team ? 'enemy' : 'ally', accent: o.accent, parts: data.parts, paint: team ? null : data.paint, boss: boss ? boss.color : null });
    const scale = boss ? (boss.scale || 5.5) : st.scale;
    const hp = boss ? boss.hp * (this.mission.bossHpMult || 1) * (this.diff?.bossHp || 1) : st.hp;
    const m = {
      id: this.mechs.length, team, data, model, stats: st, clan: o.clan,
      name: boss ? boss.name : (team === 0 && data.name) || CHASSIS[data.chassis].name,
      weapon: (() => {
        const key = WEAPONS[data.weapon] ? data.weapon : 'blaster';
        const w = team === 0 && !boss ? upgradedWeapon(key, weaponLevels(this.save, key)) : WEAPONS[key];
        return Object.assign({}, w, { range: w.range * (st.range || 1) });
      })(),
      backCd: rand(2, 4),
      pos: new THREE.Vector3(x, 0, z), vel: V(), alt: st.fly ? 6 : st.hover ? 1.2 : 0,
      heading: team ? Math.PI : 0, aim: team ? Math.PI : 0, aimPitch: 0,
      hp, maxHp: hp, shield: boss ? hp * 0.2 : st.shield, maxShield: boss ? hp * 0.2 : st.shield, shieldWait: 0,
      cooldown: rand(0.5, 1.5), muzzle: 0, alive: true, deadT: 0,
      frozen: 0, slow: 0, burn: 0, burnDps: 0, cloak: 0, trail: 0, trailDrop: 0,
      scale, radius: model.radius * scale, height: model.height * scale, isBoss: !!boss, boss: boss ? { stomp: 4, volley: 6 } : null,
      ai: { think: 0, target: null, strafe: Math.random() < 0.5 ? 1 : -1, flip: rand(2, 5) }, phase: Math.random() * 6,
    };
    if (boss) m.boss.special = 6; if (boss) m.bossInfo = boss;
    // Enemy Titans and bosses hit a bit softer than yours, so battles stay fair for a young pilot.
    if (boss) m.dmgMult = 2.5; else m.dmgMult = st.dmgMult * (team && st.titan ? 0.6 : 1);
    if (st.titan || boss) m.titan = true;
    model.root.position.set(x, m.alt, z);
    this.scene.add(model.root);
    castShadows(model.root, false);
    // Health bar for everything except the mech you drive.
    const barBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x111111, depthTest: false }));
    const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: team ? 0xff4a3a : 0x5fe08a, depthTest: false }));
    for (const b of [barBg, bar]) { b.center.set(0, 0.5); b.renderOrder = 5; model.root.add(b); }
    m.bar = bar; m.barBg = barBg;
    this.mechs.push(m);
    return m;
  }

  // ----- Main update -----
  update(dt, input) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    if (this.state !== 'play') {
      this.endTimer += dt;
    }
    this.handleInput(dt, input);
    for (const m of this.mechs) this.updateMech(m, dt);
    this.separate();
    this.updateShots(dt);
    this.updateFx(dt);
    this.updatePatches(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateDrone(dt);
    this.blocks.update(dt);
    this.particles.update(dt);
    if (this.state === 'play') {
      this.skillCd = Math.max(0, this.skillCd - dt);
      this.skill2Cd = Math.max(0, (this.skill2Cd || 0) - dt);
      this.dashCd = Math.max(0, (this.dashCd || 0) - dt);
      this.bubbleCd = Math.max(0, (this.bubbleCd || 0) - dt);
      this.enemySkills(dt);
      this.updateObjective(dt);
      if (this.strikeCharge >= 100 && !this.saidStrike) { this.saidStrike = true; this.radio('strike'); }
      if (this.strikeCharge < 100) this.saidStrike = false;
      const p = this.player;
      if (p.alive && p.hp / p.maxHp < 0.3 && this.time > (this.saidLow || 0)) { this.saidLow = this.time + 25; this.radio('low'); }
    }
    this.updateBubble(dt);
    this.updateCamera(dt);
    this.updateAim();
  }

  allies() { return this.mechs.filter(m => m.team === 0 && !m.structure); }
  enemiesOf(team) { return this.mechs.filter(m => m.team !== team && m.alive); }

  handleInput(dt, inp) {
    const p = this.player;
    const sens = inp.touch ? 0.0055 : 0.0032;
    this.camYaw -= (inp.lookDX || 0) * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch - (inp.lookDY || 0) * sens, -0.75, 0.42);
    this.camYaw -= (inp.turn || 0) * 2.2 * dt;
    inp.lookDX = 0; inp.lookDY = 0;
    if (this.state !== 'play' || !p.alive) { p.moveDir = null; return; }
    const f = forward(this.camYaw, tmp1);
    const r = tmp2.set(-f.z, 0, f.x);
    const mv = V().addScaledVector(f, inp.moveY || 0).addScaledVector(r, inp.moveX || 0);
    const len = mv.length();
    p.moveDir = len > 0.08 ? mv.multiplyScalar(Math.min(1, len) / len) : null;
    p.aim = this.camYaw;
    p.aimPitch = this.camPitch;
    const wantFire = inp.fire || (inp.autoFire && this.assist);
    if (wantFire && p.frozen <= 0) this.tryFire(p, this.aimPoint, this.assist);
    if (inp.skill) { inp.skill = false; this.useSkill(p); }
    if (inp.skill2) { inp.skill2 = false; this.useSkill2(p); }
    if (inp.dash) { inp.dash = false; this.dash(); }
    if (inp.bubble) { inp.bubble = false; this.shieldBubble(); }
    if (inp.strike) { inp.strike = false; this.callStrike(); }
    if (inp.swap) { inp.swap = false; this.swap(); }
  }

  swap(index) {
    const allies = this.allies().filter(m => m.alive);
    if (!allies.length) return;
    let next;
    if (index != null) next = this.allies()[index];
    else {
      const all = this.allies();
      const at = all.indexOf(this.player);
      for (let k = 1; k <= all.length; k++) { const c = all[(at + k) % all.length]; if (c.alive) { next = c; break; } }
    }
    if (!next || !next.alive || next === this.player) return;
    this.player.isPlayer = false;
    this.player = next;
    next.isPlayer = true;
    this.camYaw = next.aim;
    this.hooks.sfx?.('swap');
  }

  // ----- Mechs -----
  updateMech(m, dt) {
    if (m.structure) return this.updateStructure(m, dt);
    const mdl = m.model;
    if (!m.alive) {
      m.deadT += dt;
      mdl.root.rotation.z = Math.min(0.5, m.deadT * 0.6) * (m.id % 2 ? 1 : -1);
      mdl.root.position.y = m.alt - Math.min(m.height * 0.3, m.deadT * 2);
      if (Math.random() < dt * 8) this.particles.spawn(m.pos.x + rand(-1, 1) * m.radius, m.alt + m.height * 0.5, m.pos.z + rand(-1, 1) * m.radius, 0, 6, 0, 0.8, 0.8 * m.scale, 0x555555, -2);
      if (m.deadT > 2.6 && mdl.root.visible) { mdl.root.visible = false; this.particles.burst(m.pos.x, m.alt + 1, m.pos.z, 10, 8, 0x5fe1ff, 0.5, 0.6); }
      return;
    }
    // Timers.
    m.frozen = Math.max(0, m.frozen - dt);
    m.slow = Math.max(0, m.slow - dt);
    m.cloak = Math.max(0, m.cloak - dt);
    m.guard = Math.max(0, (m.guard || 0) - dt);
    m.trail = Math.max(0, m.trail - dt);
    m.cooldown -= dt;
    if (m.burn > 0) { m.burn -= dt; this.hurt(m, m.burnDps * dt, null, true); if (Math.random() < dt * 10) this.particles.spawn(m.pos.x + rand(-1, 1), m.alt + rand(1, m.height), m.pos.z + rand(-1, 1), 0, 4, 0, 0.4, 0.5, 0xff7a1a, -3); }
    m.shieldWait -= dt;
    if (m.shieldWait <= 0 && m.shield < m.maxShield) m.shield = Math.min(m.maxShield, m.shield + m.maxShield * 0.18 * (m.stats.regen || 1) * dt);
    if (m.stats.repair && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * m.stats.repair * dt);
    if (m.stats.rockets && this.state === 'play' && m.frozen <= 0) {
      m.backCd -= dt;
      if (m.backCd <= 0) {
        const tgt = m.isPlayer ? (this.assist || this.nearestFoe(m, 70)) : (m.ai.target && m.ai.target.alive && m.ai.target.pos.distanceTo(m.pos) < 70 ? m.ai.target : null);
        m.backCd = tgt ? 4 : 0.5;
        if (tgt) for (const side of [-1, 1]) {
          const from = V().set(m.pos.x + Math.cos(m.aim) * side * m.radius * 0.4, m.alt + m.height * 0.9, m.pos.z - Math.sin(m.aim) * side * m.radius * 0.4);
          this.addShot({ owner: m, team: m.team, pos: from, vel: new THREE.Vector3(side * 6, 25, 0), dmg: 12 * m.dmgMult * (m.team ? this.enemyDmg : 1), splash: 3,
            life: 4, kind: 'rocket', color: 0xffc060, size: m.titan ? 2 : 1, home: tgt, grav: 0 });
        }
      }
    }

    if (!m.isPlayer) this.ai(m, dt);

    // Movement.
    let dir = m.frozen > 0 ? null : m.moveDir;
    let speed = m.stats.speed * (m.isBoss ? 0.75 : 1);
    if (m.slow > 0) speed *= 0.5;
    if (!m.stats.hover && !m.titan && this.groundAt(m.pos.x, m.pos.z) === 4) speed *= 0.55;   // sinking sand and mud
    if (m.trail > 0) speed *= 1.4;
    const ice = !m.stats.hover && this.groundAt(m.pos.x, m.pos.z) === 2;
    const acc = ice ? 1.8 : 10;
    tmp3.set(0, 0, 0);
    if (dir) tmp3.copy(dir).multiplyScalar(speed);
    m.vel.x += (tmp3.x - m.vel.x) * Math.min(1, acc * dt);
    m.vel.z += (tmp3.z - m.vel.z) * Math.min(1, acc * dt);
    this.moveMech(m, m.vel.x * dt, m.vel.z * dt);
    const sp = Math.hypot(m.vel.x, m.vel.z);
    if (sp > 0.5) m.heading += angleDiff(m.heading, Math.atan2(-m.vel.x, -m.vel.z)) * Math.min(1, dt * 8);

    // Flight height follows the rooftops below.
    if (m.stats.fly) {
      let top = 0;
      const r = m.radius + 2;
      for (let i = cellOf(m.pos.x - r + m.vel.x * 0.4); i <= cellOf(m.pos.x + r + m.vel.x * 0.4); i++)
        for (let j = cellOf(m.pos.z - r + m.vel.z * 0.4); j <= cellOf(m.pos.z + r + m.vel.z * 0.4); j++) top = Math.max(top, this.blocks.height(i, j) * CELL);
      const want = Math.max(5, top + 2.5);
      m.alt += (want - m.alt) * Math.min(1, dt * (want > m.alt ? 6 : 2));
    } else if (m.stats.hover) m.alt = 1.2 + Math.sin(this.time * 3 + m.phase) * 0.15;

    // Toxic pools sting like lava, but a little gentler.
    if (!m.stats.hover && this.groundAt(m.pos.x, m.pos.z) === 3) {
      this.hurt(m, (m.titan ? 22 : 10) * dt, null, true);
      if (Math.random() < dt * 8) this.particles.spawn(m.pos.x + rand(-1, 1) * m.radius, 0.5, m.pos.z + rand(-1, 1) * m.radius, 0, 4, 0, 0.5, 0.4, this.theme.poolColor || 0x7cff4a, -2);
    }
    // Lava.
    if (!m.stats.hover && this.groundAt(m.pos.x, m.pos.z) === 1) {
      this.hurt(m, (m.titan ? 30 : 14) * dt, null, true);
      if (Math.random() < dt * 12) this.particles.spawn(m.pos.x + rand(-1, 1) * m.radius, 0.5, m.pos.z + rand(-1, 1) * m.radius, 0, 5, 0, 0.5, 0.4, 0xffb020, -2);
    }
    // Fire trail skill.
    if (m.trail > 0) { m.trailDrop -= dt; if (m.trailDrop <= 0) { m.trailDrop = 0.22; this.addPatch(m.pos.x, m.pos.z, 3.2 * Math.max(1, m.scale * 0.6), 4, 16, m.team); } }

    // Animate.
    const root = mdl.root;
    root.position.set(m.pos.x, m.alt + (m.hop > 0 ? Math.sin(m.hop / 0.45 * Math.PI) * 3 : 0), m.pos.z);
    mdl.legs.rotation.y = m.heading;
    mdl.torso.rotation.y = m.aim;
    m.phase += dt * sp * (m.stats.speed > 12 ? 0.9 : 0.75) / Math.max(0.6, m.scale * 0.6);
    if (mdl.legParts.length) {
      const swing = Math.min(1, sp / 4) * 0.6;
      mdl.legParts[0].rotation.x = Math.sin(m.phase) * swing;
      mdl.legParts[1].rotation.x = -Math.sin(m.phase) * swing;
      mdl.torso.position.y = 3 + Math.abs(Math.cos(m.phase)) * 0.15 * Math.min(1, sp / 4);
    }
    for (const j of mdl.jets) j.scale.y = 0.8 + Math.random() * 0.4;
    // Hit flash, freeze and cloak looks.
    const flash = m.hitT > 0 ? (m.hitT -= dt, 0x662222) : m.frozen > 0 ? 0x2a6a9a : m.burn > 0 ? 0x5a2200 : 0;
    for (const mat of mdl.mats) {
      mat.emissive.setHex(flash);
      const op = m.cloak > 0 ? 0.22 : 1;
      if (mat.opacity !== op) { mat.transparent = op < 1; mat.opacity = op; }
    }
    const showOutline = m.cloak <= 0;
    if (mdl.outlines && mdl.outlinesOn !== showOutline) { mdl.outlinesOn = showOutline; for (const o of mdl.outlines) o.visible = showOutline; }
    // Health bar.
    if (m.isPlayer) { m.bar.visible = m.barBg.visible = false; }
    else {
      m.bar.visible = m.barBg.visible = m.cloak <= 0 || m.team === 0;
      const w = 3 / m.scale, h = 0.35 / m.scale;
      const y = 6.6;
      m.barBg.scale.set(w, h, 1); m.barBg.position.set(-w / 2 / 1, y, 0);
      m.bar.scale.set(w * Math.max(0.001, m.hp / m.maxHp), h * 0.7, 1); m.bar.position.set(-w / 2, y, 0);
      if (m.isBoss) m.bar.visible = m.barBg.visible = false;
    }
    mdl.ring.visible = !m.isPlayer;
  }

  moveMech(m, dx, dz) {
    const r = m.radius * 0.8;
    const tryAxis = (nx, nz) => {
      if (m.stats.fly && m.alt > 3) return true;
      const i0 = cellOf(nx - r), i1 = cellOf(nx + r), j0 = cellOf(nz - r), j1 = cellOf(nz + r);
      let blocked = false;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        if (this.blocks.height(i, j) > 0) {
          if (m.titan) {
            const n = this.blocks.crush(i, j);
            if (n) { this.hooks.sfx?.('crunch'); this.shake(m.isPlayer ? 0.15 : 0.3, m.pos.x, m.pos.z); }
          } else blocked = true;
        }
      }
      return !blocked;
    };
    let nx = THREE.MathUtils.clamp(m.pos.x + dx, -BOUND, BOUND);
    if (tryAxis(nx, m.pos.z)) m.pos.x = nx; else m.vel.x = 0;
    let nz = THREE.MathUtils.clamp(m.pos.z + dz, -BOUND, BOUND);
    if (tryAxis(m.pos.x, nz)) m.pos.z = nz; else m.vel.z = 0;
  }

  separate() {
    const ms = this.mechs;
    for (let a = 0; a < ms.length; a++) {
      const A = ms[a]; if (!A.alive) continue;
      for (let b = a + 1; b < ms.length; b++) {
        const B = ms[b]; if (!B.alive) continue;
        if (A.structure && B.structure) continue;
        if (Math.abs(A.alt - B.alt) > Math.max(A.height, B.height)) continue;
        const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z;
        const min = (A.radius + B.radius) * 0.75;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (min - d) / 2;
          const wa = A.structure ? 0 : B.structure ? 2 : A.titan && !B.titan ? 0.2 : B.titan && !A.titan ? 1.8 : 1;
          A.pos.x -= dx / d * push * wa; A.pos.z -= dz / d * push * wa;
          B.pos.x += dx / d * push * (2 - wa); B.pos.z += dz / d * push * (2 - wa);
        }
      }
    }
  }

  nearestFoe(m, within) {
    let best = null, bd = within;
    for (const o of this.mechs) if (o.alive && o.team !== m.team && o.cloak <= 0) { const d = o.pos.distanceTo(m.pos); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  centre(m, out = V()) { return out.set(m.pos.x, m.alt + m.height * 0.55, m.pos.z); }

  // ----- Computer players -----
  ai(m, dt) {
    const a = m.ai;
    a.think -= dt;
    a.flip -= dt;
    if (a.flip <= 0) { a.flip = rand(2, 5); a.strafe *= -1; }
    if (a.think <= 0 || (a.target && !a.target.alive)) {
      a.think = rand(0.35, 0.7);
      let best = null, bd = 1e9;
      for (const o of this.mechs) {
        if (!o.alive || o.team === m.team) continue;
        const d = o.pos.distanceTo(m.pos);
        if (o.cloak > 0 && d > 10) continue;
        const dd = d - (o.isPlayer ? 15 : 0) - (o.titan ? 10 : 0) - (o.structure ? 25 : 0);
        if (dd < bd) { bd = dd; best = o; }
      }
      a.target = best && best.pos.distanceTo(m.pos) < 150 ? best : null;
    }
    const t = a.target;
    let dir = null;
    if (m.team === 0) {
      // Teammates stay near you unless there is a fight close by.
      const lead = this.player;
      const dLead = m.pos.distanceTo(lead.pos);
      if ((!t || t.pos.distanceTo(lead.pos) > 70) && dLead > 18 + m.radius) {
        dir = tmp1.copy(lead.pos).sub(m.pos).setY(0).normalize().clone();
      }
    }
    if (t) {
      const d = t.pos.distanceTo(m.pos);
      const want = m.weapon.kind === 'flame' ? 9 + t.radius : Math.min(m.weapon.range * 0.6, 45) + t.radius;
      if (!dir) {
        const to = tmp1.copy(t.pos).sub(m.pos).setY(0).normalize();
        if (d > want) dir = to.clone();
        else dir = new THREE.Vector3(-to.z * a.strafe, 0, to.x * a.strafe).addScaledVector(to, d < want * 0.5 ? -0.6 : 0).normalize();
      }
      const yaw = Math.atan2(-(t.pos.x - m.pos.x), -(t.pos.z - m.pos.z));
      m.aim += angleDiff(m.aim, yaw) * Math.min(1, dt * (m.titan ? 2.5 : 4));
      if (m.frozen <= 0 && d < m.weapon.range + t.radius && Math.abs(angleDiff(m.aim, yaw)) < 0.35) {
        const err = m.team ? 2.2 * (this.diff?.err || 1) : 1.2;
        const aimAt = this.centre(t, V()).add(new THREE.Vector3(rand(-err, err), rand(-err, err) * 0.5, rand(-err, err)));
        aimAt.addScaledVector(t.vel, Math.min(1, d / 80) * 0.5);
        this.tryFire(m, aimAt, t);
      }
      if (m.isBoss) this.bossMoves(m, t, dt);
    }
    if (dir) dir = this.steer(m, dir);
    m.moveDir = dir;
  }

  // Turn away from walls the computer would walk into.
  steer(m, dir) {
    if (m.titan || (m.stats.fly && m.alt > 3)) return dir;
    const look = m.radius + 2.5;
    const free = (d) => this.blocks.height(cellOf(m.pos.x + d.x * look), cellOf(m.pos.z + d.z * look)) === 0;
    if (free(dir)) return dir;
    const base = Math.atan2(dir.x, dir.z);
    for (const off of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
      const a = base + off * m.ai.strafe;
      const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      if (free(d)) return d;
    }
    return dir;
  }

  bossMoves(m, t, dt) {
    const b = m.boss;
    b.stomp -= dt; b.volley -= dt;
    const d = t.pos.distanceTo(m.pos);
    if (b.stomp <= 0 && d < m.radius + 16) {
      b.stomp = 7;
      this.ringFx(m.pos.x, m.pos.z, 26, 0.7, this.mission.boss.color);
      this.shake(1, m.pos.x, m.pos.z);
      this.hooks.sfx?.('boom');
      for (const o of this.mechs) if (o.alive && o.team !== m.team && o.pos.distanceTo(m.pos) < m.radius + 18 && o.alt < 4) this.hurt(o, 38 * this.enemyDmg * 1.3, m);
      this.blocks.splash(m.pos.x, 2, m.pos.z, m.radius + 8, 999);
    }
    if (b.volley <= 0 && d < 110) {
      b.volley = 8;
      for (let k = 0; k < 8; k++) {
        const target = this.centre(t, V()).add(new THREE.Vector3(rand(-9, 9), 0, rand(-9, 9)));
        target.y = 0;
        setTimeoutLike(this, k * 0.12, () => this.fireLob(m, target, { dmg: 22 * this.enemyDmg, splash: 5, color: this.mission.boss.color, fire: this.theme.hazard === 'lava' }));
      }
      this.hooks.toast?.(`${m.name} fires a rocket volley!`);
    }
    // A boss from the Boss Builder has a special move of its own.
    const mv = m.bossInfo?.move;
    if (mv && mv !== 'stomp') {
      b.special -= dt;
      if (b.special <= 0 && d < 80) {
        b.special = 10;
        const foes = this.enemiesOf(m.team);
        if (mv === 'freeze') this.doSkill(m, 'frostwake');
        else this.kindSkill(m, { kind: mv, color: m.bossInfo.color, name: m.name }, foes, 2.5);
        this.hooks.toast?.(`${m.name} uses ${BOSS_MOVES[mv] || 'a special move'}!`);
      }
    }
  }

  // ----- Shooting -----
  tryFire(m, aimPoint, target) {
    if (m.cooldown > 0 || !m.alive) return;
    const w = m.weapon;
    m.cooldown = w.rate / (m.stats.rateMult || 1);
    if (m.isBoss) m.cooldown *= 1.4;
    const dmgBase = w.dmg * m.dmgMult * (m.team ? this.enemyDmg : 1);
    const extra = (m.stats.extra || 0) && (w.kind !== 'beam' && w.kind !== 'flame') ? 1 : 0;
    const dmg = dmgBase * (extra === 0 && m.stats.extra ? 1.3 : 1);
    const shots = 1 + extra;
    for (let s = 0; s < shots; s++) {
      const muzzles = m.model.muzzles;
      const mz = muzzles[m.muzzle % muzzles.length];
      m.muzzle++;
      m.model.root.updateMatrixWorld(true);
      const from = mz.getWorldPosition(V());
      const aim = s === 0 ? aimPoint : tmp1.copy(aimPoint).add(new THREE.Vector3(rand(-1.5, 1.5), rand(-0.5, 0.5), rand(-1.5, 1.5)));
      this.fireWeapon(m, w, from, aim, target, dmg);
    }
    if (m.isPlayer || m.isBoss) this.hooks.sfx?.(w.kind === 'beam' ? 'beam' : w.kind === 'flame' ? 'flame' : w.kind === 'rocket' || w.kind === 'lob' ? 'rocket' : 'shot');
  }

  fireWeapon(m, w, from, aimPoint, target, dmg) {
    const dir = V().subVectors(aimPoint, from);
    const dist = dir.length();
    dir.normalize();
    const size = m.titan ? 2.2 : 1;
    if (w.kind === 'beam') return this.fireBeam(m, w, from, dir, dmg, size);
    if (w.kind === 'flame') return this.fireFlame(m, w, from, dir, dmg, size);
    if (w.kind === 'lob') {
      for (let k = 0; k < (w.multi || 1); k++) {
        const at = k ? aimPoint.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6))) : aimPoint;
        this.fireLob(m, at, { dmg, splash: w.splash * (m.titan ? 1.6 : 1), color: w.color, fire: w.fire, chain: w.chain, freeze: w.freeze }, from);
      }
      return;
    }
    const n = w.multi || 1;
    for (let k = 0; k < n; k++) {
      const d = dir.clone();
      if (n > 1) d.add(new THREE.Vector3(rand(-0.15, 0.15), rand(0, 0.2), rand(-0.15, 0.15))).normalize();
      this.addShot({
        owner: m, team: m.team, pos: from.clone(), vel: d.multiplyScalar(w.speed), dmg, splash: w.splash * (m.titan ? 1.5 : 1),
        life: (w.range + 10) / w.speed, kind: w.kind, color: w.color, size, freeze: w.freeze, chain: w.chain, fire: w.fire, burn: w.burn,
        home: w.home ? target : null, grav: 0,
      });
    }
  }

  addShot(s) {
    let mat = this.shotMats.get(s.color);
    if (!mat) { mat = glowMat(s.color, 1.9); this.shotMats.set(s.color, mat); }
    const mesh = new THREE.Mesh(s.kind === 'rocket' || s.kind === 'lob' ? (s.kind === 'lob' ? this.shotGeo : this.rocketGeo) : this.shotGeo, mat);
    mesh.scale.setScalar(s.size * (s.kind === 'lob' ? 1.8 : 1));
    if (s.kind === 'bolt') mesh.scale.z *= 2.5;
    mesh.position.copy(s.pos);
    this.scene.add(mesh);
    s.mesh = mesh;
    this.shots.push(s);
  }

  fireLob(m, target, o, from) {
    from = from || this.centre(m, V()).setY(m.alt + m.height * 0.9);
    const dx = target.x - from.x, dz = target.z - from.z;
    const flat = Math.hypot(dx, dz);
    const t = 0.8 + flat / 70;
    const vy = (target.y - from.y + 0.5 * GRAV * t * t) / t;
    this.addShot({ owner: m, team: m.team, pos: from.clone(), vel: new THREE.Vector3(dx / t, vy, dz / t), dmg: o.dmg, splash: o.splash,
      life: t + 1.5, kind: 'lob', color: o.color, size: m.titan ? 1.8 : 1, fire: o.fire, chain: o.chain, grav: GRAV });
  }

  fireBeam(m, w, from, dir, dmg, size) {
    const p = from.clone();
    let hit = null, len = 0;
    for (len = 0; len < w.range; len += 0.8) {
      p.copy(from).addScaledVector(dir, len);
      if (p.y < 0) break;
      if (this.blocks.solidAt(p.x, p.y, p.z)) { this.blocks.damageAtPoint(p.x, p.y, p.z, dmg); break; }
      hit = this.mechAtPoint(p, m.team);
      if (hit) break;
    }
    if (hit) this.hitMech(hit, dmg, m, w);
    this.particles.burst(p.x, p.y, p.z, 6, 6, w.color, 0.4, 0.4);
    this.beamFx(from, p, w.color, 0.18 * size, 0.15);
  }

  fireFlame(m, w, from, dir, dmg, size) {
    const range = w.range * (m.titan ? 1.8 : 1);
    for (let k = 0; k < 3; k++) {
      const v = dir.clone().multiplyScalar(range * 2.2).add(new THREE.Vector3(rand(-3, 3), rand(-2, 2), rand(-3, 3)));
      this.particles.spawn(from.x, from.y, from.z, v.x, v.y, v.z, 0.45, 0.9 * size, k ? w.color : 0xffd23f, -4);
    }
    for (const o of this.mechs) {
      if (!o.alive || o.team === m.team) continue;
      const c = this.centre(o, tmp1);
      const to = tmp2.subVectors(c, from);
      const d = to.length() - o.radius;
      if (d > range) continue;
      if (to.normalize().dot(dir) > 0.9) this.hitMech(o, dmg, m, w);
    }
    for (let d = 3; d < range; d += 3) {
      const p = tmp1.copy(from).addScaledVector(dir, d);
      if (this.blocks.solidAt(p.x, p.y, p.z)) { this.blocks.damageAtPoint(p.x, p.y, p.z, dmg * 0.6); break; }
    }
  }

  mechAtPoint(p, team) {
    for (const o of this.mechs) {
      if (!o.alive || o.team === team) continue;
      if (p.y < o.alt - 0.5 || p.y > o.alt + o.height) continue;
      const dx = p.x - o.pos.x, dz = p.z - o.pos.z;
      if (dx * dx + dz * dz < o.radius * o.radius) return o;
    }
    return null;
  }

  updateShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      s.life -= dt;
      let done = s.life <= 0;
      let hitMech = null;
      if (s.home && s.home.alive) {
        const want = this.centre(s.home, tmp1).sub(s.pos).normalize().multiplyScalar(s.vel.length());
        s.vel.lerp(want, Math.min(1, dt * 3));
      }
      const steps = Math.max(1, Math.ceil(s.vel.length() * dt / 1.2));
      const sdt = dt / steps;
      for (let k = 0; k < steps && !done; k++) {
        s.vel.y -= s.grav * sdt;
        s.pos.addScaledVector(s.vel, sdt);
        if (s.pos.y <= 0) { s.pos.y = 0.2; done = true; break; }
        if (this.blocks.solidAt(s.pos.x, s.pos.y, s.pos.z)) { done = true; if (!s.splash) this.blocks.damageAtPoint(s.pos.x, s.pos.y, s.pos.z, s.dmg); break; }
        hitMech = this.mechAtPoint(s.pos, s.team);
        if (hitMech) { done = true; break; }
      }
      if (s.kind === 'rocket' && Math.random() < 0.6) this.particles.spawn(s.pos.x, s.pos.y, s.pos.z, rand(-1, 1), rand(-1, 1), rand(-1, 1), 0.35, 0.5 * s.size, 0xbbbbbb, -1);
      if (done) {
        if (s.life > 0 || s.kind === 'lob') this.impact(s, hitMech);
        this.scene.remove(s.mesh);
      } else {
        s.mesh.position.copy(s.pos);
        s.mesh.lookAt(tmp2.copy(s.pos).add(s.vel));
        keep.push(s);
      }
    }
    this.shots = keep;
  }

  impact(s, hitMech) {
    const w = { freeze: s.freeze, chain: s.chain, burn: s.burn };
    if (hitMech) this.hitMech(hitMech, s.dmg, s.owner, w);
    if (s.splash) {
      this.explode(s.pos.x, s.pos.y, s.pos.z, s.splash, s.dmg * 0.8, s.team, s.owner, hitMech, s.color);
      if (s.fire) this.addPatch(s.pos.x, s.pos.z, s.splash * 0.8, 4, 14, s.team);
      if (s.chain && !hitMech) {
        const near = this.enemiesOf(s.team).filter(o => o.pos.distanceTo(s.pos) < s.splash + 10)[0];
        if (near) this.chainFrom(near, s.dmg * 0.6, s.owner, s.chain, s.pos.clone());
      }
    } else {
      this.particles.burst(s.pos.x, s.pos.y, s.pos.z, 4, 5, s.color, 0.35 * s.size, 0.35);
    }
  }

  explode(x, y, z, r, dmg, team, owner, skip, color = 0xffa040) {
    this.particles.burst(x, y, z, Math.min(30, 8 + r * 2), r * 2, 0xffa040, 0.7, 0.6);
    this.particles.burst(x, y, z, 6, r, 0x555555, 1, 0.9);
    this.flashFx(x, y, z, r, color);
    this.blocks.splash(x, y, z, r, dmg);
    for (const o of this.mechs) {
      if (!o.alive || o.team === team || o === skip) continue;
      const d = this.centre(o, tmp1).distanceTo(tmp2.set(x, y, z)) - o.radius;
      if (d < r) this.hurt(o, dmg * (1 - Math.max(0, d) / r * 0.6), owner);
    }
    if (r > 3) { this.hooks.sfx?.('boom'); this.shake(Math.min(0.7, r / 12), x, z); }
  }

  hitMech(o, dmg, owner, w) {
    this.hurt(o, dmg, owner);
    if (w?.freeze) o.slow = Math.max(o.slow, 2.2);
    if (w?.burn) { o.burn = 3; o.burnDps = Math.max(o.burnDps || 0, dmg * 0.8); }
    if (w?.chain) this.chainFrom(o, dmg * 0.6, owner, w.chain, null, true);
  }

  chainFrom(first, dmg, owner, n, fromPoint, skipFirst) {
    const hitList = [first];
    let prev = fromPoint || this.centre(first, V());
    if (!skipFirst) { this.beamFx(prev, this.centre(first, V()), 0xfff27a, 0.15, 0.2); this.hurt(first, dmg, owner); }
    prev = this.centre(first, V());
    for (let k = 0; k < n; k++) {
      const cand = this.enemiesOf(owner ? owner.team : 1 - first.team).filter(o => !hitList.includes(o) && o.pos.distanceTo(hitList[hitList.length - 1].pos) < 22 + o.radius);
      if (!cand.length) break;
      cand.sort((a, b) => a.pos.distanceTo(prev) - b.pos.distanceTo(prev));
      const o = cand[0];
      const c = this.centre(o, V());
      this.lightningFx(prev, c, 0xfff27a);
      this.hurt(o, dmg, owner);
      hitList.push(o);
      prev = c;
    }
  }

  // Damage with shields first. quiet = no hit flash (burning, lava).
  hurt(o, dmg, src, quiet) {
    if (!o.alive || dmg <= 0) return;
    if (o.team === 0) dmg *= (o.isPlayer ? 0.7 : 0.8) * (this.diff?.taken || 1);   // kinder to your own squad
    // The strike meter fills from your squad's hits, but not while a strike is landing.
    if (src && src.team === 0 && this.state === 'play' && this.time > (this.strikeQuiet || 0)) this.strikeCharge = Math.min(100, this.strikeCharge + dmg * (src.isPlayer ? 0.22 : 0.08) * (src.stats?.charge || 1));
    if (o.guard > 0) dmg *= 0.45;
    if (o.bubble > 0) { this.particles.burst(o.pos.x, o.alt + o.height * 0.5, o.pos.z, 2, 4, 0x5fe1ff, 0.3, 0.3); return; }
    if (o.structure) o.hitT = 0.1;
    o.shieldWait = 3;
    const s = Math.min(o.shield, dmg);
    o.shield -= s;
    o.hp -= dmg - s;
    if (!quiet) o.hitT = 0.08;
    if (o.isPlayer && !quiet) this.hurtFlash = 0.25;
    if (o.hp <= 0) this.kill(o, src);
  }

  kill(o, src) {
    if (o.structure) {
      o.alive = false; o.hp = 0;
      this.explode(o.pos.x, 3, o.pos.z, 10, 0, 0, null, o, 0xffa040);
      this.hooks.sfx?.('bigboom');
      this.hooks.toast?.(`The ${o.name} was destroyed!`);
      this.radio?.('lost', o.name);
      o.model.root.visible = false;
      this.finish(false);
      return;
    }
    o.alive = false; o.hp = 0; o.deadT = 0;
    this.explode(o.pos.x, o.alt + o.height * 0.4, o.pos.z, Math.max(4, o.radius * 1.4), 0, o.team, null, o, 0xffa040);
    this.particles.burst(o.pos.x, o.alt + o.height * 0.5, o.pos.z, 16, 9, 0x8a8f99, 0.8 * Math.min(3, o.scale), 1.2);
    this.hooks.sfx?.('bigboom');
    if (o.team === 1) {
      this.tally.kills++;
      const sal = o.isBoss ? 8 : o.titan ? 5 : 1;
      for (let k = 0; k < sal; k++) this.dropPickup('salvage', 1, o.pos, o.radius);
      for (let k = 0; k < (o.isBoss ? 10 : o.titan ? 6 : 3); k++) this.dropPickup('cash', 15, o.pos, o.radius);
      if (o.isBoss) { this.tally.bossDown = true; this.hooks.toast?.(`${o.name} is down!`); }
      if (!this.enemiesOf(0).length) this.allEnemiesDown();
      else if (o.isBoss) this.radio?.('bossdown', o.name);
    } else {
      this.tally.lost++;
      this.hooks.toast?.(`${o.name} powered down. The tow crew will bring it home.`);
      this.radio?.('down', o.name);
      if (o.isPlayer) setTimeoutLike(this, 1.2, () => { if (!this.player.alive) this.swap(); });
      if (!this.allies().some(m => m.alive)) this.finish(false);
    }
  }

  finish(won) {
    if (this.state !== 'play') return;
    this.state = won ? 'won' : 'lost';
    this.radio(won ? 'win' : 'lose');
    this.endTimer = 0;
    this.hooks.sfx?.(won ? 'win' : 'lose');
  }

  // ----- Missions with goals: defend, escort, beacons, boss rush -----
  setupObjective() {
    const mi = this.mission, k = mi.kind;
    this.obj = null;
    this.spawnLeft = [];
    if (!['defend', 'escort', 'beacons', 'rush'].includes(k)) return;
    const st = mi.map.start;
    const hpMul = this.diff.taken < 1 ? 1.4 : 1;
    if (k === 'defend') {
      const [i, j] = this.freeSpot(st.i, st.j - 4);
      const s = this.addStructure('dropship', cellCentre(i), cellCentre(j), 900 * hpMul, 'Mothership lander', 7, 9);
      this.obj = { kind: k, s, wave: 1, waves: mi.waves || 3, next: 0 };
    } else if (k === 'escort') {
      const [i, j] = this.freeSpot(st.i, st.j - 3);
      const s = this.addStructure('convoy', cellCentre(i), cellCentre(j), 800 * hpMul, 'supply convoy', 3.6, 5);
      this.obj = { kind: k, s, startZ: s.pos.z, endZ: -HALF + CELL * 3, reinforce: 22 };
    } else if (k === 'beacons') {
      const spots = [[8, 12], [GRID - 9, 16], [Math.floor(GRID / 2), 5]];
      const beacons = spots.map(([i0, j0]) => {
        const [i, j] = this.freeSpot(i0, j0);
        return this.addBeacon(cellCentre(i), cellCentre(j));
      });
      this.obj = { kind: k, beacons, reinforce: 20 };
    } else if (k === 'rush') {
      this.obj = { kind: k, bosses: (mi.rush || []).slice(), done: 0, total: (mi.rush || []).length, next: 0.5 };
    }
  }

  addStructure(type, x, z, hp, name, radius, height) {
    const root = buildStructure(type);
    root.position.set(x, 0, z);
    this.scene.add(root);
    castShadows(root, false);
    const beam = new THREE.Mesh(this.beamGeo, glowMat(0x5fe1ff, 1.5, { transparent: true, opacity: 0.35, depthWrite: false }));
    beam.scale.set(0.6, 60, 0.6); beam.userData.noShadow = true;
    root.add(beam);
    const s = { id: this.mechs.length, team: 0, structure: type, name, model: { root }, pos: new THREE.Vector3(x, 0, z), vel: V(), alt: 0,
      hp, maxHp: hp, shield: 0, maxShield: 0, shieldWait: 0, alive: true, radius, height, scale: 1, cloak: 0, frozen: 0, slow: 0, burn: 0, burnDps: 0,
      ai: { target: null }, stats: {}, data: {}, weapon: WEAPONS.blaster, guard: 0, hitT: 0 };
    this.mechs.push(s);
    return s;
  }

  addBeacon(x, z) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 1, 16), solid(0x3a4458));
    base.position.y = 0.5; g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 7, 8), solid(0x8a94a8)); pole.position.y = 4; g.add(pole);
    const lampMat = glowMat(0xff3b30, 2);
    const lamp = new THREE.Mesh(this.sphereGeo, lampMat); lamp.scale.setScalar(1); lamp.position.y = 8; g.add(lamp);
    const ring = new THREE.Mesh(this.ringGeo, glowMat(0xffffff, 1.2, { transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    ring.scale.setScalar(9); ring.position.y = 0.15; g.add(ring);
    const beam = new THREE.Mesh(this.beamGeo, glowMat(0xff3b30, 1.4, { transparent: true, opacity: 0.3, depthWrite: false }));
    beam.scale.set(0.5, 70, 0.5); g.add(beam);
    g.position.set(x, 0, z);
    this.scene.add(g);
    return { x, z, g, lampMat, beam, ring, p: 0, done: false };
  }

  updateStructure(s, dt) {
    s.hitT = Math.max(0, (s.hitT || 0) - dt);
    if (!s.alive) return;
    if (s.structure === 'convoy' && this.state === 'play') {
      // The convoy rolls north when no enemy is right next to it, and smashes through buildings.
      const near = this.enemiesOf(0).some(o => o.pos.distanceTo(s.pos) < 14);
      const sp = near ? 1.2 : 3.4;
      const nz = s.pos.z - sp * dt;
      const r = 2.5;
      for (let i = cellOf(s.pos.x - r); i <= cellOf(s.pos.x + r); i++) for (let j = cellOf(nz - r); j <= cellOf(nz + r); j++) {
        if (this.blocks.height(i, j) > 0 && this.blocks.crush(i, j)) { this.hooks.sfx?.('crunch'); this.shake(0.15, s.pos.x, s.pos.z); }
      }
      s.pos.z = nz;
      s.model.root.position.set(s.pos.x, 0, s.pos.z);
      for (const w of s.model.root.userData.wheels || []) w.rotation.x -= sp * dt;
    }
  }

  allEnemiesDown() {
    const o = this.obj;
    if (!o) return this.finish(true);
    if (o.kind === 'defend') {
      if (o.wave >= o.waves) return this.finish(true);
      o.next = 4;
      this.hooks.toast?.(`Wave ${o.wave} cleared! Next wave coming...`);
      this.radio?.('wave');
    } else if (o.kind === 'rush') {
      if (!o.bosses.length) return this.finish(true);
      o.next = 3;
      this.hooks.toast?.(`Boss ${o.done} of ${o.total} down! The next one is coming.`);
    }
  }

  spawnEnemy(spec, i0, j0) {
    const [i, j] = this.freeSpot(i0, j0);
    const clan = this.theme.clan, accent = CLANS[clan].color;
    const m = makeEnemyMech(spec);
    const e = this.addMech(m, 1, cellCentre(i), cellCentre(j), { accent, clan, boss: spec.boss || null });
    if (spec.boss) e.name = spec.boss.name;
    this.particles.burst(e.pos.x, 3, e.pos.z, 16, 8, 0xff3b30, 0.6, 0.6);
    return e;
  }

  // A fresh group of enemies, about as strong as the opening group.
  reinforce(n) {
    const pool = this.mission.enemies.filter(e => !e.boss && CHASSIS[e.chassis]?.cls !== 'Titan');
    if (!pool.length) return;
    const side = Math.random() < 0.5 ? 4 : GRID - 5;
    for (let k = 0; k < n; k++) this.spawnEnemy(pool[(k + Math.floor(this.time)) % pool.length], side + rand(-2, 2) | 0, 2 + k * 2);
  }

  updateObjective(dt) {
    const o = this.obj;
    if (!o) return;
    if (o.kind === 'defend' && o.next > 0) {
      o.next -= dt;
      if (o.next <= 0) {
        o.wave++;
        const n = Math.min(10, Math.round(this.mission.enemies.length * (0.8 + o.wave * 0.25)));
        this.reinforce(n);
        if (o.wave === o.waves && this.mission.waveTitan) this.spawnEnemy({ chassis: 'skybreaker', weapon: 'rocket', lvl: 1 }, GRID / 2, 2);
        this.hooks.toast?.(`Wave ${o.wave} of ${o.waves}!`);
        this.hooks.sfx?.('alarm');
      }
    } else if (o.kind === 'escort') {
      if (o.s.alive && o.s.pos.z <= o.endZ) { this.hooks.toast?.('The convoy made it through!'); this.radio?.('safe'); return this.finish(true); }
      o.reinforce -= dt;
      if (o.reinforce <= 0) { o.reinforce = 24; this.reinforce(3); this.radio?.('more'); }
    } else if (o.kind === 'beacons') {
      for (const bc of o.beacons) {
        if (bc.done) continue;
        const friend = this.allies().some(m => m.alive && Math.hypot(m.pos.x - bc.x, m.pos.z - bc.z) < 9 + m.radius * 0.5);
        const foe = this.enemiesOf(0).some(m => Math.hypot(m.pos.x - bc.x, m.pos.z - bc.z) < 9 + m.radius * 0.5);
        if (friend && !foe) bc.p = Math.min(1, bc.p + dt / 5);
        bc.ring.material.color.setHex(friend && !foe ? 0x5fe1ff : foe ? 0xff3b30 : 0xffffff);
        if (bc.p >= 1) {
          bc.done = true;
          bc.lampMat.color.copy(glowColor(0x5fe1ff, 2)); bc.beam.material.color.copy(glowColor(0x5fe1ff, 1.4));
          this.hooks.toast?.(`Beacon captured! ${o.beacons.filter(x => x.done).length} of ${o.beacons.length}`);
          this.hooks.sfx?.('medal');
        }
      }
      if (o.beacons.every(x => x.done)) { this.radio?.('safe'); return this.finish(true); }
      o.reinforce -= dt;
      if (o.reinforce <= 0) { o.reinforce = 22; this.reinforce(3); this.radio?.('more'); }
    } else if (o.kind === 'rush' && o.next > 0) {
      o.next -= dt;
      if (o.next <= 0 && o.bosses.length) {
        const bs = o.bosses.shift();
        o.done++;
        this.mission.boss = bs.boss;
        this.spawnEnemy({ chassis: bs.chassis, weapon: bs.weapon, lvl: bs.lvl, boss: bs.boss }, 20, 4);
        for (let k = 0; k < 2; k++) this.spawnEnemy({ chassis: 'bulwark', weapon: 'blaster', lvl: bs.lvl }, 14 + k * 12, 4);
        this.hooks.toast?.(`Boss ${o.done} of ${o.total}: ${bs.boss.name}!`);
        this.radio?.('boss', bs.boss.name);
        this.hooks.sfx?.('alarm');
      }
    }
  }

  objectiveText() {
    const o = this.obj;
    if (!o) return null;
    const pct = (s) => Math.max(0, Math.round(s.hp / s.maxHp * 100)) + '%';
    if (o.kind === 'defend') return `Wave ${o.wave} of ${o.waves} · Lander ${pct(o.s)}`;
    if (o.kind === 'escort') return `Convoy ${Math.round(Math.min(1, (o.startZ - o.s.pos.z) / (o.startZ - o.endZ)) * 100)}% there · Armour ${pct(o.s)}`;
    if (o.kind === 'beacons') { const n = o.beacons.filter(x => x.done).length, cur = o.beacons.find(x => !x.done && x.p > 0); return `Beacons ${n} of ${o.beacons.length}` + (cur ? ` · capturing ${Math.round(cur.p * 100)}%` : ''); }
    if (o.kind === 'rush') return `Boss rush: ${o.done} of ${o.total}`;
    return null;
  }

  // ----- Mech moves: jump-jet dash and shield bubble -----
  dash() {
    const p = this.player;
    if ((this.dashCd || 0) > 0 || !p.alive || this.state !== 'play' || p.frozen > 0) return false;
    this.dashCd = 3.5;
    const dir = p.moveDir ? p.moveDir.clone() : forward(this.camYaw, V());
    dir.setY(0).normalize();
    const dist = 16;
    for (let k = 0; k < 8; k++) this.moveMech(p, dir.x * dist / 8, dir.z * dist / 8);
    p.vel.set(dir.x * 18, 0, dir.z * 18);
    p.hop = 0.45;
    this.particles.burst(p.pos.x, p.alt + 1, p.pos.z, 18, 8, 0x9fe8ff, 0.5, 0.5);
    this.hooks.sfx?.('swap');
    return true;
  }

  shieldBubble() {
    const p = this.player;
    if ((this.bubbleCd || 0) > 0 || !p.alive || this.state !== 'play') return false;
    this.bubbleCd = 16;
    p.bubble = 4.5;
    if (!this.bubbleMesh) {
      this.bubbleMesh = new THREE.Mesh(this.sphereGeo, glowMat(0x5fe1ff, 1.2, { transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      this.bubbleMesh.userData.noShadow = true;
      this.scene.add(this.bubbleMesh);
    }
    this.hooks.sfx?.('heal');
    return true;
  }

  updateBubble(dt) {
    for (const m of this.mechs) if (m.bubble > 0) m.bubble = Math.max(0, m.bubble - dt);
    for (const m of this.mechs) if (m.hop > 0) m.hop = Math.max(0, m.hop - dt);
    const p = this.player, bm = this.bubbleMesh;
    if (!bm) return;
    bm.visible = p.bubble > 0 && p.alive;
    if (bm.visible) {
      bm.position.set(p.pos.x, p.alt + p.height * 0.5, p.pos.z);
      bm.scale.setScalar(Math.max(p.radius, p.height * 0.6) * 1.25 * (1 + Math.sin(this.time * 12) * 0.02));
      bm.material.opacity = 0.18 + (p.bubble < 1 ? Math.sin(this.time * 30) * 0.1 : 0.08);
    }
  }

  // ----- Clan skills -----
  useSkill(m) {
    if (this.skillCd > 0 || !m.alive || this.state !== 'play') return false;
    const clan = this.save.clan || 'thornroot';
    this.skillCd = CLANS[clan].cooldown;
    this.doSkill(m, clan);
    return true;
  }

  // A second skill borrowed from a clan you beat.
  useSkill2(m) {
    const clan = this.save.allyClan;
    if (!clan || !CLANS[clan] || (this.skill2Cd || 0) > 0 || !m.alive || this.state !== 'play') return false;
    this.skill2Cd = CLANS[clan].cooldown || 20;
    this.doSkill(m, clan);
    return true;
  }

  doSkill(m, clan) {
    const foes = this.enemiesOf(m.team);
    const power = m.titan ? 2.5 : 1;
    if (clan === 'thornroot') {
      for (const a of this.mechs) if (a.alive && a.team === m.team) {
        a.hp = Math.min(a.maxHp, a.hp + a.maxHp * (m.team ? 0.2 : 0.4)); a.shield = a.maxShield;
        this.particles.burst(a.pos.x, a.alt + a.height * 0.5, a.pos.z, 14, 6, 0x3fae5a, 0.5, 0.9, -4);
      }
      this.hooks.sfx?.('heal');
    } else if (clan === 'frostwake') {
      this.ringFx(m.pos.x, m.pos.z, 28, 0.6, 0x6fd3ff);
      for (const o of foes) if (o.pos.distanceTo(m.pos) < 28 + o.radius) { o.frozen = o.team === 0 ? 1.5 : (o.isBoss ? 1.5 : 3.5); }
      this.hooks.sfx?.('freeze');
    } else if (clan === 'voltkin') {
      const near = foes.filter(o => o.pos.distanceTo(m.pos) < 50).sort((a, b) => a.pos.distanceTo(m.pos) - b.pos.distanceTo(m.pos))[0];
      if (near) {
        const from = this.centre(m, V());
        this.lightningFx(from, this.centre(near, V()), 0xffd23f);
        this.hurt(near, 40 * power * (m.team ? this.enemyDmg : 1), m);
        this.chainFrom(near, 35 * power * (m.team ? this.enemyDmg : 1), m, 4, null, true);
      }
      this.hooks.sfx?.('zap');
    } else if (clan === 'emberfang') {
      m.trail = 6; m.trailDrop = 0;
      this.hooks.sfx?.('flame');
    } else if (clan === 'shadevale') {
      m.cloak = 5;
      for (const o of foes) if (o.ai.target === m) o.ai.target = null;
      this.hooks.sfx?.('cloak');
    } else this.kindSkill(m, CLANS[clan], foes, power);
    if (m.team === 0) this.hooks.toast?.(CLANS[clan].skill + '!');
  }

  // Skills of the clans from the far sectors.
  kindSkill(m, c, foes, power) {
    const mine = m.team ? this.enemyDmg : 1;
    const target = (m.ai?.target && m.ai.target.alive ? m.ai.target : null) || foes.filter(o => o.alive).sort((a, b) => a.pos.distanceTo(m.pos) - b.pos.distanceTo(m.pos))[0];
    const slam = (r, dmg, burn) => {
      this.ringFx(m.pos.x, m.pos.z, r, 0.6, c.color);
      this.particles.burst(m.pos.x, 1, m.pos.z, 24, r * 0.8, c.color, 0.6, 0.8);
      this.blocks.splash(m.pos.x, 3, m.pos.z, r * 0.5, 60);
      this.shake(0.5, m.pos.x, m.pos.z);
      for (const o of foes) if (o.alive && o.pos.distanceTo(m.pos) < r + o.radius && o.alt < 5) {
        this.hurt(o, dmg * power * mine, m);
        if (burn) { o.burn = 3; o.burnDps = Math.max(o.burnDps || 0, 7 * mine); }
      }
    };
    if (c.kind === 'guard') {
      for (const a of this.mechs) if (a.alive && a.team === m.team) {
        a.guard = 6;
        this.particles.burst(a.pos.x, a.alt + a.height * 0.5, a.pos.z, 12, 5, c.color, 0.5, 0.9, -3);
      }
      this.hooks.sfx?.('heal');
    } else if (c.kind === 'missiles') {
      if (target) for (let k = 0; k < 6; k++) setTimeoutLike(this, k * 0.12, () => {
        if (!m.alive) return;
        const from = this.centre(m, V()).setY(m.alt + m.height);
        this.addShot({ owner: m, team: m.team, pos: from, vel: new THREE.Vector3(rand(-8, 8), 22, rand(-8, 8)), dmg: 10 * power * mine, splash: 3,
          life: 4, kind: 'rocket', color: c.color, size: m.titan ? 2 : 1, home: target, grav: 0 });
      });
      this.hooks.sfx?.('rocket');
    } else if (c.kind === 'quake') {
      slam(18, 30);
      this.hooks.sfx?.('boom');
    } else if (c.kind === 'flare') {
      this.flashFx(m.pos.x, m.alt + m.height * 0.5, m.pos.z, 8, c.color);
      slam(16, 22, true);
      this.hooks.sfx?.('laser');
    } else if (c.kind === 'warp' && target) {
      this.particles.burst(m.pos.x, m.alt + 2, m.pos.z, 20, 8, c.color, 0.6, 0.6);
      const a = Math.random() * Math.PI * 2, d = 9 + target.radius + m.radius;
      const nx = THREE.MathUtils.clamp(target.pos.x + Math.cos(a) * d, -BOUND, BOUND), nz = THREE.MathUtils.clamp(target.pos.z + Math.sin(a) * d, -BOUND, BOUND);
      if (!this.blocks.solidAt(nx, 1, nz)) { m.pos.x = nx; m.pos.z = nz; }
      this.particles.burst(m.pos.x, m.alt + 2, m.pos.z, 20, 8, c.color, 0.6, 0.6);
      slam(9, 20);
      this.hooks.sfx?.('cloak');
    } else if (c.kind === 'gravity') {
      this.ringFx(m.pos.x, m.pos.z, 30, 0.8, c.color);
      for (const o of foes) {
        const d = o.pos.distanceTo(m.pos);
        if (!o.alive || d > 30 + o.radius || o.isBoss || o.structure) continue;
        const pull = Math.max(0, d - m.radius - o.radius - 4) * 0.45;
        const dir = tmp1.copy(m.pos).sub(o.pos).setY(0).normalize();
        this.moveMech(o, dir.x * pull, dir.z * pull);
        o.slow = Math.max(o.slow, 3);
        this.particles.burst(o.pos.x, o.alt + 2, o.pos.z, 8, 4, c.color, 0.5, 0.6);
      }
      this.hooks.sfx?.('freeze');
    } else if (c.kind === 'firestorm' && target) {
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2, r = k ? 7 : 0;
        this.addPatch(target.pos.x + Math.cos(a) * r, target.pos.z + Math.sin(a) * r, 3.6, 5, 14 * (m.team ? 1 : 1.5), m.team);
      }
      this.hooks.sfx?.('flame');
    }
  }

  enemySkills(dt) {
    this.enemySkillTimer -= dt;
    if (this.enemySkillTimer > 0) return;
    this.enemySkillTimer = rand(15, 22);
    const clan = this.theme.clan;
    const users = this.mechs.filter(m => m.team === 1 && m.alive && m.ai.target && m.ai.target.pos.distanceTo(m.pos) < 40);
    if (!users.length) return;
    const m = users[Math.floor(Math.random() * users.length)];
    this.hooks.toast?.(`Enemy ${CLANS[clan].name} uses ${CLANS[clan].skill}!`);
    this.doSkill(m, clan);
  }

  // ----- Mothership strikes -----
  callStrike() {
    if (this.strikeCharge < 100 || this.state !== 'play') return false;
    this.strikeCharge = 0;
    this.strikeQuiet = this.time + 4.5;
    this.tally.strikes++;
    const kind = STRIKES[this.save.strike] && this.save.strikes[this.save.strike] ? this.save.strike : 'laser';
    const at = this.aimPoint.clone(); at.y = 0;
    this.hooks.toast?.(`${STRIKES[kind].name} incoming!`);
    this.hooks.sfx?.('alarm');
    const r = { laser: 9, rain: 14, emp: 30, hammer: 18, sweep: 9 }[kind] || 9;
    const yaw = this.camYaw;
    this.warnings.push({ x: at.x, z: at.z, r, t: 0, delay: 1.2, kind, yaw,
      mesh: this.ringFx(at.x, at.z, r, 1.2, kind === 'emp' ? 0x5fe1ff : 0xff3b30, true) });
    return true;
  }

  runStrike(w) {
    if (w.kind === 'sweep') {
      // Five lasers march away from you, one after another.
      const f = forward(w.yaw ?? this.camYaw, V());
      for (let k = 0; k < 5; k++) setTimeoutLike(this, k * 0.45, () => this.runStrike({ ...w, kind: 'laser', x: w.x + f.x * k * 11, z: w.z + f.z * k * 11, short: true }));
      return;
    }
    if (w.kind === 'emp') {
      this.ringFx(w.x, w.z, w.r, 0.8, 0x5fe1ff);
      this.flash.position.set(w.x, 20, w.z); this.flash.intensity = 35;
      for (const o of this.mechs) if (o.alive && o.team === 1 && Math.hypot(o.pos.x - w.x, o.pos.z - w.z) < w.r + o.radius) {
        o.frozen = o.isBoss ? 2 : 4;
        this.hurt(o, o.isBoss ? 40 : 30, this.player);
        this.lightningFx(new THREE.Vector3(w.x, 30, w.z), this.centre(o, V()), 0x9ff0ff, 0.25);
      }
      this.hooks.sfx?.('zap');
      return;
    }
    if (w.kind === 'hammer') {
      const block = new THREE.Mesh(new THREE.BoxGeometry(10, 16, 10), solid(0x8a94a8, { metalness: 0.6, roughness: 0.4 }));
      const from = new THREE.Vector3(w.x, 160, w.z);
      this.scene.add(block);
      this.fx.push({ t: 0, life: 0.7, update: (f) => { block.position.lerpVectors(from, new THREE.Vector3(w.x, 8, w.z), Math.min(1, (f.t / 0.7) ** 2)); },
        end: () => {
          this.explode(w.x, 2, w.z, w.r, 0, 0, this.player, null, 0xffd080);
          this.blocks.splash(w.x, 6, w.z, w.r, 400);
          this.blocks.splash(w.x, 20, w.z, w.r, 400);
          for (const o of this.mechs) if (o.alive && o.team === 1 && Math.hypot(o.pos.x - w.x, o.pos.z - w.z) < w.r + o.radius) this.hurt(o, o.isBoss ? 160 : 220, this.player);
          this.shake(1, w.x, w.z);
          this.fx.push({ t: 0, life: 1.2, update: (f2) => { block.position.y = 8 - f2.t * 12; }, end: () => { this.scene.remove(block); block.geometry.dispose(); block.material.dispose(); } });
        } });
      this.hooks.sfx?.('alarm');
      return;
    }
    if (w.kind === 'laser') {
      const mat = glowMat(0xff4040, 2.2, { transparent: true, opacity: 0.8 });
      const beam = new THREE.Mesh(this.beamGeo, mat);
      beam.position.set(w.x, 0, w.z);
      beam.scale.set(4, 300, 4);
      this.scene.add(beam);
      const core = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      core.position.copy(beam.position); core.scale.set(1.6, 300, 1.6);
      this.scene.add(core);
      let ticks = 0;
      this.fx.push({ t: 0, life: w.short ? 1.2 : 2.6, update: (f, dt) => {
        f.tick = (f.tick || 0) - dt;
        beam.scale.x = beam.scale.z = 4 + Math.sin(f.t * 40) * 0.6;
        if (f.tick <= 0) {
          f.tick = 0.22; ticks++;
          this.blocks.splash(w.x, 8, w.z, w.r, 60);
          this.blocks.splash(w.x, 24, w.z, w.r, 60);
          for (const o of this.mechs) if (o.alive && o.team === 1 && Math.hypot(o.pos.x - w.x, o.pos.z - w.z) < w.r + o.radius) this.hurt(o, o.isBoss ? 70 : 55, this.player);
          this.particles.burst(w.x + rand(-4, 4), 1, w.z + rand(-4, 4), 10, 10, 0xffa040, 0.7, 0.7);
          this.shake(0.35, w.x, w.z);
        }
      }, end: () => { this.scene.remove(beam); this.scene.remove(core); mat.dispose(); } });
      this.hooks.sfx?.('laser');
    } else {
      for (let k = 0; k < 20; k++) {
        setTimeoutLike(this, k * 0.1, () => {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * w.r;
          const x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r;
          this.addShot({ owner: this.player, team: 0, pos: new THREE.Vector3(x + 10, 90, z + 10), vel: new THREE.Vector3(-8, -80, -8), dmg: 45, splash: 5,
            life: 3, kind: 'rocket', color: 0xffa040, size: 1.6, grav: 0 });
        });
      }
    }
  }

  // ----- Hazards -----
  updateHazards(dt) {
    if (this.lavaMat) { this.lavaMat.color.setHSL(0.05 + Math.sin(this.time * 2) * 0.015, 1, 0.5 + Math.sin(this.time * 3) * 0.06); if (GFX.fancy) this.lavaMat.color.multiplyScalar(1.5); }
    if (this.snow) {
      const pos = this.snow.geometry.attributes.position, A = this.snowFx;
      const t = this.time;
      for (let k = 0; k < pos.count; k++) {
        let y = pos.getY(k) + dt * A.vy;
        if (y < 0) y += 50; else if (y > 50) y -= 50;
        pos.setY(k, y);
        if (A.vx || A.drift) {
          let x = pos.getX(k) + dt * ((A.vx || 0) + (A.drift ? Math.sin(t + k) * A.drift : 0));
          if (x > 60) x -= 120; else if (x < -60) x += 120;
          pos.setX(k, x);
        }
      }
      pos.needsUpdate = true;
      this.snow.position.set(this.player.pos.x, 0, this.player.pos.z);
    }
    if (this.acidMat && GFX.fancy) this.acidMat.color.copy(glowColor(this.theme.poolColor || 0x7cff4a, 1.15 + Math.sin(this.time * 2.5) * 0.15));
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 40);
    const SK = this.strikeKind && HAZARD_STRIKES[this.strikeKind];
    if (SK && this.state === 'play') {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.stormTimer = rand(SK.every[0], SK.every[1]);
        const near = Math.random() < 0.6 ? this.player.pos : new THREE.Vector3(rand(-70, 70), 0, rand(-70, 70));
        const x = THREE.MathUtils.clamp(near.x + rand(-30, 30), -BOUND, BOUND), z = THREE.MathUtils.clamp(near.z + rand(-30, 30), -BOUND, BOUND);
        this.warnings.push({ x, z, r: SK.r, t: 0, delay: 1.6, kind: this.strikeKind, hazard: true, mesh: this.ringFx(x, z, SK.r, 1.6, SK.color, true) });
      }
    }
    // Warning rings count down to strikes.
    for (const w of this.warnings) {
      w.t += dt;
      if (w.t >= w.delay && !w.done) {
        w.done = true;
        if (w.hazard) this.hazardStrike(w);
        else this.runStrike(w);
      }
    }
    this.warnings = this.warnings.filter(w => !w.done);
  }

  // A world's own danger lands where its warning ring was.
  hazardStrike(w) {
    const hit = (dmgEnemy, dmgSquad, extra) => {
      for (const o of this.mechs) if (o.alive && Math.hypot(o.pos.x - w.x, o.pos.z - w.z) < w.r + o.radius && !(w.kind !== 'bolt' && w.kind !== 'meteor' && o.alt > 4)) {
        this.hurt(o, o.team ? dmgEnemy : dmgSquad, null);
        extra?.(o);
      }
    };
    if (w.kind === 'bolt') {
      const top = new THREE.Vector3(w.x + rand(-8, 8), 90, w.z + rand(-8, 8));
      this.lightningFx(top, new THREE.Vector3(w.x, 0, w.z), 0xfff7c0, 0.5);
      this.flash.position.set(w.x, 30, w.z); this.flash.intensity = 30;
      this.explode(w.x, 1, w.z, w.r, 0, -1, null, null, 0xfff27a);
      this.blocks.splash(w.x, 16, w.z, w.r * 0.6, 40);
      hit(40, 30);
      this.hooks.sfx?.('thunder');
    } else if (w.kind === 'meteor') {
      const rock = new THREE.Mesh(this.sphereGeo, solid(0x4a3a34));
      rock.scale.setScalar(2.2);
      const from = new THREE.Vector3(w.x + 40, 120, w.z - 30);
      this.scene.add(rock);
      this.fx.push({ t: 0, life: 0.5, update: (f) => {
        rock.position.lerpVectors(from, new THREE.Vector3(w.x, 1, w.z), Math.min(1, f.t / 0.5));
        this.particles.spawn(rock.position.x, rock.position.y, rock.position.z, 0, 0, 0, 0.5, 1.4, 0xff8a3a, 0);
      }, end: () => {
        this.scene.remove(rock); rock.material.dispose();
        this.explode(w.x, 1, w.z, w.r, 0, -1, null, null, 0xff8a3a);
        this.blocks.splash(w.x, 6, w.z, w.r * 0.8, 80);
        hit(45, 30);
        this.addPatch(w.x, w.z, w.r * 0.6, 3, 10, -1);
      } });
      this.hooks.sfx?.('rocket');
    } else if (w.kind === 'geyser') {
      for (let k = 0; k < 40; k++) this.particles.spawn(w.x + rand(-2, 2), rand(0, 3), w.z + rand(-2, 2), rand(-2, 2), rand(18, 34), rand(-2, 2), 1.2, rand(1, 2), 0xe8fbff, -6);
      hit(30, 22, (o) => { o.slow = Math.max(o.slow, 2); });
      this.hooks.sfx?.('flame');
    } else if (w.kind === 'shard') {
      const mat = glowMat(this.theme.mote || 0xff9af0, 1.5);
      const spikes = [];
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Mesh(new THREE.ConeGeometry(rand(0.8, 1.4), rand(6, 11), 5), mat);
        s.position.set(w.x + rand(-w.r, w.r) * 0.6, -6, w.z + rand(-w.r, w.r) * 0.6);
        s.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3));
        this.scene.add(s); spikes.push(s);
      }
      this.fx.push({ t: 0, life: 2.4, update: (f) => {
        const up = f.t < 0.2 ? f.t / 0.2 : f.t > 1.9 ? Math.max(0, 1 - (f.t - 1.9) / 0.5) : 1;
        for (const s of spikes) s.position.y = -6 + up * 8;
      }, end: () => { for (const s of spikes) { this.scene.remove(s); s.geometry.dispose(); } mat.dispose(); } });
      hit(35, 26);
      this.hooks.sfx?.('crunch');
    } else if (w.kind === 'flare') {
      this.flash.position.set(w.x, 20, w.z); this.flash.intensity = 40;
      this.flashFx(w.x, 2, w.z, w.r, 0xffd040);
      this.ringFx(w.x, w.z, w.r, 0.6, 0xffb020);
      hit(32, 24, (o) => { o.burn = 3; o.burnDps = Math.max(o.burnDps || 0, o.team ? 8 : 6); });
      this.hooks.sfx?.('laser');
    }
  }

  addPatch(x, z, r, life, dps, team) {
    if (team === 1) dps *= this.enemyDmg;
    const mat = glowMat(0xff6a1a, 1.4, { transparent: true, opacity: 0.7, depthWrite: false });
    const mesh = new THREE.Mesh(this.discGeo, mat);
    mesh.position.set(x, 0.12, z);
    mesh.scale.setScalar(r);
    this.scene.add(mesh);
    this.patches.push({ x, z, r, life, max: life, dps, team, mesh, mat });
  }

  updatePatches(dt) {
    for (const p of this.patches) {
      p.life -= dt;
      p.mat.opacity = 0.35 + 0.35 * Math.min(1, p.life / p.max * 2) + Math.random() * 0.15;
      if (Math.random() < dt * 6) this.particles.spawn(p.x + rand(-p.r, p.r) * 0.6, 0.5, p.z + rand(-p.r, p.r) * 0.6, 0, rand(3, 6), 0, 0.5, 0.5, 0xffb020, -2);
      for (const o of this.mechs) {
        if (!o.alive || o.team === p.team || o.alt > 3) continue;
        if (Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < p.r + o.radius * 0.5) this.hurt(o, p.dps * dt, null, true);
      }
      if (p.life <= 0) { this.scene.remove(p.mesh); p.mat.dispose(); }
    }
    this.patches = this.patches.filter(p => p.life > 0);
  }

  // ----- Pickups and the drone -----
  onBlockDown(x, y, z) {
    this.tally.blocks++;
    this.particles.burst(x, y, z, 5, 7, 0x8a8a8a, 1.1, 1.0);
    if (Math.random() < 0.25) this.dropPickup('cash', 5, new THREE.Vector3(x, 0, z), 1);
    if (Math.random() < 0.3) this.hooks.sfx?.('crumble');
  }

  dropPickup(type, value, at, spread) {
    if (this.pickups.length > 120) return;
    const mesh = buildPickup(type);
    const p = { type, value, mesh, pos: new THREE.Vector3(at.x + rand(-spread, spread), 1.2, at.z + rand(-spread, spread)), t: Math.random() * 6, fly: 0 };
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, -BOUND, BOUND); p.pos.z = THREE.MathUtils.clamp(p.pos.z, -BOUND, BOUND);
    mesh.position.copy(p.pos);
    this.scene.add(mesh);
    this.pickups.push(p);
  }

  updatePickups(dt) {
    const pl = this.player;
    for (const p of this.pickups) {
      p.t += dt;
      if (p.fly) {
        p.pos.lerp(this.drone.pos, Math.min(1, dt * 10));
        if (p.pos.distanceTo(this.drone.pos) < 1.2) {
          p.done = true;
          if (p.type === 'cash') this.tally.credits += p.value; else this.tally.salvage += p.value;
          this.hooks.sfx?.(p.type === 'cash' ? 'coin' : 'salvage');
        }
      } else {
        p.pos.y = 1.2 + Math.sin(p.t * 3) * 0.3;
        const dDrone = p.pos.distanceTo(this.drone.pos);
        const dPlayer = Math.hypot(p.pos.x - pl.pos.x, p.pos.z - pl.pos.z);
        // After a win the drone sweeps up everything that is left.
        if (this.state === 'won' || (pl.alive && (dDrone < this.drone.magnet || dPlayer < pl.radius + this.drone.magnet * 0.6))) p.fly = 1;
      }
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = p.t * 2.5;
      if (p.done) this.scene.remove(p.mesh);
    }
    this.pickups = this.pickups.filter(p => !p.done);
  }

  updateDrone(dt) {
    const d = this.drone, pl = this.player;
    const want = tmp1.set(pl.pos.x + Math.cos(this.time * 0.9) * (pl.radius + 3), pl.alt + pl.height + 2 + Math.sin(this.time * 2) * 0.5, pl.pos.z + Math.sin(this.time * 0.9) * (pl.radius + 3));
    d.pos.lerp(want, Math.min(1, dt * 3));
    d.mesh.position.copy(d.pos);
    d.mesh.rotation.y += dt * 2;
    // Drone zapper.
    if (d.zap > 0 && this.state === 'play') {
      d.zapCd -= dt;
      if (d.zapCd <= 0) {
        const foe = this.enemiesOf(0).filter(o => o.pos.distanceTo(d.pos) < 40).sort((a, b) => a.pos.distanceTo(d.pos) - b.pos.distanceTo(d.pos))[0];
        if (foe) {
          d.zapCd = 1.3 - d.zap * 0.25;
          this.beamFx(d.pos.clone(), this.centre(foe, V()), 0x5fe1ff, 0.1, 0.12);
          this.hurt(foe, 5 + d.zap * 4, null);
          this.strikeCharge = Math.min(100, this.strikeCharge + 0.6);
        } else d.zapCd = 0.4;
      }
    }
  }

  // ----- Effects -----
  beamFx(a, b, color, width, life) {
    const mat = glowMat(color, 1.9, { transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(this.beamGeo, mat);
    const dir = V().subVectors(b, a);
    const len = dir.length();
    mesh.position.copy(a);
    mesh.scale.set(width, len, width);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    this.scene.add(mesh);
    this.fx.push({ t: 0, life, update: (f) => { mat.opacity = 0.9 * (1 - f.t / f.life); }, end: () => { this.scene.remove(mesh); mat.dispose(); } });
  }

  lightningFx(a, b, color, width = 0.18) {
    let prev = a.clone();
    const n = 6;
    for (let k = 1; k <= n; k++) {
      const p = V().lerpVectors(a, b, k / n);
      if (k < n) p.add(new THREE.Vector3(rand(-1.5, 1.5), rand(-1.5, 1.5), rand(-1.5, 1.5)).multiplyScalar(a.distanceTo(b) / 15));
      this.beamFx(prev, p, color, width, 0.22);
      prev = p;
    }
  }

  flashFx(x, y, z, r, color) {
    const mat = glowMat(color, 1.6, { transparent: true, opacity: 0.85, depthWrite: false });
    const mesh = new THREE.Mesh(this.sphereGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.fx.push({ t: 0, life: 0.35, update: (f) => { const k = f.t / f.life; mesh.scale.setScalar(0.3 + r * k); mat.opacity = 0.85 * (1 - k); }, end: () => { this.scene.remove(mesh); mat.dispose(); } });
  }

  ringFx(x, z, r, life, color, pulse) {
    const mat = glowMat(color, 1.5, { transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(x, 0.2, z);
    mesh.scale.setScalar(pulse ? r : 1);
    this.scene.add(mesh);
    this.fx.push({ t: 0, life, update: (f) => {
      const k = f.t / f.life;
      if (pulse) { mat.opacity = 0.5 + 0.5 * Math.abs(Math.sin(f.t * 10)); }
      else { mesh.scale.setScalar(1 + r * k); mat.opacity = 0.9 * (1 - k); }
    }, end: () => { this.scene.remove(mesh); mat.dispose(); } });
    return mesh;
  }

  updateFx(dt) {
    for (const f of this.fx) {
      f.t += dt;
      if (f.delay != null) { if (f.t >= f.delay) { f.fn(); f.dead = true; } continue; }
      f.update?.(f, dt);
      if (f.t >= f.life) { f.end?.(); f.dead = true; }
    }
    this.fx = this.fx.filter(f => !f.dead);
    this.shakeAmt = Math.max(0, (this.shakeAmt || 0) - dt * 3);
    this.hurtFlash = Math.max(0, (this.hurtFlash || 0) - dt);
  }

  // Shakes fade with distance, so only nearby blasts rock the camera.
  shake(n, x, z) {
    if (x != null && this.player) n *= Math.max(0, 1 - Math.hypot(x - this.player.pos.x, z - this.player.pos.z) / 55);
    if (n > 0.01) this.shakeAmt = Math.min(1, (this.shakeAmt || 0) + n);
  }

  // ----- Camera and aiming -----
  camDir(out = V()) {
    const cp = Math.cos(this.camPitch);
    return out.set(-Math.sin(this.camYaw) * cp, Math.sin(this.camPitch), -Math.cos(this.camYaw) * cp);
  }

  updateCamera(dt) {
    const p = this.player;
    const dir = this.camDir(V());
    const sc = p.titan ? p.scale : Math.max(1, p.scale);
    // The camera orbits a smoothed point on the mech, so turning is crisp
    // but hover bobs, rooftop hops and bumps don't jolt the view.
    const fy = p.alt + p.height * 0.85 + 1.5 * sc;
    if (!this.camFocus) this.camFocus = V().set(p.pos.x, fy, p.pos.z);
    const kxz = 1 - Math.exp(-dt * 16), ky = 1 - Math.exp(-dt * 5);
    this.camFocus.x += (p.pos.x - this.camFocus.x) * kxz;
    this.camFocus.z += (p.pos.z - this.camFocus.z) * kxz;
    this.camFocus.y += (fy - this.camFocus.y) * ky;
    const fullDist = 7 + sc * 6;
    this.camFull = this.camFull == null ? fullDist : this.camFull + (fullDist - this.camFull) * (1 - Math.exp(-dt * 4));
    const right = V().set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const off = V().copy(dir).multiplyScalar(-this.camFull).addScaledVector(right, 1.4 * sc);
    // Keep the camera out of buildings: pull in quickly, ease back out.
    let room = 1;
    const pt = V();
    const bl = this.blocks, solidNear = (q) => bl.solidAt(q.x, q.y, q.z) || bl.solidAt(q.x + 0.9, q.y, q.z) || bl.solidAt(q.x - 0.9, q.y, q.z) || bl.solidAt(q.x, q.y, q.z + 0.9) || bl.solidAt(q.x, q.y, q.z - 0.9) || bl.solidAt(q.x, q.y - 0.6, q.z);
    for (let t = 0.12; t <= 1.0001; t += 0.04) {
      pt.copy(this.camFocus).addScaledVector(off, t);
      if (solidNear(pt)) { room = Math.max(0.1, t - 0.06); break; }
    }
    if (this.camRoom == null) this.camRoom = room;
    this.camRoom += (room - this.camRoom) * (1 - Math.exp(-dt * (room < this.camRoom ? 22 : 3)));
    if (!this.camPos) this.camPos = V();
    this.camPos.copy(this.camFocus).addScaledVector(off, this.camRoom);
    this.camPos.y = Math.max(this.camPos.y, 1.5);
    this.camera.position.copy(this.camPos);
    if (this.shakeAmt > 0.01) {
      // Smooth rumble rather than random jitter; small knocks barely register.
      const a = this.shakeAmt * this.shakeAmt * 0.3, t = this.time;
      this.camera.position.x += Math.sin(t * 31) * a;
      this.camera.position.y += Math.sin(t * 37 + 1.7) * a * 0.7;
      this.camera.position.z += Math.sin(t * 29 + 3.1) * a;
    }
    this.camera.lookAt(tmp1.copy(this.camera.position).add(dir));
    if (this.sky) this.sky.position.copy(this.camera.position);
    if (this.sun) {
      // Snap to whole units so the shadow edges don't shimmer.
      const sx = Math.round(p.pos.x / 4) * 4, sz = Math.round(p.pos.z / 4) * 4;
      this.sun.position.set(sx + 60, 120, sz + 40);
      this.sun.target.position.set(sx, 0, sz);
    }
    this.camDist = this.camFull * this.camRoom;
  }

  updateAim() {
    const p = this.player;
    const dir = this.camDir(V());
    const from = this.camPos;
    const range = p.weapon.range + this.camDist;
    // Aim assist: lock on to an enemy close to the crosshair.
    let best = null, bestA = (this.assistAngle ?? 0.14) + (p.stats.lock ? 0.08 : 0) + (this.diff?.assist || 0);
    for (const o of this.mechs) {
      if (!o.alive || o.team === 0 || (o.cloak > 0)) continue;
      const c = this.centre(o, tmp1);
      const to = tmp2.subVectors(c, from);
      const d = to.length();
      if (d > range + o.radius) continue;
      const a = to.normalize().angleTo(dir) - Math.atan(o.radius / d) * 0.6;
      if (a < bestA) { bestA = a; best = o; }
    }
    this.assist = best;
    if (best) { this.centre(best, this.aimPoint); return; }
    const pt = V();
    for (let t = this.camDist; t < range; t += 1) {
      pt.copy(from).addScaledVector(dir, t);
      if (pt.y <= 0 || this.blocks.solidAt(pt.x, pt.y, pt.z) || this.mechAtPoint(pt, 0)) break;
    }
    this.aimPoint.copy(pt);
  }

  // ----- Info for the screen -----
  hud() {
    const p = this.player;
    const boss = this.mechs.find(m => m.isBoss && m.alive) || this.mechs.find(m => m.isBoss);
    return {
      name: p.name, hp: p.hp, maxHp: p.maxHp, shield: p.shield, maxShield: p.maxShield,
      skill: CLANS[this.save.clan || 'thornroot'].skill, skillCd: this.skillCd, skillMax: CLANS[this.save.clan || 'thornroot'].cooldown,
      strike: this.strikeCharge, enemies: this.enemiesOf(0).length, obj: this.objectiveText(),
      dashCd: this.dashCd || 0, bubbleCd: this.bubbleCd || 0, skill2Cd: this.skill2Cd || 0,
      boss: boss ? { name: boss.name, hp: boss.hp, max: boss.maxHp } : null,
      credits: this.tally.credits, salvage: this.tally.salvage,
      squad: this.allies().map(m => ({ name: m.name, frac: m.hp / m.maxHp, alive: m.alive, active: m === p })),
      lock: !!this.assist, hurt: this.hurtFlash || 0, frozen: p.frozen > 0,
    };
  }

  radar() {
    const p = this.player;
    const objs = (this.obj?.beacons || []).filter(b => !b.done).map(b => ({ x: b.x - p.pos.x, z: b.z - p.pos.z, team: 0, obj: true }));
    return { yaw: this.camYaw, blips: this.mechs.filter(m => m.alive).map(m => ({ x: m.pos.x - p.pos.x, z: m.pos.z - p.pos.z, team: m.team, me: m === p, boss: m.isBoss, cloak: m.cloak > 0, obj: !!m.structure })).concat(objs),
      loot: this.pickups.map(k => ({ x: k.pos.x - p.pos.x, z: k.pos.z - p.pos.z, type: k.type })) };
  }

  dispose() {
    this.scene.traverse(o => {
      if (o.geometry && !o.geometry._shared) o.geometry.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); }
    });
    winTexs.clear();
  }
}

// Battle-time timers (paused with the game, unlike setTimeout).
function setTimeoutLike(b, delay, fn) { b.fx.push({ t: 0, delay, fn }); }
