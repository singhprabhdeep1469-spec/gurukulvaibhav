import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { isGoogleAuthEnabled } from "@/lib/env";

class EmailNotVerified extends CredentialsSignin {
  code = "email_not_verified";
}
class AccountDisabled extends CredentialsSignin {
  code = "account_disabled";
}

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

const REVALIDATE_MS = 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  providers: [
    ...(isGoogleAuthEnabled()
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            // Linking to an existing account with the same email is allowed only for Google-verified emails (see signIn).
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await db.user.findUnique({ where: { email: parsed.data.email } });
        if (!user?.passwordHash) return null;
        const ok = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!ok) return null;
        if (!user.isActive) throw new AccountDisabled();
        if (!user.emailVerified) throw new EmailNotVerified();
        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (!user?.email) return false;
      const existing = await db.user.findUnique({ where: { email: user.email.toLowerCase() } });
      if (existing && !existing.isActive) return false;
      // Linking by email is only safe when Google itself vouches for the address.
      if (account?.provider === "google" && profile?.email_verified !== true) return false;
      if (account?.provider === "google" && existing && !existing.emailVerified && profile?.email_verified) {
        await db.user.update({ where: { id: existing.id }, data: { emailVerified: new Date() } });
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        const fresh = await db.user.findUnique({ where: { id: user.id } });
        if (!fresh) return null;
        token.uid = fresh.id;
        token.role = fresh.role;
        token.sv = fresh.sessionVersion;
        token.checkedAt = Date.now();
        await db.user.update({ where: { id: fresh.id }, data: { lastLoginAt: new Date() } });
        return token;
      }
      // Re-validate periodically so suspensions, role changes and "sign out everywhere" take effect.
      if (token.uid && Date.now() - ((token.checkedAt as number) ?? 0) > REVALIDATE_MS) {
        const fresh = await db.user.findUnique({
          where: { id: token.uid as string },
          select: { role: true, isActive: true, sessionVersion: true, name: true, image: true },
        });
        if (!fresh || !fresh.isActive || fresh.sessionVersion !== token.sv) return null;
        token.role = fresh.role;
        token.name = fresh.name;
        token.picture = fresh.image;
        token.checkedAt = Date.now();
      }
      return token;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.id) return;
      await db.studentProfile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    },
    async linkAccount({ user, account }) {
      if (account.provider === "google" && user.id) {
        await db.user.updateMany({ where: { id: user.id, emailVerified: null }, data: { emailVerified: new Date() } });
      }
    },
  },
});
