import type { BetaInput, BetaStory, BetaRoom, BetaInteriorWallRun } from '../betaTypes'
import type { FramingSpacing, MaterialItem, Opening } from '../types'
import { IRC_NOTE, ftIn, ridgeFor, sizeCeilingJoist, sizeFloorJoist, sizeHeader, sizeRafter } from './ircSizing'

function toInches(ft: number): number {
  return ft * 12
}

function toFeet(inches: number): number {
  return inches / 12
}

function ceilLinFt(ft: number): number {
  return Math.ceil(ft)
}

function roomLengthFt(room: BetaRoom): number {
  return room.lengthFt + room.lengthIn / 12
}

function roomWidthFt(room: BetaRoom): number {
  return room.widthFt + room.widthIn / 12
}

function partitionLinealFt(room: BetaRoom): number {
  const lengthFt = roomLengthFt(room)
  const widthFt = roomWidthFt(room)
  if (room.partitionWalls === 0) return 0
  if (room.partitionWalls === 1) return Math.min(lengthFt, widthFt)
  if (room.partitionWalls === 2) return lengthFt + widthFt
  return 2 * Math.min(lengthFt, widthFt) + Math.max(lengthFt, widthFt)
}

/** Resolve 2nd-floor dimensions when inheriting from 1st floor */
export function effectiveStory(story: BetaStory, firstFloor?: BetaStory): BetaStory {
  if (firstFloor && story.differentSize === false) {
    return {
      ...story,
      areaSqFt: firstFloor.areaSqFt,
      exteriorWallLf: firstFloor.exteriorWallLf,
      useFootprintForArea: firstFloor.useFootprintForArea,
      footprintLengthFt: firstFloor.footprintLengthFt,
      footprintLengthIn: firstFloor.footprintLengthIn,
      footprintWidthFt: firstFloor.footprintWidthFt,
      footprintWidthIn: firstFloor.footprintWidthIn,
    }
  }
  return story
}

/**
 * Best rectangle for joist/rafter layout from what the user entered.
 * spanFt = distance the joists (and rafters) cover; runFt = length of the wall they're spaced along.
 *  1. Footprint L×W entered → use it; joists span the shorter side.
 *  2. Addition (tie-in LF > 0) → tie-in wall is the run; depth out from the house = area ÷ tie-in.
 *  3. Standalone → solve L + W = perimeter ÷ 2 and L × W = area; joists span the shorter side.
 */
export function joistLayout(story: BetaStory, tieInLf: number): { spanFt: number; runFt: number } {
  const area = story.areaSqFt
  if (area <= 0) return { spanFt: 0, runFt: 0 }

  if (story.useFootprintForArea) {
    const l = (story.footprintLengthFt ?? 0) + (story.footprintLengthIn ?? 0) / 12
    const w = (story.footprintWidthFt ?? 0) + (story.footprintWidthIn ?? 0) / 12
    if (l > 0 && w > 0) return { spanFt: Math.min(l, w), runFt: Math.max(l, w) }
  }

  if (tieInLf > 0) {
    return { spanFt: area / tieInLf, runFt: tieInLf }
  }

  const halfPerimeter = story.exteriorWallLf / 2
  const disc = halfPerimeter * halfPerimeter - 4 * area
  if (halfPerimeter <= 0 || disc < 0) {
    // Perimeter too short for this area (or missing): assume a square
    const side = Math.sqrt(area)
    return { spanFt: side, runFt: side }
  }
  const root = Math.sqrt(disc)
  return { spanFt: (halfPerimeter - root) / 2, runFt: (halfPerimeter + root) / 2 }
}

