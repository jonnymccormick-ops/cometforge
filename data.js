// Cyberforge: game data, rules and save file.
// Everything here is plain data and small helper functions, so the
// battle code and the menus can share it.

export const VERSION = 1;

// ---------- Clans ----------
export const CLANS = {
  thornroot: { name: 'Thornroot', color: 0x3fae5a, css: '#3fae5a', skill: 'Vine Repair', cooldown: 20,
    desc: 'Vines patch up your whole squad and refill their shields.' },
  frostwake: { name: 'Frostwake', color: 0x6fd3ff, css: '#6fd3ff', skill: 'Deep Freeze', cooldown: 18,
    desc: 'Freezes every enemy close to you for a few seconds.' },
  voltkin: { name: 'Voltkin', color: 0xffd23f, css: '#ffd23f', skill: 'Chain Lightning', cooldown: 14,
    desc: 'Lightning jumps from enemy to enemy, up to five of them.' },
  emberfang: { name: 'Emberfang', color: 0xff6a2b, css: '#ff6a2b', skill: 'Fire Trail', cooldown: 16,
    desc: 'Run faster and leave burning ground behind you.' },
  shadevale: { name: 'Shadevale', color: 0xb48cff, css: '#b48cff', skill: 'Cloak', cooldown: 18,
    desc: 'Turn almost invisible so enemies lose track of you.' },
  // Clans from the far sectors. They fight you; you can't join them.
  bramblekin: { name: 'Bramblekin', color: 0x9be34a, css: '#9be34a', skill: 'Thorn Wall', kind: 'guard', enemy: true,
    desc: 'Grows thorny armour on their whole squad, so hits do less.' },
  rustmaw: { name: 'Rustmaw', color: 0xc8823a, css: '#c8823a', skill: 'Scrap Missiles', kind: 'missiles', enemy: true,
    desc: 'Scrapyard pirates who fire swarms of homing missiles.' },
  tidecaller: { name: 'Tidecaller', color: 0x2fb7c8, css: '#2fb7c8', skill: 'Tidal Slam', kind: 'quake', enemy: true,
    desc: 'Slam the ground and send out a crushing wave.' },
  prismara: { name: 'Prismara', color: 0xff7ae0, css: '#ff7ae0', skill: 'Prism Warp', kind: 'warp', enemy: true,
    desc: 'Crystal pilots who teleport right next to you.' },
  gravlock: { name: 'Gravlock', color: 0x8a7dff, css: '#8a7dff', skill: 'Gravity Well', kind: 'gravity', enemy: true,
    desc: 'Pull enemies in close and pin them down.' },
  scorchwing: { name: 'Scorchwing', color: 0xff4422, css: '#ff4422', skill: 'Firestorm', kind: 'firestorm', enemy: true,
    desc: 'Rain fire on the ground around their target.' },
  nullwarden: { name: 'Nullwarden', color: 0xbfeaff, css: '#bfeaff', skill: 'Null Shield', kind: 'guard', enemy: true,
    desc: 'Ghostly guardians whose shields soak up most of the damage.' },
  solaris: { name: 'Solaris', color: 0xffb020, css: '#ffb020', skill: 'Solar Flare', kind: 'flare', enemy: true,
    desc: 'Sun worshippers who burst with burning light.' },
  voidborn: { name: 'Voidborn', color: 0x7b5dff, css: '#7b5dff', skill: 'Void Rift', kind: 'warp', enemy: true,
    desc: 'Step through rifts in space to strike from anywhere.' },
  glacierborn: { name: 'Glacierborn', color: 0x9af0ff, css: '#9af0ff', skill: 'Avalanche', kind: 'quake', enemy: true,
    desc: 'Bring down an avalanche that crushes everything nearby.' },
  wreckers: { name: 'Wreckers', color: 0xa8b0c0, css: '#a8b0c0', skill: 'Junk Barrage', kind: 'missiles', enemy: true,
    desc: 'Junkyard raiders who throw swarms of scrap rockets.' },
  bloomkin: { name: 'Bloomkin', color: 0xff8ad8, css: '#ff8ad8', skill: 'Root Snare', kind: 'gravity', enemy: true,
    desc: 'Roots drag enemies in close and slow them down.' },
  omegaguard: { name: 'Omega Guard', color: 0xfff0a0, css: '#fff0a0', skill: 'Omega Pulse', kind: 'flare', enemy: true,
    desc: 'Guardians of the galaxy core who burst with blinding light.' },
};

// ---------- Sectors of space ----------
// Each sector is a group of worlds on the galaxy map. x and y place the
// sector's centre on the map (0 to 100 across, 0 to 100 down).
export const SECTORS = [
  { id: 'home', name: 'Cinder Reach', color: '#ff7a3a', x: 20, y: 72,
    blurb: 'Where every pilot starts. Three rival clans, three wild worlds.' },
  { id: 'verdant', name: 'Verdant Rift', color: '#5ee08a', x: 48, y: 30,
    blurb: 'Jungles, deserts and deep oceans. New weapons wait here.' },
  { id: 'crimson', name: 'Crimson Expanse', color: '#ff4d6d', x: 78, y: 70,
    blurb: 'Crystal worlds, meteor storms and fire. Bring your best mechs.' },
  { id: 'void', name: 'The Void Frontier', color: '#a78bfa', x: 86, y: 18,
    blurb: 'Endless night, burning suns and a tear in space.' },
  { id: 'frostfire', name: 'Frostfire Nebula', color: '#7ff0ff', blurb: 'Ice and fire side by side. Comets and boiling geysers.' },
  { id: 'iron', name: 'Iron Graveyard', color: '#c0c8d8', blurb: 'Wrecked battle fleets and junkyard pirates.' },
  { id: 'bloom', name: 'Starbloom Gardens', color: '#ff8ad8', blurb: 'Giant flowers, coral reefs and rainbow crystals.' },
  { id: 'omega', name: 'The Omega Core', color: '#ffd040', blurb: 'The centre of the galaxy. The greatest pilots end here.' },
];
// The galaxy map is MAP_X units wide and 100 units tall.
export const MAP_X = 200;

