import React, { useEffect, useState } from "react";
import { callAI } from "./aiClient.js";
import { Card, Button, Chip, useToast } from "./ui.jsx";

// Admin-only: is e-mail switched on for this installation, and a button to test it.
export default function EmailSetup({ orgId }) {
  const { notify, fail } = useToast();
  const [st, setSt] = useState(undefined);        // undefined = loading, null = unavailable
  const [busy, setBusy] = useState(false);
  const check = async () => {
    try { setSt(await callAI("email-status", { orgId })); } catch { setSt(null); }
  };
  useEffect(() => { check(); }, [orgId]);
  const test = async () => {
    setBusy(true);
    try { await callAI("email", { orgId, kind: "test" }); notify("Test e-mail sent to your own address. Check your inbox."); check(); }
    catch (e) { fail(e.message); } finally { setBusy(false); }
  };

  return (
    <Card title="E-mail notifications" className="md:col-span-2">
      {st === undefined && <p className="text-sm text-slate-400">Checking…</p>}
      {st === null && <p className="text-sm text-slate-500">The e-mail status could not be read. Make sure the latest database update was applied, then reload.</p>}
      {st && st.configured && (
        <div className="flex items-center gap-3 flex-wrap">
          <Chip tone="green">Active</Chip>
          <span className="text-sm text-slate-600">Sending from <b>{st.sender}</b>. {st.sentToday} of {st.dailyLimit} e-mails used in the last 24 hours.</span>
          <Button kind="soft" onClick={test} disabled={busy}>{busy ? "Sending…" : "Send me a test e-mail"}</Button>
        </div>
      )}
      {st && !st.configured && (
        <div>
          <div className="flex items-center gap-2 mb-2"><Chip tone="gold">Not set up yet</Chip><span className="text-sm text-slate-600">Turn it on once, for free, using a Gmail account:</span></div>
          <ol className="text-sm text-slate-600 space-y-1.5 list-decimal pl-5">
            <li>Use a Gmail account for the system (a separate one such as <i>yourproject.noreply@gmail.com</i> is best). Turn on <b>2-Step Verification</b> for it.</li>
            <li>In that Google account open <b>Security → App passwords</b>, create one named “MeetIntel” and copy the 16-letter code.</li>
            <li>In <b>Vercel → your project → Settings → Environment Variables</b> add <code>GMAIL_USER</code> (the Gmail address) and <code>GMAIL_APP_PASSWORD</code> (the code). Then <b>Redeploy</b>.</li>
            <li>Come back here and press <b>Check again</b>.</li>
          </ol>
          <p className="text-[11px] text-slate-400 mt-2">Never type this password anywhere except Vercel. Until this is done, the e-mail buttons show a friendly message instead of sending.</p>
          <div className="mt-3"><Button kind="soft" onClick={check}>Check again</Button></div>
        </div>
      )}
    </Card>
  );
}
