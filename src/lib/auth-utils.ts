import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";

/**
 * Vérifie que l'utilisateur connecté est un admin.
 * Retourne la session si OK, sinon un NextResponse d'erreur.
 */
export async function requireAdmin() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      error: NextResponse.json({ error: "Non authentifié" }, { status: 401 }),
      session: null as never,
    };
  }

  if ((session.user as { role?: string }).role !== "admin") {
    return {
      error: NextResponse.json({ error: "Accès réservé aux administrateurs" }, { status: 403 }),
      session: null as never,
    };
  }

  return { error: null, session };
}
