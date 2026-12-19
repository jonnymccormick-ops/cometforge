// Cyberforge: menus, Workshop, Hangar, Galaxy, Leagues, Map Maker, controls
// and the main loop.
import * as THREE from 'three';
import * as D from './data.js';
import { Battle, BOSS_MOVES } from './battle.js';
import { buildMech } from './models.js';
import { GFX, setGfx, solid, metal, glow as glowMat, skyDome, addOutlines, makeEnv, useEnv, castShadows } from './gfx.js';
import { buildHangar, buildWorkshop, VIEW_YAW } from './sets.js';
import { mechPic, fillPics, picsPending, weaponIcon, strikeIcon, droneIcon, upgradeIcon, medalIcon } from './icons.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-AU');

let save = null;
let screen = 'home';
let battle = null, paused = false, resultShown = false, battleFrom = 'galaxy';
let renderer = null;
const preview = { scene: null, camera: null, mech: null, data: null, spin: 0, mode: 'right' };
const input = { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, turn: 0, fire: false, autoFire: false, touch: false, skill: false, strike: false, swap: false, skill2: false, dash: false, bubble: false };
const keys = new Set();
let hangarLook = null;
let galaxyFocus = null;
let hangarTab = 'squad', workshopTab = 'parts', workshopMech = null, fuseA = null, fuseB = null;

// ---------------- Saving ----------------
function persist() {
  D.writeSave(save);
}

// ---------------- Sound (made with the browser, no files) ----------------
let ac = null;
const lastSfx = {};
function ensureAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
}
function tone(f, dur, type = 'square', vol = 0.06, f2 = null, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol = 0.2, lp = 1200, delay = 0) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = lp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur);
}
function sfx(name) {
  if (!ac || !save?.sound) return;
  const now = performance.now();
  if (now - (lastSfx[name] || 0) < 60) return;
  lastSfx[name] = now;
  try {
    switch (name) {
      case 'shot': tone(900, 0.07, 'square', 0.03, 300); break;
      case 'rocket': noise(0.25, 0.08, 1800); tone(220, 0.2, 'sawtooth', 0.02, 110); break;
      case 'beam': tone(1400, 0.25, 'sawtooth', 0.04, 200); break;
      case 'flame': noise(0.15, 0.05, 900); break;
      case 'boom': noise(0.5, 0.25, 700); tone(90, 0.4, 'sine', 0.15, 40); break;
      case 'bigboom': noise(0.9, 0.35, 500); tone(70, 0.7, 'sine', 0.2, 30); break;
      case 'crumble': noise(0.35, 0.08, 500); break;
      case 'crunch': noise(0.4, 0.15, 400); break;
      case 'coin': tone(1100, 0.08, 'sine', 0.05); tone(1650, 0.1, 'sine', 0.05, null, 0.06); break;
      case 'salvage': tone(520, 0.12, 'triangle', 0.07); tone(780, 0.15, 'triangle', 0.07, null, 0.08); break;
      case 'swap': tone(500, 0.12, 'triangle', 0.06, 900); break;
      case 'heal': [523, 659, 784].forEach((f, i) => tone(f, 0.2, 'sine', 0.06, null, i * 0.08)); break;
      case 'freeze': tone(2000, 0.5, 'sine', 0.05, 300); break;
      case 'zap': tone(300, 0.3, 'sawtooth', 0.06, 1800); break;
      case 'cloak': tone(700, 0.4, 'sine', 0.05, 150); break;
      case 'laser': tone(200, 2.2, 'sawtooth', 0.06, 120); noise(2.2, 0.1, 900); break;
      case 'alarm': tone(880, 0.15, 'square', 0.05); tone(660, 0.15, 'square', 0.05, null, 0.18); tone(880, 0.15, 'square', 0.05, null, 0.36); break;
      case 'thunder': noise(1.0, 0.3, 300); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, null, i * 0.12)); break;
      case 'lose': [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, null, i * 0.18)); break;
      case 'buy': tone(660, 0.08, 'square', 0.04); tone(990, 0.12, 'square', 0.04, null, 0.07); break;
      case 'ui': tone(600, 0.05, 'square', 0.025); break;
      case 'medal': [784, 988, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, null, i * 0.1)); break;
    }
  } catch (e) { /* sound is optional */ }
}

// ---------------- Music (made on the fly, a different tune for each sector) ----------------
const SONGS = [
  { bpm: 118, root: 110, scale: [0, 3, 5, 7, 10], prog: [0, 0, 3, 4], lead: 'square', arp: 'square', kick: [0, 8], hat: true },          // Cinder Reach
  { bpm: 108, root: 98, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 0, 4], lead: 'triangle', arp: 'triangle', kick: [0, 6, 10], hat: true }, // Verdant Rift
  { bpm: 134, root: 116.5, scale: [0, 1, 4, 5, 7, 8, 11], prog: [0, 5, 4, 0], lead: 'sawtooth', arp: 'square', kick: [0, 4, 8, 12], hat: true }, // Crimson Expanse
  { bpm: 96, root: 87.3, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], lead: 'sine', arp: 'triangle', kick: [0, 10], hat: false },   // Void Frontier
];
const music = { timer: null, step: 0, next: 0, song: null, out: null };
function mNote(freq, t, dur, type, vol) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(music.out); o.start(t); o.stop(t + dur + 0.05);
}
function mNoise(t, dur, vol, hp) {
  if (!noiseBuf) noise(0.01, 0.0001);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = hp ? 7000 : 1800;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(music.out); s.start(t); s.stop(t + dur);
}
function musicStep(S, step, t) {
  const bar = Math.floor(step / 16) % S.prog.length, s = step % 16;
  const deg = S.prog[bar], sc = S.scale;
  const note = (d, oct = 0) => S.root * Math.pow(2, (sc[((d % sc.length) + sc.length) % sc.length] + 12 * (oct + Math.floor(d / sc.length))) / 12);
  const spb = 60 / S.bpm / 4;
  if (S.kick.includes(s)) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g).connect(music.out); o.start(t); o.stop(t + 0.22); }
  if (s === 4 || s === 12) mNoise(t, 0.15, 0.18, false);
  if (S.hat && s % 2 === 1) mNoise(t, 0.04, 0.06, true);
  if ([0, 3, 6, 8, 11, 14].includes(s)) mNote(note(deg, 0), t, spb * 1.8, 'sawtooth', 0.09);
  if (s % 2 === 0) { const arp = [0, 2, 4, 2, 0, 4, 2, 4][(s / 2) % 8]; mNote(note(deg + arp, 2), t, spb * 1.6, S.arp, 0.035); }
  // A short tune every other bar.
  if (Math.floor(step / 16) % 2 === 1 && [0, 4, 6, 10].includes(s)) mNote(note(deg + [4, 3, 2, 0][[0, 4, 6, 10].indexOf(s)], 3), t, spb * 3, S.lead, 0.03);
}
function startMusic(sector) {
  stopMusic();
  if (!ac || !save?.sound || save.music === false) return;
  try {
    music.song = SONGS[Math.max(0, sector) % SONGS.length];
    music.out = ac.createGain(); music.out.gain.value = 0.55; music.out.connect(ac.destination);
    music.step = 0; music.next = ac.currentTime + 0.15;
    const spb = 60 / music.song.bpm / 4;
    music.timer = setInterval(() => {
      if (!music.out) return;
      while (music.next < ac.currentTime + 0.3) { musicStep(music.song, music.step, music.next); music.step++; music.next += spb; }
    }, 90);
  } catch (e) { stopMusic(); }
}
function stopMusic() {
  if (music.timer) clearInterval(music.timer);
  music.timer = null;
  const out = music.out;
  music.out = null;
  if (out && ac) { try { out.gain.setTargetAtTime(0.0001, ac.currentTime, 0.2); setTimeout(() => out.disconnect(), 1200); } catch (e) { /* fine */ } }
}

// ---------------- Squad radio chatter ----------------
const RADIO = {
  start: ['All mechs, weapons hot. Let\'s go!', 'Squad ready. Stay together out there!', 'Mothership here. Good hunting, pilot!'],
  bossfight: ['That\'s {n}! Hit it with everything we\'ve got!', 'Boss Titan ahead. Watch for its stomp!'],
  defend: ['Protect the lander! Don\'t let them reach it!', 'Hold the line, squad. The lander is counting on us.'],
  escort: ['Convoy\'s rolling. Keep them off it!', 'Stay close to the convoy, it\'s our ride home.'],
  beacons: ['Stand inside the rings to capture the beacons!', 'Three beacons. Let\'s light them up!'],
  rush: ['Boss rush! Big ones incoming!', 'Here they come, one boss after another!'],
  titan: ['Enemy Titan spotted! Watch out!', 'Big one coming in. Focus fire!'],
  boss: ['Here comes {n}! Stay sharp!'],
  bossdown: ['{n} is down! Brilliant shooting!'],
  down: ['{n} is down! Tow crew\'s on the way.', 'We lost {n}! Cover each other!'],
  strike: ['Mothership strike is ready! Tap Strike!', 'Orbital strike charged. Pick a target!'],
  low: ['Pilot, your armour\'s low! Pull back a bit!', 'You\'re taking a beating. Try the shield bubble!'],
  wave: ['Wave cleared! Reload, more are coming.'],
  more: ['More enemies dropping in!', 'Heads up, reinforcements!'],
  safe: ['Mission complete. Nice work, squad!'],
  lost: ['We lost the {n}!'],
  win: ['Victory! That\'s how it\'s done!', 'Area clear. Great flying, squad!'],
  lose: ['Pull back, everyone. We\'ll get them next time.'],
};
const radioState = { at: 0, timer: null, said: {} };
function radio(ev, name) {
  const lines = RADIO[ev];
  if (!lines || !battle) return;
  const now = Date.now();
  const big = ['win', 'lose', 'bossfight', 'boss', 'defend', 'escort', 'beacons', 'rush', 'lost'].includes(ev);
  if (!big && now - radioState.at < 6000) return;
  radioState.at = now;
  const say = lines[Math.floor(Math.random() * lines.length)].replace('{n}', name || 'the boss');
  const mates = battle.allies().filter(m => m.alive && !m.isPlayer);
  const who = ['strike', 'safe', 'win', 'lose', 'wave', 'defend', 'escort', 'beacons', 'rush'].includes(ev) || !mates.length ? 'Mothership' : mates[Math.floor(Math.random() * mates.length)].name;
  const el = $('radio');
  if (el) {
    $('radioWho').textContent = who + ':'; $('radioSay').textContent = say;
    el.classList.add('on');
    clearTimeout(radioState.timer);
    radioState.timer = setTimeout(() => el.classList.remove('on'), 3800);
  }
  if (ac && save?.sound) { try { tone(1800, 0.05, 'square', 0.02); noise(0.12, 0.03, 3000, 0.05); } catch (e) { /* fine */ } }
  if (save?.voices !== false && window.speechSynthesis && window.SpeechSynthesisUtterance) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(say);
      u.rate = 1.08; u.pitch = who === 'Mothership' ? 0.8 : 0.9 + (who.length % 5) * 0.08; u.volume = 0.9;
      window.speechSynthesis.speak(u);
    } catch (e) { /* voices are optional */ }
  }
}

// ---------------- Toasts ----------------
function toast(text) {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 2600);
}

// ---------------- Dialogs ----------------
function dialog(html, onOpen) {
  $('dialogBox').innerHTML = html;
  $('dialog').classList.add('on');
  onOpen?.($('dialogBox'));
}
function closeDialog() { $('dialog').classList.remove('on'); $('dialogBox').innerHTML = ''; }

// ---------------- Little pictures ----------------
function rankBadge(level) {
  const r = D.rankFor(level);
  const n = r.index;
  let shapes = '';
  if (n >= 6) shapes = '<path d="M16 3l3.5 7.5 8 1-6 5.5 1.7 8L16 21l-7.2 4 1.7-8-6-5.5 8-1z" fill="#ffd23f"/>';
  else for (let k = 0; k < Math.max(1, n); k++) shapes += `<path d="M5 ${22 - k * 6}l11-6 11 6" fill="none" stroke="${n === 0 ? '#9fb0d0' : '#ffd23f'}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<span class="badge"><svg viewBox="0 0 32 32" aria-hidden="true">${shapes}</svg>${esc(r.name)}</span>`;
}
function wallet() {
  return `<div class="wallet"><span class="chip"><i class="c"></i>${fmt(save.credits)}</span><span class="chip"><i class="s"></i>${fmt(save.salvage)} salvage</span></div>`;
}
function price(credits, salvage) {
  return `<span class="price">${fmt(credits)}</span>${salvage ? ` <span class="muted">+ ${salvage} salvage</span>` : ''}`;
}
function canPay(c, s = 0) { return save.credits >= c && save.salvage >= s; }
function pay(c, s = 0) { if (!canPay(c, s)) return false; save.credits -= c; save.salvage -= s; sfx('buy'); return true; }

// ---------------- 3D preview for menus ----------------
function setupPreview() {
  const sc = new THREE.Scene();
  const fancy = GFX.fancy;
  sc.add(new THREE.HemisphereLight(0xdde8ff, 0x202840, fancy ? 0.9 : 1.3));
  const key = new THREE.DirectionalLight(0xfff4e6, fancy ? 2.4 : 1.6); key.position.set(10, 26, 14); sc.add(key);
  const rim = new THREE.DirectionalLight(0xff9a50, fancy ? 1.6 : 1.2); rim.position.set(-14, 8, -10); sc.add(rim);
  if (GFX.shadows) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    const sh = key.shadow.camera; sh.left = -22; sh.right = 22; sh.top = 30; sh.bottom = -6; sh.near = 5; sh.far = 80;
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.3;
  }
  useEnv(sc, 0.55);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.6, 0.8, fancy ? 48 : 40), metal(fancy ? 0x3a4560 : 0x1a2440, { roughness: 0.5 }));
  pad.position.y = -0.4; pad.receiveShadow = GFX.shadows; sc.add(pad);
  if (fancy) addOutlines(pad, 0.08);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(7.1, 0.12, 8, 60), glowMat(0xff7a1a, 1.6));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; sc.add(ring);
  preview.ring = ring;
  // The space backdrop for the home screen.
  const home = new THREE.Group();
  if (fancy) home.add(skyDome(0x070b1e, 0x2a2350, 300));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), solid(fancy ? 0x1c2236 : 0x101830));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.8; floor.receiveShadow = GFX.shadows; home.add(floor);
  if (!fancy) {
    const n = 500, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 60; pos[k * 3] = Math.cos(a) * r; pos[k * 3 + 1] = Math.random() * 80 + 5; pos[k * 3 + 2] = Math.sin(a) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    home.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.7, fog: false })));
  }
  sc.add(home);
  preview.scene = sc;
  preview.pad = pad;
  preview.sets = { home: { group: home, fog: [fancy ? 0x2a2350 : 0x0b1020, 40, 160], bg: fancy ? 0x101530 : 0x0b1020 } };
  preview.set = null;
  preview.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 400);
  setPreviewSet(screen === 'hangar' || screen === 'workshop' ? screen : 'home');
}

