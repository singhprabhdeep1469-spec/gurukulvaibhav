import type { Metadata } from "next";
import Link from "next/link";
import { isGoogleAuthEnabled } from "@/lib/env";
import { LoginForm } from "@/components/forms/auth-forms";
import { GoogleButton } from "@/components/forms/google-button";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; reset?: string; verified?: string; error?: string }> }) {
  const sp = await searchParams;
  const cb = sp.callbackUrl?.startsWith("/") && !sp.callbackUrl.startsWith("//") ? sp.callbackUrl : "/dashboard";
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Welcome back</h1>
      <p className="mt-2 text-sm text-muted">Sign in to continue learning.</p>
      {sp.reset ? <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Your password has been reset. Please sign in.</p> : null}
      {sp.verified ? <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Email verified. You can now sign in.</p> : null}
      {sp.error ? <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Sign-in failed. Please try again.</p> : null}
      <div className="mt-8 space-y-5">
        {isGoogleAuthEnabled() ? (
          <>
            <GoogleButton callbackUrl={cb} />
            <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-sand" />or with email<span className="h-px flex-1 bg-sand" /></div>
          </>
        ) : null}
        <LoginForm callbackUrl={cb} />
      </div>
      <p className="mt-8 text-center text-sm text-muted">New to Gurukul? <Link href="/register" className="font-medium text-saffron-700 hover:underline">Create a free account</Link></p>
    </>
  );
}
