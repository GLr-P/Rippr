// Looks only: nothing in here changes a fight.
type R = 0 | 1 | 2 | 3

/** One wing of the outline as [share of the wing, radius], repeated n times. Radius 1 is the body's edge. */
export interface Frame { name: string; r: R; n: number; wing: [number, number][]; sharp?: boolean; holes?: number }
export const FRAMES: Record<string, Frame> = {
  trio: { name: 'Trio', r: 0, n: 3, wing: [[0, 0.76], [0.12, 0.9], [0.3, 1], [0.7, 0.98], [0.86, 0.86], [0.93, 0.74]] },
  quad: { name: 'Quad', r: 0, n: 4, wing: [[0, 0.8], [0.2, 1], [0.7, 0.97], [0.85, 0.8]] },
  rounder: { name: 'Rounder', r: 0, n: 2, wing: [[0, 0.9], [0.1, 0.97], [0.9, 0.97], [0.96, 0.9]] },
  sawtooth: { name: 'Sawtooth', r: 0, n: 9, wing: [[0, 0.82], [0.75, 1], [0.99, 0.82]], sharp: true },
  hexa: { name: 'Hexnut', r: 0, n: 6, wing: [[0, 1], [0.5, 0.88]], sharp: true },
  gearw: { name: 'Cog', r: 1, n: 8, wing: [[0, 0.84], [0.18, 0.84], [0.24, 1], [0.66, 1], [0.72, 0.84]], sharp: true },
  star: { name: 'Five Star', r: 1, n: 5, wing: [[0, 1], [0.5, 0.68]], sharp: true },
  shuriken: { name: 'Shuriken', r: 1, n: 4, wing: [[0, 1], [0.12, 0.8], [0.45, 0.68], [0.8, 0.74]], sharp: true },
  petal: { name: 'Petals', r: 1, n: 6, wing: [[0, 0.76], [0.25, 0.95], [0.5, 1], [0.75, 0.95]] },
  twin: { name: 'Twin Fang', r: 1, n: 2, wing: [[0, 0.7], [0.08, 0.82], [0.35, 1], [0.6, 0.96], [0.72, 0.8], [0.9, 0.72]] },
  wave: { name: 'Breaker', r: 2, n: 5, wing: [[0, 0.78], [0.35, 0.86], [0.7, 1], [0.8, 0.98], [0.84, 0.8]] },
  talon: { name: 'Talon', r: 2, n: 3, wing: [[0, 0.68], [0.4, 0.86], [0.78, 1.02], [0.8, 0.9], [0.9, 0.72]], sharp: true },
  crown: { name: 'Crown', r: 2, n: 7, wing: [[0, 1], [0.3, 0.84], [0.5, 0.92], [0.7, 0.84]], sharp: true },
  hurricane: { name: 'Hurricane', r: 3, n: 6, wing: [[0, 0.7], [0.5, 0.88], [0.92, 1.02], [0.96, 0.84]], sharp: true, holes: 6 },
  wyvern: { name: 'Wyvern', r: 3, n: 2, wing: [[0, 0.68], [0.16, 0.92], [0.24, 0.84], [0.4, 1], [0.48, 0.88], [0.66, 1.02], [0.7, 0.8], [0.86, 0.7]], sharp: true, holes: 2 },
  regalia: { name: 'Regalia', r: 3, n: 4, wing: [[0, 1.02], [0.1, 0.86], [0.32, 0.78], [0.5, 0.92], [0.68, 0.78], [0.9, 0.86]], sharp: true, holes: 4 },
}

