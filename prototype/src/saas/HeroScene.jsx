import React, { useEffect, useRef } from "react";
import { NAVY, GOLD } from "./ui.jsx";

// A light 3D scene for the landing page: three cards at different depths floating over a maroon-and-gold sound wave.
// Pure CSS 3D transforms (no WebGL, no extra library): the whole stage leans toward the mouse, so the nearer cards
// move more than the far ones. Touch devices and people who prefer less motion get a calm still version.

const INK = "#2B1B1A";
const BARS = 34;
// wave heights: a smooth swell, not random noise
const height = (i) => 0.28 + 0.72 * Math.abs(Math.sin(i * 0.43) * Math.cos(i * 0.17 + 0.6));
// colour from deep maroon to muted gold across the wave
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const MAROON = [129, 24, 28], AMBER = [250, 183, 23];
const barColor = (i) => `rgb(${mix(MAROON, AMBER, i / (BARS - 1)).join(",")})`;

const Face = ({ children, className = "", style }) => (
  <div className={`absolute rounded-2xl bg-white ${className}`} style={{ border: "1px solid #EADFD2", boxShadow: "0 18px 40px rgba(80,30,20,0.16), 0 2px 6px rgba(80,30,20,0.06)", ...style }}>{children}</div>
);
const Tag = ({ tone, children }) => {
  const c = { brand: ["#F9E7E4", NAVY], gold: ["#FFF3D1", "#8A6D1F"], green: ["#E4F2EA", "#2E7D5B"] }[tone];
  return <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: c[0], color: c[1] }}>{children}</span>;
};

export default function HeroScene({ zoneRef }) {
  const stage = useRef(null);
  const wrap = useRef(null);

  useEffect(() => {
    const el = stage.current, zone = zoneRef?.current;
    if (!el || !zone) return;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const raf = { id: 0 };
    const lean = (rx, ry) => { cancelAnimationFrame(raf.id); raf.id = requestAnimationFrame(() => { el.style.setProperty("--rx", `${rx}deg`); el.style.setProperty("--ry", `${ry}deg`); }); };
    const move = (e) => {
      if (e.pointerType !== "mouse" || calm) return;
      const r = zone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      lean((-y * 12).toFixed(2), (x * 16).toFixed(2));
    };
    const leave = () => lean(0, 0);
    zone.addEventListener("pointermove", move);
    zone.addEventListener("pointerleave", leave);
    // stop the endless animations while the scene is off-screen, so it never costs anything further down the page
    let io;
    if ("IntersectionObserver" in window && wrap.current) {
      io = new IntersectionObserver(([en]) => wrap.current?.classList.toggle("mi-paused", !en.isIntersecting), { threshold: 0.05 });
      io.observe(wrap.current);
    }
    return () => { zone.removeEventListener("pointermove", move); zone.removeEventListener("pointerleave", leave); cancelAnimationFrame(raf.id); io?.disconnect(); };
  }, [zoneRef]);

  return (
    <div ref={wrap} className="mi-scene relative mx-auto w-full max-w-[520px] h-[430px] sm:h-[460px]" aria-hidden="true" data-testid="hero-3d">
      <div ref={stage} className="mi-stage absolute inset-0">
        {/* the wave: a glass plate at the back */}
        <div className="absolute left-0 right-0 bottom-3 h-[150px] rounded-3xl flex items-center justify-center gap-[5px] px-6" style={{ transform: "translateZ(-30px)", background: "linear-gradient(180deg, rgba(255,255,255,0.85), rgba(246,239,232,0.9))", border: "1px solid #EADFD2", boxShadow: "0 24px 50px rgba(80,30,20,0.12)" }}>
          {Array.from({ length: BARS }, (_, i) => (
            <span key={i} className="mi-wavebar block flex-1 max-w-[7px] rounded-full" style={{ height: `${height(i) * 100}%`, background: barColor(i), "--d": `${1.5 + (i % 7) * 0.22}s`, "--dl": `${-(i % 11) * 0.17}s` }} />
          ))}
        </div>

        {/* the minutes card */}
        <Face className="mi-bob left-0 top-6 w-full sm:w-[84%] p-5" style={{ "--z": "40px", "--r": "0deg", "--d": "7s" }}>
          <div className="flex gap-1.5 flex-wrap mb-3"><Tag tone="brand">Quality department</Tag><Tag tone="green">Minutes approved</Tag></div>
          <div className="font-serif text-lg mb-2" style={{ color: NAVY }}>Quarterly quality review</div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">Decisions</div>
          {["Calibration issue closed by the 20th", "Supplier scorecard shared with every department", "Equipment budget sent for approval"].map((t) => (
            <div key={t} className="flex gap-2 text-[13px] py-1" style={{ color: INK }}><span style={{ color: "#2E7D5B" }}>✓</span>{t}</div>
          ))}
        </Face>

        {/* the agenda card, nearest to the viewer */}
        <Face className="mi-bob hidden sm:block right-0 top-0 w-[44%] p-3.5" style={{ "--z": "95px", "--r": "3deg", "--d": "5.5s" }}>
          <div className="text-[10px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: "#B8860B" }}>Agenda</div>
          {["Audit findings", "Supplier performance", "Equipment budget"].map((t, i) => (
            <div key={t} className="flex items-center gap-1.5 text-[12px] py-0.5" style={{ color: INK }}>
              <span className="w-4 h-4 rounded-full grid place-items-center text-[9px] font-semibold shrink-0" style={{ background: "#F9E7E4", color: NAVY }}>{i + 1}</span>{t}
            </div>
          ))}
        </Face>

        {/* the follow-up card */}
        <Face className="mi-bob left-[-2%] bottom-[34px] w-[52%] p-3.5" style={{ "--z": "75px", "--r": "-3deg", "--d": "6.3s" }}>
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Follow-up</div>
          <div className="text-[13px] font-medium" style={{ color: INK }}>Close the calibration issue</div>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500"><span className="w-1.5 h-1.5 rounded-full" style={{ background: GOLD }} />Jali · due 20 Jan</div>
        </Face>

        {/* a small badge, closest of all */}
        <div className="mi-bob absolute right-[6%] bottom-[44px] text-[11px] font-semibold px-3 py-1.5 rounded-full" style={{ "--z": "125px", "--r": "0deg", "--d": "4.6s", background: GOLD, color: "#3A1A00", boxShadow: "0 10px 22px rgba(138,109,31,0.35)" }}>3 follow-ups tracked</div>
      </div>
    </div>
  );
}
