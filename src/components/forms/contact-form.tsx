"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { submitContactAction } from "@/server/actions/student";
import { FormMessage, fieldError } from "@/components/forms/form-message";

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContactAction, { ok: true });
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-sand bg-parchment p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={fieldError(state, "name")}><Input id="name" name="name" required maxLength={80} autoComplete="name" /></Field>
        <Field label="Email" htmlFor="email" error={fieldError(state, "email")}><Input id="email" name="email" type="email" required autoComplete="email" /></Field>
      </div>
      <Field label="Subject" htmlFor="subject"><Input id="subject" name="subject" maxLength={160} /></Field>
      <Field label="Message" htmlFor="message" error={fieldError(state, "message")}><Textarea id="message" name="message" required rows={6} maxLength={5000} /></Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send message"}</Button>
    </form>
  );
}