export type Pattern = 'none' | 'split' | 'stripes' | 'flames' | 'camo' | 'dots' | 'marble' | 'hex' | 'checker' | 'scales' | 'bolts' | 'tiger' | 'stars' | 'circuit' | 'cracks' | 'drip' | 'rings' | 'brush'
export type Finish = 'gloss' | 'matte' | 'metal' | 'pearl' | 'chrome'
/** a: main plastic, b: pattern, c: inner disc, m: metal ring. */
export interface Skin { name: string; r: R; a: string; b: string; c: string; m: string; p: Pattern; f: Finish }
const S = (name: string, r: R, a: string, b: string, c: string, m: string, p: Pattern = 'none', f: Finish = 'gloss'): Skin => ({ name, r, a, b, c, m, p, f })
export const SKINS: Record<string, Skin> = {
  cobalt: S('Cobalt', 0, '#1246c8', '#ffffff', '#e8ecf2', '#b9bfc8'),
  cherry: S('Cherry', 0, '#d4121f', '#ffffff', '#1a1b1f', '#b9bfc8'),
  lime: S('Lime', 0, '#6cc21a', '#0f3d12', '#14331a', '#b9bfc8'),
  taxi: S('Taxi', 0, '#ffbe0a', '#17181b', '#17181b', '#9ba1aa', 'checker'),
  tangerine: S('Tangerine', 0, '#ff6b0f', '#ffffff', '#ffffff', '#b9bfc8', 'split'),
  grape: S('Grape', 0, '#6a21c4', '#ffd23b', '#2a0d52', '#b9bfc8'),
  bubblegum: S('Bubblegum', 0, '#ff5fa8', '#ffffff', '#ffffff', '#c7ccd4', 'dots'),
  chalk: S('Chalk', 0, '#f1f1ec', '#d4121f', '#d4121f', '#9ba1aa', 'stripes'),
  tar: S('Tar', 0, '#1b1c20', '#e33020', '#e33020', '#7d838c', 'none', 'matte'),
  teal: S('Lagoon', 0, '#0a9b97', '#ffe08a', '#073f45', '#b9bfc8', 'split'),
  brickred: S('Brick', 0, '#9c3b22', '#e8d5be', '#3c1a12', '#8d8a85', 'checker', 'matte'),
  sky: S('Sky', 0, '#39a7f0', '#ffffff', '#ffffff', '#c7ccd4', 'dots'),
  moss: S('Moss', 0, '#4b6b2a', '#2b3d1a', '#c8b98a', '#7d7a70', 'camo', 'matte'),
  desert: S('Desert', 0, '#c9a368', '#7c5a34', '#3d3222', '#7d7a70', 'camo', 'matte'),

  hotrod: S('Hot Rod', 1, '#15161a', '#ff5a0a', '#ffb20a', '#c7ccd4', 'flames'),
  bluefire: S('Blue Fire', 1, '#0c1636', '#2aa5ff', '#dff3ff', '#c7ccd4', 'flames'),
  tiger: S('Tiger', 1, '#ff8a12', '#17120e', '#fff3dc', '#8d9299', 'tiger'),
  whitetiger: S('White Tiger', 1, '#f3f4f6', '#1a1c22', '#39a7f0', '#c7ccd4', 'tiger'),
  zapper: S('Zapper', 1, '#ffd60a', '#1b1c20', '#1b1c20', '#c7ccd4', 'bolts'),
  arctic: S('Arctic Camo', 1, '#e9eef2', '#93a7b5', '#33434f', '#aab3bb', 'camo'),
  crocodile: S('Crocodile', 1, '#1f7a34', '#0f4a1e', '#e9d34a', '#8d9299', 'scales'),
  koi: S('Koi', 1, '#f6f3ea', '#f0461c', '#17181b', '#c7ccd4', 'marble'),
  hornet: S('Hornet', 1, '#ffc40a', '#141414', '#141414', '#6e737b', 'stripes'),
  honey: S('Honeycomb', 1, '#f2a20c', '#8a4a06', '#5a2d04', '#c9a24a', 'hex'),
  mint: S('Mint Chip', 1, '#8fe3c0', '#4a2b1c', '#4a2b1c', '#c7ccd4', 'dots'),
  denim: S('Denim', 1, '#34558f', '#c98a3a', '#c98a3a', '#b98a4a', 'stripes', 'matte'),
  slime: S('Slime', 1, '#17181b', '#7dff1f', '#7dff1f', '#6e737b', 'drip'),
  raspberry: S('Raspberry', 1, '#c4125e', '#5d0530', '#ffd1e4', '#c7ccd4', 'scales'),
  race: S('Race Day', 1, '#ffffff', '#1246c8', '#d4121f', '#8d9299', 'stripes'),
  gunmetal: S('Gunmetal', 1, '#4c525b', '#7f8791', '#ff6b0f', '#a5abb3', 'brush', 'metal'),
  copper: S('Copper', 1, '#b5622c', '#e29b62', '#2b1a10', '#d8854a', 'brush', 'metal'),

  galaxy: S('Galaxy', 2, '#1a0f45', '#e7d8ff', '#ff5fd0', '#a99bd6', 'stars', 'pearl'),
  magma: S('Magma', 2, '#1c1412', '#ff4a0a', '#ffb52a', '#5a4a44', 'cracks', 'matte'),
  frostbite: S('Frostbite', 2, '#d8f2ff', '#4cb8f0', '#0f4d84', '#dff3ff', 'cracks', 'pearl'),
  circuit: S('Circuit', 2, '#06382a', '#37f0a0', '#0a0f0d', '#c9a24a', 'circuit'),
  royal: S('Royal', 2, '#3b0f7a', '#f2c23a', '#f2c23a', '#f2c23a', 'scales', 'pearl'),
  sakura: S('Sakura', 2, '#ffd7e4', '#e0467c', '#7a1f3d', '#e8b7a0', 'marble', 'pearl'),
  venomskin: S('Venom', 2, '#120d1c', '#9b2cff', '#7dff1f', '#6e737b', 'drip'),
  carbon: S('Carbon', 2, '#202227', '#3b3f47', '#e5202b', '#565b64', 'checker', 'metal'),
  jade: S('Jade', 2, '#0f8f63', '#baf0d3', '#f2c23a', '#f2c23a', 'marble', 'pearl'),
  bloodmoon: S('Blood Moon', 2, '#5a0612', '#ff2a3c', '#0d0709', '#7d3038', 'rings', 'metal'),
  sunset: S('Sunset', 2, '#ff7a2a', '#a3186f', '#ffe08a', '#ffcf6e', 'split', 'pearl'),
  thunder: S('Thunderhead', 2, '#2d3546', '#ffe93b', '#ffe93b', '#a5abb3', 'bolts', 'metal'),

  gold: S('Solid Gold', 3, '#e8ae1c', '#fff0a8', '#fff0a8', '#ffd34d', 'brush', 'chrome'),
  mirror: S('Mirror Finish', 3, '#d6dbe2', '#ffffff', '#1b1c20', '#f1f4f8', 'none', 'chrome'),
  obsidian: S('Obsidian', 3, '#0b0b10', '#8f2bff', '#8f2bff', '#2c2c36', 'cracks', 'chrome'),
  oilslick: S('Oil Slick', 3, '#17323f', '#ff3fae', '#38ffd8', '#6fd3ff', 'marble', 'chrome'),
  supernova: S('Supernova', 3, '#ff2f1f', '#fff04a', '#ffffff', '#ffd34d', 'stars', 'pearl'),
  emperor: S('Emperor', 3, '#7a0712', '#ffcf3a', '#ffcf3a', '#ffcf3a', 'scales', 'chrome'),
  deepsea: S('Deep Sea', 3, '#032a4d', '#17f0ff', '#17f0ff', '#2f8fb0', 'rings', 'chrome'),
}

