import type { FramingSpacing, JoistDirection, RoofConfig, Opening } from './types'

export interface BetaRoom {
  id: string
  name?: string
  lengthFt: number
  lengthIn: number
  widthFt: number
  widthIn: number
  partitionWalls: 0 | 1 | 2 | 3
}

/** Measured interior partition — use for closets, bath walls, single shared walls, etc. */
export interface BetaInteriorWallRun {
  id: string
  name?: string
  lf: number
}

export type BetaInteriorMode = 'measured' | 'rooms'

export interface BetaStory {
  /** Floor/subfloor area in square feet (measured from plan) */
  areaSqFt: number
  /** New exterior wall lineal feet (walls you are building, not tie-in sides) */
  exteriorWallLf: number
  /** Ceiling height in feet for this story */
  ceilingHeightFt: number
  /** Interior rooms — quick estimate from L×W + partition count */
  rooms: BetaRoom[]
  /** Measured interior wall runs (LF from plan) */
  interiorWalls: BetaInteriorWallRun[]
  /** How interior partitions are entered — one method per floor */
  interiorMode: BetaInteriorMode
  /** Doors & windows on this floor */
  openings: Opening[]
  /** 2nd floor only: when false, inherits 1st-floor area and exterior LF */
  differentSize?: boolean
  /** Optional: derive floor area from rectangle L×W */
  useFootprintForArea?: boolean
  footprintLengthFt?: number
  footprintLengthIn?: number
  footprintWidthFt?: number
  footprintWidthIn?: number
}

export interface BetaZone {
  id: string
  name: string
  tieInLf: number
  firstFloor: BetaStory
  hasSecondFloor?: boolean
  secondFloor?: BetaStory
}

export interface BetaInput {
  projectName?: string
  zones: BetaZone[]
  floorSpacing: FramingSpacing
  wallSpacing: FramingSpacing
  roofSpacing: FramingSpacing
  joistDirection: JoistDirection
  roof: RoofConfig
  wasteFactorPct: number
  ptRimJoistAtGrade: boolean
}
