import { useState, useEffect, useRef } from "react";
import { DAYS, SLOTS_30, C, F, FM } from "../lib/constants";
import { headerCell, timeCell } from "./UI";
import * as data from "../lib/data";

export default function AvailPainter({ teacher, avail, setAvail, onError }) {
  const [painting, setPainting] = useState(false);
  const [mode, setMode] = useState(true);
  const dirtyRef = useRef(false);

  useEffect(() => {
    const up = () => {
      if (painting && dirtyRef.current) {
        // Flush to server
        data.syncTeacherSlots(teacher.id, avail).catch(err => onError?.(err));
        dirtyRef.current = false;
      }
      setPainting(false);
    };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
    // We intentionally re-bind on every render so the closure has latest avail.
  });

  const k = (d, s) => `${d}|${s}`;

  const handleDown = (day, slot, e) => {
    e.preventDefault();
    const key = k(day, slot);
    const willAdd = !avail[key];
    setPainting(true);
    setMode(willAdd);
    dirtyRef.current = true;
    setAvail(prev => {
      const n = { ...prev };
      if (willAdd) n[key] = true; else delete n[key];
      return n;
    });
  };

  const handleEnter = (day, slot) => {
    if (!painting) return;
    const key = k(day, slot);
    setAvail(prev => {
      const next = mode ? (prev[key] ? prev : { ...prev, [key]: true })
                        : (prev[key] ? (() => { const n = { ...prev }; delete n[key]; return n; })() : prev);
      if (next !== prev) dirtyRef.current = true;
      return next;
    });
  };

  const clearAll = async () => {
    setAvail({});
    dirtyRef.current = false;
    try { await data.syncTeacherSlots(teacher.id, {}); }
    catch (err) { onError?.(err); }
  };

  const slotCount = Object.keys(avail).length;
  const hrs = (slotCount * 30 / 60).toFixed(1);

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: `${teacher.color}08`, border: `1px solid ${teacher.color}22`, marginBottom: 8 }}>
        <div style={{ width: 4, height: 28, borderRadius: 1, background: teacher.color }} />
        <div style={{ flex: 1 }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: C.text }}>{teacher.name}</span>
          <span style={{ fontSize: 11, color: C.textMuted, marginLeft: 8 }}>— {slotCount} slots, {hrs} hrs/week</span>
        </div>
        <span style={{ fontSize: 10, color: C.textFaint, fontStyle: "italic" }}>drag to add, drag filled to remove</span>
        <button onClick={clearAll} style={{ padding: "4px 10px", borderRadius: 3, border: `1px solid ${C.danger}44`, background: "#f5eaea", cursor: "pointer", fontFamily: F, fontSize: 10, fontWeight: 600, color: C.danger }}>Clear</button>
      </div>
      <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, background: C.surface }} onMouseLeave={() => setPainting(false)}>
        <div style={{ display: "grid", gridTemplateColumns: `52px repeat(7,1fr)`, minWidth: 700 }}>
          <div style={headerCell}></div>
          {DAYS.map(d => <div key={d} style={headerCell}>{d.slice(0, 3)}</div>)}
          {SLOTS_30.map(slot => {
            const show = slot.endsWith(":00");
            return [
              <div key={`t-${slot}`} style={{ ...timeCell, fontSize: show ? 9.5 : 9, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid ${C.borderLight}`, height: 20 }}>{slot}</div>,
              ...DAYS.map(day => {
                const key = k(day, slot);
                const on = !!avail[key];
                return (
                  <div key={`${day}-${slot}`} style={{
                    height: 20, background: on ? teacher.color : C.surface,
                    borderRight: `1px solid ${on ? teacher.color + "33" : C.borderLight}`,
                    borderTop: slot.endsWith(":00") ? `1px solid ${on ? teacher.color + "33" : C.border}` : `1px solid ${on ? teacher.color + "18" : "#f5f5f2"}`,
                    cursor: "crosshair", transition: "background 0.04s", opacity: on ? 0.75 : 1,
                  }}
                  onMouseDown={e => handleDown(day, slot, e)}
                  onMouseEnter={() => handleEnter(day, slot)}
                  />
                );
              }),
            ];
          })}
        </div>
      </div>
    </div>
  );
}