// ---------- Worlds on the galaxy map ----------
export const WORLDS = [
  // ----- Cinder Reach -----
  { id: 'ember', name: 'Ember Reach', clan: 'emberfang', hazard: 'lava', pools: 'lava', sector: 0, x: 10, y: 80,
    blurb: 'A volcano world. Rivers of lava burn anything that walks in them.',
    sky: 0x3a1a14, fog: 0x5a2a1c, ground: 0x4a3a33, block: [0x6b5a52, 0x7d6a5e, 0x5c4b45], planet: '#ff7a3a', atmo: 'ash',
    boss: { name: 'Magmaw', hp: 2600, color: 0xff5a1f, weapon: 'rocket' } },
  { id: 'frost', name: 'Frostwake Hollow', clan: 'frostwake', hazard: 'ice', pools: 'ice', sector: 0, x: 22, y: 64,
    blurb: 'A frozen moon. Ice is slippery, and snowstorms make it hard to see.',
    sky: 0x9fc4dc, fog: 0xcfe4f2, ground: 0xdfe9f0, block: [0x8aa2b4, 0x9db3c4, 0x7890a3], planet: '#9fdcff', atmo: 'snow', fogNear: 50, fogFar: 210, tall: 4,
    boss: { name: 'Rimeclaw', hp: 3400, color: 0x7fe0ff, weapon: 'frost' } },
  { id: 'volt', name: 'Voltspire', clan: 'voltkin', hazard: 'storm', strikes: 'bolt', sector: 0, x: 30, y: 82,
    blurb: 'A storm planet. Lightning strikes the ground, so watch for the warning rings.',
    sky: 0x1c2233, fog: 0x2b3350, ground: 0x3d4256, block: [0x5a6078, 0x6a7090, 0x4e5468], planet: '#ffe066', win: '#fff27a',
    boss: { name: 'Thunderjaw', hp: 4300, color: 0xffd23f, weapon: 'shock' } },
  // ----- Verdant Rift -----
  { id: 'moss', name: 'Mossgarde', clan: 'bramblekin', pools: 'acid', atmo: 'spores', sector: 1, x: 38, y: 40,
    blurb: 'A jungle world. Glowing toxic swamps sting anything that wades in.',
    sky: 0x1c3426, fog: 0x2c5236, ground: 0x34502e, block: [0x5d7a46, 0x6f8f50, 0x4a6438], planet: '#6ee36e', win: '#c8ff8a', poolColor: 0x7cff4a, fogFar: 240,
    boss: { name: 'Vinemaw', hp: 4800, color: 0x9be34a, weapon: 'needler' } },
  { id: 'dune', name: 'Dunescar', clan: 'rustmaw', pools: 'mud', atmo: 'sand', sector: 1, x: 52, y: 22,
    blurb: 'A desert of scrap. Sinking sand slows you down, and sandstorms hide the enemy.',
    sky: 0xc89a5a, fog: 0xd8b07a, ground: 0xc9a46a, block: [0x9a7a54, 0xa88a60, 0x87694a], planet: '#e8b060', win: '#ffb04a', poolColor: 0x8a6a40, fogNear: 40, fogFar: 190, tall: 3,
    boss: { name: 'Scrapjaw', hp: 5400, color: 0xc8823a, weapon: 'swarm' } },
  { id: 'abyss', name: 'Abyssia', clan: 'tidecaller', strikes: 'geyser', atmo: 'bubbles', sector: 1, x: 60, y: 40,
    blurb: 'An ocean world on the sea floor. Boiling geysers burst out of the ground.',
    sky: 0x0d3048, fog: 0x15506e, ground: 0x2a4a5a, block: [0x3a6a80, 0x4a7a90, 0x2f5a6e], planet: '#3fd0e0', win: '#7ff0ff', fogFar: 230,
    boss: { name: 'Leviathrax', hp: 6000, color: 0x2fb7c8, weapon: 'harpoon' } },
  // ----- Crimson Expanse -----
  { id: 'crystal', name: 'Crystallis', clan: 'prismara', strikes: 'shard', atmo: 'motes', sector: 2, x: 68, y: 60,
    blurb: 'A world of giant crystals. Sharp spikes burst up through the ground.',
    sky: 0x2a1838, fog: 0x4a2a5a, ground: 0x5a4a6a, block: [0xb08ad0, 0xc8a0e8, 0x9a78b8], planet: '#ff8ae0', win: '#ff9af0', mote: 0xff9af0, tall: 6,
    boss: { name: 'Prismatrix', hp: 6800, color: 0xff7ae0, weapon: 'scatter' } },
  { id: 'grav', name: 'Gravara', clan: 'gravlock', pools: 'mud', strikes: 'meteor', sector: 2, x: 82, y: 56,
    blurb: 'A heavy world in a meteor belt. Rocks fall from the sky and the ground drags at your feet.',
    sky: 0x241c30, fog: 0x3a2e4a, ground: 0x4a4250, block: [0x6a6080, 0x7a7090, 0x5a5070], planet: '#8a7dff', win: '#b0a8ff', poolColor: 0x2a2236,
    boss: { name: 'Singularis', hp: 7400, color: 0x8a7dff, weapon: 'gravbomb' } },
  { id: 'scorch', name: 'Scorchfall', clan: 'scorchwing', pools: 'lava', strikes: 'meteor', atmo: 'ash', sector: 2, x: 88, y: 78,
    blurb: 'A burning world. Lava everywhere and flaming meteors from above.',
    sky: 0x3a0f14, fog: 0x5a1a1c, ground: 0x3a2a2a, block: [0x5a3a3a, 0x6a4444, 0x4a3030], planet: '#ff4d4d', win: '#ff6a4a',
    boss: { name: 'Infernox', hp: 8000, color: 0xff4422, weapon: 'meteor' } },
  // ----- The Void Frontier -----
  { id: 'null', name: 'Nullhaven', clan: 'nullwarden', pools: 'ice', atmo: 'dark', sector: 3, x: 76, y: 26,
    blurb: 'A frozen world in endless night. Stay close to your squad in the dark.',
    sky: 0x070a14, fog: 0x0c1424, ground: 0x2a3040, block: [0x3a4458, 0x4a5468, 0x2e3648], planet: '#d0f0ff', win: '#9ae8ff', fogNear: 30, fogFar: 150,
    boss: { name: 'Hollowking', hp: 8800, color: 0xbfeaff, weapon: 'blizzard' } },
  { id: 'sol', name: 'Solara Prime', clan: 'solaris', strikes: 'flare', atmo: 'embers', sector: 3, x: 90, y: 12,
    blurb: 'A world right next to its sun. Solar flares scorch the ground.',
    sky: 0xe89a40, fog: 0xffc070, ground: 0x8a6a40, block: [0xc0a070, 0xd0b080, 0xa88a5a], planet: '#ffd040', win: '#fff0a0',
    boss: { name: 'Helion', hp: 9600, color: 0xffb020, weapon: 'nova' } },
  { id: 'rift', name: 'The Rift Core', clan: 'voidborn', pools: 'acid', strikes: 'shard', atmo: 'motes', sector: 3, x: 94, y: 34,
    blurb: 'A tear in space at the edge of the Void Frontier.',
    sky: 0x12062a, fog: 0x24104a, ground: 0x1e1630, block: [0x3a2a6a, 0x4a3a80, 0x2e2050], planet: '#7b5dff', win: '#c08aff', poolColor: 0x9a5dff, mote: 0xc08aff, tall: 6,
    boss: { name: 'Nyxathor', hp: 11000, color: 0x7b5dff, weapon: 'voidrocket' } },
  // ----- Frostfire Nebula -----
  { id: 'cryo', name: 'Cryovault', clan: 'glacierborn', pools: 'ice', strikes: 'meteor', atmo: 'snow', sector: 4, x: 110, y: 60,
    blurb: 'A glacier world where icy comets crash down from the sky.',
    sky: 0x8fb8d8, fog: 0xb8d8ee, ground: 0xd0e4f0, block: [0x8aa2b4, 0xa0b8cc, 0x7890a3], planet: '#bff4ff', win: '#9af0ff', fogNear: 60, fogFar: 230,
    boss: { name: 'Frostmaw', hp: 12000, color: 0x9af0ff, weapon: 'cryolance' } },
  { id: 'cinder', name: 'Cinderdeep', clan: 'emberfang', pools: 'lava', strikes: 'geyser', atmo: 'embers', sector: 4, x: 118, y: 80,
    blurb: 'Fire geysers burst out of a world of lava caves.',
    sky: 0x40160c, fog: 0x60261a, ground: 0x3a2a24, block: [0x6b4a40, 0x7d5a4e, 0x5c3b35], planet: '#ff6a2b', win: '#ff9a4a',
    boss: { name: 'Pyroclast', hp: 12800, color: 0xff6a2b, weapon: 'magmapod' } },
  { id: 'steam', name: 'Steamhollow', clan: 'frostwake', pools: 'mud', strikes: 'geyser', atmo: 'motes', sector: 4, x: 126, y: 62,
    blurb: 'Hot springs meet frozen cliffs. Thick mud and clouds of steam everywhere.',
    sky: 0x5a6a78, fog: 0x8a9aa8, ground: 0x6a6a6a, block: [0x7a8088, 0x8a9098, 0x6a7078], planet: '#d0e0ec', win: '#ffe0a0', poolColor: 0x4a5058, mote: 0xffffff,
    boss: { name: 'Boilerjaw', hp: 13500, color: 0xd0e0ec, weapon: 'steam' } },
  { id: 'aurora', name: 'Aurora Rim', clan: 'glacierborn', pools: 'ice', strikes: 'bolt', atmo: 'dark', sector: 4, x: 132, y: 84,
    blurb: 'A dark, frozen world lit by glowing skies and lightning.',
    sky: 0x0a1a2a, fog: 0x123040, ground: 0x2a3a4a, block: [0x3a5468, 0x4a6478, 0x2e4458], planet: '#7fffd0', win: '#7fffd0', fogNear: 40, fogFar: 170,
    boss: { name: 'Borealis', hp: 14200, color: 0x7fffd0, weapon: 'blizzard' } },
  // ----- Iron Graveyard -----
  { id: 'hulk', name: 'Hulkfield', clan: 'wreckers', pools: 'mud', strikes: 'meteor', atmo: 'sand', sector: 5, x: 138, y: 36,
    blurb: 'A field of crashed starships. Wreckage keeps falling from orbit.',
    sky: 0x3a3a40, fog: 0x50505a, ground: 0x4a4a50, block: [0x6a6a72, 0x7a7a84, 0x5a5a62], planet: '#a8b0c0', win: '#ffb04a', poolColor: 0x2a2a30, tall: 6,
    boss: { name: 'Ironmonger', hp: 15000, color: 0xa8b0c0, weapon: 'magrail' } },
  { id: 'forge', name: 'Forgeworld Kappa', clan: 'rustmaw', pools: 'lava', strikes: 'flare', atmo: 'ash', sector: 5, x: 146, y: 20,
    blurb: 'A giant factory planet with rivers of molten metal.',
    sky: 0x2a1a10, fog: 0x4a2a18, ground: 0x3a3028, block: [0x6a5040, 0x7a6050, 0x5a4030], planet: '#ff9040', win: '#ffc060',
    boss: { name: 'Anvilhead', hp: 15800, color: 0xff9040, weapon: 'flak' } },
  { id: 'scrapmoon', name: 'Scrapmoon', clan: 'wreckers', pools: 'acid', strikes: 'shard', atmo: 'motes', sector: 5, x: 151, y: 40,
    blurb: 'A moon made of junk. Toxic oil pools and scrap spikes everywhere.',
    sky: 0x20242a, fog: 0x30363e, ground: 0x3a3e44, block: [0x5a6068, 0x6a7078, 0x4a5058], planet: '#8a9aa8', win: '#5fe1ff', poolColor: 0x3aff9a, mote: 0xffd040,
    boss: { name: 'Junkzilla', hp: 16600, color: 0x8a9aa8, weapon: 'shotgun' } },
  { id: 'deadfleet', name: 'The Dead Fleet', clan: 'nullwarden', pools: 'ice', strikes: 'meteor', atmo: 'dark', sector: 5, x: 157, y: 18,
    blurb: 'A ghost fleet frozen in the dark. Something is still awake in there.',
    sky: 0x05070c, fog: 0x0a0e18, ground: 0x22262e, block: [0x3a4050, 0x4a5060, 0x2e3440], planet: '#c0c8d8', win: '#ff5a5a', fogNear: 30, fogFar: 140,
    boss: { name: 'Admiral Wraith', hp: 17400, color: 0xc0c8d8, weapon: 'voidrocket' } },
  // ----- Starbloom Gardens -----
  { id: 'petal', name: 'Petalspire', clan: 'bloomkin', pools: 'acid', atmo: 'spores', sector: 6, x: 162, y: 62,
    blurb: 'Flowers as big as buildings. Their sticky nectar pools sting.',
    sky: 0x3a1838, fog: 0x5a2a58, ground: 0x4a3a4a, block: [0xc08ad0, 0xd0a0e0, 0xa078b8], planet: '#ff8ad8', win: '#ffb0f0', poolColor: 0xff6ad8,
    boss: { name: 'Thornqueen', hp: 18200, color: 0xff8ad8, weapon: 'seedbomb' } },
  { id: 'reef', name: 'Coralreach', clan: 'tidecaller', strikes: 'geyser', atmo: 'bubbles', sector: 6, x: 170, y: 82,
    blurb: 'A bright coral reef at the bottom of the sea.',
    sky: 0x0a3a48, fog: 0x14606e, ground: 0x2a5a5a, block: [0xff8a7a, 0x3ab0a0, 0xffb06a], planet: '#3affd0', win: '#ffe08a',
    boss: { name: 'Reefcrusher', hp: 19000, color: 0x3affd0, weapon: 'harpoon' } },
  { id: 'canopy', name: 'Hollow Canopy', clan: 'bramblekin', pools: 'acid', strikes: 'shard', atmo: 'spores', sector: 6, x: 175, y: 60,
    blurb: 'A jungle under giant trees. Thorns burst up out of the ground.',
    sky: 0x10261a, fog: 0x1c3e28, ground: 0x24402a, block: [0x4a7a3a, 0x5a8a4a, 0x3a6a2a], planet: '#8aff6a', win: '#c8ff8a', poolColor: 0x7cff4a, mote: 0x9be34a, tall: 6, fogFar: 200,
    boss: { name: 'Elderbark', hp: 19800, color: 0x8aff6a, weapon: 'needler' } },
  { id: 'prismfall', name: 'Prismfall', clan: 'prismara', strikes: 'shard', atmo: 'motes', sector: 6, x: 180, y: 84,
    blurb: 'Rainbow crystals everywhere. Pretty, and very sharp.',
    sky: 0x241a40, fog: 0x3a2a60, ground: 0x4a4a6a, block: [0x8ad0ff, 0xff8ad0, 0xffe08a], planet: '#f4f0ff', win: '#ffd0ff', mote: 0x8ad0ff,
    boss: { name: 'Spectrax', hp: 20600, color: 0xffd0ff, weapon: 'prismlaser' } },
  // ----- The Omega Core -----
  { id: 'halo', name: 'Halo Station', clan: 'omegaguard', strikes: 'flare', atmo: 'embers', sector: 7, x: 184, y: 42,
    blurb: 'A huge ring-shaped space station guarding the core.',
    sky: 0x2a2a40, fog: 0x40405a, ground: 0x5a5a6a, block: [0xd0d4e0, 0xe0e4f0, 0xb8bcc8], planet: '#ffffff', win: '#fff0a0', tall: 7,
    boss: { name: 'Sentinel Prime', hp: 21500, color: 0xfff0a0, weapon: 'nova' } },
  { id: 'eclipse', name: 'Eclipse', clan: 'shadevale', strikes: 'bolt', atmo: 'dark', sector: 7, x: 188, y: 22,
    blurb: 'A world in the shadow of a black moon. Lightning is the only light.',
    sky: 0x08040e, fog: 0x140a20, ground: 0x1e1428, block: [0x3a2a50, 0x4a3a60, 0x2e2040], planet: '#b48cff', win: '#b48cff', fogNear: 30, fogFar: 150,
    boss: { name: 'Umbra', hp: 22400, color: 0xb48cff, weapon: 'tesla' } },
  { id: 'zenith', name: 'Zenith Forge', clan: 'solaris', pools: 'lava', strikes: 'flare', atmo: 'embers', sector: 7, x: 193, y: 46,
    blurb: 'Where stars are made. Hotter than anywhere in the galaxy.',
    sky: 0xd08030, fog: 0xf0a050, ground: 0x7a5030, block: [0xc09060, 0xd0a070, 0xa87848], planet: '#ffd040', win: '#ffffff',
    boss: { name: 'Starsmith', hp: 23400, color: 0xffd040, weapon: 'supernova' } },
  { id: 'omegacore', name: 'The Omega Core', clan: 'omegaguard', pools: 'acid', strikes: 'shard', atmo: 'motes', sector: 7, x: 196, y: 14,
    blurb: 'The very centre of the galaxy. Beat the Omega Titan to win it all.',
    sky: 0x101018, fog: 0x202030, ground: 0x1a1a24, block: [0xe0e0f0, 0x3a3a50, 0xffd040], planet: '#fff7d0', win: '#ffd040', poolColor: 0xffd040, mote: 0xffffff, tall: 7,
    boss: { name: 'Omega Titan', hp: 26000, color: 0xffd040, weapon: 'omega' } },
];
export const worldIndex = (id) => WORLDS.findIndex(w => w.id === id);
// How tough a world is. The first three keep their old numbers.
export function worldTier(i) {
  const w = WORLDS[i];
  if (!w || w.sector === 0) return i;
  const p = i - WORLDS.findIndex(x => x.sector === w.sector);
  return 2 + w.sector * 0.6 + p * 0.3;
}

