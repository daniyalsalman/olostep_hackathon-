"use client";

import { useState } from "react";
import type { VisibilityDto } from "./hooks";

const W = 640;
const H = 180;
const PAD = { l: 40, r: 16, t: 12, b: 24 };

/** Single-series line (mention rate per run) on a fixed 0–100% axis, with a hover tooltip. */
export function TrendChart({ points }: { points: VisibilityDto["trend"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = points.filter((p) => p.mentionRate.value !== null);
  if (data.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        The trend appears after at least two monitoring runs in this segment.
      </p>
    );
  }
  const x = (i: number) => PAD.l + (i / (data.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v) * (H - PAD.t - PAD.b);
  const path = data.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.mentionRate.value!)}`).join(" ");
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Mention rate over ${data.length} runs`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
      >
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(v)}
              y2={y(v)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text
              x={PAD.l - 6}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {v * 100}%
            </text>
          </g>
        ))}
        <path
          d={path}
          fill="none"
          className="stroke-accent"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {h && hover !== null && (
          <>
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.t}
              y2={H - PAD.b}
              className="stroke-muted-foreground"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <circle
              cx={x(hover)}
              cy={y(h.mentionRate.value!)}
              r={5}
              className="fill-accent stroke-background"
              strokeWidth={2}
            />
          </>
        )}
        <text x={PAD.l} y={H - 6} className="fill-muted-foreground text-[10px]">
          {new Date(data[0]!.observedAt).toLocaleDateString()}
        </text>
        <text
          x={W - PAD.r}
          y={H - 6}
          textAnchor="end"
          className="fill-muted-foreground text-[10px]"
        >
          {new Date(data[data.length - 1]!.observedAt).toLocaleDateString()}
        </text>
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 rounded-md border border-border bg-background px-2 py-1 text-xs shadow-sm"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: "translateX(-50%)" }}
        >
          <div className="font-medium">{new Date(h.observedAt).toLocaleString()}</div>
          <div>Mention rate: {Math.round(h.mentionRate.value! * 100)}%</div>
          <div>Recommendation rate: {Math.round((h.recommendationRate.value ?? 0) * 100)}%</div>
          <div className="text-muted-foreground">n = {h.sample} answers</div>
        </div>
      )}
    </div>
  );
}
