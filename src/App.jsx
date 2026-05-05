import { useState, useEffect, useCallback } from "react";
import { supabase } from "./lib/supabase";
import { C, F } from "./lib/constants";
import * as data from "./lib/data";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import DemandHeatmap from "./components/DemandHeatmap";
import TeacherPanel from "./components/TeacherPanel";
import AvailabilityView from "./components/AvailabilityView";
import GapView from "./components/GapView";
import RiskAnalysis from "./components/RiskAnalysis";
import SettingsPage from "./components/SettingsPage";
import { PageHead, Spinner, ErrorBanner } from "./components/UI";

export default function App() {
  // ─── Auth state ──────────────────────────────────────────────────────
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_e, sess) => setSession(sess));
    return () => listener.subscription.unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Spinner size={20} />
      </div>
    );
  }
  if (!session) return <Login />;

  return <AppShell session={session} />;
}

function AppShell({ session }) {
  const [tab, setTab] = useState("dashboard");
  const [sub, setSub] = useState("current");
  const [jpOnly, setJpOnly] = useState(false);

  // ─── Data state ──────────────────────────────────────────────────────
  const [teachers, setTeachers] = useState([]);
  const [teacherAvail, setTeacherAvail] = useState({});
  const [demand, setDemand] = useState({});
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authError, setAuthError] = useState(null);

  // ─── Loaders ─────────────────────────────────────────────────────────
  const loadTeachers = useCallback(async () => {
    try { setTeachers(await data.fetchTeachers()); }
    catch (err) { handleError(err); }
  }, []);

  const loadAvail = useCallback(async () => {
    try { setTeacherAvail(await data.fetchAllAvailability()); }
    catch (err) { handleError(err); }
  }, []);

  const loadDemand = useCallback(async () => {
    try { setDemand(await data.fetchDemand()); }
    catch (err) { handleError(err); }
  }, []);

  const loadSettings = useCallback(async () => {
    try { setSettings(await data.fetchSettings()); }
    catch (err) { handleError(err); }
  }, []);

  const handleError = (err) => {
    console.error(err);
    // RLS errors typically come back as "..policy.." messages.
    // If the user isn't allowlisted, surface a clear message.
    if (err?.message?.match(/permission|policy|denied|unauthorized/i)) {
      setAuthError("Your account isn't authorized to access this app yet. Ask an admin to add your email to the allowlist in Supabase.");
    } else {
      setError(err);
    }
  };

  // Initial load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await Promise.all([loadTeachers(), loadAvail(), loadDemand(), loadSettings()]);
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [loadTeachers, loadAvail, loadDemand, loadSettings]);

  // Realtime: refetch the affected slice when something changes server-side
  useEffect(() => {
    if (loading) return;
    const unsub = data.subscribeAll({
      onTeachers: loadTeachers,
      onAvail: loadAvail,
      onDemand: loadDemand,
      onSettings: loadSettings,
    });
    return unsub;
  }, [loading, loadTeachers, loadAvail, loadDemand, loadSettings]);

  // ─── Auth header ─────────────────────────────────────────────────────
  const signOut = async () => { await supabase.auth.signOut(); };

  if (authError) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, padding: "32px 36px", maxWidth: 480, width: "100%" }}>
          <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 8 }}>Access not authorized</h1>
          <p style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.6, marginBottom: 16 }}>{authError}</p>
          <p style={{ fontSize: 12, color: C.textFaint, marginBottom: 16 }}>Signed in as <b>{session.user.email}</b></p>
          <button onClick={signOut} style={{ padding: "8px 18px", borderRadius: 3, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: F }}>Sign out</button>
        </div>
      </div>
    );
  }

  if (loading || !settings) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, fontFamily: F, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.textMuted, fontSize: 13 }}>
          <Spinner size={16} /> Loading data…
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "dashboard", label: "Dashboard" },
    { id: "demand", label: "Demand" },
    { id: "teachers", label: "Teachers" },
    { id: "availability", label: "Availability" },
    { id: "gap", label: "Gap Analysis" },
    { id: "risk", label: "Risk" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: F }}>
      <ErrorBanner error={error} onDismiss={() => setError(null)} />

      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "14px 24px", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, letterSpacing: "-0.03em", color: C.text }}>Schedule Planner</h1>
            <span style={{ fontSize: 11, color: C.textFaint, fontWeight: 400 }}>Supabase + TimeRex</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 11, color: C.textFaint }}>{session.user.email}</span>
            <button onClick={signOut} style={{ padding: "4px 10px", borderRadius: 3, border: `1px solid ${C.border}`, background: C.surface, color: C.textMuted, fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: F }}>Sign out</button>
          </div>
        </div>
        <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${C.border}`, marginBottom: "-14px" }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "8px 16px 10px", border: "none",
              borderBottom: tab === t.id ? `2px solid ${C.text}` : "2px solid transparent",
              fontSize: 12, fontWeight: tab === t.id ? 700 : 500, cursor: "pointer", fontFamily: F,
              background: "transparent", color: tab === t.id ? C.text : C.textMuted, marginBottom: "-1px",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      <div style={{ padding: "24px 24px", maxWidth: 1100, margin: "0 auto" }}>
        {tab === "dashboard" && (
          <div>
            <PageHead title="Dashboard" desc="Operational status, critical times, and forward-looking projection." />
            <Dashboard teachers={teachers} teacherAvail={teacherAvail} demandData={demand} settings={settings} />
          </div>
        )}
        {tab === "demand" && (
          <div>
            <PageHead title="Student Demand Heatmap" desc="Select an intensity level, then paint across the weekly grid." />
            <DemandHeatmap demand={demand} setDemand={setDemand} settings={settings} onError={handleError} />
          </div>
        )}
        {tab === "teachers" && (
          <div>
            <PageHead title="Teacher Management" desc="Add, configure, and paint availability for each teacher." />
            <TeacherPanel teachers={teachers} setTeachers={setTeachers} teacherAvail={teacherAvail} setTeacherAvail={setTeacherAvail} onError={handleError} />
          </div>
        )}
        {tab === "availability" && (
          <div>
            <PageHead title="Teacher Availability" desc="Composite view of all teacher schedules." />
            <div style={{ display: "flex", gap: 3, marginTop: 10, marginBottom: 6 }}>
              {[{ id: "current", l: "Current" }, { id: "deficient", l: "Deficiencies" }].map(s => (
                <button key={s.id} onClick={() => setSub(s.id)} style={{
                  padding: "5px 14px", border: `1px solid ${C.border}`, borderRadius: 3, fontSize: 11,
                  fontWeight: sub === s.id ? 700 : 500, cursor: "pointer", fontFamily: F,
                  background: sub === s.id ? C.text : C.surface, color: sub === s.id ? "#fff" : C.textMuted,
                }}>{s.l}</button>
              ))}
              <label style={{ marginLeft: "auto", fontSize: 11, color: C.textMuted, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                <input type="checkbox" checked={jpOnly} onChange={e => setJpOnly(e.target.checked)} style={{ accentColor: C.text }} />
                Japanese speakers only
              </label>
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
              {teachers.filter(t => !jpOnly || t.japanese).map(t => (
                <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.textMuted }}>
                  <div style={{ width: 8, height: 8, borderRadius: 1, background: t.color }} />{t.name}{t.japanese ? " (JP)" : ""}
                </div>
              ))}
            </div>
            {sub === "deficient" && <div style={{ fontSize: 10.5, color: C.danger, margin: "4px 0 6px" }}>Shaded cells indicate zero coverage during 08:00–21:00.</div>}
            <AvailabilityView teachers={teachers} teacherAvail={teacherAvail} jpOnly={jpOnly} />
          </div>
        )}
        {tab === "gap" && (
          <div>
            <PageHead title="Gap Analysis" desc="Coverage density across the week. Red indicates no coverage, blue indicates strong coverage." />
            <GapView teachers={teachers} teacherAvail={teacherAvail} />
          </div>
        )}
        {tab === "risk" && (
          <div>
            <PageHead title="Risk & Redundancy Analysis" desc="RAID-style redundancy model. Which teachers are single points of failure, and what happens if we lose one or two?" />
            <RiskAnalysis teachers={teachers} teacherAvail={teacherAvail} demandData={demand} settings={settings} />
          </div>
        )}
        {tab === "settings" && (
          <div>
            <PageHead title="Model Settings" desc="Adjust the parameters that drive risk analysis, dashboard alerts, and projections. Changes save automatically." />
            <SettingsPage settings={settings} setSettings={setSettings} onError={handleError} />
          </div>
        )}
      </div>
    </div>
  );
}