// The 3D room behind the menu: space for home, a hangar, or the workshop.
function setPreviewSet(name) {
  if (!preview.scene) return;
  const key = name === 'hangar' || name === 'workshop' ? name : 'home';
  if (!preview.sets[key]) {
    const set = key === 'hangar' ? buildHangar() : buildWorkshop();
    castShadows(set.group);
    preview.scene.add(set.group);
    preview.sets[key] = set;
  }
  for (const [k, v] of Object.entries(preview.sets)) v.group.visible = k === key;
  const set = preview.sets[key];
  preview.set = set;
  preview.scene.background = new THREE.Color(set.bg);
  preview.scene.fog = new THREE.Fog(set.fog[0], set.fog[1], set.fog[2]);
  if (key === 'hangar') parkSquad();
  preview.hcam = null;
  showPad();
}
function parkSquad() {
  const set = preview.sets?.hangar;
  if (!set || !save) return;
  const list = squadMechs();
  set.park(list.filter(m => !D.isTitan(m)), D.CLANS[save.clan || 'thornroot'].color, list.find(m => D.isTitan(m)) || null);
  set.mark(preview.data && save.squad.includes(preview.data.uid) ? preview.data.uid : null);
  castShadows(set.group);
}
const inHangar = () => !!preview.set && preview.set === preview.sets?.hangar;
// In the hangar a squad mech stands in its bay, so the centre pad is only
// used to show a mech that isn't in the squad.
function padShows() { return !inHangar() || !(preview.data && save.squad.includes(preview.data.uid)); }

function previewMech(data) {
  if (!preview.scene) return;
  if (preview.mech) {
    preview.scene.remove(preview.mech.root);
    preview.mech.root.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); });
  }
  preview.data = data;
  if (!data) { preview.mech = null; return; }
  const accent = D.CLANS[save.clan || 'thornroot'].color;
  preview.mech = buildMech(data.chassis, { team: 'ally', accent, parts: data.parts, paint: data.paint });
  preview.mech.ring.visible = false;
  const st = D.mechStats(data);
  if (st.fly) preview.mech.root.position.y = 1.5; else if (st.hover) preview.mech.root.position.y = 0.8;
  preview.scene.add(preview.mech.root);
  castShadows(preview.mech.root, false);
  const s = D.CHASSIS[data.chassis].scale;
  const scale = s > 2 ? 1.6 : 1; // Titans are shown smaller so they fit
  preview.mech.root.scale.setScalar(s * scale / (s > 2 ? s / 1.9 : 1));
  if (inHangar()) parkSquad();
  showPad();
}
function showPad() {
  const on = padShows();
  if (preview.mech) preview.mech.root.visible = on;
  if (preview.pad) preview.pad.visible = on;
  if (preview.ring) preview.ring.visible = on;
}

// The hangar camera looks along the row of bays and eases over to the mech
// that was tapped.
function frameHangar(dt) {
  const w = window.innerWidth, h = window.innerHeight;
  const cam = preview.camera, portrait = h > w, aspect = w / h;
  const set = preview.sets.hangar;
  cam.aspect = aspect; cam.fov = 60;
  const tan = Math.tan(30 * Math.PI / 180);
  const D0 = Math.max((portrait ? 20 : 18.5) / ((portrait ? 0.85 : 0.44) * tan * aspect), 10 / ((portrait ? 0.42 : 0.9) * tan));
  const local = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), VIEW_YAW);
  let look = local(0, 7, -13), pos = local(0, 12.5, -13 + D0);
  const uid = preview.data?.uid;
  const spot = uid && save.squad.includes(uid) ? set.spotOf(uid) : null;
  if (spot && !spot.big) {
    const c = spot.pos.clone().setY(spot.pos.y + spot.h * 0.5);
    look.lerp(c, 0.85);
    const back = local(0, 0, 1);
    const d = Math.max(spot.h * 2.6, 16) * (portrait ? 1.5 : 1.15);
    pos = look.clone().addScaledVector(back, d).setY(look.y + d * 0.2);
  } else if (preview.mech && padShows()) {
    const hgt = preview.mech.height * preview.mech.root.scale.x + preview.mech.root.position.y;
    look = new THREE.Vector3(0, hgt * 0.45, 0);
    const d = Math.max(14, hgt * 2.3) * (portrait ? 1.35 : 1) * 0.95;
    pos = new THREE.Vector3(d * 0.55, hgt * 0.95, d);
  }
  const hc = preview.hcam;
  if (!hc || !dt) preview.hcam = { pos: pos.clone(), look: look.clone() };
  else { const k = 1 - Math.exp(-dt * 5); hc.pos.lerp(pos, k); hc.look.lerp(look, k); }
  cam.position.copy(preview.hcam.pos);
  cam.lookAt(preview.hcam.look);
  if (portrait) cam.setViewOffset(w, h, 0, h * 0.24, w, h);
  else cam.setViewOffset(w, h, w * 0.28, 0, w, h);
  cam.updateProjectionMatrix();
}

function framePreview(dt) {
  if (inHangar()) { frameHangar(dt); return; }
  preview.hcam = null;
  const w = window.innerWidth, h = window.innerHeight;
  const cam = preview.camera;
  cam.aspect = w / h;
  const portrait = h > w;
  const m = preview.mech;
  const hgt = m ? m.height * m.root.scale.x + m.root.position.y : 6;
  const room = !!preview.set && preview.set !== preview.sets?.home;
  cam.fov = room ? 60 : 40;
  const dist = Math.max(14, hgt * 2.3) * (portrait ? 1.35 : 1) * (room ? 0.95 : 1);
  cam.position.set(dist * 0.55, hgt * (room ? 0.95 : 0.75), dist);
  cam.lookAt(0, hgt * 0.45, 0);
  if (portrait) cam.setViewOffset(w, h, 0, h * 0.24, w, h);
  else if (preview.mode === 'left') cam.setViewOffset(w, h, w * 0.24, 0, w, h);
  else cam.setViewOffset(w, h, -w * 0.2, 0, w, h);
  cam.updateProjectionMatrix();
}

// ---------------- Screens ----------------
const SCREENS = ['home', 'galaxy', 'league', 'hangar', 'workshop', 'medals', 'maker'];
const RENDER = {};
function show(name) {
  screen = name;
  for (const s of SCREENS) $(s).classList.toggle('on', s === name);
  const withPreview = { home: 'right', hangar: 'left', workshop: 'left' };
  preview.mode = withPreview[name] || null;
  if (preview.mode) setPreviewSet(name);
  for (const s of ['league', 'medals']) $(s).style.background = 'var(--bg)';
  RENDER[name]?.();
}

function topbar(title, back = 'home') {
  return `<div class="topbar">${back ? `<button class="ghost" data-go="${back}">‹ Back</button>` : ''}<h2>${esc(title)}</h2>${wallet()}</div>`;
}
function bindGo(root) {
  root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sfx('ui'); show(b.dataset.go); });
}
function squadMechs() { return save.squad.map(uid => save.mechs.find(m => m.uid === uid)).filter(Boolean); }

// ----- Home -----
RENDER.home = () => {
  const el = $('home');
  const lg = save.league, L = D.LEAGUES[lg.tier];
  const need = D.xpForLevel(save.level);
  el.innerHTML = `
    <div class="topbar"><div style="flex:1"></div>${wallet()}</div>
    <div class="title">
      <div class="big">Cyberforge</div>
      <div class="rankline">${rankBadge(save.level)}<b>${esc(save.pilot)}</b><span class="muted">Level ${save.level}</span>
        <span class="chip" style="border-color:${L.color}"><i class="c" style="background:${L.color}"></i>${L.name} League</span></div>
      <div class="bar" style="max-width:360px;height:8px"><i style="width:${Math.min(100, save.xp / need * 100)}%;background:var(--gold)"></i></div>
      <div class="menu">
        <button class="go" id="hGalaxy">Galaxy battles</button>
        <button id="hLeague">League</button>
        <button id="hHangar">Hangar and shop</button>
        <button id="hWork">Mech Workshop</button>
        <button id="hMaker">Map Maker</button>
        <button id="hMedals">Rank and medals</button>
        <button class="ghost" id="hSettings">Settings</button>
      </div>
    </div>`;
  $('hGalaxy').onclick = () => { sfx('ui'); show('galaxy'); };
  $('hLeague').onclick = () => { sfx('ui'); show('league'); };
  $('hHangar').onclick = () => { sfx('ui'); show('hangar'); };
  $('hWork').onclick = () => { sfx('ui'); show('workshop'); };
  $('hMaker').onclick = () => { sfx('ui'); show('maker'); };
  $('hMedals').onclick = () => { sfx('ui'); show('medals'); };
  $('hSettings').onclick = settings;
  previewMech(squadMechs()[0] || save.mechs[0]);
};

function settings() {
  dialog(`<h2>Settings</h2>
    <p><label>Pilot name<br><input id="sName" maxlength="16" value="${esc(save.pilot)}"></label></p>
    <p><label><input type="checkbox" id="sSound" ${save.sound ? 'checked' : ''} style="min-height:auto;width:22px;height:22px;vertical-align:middle"> Sound effects</label>
      <label style="margin-left:14px"><input type="checkbox" id="sMusic" ${save.music !== false ? 'checked' : ''} style="min-height:auto;width:22px;height:22px;vertical-align:middle"> Music</label>
      <label style="margin-left:14px"><input type="checkbox" id="sVoices" ${save.voices !== false ? 'checked' : ''} style="min-height:auto;width:22px;height:22px;vertical-align:middle"> Radio voices</label></p>
    <p>Graphics<br><span class="btns" style="justify-content:flex-start;margin:6px 0 0"><button id="gFancy" class="${save.gfx !== 'fast' ? 'go' : 'ghost'}">Full</button><button id="gFast" class="${save.gfx === 'fast' ? 'go' : 'ghost'}">Fast</button></span></p>
    <p class="note">Full has shiny metal mechs, real shadows and glowing lasers. Fast is simpler and smoother on older iPads.</p>
    <p>Difficulty<br><span class="btns" style="justify-content:flex-start;margin:6px 0 0">${Object.entries(D.DIFFICULTY).map(([k, v]) => `<button data-diff="${k}" class="${(save.difficulty || 'easy') === k ? 'go' : 'ghost'}">${v.name}</button>`).join('')}</span></p>
    <p class="note" id="diffNote">${D.diffOf(save).desc}</p>
    <p class="note">Your progress saves in this browser on this device.</p>
    <div class="btns"><button class="go" id="sOk">Done</button><button class="ghost" id="sClan">Change clan</button><button class="ghost" id="sReset">Start over</button></div>`, () => {
    $('sOk').onclick = () => { save.pilot = ($('sName').value.trim() || 'Pilot').slice(0, 16); save.sound = $('sSound').checked; save.music = $('sMusic').checked; save.voices = $('sVoices').checked; persist(); closeDialog(); show(screen); };
    $('sClan').onclick = () => clanPicker(false);
    document.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => {
      save.difficulty = b.dataset.diff; persist(); sfx('ui');
      document.querySelectorAll('[data-diff]').forEach(x => x.className = x === b ? 'go' : 'ghost');
      $('diffNote').textContent = D.diffOf(save).desc;
    });
    const pickGfx = (mode) => {
      save.pilot = ($('sName').value.trim() || 'Pilot').slice(0, 16); save.sound = $('sSound').checked; save.music = $('sMusic').checked; save.voices = $('sVoices').checked;
      if ((save.gfx || 'fancy') !== mode) { save.gfx = mode; applyGfx(); }
      persist(); sfx('ui'); settings();
    };
    $('gFancy').onclick = () => pickGfx('fancy');
    $('gFast').onclick = () => pickGfx('fast');
    $('sReset').onclick = () => dialog(`<h2>Start over?</h2><p>This wipes all your mechs, cash, medals and maps on this device. It can't be undone.</p>
      <div class="btns"><button id="rNo" class="go">Keep my game</button><button id="rYes">Wipe and start over</button></div>`, () => {
      $('rNo').onclick = closeDialog;
      $('rYes').onclick = () => { D.clearSave(); save = D.newSave(); persist(); clanPicker(true); };
    });
  });
}

function clanPicker(first) {
  let pick = save.clan || null;
  const draw = () => dialog(`<h2>${first ? 'Welcome, pilot!' : 'Pick your clan'}</h2>
    ${first ? `<p>Every clan has a secret skill that only its pilots can use. Which clan will you lead?</p>
      <p><label>Your pilot name<br><input id="cName" maxlength="16" value="${esc(save.pilot === 'Pilot' ? '' : save.pilot)}" placeholder="Pilot"></label></p>` : ''}
    <div class="clans">${Object.entries(D.CLANS).filter(([, c]) => !c.enemy).map(([k, c]) => `<button data-clan="${k}" class="${pick === k ? 'on' : ''}" style="border-left:6px solid ${c.css}"><b>${c.name}</b><span>${c.skill}</span><span class="muted">${c.desc}</span></button>`).join('')}</div>
    <div class="btns"><button class="go" id="cGo" ${pick ? '' : 'disabled'}>${first ? 'Start my clan' : 'Done'}</button></div>`, (box) => {
    box.querySelectorAll('[data-clan]').forEach(b => b.onclick = () => {
      if (first) save.pilot = ($('cName').value.trim() || 'Pilot').slice(0, 16);
      pick = b.dataset.clan; sfx('ui'); draw();
    });
    $('cGo').onclick = () => {
      if (!pick) return;
      if (first) save.pilot = ($('cName').value.trim() || save.pilot || 'Pilot').slice(0, 16);
      save.clan = pick; persist(); closeDialog(); show('home');
      if (first) setTimeout(() => dialog(`<h2>Your squad is ready</h2>
        <p>You have five mechs. In battle you drive one, and your squad mates fight beside you. Tap a squad button at the bottom to jump into another mech.</p>
        <p>Knock down buildings and beat enemies for cash. Your drone grabs the cash and salvage for you.</p>
        <p>Spend it in the Hangar and the Mech Workshop.</p>
        <div class="btns"><button class="go" id="tGo">To the galaxy</button><button class="ghost" id="tNo">Later</button></div>`, () => {
        $('tGo').onclick = () => { closeDialog(); show('galaxy'); };
        $('tNo').onclick = closeDialog;
      }), 100);
    };
  });
  draw();
}

