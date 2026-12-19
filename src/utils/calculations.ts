import type { ProjectInput, MaterialItem, Room } from '../types'
import { IRC_NOTE, ftIn, ridgeFor, sizeCeilingJoist, sizeFloorJoist, sizeHeader, sizeRafter } from './ircSizing'

/**
 * Convert feet and inches to total inches
 */
function toInches(ft: number, inch: number): number {
  return ft * 12 + inch
}

/**
 * Convert inches to feet (decimal)
 */
function toFeet(inches: number): number {
  return inches / 12
}

/**
 * Estimate partition wall lineal feet for a room
 * 0 = none, 1 = one wall (shorter dim), 2 = corner (L+W) shared with other rooms,
 * 3 = three walls enclosing room (e.g. bathroom); fourth side existing
 */
function partitionLinealFt(room: Room): number {
  const lengthFt = room.lengthFt + room.lengthIn / 12
  const widthFt = room.widthFt + room.widthIn / 12
  if (room.partitionWalls === 0) return 0
  if (room.partitionWalls === 1) return Math.min(lengthFt, widthFt)
  if (room.partitionWalls === 2) return lengthFt + widthFt
  // 3 walls: two of one dimension, one of the other (one side existing)
  return 2 * Math.min(lengthFt, widthFt) + Math.max(lengthFt, widthFt)
}

/**
 * Multi-room framing takeoff
 * Exterior walls 2x6, partition walls 2x4
 */
