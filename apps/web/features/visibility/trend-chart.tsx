"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { VisibilityDto } from "./hooks";

type TrendPoint = VisibilityDto["trend"][number];
type SeriesPoint = { point: TrendPoint; mention: number };

const HEIGHT = 236;
const PAD = { left: 40, right: 14, top: 16, bottom: 30 };
const GRID = [0, 0.25, 0.5, 0.75, 1] as const;
const TOOLTIP_HALF = 88;

const pct = (value: number | null) =>
  value === null ? "-" : `${Math.round(value * 100)}%`;
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

/** Measures the rendered width so axis text and strokes stay crisp instead of scaling. */
function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(Math.round(element.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

/**
 * Mention rate per monitoring run on a fixed 0–100% axis. Single series, no chart
 * library: area gradient, 2px line, grid, hover/focus crosshair and a tooltip.
 */
export function TrendChart({ points }: { points: VisibilityDto["trend"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const { ref, width } = useChartWidth();
  const rawId = useId();
  const gradientId = `trend-area-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const data: SeriesPoint[] = points.flatMap((point) => {
    const value = point.mentionRate.value;
    return value === null ? [] : [{ point, mention: value }];
  });
  const first = data[0];
  const last = data[data.length - 1];

  if (data.length < 2 || !first || !last) {
    return (
      <p className="py-10 text-center text-ui text-ink-muted">
        The trend appears after at least two monitoring runs in this segment.
      </p>
    );
  }

  const plotWidth = Math.max(width - PAD.left - PAD.right, 1);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const xFor = (index: number) => PAD.left + (index / (data.length - 1)) * plotWidth;
  const yFor = (value: number) => PAD.top + (1 - value) * plotHeight;

  const line = data
    .map(
      ({ mention }, index) =>
        `${index === 0 ? "M" : "L"} ${xFor(index).toFixed(2)} ${yFor(mention).toFixed(2)}`,
    )
    .join(" ");
  const area = `${line} L ${xFor(data.length - 1).toFixed(2)} ${yFor(0).toFixed(2)} L ${xFor(
    0,
  ).toFixed(2)} ${yFor(0).toFixed(2)} Z`;

  const tickBudget = width < 420 ? 3 : width < 620 ? 4 : 6;
  const tickCount = Math.min(tickBudget, data.length);
  const tickIndexes = [
    ...new Set(
      Array.from({ length: tickCount }, (_, index) =>
        Math.round((index * (data.length - 1)) / (tickCount - 1)),
      ),
    ),
  ];

  const activeIndex = hover !== null && hover < data.length ? hover : null;
  const active = activeIndex === null ? undefined : data[activeIndex];

  const ariaLabel = `Mention rate across ${data.length} monitoring runs, from ${longDate(
    first.point.observedAt,
  )} to ${longDate(last.point.observedAt)}. Latest ${pct(last.mention)} from ${
    last.point.sample
  } answers. Use the left and right arrow keys to inspect individual runs.`;

  const move = (step: number) =>
    setHover((current) => {
      const base = current === null ? data.length - 1 : current;
      return Math.min(data.length - 1, Math.max(0, base + step));
    });

  const tooltipLeft = activeIndex === null ? 0 : xFor(activeIndex);

  return (
    <div ref={ref} className="relative w-full" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          className="block max-w-full cursor-crosshair touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio = (event.clientX - rect.left - PAD.left) / plotWidth;
            const index = Math.round(ratio * (data.length - 1));
            setHover(Math.max(0, Math.min(data.length - 1, index)));
          }}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover((current) => current ?? data.length - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
              event.preventDefault();
              move(event.key === "ArrowRight" ? 1 : -1);
            } else if (event.key === "Home") {
              event.preventDefault();
              setHover(0);
            } else if (event.key === "End") {
              event.preventDefault();
              setHover(data.length - 1);
            } else if (event.key === "Escape") {
              setHover(null);
            }
          }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1" className="text-brand">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.12} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>

          {GRID.map((value) => (
            <g key={value}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={yFor(value)}
                y2={yFor(value)}
                className="stroke-line"
                strokeWidth={1}
                strokeDasharray={value === 0 || value === 1 ? undefined : "4 4"}
              />
              <text
                x={PAD.left - 8}
                y={yFor(value)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-ink-muted text-micro"
              >
                {Math.round(value * 100)}%
              </text>
            </g>
          ))}

          <path d={area} fill={`url(#${gradientId})`} stroke="none" />
          <path
            d={line}
            fill="none"
            className="stroke-brand"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {data.length <= 40 &&
            data.map((item, index) => (
              <circle
                key={item.point.key}
                cx={xFor(index)}
                cy={yFor(item.mention)}
                r={2.5}
                className="fill-white stroke-brand"
                strokeWidth={1.5}
              />
            ))}

          {active && activeIndex !== null && (
            <g>
              <line
                x1={xFor(activeIndex)}
                x2={xFor(activeIndex)}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                className="stroke-brand/30"
                strokeWidth={1.5}
              />
              <circle
                cx={xFor(activeIndex)}
                cy={yFor(active.mention)}
                r={9}
                className="fill-brand/10"
              />
              <circle
                cx={xFor(activeIndex)}
                cy={yFor(active.mention)}
                r={4.5}
                className="fill-brand stroke-white"
                strokeWidth={2}
              />
            </g>
          )}

          {tickIndexes.map((index) => {
            const item = data[index];
            if (!item) return null;
            return (
              <text
                key={`${item.point.key}-tick`}
                x={xFor(index)}
                y={HEIGHT - 8}
                textAnchor={
                  index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"
                }
                className="fill-ink-muted text-micro"
              >
                {shortDate(item.point.observedAt)}
              </text>
            );
          })}
        </svg>
      )}

      {active && activeIndex !== null && width > 0 && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-44 rounded-md border border-line bg-white p-2.5 shadow-lift"
          style={{
            left: Math.min(
              Math.max(tooltipLeft, TOOLTIP_HALF),
              Math.max(TOOLTIP_HALF, width - TOOLTIP_HALF),
            ),
            transform: "translateX(-50%)",
          }}
        >
          <p className="text-caption font-semibold text-ink">
            {longDate(active.point.observedAt)}
          </p>
          <dl className="mt-1.5 grid gap-1 text-caption">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-muted">Mention rate</dt>
              <dd className="tabular font-semibold text-ink">{pct(active.mention)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-muted">Recommendation rate</dt>
              <dd className="tabular font-semibold text-ink">
                {pct(active.point.recommendationRate.value)}
              </dd>
            </div>
          </dl>
          <p className="mt-1.5 border-t border-line pt-1 text-caption text-ink-muted">
            n = {active.point.sample} answers
          </p>
        </div>
      )}
    </div>
  );
}
