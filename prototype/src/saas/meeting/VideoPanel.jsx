import React, { useEffect, useRef } from "react";
import { Card, Button, ErrorBox, useToast, NAVY, GOLD } from "../ui.jsx";
import { fmtClock } from "../aiClient.js";
import { Ico, IcoText } from "../icons.jsx";

function Tile({ p }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = p.videoTrack ? new MediaStream([p.videoTrack]) : null; }, [p.videoTrack]);
  return (
    <div className="relative rounded-xl overflow-hidden bg-slate-800 aspect-video" style={p.speaking ? { boxShadow: `0 0 0 3px ${GOLD}` } : undefined}>
      {p.videoTrack ? <video ref={ref} autoPlay playsInline muted={p.local} className="w-full h-full object-cover" /> : (
        <div className="w-full h-full flex items-center justify-center text-white text-xl font-semibold" style={{ background: "#475569" }}>{(p.name || "?").slice(0, 2).toUpperCase()}</div>
      )}
      <div className="absolute bottom-1.5 left-1.5 bg-black/55 rounded-full px-2 py-0.5 text-white text-xs">{p.name}{!p.audioOn && <Ico name="micoff" size={12} className="ml-1" />}</div>
    </div>
  );
}

export default function VideoPanel({ video }) {
  const { notify, fail } = useToast();
  const inCall = video.state === "in-call";
  const copy = async () => { try { await navigator.clipboard.writeText(video.inviteUrl); notify("Invite link copied."); } catch { fail("Copying was blocked by the browser."); } };
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center gap-3 flex-wrap">
          {inCall ? <Button kind="danger" onClick={video.leave}>Leave the call</Button> : <Button onClick={video.join} disabled={video.state === "connecting"}>{video.state === "connecting" ? "Connecting…" : <IcoText name="video">Start the video call</IcoText>}</Button>}
          {inCall && <><Button kind="soft" onClick={video.toggleMic}>{video.micOn ? "Mute" : "Unmute"}</Button><Button kind="soft" onClick={video.toggleCam}>{video.camOn ? "Camera off" : "Camera on"}</Button><span className="text-xs text-red-700">● {fmtClock(video.elapsed)}</span></>}
          {video.pending > 0 && <span className="text-xs text-amber-700">Transcribing… {video.pending}</span>}
        </div>
        <p className="text-xs text-slate-500 mt-3">Everyone who opens the invite link joins this call, no account needed. Each person's voice is transcribed separately under their own name and added to the meeting's Transcript tab. Keep this page open during the call.</p>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <code className="text-xs bg-slate-50 rounded-lg px-3 py-1.5 text-slate-600 truncate max-w-full">{video.inviteUrl}</code>
          <Button kind="soft" onClick={copy}>Copy invite link</Button>
        </div>
        <ErrorBox onDismiss={video.dismissError}>{video.error}</ErrorBox>
        {video.failed > 0 && <div className="mt-2 text-xs text-slate-600">{video.failed} piece{video.failed > 1 ? "s" : ""} of speech could not be written down yet. <button className="underline" onClick={() => video.retryFailed()}>Try again now</button> (the app also tries again by itself).</div>}
      </Card>
      {inCall && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{video.participants.map((p) => <Tile key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}
