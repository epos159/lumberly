import { useState } from 'react'
import SidingForm from './components/SidingForm'
import MaterialList from './components/MaterialList'
import { calculateSidingTakeoff, calculateSidingTotals, SIDING_TYPE_LABELS } from './utils/sidingCalculations'
import type { SidingInput, SidingTotals } from './sidingTypes'
import type { MaterialItem } from './types'

export default function SidingApp() {
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [totals, setTotals] = useState<SidingTotals | null>(null)
  const [projectName, setProjectName] = useState<string | undefined>()

  function handleSubmit(input: SidingInput) {
    setMaterials(calculateSidingTakeoff(input))
    setTotals(calculateSidingTotals(input))
    setProjectName(input.projectName)
  }

  return (
    <div className="app">
      <header className="app-header">
        <img
          src="/lumberly.png"
          alt="Lumberly - Siding Takeoff"
          className="app-banner"
        />
        <h1>Siding Takeoff</h1>
        <p className="tagline">
          Quick squares and trim quantities for vinyl or fiber cement — so you can price
          siding without waiting on the yard&apos;s takeoff.
        </p>
      </header>

      <nav className="app-tool-nav" aria-label="Lumberly tools">
        <a href="/">Framing</a>
        <span className="app-tool-nav-sep">·</span>
        <a href="/siding" aria-current="page">Siding</a>
        <span className="app-tool-nav-sep">·</span>
        <a href="/beta">Advanced framing (beta)</a>
      </nav>

      <main className="app-main">
        <SidingForm onSubmit={handleSubmit} />

        {totals && (
          <section className="siding-summary" aria-label="Siding takeoff summary">
            <h2>Takeoff summary — {SIDING_TYPE_LABELS[totals.sidingType]}</h2>
            <div className="siding-summary-grid">
              <span>Gross wall area</span>
              <span>{totals.grossArea.toFixed(1)} sq ft</span>
              <span>Openings deducted</span>
              <span>− {totals.openingsArea.toFixed(1)} sq ft</span>
              <span>Net siding area</span>
              <span>{totals.netArea.toFixed(1)} sq ft</span>
              <span>Waste ({totals.wasteFactorPct}%)</span>
              <span>+ {totals.wasteArea.toFixed(1)} sq ft</span>
              <span className="siding-summary-total">Total to order</span>
              <span className="siding-summary-total">{totals.totalArea.toFixed(1)} sq ft</span>
              <span className="siding-summary-total">Squares</span>
              <span className="siding-summary-total siding-squares">{totals.squares.toFixed(2)} sq</span>
            </div>
            <div className="siding-summary-trim">
              <span>Outside corner posts</span>
              <span>{totals.cornerCount}</span>
              <span>J-channel (openings)</span>
              <span>{totals.jChannelLF.toFixed(1)} LF</span>
            </div>
            <p className="field-hint">
              Corner post length assumes wall height; verify starter strip, soffit, and fascia separately.
            </p>
          </section>
        )}

        {materials.length > 0 && (
          <MaterialList
            materials={materials}
            projectName={projectName}
            variant="siding"
          />
        )}
      </main>

      <footer className="app-footer">
        <a href="/">Framing takeoff</a>
        {' · '}
        <a href="/beta">Advanced framing (beta)</a>
        {' · '}
        <a href="https://poschventures.com" target="_blank" rel="noopener noreferrer">
          For more, visit Posch Ventures
        </a>
      </footer>
    </div>
  )
}
