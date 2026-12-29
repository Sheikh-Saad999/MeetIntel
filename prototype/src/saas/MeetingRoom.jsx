import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { useLiveTranscript } from "./useLiveTranscript.js";
import { useVideoMeeting } from "./useVideoMeeting.js";
import { useAiUsage } from "./aiClient.js";
import { Chip, Button, useToast, fmtDateTime, NAVY } from "./ui.jsx";
import FilesPanel from "./meeting/FilesPanel.jsx";
import TranscriptPanel from "./meeting/TranscriptPanel.jsx";
import SummaryPanel from "./meeting/SummaryPanel.jsx";
import MinutesPanel from "./meeting/MinutesPanel.jsx";
import VideoPanel from "./meeting/VideoPanel.jsx";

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
  const [minutes, setMinutes] = useState({ text: "", at: null });
  const [saving, setSaving] = useState(false);
  const [fileCount, setFileCount] = useState(null);

  useEffect(() => {
    (async () => {
      let [m, r, f] = await Promise.all([
        supabase.from("meetings").select("*").eq("id", meetingId).maybeSingle(),
        supabase.from("meeting_records").select("transcript, summary, minutes, minutes_updated_at").eq("meeting_id", meetingId).maybeSingle(),
        supabase.from("documents").select("id", { count: "exact", head: true }).eq("meeting_id", meetingId),
      ]);
      if (r.error) {                                        // e.g. the minutes columns are missing: still load the transcript and summary
        fail(r.error);
        r = await supabase.from("meeting_records").select("transcript, summary").eq("meeting_id", meetingId).maybeSingle();
      }
      setMeeting(m.data || null);
      const t = Array.isArray(r.data?.transcript) ? r.data.transcript : [];
      setLines(t); setSaved(JSON.stringify(t));
      setSummary(r.data?.summary || null);
      setMinutes({ text: r.data?.minutes || "", at: r.data?.minutes_updated_at || null });
      setFileCount(f.count ?? 0);
      if (guide?.next?.tab) setTab(guide.next.tab);   // the guide says which tab is needed next
      else if (r.data?.summary) setTab("summary");
    })();
  }, [meetingId]);

  const dirty = JSON.stringify(lines) !== saved;
  const linesRef = useRef(lines); linesRef.current = lines;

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
      setSaved(JSON.stringify(snapshot));
      notify("Transcript saved.");
    } catch (e) {
      fail(e.message);
      throw e;
    } finally {
      setSaving(false);
    }
  };
  const ensureSaved = async () => { if (JSON.stringify(linesRef.current) !== saved) await saveTranscript(); };

  const live = useLiveTranscript({ orgId: org.id, lines, setLines, onUsage: reloadUsage });
  const video = useVideoMeeting({ orgId: org.id, meetingId, userName: (me.email || "Chair").split("@")[0], lines, setLines, onUsage: reloadUsage });

  // save automatically once a recording has stopped and its last segment has been transcribed
  const armed = useRef(false);
  const busyCapture = live.status === "recording" || video.state === "in-call";
  useEffect(() => { if (busyCapture) armed.current = true; }, [busyCapture]);
  useEffect(() => {
    if (armed.current && !busyCapture && live.pending === 0 && video.pending === 0 && dirty && !saving) { armed.current = false; saveTranscript().catch(() => {}); }
  }, [busyCapture, live.pending, video.pending, dirty]);

  useEffect(() => {
    if (!dirty && !busyCapture) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busyCapture]);

  useEffect(() => {
    leaveGuard.current = () => {
      if (live.status === "recording" || video.state === "in-call") return window.confirm("A recording is in progress. If you leave this page the recording stops and the last minute may be lost. Leave anyway?");
      if (dirty) return window.confirm("You have an unsaved transcript. Leave without saving?");
      return true;
    };
    return () => { leaveGuard.current = null; };
  }, [live.status, video.state, dirty]);

  if (meeting === undefined) return <p className="text-sm text-slate-400">Loading the meeting…</p>;
  if (meeting === null) return <div><button className="text-sm underline text-slate-500" onClick={() => goTo("meetings")}>← Meetings</button><p className="mt-4 text-sm text-slate-500">This meeting could not be found.</p></div>;

  const dept = departments.find((d) => d.id === meeting.department_id)?.name;
  return (
    <>
      <button className="text-xs text-slate-500 underline mb-2" onClick={() => goTo("meetings")}>← Meetings</button>
      <div className="flex items-start gap-3 flex-wrap mb-4">
        <div className="flex-1 min-w-0">
          <h1 className="font-serif text-2xl" style={{ color: NAVY }}>{meeting.title}</h1>
          <div className="text-xs text-slate-500 mt-1">{fmtDateTime(meeting.scheduled_at)}{meeting.chair ? ` · Chair: ${meeting.chair}` : ""}</div>
          <div className="flex gap-1.5 mt-2 flex-wrap"><Chip tone="brand">{dept || "Whole organization"}</Chip><Chip>{meeting.mode}</Chip>{meeting.status === "cancelled" && <Chip tone="red">Cancelled</Chip>}</div>
        </div>
        <Button kind="soft" onClick={() => goTo("ask")}>Ask AI about all meetings →</Button>
      </div>

      <div className="flex gap-1 mb-4 border-b border-slate-200">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className="px-4 py-2 text-sm -mb-px border-b-2" style={tab === id ? { borderColor: NAVY, color: NAVY, fontWeight: 600 } : { borderColor: "transparent", color: "#64748B" }}>
            {label}{id === "files" && fileCount ? ` (${fileCount})` : ""}{id === "transcript" && lines.length ? ` (${lines.length})` : ""}{id === "summary" && summary ? " ✓" : ""}{id === "minutes" && minutes.text ? " ✓" : ""}{id === "video" && video.state === "in-call" ? " ●" : ""}
          </button>
        ))}
      </div>

      <div hidden={tab !== "transcript"}>
        <TranscriptPanel lines={lines} setLines={setLines} live={live} dirty={dirty} saving={saving} onSave={() => saveTranscript().catch(() => {})} usage={usage} />
      </div>
      <div hidden={tab !== "summary"}>
        <SummaryPanel orgId={org.id} meeting={meeting} lines={lines} summary={summary} onSummary={setSummary} ensureSaved={ensureSaved} usage={usage} reloadUsage={reloadUsage} />
      </div>
      <div hidden={tab !== "minutes"}>
        <MinutesPanel orgId={org.id} meeting={meeting} lines={lines} summary={summary} minutes={minutes.text} minutesAt={minutes.at} onSaved={(text, at) => setMinutes({ text, at })} />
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
