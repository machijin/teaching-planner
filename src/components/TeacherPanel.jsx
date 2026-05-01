import { useState } from "react";
import { C, F, FM } from "../lib/constants";
import { fLabel, fInput } from "./UI";
import AvailPainter from "./AvailPainter";
import * as data from "../lib/data";

export default function TeacherPanel({ teachers, setTeachers, teacherAvail, setTeacherAvail, onError }) {
  const [editId, setEditId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [paintId, setPaintId] = useState(null);
  const [fd, setFd] = useState({ name: "", japanese: false, color: "#2874a6", capacity: 1, timerex: "" });
  const [busy, setBusy] = useState(false);

  const startEdit = t => {
    setEditId(t.id);
    setFd({ name: t.name, japanese: t.japanese, color: t.color, capacity: t.capacity || 1, timerex: t.timerex || "" });
    setShowAdd(false);
  };
  const startAdd = () => {
    setShowAdd(true); setEditId(null);
    setFd({ name: "", japanese: false, color: "#2874a6", capacity: 1, timerex: "" });
  };

  const save = async () => {
    if (!fd.name.trim()) return;
    setBusy(true);
    try {
      if (editId) {
        const updated = await data.updateTeacher(editId, fd);
        setTeachers(prev => prev.map(t => t.id === editId ? updated : t));
        setEditId(null);
      } else {
        const created = await data.createTeacher(fd);
        setTeachers(prev => [...prev, created]);
        setShowAdd(false);
      }
    } catch (err) { onError?.(err); }
    finally { setBusy(false); }
  };

  const remove = async (id) => {
    if (!confirm("Remove this teacher and all their availability data? This cannot be undone.")) return;
    setBusy(true);
    try {
      await data.deleteTeacher(id);
      setTeachers(prev => prev.filter(t => t.id !== id));
      setTeacherAvail(prev => { const n = { ...prev }; delete n[id]; return n; });
      if (paintId === id) setPaintId(null);
    } catch (err) { onError?.(err); }
    finally { setBusy(false); }
  };

  const setAvailFor = (teacherId) => (fnOrValue) => {
    setTeacherAvail(prev => ({
      ...prev,
      [teacherId]: typeof fnOrValue === "function" ? fnOrValue(prev[teacherId] || {}) : fnOrValue,
    }));
  };

  return (
    <div>
      {/* Workflow */}
      <div style={{ display: "flex", gap: 0, marginBottom: 16, border: `1px solid ${C.border}`, background: C.surface, overflow: "hidden" }}>
        {[
          ["1", "Add teacher", "Name & language"],
          ["2", "Configure", "Color & TimeRex URL"],
          ["3", "Set availability", "Paint weekly grid"],
          ["4", "Verify", "Review in gap analysis"],
        ].map(([n, t, d], i) => (
          <div key={n} style={{ flex: 1, padding: "12px 14px", borderRight: i < 3 ? `1px solid ${C.border}` : "none" }}>
            <div style={{ fontFamily: FM, fontSize: 10, color: C.textFaint, marginBottom: 2 }}>{n}.</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.text, lineHeight: 1.3 }}>{t}</div>
            <div style={{ fontSize: 10.5, color: C.textMuted, marginTop: 1 }}>{d}</div>
          </div>
        ))}
      </div>

      <div style={{ background: C.surface, border: `1px solid ${C.border}`, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 72px 48px 1.5fr 60px 160px", padding: "8px 14px", background: C.accentLight, borderBottom: `1px solid ${C.border}`, fontSize: 10, fontWeight: 600, color: C.textFaint, textTransform: "uppercase", letterSpacing: "0.06em" }}>
          <span>Name</span><span>Japanese</span><span></span><span>TimeRex URL</span><span>Cap</span><span style={{ textAlign: "right" }}>Actions</span>
        </div>

        {teachers.map((t, i) => {
          if (editId === t.id) return <FormRow key={t.id} fd={fd} setFd={setFd} onSave={save} onCancel={() => setEditId(null)} isNew={false} busy={busy} />;
          const ip = paintId === t.id;
          return (
            <div key={t.id} style={{
              display: "grid", gridTemplateColumns: "1fr 72px 48px 1.5fr 60px 160px", padding: "10px 14px",
              alignItems: "center", borderBottom: i < teachers.length - 1 ? `1px solid ${C.borderLight}` : "none",
              background: ip ? `${t.color}08` : C.surface, transition: "background 0.1s",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 6, height: 24, borderRadius: 1, background: t.color }} />
                <span style={{ fontWeight: 600, fontSize: 13, color: C.text }}>{t.name}</span>
              </div>
              <span style={{ fontSize: 10.5, fontWeight: 600, color: t.japanese ? C.success : C.textFaint }}>{t.japanese ? "Yes" : "No"}</span>
              <div style={{ width: 16, height: 16, borderRadius: 2, background: t.color, opacity: 0.8 }} />
              <div style={{ fontFamily: FM, fontSize: 10, color: C.textFaint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.timerex || "—"}</div>
              <span style={{ fontFamily: FM, fontSize: 11, color: C.textMuted }}>{t.capacity || 1}</span>
              <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                <Btn label={ip ? "Painting" : "Schedule"} active={ip} color={t.color} onClick={() => setPaintId(ip ? null : t.id)} />
                <Btn label="Edit" onClick={() => startEdit(t)} />
                <Btn label="Remove" danger onClick={() => remove(t.id)} />
              </div>
            </div>
          );
        })}

        {showAdd && <FormRow fd={fd} setFd={setFd} onSave={save} onCancel={() => setShowAdd(false)} isNew={true} busy={busy} />}
      </div>

      {!showAdd && (
        <button onClick={startAdd} style={{
          marginTop: 10, width: "100%", padding: "11px", border: `1px dashed ${C.textFaint}`,
          background: "transparent", cursor: "pointer", fontFamily: F, fontSize: 12, fontWeight: 600, color: C.textMuted,
        }}>+ Add teacher</button>
      )}

      {paintId && (() => {
        const teacher = teachers.find(t => t.id === paintId);
        return teacher ? (
          <AvailPainter
            teacher={teacher}
            avail={teacherAvail[paintId] || {}}
            setAvail={setAvailFor(paintId)}
            onError={onError}
          />
        ) : null;
      })()}
    </div>
  );
}

function Btn({ label, onClick, danger, active, color }) {
  return (
    <button onClick={onClick} style={{
      padding: "4px 10px", borderRadius: 3, cursor: "pointer", fontFamily: F, fontSize: 10, fontWeight: 600,
      border: active ? `1.5px solid ${color}` : `1px solid ${danger ? C.danger + "44" : C.border}`,
      background: active ? `${color}10` : danger ? C.dangerLight : C.surface,
      color: active ? color : danger ? C.danger : C.textMuted, transition: "all 0.1s",
    }}>{label}</button>
  );
}

function FormRow({ fd, setFd, onSave, onCancel, isNew, busy }) {
  return (
    <div style={{ padding: "14px", background: isNew ? C.successLight : C.accentLight, borderBottom: `1px solid ${C.border}` }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 140px" }}>
          <label style={fLabel}>Name</label>
          <input value={fd.name} onChange={e => setFd(p => ({ ...p, name: e.target.value }))} placeholder="Teacher name" style={fInput} autoFocus />
        </div>
        <div>
          <label style={fLabel}>Speaks Japanese</label>
          <div style={{ display: "flex", gap: 3 }}>
            {[true, false].map(v => (
              <button key={String(v)} onClick={() => setFd(p => ({ ...p, japanese: v }))} style={{
                padding: "7px 14px", borderRadius: 3, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: F,
                border: fd.japanese === v ? `1.5px solid ${C.text}` : `1px solid ${C.border}`,
                background: fd.japanese === v ? (v ? C.successLight : C.accentLight) : C.surface,
                color: fd.japanese === v ? C.text : C.textFaint,
              }}>{v ? "Yes" : "No"}</button>
            ))}
          </div>
        </div>
        <div>
          <label style={fLabel}>Color</label>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ position: "relative", width: 36, height: 34 }}>
              <div style={{ width: 36, height: 34, borderRadius: 3, background: fd.color, border: `1px solid ${C.border}`, cursor: "pointer" }} />
              <input type="color" value={fd.color} onChange={e => setFd(p => ({ ...p, color: e.target.value }))}
                style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer", border: "none", padding: 0 }} />
            </div>
            <input value={fd.color} onChange={e => { if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) setFd(p => ({ ...p, color: e.target.value })); }}
              style={{ ...fInput, width: 84, fontFamily: FM, fontSize: 12, padding: "7px 10px" }} />
          </div>
        </div>
        <div>
          <label style={fLabel}>Capacity</label>
          <input type="number" min="1" max="20" value={fd.capacity || 1}
            onChange={e => setFd(p => ({ ...p, capacity: Math.max(1, parseInt(e.target.value) || 1) }))}
            style={{ ...fInput, width: 64, fontFamily: FM, fontSize: 12, padding: "7px 10px", textAlign: "center" }} />
        </div>
        <div style={{ flex: "2 1 200px" }}>
          <label style={fLabel}>TimeRex URL</label>
          <input value={fd.timerex} onChange={e => setFd(p => ({ ...p, timerex: e.target.value }))} placeholder="https://timerex.net/s/Listening/..."
            style={{ ...fInput, fontFamily: FM, fontSize: 11 }} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
        <button onClick={onSave} disabled={busy} style={{
          padding: "8px 20px", borderRadius: 3, border: "none", background: C.text, color: "#fff",
          fontSize: 12, fontWeight: 600, cursor: busy ? "default" : "pointer", fontFamily: F, opacity: busy ? 0.6 : 1,
        }}>{busy ? "Saving…" : (isNew ? "Add teacher" : "Save")}</button>
        <button onClick={onCancel} disabled={busy} style={{
          padding: "8px 20px", borderRadius: 3, border: `1px solid ${C.border}`, background: C.surface,
          color: C.textMuted, fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: F,
        }}>Cancel</button>
      </div>
    </div>
  );
}
