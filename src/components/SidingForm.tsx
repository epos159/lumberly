import { useState, useCallback, useEffect, useRef } from 'react'
import type { SidingInput, SidingWall, SidingOpening, SidingMaterial, WallShape } from '../sidingTypes'
import { DEFAULT_WASTE, wallNetArea } from '../utils/sidingCalculations'
import { OPENING_PRESETS, findOpeningPreset, parseOpeningCode } from '../utils/openingPresets'

interface SidingFormProps {
  onSubmit: (input: SidingInput) => void
}

const STORAGE_KEY = 'lumberly-siding-form-state'

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function defaultOpening(): SidingOpening {
  return { id: generateId(), label: '', widthFt: 0, heightFt: 0 }
}

function defaultWall(index: number): SidingWall {
  return {
    id: generateId(),
    label: `Wall ${index}`,
    shape: 'rectangle',
    lengthFt: 0,
    heightFt: 0,
    height1Ft: 0,
    height2Ft: 0,
    corners: 0,
    openings: [],
  }
}

function getDefaultState(): SidingInput {
  return {
    projectName: '',
    sidingType: 'vinyl',
    wasteFactorPct: DEFAULT_WASTE.vinyl,
    walls: [defaultWall(1)],
  }
}

function loadState(): SidingInput {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    if (s) {
      const parsed = JSON.parse(s) as Partial<SidingInput>
      const def = getDefaultState()
      return {
        ...def,
        ...parsed,
        walls: Array.isArray(parsed.walls) && parsed.walls.length > 0
          ? parsed.walls.map((w, i) => ({
              ...defaultWall(i + 1),
              ...w,
              id: w.id || generateId(),
              openings: Array.isArray(w.openings)
                ? w.openings.map((o) => ({ ...defaultOpening(), ...o, id: o.id || generateId() }))
                : [],
            }))
          : def.walls,
      }
    }
  } catch { /* ignore */ }
  return getDefaultState()
}

function OpeningRow({
  opening,
  onChange,
  onRemove,
}: {
  opening: SidingOpening
  onChange: (o: SidingOpening) => void
  onRemove: () => void
}) {
  function applyPlanCode(raw: string) {
    const preset = findOpeningPreset(raw) ?? parseOpeningCode(raw)
    if (!preset) return
    const widthFt = preset.widthFt + preset.widthIn / 12
    const heightFt = preset.heightFt + preset.heightIn / 12
    onChange({
      ...opening,
      label: opening.label || preset.code,
      widthFt: Math.round(widthFt * 100) / 100,
      heightFt: Math.round(heightFt * 100) / 100,
    })
  }

  return (
    <div className="siding-opening-row">
      <input
        type="text"
        value={opening.label}
        onChange={(e) => onChange({ ...opening, label: e.target.value })}
        placeholder="e.g. Front window"
        className="siding-opening-label"
      />
      <select
        className="opening-preset-select"
        value=""
        onChange={(e) => { if (e.target.value) applyPlanCode(e.target.value) }}
        aria-label="Plan code preset"
      >
        <option value="">Code…</option>
        <optgroup label="Doors">
          {OPENING_PRESETS.filter((p) => p.type === 'door').map((p) => (
            <option key={p.code} value={p.code}>{p.code}</option>
          ))}
        </optgroup>
        <optgroup label="Windows">
          {OPENING_PRESETS.filter((p) => p.type === 'window').map((p) => (
            <option key={p.code} value={p.code}>{p.code}</option>
          ))}
        </optgroup>
      </select>
      <div className="beta-input-row">
        <input
          type="number"
          min={0}
          step={0.1}
          value={opening.widthFt || ''}
          onChange={(e) => onChange({ ...opening, widthFt: parseFloat(e.target.value) || 0 })}
          placeholder="W"
          className="beta-number-input"
        />
        <span className="beta-unit-label">×</span>
        <input
          type="number"
          min={0}
          step={0.1}
          value={opening.heightFt || ''}
          onChange={(e) => onChange({ ...opening, heightFt: parseFloat(e.target.value) || 0 })}
          placeholder="H"
          className="beta-number-input"
        />
        <span className="beta-unit-label">ft</span>
      </div>
      <button type="button" className="btn-remove" onClick={onRemove} aria-label="Remove opening">×</button>
    </div>
  )
}

