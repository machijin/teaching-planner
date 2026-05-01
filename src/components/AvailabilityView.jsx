import { DAYS, SLOTS_30, C, FM } from "../lib/constants";
import { headerCell, timeCell } from "./UI";

export default function AvailabilityView({ teachers, teacherAvail, jpOnly }) {
  return (
    <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, background: C.surface, marginTop: 10 }}>
      <div style={{ display: "grid", gridTemplateColumns: `52px repeat(7,1fr)`, minWidth: 700 }}>
        <div style={headerCell}></div>
        {DAYS.map(d => <div key={d} style={headerCell}>{d.slice(0, 3)}</div>)}
        {SLOTS_30.map(slot => {
          const show = slot.endsWith(":00");
          return [
            <div key={`t-${slot}`} style={{ ...timeCell, fontSize: show ? 9.5 : 9, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid ${C.borderLight}`, height: 24 }}>{slot}</div>,
            ...DAYS.map(day => {
              const key = `${day}|${slot}`;
              let at = teachers.filter(t => teacherAvail[t.id]?.[key]);
              if (jpOnly) at = at.filter(t => t.japanese);
              const gap = at.length === 0 && parseInt(slot) >= 8 && parseInt(slot) <= 21;
              return (
                <div key={`${day}-${slot}`} style={{
                  height: 24, borderRight: `1px solid ${C.borderLight}`,
                  borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid #f5f5f2`,
                  display: "flex", alignItems: "center", gap: 1, padding: "0 1px",
                  background: gap ? C.dangerLight : C.surface,
                }}>
                  {at.map((t, i) => (
                    <div key={i} style={{ height: 14, minWidth: 3, flex: 1, maxWidth: 24, background: t.color, borderRadius: 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 6.5, color: "#fff", fontWeight: 700, overflow: "hidden", letterSpacing: "-0.02em" }}>
                      {t.name.slice(0, 2).toUpperCase()}
                    </div>
                  ))}
                </div>
              );
            }),
          ];
        })}
      </div>
    </div>
  );
}
