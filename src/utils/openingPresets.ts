import type { OpeningType } from '../types'

export interface OpeningPreset {
  code: string
  label: string
  type: OpeningType
  widthFt: number
  widthIn: number
  heightFt: number
  heightIn: number
}

/** Common plan tags (WWHH: width then height, feet + inches per digit pair) */
export const OPENING_PRESETS: OpeningPreset[] = [
  { code: '3068', label: '3068 — 3′0″ × 6′8″ door', type: 'door', widthFt: 3, widthIn: 0, heightFt: 6, heightIn: 8 },
  { code: '2868', label: '2868 — 2′8″ × 6′8″ door', type: 'door', widthFt: 2, widthIn: 8, heightFt: 6, heightIn: 8 },
  { code: '2668', label: '2668 — 2′6″ × 6′8″ door', type: 'door', widthFt: 2, widthIn: 6, heightFt: 6, heightIn: 8 },
  { code: '2468', label: '2468 — 2′4″ × 6′8″ door', type: 'door', widthFt: 2, widthIn: 4, heightFt: 6, heightIn: 8 },
  { code: '2268', label: '2268 — 2′2″ × 6′8″ door', type: 'door', widthFt: 2, widthIn: 2, heightFt: 6, heightIn: 8 },
  { code: '3080', label: '3080 — 3′0″ × 8′0″ door', type: 'door', widthFt: 3, widthIn: 0, heightFt: 8, heightIn: 0 },
  { code: '2860', label: '2860 — 2′8″ × 6′0″ door', type: 'door', widthFt: 2, widthIn: 8, heightFt: 6, heightIn: 0 },
  { code: '3040', label: '3040 — 3′0″ × 4′0″ window', type: 'window', widthFt: 3, widthIn: 0, heightFt: 4, heightIn: 0 },
  { code: '2840', label: '2840 — 2′8″ × 4′0″ window', type: 'window', widthFt: 2, widthIn: 8, heightFt: 4, heightIn: 0 },
  { code: '2640', label: '2640 — 2′6″ × 4′0″ window', type: 'window', widthFt: 2, widthIn: 6, heightFt: 4, heightIn: 0 },
  { code: '2440', label: '2440 — 2′4″ × 4′0″ window', type: 'window', widthFt: 2, widthIn: 4, heightFt: 4, heightIn: 0 },
  { code: '3046', label: '3046 — 3′0″ × 4′6″ window', type: 'window', widthFt: 3, widthIn: 0, heightFt: 4, heightIn: 6 },
  { code: '2846', label: '2846 — 2′8″ × 4′6″ window', type: 'window', widthFt: 2, widthIn: 8, heightFt: 4, heightIn: 6 },
  { code: '3640', label: '3640 — 3′6″ × 4′0″ window', type: 'window', widthFt: 3, widthIn: 6, heightFt: 4, heightIn: 0 },
  { code: '4840', label: '4840 — 4′8″ × 4′0″ window', type: 'window', widthFt: 4, widthIn: 8, heightFt: 4, heightIn: 0 },
]

/** Parse a 4-digit plan tag (e.g. 3068, 2840DH) into rough opening dimensions */
export function parseOpeningCode(raw: string): Omit<OpeningPreset, 'label'> | null {
  const digits = raw.replace(/\D/g, '')
  if (digits.length !== 4) return null

  const w = parseInt(digits.slice(0, 2), 10)
  const h = parseInt(digits.slice(2, 4), 10)
  if (Number.isNaN(w) || Number.isNaN(h)) return null

  const widthFt = Math.floor(w / 10)
  const widthIn = w % 10
  const heightFt = Math.floor(h / 10)
  const heightIn = h % 10

  const type: OpeningType = h === 68 || h === 80 || h === 60 ? 'door' : 'window'

  return {
    code: digits,
    type,
    widthFt,
    widthIn,
    heightFt,
    heightIn,
  }
}

export function findOpeningPreset(code: string): OpeningPreset | undefined {
  const normalized = code.replace(/\D/g, '')
  return OPENING_PRESETS.find((p) => p.code === normalized)
}