function storyPartitionItems(
  rooms: BetaRoom[],
  ceilingHeightFt: number,
  label: string,
  wallSpacingIn: number,
  isSecond: boolean,
): MaterialItem[] {
  const items: MaterialItem[] = []
  const sharedLinealFt = rooms
    .filter((r) => r.partitionWalls === 1 || r.partitionWalls === 2)
    .reduce((sum, r) => sum + partitionLinealFt(r), 0)
  const enclosedLinealFt = rooms
    .filter((r) => r.partitionWalls === 3)
    .reduce((sum, r) => sum + partitionLinealFt(r), 0)
  const totalPartitionLinealFt = sharedLinealFt / 2 + enclosedLinealFt
  if (totalPartitionLinealFt <= 0) return items

  const prefix = isSecond ? `${label} 2nd floor ` : `${label} `
  const studCount = Math.ceil((totalPartitionLinealFt * 12) / wallSpacingIn) + 4
  items.push({
    description: `2x4 x ${ceilingHeightFt}' ${prefix}partition studs (rooms)`,
    quantity: studCount,
    unit: 'pcs',
    notes: `${wallSpacingIn}" OC, from room layout`,
    zone: isSecond ? 'second-floor' : 'walls',
  })
  items.push({
    description: `2x4 x 8' ${prefix}partition plates (rooms)`,
    quantity: Math.ceil((totalPartitionLinealFt * 3) / 8),
    unit: 'pcs',
    notes: 'Double top plate',
    zone: isSecond ? 'second-floor' : 'walls',
  })
  return items
}

function storyMeasuredInteriorItems(
  walls: BetaInteriorWallRun[],
  ceilingHeightFt: number,
  label: string,
  wallSpacingIn: number,
  isSecond: boolean,
): MaterialItem[] {
  const items: MaterialItem[] = []
  const totalLf = walls.filter((w) => w.lf > 0).reduce((sum, w) => sum + w.lf, 0)
  if (totalLf <= 0) return items

  const prefix = isSecond ? `${label} 2nd floor ` : `${label} `
  const studCount = Math.ceil((totalLf * 12) / wallSpacingIn) + 4
  const wallNames = walls
    .filter((w) => w.lf > 0)
    .map((w) => (w.name ? `${w.name} (${w.lf} LF)` : `${w.lf} LF`))
    .join('; ')

  items.push({
    description: `2x4 x ${ceilingHeightFt}' ${prefix}partition studs (measured)`,
    quantity: studCount,
    unit: 'pcs',
    notes: `${wallSpacingIn}" OC — ${wallNames}`,
    zone: isSecond ? 'second-floor' : 'walls',
  })
  items.push({
    description: `2x4 x 8' ${prefix}partition plates (measured)`,
    quantity: Math.ceil((totalLf * 3) / 8),
    unit: 'pcs',
    notes: 'Double top plate',
    zone: isSecond ? 'second-floor' : 'walls',
  })
  return items
}

function storyOpeningItems(
  openings: Opening[],
  label: string,
  wallSpacingIn: number,
  isSecond: boolean,
  buildingWidthFt: number,
  floorAbove: boolean,
): MaterialItem[] {
  const items: MaterialItem[] = []
  const floorPrefix = isSecond ? `${label} 2nd floor ` : `${label} `

  for (const opening of openings) {
    const qty = opening.quantity || 1
    const openingWidthIn = opening.widthFt * 12 + opening.widthIn
    // Header sized per IRC Table R602.7(1) for the rough opening (~2" wider than the unit)
    const hdr = sizeHeader((openingWidthIn + 2) / 12, buildingWidthFt, floorAbove)
    const plies = hdr.size.startsWith('3-') ? 3 : 2
    const headerLength = openingWidthIn + 2 + 3 * hdr.jacksPerEnd
    const dimStr = `${opening.widthFt}'${opening.widthIn}" × ${opening.heightFt}'${opening.heightIn}"`
    const qtyLabel = qty > 1 ? `${qty}× ` : ''
    const hdrNote = !hdr.ok
      ? ` Over the IRC table max for 3-2x12 (${ftIn(hdr.maxSpanFt)})—use an engineered (LVL) header.`
      : hdr.upsized
        ? ` Upsized for a ${ftIn((openingWidthIn + 2) / 12)} opening (2-2x12 max ${ftIn(sizeHeader(0, buildingWidthFt, floorAbove).maxSpanFt)}).`
        : ''
    items.push({
      description: `${floorPrefix}${qtyLabel}${opening.type} ${dimStr} – ${hdr.size} header`,
      quantity: plies * qty,
      unit: 'pcs',
      notes: `${plies === 3 ? 'Three' : 'Two'} 2x12s, ${headerLength}" long, ~${ftIn(buildingWidthFt)} building width${floorAbove ? ', floor above' : ''}.${hdrNote}`,
      zone: isSecond ? 'second-floor' : 'walls',
    })
    const jacks = 2 * hdr.jacksPerEnd
    items.push({
      description: `  King studs (2) + Jack studs (${jacks})`,
      quantity: (2 + jacks) * qty,
      unit: 'pcs',
      notes: hdr.jacksPerEnd > 1 ? `${hdr.jacksPerEnd} jack studs each end (IRC R602.7)` : undefined,
      zone: isSecond ? 'second-floor' : 'walls',
    })
    const sillHeightIn = (opening.sillHeightFt ?? 0) * 12 + (opening.sillHeightIn ?? 0)
    if (sillHeightIn > 0) {
      const cripplesBelow = Math.ceil(openingWidthIn / wallSpacingIn) + 1
      items.push({
        description: `  Cripple studs below sill`,
        quantity: cripplesBelow * qty,
        unit: 'pcs',
        notes: `Sill ${opening.sillHeightFt ?? 0}'${opening.sillHeightIn ?? 0}" from floor`,
        zone: isSecond ? 'second-floor' : 'walls',
      })
    }
  }
  return items
}

