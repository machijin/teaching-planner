import { useState } from "react";
import { supabase } from "../lib/supabase";
import { C, F } from "../lib/constants";

export default function Login() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState(null); // null | "sending" | "sent" | { error }
  const [err, setErr] = useState(null);

  const send = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("sending"); setErr(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) { setErr(error.message); setStatus(null); }
    else setStatus("sent");
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "32px 36px", maxWidth: 400, width: "100%" }}>
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800, letterSpacing: "-0.03em", color: C.text, marginBottom: 4 }}>Schedule Planner</h1>
        <p style={{ margin: 0, fontSize: 12, color: C.textMuted, marginBottom: 24 }}>
          Sign in to continue. We'll email you a magic link — no password required.
        </p>

        {status === "sent" ? (
          <div style={{ padding: "12px 14px", background: C.successLight, border: `1px solid ${C.success}33`, fontSize: 13, color: C.success }}>
            Check your email for a sign-in link from Supabase.
          </div>
        ) : (
          <form onSubmit={send}>
            <label style={{ display: "block", fontSize: 10, fontWeight: 600, color: C.textMuted, marginBottom: 4, letterSpacing: "0.04em" }}>EMAIL</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com" autoFocus
              style={{ width: "100%", padding: "9px 12px", borderRadius: 4, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: F, boxSizing: "border-box", outline: "none", background: "#fff", color: C.text, marginBottom: 12 }}
            />
            <button type="submit" disabled={status === "sending"} style={{
              width: "100%", padding: "10px", borderRadius: 4, border: "none",
              background: C.text, color: "#fff", fontSize: 13, fontWeight: 600,
              cursor: status === "sending" ? "default" : "pointer", fontFamily: F,
              opacity: status === "sending" ? 0.6 : 1,
            }}>{status === "sending" ? "Sending…" : "Send magic link"}</button>
            {err && <div style={{ marginTop: 10, padding: "8px 10px", background: C.dangerLight, border: `1px solid ${C.danger}33`, fontSize: 12, color: C.danger }}>{err}</div>}
          </form>
        )}

        <div style={{ marginTop: 24, paddingTop: 16, borderTop: `1px solid ${C.borderLight}`, fontSize: 11, color: C.textFaint, lineHeight: 1.5 }}>
          Only emails on the team allowlist can sign in. Contact your admin if you need access.
        </div>
      </div>
    </div>
  );
}
