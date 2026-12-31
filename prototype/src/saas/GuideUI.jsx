import React, { useEffect } from "react";
import { Button, NAVY, GOLD } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

// ---- the thin bar / banner shown above every page ----
export function GuideBar({ guide, page, goTo, onOpen, celebrate }) {
  const next = guide.next;
  if (celebrate) {
    return (
      <div role="status" className="mb-4 rounded-2xl px-4 py-3 flex items-center gap-3 flex-wrap" style={{ background: "#E4F2EA", color: "#2E7D5B" }}>
        <span className="text-lg" aria-hidden>✓</span>
        <span className="text-sm flex-1"><b>Done:</b> {celebrate}. {next ? <>Next up: <b>{next.title}</b>.</> : "That was the last step. Your workspace is fully set up."}</span>
        {next && <Button onClick={() => goTo(next.page)}>Next step →</Button>}
      </div>
    );
  }
  if (!next) return null;
  if (next.pages.includes(page)) {
    return (
      <div className="mb-4 rounded-2xl p-4 flex gap-3 items-start" style={{ background: "#FFF8E5", borderLeft: `4px solid ${GOLD}` }}>
        <div className="w-9 h-9 rounded-full text-white flex items-center justify-center text-sm font-semibold shrink-0" style={{ background: NAVY }} aria-hidden>{next.n}</div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-slate-500">Step {next.n} of {guide.total}</div>
          <div className="font-semibold" style={{ color: NAVY }}>{next.title}</div>
          <p className="text-sm text-slate-600 mt-0.5">{next.how}</p>
        </div>
        <button className="text-xs underline text-slate-500 shrink-0" onClick={onOpen}>All steps</button>
      </div>
    );
  }
  return (
    <div className="mb-4 rounded-xl px-4 py-2 flex items-center gap-3 flex-wrap text-sm" style={{ background: "#FFF8E5", color: "#6B4A42" }}>
      <Ico name="compass" size={16} />
      <span className="flex-1 min-w-0">Next step ({next.n} of {guide.total}): <b>{next.title}</b></span>
      <Button onClick={() => goTo(next.page)}>{next.cta} →</Button>
      <button className="text-xs underline text-slate-500" onClick={onOpen}>All steps</button>
    </div>
  );
}

// ---- the slide-over with every step ----
export function GuideDrawer({ guide, open, onClose, goTo, onHide }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  const go = (page) => { onClose(); goTo(page); };
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} aria-hidden />
      <aside role="dialog" aria-label="Setup guide" className="relative w-full sm:w-[26rem] bg-white h-full overflow-y-auto shadow-2xl">
        <div className="px-6 py-5 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #5a1014)` }}>
          <div className="flex items-start">
            <div className="flex-1"><div className="text-[11px] uppercase tracking-widest opacity-70">Setup guide</div><div className="font-serif text-xl">Your path to a fully working workspace</div></div>
            <button onClick={onClose} aria-label="Close the guide" className="opacity-80 hover:opacity-100">✕</button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(guide.done / guide.total) * 100}%`, background: GOLD }} /></div>
            <span className="text-xs">{guide.done} of {guide.total}</span>
          </div>
          <p className="text-xs opacity-80 mt-2">Steps tick themselves when you finish them. You can do them in any order.</p>
        </div>
        <ol className="p-4 space-y-3">
          {guide.steps.map((s) => {
            const current = guide.next && guide.next.id === s.id;
            return (
              <li key={s.id} className="rounded-xl p-4" style={s.ok ? { background: "#F4FAF6" } : current ? { background: "#FFF8E5", border: `1.5px solid ${GOLD}` } : { background: "#fff", border: "1px solid #E2E8F0" }}>
                <div className="flex gap-3 items-start">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={s.ok ? { background: "#2E7D5B", color: "#fff" } : { background: current ? NAVY : "#E2E8F0", color: current ? "#fff" : "#64748B" }}>{s.ok ? "✓" : s.n}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold" style={{ color: s.ok ? "#64748B" : NAVY }}>{s.title}</div>
                    {!s.ok && <p className="text-xs text-slate-500 mt-1">{s.why}</p>}
                    {!s.ok && current && <p className="text-xs text-slate-700 mt-2"><b>How:</b> {s.how}</p>}
                    {!s.ok && <div className="mt-3"><Button kind={current ? "primary" : "soft"} onClick={() => go(s.page)}>{current ? `Start: ${s.cta}` : s.cta}</Button></div>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="px-6 pb-6"><button className="text-xs underline text-slate-400" onClick={() => { onHide(); onClose(); }}>Hide the guide bar (you can bring it back from the menu)</button></div>
      </aside>
    </div>
  );
}

// ---- shown once, the first time someone opens a new workspace ----
export function WelcomeModal({ orgName, guide, onStart, onSkip }) {
  const stages = [["cal", "Plan", "Meetings, agenda and approvals"], ["mic", "Run", "Transcript, video call and files"], ["spark", "Review", "AI summary, minutes, follow-ups, Ask AI"]];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" aria-hidden />
      <div role="dialog" aria-label="Welcome" className="relative bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="px-8 py-7 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #5a1014)` }}>
          <div className="text-[11px] uppercase tracking-widest opacity-70">Welcome</div>
          <h2 className="font-serif text-2xl mt-1">{orgName} is ready</h2>
          <p className="text-sm opacity-90 mt-2">MeetIntel takes a meeting from planning to AI summary. We will guide you through it in about 10 minutes.</p>
        </div>
        <div className="px-8 py-6">
          <div className="grid grid-cols-3 gap-3 mb-5">
            {stages.map(([i, t, d]) => <div key={t} className="rounded-xl bg-slate-50 p-3 text-center"><div className="mx-auto w-10 h-10 rounded-xl grid place-items-center" style={{ background: "#F9E7E4", color: NAVY }}><Ico name={i} size={20} /></div><div className="text-sm font-semibold mt-1" style={{ color: NAVY }}>{t}</div><div className="text-[11px] text-slate-500 mt-0.5">{d}</div></div>)}
          </div>
          <p className="text-sm text-slate-600 mb-5">There are <b>{guide.total} short steps</b>. Each one tells you exactly where to click, and ticks itself when you finish it.</p>
          <div className="flex gap-3 flex-wrap">
            <Button onClick={onStart}>Start the guided setup →</Button>
            <Button kind="soft" onClick={onSkip}>I will explore on my own</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
