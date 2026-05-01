import { useMemo } from "react";
import { C, F, FM } from "../lib/constants";
import { Stat } from "./UI";
import { computeMetrics, expandSeasons, weekOfYear } from "../lib/metrics";

export default function Dashboard({ teachers, teacherAvail, demandData, settings }) {
  const m = useMemo(() => computeMetrics(teachers, teacherAvail, demandData, settings),
    [teachers, teacherAvail, demandData, settings]);

  const hasDemand = m.totalDemand > 0;
  const { targets, thresholds, growth } = settings;
  const deficitRatio = m.demandSlots ? m.deficitSlots / m.demandSlots : 0;
  const jpDeficitRatio = m.demandSlots ? m.jpDeficitSlots / m.demandSlots : 0;

  let status = { tone: "ok", label: "Balanced", reasons: [] };
  if (!hasDemand) {
    status = { tone: "neutral", label: "No demand data", reasons: ["Paint demand on the Demand tab to see analysis."] };
  } else if (deficitRatio >= thresholds.deficitForHiring || m.coveredPct < targets.coverage) {
    status = { tone: "danger", label: "Hire", reasons: [] };
    if (deficitRatio >= thresholds.deficitForHiring) status.reasons.push(`${Math.round(deficitRatio * 100)}% of demand slots are in deficit`);
    if (m.coveredPct < targets.coverage) status.reasons.push(`Coverage at ${Math.round(m.coveredPct * 100)}% (target: ${Math.round(targets.coverage * 100)}%)`);
  } else if (jpDeficitRatio >= thresholds.deficitForHiring || m.jpCoveragePct < targets.jpCoverage) {
    status = { tone: "warn", label: "Hire (Japanese-speaking)", reasons: [`Japanese coverage at ${Math.round(m.jpCoveragePct * 100)}% (target: ${Math.round(targets.jpCoverage * 100)}%)`] };
  } else if (m.highSurplusPct >= thresholds.surplusForReduction) {
    status = { tone: "warn", label: "Consider reducing hours", reasons: [`${Math.round(m.highSurplusPct * 100)}% of demand slots have 3+ surplus teachers`] };
  } else if (m.singlePct < targets.singleRedundancy) {
    status = { tone: "warn", label: "Fragile", reasons: [`Only ${Math.round(m.singlePct * 100)}% of slots have spare capacity (target: ${Math.round(targets.singleRedundancy * 100)}%)`] };
  }

  const allSlots = Object.entries(m.slots).filter(([, s]) => s.dem > 0).map(([key, s]) => ({ key, ...s }));
  const critical = allSlots.filter(s => s.surplus < 0).sort((a, b) => a.surplus - b.surplus).slice(0, 8);
  const oversubscribed = allSlots.filter(s => s.surplus >= 3).sort((a, b) => b.surplus - a.surplus).slice(0, 8);
  const jpCritical = allSlots.filter(s => s.jpSurplus < 0).sort((a, b) => a.jpSurplus - b.jpSurplus).slice(0, 6);

  const dayDeficit = {}, timeBlockDeficit = { morning: 0, afternoon: 0, evening: 0 };
  allSlots.forEach(s => {
    if (s.surplus < 0) {
      const [day, time] = s.key.split("|");
      dayDeficit[day] = (dayDeficit[day] || 0) + (-s.surplus);
      const h = parseInt(time);
      if (h < 12) timeBlockDeficit.morning += -s.surplus;
      else if (h < 17) timeBlockDeficit.afternoon += -s.surplus;
      else timeBlockDeficit.evening += -s.surplus;
    }
  });
  const sortedDays = Object.entries(dayDeficit).sort((a, b) => b[1] - a[1]);
  const sortedBlocks = Object.entries(timeBlockDeficit).sort((a, b) => b[1] - a[1]);

  // Projection
  const weeks = 26;
  const projection = [];
  const seasonalArr = expandSeasons(settings.seasonality.periods);
  const currentWk = weekOfYear();
  const currentMult = seasonalArr[currentWk - 1] || 1;
  const seasonalEnabled = settings.seasonality.enabled;
  for (let w = 0; w <= weeks; w++) {
    const growthFactor = Math.pow(1 + growth.weeklyRate, w);
    const futureWk = ((currentWk - 1 + w) % 53) + 1;
    const seasonalRel = seasonalEnabled ? (seasonalArr[futureWk - 1] / currentMult) : 1;
    const factor = growthFactor * seasonalRel;
    projection.push({
      week: w, calendarWeek: futureWk, seasonalRel,
      demand: m.weeklyDemandHours * factor,
      jpDemand: m.weeklyJpDemandHours * factor,
      supply: m.weeklySupplyHours, jpSupply: m.weeklyJpSupplyHours,
    });
  }
  const crossover = projection.find(p => p.demand > p.supply);
  const jpCrossover = projection.find(p => p.jpDemand > p.jpSupply);

  return (
    <div>
      <StatusBanner status={status} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 18 }}>
        <Stat label="Demand met" value={`${Math.round(m.coveredPct * 100)}%`} sub={`${m.demandSlots - m.deficitSlots}/${m.demandSlots} slots`} good={m.coveredPct >= targets.coverage} bad={m.coveredPct < targets.coverage * 0.85} />
        <Stat label="Japanese coverage" value={`${Math.round(m.jpCoveragePct * 100)}%`} sub={`${m.jpDeficitSlots} short slots`} good={m.jpCoveragePct >= targets.jpCoverage} bad={m.jpCoveragePct < targets.jpCoverage * 0.7} />
        <Stat label="Weekly demand" value={`${m.weeklyDemandHours.toFixed(0)}h`} sub={`${m.weeklyJpDemandHours.toFixed(0)}h JP-required`} />
        <Stat label="Weekly supply" value={`${m.weeklySupplyHours.toFixed(0)}h`} sub={`${m.weeklyJpSupplyHours.toFixed(0)}h JP-capable`} good={m.weeklySupplyHours >= m.weeklyDemandHours} bad={m.weeklySupplyHours < m.weeklyDemandHours * 0.85} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        <SlotList title="Critical times — deficit" desc="Slots with unmet demand right now." slots={critical} kind="deficit" emptyMsg="No deficit slots — all demand is covered." />
        <HiringSuggestion sortedDays={sortedDays} sortedBlocks={sortedBlocks} totalDeficit={m.deficitTeachers} jpDeficit={m.jpDeficitTeachers} />
      </div>

      <ProjectionChart data={projection} crossover={crossover} jpCrossover={jpCrossover} growthRate={growth.weeklyRate} hasDemand={hasDemand} seasonalityEnabled={seasonalEnabled} />

      {oversubscribed.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <SlotList title="Potentially oversubscribed" desc="Slots with 3+ surplus teachers — candidates for hour reduction." slots={oversubscribed} kind="surplus" emptyMsg="" />
        </div>
      )}

      {jpCritical.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <SlotList title="Japanese-coverage gaps" desc={`Slots where JP capacity falls short of JP demand (${Math.round(settings.jpPreferenceRate * 100)}% of demand prefers JP).`} slots={jpCritical} kind="jpDeficit" emptyMsg="" />
        </div>
      )}
    </div>
  );
}

