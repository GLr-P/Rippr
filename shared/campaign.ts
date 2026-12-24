// The campaign: 8 bowls, 6 opponents each, the sixth is the boss.
import type { Loadout } from './stats.ts'
import { STRENGTH } from './strength.ts'
export { STRENGTH }

export interface Foe { name: string; l: Loadout; skill: number; level: number; boss: boolean; chapter: number; n: number }
interface Chapter { name: string; arena: string; text: string }
export const CHAPTERS: Chapter[] = [
  { name: 'Garage', arena: 'classic', text: 'Three open pockets in the rim. Aim for them.' },
  { name: 'Arcade', arena: 'bumpers', text: 'Bumpers kick everything that touches them.' },
  { name: 'Ice rink', arena: 'ice', text: 'Nothing slows down on its own.' },
  { name: 'Scrapyard', arena: 'scrap', text: 'The rim is full of spikes.' },
  { name: 'Storm drain', arena: 'drain', text: 'The water carries you round.' },
  { name: 'Rooftop', arena: 'roof', text: 'Low rim. One good shove is enough.' },
  { name: 'Foundry', arena: 'foundry', text: 'Stay out of the red hot middle.' },
  { name: 'The final', arena: 'cup', text: 'The bowl leans, and there are five pockets.' },
]
// name, weapon, armor, tip, core, chips, frame, skin, emblem, trail, aura
type Row = [string, string, string, string, string, string, string, string, string, string, string, string]
const ROWS: Row[] = [
  ['Benny', 'sword', 'plate', 'ball', 'over', '', '', 'trio', 'lime', 'star', 'none', 'none'],
  ['Pickle', 'venom', 'fin', 'orbit', 'second', '', '', 'rounder', 'moss', 'snake', 'green', 'none'],
  ['Dot', 'daggers', 'dart', 'flat', 'over', 'hollow', '', 'sawtooth', 'bubblegum', 'arrow', 'white', 'none'],
  ['Uncle Ray', 'hammer', 'tread', 'wide', 'quake', 'lead', '', 'hexa', 'brickred', 'bull', 'none', 'none'],
  ['Skipper', 'bow', 'fin', 'dodger', 'guard', 'opener', '', 'quad', 'teal', 'arrow', 'blue', 'none'],
  ['Mechanic Mo', 'saws', 'turtle', 'hunter', 'guard', 'burr', 'lead', 'gearw', 'gunmetal', 'skull', 'smoke', 'ringr'],

  ['Tilt', 'glove', 'bumper', 'spring', 'over', 'rail', 'paint', 'petal', 'race', 'star', 'candy', 'none'],
  ['High Score', 'dice', 'coil', 'zigzag', 'barrage', 'crit', '', 'star', 'zapper', 'bolt', 'pixels', 'none'],
  ['Plush', 'magnet', 'loop', 'ball', 'nova', 'gasket', '', 'rounder', 'mint', 'paw', 'bubbles', 'bubble'],
  ['Ms. Token', 'moons', 'raptor', 'orbit', 'vortex', 'swing', '', 'crown', 'taxi', 'eye', 'twinblue', 'none'],
  ['Joystick', 'jet', 'comet', 'rubber', 'blink', 'ramp', 'hollow', 'shuriken', 'cherry', 'flame', 'orange', 'none'],
  ['The Claw', 'slinger', 'maul', 'claw', 'tether', 'paint', 'ramp', 'talon', 'hotrod', 'fang', 'twinred', 'haloo'],

  ['Frosty', 'icicles', 'drum', 'point', 'freeze', 'gasket', '', 'hexa', 'sky', 'star', 'white', 'snow'],
  ['Zamboni', 'drill', 'brick', 'hunter', 'guard', 'lead', 'ramp', 'gearw', 'tangerine', 'arrow', 'none', 'none'],
  ['Slapshot', 'cannon', 'ram', 'slick', 'quake', 'paint', 'opener', 'quad', 'race', 'cross', 'red', 'ringr'],
  ['Penalty Box', 'mirror', 'cactus', 'wide', 'guard', 'burr', 'counter', 'rounder', 'whitetiger', 'skull', 'none', 'mist'],
  ['Triple Axel', 'axe', 'razor', 'spiral', 'over', 'last', 'crit', 'twin', 'frostbite', 'sword', 'twinblue', 'none'],
  ['Mammoth', 'anchor', 'bedrock', 'claw', 'giant', 'lead', 'cliff', 'crown', 'arctic', 'bull', 'coldfire', 'chillf'],

  ['Rusty', 'chakram', 'turbine', 'orbit', 'barrage', 'oil', '', 'sawtooth', 'copper', 'eye', 'orange', 'none'],
  ['Junkyard Dog', 'leech', 'raptor', 'hunter', 'phantom', 'straw', 'ramp', 'talon', 'desert', 'wolf', 'none', 'ringg'],
  ['Magpie', 'mines', 'spark', 'zigzag', 'blink', 'charged', 'hollow', 'wave', 'tar', 'wing', 'chalkt', 'none'],
  ['Crusher', 'flail', 'maul', 'claw', 'quake', 'paint', 'swing', 'hexa', 'gunmetal', 'bull', 'smoke', 'mist'],
  ['Tetanus', 'fangs', 'urchin', 'spring', 'toxic', 'burr', 'rail', 'shuriken', 'koi', 'scorpion', 'green', 'swamp'],
  ['Big Magnet', 'magnet', 'iron', 'wide', 'tether', 'lead', 'burr', 'gearw', 'carbon', 'atom', 'tyre', 'storm'],

  ['Drip', 'glue', 'boot', 'dodger', 'vortex', 'gasket', '', 'petal', 'slime', 'wave', 'bubbles', 'bubble'],
  ['Undertow', 'siphon', 'dynamo', 'orbit', 'vortex', 'charged', 'straw', 'wave', 'deepsea', 'shark', 'twinblue', 'ringb'],
  ['Sewer King', 'bats', 'flywheel', 'dodger', 'toxic', 'winder', 'deflect', 'crown', 'crocodile', 'crown', 'toxicfire', 'swamp'],
  ['Plunger', 'glove', 'ram', 'hunter', 'blink', 'paint', 'cliff', 'rounder', 'cherry', 'cross', 'red', 'none'],
  ['Eel', 'tesla', 'reactor', 'spiral', 'nova', 'amp', 'wire', 'twin', 'thunder', 'snake', 'lightning', 'storm'],
  ['The Current', 'harpoon', 'storm', 'slick', 'vortex', 'swing', 'tank', 'hurricane', 'bluefire', 'shark', 'coldfire', 'chillf'],

  ['Pigeon', 'fan', 'dart', 'zigzag', 'phantom', 'hollow', 'cliff', 'petal', 'chalk', 'wing', 'white', 'mist'],
  ['Gutter', 'whip', 'edge', 'lunge', 'blink', 'rhythm', 'swing', 'twin', 'raspberry', 'spider', 'purple', 'none'],
  ['Antenna', 'laser', 'vault', 'point', 'nova', 'oil', 'deflect', 'star', 'hornet', 'atom', 'twinred', 'ringr'],
  ['Chimney', 'torch', 'flywheel', 'hunter', 'quake', 'hot', 'gasket', 'quad', 'magma', 'flame', 'fire', 'embers'],
  ['Parkour', 'jet', 'mach', 'gear', 'meteor', 'rail', 'ramp', 'shuriken', 'sunset', 'arrow', 'fire', 'none'],
  ['Last Step', 'slinger', 'meteor', 'lunge', 'tether', 'cliff', 'paint', 'talon', 'bloodmoon', 'moon', 'lightning', 'thornsa'],

  ['Slag', 'bombs', 'titan', 'dodger', 'barrage', 'deflect', 'haul', 'hexa', 'magma', 'flame', 'smoke', 'embers'],
  ['Bellows', 'fan', 'quake', 'claw', 'quake', 'paint', 'wire', 'wave', 'copper', 'wave', 'orange', 'haloo'],
  ['Cinder', 'torch', 'war', 'lunge', 'over', 'rhythm', 'hot', 'wyvern', 'hotrod', 'phoenix', 'fire', 'blaze'],
  ['Ironclad', 'shield', 'vault', 'wide', 'giant', 'burr', 'counter', 'gearw', 'carbon', 'cross', 'none', 'ringw'],
  ['Quench', 'icicles', 'eternal', 'point', 'freeze', 'winder', 'haul', 'crown', 'frostbite', 'moon', 'coldfire', 'chillf'],
  ['Furnace', 'strike', 'hydra', 'gear', 'meteor', 'amp', 'spare', 'regalia', 'supernova', 'sun', 'blackfire', 'sunaura'],

  ['Shade', 'ghost', 'storm', 'zigzag', 'phantom', 'crit', 'swing', 'wyvern', 'obsidian', 'moon', 'voidt', 'voids'],
  ['Queen Bee', 'bats', 'lotus', 'spiral', 'clones', 'straw', 'deflect', 'hurricane', 'honey', 'crown', 'goldrush', 'haloo'],
  ['Singularity', 'hole', 'reactor', 'orbit', 'vortex', 'amp', 'tank', 'hurricane', 'galaxy', 'atom', 'voidt', 'planets'],
  ['Red Baron', 'scythe', 'dragon', 'lunge', 'blood', 'last', 'spare', 'wyvern', 'emperor', 'sword', 'blackfire', 'inferno'],
  ['Midnight', 'clock', 'eternal', 'claw', 'freeze', 'spare', 'gasket', 'regalia', 'oilslick', 'third', 'stardust', 'saturn'],
  ['The Champion', 'sword', 'hydra', 'gear', 'blood', 'cliff', 'spare', 'regalia', 'gold', 'dragon', 'rainbow', 'sunaura'],
]
export const STAGES = ROWS.length

/** Opponent n. How strong they are is measured, not guessed: scripts/foes.mjs. */
export function foeAt(n: number, k = STRENGTH[n] ?? 1): Foe {
  const r = ROWS[n], boss = n % 6 === 5, chapter = Math.floor(n / 6)
  const level = Math.min(10, Math.max(1, Math.round(0.8 + n * 0.2 + (boss ? 0.8 : 0))))
  const p = n / (STAGES - 1)
  return {
    name: r[0], skill: Math.min(1, 0.1 + 0.85 * Math.pow(p, 0.55) + (boss ? 0.08 : 0)), level, boss, chapter, n,
    l: {
      w: r[1], a: r[2], t: r[3], c: r[4], m: [r[5], r[6]], lv: Array(6).fill(level),
      look: { frame: r[7], skin: r[8], emblem: r[9], trail: r[10], aura: r[11] },
      up: { hp: (0.85 + 0.35 * p + (boss ? 0.15 : 0)) * k, atk: (0.85 + 0.25 * p) * Math.sqrt(k), kb: Math.pow(k, 0.4) },
    },
  }
}