// Theme list for the map maker (worlds plus a plain moon with no hazard).
export const THEMES = {
  ...Object.fromEntries(WORLDS.map(w => [w.id, w])),
  moon: { id: 'moon', name: 'Grey Moon', hazard: 'none', sky: 0x202630, fog: 0x30384a, ground: 0x80848c,
    block: [0x8d8f99, 0x9fa1ab, 0x777a85], planet: '#c8ccd6', clan: 'shadevale' },
};

// ---------- Mech frames (chassis) ----------
// hp, speed and size are for a mech with no upgrades. Titans are 4x the
// size and 4x the stats of a medium mech. A squad has 5 mech slots plus 1 Titan slot.
export const CHASSIS = {
  sprocket:   { name: 'Sprocket',   cls: 'Light',  hp: 90,  speed: 12,  scale: 0.9,  slots: 1, cost: 0,    salvage: 0,  dmg: 1 },
  swiftwing:  { name: 'Swiftwing',  cls: 'Light',  hp: 105, speed: 14,  scale: 0.95, slots: 1, cost: 450,  salvage: 0,  dmg: 1 },
  bulwark:    { name: 'Bulwark',    cls: 'Medium', hp: 150, speed: 9.5, scale: 1.1,  slots: 1, cost: 0,    salvage: 0,  dmg: 1 },
  ironhorn:   { name: 'Ironhorn',   cls: 'Medium', hp: 175, speed: 9.5, scale: 1.15, slots: 1, cost: 650,  salvage: 0,  dmg: 1.1 },
  hammerhead: { name: 'Hammerhead', cls: 'Heavy',  hp: 240, speed: 7.5, scale: 1.35, slots: 1, cost: 0,    salvage: 0,  dmg: 1.2 },
  bastion:    { name: 'Bastion',    cls: 'Heavy',  hp: 290, speed: 7,   scale: 1.45, slots: 1, cost: 1300, salvage: 2,  dmg: 1.3 },
  skybreaker: { name: 'Skybreaker', cls: 'Titan',  hp: 600, speed: 6.5, scale: 4,    slots: 2, cost: 3000, salvage: 10, dmg: 4 },
  dawnhammer: { name: 'Dawnhammer', cls: 'Titan',  hp: 720, speed: 6,   scale: 4.3,  slots: 2, cost: 5200, salvage: 20, dmg: 4.4 },
  ultimate:   { name: 'Ultimate Titan', cls: 'Titan', hp: 1400, speed: 7, scale: 4.8, slots: 2, cost: 200000, salvage: 0, dmg: 6, ultimate: true },
};
export const SHOP_MECHS = ['swiftwing', 'ironhorn', 'bastion', 'skybreaker', 'dawnhammer', 'ultimate'];

// The Ultimate Titan has its own upgrade: one level, 1 to 20, that boosts
// armour, shields and damage together. Every level costs 50,000.
export const ULTIMATE_MAX = 20;
export const ULTIMATE_UP_COST = 50000;
// Battle prize money is tripled, so big goals like the Ultimate Titan feel reachable.
export const PAY_MULT = 3;
export const ultimateLevel = (mech) => CHASSIS[mech.chassis]?.ultimate ? Math.max(1, Math.min(ULTIMATE_MAX, mech.ult || 1)) : 0;

