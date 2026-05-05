import { useState, useEffect, useRef } from "react";
import { C, F, FM, INTENSITY_LABELS, DL, DL_DEFAULT } from "../lib/constants";
import DemandLevelsEditor from "./DemandLevelsEditor";
import { fLabel, fInput } from "./UI";
import { expandSeasons, weekOfYear } from "../lib/metrics";
import * as data from "../lib/data";

const DEFAULT_SETTINGS = {
  jpPreferenceRate: 0.7,
  demandLevels: DL_DEFAULT,
  intensityMap: [0, 1, 2, 3, 5, 8],
  businessHours: { start: 8, end: 21 },
  targets: { coverage: 0.95, singleRedundancy: 0.80, dualRedundancy: 0.60, jpCoverage: 0.90 },
  thresholds: { deficitForHiring: 0.10, surplusForReduction: 0.40 },
  growth: { weeklyRate: 0.02 },
  seasonality: {
    enabled: true,
    periods: [
      { start: 1, end: 3, multiplier: 0.7, label: "New Year lull" },
      { start: 4, end: 13, multiplier: 1.3, label: "Winter exam prep" },
      { start: 14, end: 17, multiplier: 1.4, label: "Academic year start" },
      { start: 18, end: 26, multiplier: 1.1, label: "Spring through early summer" },
      { start: 27, end: 35, multiplier: 0.6, label: "Summer break" },
      { start: 36, end: 43, multiplier: 1.1, label: "Autumn term" },
      { start: 44, end: 50, multiplier: 1.3, label: "Year-end exam prep" },
      { start: 51, end: 53, multiplier: 0.5, label: "Year-end holidays" },
    ],
  },
};

