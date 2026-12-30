import { missingMinutes } from "./meeting/minutesStatus.js";
import React, { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { Card, Button, Chip, Field, inputCls, useToast, fmtDateTime, NAVY } from "./ui.jsx";

const MODES = ["Face-to-face", "Online", "Hybrid"];
const EMPTY = { title: "", department_id: "", date: "", time: "10:00", mode: "Face-to-face", chair: "", notes: "" };

export default function Meetings({ goTo }) {
  const { org, isAdmin, me, departments } = useWorkspace();
  const { notify, fail } = useToast();
  const [rows, setRows] = useState(null);
  const [mins, setMins] = useState(null);      // meeting id -> minutes status (draft / approved); null = the database cannot say yet
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [problem, setProblem] = useState("");

  const load = async () => {
    const { data, error } = await supabase.from("meetings").select("*").eq("org_id", org.id).order("scheduled_at", { ascending: true });
    if (error) return fail(error);
    setRows(data);
    const r = await supabase.from("meeting_records").select("meeting_id, minutes_status").eq("org_id", org.id).neq("minutes_status", "none");   // an older database has no status: just no chips
    setMins(r.error ? null : Object.fromEntries((r.data || []).map((x) => [x.meeting_id, x.minutes_status])));
  };
  useEffect(() => { load(); }, [org.id]);

  const deptName = (id) => departments.find((d) => d.id === id)?.name;

  const create = async (e) => {
    e.preventDefault();
    // The button is never disabled; instead say exactly what is missing.
    if (f.title.trim().length < 2) return setProblem("Please enter a title for the meeting (at least 2 letters).");
    if (!f.date) return setProblem("Please choose the date of the meeting.");
    if (!f.time) return setProblem("Please choose the time of the meeting.");
    const when = new Date(`${f.date}T${f.time}`);
    if (Number.isNaN(when.getTime())) return setProblem("That date or time is not valid.");
    setProblem("");
    setBusy(true);
    const { error } = await supabase.from("meetings").insert({
      org_id: org.id, title: f.title.trim(), department_id: f.department_id || null, scheduled_at: when.toISOString(),
      mode: f.mode, chair: f.chair.trim() || null, notes: f.notes.trim() || null,
    });
    setBusy(false);
    if (error) return fail(error);
    notify("Meeting scheduled.");
    setF(EMPTY);
    setOpen(false);
    load();
  };

  const cancel = async (id) => {
    if (!window.confirm("Cancel this meeting?")) return;
    const { error } = await supabase.from("meetings").update({ status: "cancelled" }).eq("id", id);
    if (error) return fail(error);
    notify("Meeting cancelled.");
    load();
  };

  const now = Date.now();
  const visible = (rows || []).filter((m) => !filter || m.department_id === filter);
  const isUpcoming = (m) => m.status === "scheduled" && Date.parse(m.scheduled_at) >= now - 2 * 36e5;
  const upcoming = visible.filter(isUpcoming);
  const past = visible.filter((m) => !isUpcoming(m)).sort((a, b) => Date.parse(b.scheduled_at) - Date.parse(a.scheduled_at));

  const copyMeetingLink = async (id) => {
    const url = `${window.location.origin}/#/meeting/${id}`;
    try { await navigator.clipboard.writeText(url); notify("Meeting link copied."); } catch { window.prompt("Copy this link:", url); }
  };

  const MeetingCard = ({ m }) => (
    <li className="py-3 flex gap-3 items-start">
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm" style={{ color: NAVY }}>{m.title}</div>
        <div className="text-xs text-slate-500 mt-0.5">{fmtDateTime(m.scheduled_at)}{m.chair ? ` · Chair: ${m.chair}` : ""}</div>
        {m.notes && <div className="text-xs text-slate-400 mt-1">{m.notes}</div>}
        <div className="flex gap-1.5 mt-1.5 flex-wrap">
          <Chip tone="brand">{deptName(m.department_id) || "Whole organization"}</Chip>
          <Chip>{m.mode}</Chip>
          {m.status === "cancelled" && <Chip tone="red">Cancelled</Chip>}
          {mins && missingMinutes([m], mins).length > 0 && <Chip tone="red">Minutes missing</Chip>}
          {mins?.[m.id] === "approved" && <Chip tone="green">Minutes approved</Chip>}
          {mins?.[m.id] === "draft" && <Chip tone="gold">Minutes awaiting review</Chip>}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <Button kind="soft" onClick={() => goTo("meeting", m.id)}>Open</Button>
        <button className="text-xs text-slate-400 hover:text-slate-600" aria-label={`Copy link to ${m.title}`} onClick={() => copyMeetingLink(m.id)}>🔗 Copy link</button>
        {m.status === "scheduled" && (isAdmin || m.created_by === me.userId) && (
          <button className="text-xs text-slate-400 hover:text-slate-600" onClick={() => cancel(m.id)}>Cancel</button>
        )}
      </div>
    </li>
  );

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-serif text-2xl" style={{ color: NAVY }}>Meetings</h1>
        <Button onClick={() => setOpen(!open)}>{open ? "Close" : "Schedule a meeting"}</Button>
      </div>

      {open && (
        <Card title="New meeting" className="mb-4">
          <form onSubmit={create}>
            <Field label="Title"><input className={inputCls} required minLength={2} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Quarterly quality review" /></Field>
            <div className="grid md:grid-cols-2 gap-x-4">
              <Field label="Department">
                <select className={inputCls} value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })}>
                  <option value="">Whole organization</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
              <Field label="Date" hint={f.date && new Date(`${f.date}T${f.time || "23:59"}`) < new Date() ? "This date is in the past, so the meeting will be listed under Past." : undefined}>
                <input className={inputCls} type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </Field>
              <Field label="Time"><input className={inputCls} type="time" required value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
              <Field label="Mode">
                <select className={inputCls} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
                  {MODES.map((m) => <option key={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Chair"><input className={inputCls} value={f.chair} onChange={(e) => setF({ ...f, chair: e.target.value })} placeholder="Who will chair it" /></Field>
            </div>
            <Field label="Notes / venue"><input className={inputCls} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
            {problem && <p role="alert" className="text-sm mb-3" style={{ color: "#B23A2E" }}>{problem}</p>}
            <Button type="submit" disabled={busy}>{busy ? "Scheduling…" : "Schedule"}</Button>
          </form>
        </Card>
      )}

      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs text-slate-500">Department</span>
        <select className="text-sm border border-slate-200 rounded-lg px-2 py-1 bg-white" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {rows === null ? <p className="text-sm text-slate-400">Loading…</p> : (
        <>
          <Card title={`Upcoming (${upcoming.length})`} className="mb-4">
            {upcoming.length ? <ul className="divide-y divide-slate-100">{upcoming.map((m) => <MeetingCard key={m.id} m={m} />)}</ul>
              : <p className="text-sm text-slate-400">No upcoming meetings. Use “Schedule a meeting” to add one.</p>}
          </Card>
          {past.length > 0 && (
            <Card title={`Past and cancelled (${past.length})`}>
              <ul className="divide-y divide-slate-100">{past.map((m) => <MeetingCard key={m.id} m={m} />)}</ul>
            </Card>
          )}
        </>
      )}
    </>
  );
}