// ----- Galaxy -----
// ----- Galaxy map -----
// Planets spread out across sectors of space. Scroll around, tap a planet.
const GMAP = { w: 5200, h: 1500 };
const GX = (x) => x / D.MAP_X * GMAP.w, GY = (y) => y / 100 * GMAP.h;
function seeded(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
function galaxySvg(reached) {
  const r = seeded(7), W = GMAP.w, H = GMAP.h;
  let stars = '';
  for (let k = 0; k < 800; k++) stars += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(r() * 1.6 + 0.3).toFixed(1)}" fill="#fff" opacity="${(r() * 0.7 + 0.2).toFixed(2)}"/>`;
  const defs = D.SECTORS.map((s, i) => `<radialGradient id="neb${i}"><stop offset="0" stop-color="${s.color}" stop-opacity="${i <= reached ? 0.42 : 0.14}"/><stop offset=".55" stop-color="${s.color}" stop-opacity="${i <= reached ? 0.14 : 0.05}"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></radialGradient>`).join('');
  const nebs = D.SECTORS.map((s, i) => {
    const ws = D.WORLDS.filter(w => w.sector === i);
    const cx = GX(ws.reduce((t, w) => t + w.x, 0) / ws.length), cy = GY(ws.reduce((t, w) => t + w.y, 0) / ws.length);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${W * 0.1}" ry="${H * 0.28}" fill="url(#neb${i})"/><ellipse cx="${cx + 60}" cy="${cy - 40}" rx="${W * 0.055}" ry="${H * 0.15}" fill="url(#neb${i})"/>`;
  }).join('');
  let lanes = '';
  for (let i = 1; i < D.WORLDS.length; i++) {
    const a = D.WORLDS[i - 1], b = D.WORLDS[i], open = D.worldUnlocked(save, i);
    const ax = GX(a.x), ay = GY(a.y), bx = GX(b.x), by = GY(b.y);
    const mx = (ax + bx) / 2 + (by - ay) * 0.18, my = (ay + by) / 2 - (bx - ax) * 0.18;
    lanes += `<path d="M${ax} ${ay} Q${mx} ${my} ${bx} ${by}" fill="none" stroke="${open ? '#5fe1ff' : '#3a4566'}" stroke-width="${open ? 3 : 2}" stroke-dasharray="${open ? '10 8' : '4 10'}" opacity="${open ? 0.75 : 0.5}"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>${defs}</defs>${nebs}${stars}${lanes}</svg>`;
}

RENDER.galaxy = () => {
  const el = $('galaxy');
  const sq = D.squadCounts(save);
  const reached = D.sectorReached(save);
  const frontier = D.WORLDS.reduce((f, w, i) => D.worldUnlocked(save, i) ? i : f, 0);
  if (galaxyFocus == null || !D.WORLDS[galaxyFocus]) galaxyFocus = frontier;
  const W = GMAP.w, H = GMAP.h;
  const planets = D.WORLDS.map((w, i) => {
    const open = D.worldUnlocked(save, i), pr = save.progress[w.id];
    const size = 56 + (i % 3) * 10 + (w.sector * 4);
    const st = !open ? 'Locked' : pr.boss ? 'Boss beaten' : pr.battle ? 'Boss ready' : 'New';
    return `<button class="gp ${open ? '' : 'off'} ${i === galaxyFocus ? 'sel' : ''} ${i === frontier ? 'here' : ''}" data-gw="${i}" style="left:${GX(w.x)}px;top:${GY(w.y)}px">
      <span class="orb ${i % 2 ? 'ring' : ''}" style="--s:${size}px;--glow:${w.planet}88;background:radial-gradient(circle at 35% 35%, #fff6 0, ${w.planet} 38%, #000 135%)"></span>
      <span class="nm">${esc(w.name)}</span><span class="st" style="color:${pr.boss ? 'var(--gold)' : open ? '#5fe1ff' : '#8a93a8'}">${st}</span></button>`;
  }).join('');
  const labels = D.SECTORS.map((s, i) => {
    const ws = D.WORLDS.filter(w => w.sector === i);
    const top = Math.min(...ws.map(w => w.y)), bottom = Math.max(...ws.map(w => w.y)), cx = ws.reduce((t, w) => t + w.x, 0) / ws.length;
    const ly = top - 13 >= 6 ? top - 13 : Math.min(94, bottom + 12);
    return `<div class="gsec" style="left:${GX(cx)}px;top:${GY(ly)}px;color:${s.color};${i > reached ? 'opacity:.45' : ''}">${esc(s.name)}<small>${i > reached ? 'Locked sector' : esc(s.blurb)}</small></div>`;
  }).join('');
  el.innerHTML = `<div class="gmap" id="gmap"><div class="gspace" style="width:${W}px;height:${H}px">${galaxySvg(reached)}${labels}${planets}</div></div>
    ${topbar('Galaxy map')}
    <div class="topbar gbar"><span class="chip">Squad: ${sq.mechs} of 5 mechs, ${sq.titans} of 1 Titan</span><button class="ghost" data-go="hangar">Change squad</button><button class="ghost" id="gDiff">${D.diffOf(save).name} mode</button></div>
    <div class="ginfo" id="ginfo"></div>`;
  bindGo(el);
  $('gDiff').onclick = settings;
  const info = () => {
    const i = galaxyFocus, w = D.WORLDS[i], open = D.worldUnlocked(save, i), pr = save.progress[w.id], c = D.CLANS[w.clan], s = D.SECTORS[w.sector];
    const prev = D.WORLDS[i - 1];
    $('ginfo').innerHTML = `<div class="muted" style="color:${s.color};font-weight:700">${esc(s.name)}</div><h2>${esc(w.name)}</h2>
      <div class="clanrow"><i style="background:${c.css}"></i><b>${esc(c.name)} clan</b><span class="muted">${esc(c.skill)}</span></div>
      <p>${esc(w.blurb)}</p>
      ${open ? '' : `<p><b>Locked.</b> Beat ${esc(prev.boss.name)} on ${esc(prev.name)} to fly here.</p>`}
      <div class="row">
        <button ${open ? '' : 'disabled'} class="${open && !pr.battle ? 'go' : ''}" data-m="battle" data-w="${i}">${pr.battle ? 'Battle again' : 'Battle'}</button>
        <button class="${pr.battle && !pr.boss ? 'go' : ''}" ${open && pr.battle ? '' : 'disabled'} data-m="boss" data-w="${i}">Boss: ${esc(w.boss.name)}</button>
      </div>
      ${open && !pr.battle ? '<p class="muted">Win a battle here to find the Boss Titan and new missions.</p>' : ''}
      ${open && pr.battle ? `<div class="mrow">${['defend', 'escort', 'beacons'].map(k => `<button class="ghost" data-m="${k}" data-w="${i}" title="${esc(MISSION_KINDS[k].desc)}">${MISSION_KINDS[k].short}</button>`).join('')}${pr.boss ? `<button class="ghost" data-m="rush" data-w="${i}">Boss rush</button>` : ''}</div>` : ''}`;
    $('ginfo').querySelectorAll('[data-m]').forEach(b => b.onclick = () => launch(makeMission(b.dataset.m, +b.dataset.w), 'galaxy'));
    el.querySelectorAll('.gp').forEach(b => b.classList.toggle('sel', +b.dataset.gw === i));
  };
  info();
  const map = $('gmap');
  let drag = null, moved = 0;
  el.querySelectorAll('.gp').forEach(b => b.onclick = () => { if (moved > 6) return; galaxyFocus = +b.dataset.gw; sfx('ui'); info(); centreOn(galaxyFocus, true); });
  const centreOn = (i, smooth) => {
    const w = D.WORLDS[i], portrait = window.innerHeight > window.innerWidth;
    const x = GX(w.x) - map.clientWidth * (portrait ? 0.5 : 0.6), y = GY(w.y) - map.clientHeight * (portrait ? 0.35 : 0.45);
    if (map.scrollTo) map.scrollTo({ left: x, top: y, behavior: smooth ? 'smooth' : 'auto' }); else { map.scrollLeft = x; map.scrollTop = y; }
  };
  centreOn(galaxyFocus, false);
  // Drag to look around with a mouse (touch already scrolls).
  map.onpointerdown = (e) => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, y: e.clientY, l: map.scrollLeft, t: map.scrollTop }; moved = 0; };
  map.onpointermove = (e) => { if (!drag) return; moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y); map.scrollLeft = drag.l - (e.clientX - drag.x); map.scrollTop = drag.t - (e.clientY - drag.y); };
  map.onpointerup = map.onpointerleave = () => { drag = null; setTimeout(() => { moved = 0; }, 0); };
};

const MISSION_KINDS = {
  defend: { name: 'Defend the lander', short: 'Defend', desc: 'Hold off waves of enemies until the last wave is beaten.' },
  escort: { name: 'Escort the convoy', short: 'Escort', desc: 'Keep the supply convoy safe until it reaches the far side.' },
  beacons: { name: 'Capture the beacons', short: 'Beacons', desc: 'Stand in each beacon ring until it turns blue.' },
  rush: { name: 'Boss rush', short: 'Boss rush', desc: 'Fight the Boss Titans of this sector one after another.' },
};
function makeMission(kind, wi) {
  const world = D.WORLDS[wi];
  const pr = save.progress[world.id];
  const df = D.diffOf(save);
  // On Easy, winning a world again only makes it a little harder.
  const replays = Math.min(pr.replays || 0, df.replays ?? 99);
  const base = kind === 'boss' ? 'boss' : 'battle';
  const map = D.randomMap(world, (Math.random() * 1e9) | 0, base);
  let enemies = D.scaleEnemies(D.missionEnemies(wi, base, replays), df.count, df.titans !== false);
  const tier = D.worldTier(wi);
  const bossChassis = (w) => w.sector >= 2 ? 'dawnhammer' : 'skybreaker';
  if (kind === 'boss') enemies.push({ chassis: bossChassis(world), weapon: world.boss.weapon || 'rocket', lvl: Math.floor(tier), boss: true, i: 20, j: 4 });
  const m = { kind, world, worldIndex: wi, map, enemies, boss: kind === 'boss' ? world.boss : null,
    enemyDmg: 0.48 + 0.08 * Math.min(tier, 5.5) + Math.min(replays, 4) * 0.02, bossHpMult: (kind === 'boss' && !pr.boss ? 0.85 : 1) + 0.15 * Math.min(replays, 5),
    title: kind === 'boss' ? `${world.name}: Boss ${world.boss.name}` : MISSION_KINDS[kind] ? `${world.name}: ${MISSION_KINDS[kind].name}` : `${world.name}: Battle` };
  if (kind === 'defend') {
    m.enemies = enemies.filter(e => CHASSIS_CLS(e) !== 'Titan').slice(0, Math.max(3, Math.ceil(enemies.length * 0.6)));
    m.waves = 3 + (world.sector >= 2 ? 1 : 0);
    m.waveTitan = tier >= 2 && df.titans !== false;
  } else if (kind === 'escort' || kind === 'beacons') {
    m.enemies = enemies.slice(0, Math.max(3, Math.ceil(enemies.length * 0.75)));
  } else if (kind === 'rush') {
    const ws = D.WORLDS.map((w, i) => [w, i]).filter(([w, i]) => w.sector === world.sector && save.progress[w.id].boss);
    m.enemies = [];
    m.rush = ws.map(([w, i]) => ({ chassis: bossChassis(w), weapon: w.boss.weapon || 'rocket', lvl: Math.floor(D.worldTier(i)), boss: Object.assign({}, w.boss) }));
    m.bossHpMult = 0.6;
    m.boss = m.rush[0]?.boss || world.boss;
    m.strikeStart = 60;
  }
  return m;
}
const CHASSIS_CLS = (e) => D.CHASSIS[e.chassis]?.cls;

// ----- League -----
RENDER.league = () => {
  const el = $('league');
  const lg = save.league, L = D.LEAGUES[lg.tier];
  const opp = D.leagueOpponent(lg);
  el.innerHTML = `${topbar('League')}
    <div class="side" style="left:calc(16px + var(--sal));width:auto;right:calc(16px + var(--sar));top:calc(76px + var(--sat))">
      <div class="league-head"><span class="big" style="color:${L.color}">${L.name} League</span><span class="chip">Season ${lg.season}</span><span class="chip">Match ${Math.min(lg.match + 1, D.SEASON_MATCHES)} of ${D.SEASON_MATCHES}</span></div>
      <p class="muted">Win a match for 3 points. Win without losing a mech for 1 bonus point. The top 2 at the end of the season move up a league.</p>
      <table><thead><tr><th>#</th><th>Pilot</th><th>Points</th></tr></thead><tbody>
        ${D.leagueSorted(lg).map((t, i) => `<tr class="${t.me ? 'me' : ''}"><td>${i + 1}</td><td>${t.me ? esc(save.pilot) + ' (you)' : esc(t.name)}${!t.me && t === opp ? ' <span class="tag t">next</span>' : ''}</td><td>${t.pts}</td></tr>`).join('')}
      </tbody></table>
      <div class="btns" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button class="go" id="lPlay">Play match vs ${esc(opp.name)}</button><button class="ghost" data-go="hangar">Change squad</button></div>
      <p class="note">Leagues: ${D.LEAGUES.map(x => x.name).join(', ')}. Season prize for 1st place here: ${fmt(L.prize)} cash.</p>
    </div>`;
  bindGo(el);
  $('lPlay').onclick = () => launch(makeLeagueMission(), 'league');
};

function makeLeagueMission() {
  const lg = save.league;
  const opp = D.leagueOpponent(lg);
  const open = D.WORLDS.map((w, i) => i).filter(i => D.worldUnlocked(save, i));
  const wi = open[Math.floor(Math.random() * open.length)] || 0;
  const world = D.WORLDS[wi];
  const tierF = Math.min(2.6, lg.tier * 0.65 + opp.skill);
  const enemies = D.scaleEnemies(D.missionEnemies(Math.min(2, Math.floor(tierF)), 'battle', Math.max(0, lg.tier - 1) * 2), D.diffOf(save).count, D.diffOf(save).titans !== false);
  return { kind: 'league', world, worldIndex: wi, map: D.randomMap(world, (Math.random() * 1e9) | 0, 'battle'), enemies,
    enemyDmg: 0.5 + 0.07 * lg.tier, opponent: opp.name, title: `League match vs ${opp.name}` };
}

// ----- Hangar -----
RENDER.hangar = () => {
  const el = $('hangar');
  el.innerHTML = `${topbar('Hangar')}<div class="side"><div class="tabs">
      ${[['squad', 'Squad'], ['shop', 'Shop'], ['wup', 'Weapon upgrades'], ['fusion', 'Fusion Lab']].map(([k, n]) => `<button data-tab="${k}" class="${hangarTab === k ? 'on' : ''}">${n}</button>`).join('')}
    </div><div id="hBody"></div></div>`;
  bindGo(el);
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { hangarTab = b.dataset.tab; sfx('ui'); RENDER.hangar(); });
  const body = $('hBody');
  if (hangarTab === 'squad') hangarSquad(body);
  else if (hangarTab === 'shop') hangarShop(body);
  else if (hangarTab === 'wup') weaponUpgrades(body);
  else fusionLab(body);
};

