"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// Eases a number toward `target` on requestAnimationFrame and hands each
// frame's value to `render`, which writes straight to the DOM (refs) — so a
// gauge can glide at 60fps without re-rendering React on every frame, and
// the jittery progress callbacks from the test only ever move the target.
// Exponential smoothing: frame-rate independent, never overshoots, and the
// loop stops once it lands. Reduced-motion users get the value instantly.
export function useEased(target: number, render: (value: number) => void, tau = 0.22) {
  const current = useRef(target);
  const renderRef = useRef(render);

  useLayoutEffect(() => {
    renderRef.current = render;
  });

  // Paint the starting value before the first frame.
  useLayoutEffect(() => {
    renderRef.current(current.current);
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const diff = target - current.current;
      const epsilon = Math.max(0.001, Math.abs(target) * 0.0005);
      if (reduce || Math.abs(diff) < epsilon) {
        current.current = target;
      } else {
        current.current += diff * (1 - Math.exp(-dt / tau));
      }
      renderRef.current(current.current);
      if (current.current !== target) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, tau]);

  return current;
}
