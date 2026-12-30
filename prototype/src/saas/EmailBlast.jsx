import React, { useEffect, useState } from "react";
import { supabase } from "./supabase.js";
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
  const [who, setWho] = useState("all");          // "all" or "one"
  const [people, setPeople] = useState(null);
  const [one, setOne] = useState("");

  useEffect(() => {                              // the list of members is only needed when "one person" is chosen
    if (!open || who !== "one" || people) return;
    supabase.from("memberships").select("email").eq("org_id", orgId).order("email").then(({ data }) => {
      const list = [...new Set((data || []).map((r) => String(r.email || "").toLowerCase()).filter(Boolean))];
      setPeople(list); if (list.length && !one) setOne(list[0]);
    });
  }, [open, who]);

  const send = async () => {
    setBusy(true); setError("");
    try {
      const out = await callAI("email", { orgId, kind, meetingId, note, ...(who === "one" ? { to: one } : {}) });
      setDone(who === "one" ? one : out.sent); setOpen(false); setNote("");
      notify(who === "one" ? `E-mail sent to ${one}.` : `E-mail sent to ${out.sent} member${out.sent === 1 ? "" : "s"}.`);
      onSent?.(out);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <div className="flex items-center gap-3 flex-wrap">
        <Button kind="soft" onClick={() => { setOpen(true); setDone(null); setError(""); }}>{button}</Button>
        {done != null && <span className="text-xs" style={{ color: "#2E7D5B" }}>✓ Sent to {typeof done === "string" ? done : `${done} member${done === 1 ? "" : "s"}`}</span>}
      </div>
    );
  }
  return (
    <div className="rounded-xl p-4 border" style={{ borderColor: "#E7D6C2", background: "#FFFDF8" }} role="dialog" aria-label={title}>
      <div className="text-sm font-semibold" style={{ color: NAVY }}>{title}</div>
      <p className="text-xs text-slate-600 mt-1">{description} Replies come to you.</p>
      <fieldset className="mt-3">
        <legend className="text-xs text-slate-500 mb-1">Send to</legend>
        <div className="flex gap-4 flex-wrap text-sm text-slate-700">
          <label className="flex items-center gap-1.5"><input type="radio" name={`who-${kind}`} checked={who === "all"} onChange={() => setWho("all")} /> Everyone ({memberCount ?? "all"} member{memberCount === 1 ? "" : "s"})</label>
          <label className="flex items-center gap-1.5"><input type="radio" name={`who-${kind}`} checked={who === "one"} onChange={() => setWho("one")} /> One person</label>
        </div>
        {who === "one" && (
          <select className={`${inputCls} mt-2`} aria-label="Member to send to" value={one} onChange={(e) => setOne(e.target.value)} disabled={!people}>
            {!people && <option>Loading…</option>}
            {(people || []).map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        )}
      </fieldset>
      <label className="block text-xs text-slate-500 mt-3 mb-1" htmlFor={`note-${kind}`}>Add a short note (optional)</label>
      <textarea id={`note-${kind}`} className={inputCls} rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please read this before Monday." />
      {error && <p className="text-xs mt-2" style={{ color: "#B23A2E" }} role="alert">{error}</p>}
      <div className="flex gap-2 mt-3">
        <Button onClick={send} disabled={busy || (who === "one" && !one)}>{busy ? "Sending…" : who === "one" ? "Send to this person" : "Send to everyone"}</Button>
        <Button kind="soft" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
      </div>
    </div>
  );
}
