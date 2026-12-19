/**
 * Member sizing from the 2021 IRC (adopted by PA UCC effective Jan 1, 2026).
 *
 * Every span below is the SHORTEST of the four common species at No. 2 grade
 * (Douglas fir-larch, hem-fir, Southern pine, spruce-pine-fir), dead load 10 psf,
 * so the result is safe whichever of those the yard delivers. Southern pine #2 usually governs.
 * Roof tables assume 30 psf ground snow (IRC uses 30 for anything lower).
 *
 * Values are feet + inches / 12, copied from codes.iccsafe.org (2021 IRC).
 */

import type { FramingSpacing } from '../types'

export const IRC_NOTE = 'Sized per 2021 IRC (No. 2 lumber, 30 psf snow). Verify with your building official.'

const fi = (ft: number, inch: number) => ft + inch / 12

type SpanTable = Record<FramingSpacing, Record<string, number>>

/** Table R502.3.1(2): floor joists, 40 psf live, L/360 */
const FLOOR_JOISTS: SpanTable = {
  12: { '2x8': fi(13, 2), '2x10': fi(16, 2), '2x12': fi(19, 1) },
  16: { '2x8': fi(11, 10), '2x10': fi(14, 0), '2x12': fi(16, 6) },
  24: { '2x8': fi(9, 8), '2x10': fi(11, 5), '2x12': fi(13, 6) },
}

/** Tables R802.4.1(3) and (4): rafters, 30 psf ground snow (shorter of ceiling attached / not attached) */
const RAFTERS: SpanTable = {
  12: { '2x6': fi(12, 7), '2x8': fi(16, 4), '2x10': fi(19, 5), '2x12': fi(22, 10) },
  16: { '2x6': fi(11, 2), '2x8': fi(14, 2), '2x10': fi(16, 10), '2x12': fi(19, 10) },
  24: { '2x6': fi(9, 2), '2x8': fi(11, 7), '2x10': fi(13, 9), '2x12': fi(16, 2) },
}

/** Table R802.5.1(1): ceiling joists, attic without storage (10 psf) */
const CEILING_NO_STORAGE: SpanTable = {
  12: { '2x6': fi(18, 2), '2x8': fi(24, 0), '2x10': fi(26, 0) },
  16: { '2x6': fi(16, 6), '2x8': fi(21, 7), '2x10': fi(25, 7) },
  24: { '2x6': fi(13, 11), '2x8': fi(17, 7), '2x10': fi(20, 11) },
}

/** Table R802.5.1(2): ceiling joists, attic with limited storage (20 psf) */
const CEILING_LIMITED_STORAGE: SpanTable = {
  12: { '2x6': fi(13, 11), '2x8': fi(17, 7), '2x10': fi(20, 11) },
  16: { '2x6': fi(12, 0), '2x8': fi(15, 3), '2x10': fi(18, 1) },
  24: { '2x6': fi(9, 10), '2x8': fi(12, 6), '2x10': fi(14, 9) },
}

export interface SizeResult {
  size: string
  /** false = even the largest size in the table is too short; needs engineered lumber or a beam */
  ok: boolean
  /** true when the result is bigger than the starting size */
  upsized: boolean
  maxSpanFt: number
}

function pick(table: SpanTable, spacing: FramingSpacing, spanFt: number, minSize: string): SizeResult {
  const row = table[spacing] ?? table[16]
  const sizes = Object.keys(row)
  const start = Math.max(0, sizes.indexOf(minSize))
  for (let i = start; i < sizes.length; i++) {
    if (spanFt <= row[sizes[i]] + 1e-6) {
      return { size: sizes[i], ok: true, upsized: i > start, maxSpanFt: row[sizes[i]] }
    }
  }
  const last = sizes[sizes.length - 1]
  return { size: last, ok: false, upsized: sizes.length - 1 > start, maxSpanFt: row[last] }
}

export function sizeFloorJoist(spanFt: number, spacing: FramingSpacing, minSize = '2x10'): SizeResult {
  return pick(FLOOR_JOISTS, spacing, spanFt, minSize)
}

/** spanFt = horizontal projection from wall to ridge (half the building for a gable) */
export function sizeRafter(spanFt: number, spacing: FramingSpacing, minSize = '2x6'): SizeResult {
  return pick(RAFTERS, spacing, spanFt, minSize)
}

/**
 * Attic "limited storage" applies once there's 30"+ clear height under the rafters (IRC R802.5.1).
 * riseFt = height of the roof above the ceiling at its tallest point.
 */
export function sizeCeilingJoist(spanFt: number, spacing: FramingSpacing, riseFt: number, minSize = '2x6'): SizeResult & { limitedStorage: boolean } {
  const limitedStorage = riseFt * 12 - 12 > 30 // allow ~12" for rafter + joist depth
  const table = limitedStorage ? CEILING_LIMITED_STORAGE : CEILING_NO_STORAGE
  return { ...pick(table, spacing, spanFt, minSize), limitedStorage }
}