// ---------- Weapons ----------
// kind: bolt (straight shot), rocket (slower, explodes), beam (instant),
// flame (short cone), lob (arcs over walls).
export const WEAPONS = {
  blaster: { name: 'Pulse Blaster', kind: 'bolt',   dmg: 8,  rate: 0.2,  speed: 95, range: 75,  splash: 0, color: 0x6fe6ff, cost: 0,
    desc: 'Fast little energy bolts.' },
  rocket:  { name: 'Rocket Pod',    kind: 'rocket', dmg: 30, rate: 0.9,  speed: 48, range: 85,  splash: 4.5, color: 0xffa040, cost: 300,
    desc: 'Rockets that explode and knock down walls.' },
  flamer:  { name: 'Flamer',        kind: 'flame',  dmg: 5,  rate: 0.1,  speed: 0,  range: 16,  splash: 0, color: 0xff7a1a, cost: 300, burn: 1,
    desc: 'Short range fire that keeps burning.' },
  rail:    { name: 'Rail Lance',    kind: 'beam',   dmg: 42, rate: 1.4,  speed: 0,  range: 120, splash: 0, color: 0xe8f4ff, cost: 450,
    desc: 'A long, instant beam. Great for far away targets.' },
  frost:   { name: 'Frost Cannon',  kind: 'bolt',   dmg: 13, rate: 0.45, speed: 70, range: 70,  splash: 0, color: 0xa8ecff, cost: 350, freeze: 1,
    desc: 'Icy shots that slow enemies down.' },
  shock:   { name: 'Arc Caster',    kind: 'bolt',   dmg: 11, rate: 0.4,  speed: 80, range: 65,  splash: 0, color: 0xfff27a, cost: 400, chain: 2,
    desc: 'Zaps jump to two more enemies.' },
  mortar:  { name: 'Quake Mortar',  kind: 'lob',    dmg: 46, rate: 1.8,  speed: 0,  range: 90,  splash: 7, color: 0xd0a070, cost: 500,
    desc: 'Lobs shells over buildings. Big boom.' },
  // Fused weapons: only made in the Fusion Lab.
  inferno:  { name: 'Inferno Rocket',   kind: 'rocket', dmg: 36, rate: 0.85, speed: 50, range: 85,  splash: 5.5, color: 0xff5020, fused: true, fire: 1,
    desc: 'Rockets that leave fire on the ground.' },
  blizzard: { name: 'Blizzard Blaster', kind: 'bolt',   dmg: 10, rate: 0.16, speed: 95, range: 75,  splash: 0, color: 0xc8f4ff, fused: true, freeze: 1,
    desc: 'Fast bolts that freeze as they hit.' },
  storm:    { name: 'Storm Lance',      kind: 'beam',   dmg: 48, rate: 1.3,  speed: 0,  range: 120, splash: 0, color: 0xfff27a, fused: true, chain: 3,
    desc: 'A beam with lightning that jumps to three more enemies.' },
  meteor:   { name: 'Meteor Launcher',  kind: 'lob',    dmg: 75, rate: 2.0,  speed: 0,  range: 95,  splash: 10, color: 0xff8a3a, fused: true, fire: 1,
    desc: 'Drops a flaming meteor. Huge boom.' },
  swarm:    { name: 'Swarm Pod',        kind: 'rocket', dmg: 14, rate: 1.1,  speed: 44, range: 85,  splash: 3, color: 0xffc060, fused: true, multi: 4, home: 1,
    desc: 'Four mini rockets that chase their target.' },
  steam:    { name: 'Steam Geyser',     kind: 'flame',  dmg: 6,  rate: 0.1,  speed: 0,  range: 18,  splash: 0, color: 0xf0f8ff, fused: true, burn: 1, freeze: 1,
    desc: 'Hot steam that burns and slows.' },
  thunder:  { name: 'Thunder Mortar',   kind: 'lob',    dmg: 52, rate: 1.7,  speed: 0,  range: 90,  splash: 7, color: 0xfff27a, fused: true, chain: 3,
    desc: 'Shells that land with a lightning burst.' },
  // Weapons found in the far sectors. sector says where they unlock.
  needler:   { name: 'Thorn Needler',  kind: 'bolt',   dmg: 6,  rate: 0.1,  speed: 110, range: 65, splash: 0, color: 0x9be34a, cost: 700, burn: 1, sector: 1,
    desc: 'Super fast thorns that keep stinging.' },
  harpoon:   { name: 'Tide Harpoon',   kind: 'beam',   dmg: 55, rate: 1.5,  speed: 0,  range: 110, splash: 0, color: 0x3fd0e0, cost: 900, freeze: 1, sector: 1,
    desc: 'A heavy beam that slows its target.' },
  scatter:   { name: 'Prism Scatter',  kind: 'bolt',   dmg: 10, rate: 0.55, speed: 90, range: 55, splash: 0, color: 0xff8ae0, cost: 1200, multi: 5, sector: 2,
    desc: 'Five crystal bolts at once. Deadly up close.' },
  gravbomb:  { name: 'Gravity Bomb',   kind: 'lob',    dmg: 70, rate: 2.1,  speed: 0,  range: 95, splash: 9, color: 0x8a7dff, cost: 1500, freeze: 1, sector: 2,
    desc: 'A heavy shell that slows everything it hits.' },
  nova:      { name: 'Nova Lance',     kind: 'beam',   dmg: 70, rate: 1.4,  speed: 0,  range: 130, splash: 0, color: 0xffd040, cost: 2200, chain: 2, burn: 1, sector: 3,
    desc: 'A blazing sun beam that sets targets on fire and jumps to two more.' },
  voidrocket:{ name: 'Void Swarm',     kind: 'rocket', dmg: 26, rate: 1.0,  speed: 50, range: 95, splash: 4, color: 0x9a6bff, cost: 2600, multi: 3, home: 1, sector: 3,
    desc: 'Three homing void rockets.' },
  // Fused from the new weapons.
  venom:     { name: 'Venom Spitter',  kind: 'bolt',   dmg: 8,  rate: 0.09, speed: 110, range: 65, splash: 0, color: 0xc8ff3a, fused: true, burn: 1,
    desc: 'Burning thorns, even faster.' },
  maelstrom: { name: 'Maelstrom',      kind: 'beam',   dmg: 62, rate: 1.4,  speed: 0,  range: 115, splash: 0, color: 0x7ff0ff, fused: true, freeze: 1, chain: 3,
    desc: 'A slowing beam that jumps to three more enemies.' },
  supernova: { name: 'Supernova Shell', kind: 'lob',   dmg: 110, rate: 2.2, speed: 0,  range: 100, splash: 12, color: 0xffe080, fused: true, fire: 1, chain: 2,
    desc: 'A miniature star. Almost the biggest boom in the galaxy.' },
  // More shop weapons. sector 0 ones are in the shop from the start.
  shotgun:    { name: 'Scrap Shotgun',   kind: 'bolt',   dmg: 7,  rate: 0.7,  speed: 85,  range: 40,  splash: 0, color: 0xffc86a, cost: 350, multi: 5,
    desc: 'Five pellets at once. Get close!' },
  minigun:    { name: 'Rotary Cannon',   kind: 'bolt',   dmg: 4,  rate: 0.06, speed: 100, range: 70,  splash: 0, color: 0xffe08a, cost: 600,
    desc: 'Spins up and fires a stream of bullets.' },
  acidspray:  { name: 'Acid Sprayer',    kind: 'flame',  dmg: 6,  rate: 0.1,  speed: 0,   range: 18,  splash: 0, color: 0x7cff4a, cost: 800, burn: 1, sector: 1,
    desc: 'A spray of green acid that keeps fizzing.' },
  longlance:  { name: 'Long Lance',      kind: 'beam',   dmg: 90, rate: 2.4,  speed: 0,   range: 160, splash: 0, color: 0xffffff, cost: 1000, sector: 1,
    desc: 'A sniper beam that hits from very far away.' },
  cluster:    { name: 'Cluster Mortar',  kind: 'lob',    dmg: 32, rate: 1.9,  speed: 0,   range: 90,  splash: 5, color: 0xffa040, cost: 1300, multi: 3, sector: 2,
    desc: 'Three shells at once that spread out.' },
  plasma:     { name: 'Plasma Cannon',   kind: 'bolt',   dmg: 42, rate: 1.0,  speed: 60,  range: 80,  splash: 3.5, color: 0x6affff, cost: 1600, sector: 2,
    desc: 'A big, slow ball of plasma that explodes.' },
  tesla:      { name: 'Tesla Coil',      kind: 'beam',   dmg: 26, rate: 0.7,  speed: 0,   range: 50,  splash: 0, color: 0xc0d8ff, cost: 2000, chain: 4, sector: 3,
    desc: 'Short range lightning that jumps to four more enemies.' },
  blackhole:  { name: 'Black Hole Bomb', kind: 'lob',    dmg: 90, rate: 2.6,  speed: 0,   range: 90,  splash: 12, color: 0x5a3aff, cost: 2800, freeze: 1, sector: 3,
    desc: 'A tiny black hole. Everything nearby gets slowed and squashed.' },
  cryolance:  { name: 'Cryo Lance',      kind: 'beam',   dmg: 75, rate: 1.5,  speed: 0,   range: 120, splash: 0, color: 0x9af0ff, cost: 3000, freeze: 1, sector: 4,
    desc: 'An ice beam that slows whatever it hits.' },
  magmapod:   { name: 'Magma Pod',       kind: 'rocket', dmg: 40, rate: 1.1,  speed: 46,  range: 90,  splash: 5, color: 0xff6a2b, cost: 3300, multi: 2, fire: 1, sector: 4,
    desc: 'Two lava rockets that leave fire on the ground.' },
  magrail:    { name: 'Mag Rail',        kind: 'beam',   dmg: 130, rate: 2.6, speed: 0,   range: 150, splash: 0, color: 0xa8d0ff, cost: 3800, sector: 5,
    desc: 'The hardest single hit you can buy.' },
  flak:       { name: 'Flak Cannon',     kind: 'bolt',   dmg: 22, rate: 0.5,  speed: 80,  range: 80,  splash: 3, color: 0xffb04a, cost: 4000, multi: 3, sector: 5,
    desc: 'Three exploding shells that shred armour.' },
  seedbomb:   { name: 'Seed Bomber',     kind: 'lob',    dmg: 30, rate: 1.6,  speed: 0,   range: 90,  splash: 5, color: 0xff8ad8, cost: 4500, multi: 4, fire: 1, sector: 6,
    desc: 'Four exploding seeds that sprout into flames.' },
  prismlaser: { name: 'Prism Laser',     kind: 'beam',   dmg: 85, rate: 1.2,  speed: 0,   range: 130, splash: 0, color: 0xffd0ff, cost: 5000, chain: 3, freeze: 1, sector: 6,
    desc: 'A rainbow beam that slows and jumps to three more enemies.' },
  omega:      { name: 'Omega Cannon',    kind: 'beam',   dmg: 160, rate: 1.8, speed: 0,   range: 140, splash: 0, color: 0xfff0a0, cost: 7000, chain: 3, burn: 1, sector: 7,
    desc: 'The weapon of the Omega Guard. Burns and jumps to three more.' },
  starfall:   { name: 'Starfall Barrage', kind: 'rocket', dmg: 34, rate: 1.2, speed: 52,  range: 100, splash: 5, color: 0xffd040, cost: 7500, multi: 5, home: 1, sector: 7,
    desc: 'Five homing star rockets.' },
  // Fused from the newer weapons.
  dragonbreath: { name: 'Dragon Breath',  kind: 'bolt',  dmg: 9,  rate: 0.65, speed: 85,  range: 45,  splash: 0, color: 0xff7a1a, fused: true, multi: 5, burn: 1,
    desc: 'A shotgun blast of fire.' },
  stormgun:   { name: 'Storm Gun',       kind: 'bolt',   dmg: 5,  rate: 0.06, speed: 100, range: 70,  splash: 0, color: 0xfff27a, fused: true, chain: 1,
    desc: 'A stream of bullets that zap the next enemy too.' },
  glacier:    { name: 'Glacier Lance',   kind: 'beam',   dmg: 105, rate: 2.2, speed: 0,   range: 160, splash: 0, color: 0xbff4ff, fused: true, freeze: 1,
    desc: 'A sniper beam that freezes from far away.' },
  sunburst:   { name: 'Sunburst Rocket', kind: 'rocket', dmg: 55, rate: 1.1,  speed: 55,  range: 90,  splash: 7, color: 0xffd040, fused: true, fire: 1,
    desc: 'A plasma rocket that bursts into fire.' },
  thunderwhip:{ name: 'Thunder Whip',    kind: 'beam',   dmg: 40, rate: 0.7,  speed: 0,   range: 70,  splash: 0, color: 0x9ae8ff, fused: true, chain: 5, freeze: 1,
    desc: 'Lightning that jumps to five more enemies and slows them.' },
  eventhorizon:{ name: 'Event Horizon',  kind: 'lob',    dmg: 120, rate: 2.6, speed: 0,   range: 95,  splash: 15, color: 0x3a1aff, fused: true, freeze: 1, chain: 2,
    desc: 'A giant black hole. Nothing escapes.' },
  starbreaker:{ name: 'Starbreaker',     kind: 'beam',   dmg: 190, rate: 2.4, speed: 0,   range: 150, splash: 0, color: 0xffffff, fused: true, chain: 2, burn: 1,
    desc: 'A beam strong enough to crack a moon.' },
  genesis:    { name: 'Genesis Swarm',   kind: 'rocket', dmg: 38, rate: 1.2,  speed: 55,  range: 100, splash: 7, color: 0xfff7d0, fused: true, multi: 6, home: 1, fire: 1,
    desc: 'Six homing rockets that set the ground alight. The best in the galaxy.' },
};
// Titan weapons: much bigger guns that only Titans can carry. Titans can't
// use regular mech weapons, and regular mechs can't lift these.
Object.assign(WEAPONS, {
  titancannon: { name: 'Titan Siege Cannon', kind: 'bolt',  dmg: 60,  rate: 0.9,  speed: 80,  range: 100, splash: 6,  color: 0xffb070, cost: 0, titan: true,
    desc: 'Every Titan\'s starter gun. Huge exploding shells.' },
  gatling:     { name: 'Titan Gatling',      kind: 'bolt',  dmg: 7,   rate: 0.08, speed: 105, range: 90,  splash: 0,  color: 0xffe08a, cost: 2500, titan: true, maxUp: 20,
    desc: 'Six spinning barrels. A wall of bullets.' },
  quakehammer: { name: 'Quake Hammer',       kind: 'lob',   dmg: 120, rate: 2.2,  speed: 0,   range: 110, splash: 14, color: 0xd0a070, cost: 3500, titan: true, multi: 2,
    desc: 'Two giant shells that flatten whole city blocks.' },
  sunlance:    { name: 'Sun Lance',          kind: 'beam',  dmg: 200, rate: 2.0,  speed: 0,   range: 180, splash: 0,  color: 0xffd040, cost: 4500, titan: true, burn: 1, sector: 1,
    desc: 'A beam of sunlight that sets targets on fire from very far away.' },
  stormcaller: { name: 'Stormcaller Array',  kind: 'beam',  dmg: 60,  rate: 1.0,  speed: 0,   range: 90,  splash: 0,  color: 0xfff27a, cost: 5200, titan: true, chain: 6, sector: 2,
    desc: 'Lightning that jumps to six more enemies.' },
  hellfire:    { name: 'Hellfire Battery',   kind: 'rocket', dmg: 30, rate: 1.6,  speed: 50,  range: 110, splash: 5,  color: 0xff5020, cost: 6000, titan: true, multi: 8, home: 1, fire: 1, sector: 3,
    desc: 'Eight homing fire rockets at once.' },
  cryostorm:   { name: 'Cryo Storm Cannon',  kind: 'lob',   dmg: 90,  rate: 2.2,  speed: 0,   range: 110, splash: 12, color: 0x9af0ff, cost: 7000, titan: true, multi: 3, freeze: 1, sector: 4,
    desc: 'Three ice bombs that slow everything around them.' },
  railstorm:   { name: 'Titan Rail Driver',  kind: 'beam',  dmg: 320, rate: 2.8,  speed: 0,   range: 200, splash: 0,  color: 0xa8d0ff, cost: 8500, titan: true, sector: 5,
    desc: 'One enormous hit that can knock out a mech in a single shot.' },
  infernowall: { name: 'Inferno Wave',       kind: 'flame', dmg: 12,  rate: 0.1,  speed: 0,   range: 40,  splash: 0,  color: 0xff7a1a, cost: 9000, titan: true, burn: 1, sector: 6,
    desc: 'A wave of fire as long as a street.' },
  worldbreaker:{ name: 'Worldbreaker',       kind: 'lob',   dmg: 260, rate: 2.6,  speed: 0,   range: 120, splash: 20, color: 0xfff0a0, cost: 12000, titan: true, chain: 3, fire: 1, sector: 7,
    desc: 'The strongest weapon in the galaxy. Only a Titan can fire it.' },
});
export const isTitanChassis = (chassis) => CHASSIS[chassis]?.cls === 'Titan';
// Can this mech use this weapon? Titans use Titan weapons; other mechs use the rest.
export const fitsWeapon = (mech, key) => !!WEAPONS[key] && !!WEAPONS[key].titan === isTitanChassis(mech.chassis);
export const defaultWeapon = (mech) => isTitanChassis(mech.chassis) ? 'titancannon' : 'blaster';

