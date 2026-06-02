"use client";

import { useState, useRef } from "react";

interface StackedSeries {
  label: string;
  color: string;
  data: number[];
}

interface StackedAreaChartProps {
  labels: string[];
  series: StackedSeries[];
  height?: number;
}

export function StackedAreaChart({ labels, series, height = 220 }: StackedAreaChartProps) {
  if (!labels.length || !series.length) return <p className="text-sm text-muted-foreground">Aucune donnée</p>;

  const n = labels.length;
  const width = 500;
  const padX = 40;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Stack the values
  const stacked: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    let cum = 0;
    for (let s = 0; s < series.length; s++) {
      cum += series[s].data[i] ?? 0;
      stacked[i][s] = cum;
    }
  }
  const maxVal = Math.max(...stacked.map((s) => s[s.length - 1] ?? 0), 1);

  function xPos(i: number) {
    return padX + (i / Math.max(n - 1, 1)) * plotW;
  }
  function yPos(v: number) {
    return height - padY - (v / maxVal) * plotH;
  }

  // Column width for hover zones
  const colW = n > 1 ? plotW / (n - 1) : plotW;

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * width;
    const idx = Math.round(((mouseX - padX) / plotW) * (n - 1));
    const clampedIdx = Math.max(0, Math.min(n - 1, idx));
    setHoveredIdx(clampedIdx);

    // Position tooltip relative to container
    if (containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      setTooltipPos({
        x: e.clientX - containerRect.left,
        y: e.clientY - containerRect.top,
      });
    }
  }

  function handleMouseLeave() {
    setHoveredIdx(null);
  }

  // Total for hovered column
  const hoveredTotal = hoveredIdx !== null
    ? series.reduce((s, ser) => s + (ser.data[hoveredIdx] ?? 0), 0)
    : 0;

  return (
    <div className="w-full relative" ref={containerRef}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        preserveAspectRatio="xMidYMid meet"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Areas from top series to bottom */}
        {[...series].reverse().map((s, reverseIdx) => {
          const si = series.length - 1 - reverseIdx;
          const topPoints = labels.map((_, i) => `${xPos(i)},${yPos(stacked[i][si])}`).join(" ");
          const bottomPoints = labels
            .map((_, i) => `${xPos(n - 1 - i)},${yPos(si > 0 ? stacked[n - 1 - i][si - 1] : 0)}`)
            .join(" ");
          return (
            <polygon key={si} points={`${topPoints} ${bottomPoints}`} fill={s.color} opacity={0.7} />
          );
        })}

        {/* Hover vertical line */}
        {hoveredIdx !== null && (
          <line
            x1={xPos(hoveredIdx)}
            y1={padY}
            x2={xPos(hoveredIdx)}
            y2={height - padY}
            stroke="var(--foreground)"
            strokeWidth={0.8}
            strokeDasharray="3,3"
            opacity={0.4}
          />
        )}

        {/* Hover dots */}
        {hoveredIdx !== null &&
          series.map((s, si) => {
            const val = stacked[hoveredIdx][si];
            return (
              <circle
                key={si}
                cx={xPos(hoveredIdx)}
                cy={yPos(val)}
                r={3}
                fill={s.color}
                stroke="white"
                strokeWidth={1.5}
              />
            );
          })}

        {/* X-axis labels */}
        {labels.map((l, i) => (
          <text
            key={i}
            x={xPos(i)}
            y={height - 2}
            textAnchor="middle"
            className="fill-muted-foreground"
            fontSize={9}
            fontWeight={hoveredIdx === i ? 700 : 400}
          >
            {l}
          </text>
        ))}
      </svg>

      {/* Tooltip */}
      {hoveredIdx !== null && (
        <div
          className="absolute z-50 pointer-events-none bg-card border rounded-lg shadow-lg px-3 py-2 text-xs"
          style={{
            left: tooltipPos.x,
            top: tooltipPos.y,
            transform: "translate(-50%, calc(-100% - 12px))",
          }}
        >
          <div className="font-semibold mb-1 text-center">{labels[hoveredIdx]}</div>
          <div className="space-y-0.5">
            {series
              .filter((s) => (s.data[hoveredIdx] ?? 0) > 0)
              .sort((a, b) => (b.data[hoveredIdx] ?? 0) - (a.data[hoveredIdx] ?? 0))
              .map((s, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ background: s.color }}
                    />
                    <span className="text-muted-foreground">{s.label}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums">
                    {(s.data[hoveredIdx] ?? 0).toLocaleString("fr-FR")}
                  </span>
                </div>
              ))}
          </div>
          <div className="border-t mt-1 pt-1 flex justify-between font-semibold">
            <span>Total</span>
            <span className="font-mono tabular-nums">{hoveredTotal.toLocaleString("fr-FR")}</span>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-2">
        {series.map((s, i) => (
          <div key={i} className="flex items-center gap-1.5 text-xs">
            <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
            <span className="text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
