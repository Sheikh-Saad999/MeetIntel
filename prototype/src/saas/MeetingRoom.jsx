import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { useLiveTranscript } from "./useLiveTranscript.js";
import { useVideoMeeting } from "./useVideoMeeting.js";
import { useAiUsage, callAI, minutesText } from "./aiClient.js";
import { Chip, Button, Card, useToast, fmtDateTime, NAVY, GOLD } from "./ui.jsx";
import FilesPanel from "./meeting/FilesPanel.jsx";
import TranscriptPanel from "./meeting/TranscriptPanel.jsx";
import SummaryPanel from "./meeting/SummaryPanel.jsx";
import MinutesPanel from "./meeting/MinutesPanel.jsx";
import EmailBlast from "./EmailBlast.jsx";
import MinutesProgress from "./meeting/MinutesProgress.jsx";
import VideoPanel from "./meeting/VideoPanel.jsx";
import { isOver } from "./meeting/minutesStatus.js";
import { enoughToSummarize, saveMinutesText, toMinutes, EMPTY_MINUTES, MINUTES_COLS } from "./meeting/minutesFlow.js";
import { Ico, IcoText } from "./icons.jsx";

const TABS = [["transcript", "Transcript"], ["summary", "AI summary"], ["minutes", "Minutes"], ["files", "Files"], ["video", "Video call"]];

