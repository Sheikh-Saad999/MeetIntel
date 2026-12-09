import React, { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { Card, Button, NAVY, GOLD } from "./ui.jsx";

// A live checklist: each step ticks itself when the work really exists in the company's data.
export default function GettingStarted({ goTo }) {
  const { org, departments, memberCount } = useWorkspace();
  const [n, setN] = useState(null);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(`mi_gs_hidden_${org.id}`) === "1"; } catch { return false; } });

  useEffect(() => {
    const count = (t, f) => { let q = supabase.from(t).select("id", { count: "exact", head: true }).eq("org_id", org.id); if (f) q = f(q); return q.then((r) => r.count ?? 0); };
    Promise.all([
      count("meetings"),
      count("agenda_items"),
      count("agenda_items", (q) => q.eq("status", "approved")),
      supabase.from("meeting_records").select("meeting_id", { count: "exact", head: true }).eq("org_id", org.id).neq("transcript_text", "").then((r) => r.count ?? 0),
      supabase.from("meeting_records").select("meeting_id", { count: "exact", head: true }).eq("org_id", org.id).not("summary", "is", null).then((r) => r.count ?? 0),
      count("documents"),
    ]).then(([meetings, agenda, approved, transcripts, summaries, docs]) => setN({ meetings, agenda, approved, transcripts, summaries, docs }));
  }, [org.id]);

  let asked = false;
  try { asked = localStorage.getItem(`mi_asked_${org.id}`) === "1"; } catch { /* private mode */ }

  const steps = n && [
    ["Set up your departments", departments.length > 0, "settings", "Settings"],
    ["Schedule your first meeting", n.meetings > 0, "meetings", "Schedule"],
    ["Add an agenda item to a meeting", n.agenda > 0, "agenda", "Add item"],
    ["Get an item approved through the whole chain", n.approved > 0, "approvals", "Approve"],
    ["Record or paste a meeting transcript", n.transcripts > 0, "meetings", "Open a meeting"],
    ["Generate an AI summary of a meeting", n.summaries > 0, "meetings", "Open a meeting"],
    ["Attach a Word, Excel or PDF file", n.docs > 0, "meetings", "Open a meeting"],
    ["Ask the AI about your meetings", asked, "ask", "Ask AI"],
    ["Invite a teammate", (memberCount || 1) > 1, "members", "Invite"],
  ];
  const done = steps ? steps.filter((s) => s[1]).length : 0;
  const next = steps ? steps.findIndex((s) => !s[1]) : -1;

  if (hidden) return <button className="text-xs underline text-slate-400 mb-4" onClick={() => { setHidden(false); try { localStorage.removeItem(`mi_gs_hidden_${org.id}`); } catch { /* */ } }}>Show the getting-started checklist</button>;
  return (
    <Card title="Getting started" className="mb-4" action={<button className="text-xs text-slate-400 underline" onClick={() => { setHidden(true); try { localStorage.setItem(`mi_gs_hidden_${org.id}`, "1"); } catch { /* */ } }}>Hide</button>}>
      {!steps ? <p className="text-sm text-slate-400">Checking your progress…</p> : (
        <>
          <div className="flex items-center gap-3 mb-3">
            <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(done / steps.length) * 100}%`, background: GOLD }} /></div>
            <span className="text-xs text-slate-500 shrink-0">{done} of {steps.length} done</span>
          </div>
          {done === steps.length && <p className="text-sm mb-2" style={{ color: "#2E7D5B" }}>🎉 Everything is set up. Your workspace is fully in use.</p>}
          <ul className="divide-y divide-slate-100">
            {steps.map(([label, ok, to, cta], i) => (
              <li key={label} className="py-2 flex items-center gap-3">
                <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0" style={ok ? { background: "#E4F2EA", color: "#2E7D5B" } : { border: "1.5px solid #CBD5E1", color: "transparent" }}>{ok ? "✓" : "·"}</span>
                <span className="text-sm flex-1" style={{ color: ok ? "#94A3B8" : NAVY, textDecoration: ok ? "line-through" : "none" }}>{label}</span>
                {!ok && <Button kind={i === next ? "primary" : "soft"} onClick={() => goTo(to)}>{i === next ? `Next: ${cta} →` : cta}</Button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
