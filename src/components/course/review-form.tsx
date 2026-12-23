"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { submitReview } from "@/server/actions/student";
import { FormMessage } from "@/components/forms/form-message";

export function ReviewForm({ courseId, existing }: { courseId: string; existing?: { rating: number; title: string | null; content: string | null } | null }) {
  const [state, action, pending] = useActionState(submitReview, { ok: true });
  const [rating, setRating] = useState(existing?.rating ?? 0);
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-sand bg-parchment p-5">
      <p className="font-display text-xl text-maroon-800">{existing ? "Update your review" : "Rate this course"}</p>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)} className="cursor-pointer text-gold-500">
            <svg viewBox="0 0 20 20" className="size-7" fill={i <= rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.8l-5.1 2.6 1-5.6-4.1-4 5.7-.8z" /></svg>
          </button>
        ))}
      </div>
      <Input name="title" placeholder="Headline (optional)" defaultValue={existing?.title ?? ""} maxLength={120} />
      <Textarea name="content" placeholder="What did you learn? How was the teaching?" defaultValue={existing?.content ?? ""} maxLength={3000} />
      <FormMessage state={state} />
      <Button type="submit" disabled={pending || rating === 0}>{pending ? "Saving…" : "Submit review"}</Button>
    </form>
  );
}