export default function MeetingRoom({ meetingId, goTo }) {
  const { org, isAdmin, me, departments, leaveGuard, guide } = useWorkspace();
  const { notify, fail } = useToast();
  const { usage, reload: reloadUsage } = useAiUsage(org.id);

  const [meeting, setMeeting] = useState(undefined);   // undefined = loading, null = not found
  const [tab, setTab] = useState("transcript");
  const [lines, setLines] = useState([]);
  const [saved, setSaved] = useState("[]");
  const [summary, setSummary] = useState(null);
  const [minutes, setMinutes] = useState(EMPTY_MINUTES);
  const [language, setLanguage] = useState("en");
  const [flow, setFlow] = useState({ state: "idle" });      // the automatic minutes pipeline: idle | running | ready | error
  const [finishOpen, setFinishOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileCount, setFileCount] = useState(null);

  useEffect(() => {
    (async () => {
      const read = (cols) => supabase.from("meeting_records").select(cols).eq("meeting_id", meetingId).maybeSingle();
      let [m, r, f] = await Promise.all([
        supabase.from("meetings").select("*").eq("id", meetingId).maybeSingle(),
        read(`transcript, summary, ${MINUTES_COLS}`),
        supabase.from("documents").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId),
      ]);
      if (r.error) {                                        // the database update is pending: still load what exists
        fail(r.error);
        r = await read("transcript, summary, minutes, minutes_updated_at");
        if (r.error) r = await read("transcript, summary");
      }
      setMeeting(m.data || null);
      const t = Array.isArray(r.data?.transcript) ? r.data.transcript : [];
      setLines(t); setSaved(JSON.stringify(t)); savedRef.current = JSON.stringify(t);
      setSummary(r.data?.summary || null);
      if (r.data?.summary?.language) setLanguage(r.data.summary.language);
      setMinutes(toMinutes(r.data));
      setFileCount(f.count ?? 0);
      if (guide?.next?.tab) setTab(guide.next.tab);   // the guide says which tab is needed next
      else if (r.data?.minutes_status === "draft") setTab("minutes");
      else if (r.data?.summary) setTab("summary");
    })();
  }, [meetingId]);

  const dirty = JSON.stringify(lines) !== saved;
  // refs hold the latest values for code that runs later (after a recording stops, in the middle of the pipeline)
  const linesRef = useRef(lines); linesRef.current = lines;
  const savedRef = useRef("[]");
  const summaryRef = useRef(summary); summaryRef.current = summary;
  const minutesRef = useRef(minutes); minutesRef.current = minutes;
  const languageRef = useRef(language); languageRef.current = language;
  const flowBusy = useRef(false);

  const saveTranscript = async () => {
    setSaving(true);
    const snapshot = linesRef.current;
    try {
      const upd = await supabase.from("meeting_records").update({ transcript: snapshot }).eq("meeting_id", meetingId).select("meeting_id");
      if (upd.error) throw upd.error;
      if (!upd.data?.length) {
        const ins = await supabase.from("meeting_records").insert({ meeting_id: meetingId, org_id: org.id, transcript: snapshot });
        if (ins.error) throw ins.error;
      }
      savedRef.current = JSON.stringify(snapshot);
      setSaved(savedRef.current);
      notify("Transcript saved.");
    } catch (e) {
      fail(e.message);
      throw e;
    } finally {
      setSaving(false);
    }
  };
  const ensureSaved = async () => { if (JSON.stringify(linesRef.current) !== savedRef.current) await saveTranscript(); };

  // Transcript -> AI summary -> minutes draft. A person still reviews and approves the result (Minutes tab).
  // `auto` = started by the meeting ending (skips quietly when there is too little to summarize, or when a person has already written or approved minutes).
  const prepareMinutes = async ({ auto = false } = {}) => {
    if (flowBusy.current) return;
    const cur = minutesRef.current;
    if (cur.status === "approved") return;
    if (auto && (!enoughToSummarize(linesRef.current) || (cur.status === "draft" && cur.source === "manual"))) return;
    flowBusy.current = true;
    setFlow({ state: "running", step: 1, auto });
    try {
      await ensureSaved();
      setFlow({ state: "running", step: 2, auto });
      const out = await callAI("summarize", { orgId: org.id, meetingId, language: languageRef.current });
      setSummary(out.summary);
      setFlow({ state: "running", step: 3, auto });
      const text = minutesText(meeting, out.summary, linesRef.current);
      const st = await saveMinutesText({ orgId: org.id, meetingId, text, source: "ai" });
      setMinutes({ ...EMPTY_MINUTES, text, at: st.at, status: st.status, source: "ai" });
      setFlow({ state: "ready", auto });
      setTab("minutes");
    } catch (e) {
      setFlow({ state: "error", message: e.message || "Something went wrong.", auto });
    } finally {
      flowBusy.current = false;
      reloadUsage();
    }
  };

  const live = useLiveTranscript({ orgId: org.id, lines, setLines, onUsage: reloadUsage });
  const video = useVideoMeeting({ orgId: org.id, meetingId, userName: (me.email || "Chair").split("@")[0], lines, setLines, onUsage: reloadUsage });

  // When a recording or call ends and its last segment has been transcribed: save the transcript, then prepare the minutes.
  const armed = useRef(false);
  const wantMinutes = useRef(false);          // set by "Finish meeting": prepare the minutes even if the transcript is short
  const busyCapture = live.status === "recording" || video.state === "in-call";
  useEffect(() => { if (busyCapture) armed.current = true; }, [busyCapture]);
  useEffect(() => {
    if (armed.current && !busyCapture && live.pending === 0 && video.pending === 0 && !saving) {
      armed.current = false;
      const force = wantMinutes.current; wantMinutes.current = false;
      (dirty ? saveTranscript() : Promise.resolve()).then(() => prepareMinutes({ auto: !force })).catch(() => {});
    }
  }, [busyCapture, live.pending, video.pending, dirty]);

  const finish = () => {
    setFinishOpen(false);
    if (busyCapture || live.pending > 0 || video.pending > 0) {
      armed.current = true; wantMinutes.current = true;       // wait for the last words, then continue automatically
      if (live.status === "recording") live.stop();
      if (video.state === "in-call") video.leave();
      return;
    }
    prepareMinutes({ auto: false });
  };

  useEffect(() => {
    if (!dirty && !busyCapture && flow.state !== "running") return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busyCapture, flow.state]);

  useEffect(() => {
    leaveGuard.current = () => {
      if (live.status === "recording" || video.state === "in-call") return window.confirm("A recording is in progress. If you leave this page the recording stops and the last minute may be lost. Leave anyway?");
      if (flowBusy.current) return window.confirm("The minutes are still being prepared. If you leave now they will not be finished. Leave anyway?");
      if (dirty) return window.confirm("You have an unsaved transcript. Leave without saving?");
      return true;
    };
    return () => { leaveGuard.current = null; };
  }, [live.status, video.state, dirty, flow.state]);

  if (meeting === undefined) return <p className="text-sm text-slate-400">Loading the meeting…</p>;
  if (meeting === null) return <div><button className="text-sm underline text-slate-500" onClick={() => goTo("meetings")}>← Meetings</button><p className="mt-4 text-sm text-slate-500">This meeting could not be found.</p></div>;

  const copyLink = async () => {
    const url = `${window.location.origin}/#/meeting/${meetingId}`;
    try { await navigator.clipboard.writeText(url); notify("Link copied. Anyone in your company can open it after logging in."); }
    catch { window.prompt("Copy this link:", url); }
  };
  const dept = departments.find((d) => d.id === meeting.department_id)?.name;
  const canApprove = isAdmin || meeting.created_by === me.userId;
  const canReopen = isAdmin || (!!me.email && minutes.approvedBy === me.email);
  const approved = minutes.status === "approved";
  const minutesMark = approved ? " ✓" : minutes.status === "draft" ? " · Draft" : "";

  return (
    <>
      <button className="text-xs text-slate-500 underline mb-2" onClick={() => goTo("meetings")}>← Meetings</button>
      <div className="flex items-start gap-3 flex-wrap mb-4">
        <div className="flex-1 min-w-0">
          <h1 className="font-serif text-2xl" style={{ color: NAVY }}>{meeting.title}</h1>
          <div className="text-xs text-slate-500 mt-1">{fmtDateTime(meeting.scheduled_at)}{meeting.chair ? ` · Chair: ${meeting.chair}` : ""}</div>
          <div className="flex gap-1.5 mt-2 flex-wrap">
            <Chip tone="brand">{dept || "Whole organization"}</Chip>
            {meeting.status === "cancelled" && <Chip tone="red">Cancelled</Chip>}
            {approved && <Chip tone="green">Minutes approved</Chip>}
            {minutes.status === "draft" && <Chip tone="gold">Minutes awaiting review</Chip>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {!approved && <Button onClick={() => setFinishOpen(!finishOpen)} disabled={flow.state === "running"}>✓ Finish meeting</Button>}
          {canApprove && meeting.status !== "cancelled" && !isOver(meeting) && <Button kind="soft" onClick={() => setNotifyOpen(!notifyOpen)}><IcoText name="mail">E-mail invite</IcoText></Button>}
          <Button kind="soft" onClick={() => goTo("followups", meetingId)}>☑ Follow-ups</Button>
          <Button kind="soft" onClick={copyLink} aria-label="Copy the link to this meeting"><IcoText name="link">Copy link</IcoText></Button>
          <Button kind="soft" onClick={() => goTo("ask")}>Ask AI about all meetings →</Button>
        </div>
      </div>

      {notifyOpen && canApprove && (
        <div className="mb-4"><EmailBlast autoOpen orgId={org.id} kind="meeting" meetingId={meetingId} button="Notify" title="E-mail the meeting details" description="Date, time and chair, with a link that opens this meeting." onSent={() => setNotifyOpen(false)} /></div>
      )}
      {finishOpen && !approved && (
        <Card title="Finish this meeting" className="mb-4">
          <p className="text-sm text-slate-600">The AI will read everything recorded for this meeting and prepare the <b>summary</b> and a draft of the <b>minutes</b>. Nothing becomes official until a person reviews and approves it.</p>
          <ul className="text-xs text-slate-500 mt-2 space-y-0.5 list-disc pl-5">
            <li>An active recording or call is stopped first, and the last words are transcribed.</li>
            <li>It uses one AI request from your plan's monthly allowance.</li>
          </ul>
          <div className="flex items-center gap-3 flex-wrap mt-3">
            <select className="text-sm border border-slate-200 rounded-lg px-2 py-2 bg-white" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language of the summary and minutes">
              <option value="en">Write in English</option>
              <option value="roman-ur">Write in Roman Urdu</option>
            </select>
            <Button onClick={finish}>Finish and prepare minutes</Button>
            <Button kind="soft" onClick={() => setFinishOpen(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      {minutes.status === "none" && isOver(meeting) && flow.state === "idle" && !busyCapture && !finishOpen && (
        <div className="rounded-2xl px-5 py-4 mb-4 flex items-center gap-3 flex-wrap" style={{ background: "#FBE9E7" }} role="alert">
          <div className="flex-1 min-w-[12rem] text-sm" style={{ color: "#B23A2E" }}><b>This meeting has ended, but no minutes were recorded.</b> {lines.length ? "A transcript is on record: press Finish meeting and the AI will draft the minutes." : "Record or paste a transcript (or write the minutes yourself), then press Finish meeting."}</div>
          <Button onClick={() => setFinishOpen(true)}>✓ Finish meeting</Button>
        </div>
      )}
      <MinutesProgress flow={flow} onRetry={() => prepareMinutes({ auto: false })} onDismiss={() => setFlow({ state: "idle" })} />
      {flow.state === "ready" && tab !== "minutes" && (
        <div className="rounded-2xl px-5 py-4 mb-4 flex items-center gap-3 flex-wrap" style={{ background: "#FFF8E5", border: `1px solid ${GOLD}` }}>
          <div className="flex-1 min-w-[12rem] text-sm" style={{ color: NAVY }}><b>The minutes draft is ready.</b> Please review it before it becomes the official record.</div>
          <Button onClick={() => setTab("minutes")}>Review minutes</Button>
        </div>
      )}

      <div className="flex gap-1 mb-4 border-b border-slate-200">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className="px-4 py-2 text-sm -mb-px border-b-2" style={tab === id ? { borderColor: NAVY, color: NAVY, fontWeight: 600 } : { borderColor: "transparent", color: "#64748B" }}>
            {label}{id === "files" && fileCount ? ` (${fileCount})` : ""}{id === "transcript" && lines.length ? ` (${lines.length})` : ""}{id === "summary" && summary ? " ✓" : ""}{id === "minutes" ? minutesMark : ""}{id === "video" && video.state === "in-call" ? " ●" : ""}
          </button>
        ))}
      </div>

      <div hidden={tab !== "transcript"}>
        <TranscriptPanel lines={lines} setLines={setLines} live={live} dirty={dirty} saving={saving} onSave={() => saveTranscript().catch(() => {})} usage={usage} />
      </div>
      <div hidden={tab !== "summary"}>
        <SummaryPanel orgId={org.id} meeting={meeting} lines={lines} summary={summary} onSummary={setSummary} language={language} onLanguage={setLanguage} ensureSaved={ensureSaved} usage={usage} reloadUsage={reloadUsage} />
      </div>
      <div hidden={tab !== "minutes"}>
        <MinutesPanel orgId={org.id} meeting={meeting} lines={lines} summary={summary} minutes={minutes} onMinutes={setMinutes} canApprove={canApprove} canReopen={canReopen} flow={flow} onPrepare={prepareMinutes} />
      </div>
      <div hidden={tab !== "video"}>
        <VideoPanel video={video} />
      </div>
      <div hidden={tab !== "files"}>
        <FilesPanel orgId={org.id} meeting={meeting} isAdmin={isAdmin} me={me} onChanged={async () => { const f = await supabase.from("documents").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId); setFileCount(f.count ?? 0); reloadUsage(); }} />
      </div>
    </>
  );
}
