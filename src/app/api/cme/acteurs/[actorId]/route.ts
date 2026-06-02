import { NextResponse } from "next/server";
import { getActeurById } from "@/api/cme-db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ actorId: string }> },
) {
  try {
    const { actorId } = await params;
    const acteur = await getActeurById(actorId);
    if (!acteur) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(acteur);
  } catch (error) {
    console.error("[API] cme/acteurs/[actorId] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
