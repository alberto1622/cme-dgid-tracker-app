import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-utils";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { hashPassword } from "@/lib/password";

/**
 * POST /api/auth/register — Create a new user (admin only)
 */
export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const body = await req.json();
  const { email, name, password, role } = body;

  if (!email) {
    return NextResponse.json({ error: "Email requis" }, { status: 400 });
  }

  if (!password || password.length < 4) {
    return NextResponse.json({ error: "Mot de passe requis (min 4 caractères)" }, { status: 400 });
  }

  // Check if user already exists
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ error: "Cet email est déjà utilisé" }, { status: 409 });
  }

  const validRoles = ["user", "admin"] as const;
  const userRole = validRoles.includes(role) ? role : "user";

  const passwordHash = await hashPassword(password);

  await db.insert(users).values({
    openId: randomUUID(),
    email: email.toLowerCase(),
    name: name || null,
    passwordHash,
    role: userRole,
    loginMethod: "credentials",
  });

  return NextResponse.json({ success: true }, { status: 201 });
}
