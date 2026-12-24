// Messages between a player and an online room.
import type { Loadout } from './stats.ts'
import type { Packed } from './frame.ts'

export interface Seat { name: string; here: boolean; ready: boolean; build: Loadout }
export interface RoomView { t: 'room'; code: string; you: number; seats: (Seat | null)[]; even: boolean; arena: string; score: [number, number]; phase: 'lobby' | 'launch' | 'fight' | 'pause' }
export type ToServer =
  | { t: 'join'; token: string; name: string; build: Loadout } | { t: 'build'; name: string; build: Loadout } | { t: 'ready'; on: boolean } | { t: 'even'; on: boolean } | { t: 'arena'; id: string }
  | { t: 'launch'; a: number; p: number } | { t: 'dash'; x: number; y: number } | { t: 'special' } | { t: 'leave' } | { t: 'ping'; at: number }
export type ToClient =
  | RoomView | { t: 'start'; arena: string; loads: [Loadout, Loadout]; names: [string, string]; round: number; score: [number, number]; left: number }
  | { t: 'go' } | { t: 'f'; f: Packed } | { t: 'end'; winner: number; how: string; score: [number, number]; over: boolean } | { t: 'no'; why: string } | { t: 'pong'; at: number }
export const WINS = 2
