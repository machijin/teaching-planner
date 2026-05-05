export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const SLOTS_10 = (() => {
  const s = [];
  for (let h = 6; h <= 22; h++) for (let m = 0; m < 60; m += 10) {
    s.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  s.push("23:00");
  return s;
})();

export const SLOTS_30 = (() => {
  const s = [];
  for (let h = 6; h <= 22; h++) {
    s.push(`${String(h).padStart(2, "0")}:00`);
    s.push(`${String(h).padStart(2, "0")}:30`);
  }
  s.push("23:00");
  return s;
})();

// DEFAULT demand level definitions — used as fallback when settings haven't loaded yet,
// and as the reset target when an admin clicks "Reset to defaults."
// Levels 1–5 are the paintable intensities; level 0 means "cleared / no demand."
export const DL_DEFAULT = [
  { v: 0, label: "Clear",     color: "transparent", bg: "#ffffff" },
  { v: 1, label: "Low",       color: "#e8e4d9",     bg: "#f5f3ed" },
  { v: 2, label: "Moderate",  color: "#d4c9a8",     bg: "#ece6d5" },
  { v: 3, label: "High",      color: "#c4a35a",     bg: "#e8d9a8" },
  { v: 4, label: "Very high", color: "#a67c30",     bg: "#dcc07a" },
  { v: 5, label: "Critical",  color: "#7a4f1a",     bg: "#c49a40" },
];

// Kept for backwards compatibility — existing code that imports `DL` continues to work.
// The app's live DL comes from settings.demandLevels; use getDL(settings) everywhere new.
export const DL = DL_DEFAULT;

/** Return the live demand-level definitions from settings, falling back to defaults. */
export function getDL(settings) {
  return settings?.demandLevels ?? DL_DEFAULT;
}

/** Convenience: return just the labels array (index 0–5). */
export function getIntensityLabels(settings) {
  return getDL(settings).map(d => d.label);
}

// Legacy export — some components import INTENSITY_LABELS directly from constants.
export const INTENSITY_LABELS = DL_DEFAULT.map(d => d.label);

export const F = "'Source Sans 3', -apple-system, sans-serif";
export const FM = "'JetBrains Mono', monospace";

export const C = {
  bg: "#f7f7f5",
  surface: "#fff",
  border: "#e4e4e0",
  borderLight: "#eeeeeb",
  text: "#1c1c1a",
  textMuted: "#7a7a72",
  textFaint: "#a8a8a0",
  accent: "#1c1c1a",
  accentLight: "#f0f0ec",
  danger: "#a03030",
  dangerLight: "#f5eaea",
  success: "#2d6a4f",
  successLight: "#eaf3ee",
};
