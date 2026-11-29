"use client";

import { useEffect, useRef } from "react";
import { useMotionPreference } from "../motion/MotionProvider";

interface Props {
  colors: [string, string];
  tempo?: number;
  /** Gerak lebih hidup saat AI bekerja atau pengguna mengetik */
  active?: boolean;
  className?: string;
}

type RGB = [number, number, number];

const toRgb = (hex: string): RGB => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`;
const mix = (from: RGB, to: RGB, k: number): RGB => [
  from[0] + (to[0] - from[0]) * k,
  from[1] + (to[1] - from[1]) * k,
  from[2] + (to[2] - from[2]) * k,
];

function blobPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, t: number, wobble: number) {
  const count = 72;
  const points: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r =
      radius *
      (1 +
        wobble *
          (0.036 * Math.sin(3 * a + t * 1.3) +
            0.022 * Math.sin(5 * a - t * 1.9) +
            0.03 * Math.sin(2 * a + t * 0.7)));
    points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  ctx.beginPath();
  const last = points[count - 1]!;
  ctx.moveTo((last[0] + points[0]![0]) / 2, (last[1] + points[0]![1]) / 2);
  for (let i = 0; i < count; i++) {
    const p = points[i]!;
    const n = points[(i + 1) % count]!;
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
  }
  ctx.closePath();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: RGB, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function NexusOrb({ colors, tempo = 1, active = false, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { reduced } = useMotionPreference();
  const target = useRef({ colors, tempo, active });
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    target.current = { colors, tempo, active };
    redraw.current();
  }, [colors, tempo, active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let size = 0;
    let frame = 0;
    let visible = true;
    let time = 2.4;
    let previous = 0;
    let energy = 0;
    let colorA = toRgb(target.current.colors[0]);
    let colorB = toRgb(target.current.colors[1]);
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const draw = (dt: number) => {
      const wanted = target.current;
      const k = reduced ? 1 : Math.min(1, dt * 4);
      colorA = mix(colorA, toRgb(wanted.colors[0]), k);
      colorB = mix(colorB, toRgb(wanted.colors[1]), k);
      energy += ((wanted.active ? 1 : 0) - energy) * k;
      time += dt * wanted.tempo * (1 + energy * 1.8);
      pointer.x += (pointer.tx - pointer.x) * k;
      pointer.y += (pointer.ty - pointer.y) * k;
      if (!size) return;

      const c = size / 2;
      const R = size * 0.31 * (1 + energy * 0.025 * Math.sin(time * 3));
      const cx = c + pointer.x * size * 0.018;
      const cy = c + pointer.y * size * 0.018 + Math.sin(time * 0.8) * size * 0.008;
      const wobble = 1 + energy * 0.9;
      ctx.clearRect(0, 0, size, size);

      // Cahaya sekitar
      glow(ctx, cx, cy, size * 0.5, colorA, 0.3 + energy * 0.15);
      glow(ctx, cx + R * 0.5, cy + R * 0.6, size * 0.34, colorB, 0.16);

      // Riak kaca di luar orb
      for (let i = 0; i < 2; i++) {
        blobPath(ctx, cx, cy, R * (1.17 + i * 0.13), -time * (0.6 + i * 0.25) + i * 2, wobble * 0.8);
        ctx.strokeStyle = rgba(i ? colorB : colorA, 0.2 - i * 0.08);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Badan cairan
      ctx.save();
      blobPath(ctx, cx, cy, R, time, wobble);
      const base = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.05, cx, cy, R * 1.15);
      base.addColorStop(0, rgba(mix(colorA, [255, 255, 255], 0.2), 0.95));
      base.addColorStop(0.45, rgba(mix(colorA, [8, 8, 40], 0.55), 0.96));
      base.addColorStop(1, rgba([7, 8, 32], 0.96));
      ctx.fillStyle = base;
      ctx.fill();
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const currents: [number, number, number, RGB, number][] = [
        [0.55, 0.9, 0, colorB, 0.55],
        [0.48, -0.65, 2.1, colorA, 0.6],
        [0.7, 0.45, 4.2, mix(colorB, [255, 255, 255], 0.35), 0.3],
        [0.35, -1.2, 5.3, mix(colorA, [255, 90, 220], 0.5), 0.35],
      ];
      for (const [orbit, speed, phase, color, alpha] of currents) {
        const a = time * speed + phase;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * R * orbit, cy + Math.sin(a * 1.3) * R * orbit);
        ctx.rotate(a);
        ctx.scale(1, 0.55);
        glow(ctx, 0, 0, R * 0.85, color, alpha);
        ctx.restore();
      }
      ctx.restore();

      // Tepi refraksi
      blobPath(ctx, cx, cy, R, time, wobble);
      const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      rim.addColorStop(0, "rgba(255,255,255,0.85)");
      rim.addColorStop(0.4, "rgba(255,255,255,0.04)");
      rim.addColorStop(0.75, rgba(colorB, 0.15));
      rim.addColorStop(1, rgba(colorB, 0.95));
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(1, size * 0.004);
      ctx.stroke();

      // Pantulan cahaya
      ctx.save();
      ctx.translate(cx - R * 0.36 - pointer.x * R * 0.12, cy - R * 0.48 - pointer.y * R * 0.12);
      ctx.rotate(-0.65);
      ctx.scale(1, 0.46);
      glow(ctx, 0, 0, R * 0.46, [255, 255, 255], 0.72);
      ctx.restore();

      // Tetesan yang mengorbit
      for (let i = 0; i < 3; i++) {
        const a = time * (0.32 + i * 0.09) + i * 2.2;
        const dx = cx + Math.cos(a) * R * (1.32 + i * 0.08);
        const dy = cy + Math.sin(a) * R * (0.62 + i * 0.22);
        const dr = R * (0.065 - i * 0.012);
        glow(ctx, dx, dy, dr * 3, i % 2 ? colorB : colorA, 0.4);
        blobPath(ctx, dx, dy, dr, time * 2 + i, 1.6);
        ctx.fillStyle = rgba(mix(i % 2 ? colorB : colorA, [255, 255, 255], 0.25), 0.85);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0.016;
      previous = now;
      draw(dt);
      frame = requestAnimationFrame(loop);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      if (reduced) draw(0);
      else if (visible && !document.hidden) frame = requestAnimationFrame(loop);
    };

    redraw.current = () => {
      if (reduced) draw(0);
    };

    const resize = new ResizeObserver(([entry]) => {
      size = entry!.contentRect.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0);
    });
    resize.observe(canvas);

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting;
      sync();
    });
    intersection.observe(canvas);

    const onPointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      pointer.tx = clamp((event.clientX - rect.left - rect.width / 2) / window.innerWidth * 2);
      pointer.ty = clamp((event.clientY - rect.top - rect.height / 2) / window.innerHeight * 2);
    };
    if (!reduced) window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className={`orb ${className ?? ""}`} aria-hidden="true" />;
}
