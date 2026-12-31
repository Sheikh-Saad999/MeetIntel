import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { Card, Button, Chip, Field, inputCls, useToast, NAVY, GOLD } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

const NEXT = { open: "in_progress", in_progress: "done", done: "open" };
const LABEL = { open: "Open", in_progress: "In progress", done: "Done" };
const TONE = { open: "slate", in_progress: "gold", done: "green" };
const FILTERS = [["all", "All"], ["open", "Open"], ["in_progress", "In progress"], ["overdue", "Overdue"], ["done", "Done"], ["mine", "Mine"]];
const today = () => new Date().toISOString().slice(0, 10);

export default function FollowUps({ goTo, meetingId }) {
  const { org, me, isAdmin } = useWorkspace();
  const { notify, fail } = useToast();
  const [items, setItems] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("all");
  const [only, setOnly] = useState(meetingId || "");        // "" = every meeting
  const [f, setF] = useState({ title: "", owner: "", due: "", meeting: "" });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [a, m, p] = await Promise.all([
      supabase.from("action_items").select("*").eq("org_id", org.id).order("created_at", { ascending: false }).limit(500),
      supabase.from("meetings").select("id, title").eq("org_id", org.id).order("scheduled_at", { ascending: false }).limit(200),
      supabase.from("memberships").select("user_id, email").eq("org_id", org.id),
    ]);
    if (a.error) return fail(a.error);
    setItems(a.data || []); setMeetings(m.data || []); setMembers(p.data || []);
  };
  useEffect(() => { load(); }, [org.id]);

  const overdue = (i) => i.status !== "done" && i.due_date && i.due_date < today();
  const stats = useMemo(() => {
    const all = items || [];
    const done = all.filter((i) => i.status === "done").length;
    return { total: all.length, open: all.filter((i) => i.status === "open").length, prog: all.filter((i) => i.status === "in_progress").length, done, late: all.filter(overdue).length, pct: all.length ? Math.round((done / all.length) * 100) : 0 };
  }, [items]);
  const mine = (i) => i.owner_user_id === me.userId || (i.owner_name && me.email && i.owner_name.toLowerCase() === me.email.toLowerCase());
  const shown = (items || []).filter((i) => (!only || i.meeting_id === only)).filter((i) => filter === "all" ? true : filter === "overdue" ? overdue(i) : filter === "mine" ? mine(i) : i.status === filter);
  const meetingTitle = (id) => meetings.find((m) => m.id === id)?.title;

  const add = async (e) => {
    e.preventDefault();
    if (f.title.trim().length < 2) return fail("Please describe the task (at least 2 letters).");
    setBusy(true);
    const owner = f.owner.trim();
    const member = members.find((m) => m.email && m.email.toLowerCase() === owner.toLowerCase());
    const { error } = await supabase.from("action_items").insert({ org_id: org.id, meeting_id: f.meeting || null, title: f.title.trim(), owner_name: owner || null, owner_user_id: member?.user_id || null, due_date: f.due || null });
    setBusy(false);
    if (error) return fail(error);
    notify("Follow-up added."); setF({ title: "", owner: "", due: "", meeting: "" }); load();
  };
  const advance = async (i) => {
    const status = NEXT[i.status];
    setItems((cur) => cur.map((x) => (x.id === i.id ? { ...x, status } : x)));       // instant feedback, then confirm
    const { error } = await supabase.from("action_items").update({ status }).eq("id", i.id);
    if (error) { fail(error); load(); } else if (status === "done") notify("Nice, marked as done.");
  };
  const remove = async (i) => {
    if (!window.confirm("Delete this follow-up?")) return;
    const { error } = await supabase.from("action_items").delete().eq("id", i.id);
    if (error) return fail(error); notify("Deleted."); load();
  };

  return (
    <>
      <h1 className="font-serif text-2xl mb-1" style={{ color: NAVY }}>Follow-ups</h1>
      <p className="text-sm text-slate-500 mb-4">Every action item from your meetings in one place. Click a status to move it forward: Open → In progress → Done.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[["Open", stats.open, "#64748B"], ["In progress", stats.prog, "#8A6D1F"], ["Overdue", stats.late, "#B23A2E"], ["Done", stats.done, "#2E7D5B"]].map(([l, v, c]) => (
          <div key={l} className="bg-white rounded-2xl shadow-sm p-4"><div className="text-2xl font-serif" style={{ color: c }}>{v}</div><div className="text-xs text-slate-500">{l}</div></div>
        ))}
      </div>
      <Card className="mb-4">
        <div className="flex items-center gap-3"><span className="text-xs text-slate-500 shrink-0">Completion</span>
          <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${stats.pct}%`, background: GOLD }} /></div>
          <span className="text-xs font-semibold" style={{ color: NAVY }}>{stats.pct}%</span></div>
      </Card>

      <Card title="Add a follow-up" className="mb-4">
        <form onSubmit={add}>
          <Field label="Task"><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Book the HPLC calibration" /></Field>
          <div className="grid md:grid-cols-3 gap-x-3">
            <Field label="Owner"><input className={inputCls} list="owners" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} placeholder="Name or pick a member" /><datalist id="owners">{members.filter((m) => m.email).map((m) => <option key={m.user_id} value={m.email} />)}</datalist></Field>
            <Field label="Due date"><input className={inputCls} type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
            <Field label="From meeting (optional)"><select className={inputCls} value={f.meeting || only} onChange={(e) => setF({ ...f, meeting: e.target.value })}><option value="">None</option>{meetings.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add follow-up"}</Button>
        </form>
      </Card>

      <div className="flex items-center gap-2 flex-wrap mb-3">
        <label className="text-xs text-slate-500" htmlFor="fu-meeting">Meeting</label>
        <select id="fu-meeting" className="text-sm border rounded-lg px-2 py-1.5 bg-white max-w-xs" style={{ borderColor: "#E2E8F0" }} value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">All meetings</option>
          {meetings.filter((m) => (items || []).some((i) => i.meeting_id === m.id) || m.id === only).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
        {only && <button className="text-xs underline text-slate-500" onClick={() => setOnly("")}>Show all</button>}
      </div>
      <div className="flex gap-1.5 flex-wrap mb-3">
        {FILTERS.map(([id, label]) => <button key={id} onClick={() => setFilter(id)} className="text-xs px-3 py-1.5 rounded-full" style={filter === id ? { background: NAVY, color: "#fff" } : { background: "#fff", color: "#64748B", border: "1px solid #E2E8F0" }}>{label}</button>)}
      </div>
      <Card>
        {items === null ? <p className="text-sm text-slate-400">Loading…</p> : shown.length === 0 ? <p className="text-sm text-slate-400">{items.length ? (only ? "No follow-ups for this meeting yet. They appear here when its minutes are approved, or you can add one above." : "Nothing matches this filter.") : "No follow-ups yet. Add one above, or generate an AI summary of a meeting and add its action items."}</p> : (
          <ul className="divide-y divide-slate-100">
            {shown.map((i) => (
              <li key={i.id} className="py-3 flex items-center gap-3 flex-wrap">
                <button onClick={() => advance(i)} title="Click to move to the next status" className="shrink-0"><Chip tone={TONE[i.status]}>{LABEL[i.status]} ›</Chip></button>
                <div className="flex-1 min-w-[12rem]">
                  <div className="text-sm" style={{ color: i.status === "done" ? "#94A3B8" : NAVY, textDecoration: i.status === "done" ? "line-through" : "none" }}>{i.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex gap-2 flex-wrap">
                    {i.owner_name && <span className="inline-flex items-center gap-1"><Ico name="user" size={12} />{i.owner_name}</span>}
                    {i.meeting_id && meetingTitle(i.meeting_id) && <button className="underline" onClick={() => goTo("meeting", i.meeting_id)}><Ico name="cal" size={12} className="mr-1" />{meetingTitle(i.meeting_id)}</button>}
                    {i.source === "ai" && <span className="inline-flex items-center gap-1"><Ico name="spark" size={12} />from AI summary</span>}
                  </div>
                </div>
                {i.due_date && <Chip tone={overdue(i) ? "red" : "slate"}>{overdue(i) ? "Overdue · " : "Due "}{i.due_date}</Chip>}
                {(isAdmin || i.created_by === me.userId) && <button className="text-xs text-slate-300 hover:text-red-700" onClick={() => remove(i)} aria-label="Delete follow-up">✕</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