function mechLine(m) {
  const ch = D.CHASSIS[m.chassis];
  const p = m.parts;
  return `${ch.cls} · ${D.WEAPONS[m.weapon].name} · ${D.PARTS.legs[p.legs].name} legs, ${D.PARTS.arms[p.arms].name}`;
}

function hangarSquad(body) {
  const sq = D.squadCounts(save);
  const accent = D.CLANS[save.clan || 'thornroot'].color;
  if (!save.mechs.find(m => m.uid === hangarLook)) hangarLook = (squadMechs()[0] || save.mechs[0])?.uid;
  const card = (m) => {
    const inSq = save.squad.includes(m.uid), titan = D.isTitan(m);
    const can = inSq || D.canJoinSquad(save, m);
    const bay = inSq ? (titan ? 'Titan bay' : 'Bay ' + (squadMechs().filter(x => !D.isTitan(x)).indexOf(m) + 1)) : '';
    return `<div class="card pc ${m.uid === hangarLook ? 'sel' : ''}" data-look="${m.uid}">${mechPic(m, 'full', accent)}<h3>${esc(m.name)}</h3><p>${esc(mechLine(m))}</p>
      <button class="wbtn" data-wpick="${m.uid}">${weaponIcon(D.WEAPONS[m.weapon])}<span>${D.WEAPONS[m.weapon].name}${markTag(m.weapon)}</span><b>Change</b></button>
      <div class="row">${bay ? `<span class="tag ${titan ? 't' : ''}">${bay}</span>` : ''}
      <button data-sq="${m.uid}" ${can ? '' : 'disabled'} class="${inSq ? 'ghost' : ''}">${inSq ? 'Take out' : can ? 'Add to squad' : titan ? 'Titan bay full' : 'Squad full'}</button>
      <button class="ghost" data-ws="${m.uid}">Workshop</button>
      <button class="ghost" data-sell="${m.uid}" ${save.mechs.length > 1 ? '' : 'disabled'}>Sell</button></div></div>`;
  };
  const inSquad = squadMechs(), bench = save.mechs.filter(m => !save.squad.includes(m.uid));
  const allies = D.WORLDS.filter(w => save.progress[w.id]?.boss && w.clan !== save.clan).map(w => w.clan).filter((c, i, a) => a.indexOf(c) === i);
  const allyHtml = allies.length ? `<div class="card" style="margin-bottom:10px"><h3>Clan ally</h3><p>Clans you beat will lend you their skill as a second skill in battle (Q on a keyboard).</p>
      <div class="allyrow">${allies.map(k => `<button data-ally="${k}" class="${save.allyClan === k ? 'go' : 'ghost'}" style="border-left:5px solid ${D.CLANS[k].css}">${esc(D.CLANS[k].name)}: ${esc(D.CLANS[k].skill)}</button>`).join('')}</div>
      ${save.allyClan && D.CLANS[save.allyClan] ? `<p class="muted">${esc(D.CLANS[save.allyClan].desc)}</p>` : ''}</div>`
    : `<p class="muted">Beat a world's Boss Titan and its clan will join you as an ally, with a second skill.</p>`;
  body.innerHTML = `${allyHtml}<p><b>Squad: ${sq.mechs} of 5 mechs, ${sq.titans} of 1 Titan.</b> <span class="muted">Tap a mech to find it in the hangar.</span></p>
    <h3>In the squad</h3><div class="grid">${inSquad.map(card).join('')}</div>
    ${bench.length ? `<h3 style="margin-top:14px">Waiting in storage</h3><div class="grid">${bench.map(card).join('')}</div>` : ''}`;
  body.querySelectorAll('[data-ally]').forEach(b => b.onclick = () => { save.allyClan = b.dataset.ally; persist(); sfx('ui'); RENDER.hangar(); });
  body.querySelectorAll('[data-look]').forEach(c => c.onclick = (e) => {
    if (e.target.closest('button')) return;
    hangarLook = c.dataset.look; sfx('ui');
    body.querySelectorAll('[data-look]').forEach(x => x.classList.toggle('sel', x === c));
    previewMech(save.mechs.find(m => m.uid === hangarLook));
  });
  body.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => {
    const uid = b.dataset.sq, m = save.mechs.find(x => x.uid === uid);
    if (save.squad.includes(uid)) {
      if (save.squad.length > 1) save.squad = save.squad.filter(u => u !== uid); else { toast('Your squad needs at least one mech.'); return; }
    } else if (D.canJoinSquad(save, m)) { save.squad.push(uid); D.fixSquad(save); }
    hangarLook = uid;
    sfx('ui'); persist(); RENDER.hangar();
  });
  body.querySelectorAll('[data-ws]').forEach(b => b.onclick = () => { workshopMech = b.dataset.ws; show('workshop'); });
  body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => sellMech(b.dataset.sell));
  body.querySelectorAll('[data-wpick]').forEach(b => b.onclick = () => { sfx('ui'); weaponPicker(b.dataset.wpick); });
  previewMech(save.mechs.find(m => m.uid === hangarLook));
}

// Sell a mech to the scrapyard. Its weapon goes back into the armoury, and
// parts stay unlocked because they belong to every mech.
function sellMech(uid) {
  const m = save.mechs.find(x => x.uid === uid);
  if (!m) return;
  if (save.mechs.length <= 1) { toast('You need to keep at least one mech.'); return; }
  const inSq = save.squad.includes(uid);
  if (inSq && save.squad.length <= 1) { toast('Add another mech to your squad before selling this one.'); return; }
  const v = D.sellValue(m), w = D.WEAPONS[m.weapon];
  sfx('ui');
  dialog(`<h2>Sell ${esc(m.name)}?</h2>
    <p>The scrapyard pays ${price(v.credits, v.salvage)} for it.</p>
    <p class="muted">${w ? `Its ${esc(w.name)} goes back into your armoury. ` : ''}Parts you bought stay unlocked for your other mechs.${inSq ? ' It will leave your squad.' : ''}</p>
    <p><b>You can't get this mech back once it's sold.</b></p>
    <div class="btns"><button class="go" id="sellYes">Sell it</button><button class="ghost" id="sellNo">Keep it</button></div>`, () => {
    $('sellNo').onclick = closeDialog;
    $('sellYes').onclick = () => {
      if (m.weapon) save.armoury[m.weapon] = (save.armoury[m.weapon] || 0) + 1;
      save.mechs = save.mechs.filter(x => x.uid !== uid);
      save.squad = save.squad.filter(x => x !== uid);
      D.fixSquad(save);
      if (hangarLook === uid) hangarLook = null;
      if (workshopMech === uid) workshopMech = null;
      save.credits += v.credits; save.salvage += v.salvage;
      persist(); sfx('buy'); closeDialog();
      toast(`Sold ${m.name} for ${fmt(v.credits)} cash.`);
      RENDER.hangar();
    };
  });
}

function hangarShop(body) {
  const mechCards = D.SHOP_MECHS.map(k => {
    const c = D.CHASSIS[k];
    return `<div class="card pc">${mechPic(D.newMech(k), 'full', D.CLANS[save.clan || 'thornroot'].color)}<h3>${c.name}</h3><p>${c.ultimate ? 'The biggest Titan of all. Has its own Ultimate level, 1 to 20, at 50,000 a level.' : c.cls + (c.cls === 'Titan' ? ': 4x the size and power. Goes in the Titan bay.' : '')}</p>
      <p>Armour ${c.hp} · Speed ${c.speed}</p><div class="row">${price(c.cost, c.salvage)}<button data-buy-mech="${k}" ${canPay(c.cost, c.salvage) ? '' : 'disabled'}>Buy</button></div></div>`;
  }).join('');
  const reached = D.sectorReached(save);
  const lockedIn = (sec) => `<span class="tag">Found in ${D.SECTORS[sec].name}</span>`;
  const weaponCard = (k) => {
    const w = D.WEAPONS[k], locked = (w.sector || 0) > reached;
    return `<div class="card pc" style="${locked ? 'opacity:.55' : ''}">${weaponIcon(w)}<h3>${w.name}</h3><p>${w.desc}</p><p>In your armoury: ${save.armoury[k] || 0}</p>
      <div class="row">${locked ? lockedIn(w.sector) : `${price(w.cost)}<button data-buy-w="${k}" ${canPay(w.cost) ? '' : 'disabled'}>Buy</button>${save.armoury[k] > 0 ? `<button class="ghost" data-eqw="${k}">Equip</button>` : ''}`}</div></div>`;
  };
  const weaponCards = D.SHOP_WEAPONS.filter(k => D.WEAPONS[k].cost > 0 && !D.WEAPONS[k].titan).map(weaponCard).join('');
  const titanCards = D.SHOP_WEAPONS.filter(k => D.WEAPONS[k].cost > 0 && D.WEAPONS[k].titan).map(weaponCard).join('');
  const strikeCards = Object.entries(D.STRIKES).map(([k, s]) => {
    const own = save.strikes[k], locked = !own && (s.sector || 0) > reached;
    return `<div class="card pc ${save.strike === k ? 'sel' : ''}" style="${locked ? 'opacity:.55' : ''}">${strikeIcon(k)}<h3>${s.name}</h3><p>${s.desc}</p><div class="row">
      ${locked ? lockedIn(s.sector) : own ? (save.strike === k ? '<span class="tag">In use</span>' : `<button data-use-strike="${k}">Use this one</button>`) : `${price(s.cost, s.salvage)}<button data-buy-strike="${k}" ${canPay(s.cost, s.salvage) ? '' : 'disabled'}>Buy</button>`}
      </div></div>`;
  }).join('');
  const droneCards = Object.entries(D.DRONE).map(([k, d]) => {
    const lvl = save.drone[k];
    const cost = d.costs[lvl];
    return `<div class="card pc">${droneIcon(k)}<h3>Drone ${d.name}</h3><p>${d.desc}</p><div class="pips">${Array.from({ length: d.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row">${lvl >= d.max ? '<span class="tag">Maxed out</span>' : `${price(cost)}<button data-buy-drone="${k}" ${canPay(cost) ? '' : 'disabled'}>Upgrade</button>`}</div></div>`;
  }).join('');
  body.innerHTML = `<h3>Mechs</h3><div class="grid">${mechCards}</div>
    <h3 style="margin-top:14px">Mech weapons</h3><p class="muted">For Light, Medium and Heavy mechs.</p><div class="grid">${weaponCards}</div>
    <h3 style="margin-top:14px">Titan weapons</h3><p class="muted">Much bigger guns. Only Titans can carry them.</p><div class="grid">${titanCards}</div>
    <h3 style="margin-top:14px">Mothership strikes</h3><div class="grid">${strikeCards}</div>
    <h3 style="margin-top:14px">Companion drone</h3><div class="grid">${droneCards}</div>
    <p class="note">New legs, arms, heads and backpacks are in the Mech Workshop.</p>`;
  body.querySelectorAll('[data-buy-mech]').forEach(b => b.onclick = () => {
    const k = b.dataset.buyMech, c = D.CHASSIS[k];
    if (!pay(c.cost, c.salvage)) return;
    const m = D.newMech(k, 'blaster');
    save.mechs.push(m);
    if (D.canJoinSquad(save, m)) { save.squad.push(m.uid); D.fixSquad(save); }
    hangarLook = m.uid;
    if (c.cls === 'Titan') award('bigboots');
    if (c.ultimate) award('ultimate');
    persist(); toast(`${c.name} joined your hangar!`); previewMech(m); RENDER.hangar();
  });
  body.querySelectorAll('[data-buy-w]').forEach(b => b.onclick = () => {
    const k = b.dataset.buyW;
    if (!pay(D.WEAPONS[k].cost)) return;
    save.armoury[k] = (save.armoury[k] || 0) + 1; persist(); RENDER.hangar();
    equipOnPicker(k);
  });
  body.querySelectorAll('[data-eqw]').forEach(b => b.onclick = () => equipOnPicker(b.dataset.eqw));
  body.querySelectorAll('[data-buy-strike]').forEach(b => b.onclick = () => {
    const k = b.dataset.buyStrike, s = D.STRIKES[k];
    if (!pay(s.cost, s.salvage)) return;
    save.strikes[k] = true; save.strike = k; persist(); RENDER.hangar();
  });
  body.querySelectorAll('[data-use-strike]').forEach(b => b.onclick = () => { save.strike = b.dataset.useStrike; persist(); RENDER.hangar(); });
  body.querySelectorAll('[data-buy-drone]').forEach(b => b.onclick = () => {
    const k = b.dataset.buyDrone, d = D.DRONE[k];
    if (!pay(d.costs[save.drone[k]])) return;
    save.drone[k]++; persist(); RENDER.hangar();
  });
}

function fusionLab(body) {
  const owned = Object.keys(D.WEAPONS).filter(k => (save.armoury[k] || 0) > 0 && !D.WEAPONS[k].titan);
  const pick = (k, sel) => `<button data-f="${k}" class="wpick ${sel ? 'on' : ''}" style="${sel ? 'border-color:var(--cyan)' : ''}">${weaponIcon(D.WEAPONS[k])}${D.WEAPONS[k].name} ×${save.armoury[k]}</button>`;
  const recipe = fuseA && fuseB ? D.findRecipe(fuseA, fuseB) : null;
  const book = D.RECIPES.map(r => {
    const known = save.recipes.includes(r.out);
    return `<div class="card pc">${known ? weaponIcon(D.WEAPONS[r.out]) : '<span class="pic q">?</span>'}<h3>${known ? D.WEAPONS[r.out].name : '???'}</h3><p>${D.WEAPONS[r.a].name} + ${known ? D.WEAPONS[r.b].name : '???'}</p>${known ? `<p>${D.WEAPONS[r.out].desc}</p>` : ''}</div>`;
  }).join('');
  body.innerHTML = `<p>Put two weapons from your armoury into the lab. If they fuse, you get a brand new weapon. It costs ${price(D.FUSE_COST.credits, D.FUSE_COST.salvage)} and uses up both weapons.</p>
    <p class="muted">Weapons fitted to a mech aren't in the armoury. Buy spares in the Shop.</p>
    <p><b>First weapon:</b></p><div class="toolset" id="fa">${owned.map(k => pick(k, fuseA === k)).join('') || '<span class="muted">Your armoury is empty.</span>'}</div>
    <p><b>Second weapon:</b></p><div class="toolset" id="fb">${owned.filter(k => k !== fuseA || save.armoury[k] > 1).map(k => pick(k, fuseB === k)).join('') || '<span class="muted">You need a second weapon.</span>'}</div>
    <div class="btns" style="display:flex;gap:10px;margin:14px 0"><button class="go" id="fuseGo" ${fuseA && fuseB && canPay(D.FUSE_COST.credits, D.FUSE_COST.salvage) ? '' : 'disabled'}>Fuse them</button></div>
    <h3>Recipe book</h3><div class="grid">${book}</div>`;
  body.querySelectorAll('#fa [data-f]').forEach(b => b.onclick = () => { fuseA = b.dataset.f; if (fuseB === fuseA && save.armoury[fuseA] < 2) fuseB = null; sfx('ui'); RENDER.hangar(); });
  body.querySelectorAll('#fb [data-f]').forEach(b => b.onclick = () => { fuseB = b.dataset.f; sfx('ui'); RENDER.hangar(); });
  $('fuseGo').onclick = () => {
    if (!recipe) { toast('Those two won\'t fuse. Try another pair!'); return; }
    if (!pay(D.FUSE_COST.credits, D.FUSE_COST.salvage)) return;
    save.armoury[fuseA]--; save.armoury[fuseB]--;
    save.armoury[recipe.out] = (save.armoury[recipe.out] || 0) + 1;
    if (!save.recipes.includes(recipe.out)) save.recipes.push(recipe.out);
    save.stats.fused++;
    award('inventor');
    persist();
    sfx('medal');
    dialog(`<h2>${D.WEAPONS[recipe.out].name}!</h2><p>${D.WEAPONS[recipe.out].desc}</p><p class="muted">It's in your armoury. Fit it to a mech in the Workshop.</p>
      <div class="btns"><button class="go" id="fOk">Great</button></div>`, () => { $('fOk').onclick = closeDialog; });
    fuseA = fuseB = null; RENDER.hangar();
  };
}

