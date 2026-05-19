// Shared UI components

const RISK_COLORS = {
  faible: "#166534",
  moyen: "#b45309",
  eleve: "#b91c1c",
  critique: "#7f1d1d"
};

const RISK_LABELS = {
  faible: "Faible",
  moyen: "Moyen",
  eleve: "Élevé",
  critique: "Critique"
};

const FISCAL_LABELS = {
  a_jour: "À jour",
  partiel: "Partiel",
  non_declare: "Non déclaré"
};

const FISCAL_COLORS = {
  a_jour: "#166534",
  partiel: "#b45309",
  non_declare: "#b91c1c"
};

function fmtNb(n) {
  return new Intl.NumberFormat('fr-FR').format(Math.round(n));
}

function fmtFcfa(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace('.', ',') + ' Md F';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' M F';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + ' k F';
  return fmtNb(n) + ' F';
}

const Badge = ({ children, type = "outline", ...rest }) => (
  <span className={"badge " + type} {...rest}>{children}</span>
);

const RiskBadge = ({ level }) => (
  <span className={"badge risk-" + level}>
    <span className="badge-dot" style={{background: RISK_COLORS[level]}}/>
    {RISK_LABELS[level]}
  </span>
);

const FiscalBadge = ({ status }) => (
  <span className={"badge fiscal-" + status}>
    <span className="badge-dot" style={{background: FISCAL_COLORS[status]}}/>
    {FISCAL_LABELS[status]}
  </span>
);

const KpiCard = ({ label, value, delta, deltaKind = "up", foot, accent }) => (
  <div className="kpi" style={accent ? {borderLeft: "3px solid " + accent} : {}}>
    <div className="kpi-label">{label}</div>
    <div className="kpi-value">{value}</div>
    <div className="kpi-foot">
      {delta && (
        <span className={"kpi-delta " + deltaKind}>
          <Icon name={deltaKind === "up" ? "arrowUp" : deltaKind === "down" ? "arrowDown" : "alert"} size={11} strokeWidth={2.4}/>
          {delta}
        </span>
      )}
      {foot && <span>{foot}</span>}
    </div>
  </div>
);

// Simple SVG sparkline
const Sparkline = ({ values, color = "var(--primary)", height = 28 }) => {
  const w = 100, h = height;
  const max = Math.max(...values), min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * w,
    h - ((v - min) / range) * (h - 4) - 2
  ]);
  const d = "M " + pts.map(p => p.join(",")).join(" L ");
  const dArea = d + ` L ${w},${h} L 0,${h} Z`;
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{display:"block"}}>
      <path d={dArea} fill={color} opacity="0.12"/>
      <path d={d} fill="none" stroke={color} strokeWidth="1.5"/>
    </svg>
  );
};

// Horizontal bar chart row
const BarRow = ({ label, value, max, count, color = "var(--primary)" }) => (
  <div className="bar-row">
    <div className="label">{label}</div>
    <div className="bar-bg">
      <div className="bar-fill" style={{
        width: `${(value / max) * 100}%`,
        background: typeof color === "string" ? color : `linear-gradient(90deg, ${color[0]}, ${color[1]})`
      }}/>
    </div>
    <div className="num">{count !== undefined ? count : fmtNb(value)}</div>
  </div>
);

// Stacked bar (for fiscal status)
const StackedBarRow = ({ label, segments, total }) => (
  <div className="bar-row" style={{gridTemplateColumns: "140px 1fr 60px"}}>
    <div className="label">{label}</div>
    <div className="bar-bg" style={{display: "flex", overflow: "hidden"}}>
      {segments.map((seg, i) => (
        <div key={i} style={{
          width: `${(seg.value / total) * 100}%`,
          background: seg.color,
          height: "100%"
        }} title={`${seg.label}: ${seg.value}`}/>
      ))}
    </div>
    <div className="num">{fmtNb(total)}</div>
  </div>
);

