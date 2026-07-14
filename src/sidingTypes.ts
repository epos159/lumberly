export type SidingMaterial = 'vinyl' | 'hardie'
export type WallShape = 'rectangle' | 'gable' | 'trapezoid'

export interface SidingOpening {
  id: string
  label: string
  widthFt: number
  heightFt: number
}

export interface SidingWall {
  id: string
  label: string
  shape: WallShape
  /** Rectangle width / gable base / trapezoid width (ft) */
  lengthFt: number
  /** Rectangle wall height / gable peak height above wall (ft) */
  heightFt: number
  /** Trapezoid shorter side height (ft) */
  height1Ft: number
  /** Trapezoid taller side height (ft) */
  height2Ft: number
  /** Outside corners on this wall face */
  corners: number
  openings: SidingOpening[]
}

export interface SidingInput {
  projectName?: string
  sidingType: SidingMaterial
  wasteFactorPct: number
  walls: SidingWall[]
}

export interface SidingTotals {
  grossArea: number
  openingsArea: number
  netArea: number
  wasteArea: number
  totalArea: number
  squares: number
  cornerCount: number
  jChannelLF: number
  sidingType: SidingMaterial
  wasteFactorPct: number
}
