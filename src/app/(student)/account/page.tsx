import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { signOutEverywhereAction } from "@/server/actions/auth";
import { AvatarUploader, PasswordForm, ProfileForm } from "@/components/student/account-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Account settings" };

export default async function AccountPage() {
  const user = await requireUser("/account");
  const accounts = await db.account.findMany({ where: { userId: user.id }, select: { provider: true } });
  const p = user.profile;
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Account settings</h1>
      <Card>
        <CardHeader><CardTitle>Profile</CardTitle><CardDescription>{user.email} {user.emailVerified ? <Badge variant="success" className="ml-1">Verified</Badge> : <Badge variant="danger">Unverified</Badge>}</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          <AvatarUploader name={user.name ?? user.email} image={user.image} />
          <ProfileForm profile={{ name: user.name ?? "", bio: p?.bio ?? "", phone: p?.phone ?? "", city: p?.city ?? "", country: p?.country ?? "", preferredLanguage: p?.preferredLanguage ?? "en", timezone: p?.timezone ?? "Asia/Kolkata", dailyGoalMinutes: p?.dailyGoalMinutes ?? 15, autoplayNext: p?.autoplayNext ?? true, emailAnnouncements: p?.emailAnnouncements ?? true }} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Password</CardTitle></CardHeader>
        <CardContent><PasswordForm hasPassword={Boolean(user.passwordHash)} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Security</CardTitle><CardDescription>Connected sign-in methods: {["Email", ...accounts.map((a) => a.provider[0]!.toUpperCase() + a.provider.slice(1))].join(", ")}</CardDescription></CardHeader>
        <CardContent>
          <form action={signOutEverywhereAction}>
            <p className="mb-3 text-sm text-muted">Signed in on a shared or lost device? Sign out of every session, including this one.</p>
            <Button type="submit" variant="outline">Sign out of all devices</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