// ----- Workshop -----
RENDER.workshop = () => {
  const el = $('workshop');
  if (!save.mechs.find(m => m.uid === workshopMech)) workshopMech = (squadMechs()[0] || save.mechs[0]).uid;
  const m = save.mechs.find(x => x.uid === workshopMech);
  el.innerHTML = `${topbar('Mech Workshop')}<div class="side">
    <div class="toolset" style="margin-bottom:10px">${save.mechs.map(x => `<button data-pick="${x.uid}" class="mpick ${x.uid === m.uid ? 'on' : ''}">${mechPic(x, 'full', D.CLANS[save.clan || 'thornroot'].color, 'sm')}${esc(x.name)}</button>`).join('')}</div>
    <div class="tabs">${[['parts', 'Parts'], ['paint', 'Paint and name'], ['upgrades', 'Upgrades'], ['weapon', 'Weapon']].map(([k, n]) => `<button data-tab="${k}" class="${workshopTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div id="wBody"></div></div>`;
  bindGo(el);
  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { workshopMech = b.dataset.pick; sfx('ui'); RENDER.workshop(); });
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { workshopTab = b.dataset.tab; sfx('ui'); RENDER.workshop(); });
  const body = $('wBody');
  if (workshopTab === 'parts') wsParts(body, m);
  else if (workshopTab === 'paint') wsPaint(body, m);
  else if (workshopTab === 'upgrades') wsUpgrades(body, m);
  else wsWeapon(body, m);
  previewMech(m);
};

const PART_VIEW = { legs: 'legs', arms: 'arms', head: 'head', back: 'back' };
function wsParts(body, m) {
  body.innerHTML = `<p class="muted">Buy a part once, then swap it onto any of your mechs for free.</p>` + D.PART_SLOTS.map(slot => `
    <h3 style="margin-top:12px">${slot.name}</h3><div class="grid">${Object.entries(D.PARTS[slot.key]).map(([k, p]) => {
      const owned = save.parts[slot.key].includes(k);
      const on = m.parts[slot.key] === k;
      const look = { chassis: m.chassis, paint: m.paint, parts: Object.assign({}, m.parts, { [slot.key]: k }) };
      return `<div class="card pc ${on ? 'sel' : ''}">${mechPic(look, PART_VIEW[slot.key] || 'full', D.CLANS[save.clan || 'thornroot'].color)}<h3>${p.name}</h3><p>${p.desc}</p><div class="row">
        ${on ? '<span class="tag">Fitted</span>' : owned ? `<button data-fit="${slot.key}:${k}">Fit it</button>` : `${price(p.cost, p.salvage)}<button data-buyp="${slot.key}:${k}" ${canPay(p.cost, p.salvage) ? '' : 'disabled'}>Buy and fit</button>`}
      </div></div>`;
    }).join('')}</div>`).join('');
  const fit = (slot, k) => {
    m.parts[slot] = k;
    if (slot === 'legs' && k === 'flight') award('flyer');
    persist(); sfx('ui'); RENDER.workshop();
  };
  body.querySelectorAll('[data-fit]').forEach(b => b.onclick = () => { const [s, k] = b.dataset.fit.split(':'); fit(s, k); });
  body.querySelectorAll('[data-buyp]').forEach(b => b.onclick = () => {
    const [s, k] = b.dataset.buyp.split(':'), p = D.PARTS[s][k];
    if (!pay(p.cost, p.salvage)) return;
    save.parts[s].push(k); toast(`${p.name} unlocked for all your mechs!`); fit(s, k);
  });
}

function wsPaint(body, m) {
  body.innerHTML = `<p><label>Mech name<br><input id="pName" maxlength="16" value="${esc(m.name)}"></label> <button id="pNameOk">Save name</button></p>
    <h3>Paint jobs</h3><p class="muted">Paint is always free. Try as many as you like.</p>
    <div class="swatches">${D.PAINTS.map((p, i) => `<button class="sw" data-paint="${i}"><span><b style="background:${p.body}"></b><b style="background:${p.trim}"></b><b style="background:${p.visor}"></b></span>${esc(p.name)}</button>`).join('')}</div>
    <h3 style="margin-top:14px">Mix your own</h3>
    <div class="toolset" style="align-items:center">
      <label>Body <input type="color" id="cBody" value="${m.paint.body}"></label>
      <label>Stripes <input type="color" id="cTrim" value="${m.paint.trim}"></label>
      <label>Visor <input type="color" id="cVisor" value="${m.paint.visor}"></label>
    </div>`;
  const done = () => { award('designer'); persist(); previewMech(m); };
  $('pNameOk').onclick = () => { m.name = ($('pName').value.trim() || D.CHASSIS[m.chassis].name).slice(0, 16); done(); RENDER.workshop(); };
  body.querySelectorAll('[data-paint]').forEach(b => b.onclick = () => { m.paint = Object.assign({}, D.PAINTS[+b.dataset.paint]); sfx('ui'); done(); RENDER.workshop(); });
  for (const [id, key] of [['cBody', 'body'], ['cTrim', 'trim'], ['cVisor', 'visor']]) {
    $(id).oninput = () => { m.paint = Object.assign({}, m.paint, { [key]: $(id).value, name: 'Custom' }); done(); };
  }
}

function wsUpgrades(body, m) {
  const st = D.mechStats(m);
  if (D.CHASSIS[m.chassis].ultimate) return wsUltimate(body, m, st);
  const rows = [['armour', 'Armour', 'More health before your mech powers down.'], ['shield', 'Shields', 'A force field that soaks up hits and refills.'], ['weapon', 'Weapon power', 'Every shot hits harder.']];
  body.innerHTML = `<p>Armour ${st.hp} · Shields ${st.shield} · Speed ${st.speed.toFixed(1)} · Damage ×${st.dmgMult.toFixed(2)}</p>` + rows.map(([k, n, d]) => {
    const lvl = m.up[k], cost = D.statUpCost(m, k);
    return `<div class="stat">${upgradeIcon(k)}<b>${n}</b><div><div class="pips">${Array.from({ length: D.MAX_STAT_UP }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div><span class="muted" style="font-size:13px">${d}</span></div>
      ${lvl >= D.MAX_STAT_UP ? '<span class="tag">Max</span>' : `<button data-up="${k}" ${canPay(cost) ? '' : 'disabled'}>+ ${fmt(cost)}</button>`}</div>`;
  }).join('') + `<p class="note">Legs and arms are changed with parts: Walker to Runner to Hover to Flight, and Single gun to Twin guns to Arm cannons to Shoulder array.</p>`;
  body.querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
    const k = b.dataset.up;
    if (!pay(D.statUpCost(m, k))) return;
    m.up[k]++; persist(); RENDER.workshop();
  });
  body.insertAdjacentHTML('beforeend', `<h3 style="margin-top:14px">${esc(D.WEAPONS[m.weapon].name)} upgrades</h3><p class="muted">These stay with the weapon, whichever mech carries it.</p>${wupRows(m.weapon)}`);
  bindWup(body, () => RENDER.workshop());
}

// ----- Weapons: equip and unequip -----
const wStats = (w) => `Damage ${Math.round(w.dmg)}${w.multi ? ' ×' + w.multi : ''} · Range ${Math.round(w.range)}${w.splash ? ' · Blast' : ''}${w.burn || w.fire ? ' · Fire' : ''}${w.freeze ? ' · Slows' : ''}${w.chain ? ' · Chains ' + w.chain : ''}`;

// ----- Weapon upgrades -----
const markTag = (k) => { const mk = D.weaponMark(save, k); return mk > 1 ? ` <span class="tag">Mk ${mk}</span>` : ''; };
function wupRows(k) {
  const lv = D.weaponLevels(save, k);
  return Object.entries(D.WEAPON_UPS).map(([t, u]) => {
    const l = lv[t], c = D.weaponUpCost(k, l);
    return `<div class="stat">${upgradeIcon(t)}<b>${u.name}</b><div><div class="pips">${Array.from({ length: D.weaponMaxUp(k) }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><span class="muted" style="font-size:13px">${u.desc}${D.weaponMaxUp(k) > D.MAX_WEAPON_UP ? ` Level ${l} of ${D.weaponMaxUp(k)}.` : ''}</span></div>
      ${l >= D.weaponMaxUp(k) ? '<span class="tag">Max</span>' : `<button data-wup="${k}:${t}" ${canPay(c.credits, c.salvage) ? '' : 'disabled'}>+ ${price(c.credits, c.salvage)}</button>`}</div>`;
  }).join('');
}
function bindWup(body, redraw) {
  body.querySelectorAll('[data-wup]').forEach(b => b.onclick = () => {
    const [k, t] = b.dataset.wup.split(':');
    const lv = D.weaponLevels(save, k);
    if (lv[t] >= D.weaponMaxUp(k)) return;
    const c = D.weaponUpCost(k, lv[t]);
    if (!pay(c.credits, c.salvage)) return;
    lv[t]++;
    save.wup = save.wup || {}; save.wup[k] = lv;
    if (lv[t] >= D.weaponMaxUp(k)) award('gunsmith');
    persist(); toast(`${D.WEAPONS[k].name} is now Mk ${D.weaponMark(save, k)}!`); redraw();
  });
}
// Weapons you own: in the armoury, fitted to a mech, or a free starter gun.
function allOwnedWeapons() {
  const keys = new Set(['blaster', 'titancannon']);
  for (const [k, n] of Object.entries(save.armoury)) if (n > 0 && D.WEAPONS[k]) keys.add(k);
  for (const m of save.mechs) if (D.WEAPONS[m.weapon]) keys.add(m.weapon);
  return [...keys];
}
let wupPick = null;
function weaponUpgrades(body) {
  const owned = allOwnedWeapons();
  if (!owned.includes(wupPick)) wupPick = save.mechs.find(m => save.squad.includes(m.uid))?.weapon || owned[0];
  const tile = (k) => { const w = D.WEAPONS[k], used = save.mechs.filter(m => m.weapon === k).length;
    return `<button class="wpick ${k === wupPick ? 'on' : ''}" data-wsel="${k}" style="${k === wupPick ? 'border-color:var(--cyan)' : ''}">${weaponIcon(w)}${w.name}${markTag(k)}${used ? ` <span class="muted">· on ${used}</span>` : ''}</button>`; };
  const mechW = owned.filter(k => !D.WEAPONS[k].titan), titanW = owned.filter(k => D.WEAPONS[k].titan);
  const w = D.WEAPONS[wupPick], up = D.upgradedWeapon(wupPick, D.weaponLevels(save, wupPick));
  body.innerHTML = `<p>Make your weapons stronger. Each weapon has Power, Fire rate and Range, up to 5 levels each (the Titan Gatling goes to 20). An upgrade works on every copy of that weapon, on any mech.</p>
    <p><b>Mech weapons</b></p><div class="toolset">${mechW.map(tile).join('')}</div>
    ${titanW.length ? `<p><b>Titan weapons</b></p><div class="toolset">${titanW.map(tile).join('')}</div>` : ''}
    <div class="card" style="margin-top:12px"><h3>${weaponIcon(w)} ${w.name}${markTag(wupPick)}</h3><p>${wStats(up)} · ${(1 / up.rate).toFixed(1)} shots a second</p>${wupRows(wupPick)}</div>`;
  body.querySelectorAll('[data-wsel]').forEach(b => b.onclick = () => { wupPick = b.dataset.wsel; sfx('ui'); RENDER.hangar(); });
  bindWup(body, () => RENDER.hangar());
}

// The Ultimate Titan's own upgrade: one level, 1 to 20.
function wsUltimate(body, m, st) {
  const lvl = D.ultimateLevel(m), cost = D.ULTIMATE_UP_COST;
  body.innerHTML = `<p>Armour ${st.hp} · Shields ${st.shield} · Speed ${st.speed.toFixed(1)} · Damage ×${st.dmgMult.toFixed(2)}</p>
    <div class="stat">${upgradeIcon('ultimate')}<b>Ultimate level ${lvl}</b><div><div class="pips">${Array.from({ length: D.ULTIMATE_MAX }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
      <span class="muted" style="font-size:13px">Each level adds armour, shields and damage all at once.</span></div>
      ${lvl >= D.ULTIMATE_MAX ? '<span class="tag">Max</span>' : `<button id="ultUp" ${canPay(cost) ? '' : 'disabled'}>+ ${fmt(cost)}</button>`}</div>
    ${lvl < D.ULTIMATE_MAX ? `<p class="muted">You have ${fmt(save.credits)} cash. Level ${lvl + 1} costs ${fmt(cost)}.</p>` : '<p><b>Level 20. This Titan is a legend.</b></p>'}
    <h3 style="margin-top:14px">${esc(D.WEAPONS[m.weapon].name)} upgrades</h3><p class="muted">These stay with the weapon, whichever mech carries it.</p>${wupRows(m.weapon)}`;
  if ($('ultUp')) $('ultUp').onclick = () => {
    if (!pay(cost)) return;
    m.ult = lvl + 1;
    if (m.ult >= D.ULTIMATE_MAX) award('legend');
    persist(); toast(`${m.name} reached Ultimate level ${m.ult}!`); RENDER.workshop();
  };
  bindWup(body, () => RENDER.workshop());
}
function ownedWeapons() { return Object.keys(D.WEAPONS).filter(k => (save.armoury[k] || 0) > 0); }
// Put a weapon from the armoury on a mech. The old one goes back into the armoury.
// The Pulse Blaster is free, so a mech can always fall back to it.
const FREE_WEAPONS = ['blaster', 'titancannon'];
function equipWeapon(m, key) {
  if (!m || m.weapon === key || !D.WEAPONS[key] || !D.fitsWeapon(m, key)) return false;
  if (!FREE_WEAPONS.includes(key)) { if (!((save.armoury[key] || 0) > 0)) return false; save.armoury[key]--; }
  if (m.weapon && D.WEAPONS[m.weapon] && !FREE_WEAPONS.includes(m.weapon)) save.armoury[m.weapon] = (save.armoury[m.weapon] || 0) + 1;
  m.weapon = key;
  persist(); sfx('buy');
  return true;
}
const unequipWeapon = (m) => equipWeapon(m, D.defaultWeapon(m));
// The weapons this mech can pick from: what's in the armoury that fits, plus its free gun.
function weaponChoices(m) {
  const list = ownedWeapons().filter(k => k !== m.weapon && D.fitsWeapon(m, k) && !FREE_WEAPONS.includes(k));
  const free = D.defaultWeapon(m);
  if (m.weapon !== free) list.unshift(free);
  return list;
}
function refreshScreen() { if (screen === 'hangar') RENDER.hangar(); else if (screen === 'workshop') RENDER.workshop(); }

