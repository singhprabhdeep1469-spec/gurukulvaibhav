import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can, type Permission } from "@/lib/auth/permissions";

export class AuthorizationError extends Error {
  constructor(message = "You are not allowed to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** Current user (fresh from DB) or null. */
export async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db.user.findUnique({ where: { id: session.user.id }, include: { profile: true } });
  if (!user || !user.isActive) return null;
  return user;
}

/** For pages: redirects to login when not signed in. */
export async function requireUser(callbackUrl?: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login${callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`);
  return user;
}

/** For pages: requires a permission, else redirects. */
export async function requirePermissionPage(permission: Permission) {
  const user = await requireUser("/admin");
  if (!can(user.role, permission)) redirect(can(user.role, "admin:access") ? "/admin" : "/dashboard");
  return user;
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("Please sign in to continue.");
  return user;
}

export async function assertPermission(permission: Permission) {
  const user = await assertUser();
  if (!can(user.role, permission)) throw new AuthorizationError();
  return user;
}
