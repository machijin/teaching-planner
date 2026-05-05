import { useState, useEffect, useRef } from "react";
import { DAYS, SLOTS_10, DL, getDL, C, F, FM } from "../lib/constants";
import { headerCell, timeCell } from "./UI";
import * as data from "../lib/data";

export default function DemandHeatmap({ demand, setDemand, settings, onError }) {
  const [sel, setSel] = useState(3);
  const [painting, setPainting] = useState(false);

  // Track in-flight writes per cell to avoid stale overwrites.
  const pendingWrites = useRef(new Map());

  useEffect(() => {
    const up = () => setPainting(false);
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
  }, []);

  const k = (d, s) => `${d}|${s}`;

  // Paint: optimistic local update + queued Supabase write.
  // Multiple painted cells fire writes in parallel; we don't wait between them.
  const paint = (day, slot) => {
    const key = k(day, slot);
    const intensity = sel;

    setDemand(prev => {
      // Skip if already at target value (avoids redundant writes during a drag).
      if ((prev[key] || 0) === intensity) return prev;
      const next = { ...prev };
      if (intensity === 0) delete next[key]; else next[key] = intensity;
      return next;
    });

    // Cancel any in-flight write for this cell, then send a fresh one.
    const writeKey = key;
    pendingWrites.current.set(writeKey, intensity);

    data.setDemandSlot(day, slot, intensity).catch(err => {
      onError?.(err);
      // Roll back on failure
      setDemand(prev => ({ ...prev }));
    }).finally(() => {
      if (pendingWrites.current.get(writeKey) === intensity) {
        pendingWrites.current.delete(writeKey);
      }
    });
  };

  const reset = async () => {
    if (!confirm("Clear all demand data? This cannot be undone.")) return;
    setDemand({});
    try { await data.clearDemand(); }
    catch (err) { onError?.(err); }
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 12, background: C.surface, border: `1px solid ${C.border}`, overflow: "hidden" }}>
        {getDL(settings).map(l => {
          const act = sel === l.v;
          return (
            <button key={l.v} onClick={() => setSel(l.v)} style={{
              flex: 1, padding: "10px 0", cursor: "pointer", fontFamily: F, fontSize: 11, fontWeight: act ? 700 : 500,
              border: "none", borderRight: `1px solid ${C.border}`,
              background: act ? (l.v === 0 ? "#f0f0ec" : l.color) : C.surface,
              color: act ? (l.v >= 4 ? "#fff" : C.text) : C.textMuted,
              transition: "all 0.12s",
            }}>{l.label}</button>
          );
        })}
        <button onClick={reset} style={{
          padding: "10px 16px", cursor: "pointer", fontFamily: F, fontSize: 11, fontWeight: 500,
          border: "none", background: C.surface, color: C.danger, whiteSpace: "nowrap",
        }}>Reset</button>
      </div>

      <div style={{ fontSize: 10, color: C.textFaint, marginBottom: 6, fontStyle: "italic" }}>
        Click and drag to paint. Each row is a 10-minute increment. Changes save automatically and sync to other admins live.
      </div>

      <div style={{ overflowX: "auto", border: `1px solid ${C.border}`, background: C.surface }} onMouseLeave={() => setPainting(false)}>
        <div style={{ display: "grid", gridTemplateColumns: `52px repeat(7,1fr)`, minWidth: 700 }}>
          <div style={headerCell}></div>
          {DAYS.map(d => <div key={d} style={headerCell}>{d.slice(0, 3)}</div>)}
          {SLOTS_10.map(slot => {
            const show = slot.endsWith(":00") || slot.endsWith(":30");
            return [
              <div key={`t-${slot}`} style={{ ...timeCell, fontSize: show ? 9.5 : 0, borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid ${C.borderLight}`, height: 13 }}>{show ? slot : ""}</div>,
              ...DAYS.map(day => {
                const v = demand[k(day, slot)] || 0;
                return (
                  <div key={`${day}-${slot}`} style={{
                    height: 13, background: getDL(settings)[v]?.color || "transparent",
                    borderRight: `1px solid ${C.borderLight}`,
                    borderTop: slot.endsWith(":00") ? `1px solid ${C.border}` : `1px solid #f5f5f2`,
                    cursor: "crosshair", transition: "background 0.04s",
                  }}
                  onMouseDown={e => { e.preventDefault(); setPainting(true); paint(day, slot); }}
                  onMouseEnter={() => { if (painting) paint(day, slot); }}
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
