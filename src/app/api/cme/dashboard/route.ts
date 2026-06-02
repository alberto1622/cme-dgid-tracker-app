import { NextResponse } from "next/server";
import { getDashboardKpis, getSourceCoverage, getScoreDistribution, getAlertesCount, getActeursImmoStats } from "@/api/cme-db";

export async function GET() {
  try {
    const [kpis, sourceCoverage, scoreDistribution, alertes, acteurs] = await Promise.all([
      getDashboardKpis(),
      getSourceCoverage(),
      getScoreDistribution(),
      getAlertesCount(),
      getActeursImmoStats(),
    ]);
    return NextResponse.json({ kpis, sourceCoverage, scoreDistribution, alertes, acteurs });
  } catch (error) {
    console.error("[API] cme/dashboard error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
