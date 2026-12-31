import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { callAI } from "./aiClient.js";
import { ACCEPT, fileProblem, fmtSize, storeDocument } from "./meeting/fileUpload.js";
import { Card, Button, Chip, Field, inputCls, useToast, StageTracker, fmtDateTime, NAVY } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

export default function Agenda({ goTo }) {
  const { org, stages } = useWorkspace();
  const { notify, fail } = useToast();
  const [meetings, setMeetings] = useState(null);
  const [meetingId, setMeetingId] = useState("");
  const [items, setItems] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [f, setF] = useState({ title: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [staged, setStaged] = useState([]);          // files chosen for the new item, uploaded when it is submitted
  const [docs, setDocs] = useState([]);
  const picker = useRef(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("meetings").select("id, title, scheduled_at, status").eq("org_id", org.id).order("scheduled_at", { ascending: false });
      if (error) return fail(error);
      const usable = (data || []).filter((m) => m.status === "scheduled");
      setMeetings(usable);
      if (usable.length && !meetingId) setMeetingId(usable[0].id);
    })();
  }, [org.id]);

  const loadItems = async (id) => {
    if (!id) { setDocs([]); return setItems([]); }
    const { data, error } = await supabase.from("agenda_items").select("*").eq("meeting_id", id).order("created_at", { ascending: true });
    if (error) return fail(error);
    setItems(data || []);
    const dd = await supabase.from("documents").select("id, name, size_bytes, status, storage_path, agenda_item_id").eq("meeting_id", id).not("agenda_item_id", "is", null).order("created_at", { ascending: true });
    setDocs(dd.data || []);
    if (data?.length) {
      const d = await supabase.from("approval_decisions").select("*").in("item_id", data.map((i) => i.id));
      setDecisions(d.data || []);
    } else setDecisions([]);
  };
  useEffect(() => { loadItems(meetingId); }, [meetingId]);

  const pick = (files) => {
    const ok = [];
    for (const f of files) { const problem = fileProblem(f); if (problem) fail(problem); else ok.push(f); }
    setStaged((cur) => [...cur, ...ok].slice(0, 10));
  };
  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.from("agenda_items").insert({
      org_id: org.id, meeting_id: meetingId, title: f.title.trim(), description: f.description.trim() || null,
    }).select("id").single();
    if (error) { setBusy(false); return fail(error); }
    let attached = 0; const problems = [];
    for (const file of staged) {                       // each file belongs to this agenda item, and the AI reads it so it can answer questions later
      try {
        const docId = await storeDocument({ orgId: org.id, meetingId, agendaItemId: data.id, file });
        attached += 1;
        try { await callAI("index-document", { orgId: org.id, documentId: docId }); } catch { /* it stays attached; "Read with AI" can be retried in the meeting's Files tab */ }
      } catch (err) { problems.push(`“${file.name}”: ${err.message}`); }
    }
    setBusy(false);
    if (attached) window.dispatchEvent(new Event("mi:progress"));
    problems.forEach((m) => fail(m));
    notify(attached ? `Agenda item submitted for approval, with ${attached} file${attached === 1 ? "" : "s"}.` : "Agenda item submitted for approval.");
    setF({ title: "", description: "" }); setStaged([]);
    loadItems(meetingId);
  };
  const openDoc = async (doc) => {
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(doc.storage_path, 60);
    if (error) return fail(error.message);
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const stageNames = stages.map((s) => s.name);
  const approvedCount = (id) => decisions.filter((d) => d.item_id === id && d.action === "approved").length;
  const rejectedAt = (id) => decisions.find((d) => d.item_id === id && d.action === "rejected");

  return (
    <>
      <h1 className="font-serif text-2xl mb-4" style={{ color: NAVY }}>Agenda</h1>

      {meetings === null ? <p className="text-sm text-slate-400">Loading…</p> : meetings.length === 0 ? (
        <Card><p className="text-sm text-slate-500">There are no scheduled meetings yet. Schedule a meeting first, then add its agenda items here.</p></Card>
      ) : (
        <>
          <Card className="mb-4">
            <Field label="Meeting">
              <select className={inputCls} value={meetingId} onChange={(e) => setMeetingId(e.target.value)}>
                {meetings.map((m) => <option key={m.id} value={m.id}>{m.title} · {fmtDateTime(m.scheduled_at)}</option>)}
              </select>
            </Field>
            {meetingId && <button className="text-xs underline text-slate-500 mb-3" onClick={() => goTo("meeting", meetingId)}>Open this meeting's room (transcript, files, AI summary) →</button>}
            <form onSubmit={add}>
              <Field label="New agenda item"><input className={inputCls} required minLength={2} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What should the meeting decide?" /></Field>
              <Field label="Details (optional)"><textarea className={inputCls} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
              <div className="mb-3">
                <div className="text-xs text-slate-500 mb-1">Files for this item (optional)</div>
                <input ref={picker} type="file" multiple className="hidden" accept={ACCEPT} aria-label="Attach files to this agenda item" onChange={(e) => { pick([...e.target.files]); e.target.value = ""; }} />
                <Button type="button" kind="soft" onClick={() => picker.current?.click()} disabled={busy}>＋ Attach files</Button>
                <span className="text-[11px] text-slate-400 ml-2">PDF, Word, Excel, CSV, text or images, up to 10 MB each. The AI will read them, so you can ask about them later.</span>
                {staged.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {staged.map((file, n) => (
                      <li key={`${file.name}-${n}`} className="flex items-center gap-2 text-xs text-slate-600"><Ico name="clip" size={13} />{file.name} <span className="text-slate-400">{fmtSize(file.size)}</span>
                        <button type="button" className="text-slate-300 hover:text-red-700" aria-label={`Remove ${file.name}`} onClick={() => setStaged((cur) => cur.filter((_, i) => i !== n))} disabled={busy}>✕</button></li>
                    ))}
                  </ul>
                )}
              </div>
              <Button type="submit" disabled={busy || !f.title.trim()}>{busy ? (staged.length ? "Uploading files…" : "Submitting…") : "Submit for approval"}</Button>
            </form>
          </Card>

          <Card title={`Agenda items (${items.length})`}>
            {items.length === 0 ? <p className="text-sm text-slate-400">No agenda items for this meeting yet.</p> : (
              <ul className="divide-y divide-slate-100">
                {items.map((it) => (
                  <li key={it.id} className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm" style={{ color: NAVY }}>{it.title}</span>
                      <Chip tone={it.status === "approved" ? "green" : it.status === "rejected" ? "red" : "gold"}>
                        {it.status === "pending" ? `Awaiting ${stageNames[approvedCount(it.id)] || "approval"}` : it.status === "approved" ? "Approved" : "Rejected"}
                      </Chip>
                    </div>
                    {it.description && <div className="text-xs text-slate-500 mt-0.5">{it.description}</div>}
                    <div className="text-[11px] text-slate-400 mt-0.5">Submitted by {it.submitted_by_name || "a member"}</div>
                    {docs.filter((d) => d.agenda_item_id === it.id).map((d) => (
                      <div key={d.id} className="flex items-center gap-2 text-xs mt-1"><Ico name="clip" size={13} /><button className="underline" style={{ color: NAVY }} onClick={() => openDoc(d)}>{d.name}</button><span className="text-slate-400">{fmtSize(d.size_bytes || 0)}</span>{d.status === "indexed" && <Chip tone="green">Read by AI</Chip>}</div>
                    ))}
                    <div className="mt-1.5"><StageTracker stages={stageNames} approved={rejectedAt(it.id) ? rejectedAt(it.id).stage_position - 1 : approvedCount(it.id)} status={it.status} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
