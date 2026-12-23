import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { getCourseAccess } from "@/lib/access";
import { Badge, Avatar } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReplyForm } from "@/components/discussion/forms";

export const metadata: Metadata = { title: "Discussion", robots: { index: false } };

const STAFF = new Set(["INSTRUCTOR", "CONTENT_MANAGER", "ADMIN"]);

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const thread = await db.discussionThread.findUnique({
    where: { id },
    include: {
      course: true,
      lesson: { select: { id: true, title: true } },
      user: { select: { name: true, image: true, role: true } },
      posts: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "asc" }, include: { user: { select: { name: true, image: true, role: true } } } },
    },
  });
  if (!thread || thread.status !== "PUBLISHED") notFound();
  const user = await getCurrentUser();
  const access = await getCourseAccess(user, thread.course);
  if (!access.canWatch) {
    return (
      <div className="container-page max-w-2xl py-20 text-center">
        <h1 className="font-display text-3xl text-maroon-800">This discussion is for enrolled students</h1>
        <Button asChild className="mt-6"><Link href={user ? `/courses/${thread.course.slug}` : `/login?callbackUrl=/discussions/${id}`}>{user ? "View course" : "Sign in"}</Link></Button>
      </div>
    );
  }

  const entries = [{ id: thread.id, body: thread.body, createdAt: thread.createdAt, user: thread.user }, ...thread.posts];
  return (
    <div className="container-page max-w-3xl py-12">
      <Link href={`/courses/${thread.course.slug}/discussions`} className="text-sm text-saffron-700 hover:underline">← {thread.course.title} discussions</Link>
      <h1 className="mt-3 font-display text-4xl font-semibold text-maroon-800">{thread.title}</h1>
      {thread.lesson ? <p className="mt-1 text-sm text-muted">About lesson: <Link className="text-saffron-700 hover:underline" href={`/learn/${thread.course.slug}/${thread.lesson.id}`}>{thread.lesson.title}</Link></p> : null}
      <ol className="mt-8 space-y-4">
        {entries.map((e, i) => (
          <li key={e.id}>
            <Card className={i === 0 ? "border-gold-400/60" : undefined}>
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <Avatar src={e.user.image} name={e.user.name ?? "Student"} className="size-8" />
                  <span className="text-sm font-medium">{e.user.name ?? "Student"}</span>
                  {STAFF.has(e.user.role) ? <Badge variant="gold">Teacher</Badge> : null}
                  <span className="ml-auto text-xs text-muted">{e.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                </div>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-charcoal">{e.body}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        {thread.isLocked ? <p className="flex items-center gap-2 text-sm text-muted"><Lock className="size-4" />This discussion is locked.</p> : user ? <ReplyForm threadId={thread.id} /> : null}
      </div>
    </div>
  );
}
