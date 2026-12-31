import React from "react";
import { useWorkspace } from "./context.jsx";
import { Card, Button, NAVY, GOLD } from "./ui.jsx";
import { Ico, IcoText } from "./icons.jsx";

// Overview card: the same steps as the guide drawer, always visible on the home page.
export default function GettingStarted({ goTo }) {
  const { guide } = useWorkspace();
  if (!guide.ready) return null;
  if (!guide.next) return <Card className="mb-4"><p className="text-sm" style={{ color: "#2E7D5B" }}><Ico name="check" size={16} className="mr-1.5" />All {guide.total} setup steps are complete. Your workspace is fully in use.</p></Card>;
  return (
    <Card title="Start here" className="mb-4" action={<span className="text-xs text-slate-500">{guide.done} of {guide.total} done</span>}>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-4"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(guide.done / guide.total) * 100}%`, background: GOLD }} /></div>
      <div className="rounded-xl p-4 mb-3 flex gap-3 items-start flex-wrap" style={{ background: "#FFF8E5", border: `1.5px solid ${GOLD}` }}>
        <div className="w-9 h-9 rounded-full text-white flex items-center justify-center text-sm font-semibold shrink-0" style={{ background: NAVY }}>{guide.next.n}</div>
        <div className="flex-1 min-w-[14rem]"><div className="text-[11px] uppercase tracking-wide text-slate-500">Your next step</div><div className="font-semibold" style={{ color: NAVY }}>{guide.next.title}</div><p className="text-sm text-slate-600 mt-0.5">{guide.next.how}</p></div>
        <Button onClick={() => goTo(guide.next.page)}>{guide.next.cta} →</Button>
      </div>
      <ul className="grid sm:grid-cols-2 gap-x-6">
        {guide.steps.map((s) => (
          <li key={s.id} className="py-1.5 flex items-center gap-2 text-sm">
            <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0" style={s.ok ? { background: "#E4F2EA", color: "#2E7D5B" } : { border: "1.5px solid #CBD5E1", color: "#94A3B8" }}>{s.ok ? "✓" : s.n}</span>
            <span style={{ color: s.ok ? "#94A3B8" : NAVY, textDecoration: s.ok ? "line-through" : "none" }}>{s.title}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
