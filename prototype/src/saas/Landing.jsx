import React, { useEffect, useRef, useState } from "react";
import { NAVY, GOLD } from "./ui.jsx";

// The public first page. Calm and professional: soft reveal on scroll, a bento grid of what the product does, and a short
// looping walkthrough (built with HTML and CSS, no video file) that shows a meeting from start to finish.
// All motion is switched off for people whose device asks for less motion.

const INK = "#2B1B1A";
const CREAM = "#FBF7F2";
const prefersLessMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = root.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) { items.forEach((e) => e.classList.add("is-in")); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    items.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return ref;
}

const Icon = ({ d, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {(Array.isArray(d) ? d : [d]).map((p, i) => <path key={i} d={p} />)}
  </svg>
);
const ICONS = {
  doc: ["M7 3h8l4 4v14H7z", "M15 3v4h4", "M10 12h6M10 16h6"],
  mic: ["M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z", "M5 11a7 7 0 0 0 14 0", "M12 18v3"],
  check: ["M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", "M8.5 12l2.5 2.5 4.5-5"],
  mail: ["M3 6h18v12H3z", "M3 7l9 6 9-6"],
  list: ["M9 6h11M9 12h11M9 18h11", "M4 6h.01M4 12h.01M4 18h.01"],
  spark: ["M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z", "M18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z"],
  lock: ["M6 11h12v9H6z", "M8 11V8a4 4 0 0 1 8 0v3"],
  cal: ["M4 6h16v14H4z", "M4 10h16", "M8 3v4M16 3v4"],
};

function Nav({ onStart, onLogin, go }) {
  return (
    <header className="sticky top-0 z-30 border-b" style={{ background: "rgba(251,247,242,0.78)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", borderColor: "rgba(129,24,28,0.08)" }}>
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center gap-6">
        <div className="font-serif text-xl" style={{ color: NAVY }}>MeetIntel</div>
        <nav className="hidden md:flex gap-6 text-sm text-slate-600 ml-4" aria-label="Sections">
          <button onClick={() => go("walkthrough")}>See it work</button>
          <button onClick={() => go("features")}>Features</button>
          <button onClick={() => go("pricing")}>Pricing</button>
        </nav>
        <div className="flex-1" />
        <button className="text-sm font-semibold px-3 py-2" style={{ color: NAVY }} onClick={onLogin}>Log in</button>
        <button className="text-sm font-semibold px-4 py-2 rounded-lg" style={{ background: NAVY, color: "#fff" }} onClick={onStart}>Get started free</button>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- the animated walkthrough */

const Win = ({ title, children }) => (
  <div className="rounded-2xl bg-white overflow-hidden" style={{ boxShadow: "0 24px 60px rgba(80,30,20,0.14)", border: "1px solid rgba(129,24,28,0.08)" }}>
    <div className="flex items-center gap-1.5 px-4 h-9" style={{ background: "#F6EFE8" }}>
      <span className="w-2.5 h-2.5 rounded-full" style={{ background: "#E6B8B0" }} /><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#F0D9A0" }} /><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#BFD9C6" }} />
      <span className="text-[11px] text-slate-400 ml-3 truncate">{title}</span>
    </div>
    <div className="p-5 min-h-[300px]">{children}</div>
  </div>
);
const Pill = ({ children, tone = "brand" }) => {
  const c = { brand: ["#F9E7E4", NAVY], gold: ["#FFF3D1", "#8A6D1F"], green: ["#E4F2EA", "#2E7D5B"], slate: ["#EEF1F5", "#475569"] }[tone];
  return <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: c[0], color: c[1] }}>{children}</span>;
};
const d = (n) => ({ animationDelay: `${n}ms` });

const SCENES = [
  {
    id: "schedule", title: "Schedule", text: "Set the meeting and build the agenda in a minute.",
    view: () => (
      <Win title="MeetIntel · Meetings · New meeting">
        <div className="text-xs text-slate-400 mb-1">Title</div>
        <div className="border rounded-lg px-3 py-2 text-sm mb-3 mi-in" style={{ borderColor: "#E5DACB", color: INK }}>Quarterly quality review</div>
        <div className="flex gap-2 mb-4 flex-wrap mi-in" style={d(150)}><Pill tone="slate">Thu 9 Jan · 3:00 PM</Pill><Pill tone="slate">Online</Pill><Pill>Quality department</Pill></div>
        <div className="text-xs text-slate-400 mb-1">Agenda</div>
        {["Review of last quarter's audit findings", "Supplier performance", "Budget request for new equipment"].map((t, i) => (
          <div key={t} className="flex items-center gap-2 text-sm py-1.5 mi-in" style={{ color: INK, ...d(350 + i * 250) }}>
            <span className="w-5 h-5 rounded-full text-[10px] grid place-items-center font-semibold" style={{ background: "#F9E7E4", color: NAVY }}>{i + 1}</span>{t}
          </div>
        ))}
      </Win>
    ),
  },
  {
    id: "invite", title: "Invite", text: "One click e-mails everyone, or one person, with a direct link.",
    view: () => (
      <Win title="MeetIntel · E-mail the meeting details">
        <div className="text-sm font-semibold mb-1" style={{ color: NAVY }}>E-mail the meeting details</div>
        <div className="text-xs text-slate-500 mb-3">Send to: Everyone (6 members)</div>
        <div className="border rounded-lg px-3 py-2 text-sm mb-4 mi-in" style={{ borderColor: "#E5DACB", color: "#64748B" }}>Please read the audit summary before we meet.</div>
        <div className="flex mb-4">{["AK", "SA", "JA", "HK", "SZ", "MR"].map((n, i) => (
          <span key={n} className="w-9 h-9 -ml-1.5 first:ml-0 rounded-full grid place-items-center text-xs font-semibold mi-pop border-2 border-white" style={{ background: i % 2 ? "#F3E4D6" : "#F9E7E4", color: NAVY, ...d(500 + i * 140) }}>{n}</span>
        ))}</div>
        <div className="rounded-lg px-3 py-2.5 text-sm font-medium mi-in" style={{ background: "#E4F2EA", color: "#2E7D5B", ...d(1500) }}>✓ Sent to 6 members, each with a link that opens the meeting</div>
      </Win>
    ),
  },
  {
    id: "meet", title: "Meet", text: "Talk naturally. Urdu, English or Roman Urdu is written down live.",
    view: () => (
      <Win title="MeetIntel · Meeting room · Live transcript">
        <div className="flex items-center gap-2 mb-3"><span className="w-2.5 h-2.5 rounded-full mi-blink" style={{ background: "#D64545" }} /><span className="text-xs font-semibold" style={{ color: "#B23A2E" }}>Live</span><Pill tone="slate">Urdu · English · Roman Urdu</Pill></div>
        {[["Chair", "Let us start with the audit findings from last quarter."], ["Sana", "Three items are closed. The calibration issue is still open."], ["Chair", "Please close it by the 20th. Jali, can you own that?"], ["Jali", "Yes, I will update the team on Monday."]].map(([who, line], i) => (
          <div key={line} className="flex gap-2 py-1.5 text-sm mi-in" style={{ ...d(250 + i * 650), color: INK }}>
            <span className="w-14 shrink-0 text-xs font-semibold pt-0.5" style={{ color: NAVY }}>{who}</span><span>{line}</span>
          </div>
        ))}
      </Win>
    ),
  },
  {
    id: "minutes", title: "Minutes", text: "AI drafts the minutes. A person reviews and approves them.",
    view: () => (
      <Win title="MeetIntel · Minutes">
        <div className="flex items-center gap-2 mb-3"><Pill tone="gold">Awaiting review</Pill><span className="text-xs text-slate-400">Drafted by AI a moment after the meeting ended</span></div>
        {[["Decisions", "Calibration issue to be closed by the 20th."], ["Actions", "Jali: update the team on Monday."], ["Next meeting", "Thursday, 3:00 PM."]].map(([h, t], i) => (
          <div key={h} className="mb-2 mi-in" style={d(200 + i * 300)}><div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{h}</div><div className="text-sm" style={{ color: INK }}>{t}</div></div>
        ))}
        <div className="flex gap-2 mt-3 items-center mi-in" style={d(1300)}>
          <span className="text-sm font-semibold px-4 py-2 rounded-lg mi-pulse" style={{ background: NAVY, color: "#fff" }}>Approve minutes</span>
          <span className="text-sm font-semibold px-3 py-2 rounded-lg" style={{ background: "#F3E4D6", color: "#6B4A42" }}>Edit</span>
        </div>
      </Win>
    ),
  },
  {
    id: "follow", title: "Follow up", text: "Approved minutes go out in one click. Actions are tracked until done.",
    view: () => (
      <Win title="MeetIntel · Follow-ups">
        <div className="rounded-lg px-3 py-2.5 text-sm font-medium mb-4 mi-in" style={{ background: "#E4F2EA", color: "#2E7D5B" }}>✓ Minutes approved and e-mailed to 6 members</div>
        {[["Close the calibration issue", "Jali · due 20 Jan", true], ["Share supplier scorecard", "Sana · due 24 Jan", false], ["Submit equipment budget", "Chair · due 31 Jan", false]].map(([t, who, done], i) => (
          <div key={t} className="flex items-center gap-3 py-2 border-b text-sm mi-in" style={{ borderColor: "#F1E8DD", ...d(300 + i * 300) }}>
            <span className="w-5 h-5 rounded-md grid place-items-center text-[11px]" style={{ background: done ? "#2E7D5B" : "#fff", color: "#fff", border: done ? "none" : "1.5px solid #D9CCBB" }}>{done ? "✓" : ""}</span>
            <span className="flex-1" style={{ color: INK }}>{t}</span><span className="text-xs text-slate-400">{who}</span>
          </div>
        ))}
      </Win>
    ),
  },
];
const STEP_MS = 5200;

function Walkthrough() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const still = useRef(prefersLessMotion());
  useEffect(() => {
    if (hold || still.current) return;
    const t = setTimeout(() => setI((n) => (n + 1) % SCENES.length), STEP_MS);
    return () => clearTimeout(t);
  }, [i, hold]);
  const scene = SCENES[i];
  return (
    <div className="grid md:grid-cols-5 gap-8 items-center" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <ol className="md:col-span-2 space-y-2" aria-label="Walkthrough steps">
        {SCENES.map((s, n) => (
          <li key={s.id}>
            <button onClick={() => setI(n)} aria-current={n === i ? "step" : undefined} className="w-full text-left rounded-xl px-4 py-3 relative overflow-hidden" style={{ background: n === i ? "#fff" : "transparent", boxShadow: n === i ? "0 8px 24px rgba(80,30,20,0.08)" : "none" }}>
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full grid place-items-center text-xs font-semibold shrink-0" style={{ background: n === i ? NAVY : "#F1E8DD", color: n === i ? "#fff" : "#8A6D6A" }}>{n + 1}</span>
                <div><div className="text-sm font-semibold" style={{ color: n === i ? NAVY : INK }}>{s.title}</div>{n === i && <div className="text-xs text-slate-500 mt-0.5">{s.text}</div>}</div>
              </div>
              {n === i && !still.current && <span key={`${i}-${hold}`} className="mi-bar absolute left-0 bottom-0 h-0.5" style={{ background: GOLD, animationDuration: `${STEP_MS}ms`, animationPlayState: hold ? "paused" : "running" }} />}
            </button>
          </li>
        ))}
      </ol>
      <div className="md:col-span-3" aria-live="polite">
        <div key={scene.id}>{scene.view()}</div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- bento grid */

const Bento = ({ className = "", icon, title, children }) => (
  <div data-reveal className={`mi-reveal mi-lift rounded-3xl p-6 bg-white ${className}`} style={{ border: "1px solid rgba(129,24,28,0.07)" }}>
    <div className="w-10 h-10 rounded-xl grid place-items-center mb-4" style={{ background: "#F9E7E4", color: NAVY }}><Icon d={ICONS[icon]} /></div>
    <h3 className="font-serif text-lg mb-1.5" style={{ color: NAVY }}>{title}</h3>
    <div className="text-sm text-slate-600 leading-relaxed">{children}</div>
  </div>
);

/* ---------------------------------------------------------------- page */

const PLANS = [
  { name: "Free", price: "$0", note: "for a small team", items: ["3 departments, 5 members", "20 AI actions a month", "Every meeting feature"] },
  { name: "Pro", price: "$49", note: "per month, for a growing organisation", items: ["10 departments, 25 members", "500 AI actions a month", "1,200 transcription minutes"], hot: true },
  { name: "Enterprise", price: "From $199", note: "per month, for large groups", items: ["Unlimited departments and members", "Custom AI limits", "Onboarding and training"] },
];

export default function Landing({ onStart, onLogin }) {
  const root = useReveal();
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: prefersLessMotion() ? "auto" : "smooth", block: "start" });
  return (
    <div ref={root} style={{ background: CREAM, color: INK }}>
      <Nav onStart={onStart} onLogin={onLogin} go={go} />

      {/* hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute -top-40 -right-32 w-[560px] h-[560px] rounded-full" style={{ background: "radial-gradient(circle, rgba(250,183,23,0.20), rgba(250,183,23,0) 65%)" }} />
        <div aria-hidden="true" className="absolute -bottom-52 -left-40 w-[560px] h-[560px] rounded-full" style={{ background: "radial-gradient(circle, rgba(129,24,28,0.10), rgba(129,24,28,0) 65%)" }} />
        <div className="relative max-w-6xl mx-auto px-5 pt-16 pb-20 md:pt-24 md:pb-28 grid md:grid-cols-2 gap-12 items-center">
          <div className="mi-fade-up">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full mb-5" style={{ background: "#fff", color: NAVY, border: "1px solid rgba(129,24,28,0.12)" }}>Meeting management with AI, for any organisation</span>
            <h1 className="font-serif text-4xl md:text-5xl leading-tight" style={{ color: NAVY }}>Every meeting recorded. Every decision kept.</h1>
            <p className="mt-5 text-base md:text-lg text-slate-600 max-w-lg">Schedule, meet, transcribe and approve minutes in one place. AI writes the first draft, your people stay in control, and nothing gets lost between one meeting and the next.</p>
            <div className="mt-8 flex gap-3 flex-wrap">
              <button className="text-sm font-semibold px-6 py-3 rounded-xl" style={{ background: NAVY, color: "#fff" }} onClick={onStart}>Start free</button>
              <button className="text-sm font-semibold px-6 py-3 rounded-xl" style={{ background: "#fff", color: NAVY, border: "1px solid rgba(129,24,28,0.18)" }} onClick={() => go("walkthrough")}>See how it works</button>
            </div>
            <p className="mt-4 text-xs text-slate-400">No card needed. Set up your company in two minutes.</p>
          </div>
          <div className="mi-fade-up" style={d(200)} aria-hidden="true">
            <div className="mi-float">
              <Win title="MeetIntel · Quarterly quality review">
                <div className="flex gap-2 flex-wrap mb-3"><Pill>Quality department</Pill><Pill tone="green">Minutes approved</Pill></div>
                <div className="text-sm font-semibold mb-2" style={{ color: NAVY }}>Decisions</div>
                {["Calibration issue to be closed by the 20th", "Supplier scorecard shared with all departments", "Equipment budget sent for approval"].map((t) => (
                  <div key={t} className="flex gap-2 text-sm py-1" style={{ color: INK }}><span style={{ color: "#2E7D5B" }}>✓</span>{t}</div>
                ))}
                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><span className="w-2 h-2 rounded-full" style={{ background: GOLD }} />3 follow-ups tracked · e-mailed to 6 members</div>
              </Win>
            </div>
          </div>
        </div>
      </section>

      {/* walkthrough */}
      <section id="walkthrough" className="max-w-6xl mx-auto px-5 py-16 md:py-24 scroll-mt-16">
        <div data-reveal className="mi-reveal max-w-2xl mb-10">
          <div className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: "#B8860B" }}>See it work</div>
          <h2 className="font-serif text-3xl" style={{ color: NAVY }}>One meeting, from start to finish</h2>
          <p className="mt-3 text-slate-600">Watch the five steps. Tap any step to jump to it.</p>
        </div>
        <div data-reveal className="mi-reveal"><Walkthrough /></div>
      </section>

      {/* features */}
      <section id="features" className="max-w-6xl mx-auto px-5 py-16 md:py-20 scroll-mt-16">
        <div data-reveal className="mi-reveal max-w-2xl mb-10">
          <div className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: "#B8860B" }}>Why MeetIntel</div>
          <h2 className="font-serif text-3xl" style={{ color: NAVY }}>Everything a meeting needs, and nothing it does not</h2>
        </div>
        <div className="grid md:grid-cols-6 gap-4">
          <Bento className="md:col-span-4" icon="doc" title="Minutes in minutes, approved by a person">AI turns the conversation into a summary, decisions and action items the moment the meeting ends. A named reviewer approves them, they are locked, and the history stays on record.</Bento>
          <Bento className="md:col-span-2" icon="mic" title="Speaks your language">Live transcription in Urdu, English and Roman Urdu, with each speaker told apart.</Bento>
          <Bento className="md:col-span-2" icon="check" title="Approvals with a trail">Multi-level approval chains where every decision is time-stamped.</Bento>
          <Bento className="md:col-span-2" icon="mail" title="One click to reach everyone">Send meeting details, approved minutes or invitations to the whole team, or to one person.</Bento>
          <Bento className="md:col-span-2" icon="list" title="Follow-ups that get done">Action items with owners and due dates, and a reminder on your overview when minutes are missing.</Bento>
          <Bento className="md:col-span-3" icon="spark" title="Ask across every meeting">Ask a question in plain words and get an answer from your own minutes, files and decisions.</Bento>
          <Bento className="md:col-span-3" icon="lock" title="Private to your company">Each organisation has its own separate space. Admins decide who joins and who can approve.</Bento>
        </div>
        <div data-reveal className="mi-reveal mt-8 text-sm text-slate-500">Built for universities, hospitals, banks, NGOs, factories and any team that has to meet and keep a record.</div>
      </section>

      {/* pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-5 py-16 md:py-20 scroll-mt-16">
        <div data-reveal className="mi-reveal max-w-2xl mb-10">
          <div className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: "#B8860B" }}>Pricing</div>
          <h2 className="font-serif text-3xl" style={{ color: NAVY }}>Start free. Upgrade when your team grows.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {PLANS.map((p) => (
            <div key={p.name} data-reveal className="mi-reveal mi-lift rounded-3xl p-6 bg-white" style={{ border: p.hot ? `2px solid ${GOLD}` : "1px solid rgba(129,24,28,0.07)" }}>
              <div className="flex items-center justify-between"><div className="font-serif text-lg" style={{ color: NAVY }}>{p.name}</div>{p.hot && <Pill tone="gold">Most popular</Pill>}</div>
              <div className="mt-3 text-3xl font-serif" style={{ color: INK }}>{p.price}</div>
              <div className="text-xs text-slate-400 mb-4">{p.note}</div>
              <ul className="space-y-1.5 text-sm text-slate-600">{p.items.map((t) => <li key={t} className="flex gap-2"><span style={{ color: "#2E7D5B" }}>✓</span>{t}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      {/* closing call to action */}
      <section className="max-w-6xl mx-auto px-5 pb-20">
        <div data-reveal className="mi-reveal rounded-3xl px-8 py-12 md:py-14 text-center text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #5E1013)` }}>
          <h2 className="font-serif text-3xl">Bring your next meeting to MeetIntel</h2>
          <p className="mt-3 text-white/75 max-w-xl mx-auto">Create your company in two minutes, invite your team, and run the first meeting today.</p>
          <div className="mt-7 flex gap-3 justify-center flex-wrap">
            <button className="text-sm font-semibold px-6 py-3 rounded-xl" style={{ background: GOLD, color: "#3A1A00" }} onClick={onStart}>Create your company</button>
            <button className="text-sm font-semibold px-6 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }} onClick={onLogin}>I already have an account</button>
          </div>
        </div>
      </section>

      <footer className="border-t" style={{ borderColor: "rgba(129,24,28,0.08)" }}>
        <div className="max-w-6xl mx-auto px-5 py-6 text-xs text-slate-400 flex flex-wrap gap-2 justify-between">
          <span>MeetIntel · Meeting management with AI</span>
          <span>Final-year project, Business Analytics and Programming, DHA Suffa University</span>
        </div>
      </footer>
    </div>
  );
}
