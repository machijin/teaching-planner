import { DAYS, SLOTS_30, C, FM } from "../lib/constants";
import { headerCell, timeCell } from "./UI";

export default function GapView({ teachers, teacherAvail }) {
  let mx = 0;
  DAYS.forEach(d => {
    SLOTS_30.forEach(s => {
      const c = teachers.filter(t => teacherAvail[t.id]?.[`${d}|${s}`]).length;
      if (c > mx) mx = c;
    });
  });
  if (mx === 0) mx = 1;

  const cc = n => {
    if (n === 0) return { bg: "#b33030", tx: "#fff" };
    const r = n / mx;
    if (r <= 0.2) { const t = r / 0.2; return { bg: `rgb(${Math.round(179 - t * 30)},${Math.round(48 + t * 40)},${Math.round(48 + t * 20)})`, tx: "#fff" }; }
    if (r <= 0.4) { const t = (r - 0.2) / 0.2; return { bg: `rgb(${Math.round(149 + t * 51)},${Math.round(88 + t * 72)},${Math.round(68 - t * 28)})`, tx: "#fff" }; }
    if (r <= 0.6) { const t = (r - 0.4) / 0.2; return { bg: `rgb(${Math.round(200 - t * 60)},${Math.round(160 + t * 20)},${Math.round(40 + t * 80)})`, tx: "#3a3a30" }; }
    if (r <= 0.8) { const t = (r - 0.6) / 0.2; return { bg: `rgb(${Math.round(140 - t * 80)},${Math.round(180 - t * 30)},${Math.round(120 + t * 60)})`, tx: "#fff" }; }
    const t = (r - 0.8) / 0.2; return { bg: `rgb(${Math.round(60 - t * 30)},${Math.round(150 - t * 40)},${Math.round(180 + t * 20)})`, tx: "#fff" };
  };

  const ls = []; for (let i = 0; i <= mx; i++) ls.push(cc(i).bg);

  return (
    <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, marginTop: 10, background: C.surface }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px 4px" }}>
        <span style={{ fontSize: 10, fontWeight: 600, color: C.textMuted }}>Coverage</span>
        <span style={{ fontSize: 9, color: C.danger, fontWeight: 600 }}>0</span>
        <div style={{ width: 160, height: 10, borderRadius: 1, border: `1px solid ${C.border}`, background: `linear-gradient(to right,${ls.join(",")})` }} />
        <span style={{ fontSize: 9, color: "#2e5f8a", fontWeight: 600 }}>{mx}</span>
        <div style={{ marginLeft: 8, display: "flex", gap: 4 }}>
          {Array.from({ length: Math.min(mx + 1, 7) }, (_, i) => i).map(v => (
            <div key={v} style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <div style={{ width: 10, height: 10, borderRadius: 1, background: cc(v).bg, border: "1px solid rgba(0,0,0,0.08)" }} />
              <span style={{ fontSize: 8.5, color: C.textFaint, fontFamily: FM }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `52px repeat(7,1fr)`, minWidth: 700 }}>
        <div style={headerCell}></div>
        {DAYS.map(d => <div key={d} style={headerCell}>{d.slice(0, 3)}</div>)}
        {SLOTS_30.map(slot => {
          const show = slot.endsWith(":00");
          const hr = parseInt(slot); const biz = hr >= 6 && hr <= 22;
          return [
            <div key={`t-${slot}`} style={{ ...timeCell, fontSize: show ? 9.5 : 9, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid ${C.borderLight}`, height: 24 }}>{slot}</div>,
            ...DAYS.map(day => {
              const n = teachers.filter(t => teacherAvail[t.id]?.[`${day}|${slot}`]).length;
              const { bg, tx } = biz ? cc(n) : { bg: "#fafaf8", tx: C.borderLight };
              return (
                <div key={`${day}-${slot}`} style={{
                  height: 24, borderRight: "1px solid rgba(255,255,255,0.12)",
                  borderTop: slot.endsWith(":00") ? "1px solid rgba(255,255,255,0.2)" : "1px solid rgba(255,255,255,0.06)",
                  background: bg, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 9.5, fontWeight: 600, color: tx, fontFamily: FM,
                }}>{biz ? n : ""}</div>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}