// Pick a weapon for one mech.
function weaponPicker(uid) {
  const m = save.mechs.find(x => x.uid === uid);
  if (!m) return;
  const cur = D.WEAPONS[m.weapon];
  const list = weaponChoices(m);
  const titan = D.isTitan(m);
  dialog(`<h2>${esc(m.name)}'s weapon</h2>
    ${titan ? '<p class="muted">Titans carry Titan weapons only.</p>' : ''}
    <div class="card pc sel">${weaponIcon(cur)}<h3>${cur.name}</h3><p>${wStats(cur)}</p>
      <div class="row">${!FREE_WEAPONS.includes(m.weapon) ? '<button class="ghost" id="wpOff">Unequip</button>' : '<span class="muted">The free starter gun</span>'}</div></div>
    <h3 style="margin:12px 0 8px">${titan ? 'Titan weapons in your armoury' : 'Your armoury'}</h3>
    <div class="grid">${list.map(k => { const w = D.WEAPONS[k]; return `<div class="card pc">${weaponIcon(w)}<h3>${w.name}</h3><p>${wStats(w)}</p>
      <div class="row"><span class="muted">${FREE_WEAPONS.includes(k) ? 'Free' : '×' + save.armoury[k]}</span><button class="go" data-wp="${k}">Equip</button></div></div>`; }).join('')}</div>
    ${list.length <= 1 ? `<p class="muted">${titan ? 'Buy Titan weapons in the Hangar shop.' : 'Buy more weapons in the Hangar shop, or fuse new ones in the Fusion Lab.'}</p>` : ''}
    <div class="btns"><button class="ghost" id="wpDone">Done</button></div>`, () => {
    $('wpDone').onclick = () => { closeDialog(); refreshScreen(); };
    if ($('wpOff')) $('wpOff').onclick = () => { unequipWeapon(m); toast(`${cur.name} is back in your armoury.`); weaponPicker(uid); };
    $('dialogBox').querySelectorAll('[data-wp]').forEach(b => b.onclick = () => { equipWeapon(m, b.dataset.wp); toast(`${m.name} now has the ${D.WEAPONS[b.dataset.wp].name}.`); closeDialog(); previewMech(m); refreshScreen(); });
  });
}

// Pick which mech gets a weapon (from the shop).
function equipOnPicker(key) {
  const w = D.WEAPONS[key];
  const list = squadMechs().concat(save.mechs.filter(m => !save.squad.includes(m.uid))).filter(m => D.fitsWeapon(m, key));
  dialog(`<h2>Equip the ${w.name}</h2><p class="muted">${wStats(w)}${w.titan ? ' · Titan weapon' : ''}</p>
    ${list.length ? '' : `<p>${w.titan ? 'You need a Titan to carry this. Buy one in the Mechs section of the shop.' : 'Only regular mechs can carry this.'}</p>`}
    <div class="grid">${list.map(m => `<div class="card pc">${mechPic(m, 'full', D.CLANS[save.clan || 'thornroot'].color)}<h3>${esc(m.name)}</h3><p>Has: ${D.WEAPONS[m.weapon].name}</p>
      <div class="row">${m.weapon === key ? '<span class="tag">Equipped</span>' : `<button class="go" data-eqon="${m.uid}">Equip</button>`}</div></div>`).join('')}</div>
    <div class="btns"><button class="ghost" id="eoDone">Not now</button></div>`, () => {
    $('eoDone').onclick = () => { closeDialog(); refreshScreen(); };
    $('dialogBox').querySelectorAll('[data-eqon]').forEach(b => b.onclick = () => {
      const m = save.mechs.find(x => x.uid === b.dataset.eqon);
      if (equipWeapon(m, key)) toast(`${m.name} now has the ${w.name}. Its old weapon is in your armoury.`);
      closeDialog(); previewMech(m); refreshScreen();
    });
  });
}

function wsWeapon(body, m) {
  const w = D.WEAPONS[m.weapon];
  const avail = weaponChoices(m);
  body.innerHTML = `${D.isTitan(m) ? '<p class="muted">Titans carry Titan weapons only.</p>' : ''}<div class="card pc sel">${weaponIcon(w)}<h3>${w.name}${w.fused ? ' <span class="tag t">Fused</span>' : ''}${w.titan ? ' <span class="tag t">Titan</span>' : ''}</h3><p>${w.desc}</p><p>${wStats(w)}</p>
      <div class="row">${!FREE_WEAPONS.includes(m.weapon) ? '<button class="ghost" id="wUnequip">Unequip</button>' : '<span class="muted">The free starter gun</span>'}</div></div>
    <h3 style="margin-top:12px">Your armoury: tap Equip to swap</h3>
    <div class="grid">${avail.map(k => `<div class="card pc">${weaponIcon(D.WEAPONS[k])}<h3>${D.WEAPONS[k].name}</h3><p>${D.WEAPONS[k].desc}</p><p class="muted">${wStats(D.WEAPONS[k])}</p><div class="row"><span class="muted">${FREE_WEAPONS.includes(k) ? 'Free' : '×' + save.armoury[k]}</span><button class="go" data-eq="${k}">Equip</button></div></div>`).join('')}</div>
    ${avail.length <= 1 ? '<p class="muted">Buy weapons in the Hangar shop, or fuse new ones in the Fusion Lab.</p>' : ''}`;
  if ($('wUnequip')) $('wUnequip').onclick = () => { unequipWeapon(m); toast(`${w.name} is back in your armoury.`); RENDER.workshop(); };
  body.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { equipWeapon(m, b.dataset.eq); RENDER.workshop(); });
}

// ----- Rank and medals -----
RENDER.medals = () => {
  const el = $('medals');
  const r = D.rankFor(save.level);
  const need = D.xpForLevel(save.level);
  const lg = save.league;
  el.innerHTML = `${topbar('Rank and medals')}<div class="side" style="left:calc(16px + var(--sal));width:auto;right:calc(16px + var(--sar))">
    <div class="card"><h3>${rankBadge(save.level)} ${esc(save.pilot)}</h3>
      <p>Pilot level ${save.level}. ${r.next ? `Next rank, ${r.next.name}, at level ${r.next.level}.` : 'Top rank reached!'}</p>
      <div class="bar"><i style="width:${Math.min(100, save.xp / need * 100)}%;background:var(--gold)"></i></div><p class="muted">${fmt(save.xp)} of ${fmt(need)} XP to the next level</p>
      <p>League: <b style="color:${D.LEAGUES[lg.tier].color}">${D.LEAGUES[lg.tier].name}</b>, season ${lg.season}</p>
      <p class="muted">Battles won ${save.stats.wins} · Blocks knocked down ${fmt(save.stats.blocks)} · Boss Titans beaten ${save.stats.bosses} · Salvage found ${save.stats.salvage}</p></div>
    <h3 style="margin:14px 0 8px">Ranks</h3><div class="toolset">${D.RANKS.map(x => `<span class="chip" style="${save.level >= x.level ? 'border-color:var(--gold)' : 'opacity:.5'}">${x.name} (level ${x.level})</span>`).join('')}</div>
    <h3 style="margin:14px 0 8px">Medals</h3><div class="grid">${D.MEDALS.map(md => {
      const got = save.medals[md.id];
      return `<div class="card pc ${got ? 'sel' : ''}" style="${got ? '' : 'opacity:.55'}">${medalIcon(got)}<h3>${got ? '★ ' : ''}${md.name}</h3><p>${md.desc}</p></div>`;
    }).join('')}</div></div>`;
  bindGo(el);
};

function award(id) {
  if (save.medals[id]) return false;
  save.medals[id] = Date.now();
  const md = D.MEDALS.find(x => x.id === id);
  if (md) { toast(`Medal: ${md.name}!`); sfx('medal'); }
  return true;
}

function checkMedals() {
  const s = save.stats, out = [];
  const rules = [
    ['first_win', s.wins >= 1], ['wrecker', s.blocks >= 100], ['smasher', s.blocks >= 1000], ['boss1', s.bosses >= 1],
    ['champion', D.WORLDS.every(w => save.progress[w.id].boss)], ['skyhammer', s.strikes >= 1], ['scrapper', s.salvage >= 25],
    ['builder', s.customPlays >= 1], ['ace', save.level >= 5],
    ['explorer', D.sectorReached(save) >= 1], ['voyager', D.sectorReached(save) >= 3],
  ];
  for (const [id, ok] of rules) if (ok && award(id)) out.push(id);
  return out;
}

// ----- Boss Builder (part of the Map Maker) -----
const BB = {
  size: { big: ['Big', 4.5], huge: ['Huge', 5.5], giant: ['Gigantic', 7] },
  armour: { normal: ['Normal', 2200], tough: ['Tough', 3400], super: ['Super', 5000] },
  colors: ['#ff3bd4', '#ff3b30', '#ff7a1a', '#ffd23f', '#3fae5a', '#5fe1ff', '#7b5dff', '#e8ecf2'],
};
function bbWeapons() {
  const reached = D.sectorReached(save);
  return Object.keys(D.WEAPONS).filter(k => { const w = D.WEAPONS[k]; return w.fused ? save.recipes.includes(k) : (w.sector || 0) <= reached; });
}
function bossBuilder(m) {
  if (!m.boss) m.boss = { name: 'Mega Boss', size: 'huge', armour: 'tough', weapon: 'rocket', color: '#ff3bd4', move: 'missiles' };
  const b = m.boss;
  const row = (key, list) => `<div class="toolset">${list.map(([v, label, style]) => `<button data-bb="${key}:${v}" class="${b[key] === v ? 'on' : ''}" style="${style || ''}">${label}</button>`).join('')}</div>`;
  return `<div class="card" style="margin-top:8px"><h3>Boss Builder</h3>
    <label>Boss name<br><input id="bbName" maxlength="18" value="${esc(b.name)}"></label>
    <b>Size</b>${row('size', Object.entries(BB.size).map(([k, v]) => [k, v[0]]))}
    <b>Toughness</b>${row('armour', Object.entries(BB.armour).map(([k, v]) => [k, v[0]]))}
    <b>Main weapon</b>${row('weapon', bbWeapons().map(k => [k, D.WEAPONS[k].name]))}
    <b>Special move</b>${row('move', Object.entries(BOSS_MOVES).map(([k, v]) => [k, v]))}
    <b>Colour</b>${row('color', BB.colors.map(c => [c, '&nbsp;', `background:${c};min-width:36px`]))}
    <p class="note">Place the Boss on the map, then press Play to fight it.</p></div>`;
}

// ----- Map Maker -----
const mk = { map: null, tool: 'build', h: 3, enemy: 'Medium', down: false, cell: 10 };
const ENEMY_TYPES = { Light: 'sprocket', Medium: 'bulwark', Heavy: 'hammerhead', Titan: 'skybreaker', Boss: 'skybreaker' };
RENDER.maker = () => {
  const el = $('maker');
  if (!mk.map) mk.map = D.emptyMap('ember');
  const m = mk.map;
  const tool = (k, n) => `<button data-tool="${k}" class="${mk.tool === k ? 'on' : ''}">${n}</button>`;
  el.innerHTML = `${topbar('Map Maker')}<div class="maker">
    <div class="board"><canvas id="makerCanvas"></canvas></div>
    <div class="tools">
      <label>Map name<br><input id="mkName" maxlength="20" value="${esc(m.name)}"></label>
      <div><b>World</b><div class="toolset">${Object.entries(D.THEMES).map(([k, t]) => `<button data-theme="${k}" class="${m.theme === k ? 'on' : ''}">${t.name}</button>`).join('')}</div></div>
      <div><b>Draw</b><div class="toolset">${tool('build', 'Building')}${tool('lava', 'Lava')}${tool('ice', 'Ice')}${tool('acid', 'Toxic pool')}${tool('mud', 'Sinking sand')}${tool('erase', 'Eraser')}${tool('enemy', 'Enemy')}${tool('start', 'Your start')}</div></div>
      <div id="mkOpt"></div>
      <div class="toolset"><button class="go" id="mkPlay">Play this map</button><button id="mkRandom">Random city</button><button class="ghost" id="mkClear">Clear</button></div>
      <div><b>Save slots</b><div class="toolset">${[0, 1, 2].map(i => `<button data-save="${i}">Save ${i + 1}</button><button class="ghost" data-load="${i}" ${save.maps[i] ? '' : 'disabled'}>Load ${i + 1}${save.maps[i] ? ': ' + esc(save.maps[i].name) : ''}</button>`).join('')}</div></div>
      <p class="note">Drag to draw. Tap a building again to make it taller with the height you picked. Storms only happen on Voltspire.</p>
    </div></div>`;
  bindGo(el);
  const opt = $('mkOpt');
  if (mk.tool === 'build') opt.innerHTML = `<b>Height</b><div class="toolset">${[1, 2, 3, 4, 5, 6, 7, 8].map(h => `<button data-h="${h}" class="${mk.h === h ? 'on' : ''}">${h}</button>`).join('')}</div>`;
  else if (mk.tool === 'enemy') opt.innerHTML = `<b>Enemy type</b><div class="toolset">${Object.keys(ENEMY_TYPES).map(k => `<button data-et="${k}" class="${mk.enemy === k ? 'on' : ''}">${k}</button>`).join('')}</div><p class="note">Tap an enemy again to remove it. One Boss per map.</p>${mk.enemy === 'Boss' ? bossBuilder(m) : ''}`;
  opt.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { mk.h = +b.dataset.h; RENDER.maker(); });
  opt.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { mk.enemy = b.dataset.et; RENDER.maker(); });
  // Boss Builder controls.
  const bb = m.boss;
  if (bb && $('bbName')) {
    $('bbName').oninput = () => { bb.name = $('bbName').value.slice(0, 18) || 'Mega Boss'; };
    opt.querySelectorAll('[data-bb]').forEach(b => b.onclick = () => { const [key, val] = b.dataset.bb.split(':'); bb[key] = val; sfx('ui'); RENDER.maker(); });
  }
  el.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { mk.tool = b.dataset.tool; sfx('ui'); RENDER.maker(); });
  el.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { m.theme = b.dataset.theme; RENDER.maker(); });
  $('mkName').oninput = () => { m.name = $('mkName').value.slice(0, 20); };
  $('mkClear').onclick = () => { const t = m.theme; mk.map = D.emptyMap(t); RENDER.maker(); };
  $('mkRandom').onclick = () => {
    const t = m.theme, w = D.THEMES[t];
    const r = D.randomMap(w, (Math.random() * 1e9) | 0, 'battle');
    r.name = m.name; r.theme = t;
    r.enemies = D.missionEnemies(0, 'battle', 0).map((e, n) => ({ i: 6 + n * 6, j: 3, type: e.chassis === 'sprocket' ? 'Light' : 'Medium' }));
    mk.map = r; RENDER.maker();
  };
  el.querySelectorAll('[data-save]').forEach(b => b.onclick = () => { save.maps[+b.dataset.save] = JSON.parse(JSON.stringify(m)); persist(); toast(`Saved to slot ${+b.dataset.save + 1}.`); RENDER.maker(); });
  el.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { const s = save.maps[+b.dataset.load]; if (s) { mk.map = JSON.parse(JSON.stringify(s)); RENDER.maker(); } });
  $('mkPlay').onclick = () => {
    if (!m.enemies.length) { toast('Add at least one enemy first.'); return; }
    launch(makeCustomMission(m), 'maker');
  };
  setupMakerCanvas();
};

