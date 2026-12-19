# Cyberforge

A 3D mech battle game designed by Ben (age 8) and built with Claude.

Lead a clan, pick a squad of five mechs, and battle rival clans across the galaxy on maps where every building can be knocked down.

**Play it at https://jonnymccormick-ops.github.io/cometforge/** (once GitHub Pages is turned on).

## What's in it

- **Galaxy map:** a scrolling map of space with eight sectors and twenty-eight worlds. Beat a world's Boss Titan to fly to the next one.
  - **Cinder Reach:** Ember Reach (lava), Frostwake Hollow (ice and snow), Voltspire (lightning).
  - **Verdant Rift:** Mossgarde (toxic swamps), Dunescar (sinking sand and sandstorms), Abyssia (boiling geysers).
  - **Crimson Expanse:** Crystallis (crystal spikes), Gravara (meteors and heavy mud), Scorchfall (lava and flaming meteors).
  - **The Void Frontier:** Nullhaven (endless night and ice), Solara Prime (solar flares), The Rift Core (the final battle).
  - **Frostfire Nebula:** Cryovault, Cinderdeep, Steamhollow, Aurora Rim.
  - **Iron Graveyard:** Hulkfield, Forgeworld Kappa, Scrapmoon, The Dead Fleet.
  - **Starbloom Gardens:** Petalspire, Coralreach, Hollow Canopy, Prismfall.
  - **The Omega Core:** Halo Station, Eclipse, Zenith Forge, The Omega Core (the final boss).
- **New clans in each sector:** Bramblekin, Rustmaw, Tidecaller, Prismara, Gravlock, Scorchwing, Nullwarden, Solaris and Voidborn, each with its own skill.
- **Sector unlocks:** new shop weapons (Thorn Needler, Tide Harpoon, Prism Scatter, Gravity Bomb, Nova Lance, Void Swarm), new fusions, and new Mothership specials (EMP Storm, Orbital Hammer, Solar Sweep).
- **World hazards:** lava pools, slippery ice, snow and lightning storms.
- **Missions:** after winning a world's battle, Ben can also play Defend the lander (survive the waves), Escort the convoy, Capture the beacons, and, once its boss is beaten, a Boss rush through that sector's bosses.
- **Weapons:** 47 in all, with more in the shop as each sector unlocks, and 18 fusion recipes. Tap a mech's weapon in the Hangar to equip or unequip, or tap Equip on a weapon in the shop. The Pulse Blaster is free and always there.
- **Weapon upgrades:** the Hangar's Weapon upgrades tab (and the Workshop's Upgrades tab) gives every weapon Power, Fire rate and Range, up to 5 levels each (the Titan Gatling goes to 20). Upgrades stay with the weapon, whichever mech carries it, and the weapon's Mk number goes up.
- **Ultimate Titan:** the biggest Titan, 200,000 cash in the shop. It has its own Ultimate level, 1 to 20, at 50,000 a level; each level adds armour, shields and damage.
- **Prize money:** battle prizes are three times bigger than they first were, so later worlds pay about 8,000 to 13,000 a win.
- **Titan weapons:** Titans carry only Titan weapons, and regular mechs only mech weapons. The shop has a Titan weapons section: Titan Siege Cannon (free), Titan Gatling, Quake Hammer, then one more in each new sector (Sun Lance, Stormcaller Array, Hellfire Battery, Cryo Storm Cannon, Titan Rail Driver, Inferno Wave, Worldbreaker). Old saves move any Titan holding a mech weapon onto the Siege Cannon and put its old weapon back in the armoury.
- **Selling mechs:** each mech card in the Hangar has a Sell button. The scrapyard pays half the mech's price plus some of its upgrades; its weapon goes back into the armoury and bought parts stay unlocked.
- **Clan allies:** beating a world's boss wins its clan over. Pick one in the Hangar to use its skill as a second skill (Q on a keyboard).
- **Mech moves:** a jump-jet Dash (Shift) and a Shield bubble that blocks all damage for a few seconds (C).
- **Boss Builder:** in the Map Maker, pick Enemy, then Boss, to design your own Boss Titan: name, size, toughness, weapon, special move and colour.
- **Music and radio:** a music track for each sector and squad radio chatter with voices. Both can be turned off in Settings.
- **Difficulty:** Easy (the default), Normal or Hard, in Settings or on the Galaxy screen. Easy has fewer enemies that hit softer and miss more, no enemy Titans in normal battles, weaker bosses and stronger aim help.
- **Squad of five plus a Titan:** five mech slots and one Titan slot. Drive one mech and swap to any other mid-battle. Titans are four times the size and power. The hangar shows the squad standing in bays 1 to 5 and the Titan on its raised bay.
- **Clans:** pick one of five clans, each with a secret skill (Vine Repair, Deep Freeze, Chain Lightning, Fire Trail, Cloak).
- **Mothership strikes:** Satellite Laser and Rocket Rain.
- **Mech Workshop:** buy parts once and swap them onto any mech. Legs go from Walker to Runner to Hover to Flight; arms go from a single gun to twin guns, arm cannons and a shoulder array. Heads and backpacks too. Paint jobs are always free.
- **Upgrades:** armour, shields and weapon power for each mech.
- **Fusion Lab:** fuse two weapons into a new one (seven secret recipes).
- **Salvage and a companion drone** that collects cash and zaps enemies.
- **Pilot levels, ranks (Cadet to Star Marshal) and medals.**
- **Leagues:** Bronze, Silver, Gold, Platinum and Comet. Finish a five-match season in the top two to move up.
- **Map Maker:** draw your own city, lava and ice, place enemies and bosses, save three maps and play them.

## Controls

- **iPad / touch:** drag on the left to move, drag on the right to look. Your mech fires by itself when the crosshair is on an enemy; hold the fire button to shoot at buildings. Tap a squad button to swap mechs.
- **Computer:** WASD to move, mouse to look, click or Space to fire, E for your clan skill, F for a Mothership strike, R to swap mechs, Esc to pause.

## Graphics

Cyberforge has a sci-fi look: shiny metal mechs with glowing visors, real shadows, glowing lasers and explosions. The Hangar sits in a 3D mech hangar with your squad mates parked in their bays, and the Mech Workshop has robot welding arms, scaffolding, a tool wall and a blueprint screen. If an older iPad stutters, open Settings on the home screen and pick **Fast**. The game also turns the detail down by itself if a battle runs slowly.

## Saving

Progress saves in the browser on each device, the same as Fernhaven. Clearing the browser's website data wipes it.

## Files

`index.html` (page, styles and screens), `ui.js` (menus, controls, main loop), `battle.js` (the battle), `models.js` (mech models), `gfx.js` (materials, shadows and glow), `sets.js` (the hangar and workshop rooms), `icons.js` (the pictures on menu cards), `data.js` (all the game numbers). It uses three.js from a CDN, so it needs the internet the first time it loads.
