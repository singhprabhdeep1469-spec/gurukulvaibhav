"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { FormMessage, fieldError } from "@/components/forms/form-message";
import { createThread, replyToThread } from "@/server/actions/student";

export function NewThreadForm({ courseId, lessons, defaultLessonId }: { courseId: string; lessons: { id: string; title: string }[]; defaultLessonId?: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(createThread, { ok: true });
  useEffect(() => {
    if (state.ok && state.data?.id) router.push(`/discussions/${state.data.id}`);
  }, [state, router]);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="courseId" value={courseId} />
      <Field label="Title" htmlFor="title" error={fieldError(state, "title")}><Input id="title" name="title" required minLength={5} maxLength={160} placeholder="e.g. How long should the svarita be held?" /></Field>
      <Field label="Related lesson (optional)" htmlFor="lessonId">
        <Select id="lessonId" name="lessonId" defaultValue={defaultLessonId ?? ""}>
          <option value="">General question</option>
          {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
        </Select>
      </Field>
      <Field label="Your question" htmlFor="body" error={fieldError(state, "body")}><Textarea id="body" name="body" required minLength={10} maxLength={5000} rows={5} /></Field>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Posting…" : "Post question"}</Button>
    </form>
  );
}

export function ReplyForm({ threadId }: { threadId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(replyToThread, { ok: true });
  useEffect(() => {
    if (state.ok && state.message) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="threadId" value={threadId} />
      <Field label="Your reply" htmlFor="reply" error={fieldError(state, "body")}><Textarea id="reply" name="body" required minLength={2} maxLength={5000} rows={4} /></Field>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending}>{pending ? "Posting…" : "Post reply"}</Button>
    </form>
  );
}