function storyFloorItems(
  story: BetaStory,
  tieInLf: number,
  label: string,
  floorSpacingIn: number,
  wasteFactor: number,
  ptRim: boolean,
  isSecond: boolean,
): MaterialItem[] {
  const items: MaterialItem[] = []
  const { areaSqFt, exteriorWallLf } = story

  const perimeterTotal = exteriorWallLf + tieInLf
  const { spanFt: avgSpanFt, runFt: avgRunFt } = joistLayout(story, tieInLf)

  const spanIn = toInches(avgSpanFt)
  const runIn = toInches(avgRunFt)

  const numJoists = runIn > 0 ? Math.ceil(runIn / floorSpacingIn) + 1 : 0
  const joistLengthFt = Math.ceil(toFeet(spanIn + 6) / 2) * 2 || 10

  // 2021 IRC Table R502.3.1(2): 2x10 minimum, upsized when the span needs it
  const fj = sizeFloorJoist(avgSpanFt, floorSpacingIn as FramingSpacing)
  const spanWarning = !fj.ok
    ? ` Span ~${ftIn(avgSpanFt)} is over the IRC max for 2x12 (${ftIn(fj.maxSpanFt)}) at ${floorSpacingIn}" OC—use closer spacing, a mid-span beam, or engineered joists (I-joist/LVL).`
    : fj.upsized
      ? ` Upsized to ${fj.size} for a ~${ftIn(avgSpanFt)} span (IRC max ${ftIn(fj.maxSpanFt)}).`
      : ''

  const prefix = isSecond ? `${label} 2nd floor ` : `${label} `

  items.push({
    description: `${fj.size} x ${joistLengthFt}' ${prefix}floor joists`,
    quantity: numJoists,
    unit: 'pcs',
    notes: `${floorSpacingIn}" OC, ~${ftIn(avgSpanFt)} span, measured area ${areaSqFt} sq ft.${spanWarning} ${IRC_NOTE}`.trim(),
    zone: isSecond ? 'second-floor' : 'floor',
  })

  const rimLf = ceilLinFt(exteriorWallLf)
  items.push({
    description: `${fj.size} ${ptRim ? 'PT ' : ''}${prefix}rim joist`,
    quantity: rimLf,
    unit: 'lin ft',
    notes: ptRim ? 'Pressure-treated, at grade' : `${exteriorWallLf.toFixed(1)} LF new exterior`,
    zone: isSecond ? 'second-floor' : 'floor',
  })

  if (!isSecond) {
    items.push({
      description: '2x6 PT sill plate',
      quantity: ceilLinFt(perimeterTotal),
      unit: 'lin ft',
      notes: `Exterior ${exteriorWallLf.toFixed(1)} LF + tie-in ${tieInLf.toFixed(1)} LF`,
      zone: 'floor',
    })
  }

  const numSheets = Math.ceil((areaSqFt * wasteFactor) / 32)
  items.push({
    description: `4x8 OSB/plywood ${prefix}subfloor`,
    quantity: numSheets,
    unit: 'sheets',
    notes: `3/4" T&G, ${areaSqFt} sq ft measured, ~${Math.round((wasteFactor - 1) * 100)}% waste`,
    zone: isSecond ? 'second-floor' : 'floor',
  })

  return items
}

