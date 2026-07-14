import type { SidingInput, SidingWall, SidingTotals, SidingMaterial } from '../sidingTypes'
import type { MaterialItem } from '../types'

export const SIDING_TYPE_LABELS: Record<SidingMaterial, string> = {
  vinyl: 'Vinyl',
  hardie: 'Fiber cement / Hardie',
}

export const DEFAULT_WASTE: Record<SidingMaterial, number> = {
  vinyl: 10,
  hardie: 15,
}

function wallGrossArea(wall: SidingWall): number {
  if (wall.shape === 'gable') {
    return 0.5 * wall.lengthFt * wall.heightFt
  }
  if (wall.shape === 'trapezoid') {
    return wall.lengthFt * ((wall.height1Ft + wall.height2Ft) / 2)
  }
  return wall.lengthFt * wall.heightFt
}

function wallOpeningsArea(wall: SidingWall): number {
  return wall.openings.reduce((sum, o) => sum + o.widthFt * o.heightFt, 0)
}

function wallNetArea(wall: SidingWall): number {
  return Math.max(wallGrossArea(wall) - wallOpeningsArea(wall), 0)
}

export function calculateSidingTotals(input: SidingInput): SidingTotals {
  const walls = input.walls
  const grossArea = walls.reduce((s, w) => s + wallGrossArea(w), 0)
  const openingsArea = walls.reduce((s, w) => s + wallOpeningsArea(w), 0)
  const netArea = walls.reduce((s, w) => s + wallNetArea(w), 0)
  const wasteArea = netArea * (input.wasteFactorPct / 100)
  const totalArea = netArea + wasteArea
  const squares = totalArea / 100
  const cornerCount = walls.reduce((s, w) => s + (w.corners || 0), 0)

  const jChannelLF = walls.reduce((sum, w) => {
    return (
      sum +
      w.openings.reduce((s, o) => {
        if (o.widthFt <= 0 && o.heightFt <= 0) return s
        return s + 2 * (o.widthFt + o.heightFt)
      }, 0)
    )
  }, 0)

  return {
    grossArea,
    openingsArea,
    netArea,
    wasteArea,
    totalArea,
    squares,
    cornerCount,
    jChannelLF,
    sidingType: input.sidingType,
    wasteFactorPct: input.wasteFactorPct,
  }
}

/** Material-list rows for CSV / print — same shape as framing takeoff */
export function calculateSidingTakeoff(input: SidingInput): MaterialItem[] {
  const t = calculateSidingTotals(input)
  const label = SIDING_TYPE_LABELS[input.sidingType]
  const materials: MaterialItem[] = []

  materials.push({
    description: `${label} siding`,
    quantity: Math.ceil(t.squares * 100) / 100,
    unit: 'sq',
    notes: `${t.totalArea.toFixed(1)} sq ft with ${t.wasteFactorPct}% waste (net ${t.netArea.toFixed(1)} sq ft)`,
    zone: 'walls',
  })

  if (t.cornerCount > 0) {
    materials.push({
      description: 'Outside corner posts',
      quantity: t.cornerCount,
      unit: 'pcs',
      notes: 'Verify length against wall height',
      zone: 'walls',
    })
  }

  if (t.jChannelLF > 0) {
    materials.push({
      description: 'J-channel (around openings)',
      quantity: Math.ceil(t.jChannelLF * 10) / 10,
      unit: 'lin ft',
      notes: 'Perimeter of doors/windows',
      zone: 'walls',
    })
  }

  // Per-wall breakdown for estimator check
  for (const wall of input.walls) {
    const net = wallNetArea(wall)
    if (net <= 0 && wall.lengthFt <= 0) continue
    materials.push({
      description: `  ${wall.label || 'Wall'} — net area`,
      quantity: Math.round(net * 10) / 10,
      unit: 'sq ft',
      notes: `${wall.shape}; gross ${wallGrossArea(wall).toFixed(1)} − openings ${wallOpeningsArea(wall).toFixed(1)}`,
      zone: 'walls',
    })
  }

  return materials
}

export { wallNetArea, wallGrossArea }
