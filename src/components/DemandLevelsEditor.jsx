/**
 * DemandLevelsEditor
 *
 * Drop this block inside SettingsPage.jsx, alongside the existing SBlock sections.
 * It lets admins rename each demand level and change its two colors (border/fill + background).
 *
 * Props:
 *   settings   — the full settings object (needs settings.demandLevels and settings.intensityMap)
 *   update     — the existing `update(path, value)` helper from SettingsPage
 *   DL_DEFAULT — imported from constants to power the "Reset colors" button
 */

import { C, F, FM, DL_DEFAULT } from "../lib/constants";

// Colour presets for the quick-pick palette (level 0 is "Clear" and is not editable).
// Each preset is [color (border), bg (fill)].
const PRESETS = [
  // Cool greens → blues (low demand feel)
  ["#b7d5b0", "#e8f4e4"],
  ["#8cc4a0", "#d4eedd"],
  // Warm yellows / ambers (medium demand)
  ["#d4c9a8", "#ece6d5"],
  ["#c4a35a", "#e8d9a8"],
  ["#b89030", "#e0cb70"],
  // Oranges → reds (high demand)
  ["#c07030", "#e0a860"],
  ["#a03030", "#d87060"],
  ["#7a1a1a", "#c44040"],
  // Purples (alternative high-demand)
  ["#8060a8", "#c0a0e0"],
  ["#5040a0", "#9080d0"],
  // Blue-greys
  ["#6080a0", "#a0c0d8"],
  ["#405878", "#8098b8"],
];

export default function DemandLevelsEditor({ settings, update }) {
  const levels = settings.demandLevels ?? DL_DEFAULT;

  const updateLevel = (idx, field, value) => {
    const next = levels.map((l, i) => i === idx ? { ...l, [field]: value } : l);
    update("demandLevels", next);
  };

  const resetToDefaults = () => {
    update("demandLevels", DL_DEFAULT);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <p style={{ margin: 0, fontSize: 12, color: C.textMuted, lineHeight: 1.5 }}>
          Rename each level and pick its display colors. Level names appear in the demand heatmap
          legend and in any exported reports. Colors apply everywhere the heatmap is shown.
        </p>
        <button
          onClick={resetToDefaults}
          style={{
            marginLeft: 16, flexShrink: 0,
            padding: "4px 10px", borderRadius: 3,
            border: `1px solid ${C.border}`,
            background: C.surface, fontSize: 11,
            fontWeight: 500, cursor: "pointer",
            fontFamily: F, color: C.textMuted,
          }}
        >
          Reset colors
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {levels.slice(1).map((level, i) => {
          const idx = i + 1; // actual index in the array (skip level 0 = Clear)
          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 14px",
                borderRadius: 5,
                border: `1px solid ${C.border}`,
                background: level.bg === "transparent" || level.bg === "#ffffff" ? C.surface : level.bg,
              }}
            >
              {/* Level number badge */}
              <div style={{
                width: 24, height: 24, borderRadius: 4,
                background: level.color === "transparent" ? C.border : level.color,
                border: `1px solid ${C.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 700,
                color: idx >= 4 ? "#fff" : C.text,
                flexShrink: 0,
              }}>
                {idx}
              </div>

              {/* Label input */}
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 10, color: C.textMuted, display: "block", marginBottom: 3 }}>
                  Level name
                </label>
                <input
                  type="text"
                  value={level.label}
                  maxLength={32}
                  onChange={e => updateLevel(idx, "label", e.target.value)}
                  style={{
                    width: "100%", padding: "5px 8px",
                    border: `1px solid ${C.border}`, borderRadius: 3,
                    fontFamily: F, fontSize: 13, fontWeight: 500,
                    color: C.text, background: "#fff",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Color pickers */}
              <div style={{ display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <label style={{ fontSize: 10, color: C.textMuted, width: 50 }}>Border</label>
                  <input
                    type="color"
                    value={level.color === "transparent" ? "#ffffff" : level.color}
                    onChange={e => updateLevel(idx, "color", e.target.value)}
                    style={{ width: 32, height: 22, border: "none", borderRadius: 3, cursor: "pointer", padding: 0 }}
                    title="Border / cell color"
                  />
                  <span style={{ fontSize: 10, color: C.textFaint, fontFamily: FM }}>{level.color}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <label style={{ fontSize: 10, color: C.textMuted, width: 50 }}>Fill</label>
                  <input
                    type="color"
                    value={level.bg === "transparent" ? "#ffffff" : level.bg}
                    onChange={e => updateLevel(idx, "bg", e.target.value)}
                    style={{ width: 32, height: 22, border: "none", borderRadius: 3, cursor: "pointer", padding: 0 }}
                    title="Background / fill color"
                  />
                  <span style={{ fontSize: 10, color: C.textFaint, fontFamily: FM }}>{level.bg}</span>
                </div>
              </div>

              {/* Quick-pick color presets */}
              <div style={{ flexShrink: 0 }}>
                <div style={{ fontSize: 10, color: C.textMuted, marginBottom: 4 }}>Quick pick</div>
                <div style={{ display: "flex", gap: 3, flexWrap: "wrap", maxWidth: 120 }}>
                  {PRESETS.map(([col, bg]) => (
                    <button
                      key={col}
                      title={`${col} / ${bg}`}
                      onClick={() => { updateLevel(idx, "color", col); updateLevel(idx, "bg", bg); }}
                      style={{
                        width: 16, height: 16, borderRadius: 3,
                        background: bg,
                        border: `2px solid ${col}`,
                        cursor: "pointer", padding: 0,
                        outline: level.color === col ? `2px solid ${C.accent}` : "none",
                        outlineOffset: 1,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live preview */}
      <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 5, border: `1px solid ${C.border}`, background: C.surface }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: C.textMuted, marginBottom: 8 }}>Live preview — heatmap legend</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {levels.map((level) => (
            <div
              key={level.v}
              style={{
                display: "flex", alignItems: "center", gap: 5,
                padding: "4px 10px", borderRadius: 4,
                background: level.bg === "transparent" ? "#f9f9f7" : level.bg,
                border: `1px solid ${level.color === "transparent" ? C.border : level.color}`,
              }}
            >
              <div style={{
                width: 10, height: 10, borderRadius: 2, flexShrink: 0,
                background: level.color === "transparent" ? C.border : level.color,
              }} />
              <span style={{ fontSize: 11, fontWeight: 500, color: C.text }}>
                {level.label || `Level ${level.v}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