function storyWallItems(
  story: BetaStory,
  label: string,
  wallSpacingIn: number,
  wasteFactor: number,
  isSecond: boolean,
): MaterialItem[] {
  const items: MaterialItem[] = []
  const { exteriorWallLf, ceilingHeightFt } = story
  const prefix = isSecond ? `${label} 2nd floor ` : `${label} `

  const studCount = Math.ceil(toInches(exteriorWallLf) / wallSpacingIn) + 4
  items.push({
    description: `2x6 x ${ceilingHeightFt}' ${prefix}exterior wall studs`,
    quantity: studCount,
    unit: 'pcs',
    notes: `${wallSpacingIn}" OC, ${exteriorWallLf.toFixed(1)} LF exterior`,
    zone: 'walls',
  })

  items.push({
    description: `2x6 x 8' ${prefix}exterior top & bottom plates`,
    quantity: Math.ceil((exteriorWallLf * 3) / 8),
    unit: 'pcs',
    notes: 'Double top plate',
    zone: 'walls',
  })

  const wallAreaSqFt = exteriorWallLf * ceilingHeightFt
  const wallSheets = Math.ceil((wallAreaSqFt * wasteFactor) / 32)
  items.push({
    description: `4x8 OSB/plywood ${prefix}exterior wall sheathing`,
    quantity: wallSheets,
    unit: 'sheets',
    notes: `7/16"–1/2", ${exteriorWallLf.toFixed(1)} LF × ${ceilingHeightFt}', ~${Math.round((wasteFactor - 1) * 100)}% waste`,
    zone: 'walls',
  })

  return items
}

function processStory(
  story: BetaStory,
  tieInLf: number,
  label: string,
  floorSpacingIn: number,
  wallSpacingIn: number,
  wasteFactor: number,
  ptRim: boolean,
  isSecond: boolean,
  floorAbove: boolean,
): MaterialItem[] {
  const materials: MaterialItem[] = []
  materials.push(...storyFloorItems(story, tieInLf, label, floorSpacingIn, wasteFactor, ptRim, isSecond))
  materials.push(...storyWallItems(story, label, wallSpacingIn, wasteFactor, isSecond))
  if (story.interiorMode === 'measured') {
    materials.push(...storyMeasuredInteriorItems(story.interiorWalls, story.ceilingHeightFt, label, wallSpacingIn, isSecond))
  } else {
    materials.push(...storyPartitionItems(story.rooms, story.ceilingHeightFt, label, wallSpacingIn, isSecond))
  }
  // Roof is assumed to span the same way as the floor joists
  const buildingWidthFt = joistLayout(story, tieInLf).spanFt
  materials.push(...storyOpeningItems(story.openings, label, wallSpacingIn, isSecond, buildingWidthFt, floorAbove))
  return materials
}

