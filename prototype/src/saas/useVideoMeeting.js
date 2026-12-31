import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent } from "livekit-client";
import { createTrackRecorder } from "../recorder.js";
import { callAI } from "./aiClient.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const parseClock = (str) => String(str || "0:00").split(":").map((p) => parseInt(p, 10) || 0).reduce((t, p) => t * 60 + p, 0);

/**
 * A video call for one meeting. Every participant's audio arrives as its own track, is transcribed separately
 * and tagged with their real name, then appended to the meeting's transcript. The room name comes from the
 * meeting's id, so the invite link stays the same for that meeting and cannot be guessed.
 */
export function useVideoMeeting({ orgId, meetingId, userName, lines, setLines, onUsage }) {
  const [state, setState] = useState("idle"); // idle | connecting | in-call | error
  const [participants, setParticipants] = useState([]);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(0);
  const failedSegs = useRef([]);          // pieces of audio the AI could not transcribe yet; kept so they can be tried again

  const linesRef = useRef(lines); useEffect(() => { linesRef.current = lines; }, [lines]);
  const roomRef = useRef(null), ctxRef = useRef(null), timer = useRef(null), queue = useRef(Promise.resolve());
  const recorders = useRef(new Map()), audioEls = useRef(new Map()), base = useRef(0), counter = useRef(0), alive = useRef(true), leaving = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; leave(); }; }, []);

  const roomName = `m-${meetingId}`;
  const inviteUrl = `${window.location.origin}/?join=${roomName}`;

  async function transcribe(seg) {
    const previousLines = linesRef.current.slice(-4).map(({ speaker, english }) => ({ speaker, english }));
    let last;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const out = await callAI("transcribe", { orgId, audioBase64: seg.base64, mimeType: seg.mimeType, previousLines, seconds: Math.ceil(seg.durationSeconds) });
        const fresh = out.lines.map((l) => ({ id: `v-${Date.now()}-${++counter.current}`, speaker: seg.speaker || l.speaker, start: base.current + seg.offsetSeconds + parseClock(l.start), original: l.original, english: l.english }));
        if (alive.current) setLines((cur) => [...cur, ...fresh].sort((a, b) => a.start - b.start));
        onUsage?.();
        return;
      } catch (e) {
        last = e;
        if (e.status === 429) { await sleep(15000); continue; }
        if ([500, 502, 503, 504].includes(e.status)) { await sleep(4000); continue; }        // the AI service was busy for a moment
        if (e instanceof TypeError) { await sleep(3000); continue; }
        throw e;
      }
    }
    throw last;
  }
  function enqueue(seg, retry = false) {
    setPending((p) => p + 1);
    queue.current = queue.current.then(async () => {
      try {
        await transcribe(seg);
        if (!retry && failedSegs.current.length) setTimeout(() => alive.current && retryFailed(true), 1500);   // the AI is answering again: catch up on what was missed
      } catch (e) {
        if (e.status === 402) { if (alive.current) setError(e.message); }
        else { failedSegs.current.push(seg); if (alive.current) { setFailed(failedSegs.current.length); setError(e.message); } }
      } finally { if (alive.current) setPending((p) => p - 1); }
    });
  }
  function retryFailed(quiet = false) {
    const segs = failedSegs.current; failedSegs.current = []; setFailed(0); if (!quiet) setError("");
    segs.forEach((sg) => enqueue(sg, true));
  }

  function sync(room) {
    const local = room.localParticipant;
    const tile = (p, isLocal) => ({
      id: isLocal ? "local" : p.identity, name: isLocal ? "You" : p.name || "Guest", local: isLocal,
      audioOn: isLocal ? local.isMicrophoneEnabled : Array.from(p.audioTrackPublications.values()).some((t) => !t.isMuted),
      speaking: !!p.isSpeaking,
      videoTrack: Array.from(p.videoTrackPublications.values())[0]?.track?.mediaStreamTrack || null,
    });
    if (alive.current) setParticipants([tile(local, true), ...Array.from(room.remoteParticipants.values()).map((p) => tile(p, false))]);
  }

  async function join() {
    if (state === "connecting" || state === "in-call") return;
    setState("connecting"); setError("");
    base.current = linesRef.current.length ? Math.max(...linesRef.current.map((l) => l.start || 0)) + 5 : 0;
    try {
      const ctx = new AudioContext(); ctxRef.current = ctx;
      const res = await fetch("/api/meeting-ai?op=livekit-token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room: roomName, name: userName || "Chair" }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not start the video call.");

      const room = new Room({ adaptiveStream: true, dynacast: true }); roomRef.current = room;
      const attach = (id, track, label) => {
        if (recorders.current.has(id)) return;
        recorders.current.set(id, createTrackRecorder({ track, sharedCtx: ctx, participantLabel: label, onSegment: enqueue, onError: (e) => alive.current && setError(e.message || "Recording error.") }));
      };
      const detach = (id) => { recorders.current.get(id)?.stop(); recorders.current.delete(id); const el = audioEls.current.get(id); if (el) { el.pause(); el.srcObject = null; audioEls.current.delete(id); } };
      room
        .on(RoomEvent.TrackSubscribed, (track, _p, participant) => {
          if (track.kind === "audio") {
            // Chrome gives Web Audio silence for a remote track unless it is also playing in a media element
            const el = new Audio(); el.autoplay = true; el.srcObject = new MediaStream([track.mediaStreamTrack]); el.play().catch(() => {});
            audioEls.current.set(participant.identity, el);
            attach(participant.identity, track.mediaStreamTrack, participant.name || "Guest");
          }
          sync(room);
        })
        .on(RoomEvent.TrackUnsubscribed, (track, _p, participant) => { if (track.kind === "audio") detach(participant.identity); sync(room); })
        .on(RoomEvent.ActiveSpeakersChanged, () => sync(room))
        .on(RoomEvent.LocalTrackPublished, (pub) => { if (pub.kind === "audio" && pub.track) attach("local", pub.track.mediaStreamTrack, userName || "Chair"); sync(room); })
        .on(RoomEvent.ParticipantConnected, () => sync(room))
        .on(RoomEvent.ParticipantDisconnected, (p) => { detach(p.identity); sync(room); })
        .on(RoomEvent.Disconnected, () => leave());
      await room.connect(data.url, data.token);
      await room.localParticipant.enableCameraAndMicrophone();
      setMicOn(true); setCamOn(true); setElapsed(0); setState("in-call");
      timer.current = setInterval(() => setElapsed((n) => n + 1), 1000);
      sync(room);
    } catch (e) {
      setState("error"); setError(e.message || "Could not start the video call.");
      try { await ctxRef.current?.close(); } catch { /* closed */ }
      ctxRef.current = null;
    }
  }

  async function leave() {
    if (leaving.current) return;
    leaving.current = true;
    clearInterval(timer.current);
    recorders.current.forEach((r) => r.stop()); recorders.current.clear();
    audioEls.current.forEach((el) => { el.pause(); el.srcObject = null; }); audioEls.current.clear();
    try { await roomRef.current?.disconnect(); } catch { /* gone */ }
    roomRef.current = null;
    try { await ctxRef.current?.close(); } catch { /* closed */ }
    ctxRef.current = null;
    if (alive.current) { setParticipants([]); setState((s) => (s === "error" ? s : "idle")); }
    leaving.current = false;
  }
  const toggleMic = async () => { const n = !micOn; await roomRef.current?.localParticipant.setMicrophoneEnabled(n); setMicOn(n); };
  const toggleCam = async () => { const n = !camOn; await roomRef.current?.localParticipant.setCameraEnabled(n); setCamOn(n); };

  return { state, participants, micOn, camOn, elapsed, pending, error, failed, retryFailed, inviteUrl, join, leave, toggleMic, toggleCam, dismissError: () => setError("") };
}
