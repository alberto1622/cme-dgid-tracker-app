import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword } from "@/lib/password";

export type AppRole = "user" | "admin";

type SeedAccount = { email: string; password: string; name: string; role: AppRole };

function getSeedAccounts(): SeedAccount[] {
  const adminEmail = process.env.ADMIN_EMAIL ?? "bakhoum.alou21@gmail.com";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "admin";
  return [
    { email: adminEmail, password: adminPassword, name: "Administrateur", role: "admin" },
  ];
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email & mot de passe",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;

        // 1. Check seed accounts first
        const seedAccount = getSeedAccounts().find(
          (a) =>
            a.email.toLowerCase() === credentials.email.toLowerCase() &&
            a.password === credentials.password,
        );
        if (seedAccount) {
          return {
            id: seedAccount.email,
            email: seedAccount.email,
            name: seedAccount.name,
            role: seedAccount.role,
          };
        }

        // 2. Check database users
        const [dbUser] = await db
          .select()
          .from(users)
          .where(eq(users.email, credentials.email.toLowerCase()))
          .limit(1);

        if (!dbUser || !dbUser.passwordHash) return null;

        const valid = await verifyPassword(credentials.password, dbUser.passwordHash);
        if (!valid) return null;

        // Update last sign-in
        await db
          .update(users)
          .set({ lastSignedIn: new Date() })
          .where(eq(users.id, dbUser.id));

        return {
          id: String(dbUser.id),
          email: dbUser.email ?? "",
          name: dbUser.name ?? "",
          role: dbUser.role as AppRole,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = (user as { id?: string }).id ?? token.sub;
        token.role = (user as { role?: AppRole }).role ?? "user";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub;
        session.user.role = (token.role as AppRole) ?? "user";
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
