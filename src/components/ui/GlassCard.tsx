"use client";

import type { HTMLAttributes, PointerEvent } from "react";

/** Kartu kaca dengan efek kedalaman mengikuti pointer. */
export function GlassCard({ className = "", children, ...props }: HTMLAttributes<HTMLDivElement>) {
  function move(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.style.setProperty("--rx", `${(0.5 - y) * 4}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 4}deg`);
  }
  function leave(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty("--rx", "0deg");
    event.currentTarget.style.setProperty("--ry", "0deg");
  }
  return (
    <div {...props} className={`glass tilt-card ${className}`} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </div>
  );
}