export default function SettingsPage({ settings, setSettings, onError }) {
  // Debounce server writes so dragging a slider doesn't fire 50 requests.
  const writeTimer = useRef(null);
  const writeSettings = (next) => {
    setSettings(next);
    if (writeTimer.current) clearTimeout(writeTimer.current);
    writeTimer.current = setTimeout(() => {
      data.saveSettings(next).catch(err => onError?.(err));
    }, 400);
  };

  useEffect(() => () => { if (writeTimer.current) clearTimeout(writeTimer.current); }, []);

  const update = (path, value) => {
    const next = JSON.parse(JSON.stringify(settings));
    const parts = path.split(".");
    let cur = next;
    for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
    cur[parts[parts.length - 1]] = value;
    writeSettings(next);
  };

  const reset = async () => {
    if (!confirm("Reset all settings to defaults?")) return;
    setSettings(DEFAULT_SETTINGS);
    try { await data.saveSettings(DEFAULT_SETTINGS); }
    catch (err) { onError?.(err); }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <button onClick={reset} style={{ padding: "5px 12px", borderRadius: 3, border: `1px solid ${C.border}`, background: C.surface, fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: F, color: C.textMuted }}>Reset to defaults</button>
      </div>

      <SBlock title="Service model" desc="Assumptions about student preferences.">
        <Slider label="Japanese preference rate" desc="Fraction of students who prefer a Japanese-speaking teacher. Demand for JP coverage at any slot is computed as ⌈total_demand × this_rate⌉."
          value={settings.jpPreferenceRate} min={0} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("jpPreferenceRate", v)} />
      </SBlock>

      <SBlock title="Demand calibration" desc="Maps painted intensity levels to expected concurrent student counts. Each 30-min slot uses the maximum of its three 10-min sub-slots.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[1, 2, 3, 4, 5].map(idx => (
            <div key={idx} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: DL[idx].color, border: `1px solid ${C.border}`, borderRadius: 3 }}>
              <span style={{ fontSize: 10.5, fontWeight: 600, color: idx >= 4 ? "#fff" : C.text, minWidth: 60 }}>{INTENSITY_LABELS[idx]}</span>
              <input type="number" min="0" max="50" value={settings.intensityMap[idx]}
                onChange={e => { const v = Math.max(0, parseInt(e.target.value) || 0); const arr = [...settings.intensityMap]; arr[idx] = v; update("intensityMap", arr); }}
                style={{ width: 44, padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 2, fontFamily: FM, fontSize: 11, textAlign: "center", background: "#fff" }} />
              <span style={{ fontSize: 9.5, color: idx >= 4 ? "#fff" : C.textMuted }}>students</span>
            </div>
          ))}
        </div>
      </SBlock>

      <SBlock
        title="Demand level definitions"
        desc="Customize the name and color of each demand intensity level. Changes apply immediately across all heatmaps."
      >
        <DemandLevelsEditor settings={settings} update={update} />
      </SBlock>

      <SBlock title="Operating window" desc="Hours of the day included in coverage and redundancy calculations.">
        <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
          <div>
            <label style={fLabel}>Start hour</label>
            <input type="number" min="0" max="23" value={settings.businessHours.start} onChange={e => update("businessHours.start", Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
              style={{ ...fInput, width: 70, fontFamily: FM, fontSize: 12, padding: "7px 10px", textAlign: "center" }} />
          </div>
          <div>
            <label style={fLabel}>End hour</label>
            <input type="number" min="0" max="23" value={settings.businessHours.end} onChange={e => update("businessHours.end", Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
              style={{ ...fInput, width: 70, fontFamily: FM, fontSize: 12, padding: "7px 10px", textAlign: "center" }} />
          </div>
          <span style={{ fontSize: 11, color: C.textFaint, marginBottom: 8 }}>Currently {settings.businessHours.start}:00 – {settings.businessHours.end}:00</span>
        </div>
      </SBlock>

      <SBlock title="Coverage targets" desc="Minimum acceptable performance levels.">
        <Slider label="Demand met" desc="Minimum % of demand slots fully covered."
          value={settings.targets.coverage} min={0.5} max={1} step={0.01} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("targets.coverage", v)} />
        <Slider label="Single redundancy" desc="Minimum % of demand slots with at least 1 spare teacher."
          value={settings.targets.singleRedundancy} min={0} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("targets.singleRedundancy", v)} />
        <Slider label="Dual redundancy" desc="Minimum % of demand slots with at least 2 spare teachers."
          value={settings.targets.dualRedundancy} min={0} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("targets.dualRedundancy", v)} />
        <Slider label="Japanese coverage" desc="Minimum % of demand slots where JP capacity meets JP demand."
          value={settings.targets.jpCoverage} min={0.5} max={1} step={0.05} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("targets.jpCoverage", v)} />
      </SBlock>

      <SBlock title="Action thresholds" desc="When the dashboard should recommend hiring or reducing teaching hours.">
        <Slider label="Deficit triggers hiring" desc="If at least this fraction of demand slots is in deficit, the dashboard recommends hiring."
          value={settings.thresholds.deficitForHiring} min={0.01} max={0.5} step={0.01} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("thresholds.deficitForHiring", v)} />
        <Slider label="Surplus triggers reduction" desc="If at least this fraction of demand slots has 3+ extra teachers, reduce hours."
          value={settings.thresholds.surplusForReduction} min={0.1} max={0.8} step={0.05} format={v => `${Math.round(v * 100)}%`}
          onChange={v => update("thresholds.surplusForReduction", v)} />
      </SBlock>

      <SBlock title="Demand growth assumption" desc="Used to project future hiring needs.">
        <Slider label="Weekly demand growth" desc="Expected week-over-week increase in concurrent student demand."
          value={settings.growth.weeklyRate} min={-0.05} max={0.10} step={0.005} format={v => `${(v * 100).toFixed(1)}% / week`}
          onChange={v => update("growth.weeklyRate", v)} />
        <div style={{ fontSize: 10.5, color: C.textFaint, marginTop: -4 }}>
          ≈ {Math.round((Math.pow(1 + settings.growth.weeklyRate, 4) - 1) * 100)}% / month, {Math.round((Math.pow(1 + settings.growth.weeklyRate, 26) - 1) * 100)}% over 6 months
        </div>
      </SBlock>

      <SBlock title="Seasonality" desc="Multipliers applied to demand for each week of the year. Painted demand reflects today's season, so projections scale relative to the current week's multiplier.">
        <SeasonalityEditor settings={settings} update={update} />
      </SBlock>
    </div>
  );
}