function StatusBanner({ status }) {
  const colors = {
    ok: { bg: "#eaf3ee", border: C.success, text: C.success },
    warn: { bg: "#fef9e7", border: "#b08810", text: "#7a5c10" },
    danger: { bg: C.dangerLight, border: C.danger, text: C.danger },
    neutral: { bg: C.accentLight, border: C.border, text: C.textMuted },
  };
  const c = colors[status.tone];
  return (
    <div style={{ background: c.bg, borderLeft: `4px solid ${c.border}`, border: `1px solid ${c.border}33`, padding: "16px 20px", marginBottom: 18 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: c.text, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 2 }}>System status</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: c.text, letterSpacing: "-0.02em", marginBottom: status.reasons.length ? 4 : 0 }}>{status.label}</div>
      {status.reasons.map((r, i) => <div key={i} style={{ fontSize: 12, color: c.text, opacity: 0.85, lineHeight: 1.4 }}>— {r}</div>)}
    </div>
  );
}

function SlotList({ title, desc, slots, kind, emptyMsg }) {
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "12px 14px" }}>
      <h3 style={{ fontSize: 11, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 2px" }}>{title}</h3>
      <p style={{ fontSize: 10.5, color: C.textFaint, margin: "0 0 10px", lineHeight: 1.4 }}>{desc}</p>
      {slots.length === 0 ? (
        <div style={{ fontSize: 11.5, color: C.textMuted, fontStyle: "italic", padding: "8px 0" }}>{emptyMsg}</div>
      ) : slots.map(s => {
        const [day, time] = s.key.split("|");
        const v = kind === "deficit" ? s.surplus : kind === "surplus" ? s.surplus : s.jpSurplus;
        const accent = v < 0 ? C.danger : v >= 3 ? C.success : C.text;
        return (
          <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderBottom: `1px solid ${C.borderLight}`, fontSize: 12 }}>
            <span style={{ fontFamily: FM, fontSize: 11, color: C.textMuted, minWidth: 78 }}>{day.slice(0, 3)} {time}</span>
            <span style={{ fontSize: 11, color: C.textFaint, flex: 1 }}>
              {kind === "jpDeficit" ? `JP cap ${s.jpCap}/${s.jpDem}` : `${s.cap} teacher${s.cap === 1 ? "" : "s"}, ${s.dem} student${s.dem === 1 ? "" : "s"}`}
            </span>
            <span style={{ fontFamily: FM, fontSize: 12, fontWeight: 700, color: accent, padding: "1px 8px", background: `${accent}11`, borderRadius: 2 }}>
              {v >= 0 ? `+${v}` : v}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function HiringSuggestion({ sortedDays, sortedBlocks, totalDeficit, jpDeficit }) {
  if (totalDeficit === 0 && jpDeficit === 0) {
    return (
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "12px 14px" }}>
        <h3 style={{ fontSize: 11, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 2px" }}>Hiring recommendation</h3>
        <p style={{ fontSize: 10.5, color: C.textFaint, margin: "0 0 10px" }}>Where to add teaching capacity if needed.</p>
        <div style={{ fontSize: 11.5, color: C.textMuted, fontStyle: "italic", padding: "8px 0" }}>No hiring needed — all demand is met.</div>
      </div>
    );
  }
  const topDay = sortedDays[0];
  const topBlock = sortedBlocks[0];
  const blockHours = { morning: "8:00–12:00", afternoon: "12:00–17:00", evening: "17:00–21:00" };
  const hoursNeeded = (totalDeficit * 0.5).toFixed(1);
  const jpHoursNeeded = (jpDeficit * 0.5).toFixed(1);

  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "12px 14px" }}>
      <h3 style={{ fontSize: 11, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 2px" }}>Hiring recommendation</h3>
      <p style={{ fontSize: 10.5, color: C.textFaint, margin: "0 0 10px" }}>Where to add teaching capacity.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Reco label="Total need" value={`${hoursNeeded}h / week`} desc={`Add ~${Math.ceil(totalDeficit / 14)} teacher${Math.ceil(totalDeficit / 14) === 1 ? "" : "s"} at ~7h/week each`} />
        {jpDeficit > 0 && <Reco label="Japanese-speaking need" value={`${jpHoursNeeded}h / week`} desc="At least one new hire should speak Japanese" accent={C.danger} />}
        {topDay && <Reco label="Worst day" value={topDay[0]} desc={`${(topDay[1] * 0.5).toFixed(1)}h of deficit on this day alone`} />}
        {topBlock && topBlock[1] > 0 && <Reco label="Worst time block" value={`${topBlock[0]} (${blockHours[topBlock[0]]})`} desc={`${(topBlock[1] * 0.5).toFixed(1)}h of deficit in this window`} />}
      </div>
    </div>
  );
}

function Reco({ label, value, desc, accent }) {
  return (
    <div style={{ padding: "6px 0", borderBottom: `1px solid ${C.borderLight}` }}>
      <div style={{ fontSize: 9.5, fontWeight: 700, color: C.textFaint, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 700, color: accent || C.text, marginTop: 1 }}>{value}</div>
      <div style={{ fontSize: 10.5, color: C.textMuted, marginTop: 1 }}>{desc}</div>
    </div>
  );
}

function ProjectionChart({ data, crossover, jpCrossover, growthRate, hasDemand, seasonalityEnabled }) {
  const W = 720, H = 240, padL = 50, padR = 90, padT = 16, padB = 28;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const maxX = data.length - 1;
  const allValues = data.flatMap(d => [d.demand, d.supply, d.jpDemand, d.jpSupply]);
  const maxY = Math.max(...allValues, 1) * 1.15;
  const x = w => padL + (w / maxX) * innerW;
  const y = v => padT + innerH - (v / maxY) * innerH;
  const path = key => data.map((d, i) => `${i === 0 ? "M" : "L"} ${x(d.week)} ${y(d[key])}`).join(" ");

  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "14px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <h3 style={{ fontSize: 11, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", margin: 0 }}>26-week demand projection</h3>
        <span style={{ fontSize: 10.5, color: C.textFaint }}>at {(growthRate * 100).toFixed(1)}%/week growth{seasonalityEnabled ? " · seasonality applied" : " · no seasonality"}</span>
      </div>
      <p style={{ fontSize: 10.5, color: C.textFaint, margin: "0 0 8px" }}>Solid lines: projected demand. Dashed lines: current supply.</p>
      {!hasDemand ? (
        <div style={{ padding: "40px 0", textAlign: "center", fontSize: 12, color: C.textFaint, fontStyle: "italic" }}>Paint demand to enable projections.</div>
      ) : (
        <>
          <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
            <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke={C.border} />
            <line x1={padL} y1={padT + innerH} x2={padL + innerW} y2={padT + innerH} stroke={C.border} />
            {[0, 0.25, 0.5, 0.75, 1].map(t => {
              const v = maxY * t;
              return (
                <g key={t}>
                  <line x1={padL - 3} y1={y(v)} x2={padL + innerW} y2={y(v)} stroke={C.borderLight} strokeDasharray="1 2" />
                  <text x={padL - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={C.textMuted} fontFamily={FM}>{Math.round(v)}h</text>
                </g>
              );
            })}
            {[0, 4, 8, 12, 16, 20, 24].map(w => (
              <g key={w}>
                <line x1={x(w)} y1={padT + innerH} x2={x(w)} y2={padT + innerH + 3} stroke={C.textFaint} />
                <text x={x(w)} y={padT + innerH + 16} textAnchor="middle" fontSize="10" fill={C.textMuted} fontFamily={FM}>{w === 0 ? "now" : `+${w}w`}</text>
              </g>
            ))}
            {crossover && (
              <g>
                <line x1={x(crossover.week)} y1={padT} x2={x(crossover.week)} y2={padT + innerH} stroke={C.danger} strokeDasharray="3 3" strokeWidth={1.2} />
                <rect x={x(crossover.week) + 3} y={padT + 2} width="92" height="14" fill={C.danger} rx="2" />
                <text x={x(crossover.week) + 7} y={padT + 12} fontSize="9.5" fill="#fff" fontWeight="700" fontFamily={F}>Hire by week {crossover.week}</text>
              </g>
            )}
            {jpCrossover && (!crossover || jpCrossover.week !== crossover.week) && (
              <g>
                <line x1={x(jpCrossover.week)} y1={padT + 18} x2={x(jpCrossover.week)} y2={padT + innerH} stroke="#a04000" strokeDasharray="3 3" strokeWidth={1.2} />
                <rect x={x(jpCrossover.week) + 3} y={padT + 18} width="100" height="14" fill="#a04000" rx="2" />
                <text x={x(jpCrossover.week) + 7} y={padT + 28} fontSize="9.5" fill="#fff" fontWeight="700" fontFamily={F}>JP hire by week {jpCrossover.week}</text>
              </g>
            )}
            <path d={path("supply")} stroke={C.success} strokeWidth={1.4} fill="none" strokeDasharray="5 3" opacity="0.7" />
            <path d={path("jpSupply")} stroke="#a04000" strokeWidth={1.4} fill="none" strokeDasharray="5 3" opacity="0.7" />
            <path d={path("demand")} stroke={C.success} strokeWidth={2.2} fill="none" />
            <path d={path("jpDemand")} stroke="#a04000" strokeWidth={2.2} fill="none" />
            <g transform={`translate(${padL + innerW + 10}, ${padT + 8})`}>
              <line x1="4" y1="7" x2="14" y2="7" stroke={C.success} strokeWidth="2" />
              <text x="18" y="11" fontSize="10" fill={C.text} fontFamily={F}>Total demand</text>
              <line x1="4" y1="27" x2="14" y2="27" stroke={C.success} strokeWidth="1.4" strokeDasharray="3 2" />
              <text x="18" y="31" fontSize="10" fill={C.text} fontFamily={F}>Total supply</text>
              <line x1="4" y1="47" x2="14" y2="47" stroke="#a04000" strokeWidth="2" />
              <text x="18" y="51" fontSize="10" fill={C.text} fontFamily={F}>JP demand</text>
              <line x1="4" y1="67" x2="14" y2="67" stroke="#a04000" strokeWidth="1.4" strokeDasharray="3 2" />
              <text x="18" y="71" fontSize="10" fill={C.text} fontFamily={F}>JP supply</text>
            </g>
          </svg>
          <div style={{ marginTop: 8, padding: "8px 10px", background: C.accentLight, fontSize: 11, color: C.textMuted, lineHeight: 1.5 }}>
            {!crossover && !jpCrossover && <>Supply remains ahead of demand for the full 26-week horizon at this growth rate.</>}
            {crossover && <>At current growth, total demand exceeds total supply in <b style={{ color: C.danger }}>week {crossover.week}</b>.<br /></>}
            {jpCrossover && <>Japanese-speaking demand exceeds JP supply in <b style={{ color: "#a04000" }}>week {jpCrossover.week}</b>.</>}
          </div>
        </>
      )}
    </div>
  );
}
