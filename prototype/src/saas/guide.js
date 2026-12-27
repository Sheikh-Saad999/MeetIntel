import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";

// The guided path for a new company. Each step ticks itself when the work really exists in the data.
export const STEPS = [
  { id: "dept", title: "Check your departments", why: "Your company is organised into departments. A starter list for your sector is already there.", how: "Open Settings. Rename, add or remove departments, then press Save departments.", page: "settings", pages: ["settings"], cta: "Open Settings", done: (s) => s.departments > 0 },
  { id: "meeting", title: "Schedule your first meeting", why: "Everything else (agenda, transcript, AI summary) belongs to a meeting.", how: "Press “Schedule a meeting”, type a title, choose the date and time, then press Schedule.", page: "meetings", pages: ["meetings"], cta: "Go to Meetings", done: (s) => s.meetings > 0 },
  { id: "agenda", title: "Add an agenda item", why: "Agenda items are the things the meeting must decide. Each one goes through your approval chain.", how: "Choose the meeting, type what must be decided, then press Submit for approval.", page: "agenda", pages: ["agenda"], cta: "Go to Agenda", done: (s) => s.agenda > 0 },
  { id: "approve", title: "Approve an item", why: "See the approval chain and its time-stamped trail at work.", how: "Press Approve at each stage until the item has its final approval.", page: "approvals", pages: ["approvals"], cta: "Go to Approvals", done: (s) => s.approved > 0 },
  { id: "transcript", title: "Record or paste a transcript", why: "The AI needs the discussion to write a summary. You can speak English, Urdu or Roman Urdu.", how: "Press Open on a meeting. On the Transcript tab press Start live transcription, or paste your notes, press Add to transcript, then Save.", page: "meetings", pages: ["meetings", "meeting"], tab: "transcript", cta: "Open a meeting", done: (s) => s.transcripts > 0 },
  { id: "summary", title: "Generate the AI summary", why: "Get the decisions, action items, concerns and tone of the meeting in seconds.", how: "In the meeting open the AI summary tab and press Generate AI summary.", page: "meetings", pages: ["meetings", "meeting"], tab: "summary", cta: "Open a meeting", done: (s) => s.summaries > 0 },
  { id: "file", title: "Attach a document", why: "Word, Excel and PDF files are read by the AI, so you can ask about them later.", how: "In the meeting open the Files tab and drop a file onto the box.", page: "meetings", pages: ["meetings", "meeting"], tab: "files", cta: "Open a meeting", done: (s) => s.docs > 0 },
  { id: "ask", title: "Ask the AI a question", why: "Ask about any past meeting, decision or file, and see exactly which records the answer came from.", how: "Type a question such as “What was decided about the budget?” and press Ask.", page: "ask", pages: ["ask"], cta: "Go to Ask AI", done: (s) => s.asked },
  { id: "invite", title: "Invite a teammate", why: "Meetings are a team activity. A member joins with a one-time link.", how: "Press Create invite link, then send the link to your teammate.", page: "members", pages: ["members"], cta: "Go to Members", done: (s) => s.members > 1 },
];

export function useGuide(org, departmentCount, memberCount) {
  const [stats, setStats] = useState(null);
  const timer = useRef(null);

  const load = useCallback(async () => {
    const count = (t, f) => { let q = supabase.from(t).select("id", { count: "exact", head: true }).eq("org_id", org.id); if (f) q = f(q); return q.then((r) => r.count ?? 0); };
    const rec = (f) => f(supabase.from("meeting_records").select("meeting_id", { count: "exact", head: true }).eq("org_id", org.id)).then((r) => r.count ?? 0);
    const [meetings, agenda, approved, transcripts, summaries, docs] = await Promise.all([
      count("meetings"), count("agenda_items"), count("agenda_items", (q) => q.eq("status", "approved")),
      rec((q) => q.neq("transcript_text", "")), rec((q) => q.not("summary", "is", null)), count("documents"),
    ]);
    let asked = false;
    try { asked = localStorage.getItem(`mi_asked_${org.id}`) === "1"; } catch { /* private mode */ }
    setStats({ meetings, agenda, approved, transcripts, summaries, docs, asked });
  }, [org.id]);

  useEffect(() => {
    load();
    const onProgress = () => { clearTimeout(timer.current); timer.current = setTimeout(load, 500); };
    window.addEventListener("mi:progress", onProgress);
    return () => { window.removeEventListener("mi:progress", onProgress); clearTimeout(timer.current); };
  }, [load]);

  const s = stats && { ...stats, departments: departmentCount, members: memberCount || 1 };
  const steps = s ? STEPS.map((x, i) => ({ ...x, n: i + 1, ok: x.done(s) })) : [];
  const done = steps.filter((x) => x.ok).length;
  return { ready: !!stats, steps, done, total: STEPS.length, next: steps.find((x) => !x.ok) || null, refresh: load };
}
