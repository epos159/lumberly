import { useState, useMemo } from "react";
import { Plus, Trash2, RectangleHorizontal, Triangle, Square } from "lucide-react";

// ---- constants -------------------------------------------------------

const SIDING_TYPES = {
  vinyl: { label: "Vinyl", defaultWaste: 10, unit: "sq" },
  hardie: { label: "Fiber Cement / Hardie", defaultWaste: 15, unit: "sq" },
};

const WALL_SHAPES = {
  rectangle: { label: "Rectangle", icon: Square },
  gable: { label: "Gable (triangle)", icon: Triangle },
  trapezoid: { label: "Trapezoid (uneven)", icon: RectangleHorizontal },
};

let idCounter = 1;
const nextId = () => idCounter++;

const newOpening = () => ({ id: nextId(), label: "", width: "", height: "" });
const newWall = () => {
  const id = nextId();
  return {
    id,
    label: `Wall ${id}`,
    shape: "rectangle",
    length: "", // rectangle: width; gable: base width; trapezoid: width
    height: "", // rectangle: height; gable: peak height above wall top; trapezoid: unused (see height1/height2)
    height1: "", // trapezoid: shorter side height
    height2: "", // trapezoid: taller side height
    corners: 0,
    openings: [newOpening()],
  };
};

// ---- helpers -----------------------------------------------------------

const num = (v) => (v === "" || v === undefined ? 0 : parseFloat(v) || 0);

function wallGrossArea(wall) {
  const shape = wall.shape || "rectangle";
  if (shape === "gable") {
    // triangle: 1/2 * base * peak height
    return 0.5 * num(wall.length) * num(wall.height);
  }
  if (shape === "trapezoid") {
    // average of the two side heights * width
    return num(wall.length) * ((num(wall.height1) + num(wall.height2)) / 2);
  }
  // rectangle
  return num(wall.length) * num(wall.height);
}

function wallNetArea(wall) {
  const gross = wallGrossArea(wall);
  const openingsArea = wall.openings.reduce(
    (sum, o) => sum + num(o.width) * num(o.height),
    0
  );
  return Math.max(gross - openingsArea, 0);
}

// ---- component -----------------------------------------------------------

