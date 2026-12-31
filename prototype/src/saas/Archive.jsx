import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { Card, Chip, fmtDateTime, NAVY } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

const TYPES = ["Meeting", "Decision", "Document", "Follow-up"];
const ICON = { Meeting: <Ico name="cal" size={15} />, Decision: <Ico name="scale" size={15} />, Document: <Ico name="clip" size={15} />, "Follow-up": <Ico name="check" size={15} /> };
const CAP = 20000;

const words = (q) => String(q || "").toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
function snippet(text, ws, size = 170) {
  const t = String(text || "").replace(/\s+/g, " ");
  const low = t.toLowerCase();
  const at = ws.map((w) => low.indexOf(w)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (at == null) return t.slice(0, size);
  const start = Math.max(0, at - 50);
  return (start > 0 ? "…" : "") + t.slice(start, start + size) + (start + size < t.length ? "…" : "");
}
function Marked({ text, ws }) {
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{String(text).split(re).map((p, i) => (i % 2 ? <mark key={i} style={{ background: "#F6E3A1", padding: "0 2px", borderRadius: 3 }}>{p}</mark> : p))}</>;
}

// Everything the company has on record, searchable: meetings, decisions, documents and follow-ups.
export default function Archive({ goTo }) {
  const { org, departments } = useWorkspace();
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [type, setType] = useState("All");
  const [dept, setDept] = useState("");

  useEffect(() => {
    (async () => {
      const [m, r, a, d, f] = await Promise.all([
        supabase.from("meetings").select("id, title, scheduled_at, department_id").eq("org_id", org.id).order("scheduled_at", { ascending: false }).limit(300),
        supabase.from("meeting_records").select("meeting_id, summary, transcript_text, minutes").eq("org_id", org.id).limit(300),
        supabase.from("agenda_items").select("id, meeting_id, title, description, status, created_at").eq("org_id", org.id).limit(600),
        supabase.from("documents").select("id, name, meeting_id, summary, extracted_text, created_at").eq("org_id", org.id).eq("status", "indexed").limit(200),
        supabase.from("action_items").select("id, meeting_id, title, owner_name, status, created_at").eq("org_id", org.id).limit(600),
      ]);
      setData({ meetings: m.data || [], records: r.data || [], items: a.data || [], docs: d.data || [], actions: f.data || [] });
    })();
  }, [org.id]);

  const entries = useMemo(() => {
    if (!data) return [];
    const mt = new Map(data.meetings.map((m) => [m.id, m]));
    const rec = new Map(data.records.map((r) => [r.meeting_id, r]));
    const out = [];
    for (const m of data.meetings) {
      const r = rec.get(m.id) || {}; const s = r.summary;
      out.push({ key: `m${m.id}`, type: "Meeting", title: m.title, date: m.scheduled_at, meetingId: m.id, dept: m.department_id,
        text: [m.title, s?.overview, ...(s?.key_points || []), ...(s?.decisions || []), r.minutes, r.transcript_text].filter(Boolean).join(" \n").slice(0, CAP) });
      (s?.decisions || []).forEach((dec, i) => out.push({ key: `d${m.id}-${i}`, type: "Decision", title: dec, date: m.scheduled_at, meetingId: m.id, dept: m.department_id, badge: "Decided in meeting", text: `${dec} ${m.title}` }));
    }
    for (const it of data.items) {
      const m = mt.get(it.meeting_id);
      out.push({ key: `i${it.id}`, type: "Decision", title: it.title, date: it.created_at, meetingId: it.meeting_id, dept: m?.department_id, badge: it.status === "approved" ? "Approved" : it.status === "rejected" ? "Rejected" : "Proposed", tone: it.status === "approved" ? "green" : it.status === "rejected" ? "red" : "gold", text: `${it.title} ${it.description || ""} ${m?.title || ""} ${it.status}` });
    }
    for (const d of data.docs) out.push({ key: `f${d.id}`, type: "Document", title: d.name, date: d.created_at, meetingId: d.meeting_id, dept: mt.get(d.meeting_id)?.department_id, text: `${d.name} ${d.summary || ""} ${d.extracted_text || ""}`.slice(0, CAP) });
    for (const a of data.actions) out.push({ key: `a${a.id}`, type: "Follow-up", title: a.title, date: a.created_at, meetingId: a.meeting_id, dept: mt.get(a.meeting_id)?.department_id, badge: a.status === "done" ? "Done" : a.status === "in_progress" ? "In progress" : "Open", text: `${a.title} ${a.owner_name || ""} ${a.status}`, follow: true });
    return out;
  }, [data]);

  const ws = words(q);
  const results = useMemo(() => {
    const hit = (e) => ws.every((w) => `${e.title} ${e.text}`.toLowerCase().includes(w));
    return entries.filter((e) => (type === "All" || e.type === type) && (!dept || e.dept === dept) && (!ws.length ? e.type === "Decision" || type !== "All" : hit(e)))
      .sort((a, b) => (ws.length ? ws.reduce((n, w) => n + (`${b.title}`.toLowerCase().includes(w) ? 2 : 0) - (`${a.title}`.toLowerCase().includes(w) ? 2 : 0), 0) : 0) || String(b.date).localeCompare(String(a.date)));
  }, [entries, ws.join("|"), type, dept]);
  const counts = useMemo(() => Object.fromEntries(TYPES.map((t) => [t, entries.filter((e) => e.type === t && (!ws.length || ws.every((w) => `${e.title} ${e.text}`.toLowerCase().includes(w)))).length])), [entries, ws.join("|")]);

  return (
    <>
      <h1 className="font-serif text-2xl mb-1" style={{ color: NAVY }}>Archive</h1>
      <p className="text-sm text-slate-500 mb-4">Your company's memory: every meeting, decision, document and follow-up, searchable. Type any words, in any order. Results are found as you type.</p>
      <Card className="mb-3">
        <input autoFocus className="w-full text-base outline-none px-1 py-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g.  budget lab equipment   /   calibration   /   supplier delay" aria-label="Search the archive" />
      </Card>
      <div className="flex gap-1.5 flex-wrap items-center mb-3">
        {["All", ...TYPES].map((t) => <button key={t} onClick={() => setType(t)} className="text-xs px-3 py-1.5 rounded-full" style={type === t ? { background: NAVY, color: "#fff" } : { background: "#fff", color: "#64748B", border: "1px solid #E2E8F0" }}>{t}{t !== "All" ? ` (${counts[t]})` : ""}</button>)}
        <select className="text-xs border border-slate-200 rounded-full px-3 py-1.5 bg-white ml-auto" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department"><option value="">All departments</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      </div>
      <Card title={ws.length ? `${results.length} result${results.length === 1 ? "" : "s"}` : type === "All" ? "Decision register (most recent first)" : type}>
        {data === null ? <p className="text-sm text-slate-400">Loading the archive…</p> : results.length === 0 ? (
          <p className="text-sm text-slate-400">{ws.length ? "Nothing matches. Try fewer or shorter words. (Search matches the words you type, not their meaning. Use Ask AI for questions.)" : "Nothing recorded yet. Decisions appear here once agenda items are approved or rejected, or a meeting summary lists decisions."}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {results.slice(0, 60).map((e) => (
              <li key={e.key} className="py-3">
                <button className="text-left w-full" onClick={() => (e.follow ? goTo("followups") : e.meetingId && goTo("meeting", e.meetingId))}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span aria-hidden>{ICON[e.type]}</span>
                    <span className="text-sm font-medium" style={{ color: NAVY }}><Marked text={e.title} ws={ws} /></span>
                    <Chip>{e.type}</Chip>{e.badge && <Chip tone={e.tone || "slate"}>{e.badge}</Chip>}
                    <span className="text-[11px] text-slate-400 ml-auto">{fmtDateTime(e.date)}</span>
                  </div>
                  {ws.length > 0 && e.text && <div className="text-xs text-slate-500 mt-1 leading-relaxed"><Marked text={snippet(e.text, ws)} ws={ws} /></div>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {results.length > 60 && <p className="text-[11px] text-slate-400 mt-2">Showing the first 60. Add more words to narrow it down.</p>}
      </Card>
    </>
  );
}
