import React, { useState } from "react";
import { useWorkspace } from "./context.jsx";
import { callAI } from "./aiClient.js";
import { Button, useToast, inputCls, NAVY } from "./ui.jsx";

// One click: e-mail everyone in the company (approved minutes, or a meeting notice). The person sees how many will receive it,
// can add a short note, and confirms. Replies go to them.
export default function EmailBlast({ orgId, kind, meetingId, button, title, description, onSent, autoOpen = false }) {
  const { memberCount } = useWorkspace();
  const { notify } = useToast();
  const [open, setOpen] = useState(autoOpen);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const send = async () => {
    setBusy(true); setError("");
    try {
      const out = await callAI("email", { orgId, kind, meetingId, note });
      setDone(out.sent); setOpen(false); setNote("");
      notify(`E-mail sent to ${out.sent} member${out.sent === 1 ? "" : "s"}.`);
      onSent?.(out);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <div className="flex items-center gap-3 flex-wrap">
        <Button kind="soft" onClick={() => { setOpen(true); setDone(null); setError(""); }}>{button}</Button>
        {done != null && <span className="text-xs" style={{ color: "#2E7D5B" }}>✓ Sent to {done} member{done === 1 ? "" : "s"}</span>}
      </div>
    );
  }
  return (
    <div className="rounded-xl p-4 border" style={{ borderColor: "#E7D6C2", background: "#FFFDF8" }} role="dialog" aria-label={title}>
      <div className="text-sm font-semibold" style={{ color: NAVY }}>{title}</div>
      <p className="text-xs text-slate-600 mt-1">{description} It goes to <b>{memberCount ?? "all"} member{memberCount === 1 ? "" : "s"}</b> in one message. Replies come to you.</p>
      <label className="block text-xs text-slate-500 mt-3 mb-1" htmlFor={`note-${kind}`}>Add a short note (optional)</label>
      <textarea id={`note-${kind}`} className={inputCls} rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please read this before Monday." />
      {error && <p className="text-xs mt-2" style={{ color: "#B23A2E" }} role="alert">{error}</p>}
      <div className="flex gap-2 mt-3">
        <Button onClick={send} disabled={busy}>{busy ? "Sending…" : "Send to everyone"}</Button>
        <Button kind="soft" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
      </div>
    </div>
  );
}
