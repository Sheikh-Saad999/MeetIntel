import React, { useEffect, useState } from "react";
import { supabase } from "../supabase.js";
import { minutesText, fmtClock } from "../aiClient.js";
import { Card, Button, useToast, fmtDateTime, inputCls } from "../ui.jsx";

// Formal minutes: an editable document. It can start from the AI summary, and is saved on the meeting.
export default function MinutesPanel({ orgId, meeting, lines, summary, minutes, minutesAt, onSaved }) {
  const { notify, fail } = useToast();
  const [text, setText] = useState(minutes || "");
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(minutes || ""), [minutes]);
  const dirty = text !== (minutes || "");

  const draft = () => {
    if (text.trim() && !window.confirm("Replace the current minutes with a new draft from the AI summary?")) return;
    setText(minutesText(meeting, summary, lines));
  };
  const save = async () => {
    setBusy(true);
    try {
      const upd = await supabase.from("meeting_records").update({ minutes: text }).eq("meeting_id", meeting.id).select("meeting_id, minutes_updated_at");
      if (upd.error) throw upd.error;
      let at = upd.data?.[0]?.minutes_updated_at;
      if (!upd.data?.length) {
        const ins = await supabase.from("meeting_records").insert({ meeting_id: meeting.id, org_id: orgId, minutes: text }).select("minutes_updated_at");
        if (ins.error) throw ins.error;
        at = ins.data?.[0]?.minutes_updated_at;
      }
      onSaved(text, at || new Date().toISOString());
      notify("Minutes saved.");
    } catch (e) { fail(e.message); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(text); notify("Minutes copied."); } catch { fail("Copying was blocked by the browser."); } };
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return fail("The browser blocked the print window. Allow pop-ups for this site.");
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    w.document.write(`<title>Minutes - ${esc(meeting.title)}</title><body style="font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.6"><pre style="white-space:pre-wrap;font-family:inherit">${esc(text)}</pre></body>`);
    w.document.close(); w.focus(); w.print();
  };

  return (
    <Card title="Formal minutes" action={minutesAt ? <span className="text-[11px] text-slate-400">Last saved {fmtDateTime(minutesAt)}</span> : null}>
      <p className="text-xs text-slate-500 mb-3">Write or edit the official minutes here. You can start from the AI summary and then correct it. Only the minutes you save are kept as the official record.</p>
      <div className="flex gap-2 flex-wrap mb-3">
        <Button kind="soft" onClick={draft} disabled={!summary} title={summary ? "" : "Generate the AI summary first"}>✨ Start from the AI summary</Button>
        <Button kind="soft" onClick={copy} disabled={!text.trim()}>Copy</Button>
        <Button kind="soft" onClick={print} disabled={!text.trim()}>Print / save as PDF</Button>
      </div>
      <textarea className={inputCls} rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder={summary ? "Press “Start from the AI summary”, or write the minutes yourself." : "Write the minutes here. (Generate the AI summary first if you want a draft to start from.)"} style={{ fontFamily: "ui-monospace, monospace", fontSize: "13px" }} />
      <div className="flex items-center gap-3 mt-3">
        <Button onClick={save} disabled={busy || !dirty}>{busy ? "Saving…" : dirty ? "Save minutes" : "Minutes saved"}</Button>
        {dirty && <span className="text-[11px] text-amber-700">Unsaved changes</span>}
      </div>
    </Card>
  );
}