export interface Emblem { name: string; r: R }
export const EMBLEMS: Record<string, Emblem> = {
  bolt: { name: 'Bolt', r: 0 }, star: { name: 'Star', r: 0 }, flame: { name: 'Flame', r: 0 }, wave: { name: 'Wave', r: 0 }, fang: { name: 'Fangs', r: 0 }, eye: { name: 'Eye', r: 0 }, arrow: { name: 'Arrows', r: 0 }, cross: { name: 'Cross', r: 0 },
  skull: { name: 'Skull', r: 1 }, crown: { name: 'Crown', r: 1 }, snake: { name: 'Snake', r: 1 }, paw: { name: 'Paw', r: 1 }, moon: { name: 'Moon', r: 1 }, sun: { name: 'Sun', r: 1 }, sword: { name: 'Swords', r: 1 }, wing: { name: 'Wings', r: 1 }, shark: { name: 'Shark', r: 1 }, bull: { name: 'Bull', r: 1 },
  dragon: { name: 'Dragon', r: 2 }, wolf: { name: 'Wolf', r: 2 }, scorpion: { name: 'Scorpion', r: 2 }, spider: { name: 'Spider', r: 2 }, atom: { name: 'Atom', r: 2 },
  phoenix: { name: 'Phoenix', r: 3 }, infinity: { name: 'Endless', r: 3 }, third: { name: 'Third Eye', r: 3 },
}