function SBlock({ title, desc, children }) {
  return (
    <div style={{ marginBottom: 24, background: C.surface, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <h3 style={{ fontSize: 11, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>{title}</h3>
      {desc && <p style={{ fontSize: 11.5, color: C.textMuted, margin: "0 0 12px", lineHeight: 1.5 }}>{desc}</p>}
      {children}
    </div>
  );
}

function Slider({ label, desc, value, min, max, step, format, onChange }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{label}</span>
        <span style={{ fontFamily: FM, fontSize: 12, fontWeight: 700, color: C.text, padding: "2px 8px", background: C.accentLight, borderRadius: 2 }}>{format(value)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseFloat(e.target.value))} style={{ width: "100%", accentColor: C.text }} />
      {desc && <div style={{ fontSize: 10.5, color: C.textFaint, marginTop: 3, lineHeight: 1.4 }}>{desc}</div>}
    </div>
  );
}

function SeasonalityEditor({ settings, update }) {
  const periods = settings.seasonality.periods;
  const expanded = expandSeasons(periods);
  const currentWk = weekOfYear();
  const maxMult = Math.max(...expanded, 1.5);
  const minMult = Math.min(...expanded, 0);
  const W = 720, H = 110, padL = 30, padR = 10, padT = 12, padB = 24;
  const innerW = W - padL - padR, innerH = H - padT - padB;

  const updatePeriod = (i, field, v) => {
    const next = periods.map((p, idx) => idx === i ? { ...p, [field]: v } : p);
    update("seasonality.periods", next);
  };
  const removePeriod = i => update("seasonality.periods", periods.filter((_, idx) => idx !== i));
  const addPeriod = () => update("seasonality.periods", [...periods, { start: 1, end: 4, multiplier: 1.0, label: "New period" }]);

  const barColor = m => {
    if (m >= 1.3) return "#a04000";
    if (m >= 1.1) return "#b7950b";
    if (m >= 0.9) return "#1e8449";
    if (m >= 0.7) return "#2874a6";
    return "#6c3483";
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.text, cursor: "pointer" }}>
          <input type="checkbox" checked={settings.seasonality.enabled} onChange={e => update("seasonality.enabled", e.target.checked)} style={{ accentColor: C.text }} />
          Apply seasonal multipliers to projection
        </label>
      </div>

      <div style={{ background: "#fafaf8", border: `1px solid ${C.borderLight}`, padding: "8px 10px", marginBottom: 14 }}>
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
          {[0.5, 1.0, 1.5].map(v => {
            const yy = padT + innerH - ((v - minMult) / (maxMult - minMult)) * innerH;
            if (yy < padT || yy > padT + innerH) return null;
            return (
              <g key={v}>
                <line x1={padL} y1={yy} x2={padL + innerW} y2={yy} stroke={C.borderLight} strokeDasharray="1 3" />
                <text x={padL - 4} y={yy + 3} fontSize="9" fill={C.textFaint} textAnchor="end" fontFamily={FM}>{v.toFixed(1)}×</text>
              </g>
            );
          })}
          {expanded.map((mlt, i) => {
            const xx = padL + (i / 53) * innerW;
            const w = innerW / 53 - 0.5;
            const baseY = padT + innerH - ((1.0 - minMult) / (maxMult - minMult)) * innerH;
            const valY = padT + innerH - ((mlt - minMult) / (maxMult - minMult)) * innerH;
            const isCurrent = i === currentWk - 1;
            return (
              <g key={i}>
                <rect x={xx} y={Math.min(baseY, valY)} width={w} height={Math.abs(baseY - valY)} fill={barColor(mlt)} opacity={isCurrent ? 1 : 0.65} />
                {isCurrent && (
                  <>
                    <rect x={xx - 1} y={padT} width={w + 2} height={innerH} fill="none" stroke={C.text} strokeWidth="1.5" />
                    <text x={xx + w / 2} y={padT - 3} fontSize="8.5" fill={C.text} fontWeight="700" textAnchor="middle" fontFamily={F}>now</text>
                  </>
                )}
              </g>
            );
          })}
          {[
            { wk: 1, l: "Jan" }, { wk: 5, l: "Feb" }, { wk: 9, l: "Mar" }, { wk: 14, l: "Apr" },
            { wk: 18, l: "May" }, { wk: 23, l: "Jun" }, { wk: 27, l: "Jul" }, { wk: 31, l: "Aug" },
            { wk: 36, l: "Sep" }, { wk: 40, l: "Oct" }, { wk: 44, l: "Nov" }, { wk: 49, l: "Dec" },
          ].map(({ wk, l }) => (
            <text key={wk} x={padL + ((wk - 1) / 53) * innerW + 4} y={H - 8} fontSize="9.5" fill={C.textMuted} fontFamily={F}>{l}</text>
          ))}
        </svg>
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}` }}>
        <div style={{ display: "grid", gridTemplateColumns: "60px 60px 70px 1fr 30px", gap: 8, padding: "6px 10px", background: C.accentLight, borderBottom: `1px solid ${C.border}`, fontSize: 9.5, fontWeight: 700, color: C.textFaint, textTransform: "uppercase", letterSpacing: "0.06em" }}>
          <span>Wk start</span><span>Wk end</span><span>Multiplier</span><span>Label</span><span></span>
        </div>
        {periods.map((p, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "60px 60px 70px 1fr 30px", gap: 8, padding: "6px 10px", borderBottom: i < periods.length - 1 ? `1px solid ${C.borderLight}` : "none", alignItems: "center" }}>
            <input type="number" min="1" max="53" value={p.start} onChange={e => updatePeriod(i, "start", Math.max(1, Math.min(53, parseInt(e.target.value) || 1)))}
              style={{ width: "100%", padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 2, fontFamily: FM, fontSize: 11, textAlign: "center", boxSizing: "border-box" }} />
            <input type="number" min="1" max="53" value={p.end} onChange={e => updatePeriod(i, "end", Math.max(1, Math.min(53, parseInt(e.target.value) || 1)))}
              style={{ width: "100%", padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 2, fontFamily: FM, fontSize: 11, textAlign: "center", boxSizing: "border-box" }} />
            <input type="number" min="0" max="3" step="0.05" value={p.multiplier} onChange={e => updatePeriod(i, "multiplier", parseFloat(e.target.value) || 0)}
              style={{ width: "100%", padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 2, fontFamily: FM, fontSize: 11, textAlign: "center", boxSizing: "border-box", background: barColor(p.multiplier) + "15", color: barColor(p.multiplier), fontWeight: 700 }} />
            <input type="text" value={p.label} onChange={e => updatePeriod(i, "label", e.target.value)}
              style={{ width: "100%", padding: "3px 8px", border: `1px solid ${C.border}`, borderRadius: 2, fontSize: 12, boxSizing: "border-box" }} />
            <button onClick={() => removePeriod(i)} style={{ padding: "2px 6px", borderRadius: 2, border: `1px solid ${C.border}`, background: C.surface, fontSize: 10, fontWeight: 600, cursor: "pointer", fontFamily: F, color: C.textFaint }}>×</button>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <button onClick={addPeriod} style={{ padding: "5px 12px", border: `1px dashed ${C.textFaint}`, background: "transparent", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: F, color: C.textMuted }}>+ Add period</button>
        <button onClick={() => update("seasonality.periods", DEFAULT_SETTINGS.seasonality.periods)} style={{ padding: "5px 12px", border: `1px solid ${C.border}`, background: C.surface, fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: F, color: C.textMuted, marginLeft: "auto" }}>Reset to Japan defaults</button>
        <button onClick={() => update("seasonality.periods", [{ start: 1, end: 53, multiplier: 1.0, label: "Flat (no seasonality)" }])} style={{ padding: "5px 12px", border: `1px solid ${C.border}`, background: C.surface, fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: F, color: C.textMuted }}>Flat curve</button>
      </div>

      <div style={{ marginTop: 10, padding: "8px 10px", background: C.accentLight, fontSize: 11, color: C.textMuted, lineHeight: 1.5 }}>
        Currently in <b style={{ color: C.text }}>week {currentWk}</b> with multiplier <b style={{ color: barColor(expanded[currentWk - 1]) }}>{expanded[currentWk - 1].toFixed(2)}×</b>.
      </div>
    </div>
  );
}
