"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { consumeAuthToken, createAuthToken } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/email";
import { passwordResetEmail, verificationEmail } from "@/lib/email/templates";
import { clientIp, enforceRateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/utils";
import { type ActionResult, toActionError, UserFacingError, zEmail, zPassword } from "@/lib/actions";
import { emailReady } from "@/lib/env";
import { assertUser } from "@/lib/auth/guards";

function safeCallback(url: unknown) {
  const s = typeof url === "string" ? url : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
}

async function sendVerification(user: { id: string; email: string; name: string | null }) {
  const token = await createAuthToken(user.id, "EMAIL_VERIFICATION");
  await sendEmail({ to: user.email, ...verificationEmail(user.name, absoluteUrl(`/verify-email?token=${token}`)) });
}

const registerSchema = z
  .object({ name: z.string().trim().min(2, "Please enter your name").max(80), email: zEmail, password: zPassword, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function registerAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    if (!emailReady()) throw new UserFacingError("Sign-up by email opens soon.");
    const ip = await clientIp();
    await enforceRateLimit(`register:${ip}`, 5, 3600);
    const data = registerSchema.parse(Object.fromEntries(fd));
    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing) {
      // Do not reveal whether an account exists; re-send verification if still unverified.
      if (!existing.emailVerified) await sendVerification(existing);
      return { ok: true, message: "Check your inbox to verify your email address." };
    }
    const user = await db.user.create({
      data: { name: data.name, email: data.email, passwordHash: await hashPassword(data.password), profile: { create: {} } },
    });
    await sendVerification(user);
    return { ok: true, message: "Account created! We have sent a verification link to your email." };
  } catch (e) {
    return toActionError(e);
  }
}

const loginSchema = z.object({ email: zEmail, password: z.string().min(1, "Enter your password").max(200) });

export async function loginAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const callbackUrl = safeCallback(fd.get("callbackUrl"));
  try {
    const data = loginSchema.parse({ email: fd.get("email"), password: fd.get("password") });
    const ip = await clientIp();
    await enforceRateLimit(`login:ip:${ip}`, 20, 900);
    await enforceRateLimit(`login:email:${data.email}`, 8, 900);
    await signIn("credentials", { email: data.email, password: data.password, redirectTo: callbackUrl });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      if (code === "email_not_verified") return { ok: false, error: "Please verify your email first. Use “Resend verification” below." };
      if (code === "account_disabled") return { ok: false, error: "This account has been disabled. Please contact support." };
      return { ok: false, error: "Incorrect email or password." };
    }
    return toActionError(e);
  }
}

export async function googleSignInAction(fd: FormData) {
  await signIn("google", { redirectTo: safeCallback(fd.get("callbackUrl")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

/** Invalidates every session for the current user (bumps sessionVersion), then signs out here. */
export async function signOutEverywhereAction() {
  const user = await assertUser();
  await db.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
  await signOut({ redirectTo: "/login" });
}

export async function resendVerificationAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    const email = zEmail.parse(fd.get("email"));
    await enforceRateLimit(`verify:${email}`, 3, 3600);
    const user = await db.user.findUnique({ where: { email } });
    if (user && !user.emailVerified) await sendVerification(user);
    return { ok: true, message: "If that account needs verification, a new link is on its way." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function verifyEmailToken(token: string) {
  const userId = await consumeAuthToken(token, "EMAIL_VERIFICATION");
  if (!userId) return false;
  await db.user.update({ where: { id: userId }, data: { emailVerified: new Date() } });
  return true;
}

export async function forgotPasswordAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    if (!emailReady()) throw new UserFacingError("Password reset by email is not available yet. Please use the contact page.");
    const email = zEmail.parse(fd.get("email"));
    const ip = await clientIp();
    await enforceRateLimit(`forgot:ip:${ip}`, 10, 3600);
    await enforceRateLimit(`forgot:${email}`, 3, 3600);
    const user = await db.user.findUnique({ where: { email } });
    if (user && user.isActive) {
      const token = await createAuthToken(user.id, "PASSWORD_RESET");
      await sendEmail({ to: user.email, ...passwordResetEmail(user.name, absoluteUrl(`/reset-password?token=${token}`)) });
    }
    return { ok: true, message: "If an account exists for that email, a reset link has been sent." };
  } catch (e) {
    return toActionError(e);
  }
}

const resetSchema = z
  .object({ token: z.string().min(10), password: zPassword, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function resetPasswordAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let done = false;
  try {
    const data = resetSchema.parse(Object.fromEntries(fd));
    const userId = await consumeAuthToken(data.token, "PASSWORD_RESET");
    if (!userId) return { ok: false, error: "This reset link is invalid or has expired. Please request a new one." };
    await db.user.update({
      where: { id: userId },
      // A successful reset also proves email ownership and logs out all other sessions.
      data: { passwordHash: await hashPassword(data.password), emailVerified: new Date(), sessionVersion: { increment: 1 } },
    });
    done = true;
  } catch (e) {
    return toActionError(e);
  }
  if (done) redirect("/login?reset=1");
  return { ok: true };
}