export default function SidingTakeoff() {
  const [sidingType, setSidingType] = useState("vinyl");
  const [waste, setWaste] = useState(SIDING_TYPES.vinyl.defaultWaste);
  const [walls, setWalls] = useState([newWall()]);

  const totals = useMemo(() => {
    const netArea = walls.reduce((s, w) => s + wallNetArea(w), 0);
    const grossArea = walls.reduce((s, w) => s + wallGrossArea(w), 0);
    const openingsArea = grossArea - netArea;
    const wasteArea = netArea * (num(waste) / 100);
    const totalArea = netArea + wasteArea;
    const squares = totalArea / 100;

    const cornerCount = walls.reduce((s, w) => s + num(w.corners), 0);

    // J-channel: perimeter of every opening
    const jChannelLF = walls.reduce((sum, w) => {
      return (
        sum +
        w.openings.reduce((s, o) => {
          const wd = num(o.width);
          const ht = num(o.height);
          if (wd === 0 && ht === 0) return s;
          return s + 2 * (wd + ht);
        }, 0)
      );
    }, 0);

    return {
      grossArea,
      openingsArea,
      netArea,
      wasteArea,
      totalArea,
      squares,
      cornerCount,
      jChannelLF,
    };
  }, [walls, waste]);

  const updateWall = (id, patch) =>
    setWalls((ws) => ws.map((w) => (w.id === id ? { ...w, ...patch } : w)));

  const updateOpening = (wallId, openingId, patch) =>
    setWalls((ws) =>
      ws.map((w) =>
        w.id === wallId
          ? {
              ...w,
              openings: w.openings.map((o) =>
                o.id === openingId ? { ...o, ...patch } : o
              ),
            }
          : w
      )
    );

  const addWall = () => setWalls((ws) => [...ws, newWall()]);
  const removeWall = (id) =>
    setWalls((ws) => (ws.length > 1 ? ws.filter((w) => w.id !== id) : ws));

  const addOpening = (wallId) =>
    setWalls((ws) =>
      ws.map((w) =>
        w.id === wallId
          ? { ...w, openings: [...w.openings, newOpening()] }
          : w
      )
    );
  const removeOpening = (wallId, openingId) =>
    setWalls((ws) =>
      ws.map((w) =>
        w.id === wallId
          ? { ...w, openings: w.openings.filter((o) => o.id !== openingId) }
          : w
      )
    );

  const handleTypeChange = (type) => {
    setSidingType(type);
    setWaste(SIDING_TYPES[type].defaultWaste);
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-mono">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* header */}
        <div className="flex items-end justify-between border-b-2 border-stone-900 pb-3 mb-6">
          <div>
            <div className="text-xs tracking-widest text-stone-500 uppercase">
              Lumberly — Takeoff
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Siding Takeoff</h1>
          </div>
          <RectangleHorizontal className="w-8 h-8 text-stone-400" strokeWidth={1.5} />
        </div>

        {/* siding type + waste */}
        <div className="flex flex-wrap gap-3 mb-6">
          {Object.entries(SIDING_TYPES).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => handleTypeChange(key)}
              className={`px-4 py-2 text-sm font-semibold border-2 transition-colors ${
                sidingType === key
                  ? "bg-stone-900 text-stone-50 border-stone-900"
                  : "bg-transparent border-stone-300 text-stone-500 hover:border-stone-500"
              }`}
            >
              {cfg.label}
            </button>
          ))}
          <div className="flex items-center gap-2 ml-auto">
            <label className="text-xs uppercase tracking-wide text-stone-500">
              Waste %
            </label>
            <input
              type="number"
              value={waste}
              onChange={(e) => setWaste(e.target.value)}
              className="w-16 border-2 border-stone-300 bg-white px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
            />
          </div>
        </div>

        {/* walls */}
        <div className="space-y-4">
          {walls.map((wall, wi) => (
            <div key={wall.id} className="border-2 border-stone-900 bg-white p-4">
              <div className="flex items-center gap-3 mb-3 flex-wrap">
                <input
                  value={wall.label}
                  onChange={(e) => updateWall(wall.id, { label: e.target.value })}
                  className="font-bold text-sm bg-transparent border-b border-stone-300 focus:border-stone-900 focus:outline-none px-1 py-0.5 w-32"
                />

                {/* shape selector */}
                <div className="flex border border-stone-300 ml-auto">
                  {Object.entries(WALL_SHAPES).map(([key, cfg]) => {
                    const Icon = cfg.icon;
                    const active = (wall.shape || "rectangle") === key;
                    return (
                      <button
                        key={key}
                        onClick={() => updateWall(wall.id, { shape: key })}
                        title={cfg.label}
                        className={`p-1.5 ${
                          active
                            ? "bg-stone-900 text-stone-50"
                            : "bg-white text-stone-400 hover:text-stone-900"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>

                {walls.length > 1 && (
                  <button
                    onClick={() => removeWall(wall.id)}
                    className="text-stone-400 hover:text-red-600"
                    aria-label="Remove wall"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* shape-specific dimension fields */}
              <div className="flex items-center gap-3 mb-3 flex-wrap text-sm">
                {(wall.shape || "rectangle") === "rectangle" && (
                  <>
                    <label className="text-xs text-stone-500 uppercase">Length (ft)</label>
                    <input
                      type="number"
                      value={wall.length}
                      onChange={(e) => updateWall(wall.id, { length: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <label className="text-xs text-stone-500 uppercase">Height (ft)</label>
                    <input
                      type="number"
                      value={wall.height}
                      onChange={(e) => updateWall(wall.id, { height: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </>
                )}

                {wall.shape === "gable" && (
                  <>
                    <label className="text-xs text-stone-500 uppercase">Base width (ft)</label>
                    <input
                      type="number"
                      value={wall.length}
                      onChange={(e) => updateWall(wall.id, { length: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <label className="text-xs text-stone-500 uppercase">Peak height (ft)</label>
                    <input
                      type="number"
                      value={wall.height}
                      onChange={(e) => updateWall(wall.id, { height: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <span className="text-xs text-stone-400">
                      (height above top of rectangular wall below)
                    </span>
                  </>
                )}

                {wall.shape === "trapezoid" && (
                  <>
                    <label className="text-xs text-stone-500 uppercase">Width (ft)</label>
                    <input
                      type="number"
                      value={wall.length}
                      onChange={(e) => updateWall(wall.id, { length: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <label className="text-xs text-stone-500 uppercase">Short side (ft)</label>
                    <input
                      type="number"
                      value={wall.height1}
                      onChange={(e) => updateWall(wall.id, { height1: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <label className="text-xs text-stone-500 uppercase">Tall side (ft)</label>
                    <input
                      type="number"
                      value={wall.height2}
                      onChange={(e) => updateWall(wall.id, { height2: e.target.value })}
                      className="w-20 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </>
                )}

                <label className="text-xs text-stone-500 uppercase ml-auto">Corners</label>
                <input
                  type="number"
                  value={wall.corners}
                  onChange={(e) => updateWall(wall.id, { corners: e.target.value })}
                  className="w-14 border border-stone-300 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                />
              </div>

              {/* openings */}
              <div className="pl-3 border-l-2 border-stone-200 space-y-2">
                <div className="text-xs uppercase tracking-wide text-stone-400">
                  Openings (doors / windows to deduct)
                </div>
                {wall.openings.map((o) => (
                  <div key={o.id} className="flex items-center gap-2">
                    <input
                      placeholder="e.g. Window A"
                      value={o.label}
                      onChange={(e) =>
                        updateOpening(wall.id, o.id, { label: e.target.value })
                      }
                      className="flex-1 border border-stone-200 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <input
                      type="number"
                      placeholder="W"
                      value={o.width}
                      onChange={(e) =>
                        updateOpening(wall.id, o.id, { width: e.target.value })
                      }
                      className="w-16 border border-stone-200 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <span className="text-stone-300">×</span>
                    <input
                      type="number"
                      placeholder="H"
                      value={o.height}
                      onChange={(e) =>
                        updateOpening(wall.id, o.id, { height: e.target.value })
                      }
                      className="w-16 border border-stone-200 px-2 py-1 text-sm focus:border-stone-900 focus:outline-none"
                    />
                    <button
                      onClick={() => removeOpening(wall.id, o.id)}
                      className="text-stone-300 hover:text-red-600"
                      aria-label="Remove opening"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addOpening(wall.id)}
                  className="text-xs text-stone-500 hover:text-stone-900 flex items-center gap-1 mt-1"
                >
                  <Plus className="w-3 h-3" /> Add opening
                </button>
              </div>

              <div className="text-right text-xs text-stone-400 mt-2">
                Net area: {wallNetArea(wall).toFixed(1)} sq ft
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={addWall}
          className="mt-4 flex items-center gap-1 text-sm font-semibold border-2 border-stone-900 px-4 py-2 hover:bg-stone-900 hover:text-stone-50 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add wall
        </button>

        {/* totals */}
        <div className="mt-8 border-2 border-stone-900 bg-stone-900 text-stone-50 p-5">
          <div className="text-xs uppercase tracking-widest text-stone-400 mb-3">
            Takeoff Summary — {SIDING_TYPES[sidingType].label}
          </div>
          <div className="grid grid-cols-2 gap-y-2 text-sm">
            <div className="text-stone-400">Gross wall area</div>
            <div className="text-right">{totals.grossArea.toFixed(1)} sq ft</div>
            <div className="text-stone-400">Openings deducted</div>
            <div className="text-right">− {totals.openingsArea.toFixed(1)} sq ft</div>
            <div className="text-stone-400">Net siding area</div>
            <div className="text-right">{totals.netArea.toFixed(1)} sq ft</div>
            <div className="text-stone-400">Waste ({waste || 0}%)</div>
            <div className="text-right">+ {totals.wasteArea.toFixed(1)} sq ft</div>
            <div className="text-stone-400 border-t border-stone-700 pt-2 font-bold">
              Total to order
            </div>
            <div className="text-right border-t border-stone-700 pt-2 font-bold">
              {totals.totalArea.toFixed(1)} sq ft
            </div>
            <div className="text-stone-400 font-bold">Squares</div>
            <div className="text-right font-bold text-lg">
              {totals.squares.toFixed(2)} sq
            </div>
          </div>
          <div className="border-t border-stone-700 mt-3 pt-3 grid grid-cols-2 gap-y-2 text-sm text-stone-300">
            <div>Outside corner posts</div>
            <div className="text-right">{totals.cornerCount}</div>
            <div>J-channel (openings)</div>
            <div className="text-right">{totals.jChannelLF.toFixed(1)} LF</div>
          </div>
        </div>

        <p className="text-xs text-stone-400 mt-3">
          Corner post length assumes wall height per corner; verify starter strip,
          soffit, and fascia separately.
        </p>
      </div>
    </div>
  );
}
