import { useState, useMemo } from "react";
import { DAYS, SLOTS_30, C, F, FM } from "../lib/constants";
import { headerCell, timeCell, Stat } from "./UI";
import { computeMetrics, teacherCriticality, worstPair, levelColor } from "../lib/metrics";

export default function RiskAnalysis({ teachers, teacherAvail, demandData, settings }) {
  const [removed, setRemoved] = useState(new Set());

  const baseline = useMemo(() => computeMetrics(teachers, teacherAvail, demandData, settings),
    [teachers, teacherAvail, demandData, settings]);
  const sim = useMemo(() => computeMetrics(teachers, teacherAvail, demandData, settings, removed),
    [teachers, teacherAvail, demandData, settings, removed]);
  const crit = useMemo(() => teacherCriticality(teachers, teacherAvail, demandData, settings),
    [teachers, teacherAvail, demandData, settings]);
  const wp = useMemo(() => worstPair(teachers, teacherAvail, demandData, settings),
    [teachers, teacherAvail, demandData, settings]);

  const hasDemand = baseline.totalDemand > 0;
  const showSim = removed.size > 0;
  const m = showSim ? sim : baseline;

  const toggleRemoved = id => setRemoved(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      {!hasDemand && (
        <div style={{ padding: "12px 14px", background: "#fef9e7", border: `1px solid #f0d878`, marginBottom: 14, fontSize: 12, color: "#7a5c10" }}>
          No demand painted yet — paint demand on the Demand tab to see meaningful redundancy analysis.
        </div>
      )}

      <div style={{ padding: "8px 12px", background: C.accentLight, border: `1px solid ${C.borderLight}`, marginBottom: 14, fontSize: 11, color: C.textMuted, display: "flex", justifyContent: "space-between" }}>
        <span>Using settings: JP preference {Math.round(settings.jpPreferenceRate * 100)}%, business hours {settings.businessHours.start}:00–{settings.businessHours.end}:00</span>
        <span style={{ fontFamily: FM, fontSize: 10.5 }}>Adjust in the Settings tab</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 18 }}>
        <Stat label="Demand met" value={`${Math.round(m.coveredPct * 100)}%`} sub={`${m.demandSlots - m.deficitSlots}/${m.demandSlots} slots`} good={m.coveredPct >= settings.targets.coverage} bad={m.coveredPct < settings.targets.coverage * 0.85} />
        <Stat label="Single redundancy" value={`${Math.round(m.singlePct * 100)}%`} sub="can lose 1 teacher" good={m.singlePct >= settings.targets.singleRedundancy} bad={m.singlePct < settings.targets.singleRedundancy * 0.6} />
        <Stat label="Dual redundancy" value={`${Math.round(m.dualPct * 100)}%`} sub="can lose 2 teachers" good={m.dualPct >= settings.targets.dualRedundancy} bad={m.dualPct < settings.targets.dualRedundancy * 0.5} />
        <Stat label="Japanese coverage" value={`${Math.round(m.jpCoveragePct * 100)}%`} sub={`${m.jpDeficitSlots} deficit slots`} good={m.jpCoveragePct >= settings.targets.jpCoverage} bad={m.jpCoveragePct < settings.targets.jpCoverage * 0.7} />
      </div>

      {showSim && (
        <div style={{ padding: "10px 14px", background: "#fff5e6", border: `1px solid #f0c878`, marginBottom: 14, fontSize: 12, color: "#7a5510", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontWeight: 700 }}>Simulation:</span>
          <span>removed {[...removed].map(id => teachers.find(t => t.id === id)?.name).filter(Boolean).join(", ")}</span>
          <span style={{ marginLeft: "auto", fontFamily: FM, fontSize: 11 }}>
            Δ deficit: {sim.deficitSlots - baseline.deficitSlots > 0 ? "+" : ""}{sim.deficitSlots - baseline.deficitSlots} slots
          </span>
          <button onClick={() => setRemoved(new Set())} style={{ padding: "3px 10px", borderRadius: 2, border: `1px solid #d4a060`, background: "#fff", fontSize: 10.5, fontWeight: 600, cursor: "pointer", fontFamily: F, color: "#7a5510" }}>Reset</button>
        </div>
      )}

      {wp && hasDemand && (
        <div style={{ padding: "10px 14px", background: C.dangerLight, border: `1px solid ${C.danger}33`, marginBottom: 18, fontSize: 12, color: C.danger }}>
          <span style={{ fontWeight: 700 }}>Worst-case pair loss:</span>
          <span> losing <b>{wp.names[0]}</b> + <b>{wp.names[1]}</b> creates {wp.deficitSlots} deficient slots ({wp.deficitTeachers} teacher-shortage).</span>
          <button onClick={() => setRemoved(new Set(wp.ids))} style={{ marginLeft: 10, padding: "3px 10px", borderRadius: 2, border: `1px solid ${C.danger}66`, background: "#fff", fontSize: 10.5, fontWeight: 600, cursor: "pointer", fontFamily: F, color: C.danger }}>Simulate</button>
        </div>
      )}

      <div style={{ marginBottom: 18 }}>
        <h3 style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", borderBottom: `1px solid ${C.borderLight}`, paddingBottom: 6, marginBottom: 8 }}>Teacher criticality</h3>
        <div style={{ background: C.surface, border: `1px solid ${C.border}` }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 100px 100px 80px 100px", padding: "8px 14px", background: C.accentLight, borderBottom: `1px solid ${C.border}`, fontSize: 10, fontWeight: 600, color: C.textFaint, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            <span>Teacher</span><span>Slots</span><span>Sole-provider</span><span>Adds deficit</span><span>JP-only</span><span style={{ textAlign: "right" }}>Simulate</span>
          </div>
          {crit.map((c, i) => {
            const isR = removed.has(c.teacher.id);
            return (
              <div key={c.teacher.id} style={{ display: "grid", gridTemplateColumns: "1fr 80px 100px 100px 80px 100px", padding: "8px 14px", alignItems: "center", borderBottom: i < crit.length - 1 ? `1px solid ${C.borderLight}` : "none", background: isR ? C.dangerLight : C.surface, opacity: isR ? 0.7 : 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 4, height: 18, borderRadius: 1, background: c.teacher.color }} />
                  <span style={{ fontWeight: 600, fontSize: 12.5, color: C.text, textDecoration: isR ? "line-through" : "none" }}>{c.teacher.name}</span>
                  {c.teacher.japanese && <span style={{ fontSize: 9, fontWeight: 700, color: C.success, padding: "1px 5px", border: `1px solid ${C.success}33`, borderRadius: 2 }}>JP</span>}
                </div>
                <span style={{ fontFamily: FM, fontSize: 11, color: C.textMuted }}>{c.slotsCovered}</span>
                <span style={{ fontFamily: FM, fontSize: 12, fontWeight: c.sole > 0 ? 700 : 400, color: c.sole > 0 ? C.danger : C.textFaint }}>{c.sole}</span>
                <span style={{ fontFamily: FM, fontSize: 11, color: c.addedDeficit > 0 ? C.danger : C.textFaint }}>{c.addedDeficit > 0 ? `+${c.addedDeficit}` : "0"}</span>
                <span style={{ fontFamily: FM, fontSize: 12, fontWeight: c.jpLost > 0 ? 700 : 400, color: c.jpLost > 0 ? C.danger : C.textFaint }}>{c.jpLost}</span>
                <div style={{ textAlign: "right" }}>
                  <button onClick={() => toggleRemoved(c.teacher.id)} style={{ padding: "3px 10px", borderRadius: 2, border: `1px solid ${isR ? C.danger : C.border}`, background: isR ? C.dangerLight : C.surface, fontSize: 10, fontWeight: 600, cursor: "pointer", fontFamily: F, color: isR ? C.danger : C.textMuted }}>
                    {isR ? "Restore" : "Remove"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", margin: 0 }}>Redundancy heatmap</h3>
          <span style={{ fontSize: 10.5, color: C.textFaint }}>numbers show L(t) = surplus teachers above demand</span>
        </div>
        <div style={{ display: "flex", gap: 6, marginBottom: 8, fontSize: 9.5, color: C.textMuted, alignItems: "center", flexWrap: "wrap" }}>
          {[
            { L: -1, label: "Deficit" }, { L: 0, label: "L=0 (none)" }, { L: 1, label: "L=1 (single)" },
            { L: 2, label: "L=2 (dual)" }, { L: 3, label: "L=3+ (robust)" },
          ].map(({ L, label }) => (
            <div key={L} style={{ display: "flex", alignItems: "center", gap: 3 }}>
              <div style={{ width: 14, height: 10, background: levelColor(L, true).bg, border: "1px solid rgba(0,0,0,0.05)" }} />
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, background: C.surface }}>
          <div style={{ display: "grid", gridTemplateColumns: `52px repeat(7,1fr)`, minWidth: 700 }}>
            <div style={headerCell}></div>
            {DAYS.map(d => <div key={d} style={headerCell}>{d.slice(0, 3)}</div>)}
            {SLOTS_30.map(slot => {
              const show = slot.endsWith(":00");
              const hr = parseInt(slot);
              const biz = hr >= settings.businessHours.start && hr <= settings.businessHours.end;
              return [
                <div key={`t-${slot}`} style={{ ...timeCell, fontSize: show ? 9.5 : 9, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid ${C.borderLight}`, height: 24 }}>{slot}</div>,
                ...DAYS.map(day => {
                  const cell = m.slots[`${day}|${slot}`];
                  if (!cell || !biz) return <div key={`${day}-${slot}`} style={{ height: 24, background: "#fafaf8", borderRight: `1px solid ${C.borderLight}`, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid #f5f5f2` }} />;
                  const hasD = cell.dem > 0;
                  const { bg, fg } = levelColor(cell.surplus, hasD);
                  return (
                    <div key={`${day}-${slot}`} title={`Cap: ${cell.cap}, Demand: ${cell.dem}, JP: ${cell.jpCount}`} style={{
                      height: 24, background: bg, color: fg,
                      borderRight: "1px solid rgba(255,255,255,0.12)",
                      borderTop: slot.endsWith(":00") ? "1px solid rgba(255,255,255,0.2)" : "1px solid rgba(255,255,255,0.06)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 9.5, fontWeight: 600, fontFamily: FM,
                    }}>{hasD ? (cell.surplus > 0 ? `+${cell.surplus}` : cell.surplus) : ""}</div>
                  );
                }),
              ];
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
