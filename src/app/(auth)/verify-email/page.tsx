import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, XCircle } from "lucide-react";
import { verifyEmailToken } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Verify email", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await verifyEmailToken(token) : false;
  return (
    <div className="text-center">
      {ok ? <BadgeCheck className="mx-auto size-14 text-emerald-700" /> : <XCircle className="mx-auto size-14 text-red-700" />}
      <h1 className="mt-4 font-display text-4xl font-semibold text-maroon-800">{ok ? "Email verified" : "Link invalid or expired"}</h1>
      <p className="mt-2 text-sm text-muted">{ok ? "Your account is ready. Sign in to start learning." : "Request a fresh verification email from the sign-in page."}</p>
      <Button asChild className="mt-6"><Link href={ok ? "/login?verified=1" : "/login"}>Go to sign in</Link></Button>
    </div>
  );
}