// Weapon upgrades. Each kind of weapon has its own levels, shared by every
// copy of it, so an upgrade stays with the weapon whichever mech carries it.
export const MAX_WEAPON_UP = 5;
// Most weapons stop at level 5. A few, like the Titan Gatling, go to 20.
export const weaponMaxUp = (key) => WEAPONS[key]?.maxUp || MAX_WEAPON_UP;
export const WEAPON_UPS = {
  power: { name: 'Power',     desc: 'Every shot hits harder (+15% a level).' },
  speed: { name: 'Fire rate', desc: 'Shoots faster (+10% a level).' },
  range: { name: 'Range',     desc: 'Reaches further (+10% a level).' },
};
export const weaponLevels = (save, key) => { const l = Object.assign({ power: 0, speed: 0, range: 0 }, save?.wup?.[key]); const mx = weaponMaxUp(key); for (const t of ['power', 'speed', 'range']) l[t] = Math.max(0, Math.min(mx, l[t] | 0)); return l; };
export const weaponMark = (save, key) => { const l = weaponLevels(save, key); return 1 + l.power + l.speed + l.range; };
export function weaponUpCost(key, level) {
  const w = WEAPONS[key];
  const worth = w.cost || (w.fused ? 2400 : 0);
  const base = Math.max(w.titan ? 900 : 250, Math.round(worth * 0.3 / 50) * 50);
  return { credits: base * (level + 1), salvage: level >= 3 && level < 5 ? (level - 2) * (w.titan ? 3 : 2) : 0 };
}
export function upgradedWeapon(key, lv) {
  const w = WEAPONS[key] || WEAPONS.blaster;
  if (!lv) return w;
  return Object.assign({}, w, { dmg: w.dmg * (1 + 0.15 * lv.power), rate: w.rate / (1 + 0.1 * lv.speed), range: w.range * (1 + 0.1 * lv.range), mark: 1 + lv.power + lv.speed + lv.range });
}
export const SHOP_WEAPONS = Object.keys(WEAPONS).filter(k => !WEAPONS[k].fused).sort((a, b) => (WEAPONS[a].sector || 0) - (WEAPONS[b].sector || 0) || WEAPONS[a].cost - WEAPONS[b].cost);

