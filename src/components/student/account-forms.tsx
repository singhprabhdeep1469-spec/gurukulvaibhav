"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Avatar } from "@/components/ui/misc";
import { FormMessage, fieldError } from "@/components/forms/form-message";
import { changePasswordAction, setAvatarUrl, updateProfileAction } from "@/server/actions/student";

type Profile = { name: string; bio: string; phone: string; city: string; country: string; preferredLanguage: string; timezone: string; dailyGoalMinutes: number; autoplayNext: boolean; emailAnnouncements: boolean };

const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "Australia/Sydney", "Pacific/Auckland", "UTC"];

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(updateProfileAction, { ok: true });
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor="name" error={fieldError(state, "name")} className="sm:col-span-2"><Input id="name" name="name" defaultValue={profile.name} required maxLength={80} /></Field>
      <Field label="About you" htmlFor="bio" className="sm:col-span-2"><Textarea id="bio" name="bio" defaultValue={profile.bio} maxLength={600} rows={3} /></Field>
      <Field label="Phone" htmlFor="phone"><Input id="phone" name="phone" defaultValue={profile.phone} maxLength={30} autoComplete="tel" /></Field>
      <Field label="City" htmlFor="city"><Input id="city" name="city" defaultValue={profile.city} maxLength={80} /></Field>
      <Field label="Country" htmlFor="country"><Input id="country" name="country" defaultValue={profile.country} maxLength={80} /></Field>
      <Field label="Preferred translation language" htmlFor="preferredLanguage">
        <Select id="preferredLanguage" name="preferredLanguage" defaultValue={profile.preferredLanguage}>
          {[["en", "English"], ["hi", "Hindi"], ["sa", "Sanskrit"], ["ta", "Tamil"], ["te", "Telugu"], ["kn", "Kannada"], ["ml", "Malayalam"], ["mr", "Marathi"], ["gu", "Gujarati"], ["bn", "Bengali"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <Field label="Timezone (for streaks)" htmlFor="timezone" error={fieldError(state, "timezone")}>
        <Select id="timezone" name="timezone" defaultValue={profile.timezone}>{[...new Set([profile.timezone, ...TIMEZONES])].map((t) => <option key={t}>{t}</option>)}</Select>
      </Field>
      <Field label="Daily goal (minutes)" htmlFor="dailyGoalMinutes" error={fieldError(state, "dailyGoalMinutes")}><Input id="dailyGoalMinutes" name="dailyGoalMinutes" type="number" min={5} max={240} defaultValue={profile.dailyGoalMinutes} /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox name="autoplayNext" defaultChecked={profile.autoplayNext} />Autoplay the next lesson</label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox name="emailAnnouncements" defaultChecked={profile.emailAnnouncements} />Email me announcements about new courses</label>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button></div>
    </form>
  );
}

export function AvatarUploader({ name, image }: { name: string; image: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState(image);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-5">
      <Avatar src={src} name={name} className="size-20 text-xl" />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          start(async () => {
            const fd = new FormData();
            fd.set("kind", "avatar");
            fd.set("file", file);
            const res = await fetch("/api/uploads", { method: "POST", body: fd });
            const json = await res.json();
            if (!res.ok) return void toast.error(json.error ?? "Upload failed");
            const r = await setAvatarUrl(json.url);
            if (r.ok) { setSrc(json.url); toast.success("Photo updated"); } else toast.error(r.error);
          });
        }} />
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>{pending ? <Loader2 className="animate-spin" /> : <Camera />}Change photo</Button>
        {src ? <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await setAvatarUrl(null); if (r.ok) setSrc(null); })}>Remove</Button> : null}
        <p className="w-full text-xs text-muted">JPG, PNG or WebP, up to 5 MB.</p>
      </div>
    </div>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, { ok: true });
  return (
    <form action={action} className="grid gap-4 sm:max-w-md">
      {hasPassword ? <Field label="Current password" htmlFor="current" error={fieldError(state, "current")}><Input id="current" name="current" type="password" autoComplete="current-password" required /></Field> : <p className="text-sm text-muted">You signed up with Google. Set a password to also sign in with email.</p>}
      <Field label="New password" htmlFor="npw" hint="At least 10 characters with letters and numbers." error={fieldError(state, "password")}><Input id="npw" name="password" type="password" autoComplete="new-password" required minLength={10} /></Field>
      <Field label="Confirm new password" htmlFor="cpw" error={fieldError(state, "confirm")}><Input id="cpw" name="confirm" type="password" autoComplete="new-password" required /></Field>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} className="justify-self-start">{hasPassword ? "Change password" : "Set password"}</Button>
    </form>
  );
}
