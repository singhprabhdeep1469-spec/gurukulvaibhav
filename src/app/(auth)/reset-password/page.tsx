import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Choose a new password</h1>
      {token ? <div className="mt-8"><ResetPasswordForm token={token} /></div> : <p className="mt-4 text-sm text-red-800">This link is incomplete. <Link className="underline" href="/forgot-password">Request a new one</Link>.</p>}
    </>
  );
}
