import { NextResponse } from "next/server";
import { getActeurParcelles } from "@/api/cme-db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ actorId: string }> },
) {
  try {
    const { actorId } = await params;
    const data = await getActeurParcelles(actorId);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[API] cme/acteurs/parcelles error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
