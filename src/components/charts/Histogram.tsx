"use client";

import type { HistogramBin } from "@/types/cme";

interface HistogramProps {
  data: HistogramBin[];
  barColor?: string;
  height?: number;
}

export function Histogram({ data, barColor = "var(--chart-1)", height = 200 }: HistogramProps) {
  if (!data.length) return <p className="text-sm text-muted-foreground">Aucune donnée</p>;

  const max = Math.max(...data.map((d) => d.count));
  const barWidth = 100 / data.length;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 400 ${height + 30}`} className="w-full" preserveAspectRatio="xMidYMid meet">
        {data.map((bin, i) => {
          const barH = max > 0 ? (bin.count / max) * height : 0;
          const x = i * (400 / data.length) + 4;
          const w = 400 / data.length - 8;
          return (
            <g key={i}>
              <rect
                x={x}
                y={height - barH}
                width={w}
                height={barH}
                fill={barColor}
                rx={3}
                opacity={0.85}
              />
              <text
                x={x + w / 2}
                y={height - barH - 4}
                textAnchor="middle"
                className="fill-foreground"
                fontSize={10}
              >
                {bin.count > 0 ? bin.count : ""}
              </text>
              <text
                x={x + w / 2}
                y={height + 16}
                textAnchor="middle"
                className="fill-muted-foreground"
                fontSize={9}
              >
                {bin.bin}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
