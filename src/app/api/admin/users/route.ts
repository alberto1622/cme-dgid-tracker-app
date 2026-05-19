import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-utils";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq, count } from "drizzle-orm";

/**
 * GET /api/admin/users — List all users (admin only)
 */
export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = req.nextUrl;
  const limit = parseInt(searchParams.get("limit") ?? "50");
  const offset = parseInt(searchParams.get("offset") ?? "0");

  const [rows, [{ value: total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .limit(limit)
      .offset(offset)
      .orderBy(users.id),
    db.select({ value: count() }).from(users),
  ]);

  return NextResponse.json({ rows, total });
}

/**
 * PATCH /api/admin/users — Update user role or name (admin only)
 */
export async function PATCH(req: NextRequest) {
  const { error, session } = await requireAdmin();
  if (error) return error;

  const body = await req.json();
  const { id, role, name } = body;

  if (!id) {
    return NextResponse.json({ error: "id requis" }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };

  const validRoles = ["user", "admin"] as const;
  if (role && validRoles.includes(role)) {
    // Prevent admin from demoting themselves
    if (String(id) === session.user.id && role !== "admin") {
      return NextResponse.json(
        { error: "Vous ne pouvez pas modifier votre propre rôle" },
        { status: 400 },
      );
    }
    updates.role = role;
  }

  if (name !== undefined) updates.name = name;

  await db.update(users).set(updates).where(eq(users.id, id));

  return NextResponse.json({ success: true });
}

/**
 * DELETE /api/admin/users?id=X — Delete user (admin only)
 */
export async function DELETE(req: NextRequest) {
  const { error, session } = await requireAdmin();
  if (error) return error;

  const id = parseInt(req.nextUrl.searchParams.get("id") ?? "0");

  if (!id) {
    return NextResponse.json({ error: "id requis" }, { status: 400 });
  }

  // Prevent self-deletion
  if (String(id) === session.user.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas supprimer votre propre compte" },
      { status: 400 },
    );
  }

  await db.delete(users).where(eq(users.id, id));

  return NextResponse.json({ success: true });
}
