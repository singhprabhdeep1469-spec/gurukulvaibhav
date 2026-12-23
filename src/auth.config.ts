import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";
import { authSecret } from "@/lib/site-url";

/**
 * Edge-safe Auth.js configuration (no DB, no bcrypt). Used by middleware for coarse route protection.
 * Fine-grained authorization always happens on the server (see src/lib/auth/guards.ts).
 */
export const authConfig = {
  pages: { signIn: "/login", error: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  trustHost: true,
  secret: authSecret(),
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const user = auth?.user as { role?: Role } | undefined;
      const needsAuth = ["/dashboard", "/my-learning", "/bookmarks", "/notes", "/certificates/mine", "/account", "/checkout", "/admin"].some(
        (p) => pathname === p || pathname.startsWith(p + "/"),
      );
      if (!needsAuth) return true;
      if (!user) return false; // redirects to /login?callbackUrl=...
      if (pathname.startsWith("/admin") && (!user.role || user.role === "STUDENT")) {
        return Response.redirect(new URL("/dashboard", request.nextUrl));
      }
      return true;
    },
    session({ session, token }) {
      if (session.user && token.uid) {
        session.user.id = token.uid as string;
        session.user.role = token.role as Role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
