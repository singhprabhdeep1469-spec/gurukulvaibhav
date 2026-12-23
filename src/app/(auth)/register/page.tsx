import type { Metadata } from "next";
import Link from "next/link";
import { emailReady, isGoogleAuthEnabled } from "@/lib/env";
import { RegisterForm } from "@/components/forms/auth-forms";
import { GoogleButton } from "@/components/forms/google-button";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  const google = isGoogleAuthEnabled();
  const email = emailReady();
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Begin your journey</h1>
      <p className="mt-2 text-sm text-muted">Create a free account to start learning today.</p>
      <div className="mt-8 space-y-5">
        {google ? <GoogleButton /> : null}
        {google && email ? (
            <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-sand" />or with email<span className="h-px flex-1 bg-sand" /></div>
        ) : null}
        {email ? <RegisterForm /> : null}
        {!google && !email ? (
          <p className="rounded-2xl border border-sand bg-parchment p-6 text-center text-sm text-muted">New accounts open soon. Until then, you can browse the site or <Link href="/contact" className="font-medium text-saffron-700 hover:underline">write to us</Link>.</p>
        ) : null}
      </div>
      <p className="mt-8 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-saffron-700 hover:underline">Sign in</Link></p>
    </>
  );
}