function setupMakerCanvas() {
  const cv = $('makerCanvas');
  const box = cv.parentElement.getBoundingClientRect();
  const size = Math.max(200, Math.floor(Math.min(box.width || 400, box.height || 400)));
  mk.cell = Math.max(4, Math.floor(size / D.GRID));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = mk.cell * D.GRID * dpr; cv.height = mk.cell * D.GRID * dpr;
  cv.style.width = cv.style.height = mk.cell * D.GRID + 'px';
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * D.GRID), Math.floor((e.clientY - r.top) / r.height * D.GRID)]; };
  cv.onpointerdown = (e) => { mk.down = true; cv.setPointerCapture?.(e.pointerId); paintCell(...at(e), true); };
  cv.onpointermove = (e) => { if (mk.down) paintCell(...at(e), false); };
  cv.onpointerup = cv.onpointercancel = () => { mk.down = false; };
  drawMaker();
}

function paintCell(i, j, first) {
  const m = mk.map;
  if (i < 0 || j < 0 || i >= D.GRID || j >= D.GRID) return;
  const k = j * D.GRID + i;
  const t = mk.tool;
  if (t === 'build') { if (!(m.start.i === i && m.start.j === j)) { m.h[k] = first && m.h[k] === mk.h ? Math.min(D.MAX_H, m.h[k] + 1) : mk.h; m.g[k] = 0; } }
  else if (t === 'lava') { m.g[k] = 1; m.h[k] = 0; }
  else if (t === 'ice') { m.g[k] = 2; m.h[k] = 0; }
  else if (t === 'acid') { m.g[k] = 3; m.h[k] = 0; }
  else if (t === 'mud') { m.g[k] = 4; m.h[k] = 0; }
  else if (t === 'erase') { m.g[k] = 0; m.h[k] = 0; m.enemies = m.enemies.filter(e => e.i !== i || e.j !== j); }
  else if (t === 'enemy' && first) {
    const at = m.enemies.findIndex(e => e.i === i && e.j === j);
    if (at >= 0) m.enemies.splice(at, 1);
    else if (m.enemies.length >= 20) toast('That is the most enemies a map can have.');
    else {
      if (mk.enemy === 'Boss') m.enemies = m.enemies.filter(e => e.type !== 'Boss');
      m.enemies.push({ i, j, type: mk.enemy }); m.h[k] = 0;
    }
  } else if (t === 'start' && first) { m.start = { i, j }; m.h[k] = 0; }
  drawMaker();
}