// Fusion recipes: two weapons go in, one new weapon comes out.
export const RECIPES = [
  { a: 'rocket',  b: 'flamer', out: 'inferno' },
  { a: 'blaster', b: 'frost',  out: 'blizzard' },
  { a: 'rail',    b: 'shock',  out: 'storm' },
  { a: 'rocket',  b: 'mortar', out: 'meteor' },
  { a: 'blaster', b: 'rocket', out: 'swarm' },
  { a: 'flamer',  b: 'frost',  out: 'steam' },
  { a: 'mortar',  b: 'shock',  out: 'thunder' },
  { a: 'needler', b: 'flamer', out: 'venom' },
  { a: 'harpoon', b: 'shock',  out: 'maelstrom' },
  { a: 'nova',    b: 'mortar', out: 'supernova' },
  { a: 'shotgun', b: 'flamer', out: 'dragonbreath' },
  { a: 'minigun', b: 'shock',  out: 'stormgun' },
  { a: 'longlance', b: 'frost', out: 'glacier' },
  { a: 'plasma',  b: 'rocket', out: 'sunburst' },
  { a: 'tesla',   b: 'harpoon', out: 'thunderwhip' },
  { a: 'blackhole', b: 'gravbomb', out: 'eventhorizon' },
  { a: 'magrail', b: 'nova',   out: 'starbreaker' },
  { a: 'omega',   b: 'starfall', out: 'genesis' },
];
export const FUSE_COST = { credits: 350, salvage: 3 };
export function findRecipe(a, b) {
  return RECIPES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)) || null;
}

// ---------- Upgrades and Workshop parts ----------
export const MAX_STAT_UP = 5;     // shield, armour, weapon power (bought per mech)

// Parts are bought once in the Workshop, then swapped freely between mechs.
export const PARTS = {
  legs: {
    walker: { name: 'Walker', desc: 'Two legs that stomp along.', cost: 0, salvage: 0, speed: 1 },
    runner: { name: 'Runner', desc: 'Springy legs that run 30% faster.', cost: 600, salvage: 0, speed: 1.3 },
    hover:  { name: 'Hover',  desc: 'Jets instead of legs. Glides over lava and ice without slipping or burning.', cost: 1400, salvage: 3, speed: 1.45, hover: true },
    flight: { name: 'Flight', desc: 'Wings and jets. Flies over buildings.', cost: 2500, salvage: 6, speed: 1.6, hover: true, fly: true },
  },
  arms: {
    single:   { name: 'Single gun',     desc: 'One gun on the right arm.', cost: 0, salvage: 0, guns: 1, rate: 1, dmg: 1 },
    twin:     { name: 'Twin guns',      desc: 'A gun on each arm. Fires 1.5x as fast.', cost: 500, salvage: 0, guns: 2, rate: 1.5, dmg: 1 },
    cannons:  { name: 'Arm cannons',    desc: 'Guns built into both arms. Faster and stronger.', cost: 1200, salvage: 3, guns: 2, rate: 1.6, dmg: 1.3 },
    shoulder: { name: 'Shoulder array', desc: 'Arm cannons plus shoulder guns. Every shot fires an extra round.', cost: 2200, salvage: 6, guns: 3, rate: 1.7, dmg: 1.35, extra: 1 },
  },
  head: {
    visor:   { name: 'Visor Dome',  desc: 'A plain, tough cockpit.', cost: 0, salvage: 0 },
    horns:   { name: 'Ram Horns',   desc: '10% more armour.', cost: 450, salvage: 0, armour: 0.1 },
    hawk:    { name: 'Hawk Eye',    desc: 'Locks on to targets more easily and shoots 15% further.', cost: 550, salvage: 0, range: 0.15, lock: 1 },
    crest:   { name: 'Comet Crest', desc: '15% stronger shields.', cost: 650, salvage: 1, shield: 0.15 },
    antenna: { name: 'Radar Array', desc: 'Charges Mothership strikes 25% faster.', cost: 800, salvage: 2, charge: 0.25 },
  },
  back: {
    none:    { name: 'Nothing',          desc: 'No backpack.', cost: 0, salvage: 0 },
    plates:  { name: 'Armour Plates',    desc: '20% more armour but 5% slower.', cost: 500, salvage: 0, armour: 0.2, speed: -0.05 },
    booster: { name: 'Shield Booster',   desc: 'Shields come back twice as fast.', cost: 700, salvage: 1, regen: 2 },
    repair:  { name: 'Repair Pack',      desc: 'Slowly fixes damage during battle.', cost: 900, salvage: 2, repair: 0.015 },
    rockets: { name: 'Rocket Backpack',  desc: 'Fires two homing rockets at your target every few seconds.', cost: 1100, salvage: 3, rockets: 1 },
  },
};
export const PART_SLOTS = [
  { key: 'legs', name: 'Legs' }, { key: 'arms', name: 'Arms' }, { key: 'head', name: 'Head' }, { key: 'back', name: 'Backpack' },
];
export const DEFAULT_PARTS = { legs: 'walker', arms: 'single', head: 'visor', back: 'none' };
const ORDER = { legs: ['walker', 'runner', 'hover', 'flight'], arms: ['single', 'twin', 'cannons', 'shoulder'] };
export function partTier(slot, key) { return ORDER[slot] ? Math.max(0, ORDER[slot].indexOf(key)) : 0; }

// Free paint jobs. Ben can also pick any colours he likes.
export const PAINTS = [
  { name: 'Factory Fresh',   body: '#d9dee6', trim: '#ff7a1a', visor: '#5fe1ff' },
  { name: 'Comet Blaze',     body: '#f4f1ea', trim: '#ff4d1a', visor: '#ffd23f' },
  { name: 'Night Ninja',     body: '#25232b', trim: '#9b6bff', visor: '#ff3bd4' },
  { name: 'Arctic Ghost',    body: '#f2f8fc', trim: '#7fd0ff', visor: '#1e7bff' },
  { name: 'Jungle Camo',     body: '#5f6b3a', trim: '#8a5a2b', visor: '#c8ff5a' },
  { name: 'Lava Stripe',     body: '#34302e', trim: '#ff5a10', visor: '#ffb020' },
  { name: 'Gold Champion',   body: '#e8b830', trim: '#2a2622', visor: '#ffffff' },
  { name: 'Ocean Shark',     body: '#4d7aa6', trim: '#c9d4de', visor: '#7fffe0' },
  { name: 'Candy Rocket',    body: '#ff8cc6', trim: '#2fd6c8', visor: '#ffffff' },
  { name: 'Thunder Bee',     body: '#ffd21f', trim: '#1d1d1d', visor: '#ff5a1f' },
  { name: 'Desert Fox',      body: '#d9b98a', trim: '#a8502a', visor: '#46e0ff' },
  { name: 'Robo Red',        body: '#d8322a', trim: '#f2f2f2', visor: '#ffe14a' },
];

function clsMult(ch) { return ch.cls === 'Titan' ? 3 : ch.cls === 'Heavy' ? 1.5 : 1; }
export function statUpCost(mech, stat) {
  const ch = CHASSIS[mech.chassis];
  const lvl = mech.up[stat];
  return Math.round(120 * (lvl + 1) * clsMult(ch));
}

// What the scrapyard pays for a mech: half of what it cost, plus some of the
// upgrades bought for it. Starter mechs are still worth a little.
export function sellValue(mech) {
  const ch = CHASSIS[mech.chassis];
  let up = 0;
  for (const k of ['shield', 'armour', 'weapon']) for (let l = 0; l < (mech.up?.[k] || 0); l++) up += Math.round(120 * (l + 1) * clsMult(ch));
  if (ch.ultimate) up += ((mech.ult || 1) - 1) * ULTIMATE_UP_COST;
  return { credits: Math.max(150, Math.round(ch.cost * 0.5)) + Math.round(up * 0.4), salvage: Math.floor((ch.salvage || 0) / 2) };
}

// Final numbers for one mech in battle.
export function mechStats(mech) {
  const ch = CHASSIS[mech.chassis];
  const up = mech.up || { shield: 0, armour: 0, weapon: 0 };
  const pa = Object.assign({}, DEFAULT_PARTS, mech.parts || {});
  const legs = PARTS.legs[pa.legs] || PARTS.legs.walker;
  const arms = PARTS.arms[pa.arms] || PARTS.arms.single;
  const head = PARTS.head[pa.head] || PARTS.head.visor;
  const back = PARTS.back[pa.back] || PARTS.back.none;
  const ul = ch.ultimate ? Math.max(1, Math.min(ULTIMATE_MAX, mech.ult || 1)) - 1 : 0;
  const hp = Math.round(ch.hp * (1 + 0.18 * up.armour) * (1 + (head.armour || 0) + (back.armour || 0)) * (1 + 0.12 * ul));
  return {
    hp,
    shield: Math.round(ch.hp * 0.35 * (1 + 0.25 * up.shield) * (1 + (head.shield || 0)) * (1 + 0.12 * ul)),
    speed: ch.speed * legs.speed * (1 + (back.speed || 0)),
    scale: ch.scale,
    dmgMult: (ch.dmg || 1) * (1 + 0.16 * up.weapon) * arms.dmg * (1 + 0.1 * ul),
    rateMult: arms.rate,
    guns: arms.guns,
    extra: arms.extra || 0,
    hover: !!legs.hover,
    fly: !!legs.fly,
    titan: ch.cls === 'Titan',
    range: 1 + (head.range || 0),
    lock: head.lock || 0,
    charge: 1 + (head.charge || 0),
    regen: back.regen || 1,
    repair: back.repair || 0,
    rockets: back.rockets || 0,
  };
}

