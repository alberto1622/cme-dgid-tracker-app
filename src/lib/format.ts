const nf = new Intl.NumberFormat("fr-FR");

// PostgreSQL returns bigint/numeric as strings — always coerce to number
function num(n: unknown): number | null {
  if (n == null) return null;
  const v = typeof n === "number" ? n : Number(n);
  return isNaN(v) ? null : v;
}

export function fmtNb(n: number | string | null | undefined): string {
  const v = num(n);
  if (v == null) return "—";
  return nf.format(v);
}

export function fmtFcfa(n: number | string | null | undefined): string {
  const v = num(n);
  if (v == null) return "—";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} Md F`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(".", ",")} M F`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)} k F`;
  return `${sign}${nf.format(abs)} F`;
}

export function fmtPct(n: number | string | null | undefined): string {
  const v = num(n);
  if (v == null) return "—";
  return `${v.toFixed(1).replace(".", ",")} %`;
}