export function calculateBetaTakeoff(input: BetaInput): MaterialItem[] {
  const materials: MaterialItem[] = []

  const floorSpacingIn = input.floorSpacing
  const wallSpacingIn = input.wallSpacing
  const wasteFactor = 1 + input.wasteFactorPct / 100
  const ptRim = input.ptRimJoistAtGrade

  for (const zone of input.zones) {
    const label = input.zones.length > 1 ? zone.name : ''

    const first = zone.firstFloor
    materials.push(...processStory(first, zone.tieInLf, label, floorSpacingIn, wallSpacingIn, wasteFactor, ptRim, false, zone.hasSecondFloor === true && !!zone.secondFloor))

    if (zone.hasSecondFloor && zone.secondFloor) {
      const second = effectiveStory(zone.secondFloor, first)
      // Pass the tie-in so 2nd-floor joists lay out like the 1st floor (sill/PT items are 1st floor only)
      materials.push(...processStory(second, zone.tieInLf, label, floorSpacingIn, wallSpacingIn, wasteFactor, false, true, false))
    }
  }

  if (input.roof?.includeRoof) {
    const roof = input.roof
    const primaryZone = input.zones[0]
    if (primaryZone) {
      const story = primaryZone.firstFloor
      const { spanFt: avgSpanFt, runFt: avgRunFt } = joistLayout(story, primaryZone.tieInLf)

      const pitchMultiplier: Record<number, number> = {
        3: Math.sqrt(1 + (3 / 12) ** 2),
        4: Math.sqrt(1 + (4 / 12) ** 2),
        5: Math.sqrt(1 + (5 / 12) ** 2),
        6: Math.sqrt(1 + (6 / 12) ** 2),
      }
      const mult = pitchMultiplier[roof.pitch] ?? 1.083
      const overhangFt = roof.overhang / 12

      let rafterRunFt: number
      let rafterCount: number

      if (roof.roofType === 'gable') {
        rafterRunFt = avgSpanFt / 2 + overhangFt
        const rafterSpaces = Math.ceil(toInches(avgRunFt) / input.roofSpacing)
        rafterCount = (rafterSpaces + 1) * 2
      } else {
        rafterRunFt = avgSpanFt + overhangFt
        const rafterSpaces = Math.ceil(toInches(avgRunFt) / input.roofSpacing)
        rafterCount = rafterSpaces + 1
      }

      const rafterLengthFt = rafterRunFt * mult
      const rafterLengthOrder = Math.ceil(rafterLengthFt / 2) * 2 || 10
      const rafterHalfSpan = roof.roofType === 'gable' ? avgSpanFt / 2 : avgSpanFt
      const rf = sizeRafter(rafterHalfSpan, input.roofSpacing, roof.rafterSize)
      const rafterWarning = !rf.ok
        ? `. ~${ftIn(rafterHalfSpan)} span is over the IRC max for 2x12 (${ftIn(rf.maxSpanFt)})—use closer spacing, a structural ridge, or trusses`
        : rf.upsized
          ? `. Upsized from ${roof.rafterSize} for a ~${ftIn(rafterHalfSpan)} span (IRC max ${ftIn(rf.maxSpanFt)})`
          : ''

      materials.push({
        description: `${rf.size} x ${rafterLengthOrder}' rafters`,
        quantity: rafterCount,
        unit: 'pcs',
        notes: `${roof.roofType}, ${roof.pitch}/12, ${input.roofSpacing}" OC${rafterWarning}. ${IRC_NOTE}`,
        zone: 'ceiling',
      })

      if (roof.roofType === 'gable' && roof.ridgeBoard) {
        const ridgeSize = ridgeFor(rf.size)
        materials.push({
          description: `${ridgeSize} ridge board`,
          quantity: Math.ceil(avgRunFt),
          unit: 'lin ft',
          zone: 'ceiling',
        })
      }

      const roofAreaSqFt = roof.roofType === 'gable'
        ? 2 * rafterLengthFt * avgRunFt
        : rafterLengthFt * avgRunFt
      const roofSheets = Math.ceil((roofAreaSqFt * wasteFactor) / 32)
      materials.push({
        description: '4x8 roof sheathing (OSB/plywood)',
        quantity: roofSheets,
        unit: 'sheets',
        notes: `~${input.wasteFactorPct}% waste`,
        zone: 'ceiling',
      })

      if (roof.ceilingType === 'flat') {
        const joistCount = Math.ceil(toInches(avgRunFt) / input.roofSpacing) + 1
        const joistLengthOrder = Math.ceil(avgSpanFt / 2) * 2 || 10
        const cj = sizeCeilingJoist(avgSpanFt, input.roofSpacing, rafterHalfSpan * (roof.pitch / 12))
        const cjNote = !cj.ok
          ? ` Over the IRC max for 2x10 (${ftIn(cj.maxSpanFt)})—add a bearing wall or beam at mid-span.`
          : cj.upsized
            ? ` Upsized for a ~${ftIn(avgSpanFt)} span (IRC max ${ftIn(cj.maxSpanFt)}).`
            : ''
        materials.push({
          description: `${cj.size} x ${joistLengthOrder}' ceiling joists`,
          quantity: joistCount,
          unit: 'pcs',
          notes: `${input.roofSpacing}" OC, flat ceiling, attic ${cj.limitedStorage ? 'with limited storage' : 'without storage'}.${cjNote}`,
          zone: 'ceiling',
        })
      }
    }
  }

  return materials
}
