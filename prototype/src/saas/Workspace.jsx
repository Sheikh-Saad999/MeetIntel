import React, { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "./supabase.js";
import { WorkspaceCtx } from "./context.jsx";
import { NAVY, GOLD, OrgAvatar, ToastProvider, ToastReset, Button } from "./ui.jsx";
import Overview from "./Overview.jsx";
import Meetings from "./Meetings.jsx";
import Agenda from "./Agenda.jsx";
import Approvals from "./Approvals.jsx";
import Members from "./Members.jsx";
import Settings from "./Settings.jsx";
import MeetingRoom from "./MeetingRoom.jsx";
import AskAI from "./AskAI.jsx";
import FollowUps from "./FollowUps.jsx";
import Archive from "./Archive.jsx";
import DecisionSupport from "./DecisionSupport.jsx";
import Billing from "./Billing.jsx";
import AssistantDock from "./AssistantDock.jsx";
import { useGuide } from "./guide.js";
import { GuideBar, GuideDrawer, WelcomeModal } from "./GuideUI.jsx";
import { Ico, IcoText } from "./icons.jsx";

const REQUIRED_SCHEMA = 9;   // must match schema_version() at the end of supabase/schema.sql

const NAV = [
  ["overview", "Overview"],
  ["meetings", "Meetings"],
  ["agenda", "Agenda"],
  ["approvals", "Approvals"],
  ["followups", "Follow-ups"],
  ["archive", "Archive"],
  ["decision", "Decision support"],
  ["ask", "Ask AI"],
  ["members", "Members"],
  ["billing", "Plans & billing"],
  ["settings", "Settings"],
];
const NAV_ICON = { overview: "home", meetings: "cal", agenda: "list", approvals: "check", followups: "tasks", archive: "box", decision: "scale", ask: "spark", members: "users", billing: "card", settings: "gear" };
const PAGES = { overview: Overview, meetings: Meetings, agenda: Agenda, approvals: Approvals, ask: AskAI, followups: FollowUps, archive: Archive, decision: DecisionSupport, members: Members, billing: Billing, settings: Settings, meeting: MeetingRoom };

// A meeting has its own address: https://<app>/#/meeting/<id>. It survives login, so a link e-mailed or pasted to a colleague opens that meeting.
const MEETING_HASH = /^#\/meeting\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const viewFromHash = () => {
  const m = MEETING_HASH.exec(typeof window === "undefined" ? "" : window.location.hash);
  return m ? { page: "meeting", meetingId: m[1].toLowerCase() } : { page: "overview", meetingId: null };
};

