import React from "react";
import { Button, NAVY, GOLD } from "../ui.jsx";

const STEPS = ["Saving the transcript", "Writing the summary with AI", "Drafting the minutes"];

// Shown above the meeting tabs while the minutes are being prepared (or if that failed).
export default function MinutesProgress({ flow, onRetry, onDismiss }) {
  if (flow.state === "running") {
    return (
      <div className="rounded-2xl bg-white shadow-sm p-5 mb-4 border-l-4" style={{ borderColor: GOLD }} role="status" aria-live="polite">
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: NAVY }}>
          <span className="inline-block w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: GOLD }} />
          {flow.auto ? "The meeting has ended. Preparing the minutes…" : "Preparing the minutes…"}
        </div>
        <ol className="mt-3 space-y-1.5">
          {STEPS.map((label, i) => {
            const n = i + 1, done = flow.step > n, now = flow.step === n;
            return (
              <li key={label} className="flex items-center gap-2 text-sm" style={{ color: done ? "#2E7D5B" : now ? "#334155" : "#94A3B8" }}>
                <span className="w-5 text-center">{done ? "✓" : now ? "…" : "○"}</span>{label}
              </li>
            );
          })}
        </ol>
        <p className="text-[11px] text-slate-400 mt-3">This usually takes up to a minute. You can keep reading the transcript meanwhile.</p>
      </div>
    );
  }
  if (flow.state === "error") {
    return (
      <div className="rounded-2xl p-4 mb-4 flex items-start gap-3 flex-wrap" style={{ background: "#FBE9E7" }} role="alert">
        <div className="flex-1 min-w-[14rem]">
          <div className="text-sm font-semibold" style={{ color: "#B23A2E" }}>The minutes could not be prepared automatically</div>
          <div className="text-sm mt-0.5" style={{ color: "#B23A2E" }}>{flow.message}</div>
          <div className="text-[11px] text-slate-500 mt-1">Your transcript is safe. You can try again, or write the minutes yourself in the Minutes tab.</div>
        </div>
        <div className="flex gap-2"><Button onClick={onRetry}>Try again</Button><Button kind="soft" onClick={onDismiss}>Dismiss</Button></div>
      </div>
    );
  }
  return null;
}
