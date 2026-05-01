import { C, F, FM } from "../lib/constants";

export const headerCell = { padding: "8px 4px", fontSize: 10, fontWeight: 600, color: C.textMuted, textAlign: "center", background: C.accentLight, borderBottom: `1px solid ${C.border}`, letterSpacing: "0.06em", textTransform: "uppercase", fontFamily: F };
export const timeCell = { padding: "0 6px", fontFamily: FM, fontSize: 10, color: C.textFaint, display: "flex", alignItems: "center", background: "#fafaf8", borderRight: `1px solid ${C.border}` };
export const fLabel = { display: "block", fontSize: 10, fontWeight: 600, color: C.textMuted, marginBottom: 4, letterSpacing: "0.04em", fontFamily: F };
export const fInput = { padding: "8px 12px", borderRadius: 4, border: `1px solid ${C.border}`, fontSize: 13, fontFamily: F, width: "100%", boxSizing: "border-box", outline: "none", background: "#fff", color: C.text };

export function PageHead({ title, desc, action }) {
  return (
    <div style={{ marginBottom: 12, display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: C.text, letterSpacing: "-0.02em" }}>{title}</h2>
        {desc && <p style={{ margin: "4px 0 0", fontSize: 12, color: C.textMuted }}>{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, sub, good, bad }) {
  const accent = good ? C.success : bad ? C.danger : C.text;
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "12px 14px", borderLeft: `3px solid ${accent}` }}>
      <div style={{ fontSize: 10, fontWeight: 600, color: C.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: accent, letterSpacing: "-0.02em", marginTop: 2, fontFamily: F }}>{value}</div>
      <div style={{ fontSize: 10.5, color: C.textFaint, marginTop: 1 }}>{sub}</div>
    </div>
  );
}

export function Spinner({ size = 14 }) {
  return (
    <span style={{
      display: "inline-block", width: size, height: size,
      border: `2px solid ${C.border}`, borderTopColor: C.text,
      borderRadius: "50%", animation: "spin 0.7s linear infinite",
      verticalAlign: "middle",
    }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </span>
  );
}

export function ErrorBanner({ error, onDismiss }) {
  if (!error) return null;
  return (
    <div style={{ position: "fixed", bottom: 16, right: 16, padding: "10px 14px", background: C.dangerLight, border: `1px solid ${C.danger}66`, fontSize: 12, color: C.danger, maxWidth: 360, zIndex: 200, display: "flex", gap: 10, alignItems: "flex-start", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
      <div style={{ flex: 1 }}>{typeof error === "string" ? error : error.message || "An error occurred"}</div>
      <button onClick={onDismiss} style={{ background: "transparent", border: "none", color: C.danger, cursor: "pointer", fontSize: 16, padding: 0, lineHeight: 1 }}>×</button>
    </div>
  );
}
