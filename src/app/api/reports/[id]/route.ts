import { NextResponse } from "next/server";
import { getReportById, deleteReport } from "@/api/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const report = await getReportById(Number(id));
    if (!report) return NextResponse.json({ error: "Rapport introuvable" }, { status: 404 });
    return NextResponse.json(report);
  } catch (error) {
    console.error("[api/reports/:id GET]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await deleteReport(Number(id));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[api/reports/:id DELETE]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
