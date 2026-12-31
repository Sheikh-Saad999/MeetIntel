import React, { useState } from "react";
import { supabase } from "./supabase.js";
import { callAI, useAiUsage } from "./aiClient.js";
import { useWorkspace } from "./context.jsx";
import { Card, Chip, Button, Field, inputCls, useToast, UsageMeter, NAVY, GOLD } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

const TONE = { approved: "green", rejected: "red", discussed: "gold", unknown: "slate" };

// Before a proposal goes to the approval chain, check it against everything the company has on record.
export default function DecisionSupport({ goTo }) {
  const { org } = useWorkspace();
  const { notify, fail } = useToast();
  const { usage, reload } = useAiUsage(org.id);
  const [f, setF] = useState({ title: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [target, setTarget] = useState("");
  const [adding, setAdding] = useState(false);

  const check = async (e) => {
    e.preventDefault();
    setBusy(true); setOut(null);
    try {
      const r = await callAI("decision-support", { orgId: org.id, title: f.title, description: f.description });
      setOut(r); reload();
      const m = await supabase.from("meetings").select("id, title").eq("org_id", org.id).eq("status", "scheduled").order("scheduled_at", { ascending: false }).limit(100);
      setMeetings(m.data || []); setTarget(m.data?.[0]?.id || "");
    } catch (err) { fail(err.message); } finally { setBusy(false); }
  };
  const addToAgenda = async () => {
    setAdding(true);
    const { error } = await supabase.from("agenda_items").insert({ org_id: org.id, meeting_id: target, title: f.title.trim(), description: f.description.trim() || null });
    setAdding(false);
    if (error) return fail(error);
    notify("Added to the agenda. It now goes through the approval chain."); goTo("approvals");
  };
  const List = ({ title, items, tone, icon }) => items?.length ? (
    <Card title={title}><ul className="space-y-1.5">{items.map((t, i) => <li key={i} className="text-sm flex gap-2" style={{ color: tone || "#334155" }}><span>{icon}</span><span>{t}</span></li>)}</ul></Card>
  ) : null;

  return (
    <>
      <div className="flex items-start gap-4 flex-wrap mb-4">
        <div className="flex-1 min-w-0"><h1 className="font-serif text-2xl" style={{ color: NAVY }}>Decision support</h1>
          <p className="text-sm text-slate-500">Describe a proposal before you submit it. The AI checks it against your past meetings, approved and rejected items and documents, and shows precedents, conflicts and the best route through your approval chain.</p></div>
        <div className="w-56"><UsageMeter usage={usage} /></div>
      </div>
      <Card className="mb-4">
        <form onSubmit={check}>
          <Field label="Proposal"><input className={inputCls} required minLength={3} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Buy a new HPLC machine for the QC lab" /></Field>
          <Field label="Details (amount, reason, department…)"><textarea className={inputCls} rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. PKR 3.5 million, replaces the old unit that fails calibration" /></Field>
          <Button type="submit" disabled={busy || f.title.trim().length < 3}>{busy ? "Checking your records…" : <IcoText name="search">Check against our records</IcoText>}</Button>
        </form>
        {busy && <div className="mt-4 space-y-2 animate-pulse"><div className="h-3 rounded bg-slate-100 w-10/12" /><div className="h-3 rounded bg-slate-100 w-8/12" /></div>}
      </Card>

      {out && (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #5a1014)` }}>
            <div className="text-[11px] uppercase tracking-widest opacity-70 mb-1">What the records show</div>
            <p className="text-sm leading-relaxed">{out.summary}</p>
            {out.recommended_path && <p className="text-sm mt-3 pt-3 border-t border-white/20"><span style={{ color: GOLD }}>Recommended route: </span>{out.recommended_path}</p>}
            {out.chain?.length > 0 && <div className="flex gap-1.5 flex-wrap mt-3">{out.chain.map((s, i) => <span key={i} className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,.15)" }}>{i + 1}. {s}</span>)}</div>}
          </div>
          {out.precedents?.length > 0 && (
            <Card title={`Precedents on record (${out.precedents.length})`}>
              <ul className="divide-y divide-slate-100">{out.precedents.map((p, i) => (
                <li key={i} className="py-2.5"><div className="flex items-center gap-2 flex-wrap"><Chip tone={TONE[p.outcome]}>{p.outcome}</Chip>
                  <button className="text-sm font-medium underline decoration-dotted" style={{ color: NAVY }} onClick={() => goTo("meeting", p.type === "meeting" ? p.id : p.meetingId)}><Ico name={p.type === "meeting" ? "cal" : "clip"} size={13} className="mr-1" />{p.title}</button></div>
                  <p className="text-xs text-slate-600 mt-1">{p.note}</p></li>))}</ul>
            </Card>
          )}
          <div className="grid md:grid-cols-2 gap-4"><List title="Conflicts to resolve" items={out.conflicts} tone="#B23A2E" icon={<Ico name="alert" size={13} />} /><List title="Risks on record" items={out.risks} icon="•" /></div>
          <List title="Suggested next steps" items={out.next_steps} icon="→" />
          <Card title="Go ahead">
            {meetings.length === 0 ? <p className="text-sm text-slate-500">Schedule a meeting first, then add this proposal to its agenda.</p> : (
              <div className="flex gap-2 flex-wrap items-center">
                <select className={inputCls + " !w-auto"} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Meeting">{meetings.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select>
                <Button onClick={addToAgenda} disabled={adding || !target}>{adding ? "Adding…" : "Add as an agenda item"}</Button>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