function WallCard({
  wall,
  canRemove,
  onChange,
  onRemove,
}: {
  wall: SidingWall
  canRemove: boolean
  onChange: (w: SidingWall) => void
  onRemove: () => void
}) {
  function updateOpening(updated: SidingOpening) {
    onChange({
      ...wall,
      openings: wall.openings.map((o) => (o.id === updated.id ? updated : o)),
    })
  }

  return (
    <div className="siding-wall-card">
      <div className="siding-wall-header">
        <input
          type="text"
          value={wall.label}
          onChange={(e) => onChange({ ...wall, label: e.target.value })}
          className="beta-zone-name-input"
          placeholder="Wall name"
        />
        {canRemove && (
          <button type="button" className="btn-remove" onClick={onRemove} aria-label="Remove wall">×</button>
        )}
      </div>

      <div className="field">
        <label>Shape</label>
        <select
          value={wall.shape}
          onChange={(e) => onChange({ ...wall, shape: e.target.value as WallShape })}
        >
          <option value="rectangle">Rectangle</option>
          <option value="gable">Gable (triangle)</option>
          <option value="trapezoid">Trapezoid (uneven)</option>
        </select>
      </div>

      <div className="siding-dim-row">
        {wall.shape === 'rectangle' && (
          <>
            <div className="field">
              <label>Length</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.lengthFt || ''}
                  onChange={(e) => onChange({ ...wall, lengthFt: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
            <div className="field">
              <label>Height</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.heightFt || ''}
                  onChange={(e) => onChange({ ...wall, heightFt: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
          </>
        )}
        {wall.shape === 'gable' && (
          <>
            <div className="field">
              <label>Base width</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.lengthFt || ''}
                  onChange={(e) => onChange({ ...wall, lengthFt: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
            <div className="field">
              <label>Peak height</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.heightFt || ''}
                  onChange={(e) => onChange({ ...wall, heightFt: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
              <span className="field-hint-inline">Height of triangle above rectangular wall</span>
            </div>
          </>
        )}
        {wall.shape === 'trapezoid' && (
          <>
            <div className="field">
              <label>Width</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.lengthFt || ''}
                  onChange={(e) => onChange({ ...wall, lengthFt: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
            <div className="field">
              <label>Short side</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.height1Ft || ''}
                  onChange={(e) => onChange({ ...wall, height1Ft: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
            <div className="field">
              <label>Tall side</label>
              <div className="beta-input-row">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={wall.height2Ft || ''}
                  onChange={(e) => onChange({ ...wall, height2Ft: parseFloat(e.target.value) || 0 })}
                  className="beta-number-input"
                />
                <span className="beta-unit-label">ft</span>
              </div>
            </div>
          </>
        )}
        <div className="field">
          <label>Outside corners</label>
          <input
            type="number"
            min={0}
            step={1}
            value={wall.corners || ''}
            onChange={(e) => onChange({ ...wall, corners: parseInt(e.target.value, 10) || 0 })}
            className="beta-number-input"
          />
        </div>
      </div>

      <div className="siding-openings-block">
        <div className="beta-story-label">Openings to deduct</div>
        {wall.openings.map((o) => (
          <OpeningRow
            key={o.id}
            opening={o}
            onChange={updateOpening}
            onRemove={() => onChange({ ...wall, openings: wall.openings.filter((x) => x.id !== o.id) })}
          />
        ))}
        <button
          type="button"
          className="btn-add"
          onClick={() => onChange({ ...wall, openings: [...wall.openings, defaultOpening()] })}
        >
          + Add opening
        </button>
      </div>

      <p className="siding-wall-net">
        Net area: <strong>{wallNetArea(wall).toFixed(1)} sq ft</strong>
      </p>
    </div>
  )
}

export default function SidingForm({ onSubmit }: SidingFormProps) {
  const initial = useRef(loadState()).current
  const [projectName, setProjectName] = useState(initial.projectName ?? '')
  const [sidingType, setSidingType] = useState<SidingMaterial>(initial.sidingType)
  const [wasteFactorPct, setWasteFactorPct] = useState(initial.wasteFactorPct)
  const [walls, setWalls] = useState<SidingWall[]>(initial.walls)
  const [validationError, setValidationError] = useState<string | null>(null)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const saveToStorage = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        projectName, sidingType, wasteFactorPct, walls,
      }))
    } catch { /* ignore */ }
  }, [projectName, sidingType, wasteFactorPct, walls])

  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(saveToStorage, 500)
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current) }
  }, [saveToStorage])

  function handleTypeChange(type: SidingMaterial) {
    setSidingType(type)
    setWasteFactorPct(DEFAULT_WASTE[type])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setValidationError(null)
    const valid = walls.some((w) => {
      if (w.shape === 'trapezoid') return w.lengthFt > 0 && (w.height1Ft > 0 || w.height2Ft > 0)
      return w.lengthFt > 0 && w.heightFt > 0
    })
    if (!valid) {
      setValidationError('Enter length and height for at least one wall.')
      return
    }
    onSubmit({
      projectName: projectName.trim() || undefined,
      sidingType,
      wasteFactorPct,
      walls,
    })
  }

  return (
    <form className="project-form" onSubmit={handleSubmit}>
      <fieldset className="form-section">
        <legend>Project</legend>
        <div className="field">
          <label htmlFor="siding-project-name">Project name</label>
          <input
            id="siding-project-name"
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. Smith re-side, Garage addition"
            className="project-name-input"
          />
        </div>
      </fieldset>

      {validationError && (
        <div className="validation-error" role="alert">{validationError}</div>
      )}

      <fieldset className="form-section">
        <legend>Siding type</legend>
        <div className="siding-type-row">
          <button
            type="button"
            className={`siding-type-btn ${sidingType === 'vinyl' ? 'active' : ''}`}
            onClick={() => handleTypeChange('vinyl')}
          >
            Vinyl
          </button>
          <button
            type="button"
            className={`siding-type-btn ${sidingType === 'hardie' ? 'active' : ''}`}
            onClick={() => handleTypeChange('hardie')}
          >
            Fiber cement / Hardie
          </button>
        </div>
        <div className="field" style={{ marginTop: '0.75rem' }}>
          <label>Waste factor</label>
          <select
            value={wasteFactorPct}
            onChange={(e) => setWasteFactorPct(parseInt(e.target.value, 10))}
          >
            <option value={5}>5%</option>
            <option value={10}>10% (vinyl default)</option>
            <option value={15}>15% (Hardie default)</option>
            <option value={20}>20%</option>
          </select>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Walls</legend>
        <p className="field-hint">
          Enter each wall face you will cover. Deduct doors and windows per wall.
          Gable = triangle above the rectangular wall; enter rectangle as a separate wall if needed.
        </p>
        {walls.map((wall) => (
          <WallCard
            key={wall.id}
            wall={wall}
            canRemove={walls.length > 1}
            onChange={(updated) => setWalls((ws) => ws.map((w) => (w.id === updated.id ? updated : w)))}
            onRemove={() => setWalls((ws) => ws.filter((w) => w.id !== wall.id))}
          />
        ))}
        <button
          type="button"
          className="btn-add"
          onClick={() => setWalls((ws) => [...ws, defaultWall(ws.length + 1)])}
        >
          + Add wall
        </button>
      </fieldset>

      <div className="beta-submit-bar">
        <button type="submit" className="btn-submit">Generate siding takeoff</button>
      </div>
    </form>
  )
}
