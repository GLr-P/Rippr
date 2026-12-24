/** Bowls. k is how steep, lip how hard it is to fly over the rim. */
export interface Arena {
  name: string; text: string
  R: number; k: number; fric: number; lip: number
  pockets: number; pocketW?: number; pocketTurn?: number
  posts?: [number, number, number][]
  swirl?: number; tilt?: number; spikes?: number; hot?: number
  color: string; rim: string; floor: string
}
const base = { R: 8, k: 3.06, fric: 1, lip: 19.3, pockets: 0 }
export const ARENAS: Record<string, Arena> = {
  classic: { ...base, name: 'Garage bowl', text: 'A plain bowl with three open pockets.', pockets: 3, pocketW: 0.26, color: '#2b5fc4', rim: '#e9edf2', floor: '#8d9298' },
  bumpers: { ...base, name: 'Pinball bowl', text: 'Three bumpers kick anything that touches them.', posts: [[0, -3.8, 0.5], [3.29, 1.9, 0.5], [-3.29, 1.9, 0.5]], color: '#b3224f', rim: '#ffd21f', floor: '#3b2350' },
  ice: { ...base, name: 'Ice bowl', text: 'Slippery. Nothing slows down on its own.', fric: 0.3, k: 2.58, lip: 23.4, pockets: 3, pocketW: 0.16, color: '#bfe4f2', rim: '#ffffff', floor: '#6fa9c9' },
  scrap: { ...base, name: 'Scrap bowl', text: 'Spikes line the rim. Touching it hurts.', spikes: 3, lip: 19.5, color: '#8a5a34', rim: '#3a3d42', floor: '#5b4a3c' },
  drain: { ...base, name: 'Storm drain', text: 'Water swirls round and carries you with it.', swirl: 5.5, lip: 20.2, pockets: 2, pocketW: 0.3, color: '#1d7a72', rim: '#aab4b2', floor: '#33403f' },
  roof: { ...base, name: 'Rooftop bowl', text: 'Shallow, with a low rim. Ring-outs everywhere.', k: 2.16, lip: 16.5, color: '#e0662a', rim: '#f4f1ea', floor: '#4a5a70' },
  foundry: { ...base, name: 'Foundry bowl', text: 'The middle is red hot. Don’t sit in it.', hot: 1.85, k: 2.70, pockets: 3, pocketW: 0.2, color: '#4a4d55', rim: '#c9812e', floor: '#2b2320' },
  cup: { ...base, name: 'Final bowl', text: 'It leans from side to side, with five pockets.', tilt: 3, lip: 20.2, pockets: 5, pocketW: 0.17, color: '#17181c', rim: '#e8b93c', floor: '#7c1a24' },
}
