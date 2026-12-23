"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { FormMessage, fieldError } from "@/components/forms/form-message";
import { forgotPasswordAction, loginAction, registerAction, resendVerificationAction, resetPasswordAction } from "@/server/actions/auth";

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-10" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-charcoal cursor-pointer">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(loginAction, { ok: true });
  const [resendState, resend, resending] = useActionState(resendVerificationAction, { ok: true });
  const [email, setEmail] = useState("");
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/dashboard"} />
        <Field label="Email" htmlFor="email" error={fieldError(state, "email")}>
          <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" error={fieldError(state, "password")}>
          <PasswordInput id="password" name="password" autoComplete="current-password" required />
        </Field>
        <div className="flex justify-end text-sm"><Link href="/forgot-password" className="text-saffron-700 hover:underline">Forgot password?</Link></div>
        <FormMessage state={state} />
        <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null}Sign in</Button>
      </form>
      {!state.ok && state.error.includes("verify") ? (
        <form action={resend}>
          <input type="hidden" name="email" value={email} />
          <Button type="submit" variant="link" disabled={resending}>Resend verification email</Button>
          <FormMessage state={resendState} />
        </form>
      ) : null}
    </div>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, { ok: true });
  if (state.ok && state.message) {
    return (
      <div className="rounded-2xl border border-sand bg-parchment p-6 text-center">
        <p className="font-display text-2xl text-maroon-800">Check your inbox 📿</p>
        <p className="mt-2 text-sm text-muted">{state.message}</p>
        {process.env.NODE_ENV !== "production" ? <p className="mt-2 text-xs text-muted">In development mode the link is printed in the server console.</p> : null}
        <Button asChild variant="outline" className="mt-5"><Link href="/login">Go to sign in</Link></Button>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field label="Full name" htmlFor="name" error={fieldError(state, "name")}><Input id="name" name="name" autoComplete="name" required maxLength={80} /></Field>
      <Field label="Email" htmlFor="email" error={fieldError(state, "email")}><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters with letters and numbers." error={fieldError(state, "password")}><PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} /></Field>
      <Field label="Confirm password" htmlFor="confirm" error={fieldError(state, "confirm")}><PasswordInput id="confirm" name="confirm" autoComplete="new-password" required /></Field>
      <FormMessage state={state} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null}Create account</Button>
      <p className="text-center text-xs text-muted">By creating an account you agree to our <Link className="underline" href="/terms">Terms</Link> and <Link className="underline" href="/privacy">Privacy policy</Link>.</p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, { ok: true });
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" htmlFor="email" error={fieldError(state, "email")}><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
      <FormMessage state={state} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>Send reset link</Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, { ok: true });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" htmlFor="password" hint="At least 10 characters with letters and numbers." error={fieldError(state, "password")}><PasswordInput id="password" name="password" autoComplete="new-password" required minLength={10} /></Field>
      <Field label="Confirm new password" htmlFor="confirm" error={fieldError(state, "confirm")}><PasswordInput id="confirm" name="confirm" autoComplete="new-password" required /></Field>
      <FormMessage state={state} />
      <Button type="submit" className="w-full" size="lg" disabled={pending}>Set new password</Button>
    </form>
  );
}