function drawMaker() {
  const cv = $('makerCanvas');
  if (!cv) return;
  const g = cv.getContext && cv.getContext('2d');
  if (!g) return;
  const m = mk.map, th = D.THEMES[m.theme];
  const s = cv.width / D.GRID;
  g.fillStyle = '#' + th.ground.toString(16).padStart(6, '0'); g.fillRect(0, 0, cv.width, cv.height);
  for (let j = 0; j < D.GRID; j++) for (let i = 0; i < D.GRID; i++) {
    const k = j * D.GRID + i;
    if (m.g[k] === 1) { g.fillStyle = '#ff5a10'; g.fillRect(i * s, j * s, s, s); }
    if (m.g[k] === 2) { g.fillStyle = '#bfe8ff'; g.fillRect(i * s, j * s, s, s); }
    if (m.g[k] === 3) { g.fillStyle = '#7cff4a'; g.fillRect(i * s, j * s, s, s); }
    if (m.g[k] === 4) { g.fillStyle = '#9a7a4a'; g.fillRect(i * s, j * s, s, s); }
    if (m.h[k] > 0) {
      const l = 30 + m.h[k] * 7;
      g.fillStyle = `hsl(220 12% ${l}%)`; g.fillRect(i * s + 0.5, j * s + 0.5, s - 1, s - 1);
      if (s >= 12) { g.fillStyle = '#0b1020'; g.font = `bold ${Math.floor(s * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.h[k], i * s + s / 2, j * s + s / 2 + 1); }
    }
  }
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1;
  for (let n = 0; n <= D.GRID; n++) { g.beginPath(); g.moveTo(n * s, 0); g.lineTo(n * s, cv.height); g.moveTo(0, n * s); g.lineTo(cv.width, n * s); g.stroke(); }
  for (const e of m.enemies) {
    g.fillStyle = e.type === 'Boss' ? '#ff3bd4' : '#ff3b30';
    g.beginPath(); g.arc(e.i * s + s / 2, e.j * s + s / 2, s * (e.type === 'Titan' || e.type === 'Boss' ? 0.9 : 0.45), 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = `bold ${Math.floor(s * 0.55)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.type[0], e.i * s + s / 2, e.j * s + s / 2 + 1);
  }
  g.fillStyle = '#5fe08a'; g.fillRect(m.start.i * s - s * 0.2, m.start.j * s - s * 0.2, s * 1.4, s * 1.4);
  g.fillStyle = '#06202a'; g.font = `bold ${Math.floor(s * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('You', m.start.i * s + s / 2, m.start.j * s + s / 2 + 1);
}

function makeCustomMission(m) {
  const map = JSON.parse(JSON.stringify(m));
  const world = D.THEMES[map.theme] || D.THEMES.moon;
  const lvl = Math.min(4, Math.floor(save.level / 3));
  const weapons = ['blaster', 'rocket', 'frost', 'flamer', 'shock', 'mortar'];
  const bd = map.boss;
  const enemies = map.enemies.map((e, n) => ({ i: e.i, j: e.j, chassis: e.type === 'Boss' && bd?.size === 'giant' ? 'dawnhammer' : ENEMY_TYPES[e.type] || 'bulwark',
    weapon: e.type === 'Boss' && bd ? (D.WEAPONS[bd.weapon] ? bd.weapon : 'rocket') : weapons[n % weapons.length], lvl, boss: e.type === 'Boss' }));
  const hasBoss = enemies.some(e => e.boss);
  const boss = !hasBoss ? null : bd
    ? { name: bd.name || 'Mega Boss', hp: (BB.armour[bd.armour] || BB.armour.tough)[1], color: parseInt((bd.color || '#ff3bd4').slice(1), 16), scale: (BB.size[bd.size] || BB.size.huge)[1], move: bd.move || 'stomp', built: true }
    : { name: (world.boss && world.boss.name) || 'Mega Boss', hp: 2800, color: world.boss ? world.boss.color : 0xff3bd4 };
  return { kind: 'custom', world, worldIndex: 0, map, enemies, enemyDmg: 0.55, boss, title: map.name || 'My map' };
}

// ---------------- Battles ----------------
function launch(mission, from) {
  if (!save.squad.length) { toast('Add a mech to your squad first.'); show('hangar'); return; }
  ensureAudio();
  closeDialog();
  battleFrom = from;
  if (battle) battle.dispose();
  battle = new Battle(mission, save, { sfx, toast, radio });
  battle.assistAngle = input.touch ? 0.2 : 0.12;
  releaseControls();
  speed.t = speed.n = speed.sum = 0;
  paused = false; resultShown = false;
  for (const s of SCREENS) $(s).classList.remove('on');
  $('hud').classList.add('on');
  $('keys').style.display = input.touch ? 'none' : '';
  $('skillName').textContent = D.CLANS[save.clan || 'thornroot'].skill;
  const ally = save.allyClan && D.CLANS[save.allyClan];
  $('skill2Btn').style.display = ally ? '' : 'none';
  $('skill2Name').textContent = ally ? ally.skill : '';
  startMusic(mission.world?.sector || 0);
  buildSquadBar();
  toast(mission.title);
  resize();
}

function buildSquadBar() {
  const bar = $('squadBar');
  const allies = battle.allies();
  bar.innerHTML = allies.map((m, i) => `<button data-sw="${i}">${esc(m.name)}<i></i></button>`).join('');
  bar.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => battle?.swap(+b.dataset.sw));
}

function pauseMenu() {
  if (!battle || battle.state !== 'play') return;
  paused = true;
  releaseControls();
  stopMusic();
  dialog(`<h2>Paused</h2><p>${esc(battle.mission.title)}</p><div class="btns"><button class="go" id="pRes">Keep fighting</button><button id="pQuit">Leave the battle</button></div>
    <p class="note">If you leave, you keep the cash and salvage your drone already collected.</p>`, () => {
    $('pRes').onclick = () => { releaseControls(); paused = false; closeDialog(); startMusic(battle?.mission.world?.sector || 0); };
    $('pQuit').onclick = () => { battle.finish(false); battle.endTimer = 99; paused = false; closeDialog(); };
  });
}

function applyResult(b) {
  const won = b.state === 'won';
  const mi = b.mission, t = b.tally;
  const wi = mi.worldIndex || 0;
  const before = { level: save.level, rank: D.rankFor(save.level).name, tier: save.league.tier, sector: D.sectorReached(save) };
  let allyMsg = '';
  let bonus = 0;
  if (mi.kind === 'battle') { const done = save.progress[mi.world.id].battle; bonus = won ? (done ? 150 + 100 * wi : 300 + 150 * wi) : 0; }
  else if (mi.kind === 'boss') { const done = save.progress[mi.world.id].boss; bonus = won ? (done ? 400 + 150 * wi : 800 + 300 * wi) : 0; }
  else if (mi.kind === 'league') bonus = won ? 300 + 150 * save.league.tier : 60;
  else if (mi.kind === 'rush') bonus = won ? 700 + 220 * wi : 80;
  else if (MISSION_KINDS[mi.kind]) bonus = won ? 280 + 130 * wi : 50;
  else bonus = won ? 150 : 0;
  bonus = Math.round(bonus * D.PAY_MULT);
  const xp = (won ? 80 : 30) + t.kills * 12 + (t.bossDown ? 150 : 0) + Math.floor(t.blocks / 10);
  save.credits += t.credits + bonus;
  save.salvage += t.salvage;
  save.xp += xp;
  const s = save.stats;
  s.battles++; s.blocks += t.blocks; s.salvage += t.salvage; s.strikes += t.strikes;
  if (won) s.wins++;
  if (mi.kind === 'custom') s.customPlays++;
  if (won && t.lost === 0) award('flawless');
  if (won && mi.kind === 'custom' && mi.boss?.built && t.bossDown) award('bossmaker');
  if (won && MISSION_KINDS[mi.kind]) award({ defend: 'guardian', escort: 'convoy', beacons: 'signal', rush: 'rushmaster' }[mi.kind]);
  if (mi.kind === 'battle' || mi.kind === 'boss') {
    const pr = save.progress[mi.world.id];
    if (won) {
      pr.replays = (pr.replays || 0) + 1;
      if (mi.kind === 'battle') pr.battle = true;
      else {
        if (!pr.boss) {
          s.bosses++;
          const c = D.CLANS[mi.world.clan];
          if (c && mi.world.clan !== save.clan) {
            allyMsg = `The ${c.name} clan respects your win and joins you! You can use ${c.skill} as a second skill.`;
            if (!save.allyClan) save.allyClan = mi.world.clan;
          }
        }
        pr.boss = true;
      }
    }
  }
  // Level ups.
  const levelMsgs = [];
  if (allyMsg) levelMsgs.push(allyMsg + ' Pick your ally in the Hangar.');
  const sectorNow = D.sectorReached(save);
  if (sectorNow > before.sector) {
    const sc = D.SECTORS[sectorNow];
    levelMsgs.push(`New sector unlocked: ${sc.name}! New worlds, clans, weapons and Mothership specials are waiting.`);
    galaxyFocus = D.WORLDS.findIndex(w => w.sector === sectorNow);
  }
  while (save.xp >= D.xpForLevel(save.level)) {
    save.xp -= D.xpForLevel(save.level);
    save.level++;
    const prize = 100 + 50 * save.level;
    save.credits += prize; save.salvage += 1;
    levelMsgs.push(`Level ${save.level}! Bonus ${fmt(prize)} cash and 1 salvage.`);
  }
  const rankNow = D.rankFor(save.level).name;
  if (rankNow !== before.rank) levelMsgs.push(`Promoted to ${rankNow}!`);
  // League.
  let leagueMsg = '';
  if (mi.kind === 'league') {
    const lg = save.league;
    const place = D.playLeagueRound(lg, won, won && t.lost === 0);
    leagueMsg = `You are ${ordinal(place)} in the ${D.LEAGUES[lg.tier].name} League.`;
    if (lg.done) {
      const L = D.LEAGUES[lg.tier];
      const prize = Math.round(L.prize * [1, 0.7, 0.5, 0.4, 0.3, 0.3, 0.3, 0.3][place - 1]);
      save.credits += prize;
      let next = lg.tier;
      if (place <= 2 && lg.tier < D.LEAGUES.length - 1) { next = lg.tier + 1; award('promoted'); if (next === D.LEAGUES.length - 1) award('comet'); }
      leagueMsg = `Season over! You finished ${ordinal(place)} and won ${fmt(prize)} cash. ` +
        (next > lg.tier ? `You move up to the ${D.LEAGUES[next].name} League!` : place === 1 ? 'Champion of the Comet League!' : `Next season you play in the ${D.LEAGUES[next].name} League again. Finish in the top 2 to move up.`);
      save.league = D.newLeague(next, lg.season + 1);
    }
  }
  const medals = checkMedals();
  persist();
  return { won, bonus, xp, levelMsgs, leagueMsg, medals };
}
function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }

function showResults() {
  resultShown = true;
  stopMusic();
  releaseControls();
  const b = battle;
  const r = applyResult(b);
  const t = b.tally;
  dialog(`<h2 style="color:${r.won ? 'var(--good)' : 'var(--bad)'}">${r.won ? 'Victory!' : 'Your squad pulled back'}</h2>
    <p>${r.won ? (t.bossDown ? 'You beat the Boss Titan!' : 'Every enemy mech is down.') : 'The tow crew brought your mechs home. Upgrade in the Workshop and try again.'}</p>
    <div class="reward">
      <div><b>${fmt(t.credits + r.bonus)}</b>cash</div><div><b>${t.salvage}</b>salvage</div><div><b>${r.xp}</b>XP</div>
      <div><b>${t.kills}</b>enemies beaten</div><div><b>${fmt(t.blocks)}</b>blocks knocked down</div>
    </div>
    ${r.levelMsgs.map(m => `<p><b>${esc(m)}</b></p>`).join('')}
    ${r.leagueMsg ? `<p><b>${esc(r.leagueMsg)}</b></p>` : ''}
    ${r.medals.length ? `<p>New medals: ${r.medals.map(id => esc(D.MEDALS.find(m => m.id === id)?.name)).join(', ')}</p>` : ''}
    <div class="btns"><button class="go" id="rOk">Continue</button><button class="ghost" id="rWork">Mech Workshop</button></div>`, () => {
    const leave = (to) => { closeDialog(); $('hud').classList.remove('on'); battle.dispose(); battle = null; show(to); };
    $('rOk').onclick = () => leave(battleFrom);
    $('rWork').onclick = () => leave('workshop');
  });
}

// ---------------- Controls ----------------
let releaseControls = () => {};
function setupControls() {
  const layer = $('touch');
  const stick = $('stick'), knob = stick.firstElementChild;
  const ptrs = new Map();
  layer.addEventListener('pointerdown', (e) => {
    ensureAudio();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (!input.touch) { input.touch = true; input.autoFire = true; if (battle) battle.assistAngle = 0.2; $('keys').style.display = 'none'; }
      if (e.clientX < window.innerWidth * 0.42 && ![...ptrs.values()].some(p => p.kind === 'stick')) {
        ptrs.set(e.pointerId, { kind: 'stick', ox: e.clientX, oy: e.clientY });
        stick.style.display = 'block'; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px';
        knob.style.transform = '';
      } else ptrs.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
    } else {
      ptrs.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY, mouse: true });
      if (e.button === 0) input.fire = true;
      try { if (!document.pointerLockElement) layer.requestPointerLock?.()?.catch?.(() => {}); } catch (err) { /* not allowed here */ }
    }
    layer.setPointerCapture?.(e.pointerId);
  });
  layer.addEventListener('pointermove', (e) => {
    if (document.pointerLockElement === layer && e.pointerType === 'mouse') {
      // Some browsers send a huge jump when the mouse is first locked; ignore those.
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      input.lookDX += e.movementX; input.lookDY += e.movementY; return;
    }
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    if (p.kind === 'stick') {
      let dx = e.clientX - p.ox, dy = e.clientY - p.oy;
      const len = Math.hypot(dx, dy), max = 50;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      input.moveX = dx / max; input.moveY = -dy / max;
    } else {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.abs(dx) < 250 && Math.abs(dy) < 250) { input.lookDX += dx; input.lookDY += dy; }
      p.x = e.clientX; p.y = e.clientY;
    }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    if (p?.kind === 'stick') { input.moveX = input.moveY = 0; stick.style.display = 'none'; knob.style.transform = ''; }
    if (p?.mouse || e.pointerType === 'mouse') input.fire = false;
    ptrs.delete(e.pointerId);
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);
  // If the screen changes under a finger (pause, results, swapping mechs),
  // the finger's lift can go missing, which used to leave the mech walking.
  layer.addEventListener('lostpointercapture', up);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('touchend', (e) => { if (!e.touches || e.touches.length === 0) releaseControls(); });
  window.addEventListener('touchcancel', () => releaseControls());
  releaseControls = () => {
    ptrs.clear(); keys.clear();
    input.moveX = input.moveY = input.turn = 0; input.fire = false; input.lookDX = input.lookDY = 0;
    stick.style.display = 'none'; knob.style.transform = '';
  };
  const hold = (id, on, off) => {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); ensureAudio(); on(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => off?.());
  };
  hold('fireBtn', () => { input.fire = true; }, () => { input.fire = false; });
  hold('skillBtn', () => { input.skill = true; });
  hold('strikeBtn', () => { input.strike = true; });
  hold('skill2Btn', () => { input.skill2 = true; });
  hold('dashBtn', () => { input.dash = true; });
  hold('bubbleBtn', () => { input.bubble = true; });
  $('pauseBtn').onclick = pauseMenu;
  window.addEventListener('keydown', (e) => {
    if (!battle || !$('hud').classList.contains('on')) return;
    if (e.metaKey || e.ctrlKey || e.target?.closest?.('input,textarea,select')) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === ' ') { input.fire = true; e.preventDefault(); }
    if (k === 'e') input.skill = true;
    if (k === 'f') input.strike = true;
    if (k === 'q') input.skill2 = true;
    if (k === 'shift') input.dash = true;
    if (k === 'c') input.bubble = true;
    if (k === 'r' || k === 'tab') { input.swap = true; e.preventDefault(); }
    if (k === 'escape' || k === 'p') { if (paused) { paused = false; closeDialog(); startMusic(battle?.mission.world?.sector || 0); } else pauseMenu(); }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === ' ') input.fire = false;
    // On a Mac, keys let go while Cmd is down never report it, so start fresh.
    if (k === 'meta' || k === 'control' || k === 'alt') keys.clear();
  });
  window.addEventListener('blur', () => releaseControls());
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });
  document.addEventListener('pointerlockchange', () => { keys.clear(); });
}

function keyboardMove() {
  if (input.touch && !keys.size) return;
  const has = k => keys.has(k);
  const x = (has('d') ? 1 : 0) - (has('a') ? 1 : 0);
  const y = (has('w') || has('arrowup') ? 1 : 0) - (has('s') || has('arrowdown') ? 1 : 0);
  if (keys.size || !input.touch) { input.moveX = x; input.moveY = y; }
  input.turn = (has('arrowright') ? 1 : 0) - (has('arrowleft') ? 1 : 0);
}

// ---------------- HUD ----------------
let hudTick = 0;
function updateHud(dt) {
  const h = battle.hud();
  $('hpFill').style.width = Math.max(0, h.hp / h.maxHp * 100) + '%';
  $('shFill').style.width = (h.maxShield ? h.shield / h.maxShield * 100 : 0) + '%';
  $('cross').classList.toggle('lock', h.lock);
  $('hurt').style.opacity = Math.min(1, h.hurt * 2.5);
  const sb = $('strikeBtn'), kb = $('skillBtn');
  sb.classList.toggle('ready', h.strike >= 100);
  kb.classList.toggle('ready', h.skillCd <= 0);
  $('dashBtn').classList.toggle('cool', h.dashCd > 0);
  $('bubbleBtn').classList.toggle('cool', h.bubbleCd > 0);
  $('skill2Btn').classList.toggle('ready', h.skill2Cd <= 0);
  $('skill2Btn').classList.toggle('cool', h.skill2Cd > 0);
  sb.style.background = h.strike >= 100 ? '' : `conic-gradient(rgba(255,59,48,.75) ${h.strike * 3.6}deg, rgba(12,18,36,.9) 0)`;
  kb.style.background = h.skillCd <= 0 ? 'rgba(63,174,90,.8)' : `conic-gradient(rgba(63,174,90,.6) ${(1 - h.skillCd / h.skillMax) * 360}deg, rgba(12,18,36,.9) 0)`;
  hudTick -= dt;
  if (hudTick <= 0) {
    hudTick = 0.12;
    $('meName').textContent = h.name + (h.frozen ? ' (frozen!)' : '');
    $('enemyCount').textContent = h.obj || (h.enemies ? `Enemies left: ${h.enemies}` : 'All enemies down!');
    $('strikePct').textContent = h.strike >= 100 ? 'Ready!' : Math.floor(h.strike) + '%';
    $('hudCash').textContent = fmt(h.credits);
    $('hudSalv').textContent = h.salvage;
    const bb = $('bossBar');
    if (h.boss) { bb.style.display = 'block'; $('bossName').textContent = h.boss.name; $('bossFill').style.width = Math.max(0, h.boss.hp / h.boss.max * 100) + '%'; }
    else bb.style.display = 'none';
    const btns = $('squadBar').children;
    h.squad.forEach((m, i) => { const b = btns[i]; if (!b) return; b.classList.toggle('on', m.active); b.classList.toggle('dead', !m.alive); b.lastElementChild.style.width = Math.max(0, m.frac * 100) + '%'; });
    drawRadar();
  }
}

function drawRadar() {
  const cv = $('radar');
  const g = cv.getContext && cv.getContext('2d');
  if (!g) return;
  const r = battle.radar();
  const W = cv.width, c = W / 2, scale = c / 90;
  g.clearRect(0, 0, W, W);
  g.strokeStyle = 'rgba(95,225,255,.25)'; g.lineWidth = 2;
  g.beginPath(); g.arc(c, c, c * 0.5, 0, Math.PI * 2); g.stroke();
  const cos = Math.cos(r.yaw), sin = Math.sin(r.yaw);
  const pt = (x, z) => { const rx = x * cos - z * sin, rz = x * sin + z * cos; return [c + rx * scale, c + rz * scale]; };
  for (const l of r.loot) { const [x, y] = pt(l.x, l.z); if (Math.hypot(x - c, y - c) > c - 4) continue; g.fillStyle = l.type === 'cash' ? '#ffd23f' : '#3fe0c0'; g.fillRect(x - 2, y - 2, 4, 4); }
  for (const b of r.blips) {
    if (b.cloak && b.team === 1) continue;
    let [x, y] = pt(b.x, b.z);
    const d = Math.hypot(x - c, y - c);
    if (d > c - 6) { x = c + (x - c) / d * (c - 6); y = c + (y - c) / d * (c - 6); }
    g.fillStyle = b.me ? '#ffffff' : b.obj ? '#5fe1ff' : b.team ? (b.boss ? '#ff3bd4' : '#ff4a3a') : '#5fe08a';
    if (b.obj) { g.fillRect(x - 6, y - 6, 12, 12); continue; }
    g.beginPath(); g.arc(x, y, b.me ? 6 : b.boss ? 9 : 5, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(c, c - 14); g.lineTo(c - 6, c - 4); g.lineTo(c + 6, c - 4); g.fill();
}

// ---------------- Main loop ----------------
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  step(dt);
  requestAnimationFrame(frame);
}
function step(dt) {
  if (battle) {
    keyboardMove();
    if (!paused) battle.update(dt, input);
    updateHud(dt);
    draw(battle.scene, battle.camera);
    watchSpeed(dt);
    if (battle.state !== 'play' && battle.endTimer > 2.2 && !resultShown) showResults();
  } else if (preview.mode && preview.scene) {
    if (preview.mech) preview.mech.root.rotation.y += dt * 0.5;
    preview.set?.update?.(dt);
    framePreview(dt);
    if (picsPending()) fillPics();
    draw(preview.scene, preview.camera);
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  if (battle) { battle.camera.aspect = w / h; battle.camera.updateProjectionMatrix(); }
  if (screen === 'maker' && $('maker').classList.contains('on')) setupMakerCanvas();
}

// ---------------- Start ----------------
function makeRenderer() {
  const canvas = $('view');
  if (window.__CF_TEST_RENDERER) return window.__CF_TEST_RENDERER(canvas);
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.15;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

// ----- Graphics: glow, shadows, and stepping down if the device struggles -----
let composer = null, renderPass = null, slowMode = 0;
const speed = { t: 0, n: 0, sum: 0 };
function pixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  if (!GFX.fancy || slowMode >= 2) return Math.min(dpr, 1);
  return Math.min(dpr, 1.5);
}
function makeComposer() {
  if (composer) { composer.dispose?.(); composer = null; }
  if (!GFX.bloom || !renderer.isWebGLRenderer) return;
  try {
    const w = window.innerWidth, h = window.innerHeight;
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    composer.addPass(renderPass);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.6, 0.45, 0.95));
    composer.addPass(new OutputPass());
    composer.setPixelRatio(pixelRatio());
    composer.setSize(w, h);
  } catch (e) { composer = null; GFX.bloom = false; }
}
function draw(scene, cam) {
  if (composer) {
    renderPass.scene = scene; renderPass.camera = cam;
    try { composer.render(); return; } catch (e) { composer = null; GFX.bloom = false; }
  }
  renderer.render(scene, cam);
}
function applyGfx() {
  setGfx(save.gfx !== 'fast');
  slowMode = 0;
  if (renderer.shadowMap) renderer.shadowMap.enabled = GFX.shadows;
  makeEnv(renderer);
  renderer.setPixelRatio?.(pixelRatio());
  makeComposer();
  if (preview.scene) { setupPreview(); previewMech(preview.data); }
  if (renderer.setSize) resize();
}
// If a battle keeps running slowly, turn the glow off, then lower the detail.
function watchSpeed(dt) {
  if (!GFX.fancy || slowMode >= 2 || !battle || battle.time < 3 || paused) return;
  speed.t += dt; speed.n++; speed.sum += dt;
  if (speed.t < 3) return;
  const avg = speed.sum / speed.n;
  speed.t = speed.n = speed.sum = 0;
  if (avg < 0.04) return;
  slowMode++;
  if (slowMode === 1 && composer) {
    GFX.bloom = false; composer.dispose?.(); composer = null;
  } else {
    slowMode = 2; GFX.bloom = false; composer = null;
    if (battle?.sun) { battle.sun.castShadow = false; }
    renderer.setPixelRatio?.(pixelRatio()); resize();
  }
  if (!speed.told) {
    toast('Graphics turned down a little to keep the battle smooth. You can pick Fast in Settings.');
    speed.told = true;
  }
}

function start() {
  try { renderer = makeRenderer(); }
  catch (e) { $('loadMsg').textContent = 'This device could not start 3D graphics, so Cyberforge cannot run here.'; return; }
  save = D.loadSave();
  const first = !save;
  if (first) { save = D.newSave(); persist(); }
  setGfx(save.gfx !== 'fast');
  if (renderer.shadowMap) renderer.shadowMap.enabled = GFX.shadows;
  makeEnv(renderer);
  renderer.setPixelRatio?.(pixelRatio());
  makeComposer();
  setupPreview();
  setupControls();
  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', ensureAudio, { once: true });
  resize();
  show('home');
  if (!save.clan) clanPicker(true);
  $('loading').style.display = 'none';
  if (!window.__CF_NO_LOOP) requestAnimationFrame(frame);
}

// Hooks for automated tests.
window.__cf = {
  get save() { return save; }, set save(s) { save = s; }, get battle() { return battle; }, input, show, launch, makeMission, makeLeagueMission,
  makeCustomMission, applyResult, step, mk, RENDER, closeDialog, preview, get paused() { return paused; },
};

start();