export function calculateTakeoff(input: ProjectInput): MaterialItem[] {
  const materials: MaterialItem[] = []
  const lengthIn = toInches(input.overallLengthFt, input.overallLengthIn)
  const widthIn = toInches(input.overallWidthFt, input.overallWidthIn)
  const lengthFt = toFeet(lengthIn)
  const widthFt = toFeet(widthIn)
  const areaSqFt = lengthFt * widthFt
  const perimeterFt = input.isAddition
    ? input.tieInDirection === 'length'
      ? lengthFt + 2 * widthFt
      : 2 * lengthFt + widthFt
    : 2 * (lengthFt + widthFt)

  const joistsAlongWidth = input.joistDirection === 'along-width'
  const spanIn = joistsAlongWidth ? lengthIn : widthIn
  const runIn = joistsAlongWidth ? widthIn : lengthIn

  const floorSpacing = input.floorSpacing ?? 16
  const wallSpacing = input.wallSpacing ?? 16
  const roofSpacing = input.roofSpacing ?? 16

  const numJoists = Math.ceil(runIn / floorSpacing) + 1
  const joistLengthFt = Math.ceil(toFeet(spanIn + 6) / 2) * 2 || 10
  const hasSecondFloor = input.includeSecondFloor === true
  const floorSpanFt = toFeet(spanIn)

  // Size joists from the 2021 IRC table (2x10 minimum, upsized when the span needs it)
  const fj = sizeFloorJoist(floorSpanFt, floorSpacing)
  const floorSpanWarning = !fj.ok
    ? ` Span ${ftIn(floorSpanFt)} is over the IRC max for 2x12 (${ftIn(fj.maxSpanFt)}) at ${floorSpacing}" OC—use closer spacing, a mid-span beam, or engineered joists (I-joist/LVL).`
    : fj.upsized
      ? ` Upsized to ${fj.size} for a ${ftIn(floorSpanFt)} span (IRC max ${ftIn(fj.maxSpanFt)}).`
      : ''

  materials.push({
    description: `${fj.size} x ${joistLengthFt}' ${hasSecondFloor ? '1st floor ' : ''}floor joists`,
    quantity: numJoists,
    unit: 'pcs',
    notes: `${floorSpacing}" OC, ${ftIn(floorSpanFt)} span.${floorSpanWarning} ${IRC_NOTE}`.trim(),
    zone: 'floor',
  })

  // Rim/band joist - perimeter (PT when at grade)
  const ptRim = input.ptRimJoistAtGrade === true
  materials.push({
    description: `${fj.size} ${ptRim ? 'PT ' : ''}${hasSecondFloor ? '1st floor ' : ''}rim joist`,
    quantity: Math.ceil(perimeterFt),
    unit: 'lin ft',
    notes: ptRim ? 'Pressure-treated, at grade' : input.isAddition ? '3 walls (addition)' : undefined,
    zone: 'floor',
  })

  // PT sill plate - always on foundation
  materials.push({
    description: '2x6 PT sill plate',
    quantity: Math.ceil(perimeterFt),
    unit: 'lin ft',
    notes: 'Pressure-treated, full perimeter on foundation',
    zone: 'floor',
  })

  // Subfloor - 4x8 sheets
  const sheetArea = 32
  const wastePct = input.wasteFactorPct ?? 10
  const wasteFactor = 1 + wastePct / 100
  const numSheets = Math.ceil((areaSqFt * wasteFactor) / sheetArea)
  materials.push({
    description: `4x8 OSB/plywood ${hasSecondFloor ? '1st floor ' : ''}subfloor`,
    quantity: numSheets,
    unit: 'sheets',
    notes: `3/4" T&G, ~${wastePct}% waste`,
    zone: 'floor',
  })

  // Second floor framing
  if (hasSecondFloor) {
    materials.push({
      description: `${fj.size} x ${joistLengthFt}' 2nd floor joists`,
      quantity: numJoists,
      unit: 'pcs',
      notes: `${floorSpacing}" OC, ${ftIn(floorSpanFt)} span.${floorSpanWarning}`.trim(),
      zone: 'second-floor',
    })
    materials.push({
      description: `${fj.size} 2nd floor rim joist`,
      quantity: Math.ceil(perimeterFt),
      unit: 'lin ft',
      notes: input.isAddition ? '3 walls (addition)' : undefined,
      zone: 'second-floor',
    })
    materials.push({
      description: '4x8 OSB/plywood 2nd floor subfloor',
      quantity: numSheets,
      unit: 'sheets',
      notes: `3/4" T&G, ~${wastePct}% waste`,
      zone: 'second-floor',
    })
  }

  // Exterior walls (2x6) - double for 2-story
  const perimeterIn = perimeterFt * 12
  const exteriorStudCount = Math.ceil(perimeterIn / wallSpacing) + 4
  const exteriorStudMultiplier = hasSecondFloor ? 2 : 1
  const maxCeilingHeight = Math.max(
    ...input.rooms.map((r) => r.ceilingHeightFt),
    8
  )
  materials.push({
    description: `2x6 x ${maxCeilingHeight}' exterior wall studs`,
    quantity: exteriorStudCount * exteriorStudMultiplier,
    unit: 'pcs',
    notes: input.isAddition
      ? `${wallSpacing}" OC, ${hasSecondFloor ? '2 stories, 3 walls (addition)' : '3 walls (addition)'}`
      : `${wallSpacing}" OC, ${hasSecondFloor ? '2 stories' : 'perimeter'}`,
    zone: 'walls',
  })

  // Exterior plates (2x6, double top) - 6 courses for 2-story vs 3 for 1-story
  const exteriorPlateCourses = hasSecondFloor ? 6 : 3
  const exteriorPlateLinealFt = perimeterFt * exteriorPlateCourses
  // Wall sheathing - exterior walls only
  const wallAreaSqFt = perimeterFt * maxCeilingHeight * (hasSecondFloor ? 2 : 1)
  const wallSheets = Math.ceil((wallAreaSqFt * wasteFactor) / sheetArea)
  materials.push({
    description: `4x8 OSB/plywood exterior wall sheathing`,
    quantity: wallSheets,
    unit: 'sheets',
    notes: `7/16"–1/2", ~${wastePct}% waste, ${hasSecondFloor ? '2 stories' : '1 story'}`,
    zone: 'walls',
  })

  materials.push({
    description: `2x6 x 8' exterior top & bottom plates`,
    quantity: Math.ceil(exteriorPlateLinealFt / 8),
    unit: 'pcs',
    notes: input.isAddition ? `Double top plate, ${hasSecondFloor ? '2 stories, ' : ''}3 walls (addition)` : hasSecondFloor ? 'Double top plate, 2 stories' : 'Double top plate',
    zone: 'walls',
  })

  // Partition walls (2x4) - shared partitions (1,2) counted by 2 rooms so /2; 3-wall rooms (e.g. bathroom) count full lineal
  const sharedLinealFt = input.rooms
    .filter((r) => r.partitionWalls === 1 || r.partitionWalls === 2)
    .reduce((sum, r) => sum + partitionLinealFt(r), 0)
  const enclosedLinealFt = input.rooms
    .filter((r) => r.partitionWalls === 3)
    .reduce((sum, r) => sum + partitionLinealFt(r), 0)
  const totalPartitionLinealFt = sharedLinealFt / 2 + enclosedLinealFt
  if (totalPartitionLinealFt > 0) {
    const partitionStudCount = Math.ceil((totalPartitionLinealFt * 12) / wallSpacing) + 4
    const partitionMultiplier = hasSecondFloor ? 2 : 1
    materials.push({
      description: `2x4 x ${maxCeilingHeight}' partition wall studs`,
      quantity: partitionStudCount * partitionMultiplier,
      unit: 'pcs',
      notes: `${wallSpacing}" OC, interior partitions${hasSecondFloor ? ', 2 stories' : ''}`,
      zone: 'walls',
    })
    const partitionPlateCourses = hasSecondFloor ? 6 : 3
    const partitionPlateLinealFt = totalPartitionLinealFt * partitionPlateCourses
    materials.push({
      description: `2x4 x 8' partition top & bottom plates`,
      quantity: Math.ceil(partitionPlateLinealFt / 8),
      unit: 'pcs',
      notes: hasSecondFloor ? 'Double top plate, 2 stories' : 'Double top plate',
      zone: 'walls',
    })
  }

  // Building width for header sizing is measured perpendicular to the ridge (IRC R602.7 footnote c).
  // With no roof entered, assume the roof spans the same way as the floor joists.
  let headerBuildingWidthFt = floorSpanFt
  if (input.roof?.includeRoof) {
    const ridgeDir =
      input.roof.reverseGable === true
        ? (input.joistDirection === 'along-width' ? 'width' : 'length')
        : input.roof.ridgeDirection
    headerBuildingWidthFt = ridgeDir === 'length' ? widthFt : lengthFt
  }

  // Openings - headers sized per IRC Table R602.7(1) (2-2x12 minimum), king studs, jack studs, cripples, sill
  for (const opening of input.openings) {
    const qty = opening.quantity || 1
    const openingWidthIn = toInches(opening.widthFt, opening.widthIn)
    const sillHeightIn = toInches(opening.sillHeightFt ?? 0, opening.sillHeightIn ?? 0)
    // Header spans the rough opening (~2" wider than the door/window size)
    const hdr = sizeHeader((openingWidthIn + 2) / 12, headerBuildingWidthFt, hasSecondFloor)
    const plies = hdr.size.startsWith('3-') ? 3 : 2
    const headerLength = openingWidthIn + 2 + 3 * hdr.jacksPerEnd
    const dimStr = `${opening.widthFt}'${opening.widthIn}" × ${opening.heightFt}'${opening.heightIn}"`
    const qtyLabel = qty > 1 ? `${qty}× ` : ''
    const hdrNote = !hdr.ok
      ? ` Over the IRC table max for 3-2x12 (${ftIn(hdr.maxSpanFt)})—use an engineered (LVL) header.`
      : hdr.upsized
        ? ` Upsized for a ${ftIn((openingWidthIn + 2) / 12)} opening (2-2x12 max ${ftIn(sizeHeader(0, headerBuildingWidthFt, hasSecondFloor).maxSpanFt)}).`
        : ''
    materials.push({
      description: `${qtyLabel}${opening.type} opening ${dimStr} - ${hdr.size} header`,
      quantity: plies * qty,
      unit: 'pcs',
      notes: `${plies === 3 ? 'Three' : 'Two'} 2x12s, ${headerLength}" long, ${ftIn(headerBuildingWidthFt)} building width${hasSecondFloor ? ', floor above' : ''}.${hdrNote}`,
      zone: 'walls',
    })
    const jacks = 2 * hdr.jacksPerEnd
    materials.push({
      description: `  King studs (2) + Jack studs (${jacks})`,
      quantity: (2 + jacks) * qty,
      unit: 'pcs',
      notes: hdr.jacksPerEnd > 1 ? `${hdr.jacksPerEnd} jack studs each end (IRC R602.7)` : undefined,
      zone: 'walls',
    })
    if (sillHeightIn > 0) {
      const cripplesBelow = Math.ceil(openingWidthIn / wallSpacing) + 1
      const sillPlateLength = openingWidthIn + 6
      materials.push({
        description: `  Cripple studs below sill`,
        quantity: cripplesBelow * qty,
        unit: 'pcs',
        notes: `Sill ${opening.sillHeightFt ?? 0}'${opening.sillHeightIn ?? 0}" from floor`,
        zone: 'walls',
      })
      materials.push({
        description: `  2x4 sill plate`,
        quantity: Math.ceil(toFeet(sillPlateLength) * qty),
        unit: 'lin ft',
        zone: 'walls',
      })
    }
  }

  // Roof framing (stick-built)
  if (input.roof?.includeRoof) {
    const roof = input.roof
    // Reverse gable: rafters run perpendicular to floor joists
    const effectiveRidgeDirection =
      roof.reverseGable === true
        ? (input.joistDirection === 'along-width' ? 'width' : 'length')
        : roof.ridgeDirection
    const ridgeAlongLength = effectiveRidgeDirection === 'length'
    const spanDimFt = ridgeAlongLength ? widthFt : lengthFt
    const ridgeLengthFt = ridgeAlongLength ? lengthFt : widthFt
    const overhangFt = roof.overhang / 12

    const pitchMultiplier: Record<number, number> = {
      3: Math.sqrt(1 + (3 / 12) ** 2),
      4: Math.sqrt(1 + (4 / 12) ** 2),
      5: Math.sqrt(1 + (5 / 12) ** 2),
      6: Math.sqrt(1 + (6 / 12) ** 2),
    }
    const mult = pitchMultiplier[roof.pitch] ?? 1.083

    let rafterRunFt: number
    let rafterCount: number

    if (roof.roofType === 'gable') {
      const halfSpanFt = spanDimFt / 2
      rafterRunFt = halfSpanFt + overhangFt
      const rafterSpaces = Math.ceil((ridgeLengthFt * 12) / roofSpacing)
      rafterCount = (rafterSpaces + 1) * 2
    } else {
      rafterRunFt = spanDimFt + overhangFt
      const rafterSpaces = Math.ceil((ridgeLengthFt * 12) / roofSpacing)
      rafterCount = rafterSpaces + 1
    }

    const rafterLengthFt = rafterRunFt * mult
    const rafterLengthOrder = Math.ceil(rafterLengthFt / 2) * 2 || 10

    // Rafter span = horizontal distance wall to ridge (gable) or wall to wall (shed); IRC Table R802.4.1
    const rafterHalfSpanFt = roof.roofType === 'gable' ? spanDimFt / 2 : spanDimFt
    const rf = sizeRafter(rafterHalfSpanFt, roofSpacing, roof.rafterSize)
    const rafterSpanWarning = !rf.ok
      ? `. ${ftIn(rafterHalfSpanFt)} span is over the IRC max for 2x12 (${ftIn(rf.maxSpanFt)})—use closer spacing, a structural ridge, or trusses`
      : rf.upsized
        ? `. Upsized from ${roof.rafterSize} for a ${ftIn(rafterHalfSpanFt)} span (IRC max ${ftIn(rf.maxSpanFt)})`
        : ''

    materials.push({
      description: `${rf.size} x ${rafterLengthOrder}' rafters`,
      quantity: rafterCount,
      unit: 'pcs',
      notes: `${roof.roofType}, ${roof.pitch}/12, ${roofSpacing}" OC${roof.reverseGable ? ', reverse gable' : ''}${rafterSpanWarning}. ${IRC_NOTE}`.trim(),
      zone: 'ceiling',
    })

    if (roof.roofType === 'gable' && roof.ridgeBoard) {
      const ridgeSize = ridgeFor(rf.size)
      materials.push({
        description: `${ridgeSize} ridge board`,
        quantity: Math.ceil(ridgeLengthFt),
        unit: 'lin ft',
        zone: 'ceiling',
      })
    }

    const roofAreaSqFt =
      roof.roofType === 'gable'
        ? 2 * rafterLengthFt * ridgeLengthFt
        : rafterLengthFt * ridgeLengthFt
    const roofWastePct = input.wasteFactorPct ?? 10
    const roofWasteFactor = 1 + roofWastePct / 100
    const roofSheets = Math.ceil((roofAreaSqFt * roofWasteFactor) / 32)
    materials.push({
      description: '4x8 roof sheathing (OSB/plywood)',
      quantity: roofSheets,
      unit: 'sheets',
      notes: `~${roofWastePct}% waste`,
      zone: 'ceiling',
    })

    if (roof.ceilingType === 'flat') {
      const joistSpanFt = spanDimFt
      const joistCount = Math.ceil((ridgeLengthFt * 12) / roofSpacing) + 1
      const joistLengthOrder = Math.ceil(joistSpanFt / 2) * 2 || 10
      const roofRiseFt = rafterHalfSpanFt * (roof.pitch / 12)
      const cj = sizeCeilingJoist(joistSpanFt, roofSpacing, roofRiseFt)
      const cjNote = !cj.ok
        ? ` Over the IRC max for 2x10 (${ftIn(cj.maxSpanFt)})—add a bearing wall or beam at mid-span.`
        : cj.upsized
          ? ` Upsized for a ${ftIn(joistSpanFt)} span (IRC max ${ftIn(cj.maxSpanFt)}).`
          : ''
      materials.push({
        description: `${cj.size} x ${joistLengthOrder}' ceiling joists`,
        quantity: joistCount,
        unit: 'pcs',
        notes: `${roofSpacing}" OC, flat ceiling, attic ${cj.limitedStorage ? 'with limited storage' : 'without storage'}.${cjNote}`,
        zone: 'ceiling',
      })
    }
  }

  return materials
}
