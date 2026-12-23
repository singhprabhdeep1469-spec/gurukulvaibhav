"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { submitContactAction } from "@/server/actions/student";
import { FormMessage, fieldError } from "@/components/forms/form-message";

export function ContactForm({ subject, message }: { subject?: string; message?: string }) {
  const [state, action, pending] = useActionState(submitContactAction, { ok: true });
  return (
    <form action={action} className="space-y-5 rounded-md border border-sand bg-parchment p-5 sm:p-8 [&_input]:h-12 [&_input]:text-base [&_label]:text-base [&_textarea]:text-base">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={fieldError(state, "name")}><Input id="name" name="name" required maxLength={80} autoComplete="name" /></Field>
        <Field label="Email" htmlFor="email" error={fieldError(state, "email")}><Input id="email" name="email" type="email" required autoComplete="email" /></Field>
      </div>
      <Field label="Subject" htmlFor="subject"><Input id="subject" name="subject" maxLength={160} defaultValue={subject} /></Field>
      <Field label="Message" htmlFor="message" error={fieldError(state, "message")}><Textarea id="message" name="message" required rows={6} maxLength={5000} defaultValue={message} /></Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <FormMessage state={state} />
      <Button type="submit" size="lg" variant="maroon" disabled={pending}>{pending ? "Sending…" : "Send message"}</Button>
    </form>
  );
}