export default function Workspace({ membership, userId, onChange, onSignOut }) {
  const org = membership.organizations;
  const [view, setView] = useState(viewFromHash);
  const leaveGuard = useRef(null);   // a page can ask "really leave?" (recording / unsaved transcript)
  const goTo = (page, meetingId = null) => {
    if (leaveGuard.current && !leaveGuard.current()) return;
    setView({ page, meetingId });
    try { const u = new URL(window.location.href); u.hash = page === "meeting" && meetingId ? `/meeting/${meetingId}` : ""; window.history.replaceState(null, "", u.href); } catch { /* address bar not available */ }
  };
  useEffect(() => {                                   // a pasted link while the app is already open
    const onHash = () => { const v = viewFromHash(); if (v.page === "meeting") { if (leaveGuard.current && !leaveGuard.current()) return; setView(v); } };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [dbOutdated, setDbOutdated] = useState(false);
  const flag = (k) => { try { return localStorage.getItem(`${k}_${org.id}`) === "1"; } catch { return false; } };
  const setFlag = (k, v) => { try { v ? localStorage.setItem(`${k}_${org.id}`, "1") : localStorage.removeItem(`${k}_${org.id}`); } catch { /* private mode */ } };
  const [guideOff, setGuideOff] = useState(() => flag("mi_guide_off"));
  const [welcomed, setWelcomed] = useState(() => flag("mi_welcome_seen"));
  const [drawer, setDrawer] = useState(false);
  const [celebrate, setCelebrate] = useState(null);
  const page = view.page;
  const [core, setCore] = useState({ departments: [], stages: [], plans: [], sectorName: "", memberCount: null });

  const loadCore = useCallback(async () => {
    const [d, st, p, s, m] = await Promise.all([
      supabase.from("departments").select("id, name").eq("org_id", org.id).order("created_at"),
      supabase.from("approval_stages").select("position, name").eq("org_id", org.id).order("position"),
      supabase.from("plans").select("*").order("sort_order"),
      supabase.from("sectors").select("name").eq("id", org.sector_id).maybeSingle(),
      supabase.from("memberships").select("user_id", { count: "exact", head: true }).eq("org_id", org.id),
    ]);
    setCore({
      departments: d.data || [],
      stages: st.data || [],
      plans: p.data || [],
      sectorName: s.data?.name || "",
      memberCount: m.count ?? null,
    });
  }, [org.id, org.sector_id]);
  useEffect(() => { loadCore(); }, [loadCore, org.plan_id]);

  useEffect(() => {
    supabase.rpc("schema_version").then(({ data, error }) => setDbOutdated(!!error || Number(data) < REQUIRED_SCHEMA));   // a missing function also means the update was never applied
  }, [org.id]);

  const guide = useGuide(org, core.departments.length, core.memberCount);
  const doneIds = useRef(null);
  useEffect(() => {
    if (!guide.ready || core.memberCount === null) return;   // wait until the company's own data has loaded, so loading is not mistaken for progress
    const now = new Set(guide.steps.filter((x) => x.ok).map((x) => x.id));
    if (doneIds.current) {
      const fresh = guide.steps.find((x) => x.ok && !doneIds.current.has(x.id));
      if (fresh) { setCelebrate(fresh.title); const t = setTimeout(() => setCelebrate(null), 12000); doneIds.current = now; return () => clearTimeout(t); }
    }
    doneIds.current = now;
  }, [guide.done, guide.ready, core.memberCount]);
  useEffect(() => setCelebrate(null), [view.page]);
  useEffect(() => { if (guide.ready) guide.refresh(); }, [view.page, view.meetingId]);   // re-check the steps whenever the person moves around

  const plan = core.plans.find((p) => p.id === org.plan_id);
  const value = {
    org,
    isAdmin: membership.role === "admin",
    me: { userId, email: membership.email, approvalStage: membership.approval_stage },
    ...core,
    plan,
    reloadCore: loadCore,
    leaveGuard,
    guide,
    reloadOrg: onChange,
  };
  const Page = PAGES[page];

  return (
    <ToastProvider>
      <WorkspaceCtx.Provider value={value}>
        <ToastReset page={view.page} />
        <div className="min-h-screen md:flex" style={{ background: "#FBF7F2" }}>
          <aside className="md:w-60 md:min-h-screen bg-white border-b md:border-b-0 md:border-r border-slate-100 md:flex md:flex-col">
            <div className="flex items-center gap-3 px-4 py-4">
              <OrgAvatar org={org} />
              <div className="min-w-0">
                <div className="font-serif truncate" style={{ color: NAVY }}>{org.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{core.sectorName}</div>
              </div>
            </div>
            {guide.ready && (
              <button onClick={() => { if (guideOff) { setGuideOff(false); setFlag("mi_guide_off", false); } setDrawer(true); }} aria-label="Open the setup guide" className="mx-3 mb-3 text-left rounded-xl px-3 py-2.5" style={{ background: "#FFF8E5", border: "1px solid #F0E2B6" }}>
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: NAVY }}><span className="inline-flex items-center gap-1.5"><Ico name="compass" size={14} />Setup guide</span><span>{guide.done}/{guide.total}</span></div>
                <div className="h-1.5 rounded-full bg-white mt-2 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(guide.done / guide.total) * 100}%`, background: "#C9A227" }} /></div>
                <div className="text-[11px] text-slate-500 mt-1.5 truncate">{guide.next ? `Next: ${guide.next.title}` : "All steps complete ✓"}</div>
              </button>
            )}
            <nav className="flex md:flex-col gap-1 px-2 pb-2 md:pb-0 overflow-x-auto md:flex-1">
              {NAV.map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => goTo(id)}
                  className="text-left text-sm px-3 py-2 rounded-lg whitespace-nowrap inline-flex items-center gap-2.5"
                  style={(page === "meeting" ? "meetings" : page) === id ? { background: NAVY, color: "#fff", fontWeight: 600 } : { color: "#475569" }}
                >
                  <Ico name={NAV_ICON[id]} size={16} />{label}
                </button>
              ))}
            </nav>
            <div className="hidden md:block px-4 py-4 space-y-2 border-t border-slate-100">
              <div className="text-[11px] text-slate-400 truncate">{membership.email} · {membership.role === "admin" ? "Admin" : "Member"}</div>
              <Button kind="soft" className="w-full" onClick={onSignOut}>Sign out</Button>
            </div>
          </aside>

          <main className="flex-1 min-w-0 px-4 md:px-8 py-6 max-w-5xl">
            {dbOutdated && (
              <div role="alert" className="mb-4 rounded-xl px-4 py-3 text-sm" style={{ background: "#FFF4D6", color: "#7A5B00" }}>
                A database update is pending, so some pages (Follow-ups, Minutes, AI, files) will show errors until it is applied. Open Supabase → SQL Editor, paste the <b>whole</b> latest <b>schema.sql</b>, press Run, then refresh this page.
              </div>
            )}
            {guide.ready && !guideOff && <GuideBar guide={guide} page={page} goTo={goTo} onOpen={() => setDrawer(true)} celebrate={celebrate} />}
            <Page goTo={goTo} meetingId={view.meetingId} key={view.meetingId || page} />
            <div className="md:hidden mt-8 flex gap-2">
              <Button kind="soft" onClick={onSignOut}>Sign out</Button>
            </div>
          </main>
          <GuideDrawer guide={guide} open={drawer} onClose={() => setDrawer(false)} goTo={goTo} onHide={() => { setGuideOff(true); setFlag("mi_guide_off", true); }} />
          {guide.ready && !welcomed && guide.done <= 1 && page === "overview" && (
            <WelcomeModal orgName={org.name} guide={guide} onSkip={() => { setWelcomed(true); setFlag("mi_welcome_seen", true); }} onStart={() => { setWelcomed(true); setFlag("mi_welcome_seen", true); if (guide.next) goTo(guide.next.page); }} />
          )}
          {page !== "ask" && <AssistantDock page={page} meetingId={view.meetingId} goTo={goTo} />}
        </div>
      </WorkspaceCtx.Provider>
    </ToastProvider>
  );
}