// ---------- Mothership strikes ----------
export const STRIKES = {
  laser: { name: 'Satellite Laser', desc: 'A giant laser from your Mothership burns a circle on the ground.', cost: 0, salvage: 0 },
  rain:  { name: 'Rocket Rain',     desc: 'Twenty rockets rain down around the target.', cost: 900, salvage: 5 },
  emp:   { name: 'EMP Storm',       desc: 'Freezes every enemy in a huge circle and zaps them.', cost: 1800, salvage: 8, sector: 1 },
  hammer:{ name: 'Orbital Hammer',  desc: 'One giant block of metal falls from orbit. Flattens everything.', cost: 2800, salvage: 12, sector: 2 },
  sweep: { name: 'Solar Sweep',     desc: 'Five laser beams march forward from the target.', cost: 4000, salvage: 18, sector: 3 },
};

// ---------- Companion drone ----------
export const DRONE = {
  magnet: { name: 'Magnet', desc: 'Grabs cash and salvage from further away.', max: 3, costs: [250, 550, 900] },
  zapper: { name: 'Zapper', desc: 'Your drone shoots little zaps at enemies.', max: 3, costs: [400, 800, 1300] },
};

// ---------- Medals ----------
export const MEDALS = [
  { id: 'first_win', name: 'First Victory',    desc: 'Win a battle.' },
  { id: 'explorer',  name: 'Star Explorer',    desc: 'Reach a new sector of space.' },
  { id: 'guardian',  name: 'Guardian',         desc: 'Win a Defend the lander mission.' },
  { id: 'convoy',    name: 'Road Warrior',     desc: 'Get a convoy safely across a map.' },
  { id: 'signal',    name: 'Signal Keeper',    desc: 'Capture all the beacons in a mission.' },
  { id: 'rushmaster', name: 'Boss Rusher',     desc: 'Win a boss rush.' },
  { id: 'bossmaker', name: 'Boss Maker',       desc: 'Build your own Boss Titan and beat it.' },
  { id: 'gunsmith',  name: 'Gunsmith',         desc: 'Max out one upgrade on a weapon.' },
  { id: 'ultimate',  name: 'Ultimate Pilot',   desc: 'Buy the Ultimate Titan.' },
  { id: 'legend',    name: 'Legend',           desc: 'Take the Ultimate Titan to level 20.' },
  { id: 'voyager',   name: 'Deep Space Voyager', desc: 'Reach The Void Frontier.' },
  { id: 'wrecker',   name: 'Wrecking Crew',    desc: 'Knock down 100 building blocks.' },
  { id: 'smasher',   name: 'City Smasher',     desc: 'Knock down 1,000 building blocks.' },
  { id: 'boss1',     name: 'Titan Toppler',    desc: 'Beat a Boss Titan.' },
  { id: 'champion',  name: 'Galaxy Champion',  desc: 'Beat all three Boss Titans.' },
  { id: 'inventor',  name: 'Mad Inventor',     desc: 'Fuse a new weapon.' },
  { id: 'skyhammer', name: 'Sky Hammer',       desc: 'Call down a Mothership strike.' },
  { id: 'scrapper',  name: 'Scrap Collector',  desc: 'Collect 25 salvage.' },
  { id: 'flawless',  name: 'Not a Scratch',    desc: 'Win without losing a single mech.' },
  { id: 'builder',   name: 'Map Maker',        desc: 'Play a map you made.' },
  { id: 'bigboots',  name: 'Big Boots',        desc: 'Buy a Titan.' },
  { id: 'flyer',     name: 'Sky Pilot',        desc: 'Fit Flight legs to a mech.' },
  { id: 'designer',  name: 'Mech Designer',    desc: 'Paint and name your own mech in the Workshop.' },
  { id: 'promoted',  name: 'Moving Up',        desc: 'Get promoted to a higher league.' },
  { id: 'comet',     name: 'Comet League',     desc: 'Reach the Comet League, the top league of all.' },
  { id: 'ace',       name: 'Ace Pilot',        desc: 'Reach pilot level 5.' },
];

export function xpForLevel(level) { return 150 * level; }

// ---------- Save file ----------
const SAVE_KEY = 'cometforge-save-v1';
let uidCounter = 1;
export function newMech(chassis, weapon = 'blaster') {
  if (isTitanChassis(chassis) && !WEAPONS[weapon]?.titan) weapon = 'titancannon';
  return { uid: 'm' + Date.now().toString(36) + (uidCounter++), chassis, weapon, name: CHASSIS[chassis].name,
    up: { shield: 0, armour: 0, weapon: 0 }, parts: Object.assign({}, DEFAULT_PARTS), paint: Object.assign({}, PAINTS[0]) };
}

export function newSave() {
  const mechs = [newMech('sprocket'), newMech('sprocket'), newMech('bulwark'), newMech('bulwark', 'rocket'), newMech('hammerhead')];
  return {
    v: VERSION, pilot: 'Pilot', clan: null, credits: 400, salvage: 0, xp: 0, level: 1,
    mechs, squad: mechs.map(m => m.uid),
    armoury: { blaster: 1, rocket: 0, flamer: 0, rail: 0, frost: 0, shock: 0, mortar: 0 },
    recipes: [], strikes: { laser: true, rain: false, emp: false, hammer: false, sweep: false }, strike: 'laser',
    drone: { magnet: 0, zapper: 0 }, wup: {},
    parts: { legs: ['walker'], arms: ['single'], head: ['visor'], back: ['none'] },
    league: newLeague(0, 1),
    progress: Object.fromEntries(WORLDS.map(w => [w.id, { battle: false, boss: false }])),
    medals: {}, stats: { blocks: 0, wins: 0, bosses: 0, salvage: 0, fused: 0, strikes: 0, customPlays: 0, battles: 0 },
    maps: [null, null, null], sound: true, music: true, voices: true, allyClan: null, difficulty: 'easy',
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === VERSION) return fillSave(s);
    }
  } catch (e) { /* storage may be blocked */ }
  return null;
}
// Fill in anything a newer version added, so older saves keep working.
export function fillSave(s) {
  const base = newSave();
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  for (const k of Object.keys(base.armoury)) if (s.armoury[k] === undefined) s.armoury[k] = 0;
  for (const k of Object.keys(base.stats)) if (s.stats[k] === undefined) s.stats[k] = 0;
  for (const k of Object.keys(base.parts)) if (!s.parts[k]) s.parts[k] = base.parts[k].slice();
  for (const w of WORLDS) if (!s.progress[w.id]) s.progress[w.id] = { battle: false, boss: false };
  for (const k of Object.keys(base.strikes)) if (s.strikes[k] === undefined) s.strikes[k] = false;
  for (const m of s.mechs) {
    m.up = Object.assign({ shield: 0, armour: 0, weapon: 0 }, m.up);
    m.parts = Object.assign({}, DEFAULT_PARTS, m.parts);
    m.paint = Object.assign({}, PAINTS[0], m.paint);
    if (!m.name) m.name = CHASSIS[m.chassis].name;
  }
  // Titans now carry Titan weapons only. Anything else goes back in the armoury.
  for (const m of s.mechs) {
    if (!WEAPONS[m.weapon] || !fitsWeapon(m, m.weapon)) {
      if (WEAPONS[m.weapon] && m.weapon !== 'blaster') s.armoury[m.weapon] = (s.armoury[m.weapon] || 0) + 1;
      m.weapon = defaultWeapon(m);
    }
  }
  fixSquad(s);
  return s;
}
export function writeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

// Easy, Normal and Hard. Easy has fewer enemies that hit softer and miss more.
export const DIFFICULTY = {
  easy:   { name: 'Easy',   dmg: 0.6,  count: 0.7, bossHp: 0.7,  err: 1.6, taken: 0.75, replays: 2, titans: false, assist: 0.08, desc: 'Fewer enemies, softer hits. Great for learning.' },
  normal: { name: 'Normal', dmg: 1,    count: 1,   bossHp: 1,    err: 1,   taken: 1,    desc: 'The full challenge.' },
  hard:   { name: 'Hard',   dmg: 1.25, count: 1.2, bossHp: 1.2,  err: 0.8, taken: 1,    desc: 'For expert pilots.' },
};
export const diffOf = (save) => DIFFICULTY[save?.difficulty] || DIFFICULTY.easy;
// Trim or grow a mission's enemy list. Bosses and Titans always stay.
export function scaleEnemies(list, f, titans = true) {
  if (!titans) list = list.filter(e => e.boss || CHASSIS[e.chassis]?.cls !== 'Titan');
  if (f === 1) return list;
  const keep = list.filter(e => e.boss || CHASSIS[e.chassis]?.cls === 'Titan');
  const rest = list.filter(e => !keep.includes(e));
  const n = Math.max(2, Math.round(rest.length * f));
  const out = rest.slice(0, n);
  for (let k = rest.length; k < n; k++) out.push(Object.assign({}, rest[k % rest.length]));
  return out.concat(keep);
}

