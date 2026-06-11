"use client";

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutProps {
  data: DonutSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}

export function Donut({
  data,
  size = 220,
  thickness = 45,
  centerLabel,
  centerValue,
}: DonutProps) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return null;
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {data.map((seg, i) => {
        const pct = seg.value / total;
        const dash = circumference * pct;
        const gap = circumference - dash;
        const currentOffset = offset;
        offset += pct;
        return (
          <circle
            key={i}
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={thickness}
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={-circumference * currentOffset}
            strokeLinecap="butt"
            transform={`rotate(-90 ${c} ${c})`}
          />
        );
      })}
      {(centerLabel || centerValue) && (
        <g>
          {centerValue && (
            <text
              x={c}
              y={c - 4}
              textAnchor="middle"
              className="fill-foreground text-lg font-bold"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {centerValue}
            </text>
          )}
          {centerLabel && (
            <text
              x={c}
              y={c + 14}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {centerLabel}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

interface DonutWithLegendProps extends DonutProps {
  className?: string;
}

export function DonutWithLegend({ className, ...props }: DonutWithLegendProps) {
  const isColumn = className?.includes("flex-col");
  return (
    <div className={`flex items-center gap-6 ${className ?? ""}`}>
      <Donut {...props} />
      <div className={`space-y-2 ${isColumn ? "w-full" : ""}`}>
        {props.data.map((seg, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ background: seg.color }}
            />
            <span className="text-muted-foreground">{seg.label}</span>
            <span className="font-semibold ml-auto">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