/** Ridge board must be at least as deep as the rafter's plumb cut (IRC R802.3) → one size up */
export function ridgeFor(rafterSize: string): string {
  const map: Record<string, string> = { '2x6': '2x8', '2x8': '2x10', '2x10': '2x12', '2x12': 'LVL' }
  return map[rafterSize] ?? '2x12'
}

// ---------- Headers: Table R602.7(1), exterior bearing walls, 30 psf ground snow ----------

/** [span, jacks per end] at building widths 12', 24', 36' */
type HeaderRow = [number, number, number, number, number, number]

const HEADER_SIZES = ['2-2x6', '2-2x8', '2-2x10', '2-2x12', '3-2x12'] as const

const HEADERS_ROOF_ONLY: Record<string, HeaderRow> = {
  '2-2x6': [fi(6, 0), 1, fi(4, 7), 1, fi(3, 10), 1],
  '2-2x8': [fi(7, 7), 1, fi(5, 9), 1, fi(4, 10), 2],
  '2-2x10': [fi(9, 0), 1, fi(6, 10), 2, fi(5, 9), 2],
  '2-2x12': [fi(10, 7), 2, fi(8, 1), 2, fi(6, 10), 2],
  '3-2x12': [fi(13, 2), 1, fi(10, 1), 2, fi(8, 6), 2],
}

/** Roof, ceiling and one clear-span floor (2-story: the 1st-floor headers carry the 2nd floor) */
const HEADERS_ONE_FLOOR: Record<string, HeaderRow> = {
  '2-2x6': [fi(4, 4), 1, fi(3, 4), 2, fi(2, 10), 2],
  '2-2x8': [fi(5, 6), 2, fi(4, 3), 2, fi(3, 7), 2],
  '2-2x10': [fi(6, 7), 2, fi(5, 0), 2, fi(4, 2), 2],
  '2-2x12': [fi(7, 9), 2, fi(5, 11), 2, fi(4, 11), 3],
  '3-2x12': [fi(9, 8), 2, fi(7, 5), 2, fi(6, 2), 2],
}

export interface HeaderResult {
  size: string
  jacksPerEnd: number
  ok: boolean
  upsized: boolean
  maxSpanFt: number
}

/** Interpolate between the 12/24/36 columns (allowed by footnote c). Jacks: the larger of the two columns. */
function headerCapacity(row: HeaderRow, widthFt: number): { span: number; jacks: number } | null {
  const w = Math.max(widthFt, 12)
  if (w > 36) return null
  const cols: Array<[number, number, number]> = [[12, row[0], row[1]], [24, row[2], row[3]], [36, row[4], row[5]]]
  for (let i = 0; i < 2; i++) {
    const [w0, s0, j0] = cols[i]
    const [w1, s1, j1] = cols[i + 1]
    if (w <= w1) {
      const t = (w - w0) / (w1 - w0)
      return { span: s0 + (s1 - s0) * t, jacks: t > 0 ? Math.max(j0, j1) : j0 }
    }
  }
  return null
}

/**
 * @param openingSpanFt rough opening width
 * @param buildingWidthFt measured perpendicular to the ridge
 * @param floorAbove true when a floor bears on this wall (1st story of a 2-story)
 */
export function sizeHeader(openingSpanFt: number, buildingWidthFt: number, floorAbove: boolean, minSize = '2-2x12'): HeaderResult {
  const table = floorAbove ? HEADERS_ONE_FLOOR : HEADERS_ROOF_ONLY
  const start = Math.max(0, HEADER_SIZES.indexOf(minSize as (typeof HEADER_SIZES)[number]))
  // Jack studs carry the header's end reaction, which depends on the opening and the load, not on
  // how deep the header is. Use the NJ of the smallest header the table allows for this opening,
  // so a deeper-than-needed header doesn't add jacks.
  let jacksForLoad: number | null = null
  for (const s of HEADER_SIZES) {
    const cap = headerCapacity(table[s], buildingWidthFt)
    if (cap && openingSpanFt <= cap.span + 1e-6) { jacksForLoad = cap.jacks; break }
  }
  for (let i = start; i < HEADER_SIZES.length; i++) {
    const cap = headerCapacity(table[HEADER_SIZES[i]], buildingWidthFt)
    if (cap && openingSpanFt <= cap.span + 1e-6) {
      return { size: HEADER_SIZES[i], jacksPerEnd: jacksForLoad ?? cap.jacks, ok: true, upsized: i > start, maxSpanFt: cap.span }
    }
  }
  const last = HEADER_SIZES[HEADER_SIZES.length - 1]
  const cap = headerCapacity(table[last], buildingWidthFt)
  return { size: last, jacksPerEnd: cap?.jacks ?? 2, ok: false, upsized: true, maxSpanFt: cap?.span ?? 0 }
}

export function ftIn(ft: number): string {
  const total = Math.round(ft * 12)
  return `${Math.floor(total / 12)}'${total % 12}"`
}
