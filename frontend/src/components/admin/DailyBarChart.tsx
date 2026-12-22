"use client";

import React, { useState } from "react";
import { formatShortDate } from "@/lib/format";

interface Point {
  day: string;
  value: number;
}

const WIDTH = 640;
const HEIGHT = 180;
const PAD = { top: 12, right: 8, bottom: 22, left: 8 };

/**
 * Single-series daily bar chart in plain SVG. One measure per chart (no dual
 * axis), one hue, per-bar hover tooltip, and an accessible table view.
 */
export function DailyBarChart({
  title,
  data,
  format,
}: {
  title: string;
  data: Point[];
  format: (value: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const max = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = data.length ? plotW / data.length : plotW;
  const barW = Math.max(2, slot - 2); // 2px surface gap between bars
  const y = (v: number) => PAD.top + ((max - v) / span) * plotH;
  const zeroY = y(0);
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="font-mono text-xs text-foreground-muted">
          {data.length} days · total {format(total)}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-44 w-full"
          role="img"
          aria-label={`${title}, daily, ${data.length} days`}
          onMouseLeave={() => setHover(null)}
        >
          {/* recessive gridline at max and baseline */}
          <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(max)} y2={y(max)} stroke="var(--border)" strokeDasharray="3 4" />
          <line x1={PAD.left} x2={WIDTH - PAD.right} y1={zeroY} y2={zeroY} stroke="var(--border)" />
          {data.map((d, i) => {
            const x = PAD.left + i * slot + 1;
            const top = Math.min(y(d.value), zeroY);
            const h = Math.abs(zeroY - y(d.value));
            const radius = Math.min(4, barW / 2, h);
            return (
              <g key={d.day}>
                {h > 0 && (
                  <path
                    d={
                      d.value >= 0
                        ? `M${x},${zeroY} V${top + radius} Q${x},${top} ${x + radius},${top} H${x + barW - radius} Q${x + barW},${top} ${x + barW},${top + radius} V${zeroY} Z`
                        : `M${x},${zeroY} V${top + h - radius} Q${x},${top + h} ${x + radius},${top + h} H${x + barW - radius} Q${x + barW},${top + h} ${x + barW},${top + h - radius} V${zeroY} Z`
                    }
                    fill={d.value >= 0 ? "var(--accent)" : "var(--coral)"}
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                )}
                {/* hit target: the full column, larger than the mark */}
                <rect
                  x={PAD.left + i * slot}
                  y={PAD.top}
                  width={slot}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  tabIndex={0}
                  aria-label={`${formatShortDate(d.day)}: ${format(d.value)}`}
                />
              </g>
            );
          })}
          {data.length > 0 && (
            <>
              <text x={PAD.left} y={HEIGHT - 6} fontSize="10" fill="var(--foreground-muted)">
                {formatShortDate(data[0].day)}
              </text>
              <text x={WIDTH - PAD.right} y={HEIGHT - 6} fontSize="10" textAnchor="end" fill="var(--foreground-muted)">
                {formatShortDate(data[data.length - 1].day)}
              </text>
            </>
          )}
        </svg>
        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg"
            style={{ left: `${((PAD.left + (hover + 0.5) * slot) / WIDTH) * 100}%` }}
          >
            <p className="text-foreground-muted">{formatShortDate(hovered.day)}</p>
            <p className="font-mono font-semibold text-foreground">{format(hovered.value)}</p>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowTable((s) => !s)}
        className="text-xs font-semibold text-accent hover:underline cursor-pointer"
      >
        {showTable ? "Hide table" : "Show as table"}
      </button>
      {showTable && (
        <div className="max-h-56 overflow-y-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-muted text-left text-foreground-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Day</th>
                <th className="px-3 py-2 text-right font-semibold">{title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((d) => (
                <tr key={d.day}>
                  <td className="px-3 py-1.5">{formatShortDate(d.day)}</td>
                  <td className="px-3 py-1.5 text-right font-mono">{format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
