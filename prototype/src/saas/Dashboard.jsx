import { missingMinutes } from "./meeting/minutesStatus.js";
import React, { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { Card, Button, Chip, fmtDateTime, NAVY, GOLD } from "./ui.jsx";
import { itemState, canDecide } from "./approvalMath.js";
import RemindPeople from "./RemindPeople.jsx";
import { Ico } from "./icons.jsx";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Bars({ rows, color = NAVY }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex items-end gap-2 h-28">
      {rows.map((r) => (
        <div key={r.label} className="flex-1 flex flex-col items-center justify-end h-full">
          <div className="text-[10px] text-slate-500 mb-0.5">{r.value || ""}</div>
          <div className="w-full rounded-t-md transition-all duration-700" style={{ height: `${Math.max(r.value ? 6 : 2, (r.value / max) * 78)}%`, background: r.value ? color : "#E2E8F0", opacity: r.current ? 1 : 0.75 }} />
          <div className="text-[10px] text-slate-400 mt-1">{r.label}</div>
        </div>
      ))}
    </div>
  );
}

// Real numbers from the company's own data, plus what needs the signed-in person's attention right now.
export default function Dashboard({ goTo }) {
  const { org, isAdmin, me, stages } = useWorkspace();
  const [d, setD] = useState(null);

  useEffect(() => {
    (async () => {
      const [m, a, f, dec, doc, mins] = await Promise.all([
        supabase.from("meetings").select("id, title, scheduled_at, status, created_by").eq("org_id", org.id).limit(1000),
        supabase.from("agenda_items").select("id, title, status, created_at, meeting_id").eq("org_id", org.id).limit(1000),
        supabase.from("action_items").select("id, title, status, due_date, owner_user_id").eq("org_id", org.id).limit(1000),
        supabase.from("approval_decisions").select("item_id, action, decided_at, stage_position").eq("org_id", org.id).limit(3000),
        supabase.from("documents").select("id", { count: "exact", head: true }).eq("org_id", org.id),
        supabase.from("meeting_records").select("meeting_id, minutes_status").eq("org_id", org.id).neq("minutes_status", "none").limit(1000),   // an older database errors: then nothing is flagged
      ]);
      setD({ meetings: m.data || [], items: a.data || [], actions: f.data || [], decisions: dec.data || [], docs: doc.count ?? 0, minutes: mins.error ? null : Object.fromEntries((mins.data || []).map((r) => [r.meeting_id, r.minutes_status])) });
    })();
  }, [org.id]);

  if (!d) return <Card className="mb-4"><p className="text-sm text-slate-400">Loading your dashboard…</p></Card>;

  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { y: x.getFullYear(), m: x.getMonth(), label: MONTHS[x.getMonth()], current: i === 5 }; });
  const perMonth = months.map((mo) => ({ ...mo, value: d.meetings.filter((x) => x.status === "scheduled" && new Date(x.scheduled_at).getFullYear() === mo.y && new Date(x.scheduled_at).getMonth() === mo.m).length }));
  const items = { approved: d.items.filter((i) => i.status === "approved").length, pending: d.items.filter((i) => i.status === "pending").length, rejected: d.items.filter((i) => i.status === "rejected").length };
  const totalItems = items.approved + items.pending + items.rejected;
  const done = d.actions.filter((a) => a.status === "done").length;
  const todayStr = now.toISOString().slice(0, 10);
  const late = d.actions.filter((a) => a.status !== "done" && a.due_date && a.due_date < todayStr).length;

  // what needs ME
  const byItem = new Map(); d.decisions.forEach((x) => { if (!byItem.has(x.item_id)) byItem.set(x.item_id, []); byItem.get(x.item_id).push(x); });
  const mineToApprove = d.items.filter((i) => i.status === "pending").filter((i) => {
    const st = itemState({ ...i, created_at: i.created_at }, (byItem.get(i.id) || []).sort((a, b) => a.stage_position - b.stage_position), stages.length);
    return canDecide({ isAdmin, approvalStage: me.approvalStage }, st.position);
  });
  const myTasks = d.actions.filter((a) => a.status !== "done" && a.owner_user_id === me.userId);
  const myLate = myTasks.filter((a) => a.due_date && a.due_date < todayStr).length;
  const soon = d.meetings.filter((x) => x.status === "scheduled" && new Date(x.scheduled_at) >= now && new Date(x.scheduled_at) < new Date(now.getTime() + 7 * 864e5)).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  const Row = ({ icon, text, cta, to, hot }) => (
    <li className="flex items-center gap-3 py-2.5"><span aria-hidden className="w-8 h-8 rounded-lg grid place-items-center shrink-0" style={{ background: hot ? "#FBE9E7" : "#F6EFE8", color: hot ? "#B23A2E" : NAVY }}><Ico name={icon} size={16} /></span><span className="text-sm flex-1" style={{ color: hot ? "#B23A2E" : "#334155" }}>{text}</span><Button kind="soft" onClick={() => (Array.isArray(to) ? goTo(...to) : goTo(to))}>{cta}</Button></li>
  );
  // minutes drafts that this person is allowed to approve (an admin, or the person who scheduled the meeting)
  const canAct = (x) => isAdmin || x.created_by === me.userId;
  const myDrafts = d.meetings.filter((x) => d.minutes?.[x.id] === "draft" && canAct(x));
  const noMinutes = missingMinutes(d.meetings, d.minutes).filter(canAct).sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
  const nothing = !mineToApprove.length && !myTasks.length && !soon.length && !myDrafts.length && !noMinutes.length;

  return (
    <div className="space-y-4 mb-4">
      <Card title="Needs your attention">
        {nothing ? <p className="text-sm text-slate-500"><Ico name="check" size={16} className="mr-1.5" style={{ color: "#2E7D5B" }} />You are all caught up. Nothing is waiting for you.</p> : (
          <ul className="divide-y divide-slate-100">
            {mineToApprove.length > 0 && <Row icon="clock" text={`${mineToApprove.length} agenda item${mineToApprove.length > 1 ? "s" : ""} waiting for your approval`} cta="Review" to="approvals" hot />}
            {myDrafts.length > 0 && <Row icon="note" text={myDrafts.length === 1 ? `The minutes of “${myDrafts[0].title}” are waiting for your review` : `${myDrafts.length} sets of minutes are waiting for your review`} cta={myDrafts.length === 1 ? "Review" : "Meetings"} to={myDrafts.length === 1 ? ["meeting", myDrafts[0].id] : "meetings"} hot />}
            {noMinutes.length > 0 && <Row icon="alert" text={noMinutes.length === 1 ? `“${noMinutes[0].title}” has ended but no minutes were recorded` : `${noMinutes.length} meetings have ended but have no minutes yet`} cta={noMinutes.length === 1 ? "Prepare minutes" : "Meetings"} to={noMinutes.length === 1 ? ["meeting", noMinutes[0].id] : "meetings"} hot />}
            {(noMinutes.length > 0 || myDrafts.length > 0) && <RemindPeople />}
            {myTasks.length > 0 && <Row icon="check" text={`${myTasks.length} follow-up${myTasks.length > 1 ? "s" : ""} assigned to you${myLate ? `, ${myLate} overdue` : ""}`} cta="Open" to="followups" hot={myLate > 0} />}
            {soon.length > 0 && <Row icon="cal" text={`${soon.length} meeting${soon.length > 1 ? "s" : ""} in the next 7 days, the next one is “${soon[0].title}” (${fmtDateTime(soon[0].scheduled_at)})`} cta="Meetings" to="meetings" />}
          </ul>
        )}
      </Card>

      <div className="grid md:grid-cols-3 gap-4">
        <Card title="Meetings per month" tilt><Bars rows={perMonth} /></Card>
        <Card title="Agenda items" tilt>
          {totalItems === 0 ? <p className="text-sm text-slate-400">No agenda items yet.</p> : (
            <>
              <div className="flex h-4 rounded-full overflow-hidden mb-3">{[["approved", "#2E7D5B"], ["pending", GOLD], ["rejected", "#C0392B"]].map(([k, c]) => items[k] ? <div key={k} style={{ width: `${(items[k] / totalItems) * 100}%`, background: c }} title={`${k}: ${items[k]}`} /> : null)}</div>
              <div className="flex gap-1.5 flex-wrap"><Chip tone="green">{items.approved} approved</Chip><Chip tone="gold">{items.pending} pending</Chip><Chip tone="red">{items.rejected} rejected</Chip></div>
              <p className="text-[11px] text-slate-400 mt-2">{totalItems ? Math.round((items.approved / totalItems) * 100) : 0}% of all items have been approved.</p>
            </>
          )}
        </Card>
        <Card title="Follow-ups" tilt>
          {d.actions.length === 0 ? <p className="text-sm text-slate-400">No follow-ups yet.</p> : (
            <>
              <div className="text-3xl font-serif" style={{ color: NAVY }}>{Math.round((done / d.actions.length) * 100)}%</div>
              <div className="text-xs text-slate-500 mb-2">completed ({done} of {d.actions.length})</div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(done / d.actions.length) * 100}%`, background: GOLD }} /></div>
              {late > 0 && <p className="text-xs mt-2" style={{ color: "#B23A2E" }}>{late} overdue</p>}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