export const SQUAD_MECHS = 5, SQUAD_TITANS = 1;
export const isTitan = (m) => CHASSIS[m.chassis]?.cls === 'Titan';
// How many regular mechs and Titans are in the squad.
export function squadCounts(save) {
  let mechs = 0, titans = 0;
  for (const uid of save.squad) {
    const m = save.mechs.find(x => x.uid === uid);
    if (m) { if (isTitan(m)) titans++; else mechs++; }
  }
  return { mechs, titans };
}
export function canJoinSquad(save, m) {
  const c = squadCounts(save);
  return isTitan(m) ? c.titans < SQUAD_TITANS : c.mechs < SQUAD_MECHS;
}
// Keeps the squad within 5 mechs and 1 Titan, regular mechs first.
export function fixSquad(save) {
  const seen = new Set(), mechs = [], titans = [];
  for (const uid of save.squad || []) {
    const m = save.mechs.find(x => x.uid === uid);
    if (!m || seen.has(uid)) continue;
    seen.add(uid);
    if (isTitan(m)) { if (titans.length < SQUAD_TITANS) titans.push(uid); }
    else if (mechs.length < SQUAD_MECHS) mechs.push(uid);
  }
  save.squad = mechs.concat(titans);
  if (!save.squad.length && save.mechs.length) save.squad = [save.mechs[0].uid];
  return save;
}

// The furthest sector this save has reached.
export function sectorReached(save) {
  let s = 0;
  WORLDS.forEach((w, i) => { if (worldUnlocked(save, i)) s = Math.max(s, w.sector); });
  return s;
}
export function worldUnlocked(save, i) {
  if (i === 0) return true;
  return !!save.progress[WORLDS[i - 1].id].boss;
}

// ---------- Maps ----------
export const GRID = 40;      // cells across
export const CELL = 4;       // world units per cell (and block size)
export const HALF = GRID * CELL / 2;
export const MAX_H = 8;      // tallest building in blocks

// A map is plain data, so the map maker and the random maps share it.
// h: building height per cell; g: ground per cell (0 normal, 1 lava, 2 ice).
export function emptyMap(theme = 'moon') {
  return { name: 'My map', theme, h: new Array(GRID * GRID).fill(0), g: new Array(GRID * GRID).fill(0),
    enemies: [], start: { i: 20, j: 36 } };
}

// Small seeded random generator so a map can be rebuilt the same way.
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export function randomMap(world, seed, kind) {
  const r = rng(seed);
  const m = emptyMap(world.id);
  const idx = (i, j) => j * GRID + i;
  // City blocks laid out on a loose grid with streets between them.
  for (let bj = 4; bj < GRID - 4; bj += 5) {
    for (let bi = 1; bi < GRID - 1; bi += 5) {
      if (bj > GRID - 10) continue;          // keep the south (player) end clear
      if (r() < 0.28) continue;
      const w = 1 + Math.floor(r() * 3), d = 1 + Math.floor(r() * 3);
      const tall = 2 + Math.floor(r() * (world.tall || 5));
      for (let i = bi; i < Math.min(bi + w, GRID - 1); i++)
        for (let j = bj; j < Math.min(bj + d, GRID - 1); j++)
          m.h[idx(i, j)] = Math.max(1, tall - Math.floor(r() * 2));
    }
  }
  // Hazard pools.
  const g = { lava: 1, ice: 2, acid: 3, mud: 4 }[world.pools || (world.hazard === 'lava' || world.hazard === 'ice' ? world.hazard : '')] || 0;
  if (g) {
    const pools = 7 + Math.floor(r() * 4);
    for (let p = 0; p < pools; p++) {
      const ci = 3 + Math.floor(r() * (GRID - 6)), cj = 6 + Math.floor(r() * (GRID - 14));
      const rad = 1.5 + r() * (g === 2 || g === 4 ? 3.5 : 2.5);
      for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
        if ((i - ci) ** 2 + (j - cj) ** 2 < rad * rad && m.h[idx(i, j)] === 0 && j < GRID - 6) m.g[idx(i, j)] = g;
      }
    }
  }
  m.start = { i: 20, j: GRID - 3 };
  return m;
}

// Enemy squad for a mission. Grows a little with each world and each replay.
export function missionEnemies(worldIndex, kind, replays) {
  const w = WORLDS[worldIndex] || WORLDS[0];
  const tier = worldTier(worldIndex) + Math.min(replays, 4) * 0.5;
  const pool = tier < 1 ? ['sprocket', 'sprocket', 'bulwark'] : tier < 2 ? ['sprocket', 'bulwark', 'ironhorn', 'hammerhead']
    : tier < 3 ? ['swiftwing', 'ironhorn', 'hammerhead', 'bastion'] : ['swiftwing', 'ironhorn', 'bastion', 'hammerhead', 'bastion'];
  let weapons = tier < 1 ? ['blaster', 'blaster', 'rocket'] : tier < 2 ? ['blaster', 'rocket', 'frost', 'flamer'] : ['rocket', 'shock', 'rail', 'mortar', 'blaster'];
  // Far sectors use their own new weapons too.
  const local = Object.keys(WEAPONS).filter(k => WEAPONS[k].sector && !WEAPONS[k].titan && WEAPONS[k].sector <= w.sector);
  if (local.length) weapons = weapons.concat(local, local);
  const count = kind === 'boss' ? 3 + Math.floor(Math.min(tier, 3.5)) : 4 + Math.floor(Math.min(tier, 3.5) * 1.5);
  const lvl = Math.floor(tier);
  const out = [];
  for (let n = 0; n < count; n++) {
    out.push({ chassis: pool[n % pool.length], weapon: weapons[(n * 7 + worldIndex) % weapons.length], lvl });
  }
  if (kind === 'battle' && tier >= 2) out.push({ chassis: 'skybreaker', weapon: 'rocket', lvl });
  if (kind === 'battle' && tier >= 3.5) out.push({ chassis: 'dawnhammer', weapon: weapons[worldIndex % weapons.length], lvl });
  return out;
}

export function makeEnemyMech(spec) {
  const m = newMech(spec.chassis, spec.weapon);
  m.weapon = spec.weapon || m.weapon;   // enemy Titans keep the weapon the mission gives them
  const l = Math.min(spec.lvl || 0, 4);
  m.up = { shield: l, armour: l, weapon: l };
  m.parts = { legs: l >= 3 ? 'runner' : 'walker', arms: l >= 2 ? 'twin' : 'single', head: l >= 1 ? 'horns' : 'visor', back: l >= 3 ? 'plates' : 'none' };
  return m;
}

// ---------- Ranks ----------
export const RANKS = [
  { level: 1, name: 'Cadet' }, { level: 2, name: 'Private' }, { level: 3, name: 'Corporal' }, { level: 4, name: 'Sergeant' },
  { level: 6, name: 'Lieutenant' }, { level: 8, name: 'Captain' }, { level: 10, name: 'Major' }, { level: 13, name: 'Commander' },
  { level: 16, name: 'Star Marshal' },
];
export function rankFor(level) {
  let r = RANKS[0], n = 0;
  RANKS.forEach((x, i) => { if (level >= x.level) { r = x; n = i; } });
  return { name: r.name, index: n, next: RANKS[n + 1] || null };
}

// ---------- Leagues ----------
// Ben plays a season of matches against rival pilots. The top two of each
// season move up a league. Nobody moves down, so it is never a step back.
export const LEAGUES = [
  { name: 'Bronze',   color: '#c9814a', prize: 400 },
  { name: 'Silver',   color: '#c8d0da', prize: 700 },
  { name: 'Gold',     color: '#f2c230', prize: 1100 },
  { name: 'Platinum', color: '#8fe8e0', prize: 1600 },
  { name: 'Comet',    color: '#ff7a1a', prize: 2400 },
];
export const SEASON_MATCHES = 5;
export const RIVALS = ['Gearbeard', 'Nova Jinx', 'Captain Kettle', 'Dusty Bolts', 'Zara Quake', 'Turbo Moth', 'Pixel Pike',
  'Sergeant Crunch', 'Luna Lugnut', 'Rook Rivet', 'Baron Bounce', 'Mira Static', 'Copper Kid', 'Old Smokestack'];

export function newLeague(tier, season, seed = Date.now()) {
  const r = rng(seed);
  const names = RIVALS.slice().sort(() => r() - 0.5).slice(0, 7);
  return {
    tier, season, match: 0, done: false,
    table: [{ name: 'You', pts: 0, me: true, skill: 0 }].concat(names.map((n, k) => ({ name: n, pts: 0, skill: 0.3 + r() * 0.5 + k * 0.01 }))),
  };
}
export function leagueOpponent(lg) {
  const rivals = lg.table.filter(t => !t.me);
  return rivals[lg.match % rivals.length];
}
// Fill in the other matches of the round after Ben plays.
export function playLeagueRound(lg, won, bonus) {
  const me = lg.table.find(t => t.me);
  const opp = leagueOpponent(lg);
  me.pts += (won ? 3 : 0) + (bonus ? 1 : 0);
  if (!won) opp.pts += 3;
  for (const t of lg.table) {
    if (t.me || t === opp) continue;
    if (Math.random() < t.skill * 0.75) t.pts += 3;
  }
  lg.match++;
  if (lg.match >= SEASON_MATCHES) lg.done = true;
  return leaguePlace(lg);
}
export function leagueSorted(lg) { return lg.table.slice().sort((a, b) => b.pts - a.pts || (a.me ? -1 : b.me ? 1 : 0)); }
export function leaguePlace(lg) { return leagueSorted(lg).findIndex(t => t.me) + 1; }
