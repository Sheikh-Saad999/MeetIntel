import React, { useEffect, useState } from "react";
import { supabase } from "../supabase.js";
import { minutesText } from "../aiClient.js";
import { saveMinutesText, reviewMinutes, parseActionItems, addActionItems } from "./minutesFlow.js";
import EmailBlast from "../EmailBlast.jsx";
import { Card, Button, Chip, useToast, fmtDateTime, inputCls, NAVY, GOLD } from "../ui.jsx";
import { Ico, IcoText } from "../icons.jsx";

const GREEN = "#2E7D5B";

function Steps({ active }) {
  const items = ["Read the draft", "Correct anything that is wrong", "Approve"];
  return (
    <ol className="flex flex-wrap gap-x-5 gap-y-1 text-xs mt-2" style={{ color: "#6B4A42" }}>
      {items.map((t, i) => (
        <li key={t} className="flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center" style={{ background: i === active ? NAVY : "#F3E4D6", color: i === active ? "#fff" : "#6B4A42" }}>{i + 1}</span>{t}
        </li>
      ))}
    </ol>
  );
}

// Formal minutes: drafted by the AI when the meeting ends, reviewed and approved by a person, then locked.
export default function MinutesPanel({ orgId, meeting, lines, summary, minutes, onMinutes, canApprove, canReopen, flow, onPrepare }) {
  const { notify, fail } = useToast();
  const [text, setText] = useState(minutes.text);
  const [busy, setBusy] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [addFollowUps, setAddFollowUps] = useState(true);
  const [history, setHistory] = useState([]);
  useEffect(() => setText(minutes.text), [minutes.text]);

  const approved = minutes.status === "approved";
  const dirty = text !== minutes.text;
  const hasText = text.trim().length > 0;
  const fromAI = minutes.source === "ai";
  const items = parseActionItems(text);
  const working = flow.state === "running";

  const loadHistory = async () => {
    const { data } = await supabase.from("minutes_events").select("id, action, actor_name, at").eq("meeting_id", meeting.id).order("at", { ascending: false }).limit(6);
    setHistory(data || []);
  };
  useEffect(() => { loadHistory(); }, [meeting.id, minutes.status]);

  const save = async () => {
    setBusy("save");
    try {
      const st = await saveMinutesText({ orgId, meetingId: meeting.id, text, source: minutes.source || "manual" });
      onMinutes({ ...minutes, text, at: st.at, status: st.status, source: st.source });
      notify("Minutes saved.");
      return st;
    } catch (e) { fail(e.message); throw e; } finally { setBusy(""); }
  };
  const approve = async () => {
    setBusy("approve");
    try {
      let at = minutes.at;
      if (dirty) {
        const st = await saveMinutesText({ orgId, meetingId: meeting.id, text, source: minutes.source || "manual" });
        at = st.at;
      }
      const next = await reviewMinutes(meeting.id, "approve", at);
      onMinutes(next);
      setConfirming(false);
      let added = 0;
      if (addFollowUps && items.length) { try { added = await addActionItems(orgId, meeting.id, items, fromAI ? "ai" : "manual"); } catch (e) { fail(e.message); } }
      notify(added ? `Minutes approved. ${added} follow-up${added > 1 ? "s" : ""} added.` : "Minutes approved.");
    } catch (e) { fail(e.message); } finally { setBusy(""); }
  };
  const reopen = async () => {
    if (!window.confirm("Reopen these minutes for editing? They go back to being a draft until someone approves them again.")) return;
    setBusy("reopen");
    try { onMinutes(await reviewMinutes(meeting.id, "reopen")); notify("Minutes reopened for editing."); } catch (e) { fail(e.message); } finally { setBusy(""); }
  };
  const fromSummary = () => {
    if (hasText && !window.confirm("Replace the current text with a new draft from the AI summary?")) return;
    setText(minutesText(meeting, summary, lines));
  };
  const regenerate = () => {
    if ((dirty || (hasText && !fromAI)) && !window.confirm("This replaces the current minutes with a new AI draft. Continue?")) return;
    onPrepare({ auto: false });
  };

  const copy = async () => { try { await navigator.clipboard.writeText(text); notify("Minutes copied."); } catch { fail("Copying was blocked by the browser."); } };
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return fail("The browser blocked the print window. Allow pop-ups for this site.");
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    const stamp = approved ? `<p style="margin-top:32px;border-top:1px solid #999;padding-top:10px;font-size:13px">Approved by ${esc(minutes.approvedBy || "")} on ${esc(fmtDateTime(minutes.approvedAt))}</p>` : `<p style="margin-top:32px;font-size:13px;color:#a00">DRAFT: not yet approved</p>`;
    w.document.write(`<title>Minutes - ${esc(meeting.title)}</title><body style="font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.6"><pre style="white-space:pre-wrap;font-family:inherit">${esc(text)}</pre>${stamp}</body>`);
    w.document.close(); w.focus(); w.print();
  };

  // ---------- status banner ----------
  let banner;
  if (approved) {
    banner = (
      <div className="rounded-xl px-4 py-3 mb-4 flex items-center gap-3 flex-wrap" style={{ background: "#E7F3EC" }}>
        <span className="text-lg" style={{ color: GREEN }} aria-hidden>✓</span>
        <div className="flex-1 min-w-[12rem]">
          <div className="text-sm font-semibold" style={{ color: GREEN }}>Approved minutes (official record)</div>
          <div className="text-xs text-slate-600">Approved by {minutes.approvedBy || "a member"}{minutes.approvedAt ? ` on ${fmtDateTime(minutes.approvedAt)}` : ""}. The text is locked.</div>
        </div>
        {canReopen && <Button kind="soft" onClick={reopen} disabled={!!busy}>{busy === "reopen" ? "Reopening…" : "Reopen for editing"}</Button>}
      </div>
    );
  } else if (hasText) {
    banner = (
      <div className="rounded-xl px-4 py-3 mb-4" style={{ background: "#FFF8E5", border: "1px solid #F0E2B6" }}>
        <div className="flex items-center gap-2 flex-wrap">
          <Chip tone="gold">{fromAI ? "AI draft" : "Draft"}</Chip>
          <span className="text-sm font-semibold" style={{ color: NAVY }}>{fromAI ? "The AI wrote this draft from the meeting. A person must review it." : "These minutes are a draft until someone approves them."}</span>
        </div>
        {fromAI && <Steps active={dirty ? 1 : 0} />}
        {!canApprove && <p className="text-xs text-slate-600 mt-2">You can edit this draft. An admin or the person who scheduled the meeting approves it.</p>}
      </div>
    );
  } else {
    banner = (
      <div className="rounded-xl px-4 py-3 mb-4" style={{ background: "#F8F1E8" }}>
        <div className="text-sm font-semibold" style={{ color: NAVY }}>No minutes yet</div>
        <p className="text-xs text-slate-600 mt-0.5">When a meeting ends (the recording stops, or you press <b>Finish meeting</b>), the AI drafts the minutes for you to review. You can also prepare them now.</p>
      </div>
    );
  }

  return (
    <Card title="Formal minutes" action={minutes.at ? <span className="text-[11px] text-slate-400">Last saved {fmtDateTime(minutes.at)}</span> : null}>
      {banner}

      {!approved && !hasText && (
        <div className="flex gap-2 flex-wrap mb-3">
          <Button onClick={() => onPrepare({ auto: false })} disabled={working}>{working ? "Preparing…" : <IcoText name="spark">Prepare minutes with AI</IcoText>}</Button>
          {summary && <Button kind="soft" onClick={fromSummary}>Start from the existing AI summary</Button>}
        </div>
      )}

      {approved ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 whitespace-pre-wrap leading-relaxed text-[14px] text-slate-800" style={{ fontFamily: "Georgia, serif" }} aria-label="Approved minutes">{text}</div>
      ) : (
        <textarea className={inputCls} rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the minutes here, or let the AI draft them." style={{ fontFamily: "ui-monospace, monospace", fontSize: "13px" }} aria-label="Minutes text" />
      )}

      {confirming && !approved && (
        <div className="mt-4 rounded-xl p-4 border" style={{ borderColor: "#E7D6C2", background: "#FFFDF8" }} role="dialog" aria-label="Approve the minutes">
          <div className="text-sm font-semibold" style={{ color: NAVY }}>Approve these minutes?</div>
          <p className="text-xs text-slate-600 mt-1">You confirm that you have read them and that they are correct. They become the official record and are locked. {canReopen ? "" : "Only an admin or you can reopen them later."}</p>
          {items.length > 0 && (
            <label className="flex items-start gap-2 text-sm text-slate-700 mt-3">
              <input type="checkbox" className="mt-1" checked={addFollowUps} onChange={(e) => setAddFollowUps(e.target.checked)} />
              <span>Also add the {items.length} action item{items.length > 1 ? "s" : ""} in these minutes to Follow-ups</span>
            </label>
          )}
          <div className="flex gap-2 mt-3">
            <Button onClick={approve} disabled={!!busy}>{busy === "approve" ? "Approving…" : "Yes, approve"}</Button>
            <Button kind="soft" onClick={() => setConfirming(false)} disabled={!!busy}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap mt-4">
        {!approved && hasText && canApprove && !confirming && (
          <Button onClick={() => setConfirming(true)} disabled={!!busy || working}>{dirty ? "Save & approve…" : "Approve minutes…"}</Button>
        )}
        {!approved && hasText && (
          <Button kind="soft" onClick={save} disabled={!dirty || !!busy}>{busy === "save" ? "Saving…" : dirty ? "Save changes" : "Saved"}</Button>
        )}
        {!approved && hasText && (
          <Button kind="soft" onClick={regenerate} disabled={working || !!busy}>{working ? "Preparing…" : "↻ Regenerate with AI"}</Button>
        )}
        {hasText && <Button kind="soft" onClick={copy}>Copy</Button>}
        {hasText && <Button kind="soft" onClick={print}>Print / save as PDF</Button>}
        {dirty && <span className="text-[11px] text-amber-700">Unsaved changes</span>}
      </div>

      {approved && canApprove && (
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-2">Share</div>
          <EmailBlast orgId={orgId} kind="minutes" meetingId={meeting.id} button="E-mail the approved minutes to everyone" title="E-mail the approved minutes" description="Everyone in the company receives the approved minutes, with the approver's name." />
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-5 pt-3 border-t border-slate-100">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-1.5">History</div>
          <ul className="space-y-1">
            {history.map((h) => (
              <li key={h.id} className="text-xs text-slate-600 flex gap-2">
                <span style={{ color: h.action === "approved" ? GREEN : GOLD }} aria-hidden>●</span>
                <span>{h.action === "approved" ? "Approved" : "Reopened"} by {h.actor_name || "a member"}</span>
                <span className="text-slate-400">{fmtDateTime(h.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
