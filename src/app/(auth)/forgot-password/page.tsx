import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/auth-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Forgot your password?</h1>
      <p className="mt-2 text-sm text-muted">Enter your email and we will send you a link to reset it.</p>
      <div className="mt-8"><ForgotPasswordForm /></div>
      <p className="mt-8 text-center text-sm"><Link href="/login" className="text-saffron-700 hover:underline">Back to sign in</Link></p>
    </>
  );
}
