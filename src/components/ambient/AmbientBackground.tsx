"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference } from "../motion/MotionProvider";

/** Partikel ringan: maksimal 36 titik, 30 fps, berhenti saat tab tidak terlihat. */
export function AmbientBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { reduced } = useMotionPreference();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    const count = window.innerWidth < 768 ? 16 : 36;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.6,
      speed: 0.004 + Math.random() * 0.01,
      phase: Math.random() * Math.PI * 2,
    }));

    const draw = (time: number, dt: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y -= p.speed * dt;
        if (p.y < -0.02) p.y = 1.02;
        const x = p.x * width + Math.sin(time / 4000 + p.phase) * 18;
        ctx.beginPath();
        ctx.arc(x, p.y * height, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(185, 190, 255, ${0.18 + 0.18 * Math.sin(time / 1400 + p.phase)})`;
        ctx.fill();
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(last, 0);
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < 33) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033;
      last = now;
      draw(now, dt);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!reduced && !document.hidden) frame = requestAnimationFrame(loop);
    };

    resize();
    sync();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduced]);

  return (
    <div className="ambient" aria-hidden="true">
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      <canvas ref={ref} />
    </div>
  );
}