// Donut chart
const Donut = ({ data, size = 160 }) => {
  const total = data.reduce((a, b) => a + b.value, 0);
  const radius = size / 2 - 12;
  const cx = size / 2, cy = size / 2;
  const stroke = 22;
  let cumulative = 0;
  const circumference = 2 * Math.PI * radius;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={radius} fill="none"
              stroke="var(--muted)" strokeWidth={stroke}/>
      {data.map((d, i) => {
        const frac = d.value / total;
        const dash = frac * circumference;
        const offset = -cumulative * circumference;
        cumulative += frac;
        return (
          <circle key={i} cx={cx} cy={cy} r={radius}
                  fill="none" stroke={d.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${cx} ${cy})`}/>
        );
      })}
      <text x={cx} y={cy - 4} textAnchor="middle"
            fontFamily="var(--font-serif)" fontSize="22" fontWeight="700">
        {fmtNb(total)}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle"
            fontSize="10" fill="var(--muted-foreground)"
            fontFamily="var(--font-mono)" letterSpacing="0.05em">
        TOTAL
      </text>
    </svg>
  );
};

const DonutWithLegend = ({ data, total }) => {
  const sum = total || data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="donut-wrap">
      <Donut data={data} />
      <div className="donut-legend">
        {data.map((d, i) => (
          <div key={i} className="lg-row">
            <span className="swatch" style={{background: d.color}}/>
            <span>{d.label}</span>
            <span className="num">{fmtNb(d.value)}</span>
            <span className="pct">{Math.round(d.value / sum * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Heatmap
const Heatmap = ({ rows, cols, data, scoreKey = "score", valueAccessor }) => {
  const maxScore = 100;
  const cellColor = (score) => {
    if (score == null) return "var(--muted)";
    // 0 = green-ish, 100 = deep red
    const t = score / maxScore;
    // interp between green and red via amber
    if (t < 0.4) return `rgba(22, 101, 52, ${0.2 + t * 1})`;
    if (t < 0.65) return `rgba(180, 83, 9, ${0.4 + (t - 0.4) * 1.5})`;
    return `rgba(185, 28, 28, ${0.5 + (t - 0.65) * 1.5})`;
  };

  return (
    <div className="heatmap" style={{
      gridTemplateColumns: `140px repeat(${cols.length}, 1fr)`,
    }}>
      <div/>
      {cols.map((c, i) => (
        <div key={i} className="heatmap-label" style={{
          writingMode: "vertical-rl",
          transform: "rotate(180deg)",
          fontSize: "10px",
          padding: "4px",
          justifyContent: "flex-end"
        }}>{c}</div>
      ))}
      {rows.map(r => (
        <React.Fragment key={r}>
          <div className="heatmap-label" style={{paddingRight: 8, justifyContent: "flex-end"}}>{r}</div>
          {cols.map(c => {
            const cell = data.find(d => d.region === r && d.secteur === c);
            const score = cell ? cell.score : null;
            const nb = cell ? cell.nb : 0;
            return (
              <div key={r+c} className="heatmap-cell"
                   style={{background: cellColor(score), color: score > 55 ? "white" : "var(--foreground)"}}
                   title={`${r} × ${c}: score ${score ?? '—'}, n=${nb}`}>
                {score != null ? score : ""}
              </div>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
};

// Histogramme
const Histogram = ({ data, height = 140 }) => {
  const max = Math.max(...data.map(d => d.nb));
  const colorFor = (cat) => RISK_COLORS[cat];
  return (
    <div style={{display: "grid", gridTemplateColumns: `repeat(${data.length}, 1fr)`, gap: 4, alignItems: "end", height}}>
      {data.map((d, i) => (
        <div key={i} style={{display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end"}}>
          <div style={{
            width: "100%",
            height: `${(d.nb / max) * 100}%`,
            background: colorFor(d.categorie),
            borderRadius: "3px 3px 0 0",
            position: "relative",
            minHeight: 2
          }} title={`${d.range}: ${d.nb} entreprises`}>
            <span style={{
              position: "absolute", top: -16, left: "50%", transform: "translateX(-50%)",
              fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)"
            }}>{d.nb}</span>
          </div>
          <div style={{fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)", marginTop: 6}}>{d.range}</div>
        </div>
      ))}
    </div>
  );
};

// Stacked area / line for time series
const StackedAreaChart = ({ data, keys, colors, height = 200 }) => {
  const w = 600, h = height;
  const padL = 36, padB = 26, padT = 8, padR = 12;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  // sum max
  const totals = data.map(d => keys.reduce((s, k) => s + (d[k] || 0), 0));
  const max = Math.max(...totals);
  const stepX = innerW / (data.length - 1);

  const stacks = keys.map((k, ki) => {
    return data.map((d, i) => {
      const prev = keys.slice(0, ki).reduce((s, kk) => s + (d[kk] || 0), 0);
      const cur = prev + (d[k] || 0);
      return {
        x: padL + i * stepX,
        y0: padT + innerH - (prev / max) * innerH,
        y1: padT + innerH - (cur / max) * innerH,
      };
    });
  });

  // ticks
  const yTicks = 4;
  const ticks = Array.from({length: yTicks + 1}, (_, i) => Math.round((max / yTicks) * i));

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" style={{display:"block"}}>
      {/* Grid */}
      {ticks.map((t, i) => {
        const y = padT + innerH - (t / max) * innerH;
        return (
          <g key={i}>
            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--border)" strokeDasharray="2 4"/>
            <text x={padL - 6} y={y + 3} fontSize="10" textAnchor="end" fill="var(--muted-foreground)" fontFamily="var(--font-mono)">{t}</text>
          </g>
        );
      })}
      {/* Stacks (drawn from bottom to top) */}
      {stacks.map((stack, ki) => {
        const k = keys[ki];
        const top = stack.map(p => `${p.x},${p.y1}`).join(" ");
        const bottom = stack.slice().reverse().map(p => `${p.x},${p.y0}`).join(" ");
        return (
          <polygon key={k} points={top + " " + bottom} fill={colors[ki]} opacity="0.85"/>
        );
      })}
      {/* X labels */}
      {data.map((d, i) => (
        <text key={i} x={padL + i * stepX} y={h - 8}
              fontSize="11" textAnchor="middle" fill="var(--muted-foreground)"
              fontFamily="var(--font-mono)">{d.annee}</text>
      ))}
    </svg>
  );
};

Object.assign(window, {
  RISK_COLORS, RISK_LABELS, FISCAL_LABELS, FISCAL_COLORS,
  fmtNb, fmtFcfa,
  Badge, RiskBadge, FiscalBadge,
  KpiCard, Sparkline, BarRow, StackedBarRow,
  Donut, DonutWithLegend, Heatmap, Histogram, StackedAreaChart
});
