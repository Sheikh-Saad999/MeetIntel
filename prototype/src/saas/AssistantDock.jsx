import React, { useEffect, useRef, useState } from "react";
import { useWorkspace } from "./context.jsx";
import { useAsk } from "./useAsk.js";
import { NAVY, GOLD } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

const IDEAS_ALL = ["Summarize the latest meeting", "What is waiting for approval?", "Budget ke baare mein kya faisla hua?"];
const IDEAS_ONE = ["What was decided?", "Who has action items?", "Is meeting mein kya hua?"];

// A floating assistant available on every page. On a meeting's page it answers about that meeting only.
export default function AssistantDock({ page, meetingId, goTo }) {
  const { org } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const scoped = page === "meeting" ? meetingId : null;
  const { messages, loading, send, clear } = useAsk({ orgId: org.id, meetingId: scoped });
  const end = useRef(null);
  useEffect(() => { clear(); }, [scoped]);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: "end" }); }, [messages, loading, open]);
  const ask = (t) => { send(t); setQ(""); };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} aria-label="Open the AI assistant" className="fixed bottom-5 right-5 z-40 rounded-full shadow-lg px-5 py-3 text-sm font-semibold" style={{ background: GOLD, color: NAVY }}>
        <IcoText name="spark">Ask AI</IcoText>
      </button>
    );
  }
  return (
    <div role="dialog" aria-label="AI assistant" className="fixed bottom-5 right-5 z-40 w-[calc(100vw-2.5rem)] sm:w-96 max-h-[75vh] bg-white rounded-2xl shadow-2xl border border-slate-100 flex flex-col">
      <div className="flex items-center gap-2 px-4 py-3 text-white rounded-t-2xl" style={{ background: NAVY }}>
        <span className="font-semibold text-sm flex-1"><IcoText name="spark">AI assistant</IcoText> <span className="font-normal opacity-70">· {scoped ? "this meeting" : "all meetings and files"}</span></span>
        <button className="text-xs opacity-80 hover:opacity-100" onClick={() => { setOpen(false); }} aria-label="Close the assistant">✕</button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[8rem]">
        {messages.length === 0 && (
          <div>
            <p className="text-xs text-slate-500 mb-2">Ask in English or Roman Urdu. Answers come only from your company's records.</p>
            <div className="flex gap-1.5 flex-wrap">{(scoped ? IDEAS_ONE : IDEAS_ALL).map((i) => <button key={i} onClick={() => ask(i)} className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 hover:border-slate-400">{i}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <div className="inline-block max-w-[92%] text-left rounded-2xl px-3 py-2 text-sm leading-relaxed" style={m.role === "user" ? { background: NAVY, color: "#fff" } : m.error ? { background: "#FBE9E7", color: "#B23A2E" } : { background: "#F8F4EE", color: "#334155" }}>
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.sources?.length > 0 && (
                <div className="flex gap-1 flex-wrap mt-2">{m.sources.map((s) => (
                  <button key={s.label} className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600" onClick={() => { setOpen(false); goTo("meeting", s.type === "meeting" ? s.id : s.meetingId); }}><Ico name={s.type === "meeting" ? "cal" : "clip"} size={11} className="mr-1" />{s.title}</button>
                ))}</div>
              )}
              {m.followups?.length > 0 && <div className="flex gap-1 flex-wrap mt-2">{m.followups.map((f) => <button key={f} onClick={() => ask(f)} className="text-[10px] px-2 py-0.5 rounded-full border border-slate-300 text-slate-500">{f}</button>)}</div>}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-400 animate-pulse">Searching your records…</div>}
        <div ref={end} />
      </div>
      <div className="flex gap-2 p-2 border-t border-slate-100">
        <input className="flex-1 px-3 py-2 text-sm outline-none rounded-lg" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && q.trim() && ask(q)} placeholder="Ask a question…" aria-label="Your question to the assistant" />
        <button onClick={() => ask(q)} disabled={loading || !q.trim()} className="px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-40" style={{ background: GOLD, color: NAVY }}>Ask</button>
      </div>
    </div>
  );
}
