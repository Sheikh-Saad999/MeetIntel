import React, { useState } from "react";
import { callAI } from "./aiClient.js";
import { useWorkspace } from "./context.jsx";
import { Button, useToast } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

// Admin only: e-mails the people who still owe minutes (the person who scheduled each meeting, and admins for drafts).
// Nothing is sent by itself in the background; an admin chooses when to nudge.
export default function RemindPeople() {
  const { org, isAdmin } = useWorkspace();
  const { notify, fail } = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  if (!isAdmin) return null;

  const send = async () => {
    setBusy(true);
    try {
      const out = await callAI("email", { orgId: org.id, kind: "reminders" });
      setAsking(false);
      if (out.nothing) setResult("Nobody else to remind. The people responsible are you, or have no e-mail address.");
      else {
        setResult(`✓ Reminder sent to ${out.sent} ${out.sent === 1 ? "person" : "people"}.${out.failed?.length ? ` ${out.failed.length} could not be sent.` : ""}`);
        notify("Reminders sent.");
      }
    } catch (e) { fail(e.message); }
    setBusy(false);
  };

  return (
    <li className="py-2 text-sm">
      {!asking ? (
        <div className="flex items-center gap-3 flex-wrap">
          <span aria-hidden className="w-8 h-8 rounded-lg grid place-items-center shrink-0" style={{ background: "#F6EFE8", color: "#8A6D1F" }}><Ico name="mail" size={16} /></span><span className="flex-1 text-slate-600">Remind the people who still owe minutes</span>
          <Button kind="soft" onClick={() => { setAsking(true); setResult(""); }}>Send reminders</Button>
          {result && <span className="text-xs w-full" style={{ color: "#2E7D5B" }}>{result}</span>}
        </div>
      ) : (
        <div role="dialog" aria-label="Send reminders" className="rounded-xl border p-3" style={{ borderColor: "#E7DCCB", background: "#FFFBF2" }}>
          <p className="text-xs text-slate-600 mb-2">One e-mail goes to each person who scheduled a meeting that ended without approved minutes (and admins are asked to review drafts). You are not e-mailed. Each person gets one message listing their meetings.</p>
          <div className="flex gap-2"><Button onClick={send} disabled={busy}>{busy ? "Sending…" : "Send reminders"}</Button><Button kind="soft" onClick={() => setAsking(false)} disabled={busy}>Cancel</Button></div>
        </div>
      )}
    </li>
  );
}