export type TrailKind = 'ribbon' | 'double' | 'dashes' | 'dots' | 'flames' | 'bolts' | 'smoke' | 'squares' | 'stars' | 'rainbow'
export interface Trail { name: string; r: R; k: TrailKind; a: string; b: string }
const T = (name: string, r: R, k: TrailKind, a: string, b: string): Trail => ({ name, r, k, a, b })
export const TRAILS: Record<string, Trail> = {
  none: T('No trail', 0, 'ribbon', '#ffffff', '#ffffff'),
  white: T('White Streak', 0, 'ribbon', '#ffffff', '#cfd6df'), red: T('Red Streak', 0, 'ribbon', '#ff2a2a', '#8a0010'), blue: T('Blue Streak', 0, 'ribbon', '#2f8bff', '#0a2a8a'), green: T('Green Streak', 0, 'ribbon', '#4be02a', '#0f5a16'), orange: T('Orange Streak', 0, 'ribbon', '#ff8a1a', '#9a2a00'), purple: T('Purple Streak', 0, 'ribbon', '#a040ff', '#3a0a80'),
  chalkt: T('Chalk Marks', 1, 'dashes', '#ffffff', '#ffffff'), tyre: T('Tyre Tracks', 1, 'double', '#1a1a1c', '#1a1a1c'), smoke: T('Burnout', 1, 'smoke', '#d8dade', '#7a7d84'), bubbles: T('Bubbles', 1, 'dots', '#8fe6ff', '#ffffff'), candy: T('Candy Cane', 1, 'dashes', '#ff2a4a', '#ffffff'), pixels: T('Pixels', 1, 'squares', '#38ff8a', '#0a9a4a'), twinred: T('Twin Red', 1, 'double', '#ff2a2a', '#ff9a2a'), twinblue: T('Twin Blue', 1, 'double', '#2fd0ff', '#2f5bff'),
  fire: T('Wildfire', 2, 'flames', '#ffb21a', '#ff2a0a'), coldfire: T('Cold Fire', 2, 'flames', '#a8f0ff', '#1a6aff'), lightning: T('Lightning', 2, 'bolts', '#fff36a', '#ffffff'), stardust: T('Stardust', 2, 'stars', '#ffe27a', '#ff7ae0'), toxicfire: T('Toxic Fire', 2, 'flames', '#d8ff4a', '#2aa80a'), petals: T('Petal Fall', 2, 'dots', '#ff9ac8', '#ffe0ee'),
  rainbow: T('Rainbow', 3, 'rainbow', '#ff2a2a', '#2f8bff'), voidt: T('Void Bolts', 3, 'bolts', '#b04aff', '#ff4ad8'), goldrush: T('Gold Rush', 3, 'stars', '#ffd34d', '#fff6c8'), blackfire: T('Black Fire', 3, 'flames', '#ff2a5a', '#14060c'),
}

export type AuraKind = 'ring' | 'flames' | 'bolts' | 'orbs' | 'snow' | 'smoke' | 'spikes' | 'petals' | 'bubbles' | 'halo'
export interface Aura { name: string; r: R; k: AuraKind; a: string; b: string }
const A = (name: string, r: R, k: AuraKind, a: string, b: string): Aura => ({ name, r, k, a, b })
export const AURAS: Record<string, Aura> = {
  none: A('No aura', 0, 'ring', '#ffffff', '#ffffff'),
  ringw: A('White Ring', 0, 'ring', '#ffffff', '#cfd6df'), ringr: A('Red Ring', 0, 'ring', '#ff3a3a', '#ff9a5a'), ringb: A('Blue Ring', 0, 'ring', '#3a8bff', '#8ae0ff'), ringg: A('Green Ring', 0, 'ring', '#4be02a', '#d0ff7a'),
  haloo: A('Amber Halo', 1, 'halo', '#ffb21a', '#fff0b0'), halop: A('Pink Halo', 1, 'halo', '#ff5fb8', '#ffd7ec'), mist: A('Mist', 1, 'smoke', '#e6edf4', '#a9b6c4'), bubble: A('Fizz', 1, 'bubbles', '#8fe6ff', '#ffffff'), snow: A('Flurry', 1, 'snow', '#ffffff', '#bfe4f2'), embers: A('Embers', 1, 'bubbles', '#ff7a1a', '#ffd34d'),
  blaze: A('Blaze', 2, 'flames', '#ff9a1a', '#ff2a0a'), chillf: A('Cold Blaze', 2, 'flames', '#a8f0ff', '#1a6aff'), storm: A('Storm', 2, 'bolts', '#fff36a', '#ffffff'), planets: A('Little Planets', 2, 'orbs', '#ffb25a', '#5ab0ff'), thornsa: A('Dark Spikes', 2, 'spikes', '#7a2bd0', '#1a0a2a'), blossom: A('Blossom', 2, 'petals', '#ff9ac8', '#ffe0ee'), swamp: A('Swamp Gas', 2, 'smoke', '#9be03a', '#2a5a10'),
  inferno: A('Black Inferno', 3, 'flames', '#ff2a5a', '#14060c'), voids: A('Void Storm', 3, 'bolts', '#b04aff', '#ff4ad8'), sunaura: A('Sunburst', 3, 'spikes', '#ffd34d', '#ff7a0a'), saturn: A('Saturn', 3, 'halo', '#ffcf6e', '#b04aff'), jewels: A('Crown Jewels', 3, 'orbs', '#ff2a4a', '#2affb0'),
}
