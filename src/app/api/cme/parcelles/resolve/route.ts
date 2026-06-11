import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { resolveNicadsBySearch } from "@/api/cme-db";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ nicads: [], count: 0 });
  }
  try {
    const nicads = await resolveNicadsBySearch(q);
    return NextResponse.json({ nicads, count: nicads.length });
  } catch (error) {
    console.error("[API] parcelles/resolve error:", error);
    return NextResponse.json({ nicads: [], count: 0 });
  }
}
