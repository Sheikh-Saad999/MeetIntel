import { useRef } from "react";

// A very small 3D tilt for summary cards: the card leans toward the mouse by a few degrees and settles back when the mouse leaves.
// Only for a mouse (never touch), and switched off completely when the device asks for less motion.
const still = () => typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const MAX = 5;   // degrees

export function useTilt() {
  const raf = useRef(0);
  const set = (el, rx, ry, lift) => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(${lift}px)`;
    });
  };
  return {
    onPointerMove: (e) => {
      if (e.pointerType !== "mouse" || still()) return;
      const el = e.currentTarget, r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      set(el, (-y * MAX * 2).toFixed(2), (x * MAX * 2).toFixed(2), 4);
    },
    onPointerLeave: (e) => { if (e.pointerType === "mouse" && !still()) set(e.currentTarget, 0, 0, 0); },
  };
}
