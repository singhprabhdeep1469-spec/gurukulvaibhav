import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { ActionButton } from "@/components/admin/action-button";
import { Badge, Stars } from "@/components/ui/misc";
import { moderatePost, moderateReview, moderateThread } from "@/server/actions/admin/site";
import { cn } from "@/lib/utils";

export const metadata = { title: "Moderation" };

export default async function ModerationAdmin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePermissionPage("content:manage");
  const { tab = "reviews" } = await searchParams;
  const [reviews, threads, posts] = await Promise.all([
    tab === "reviews" ? db.review.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true, email: true } }, course: { select: { title: true } } } }) : [],
    tab === "discussions" ? db.discussionThread.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true } }, course: { select: { title: true } }, _count: { select: { posts: true } } } }) : [],
    tab === "replies" ? db.discussionPost.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true } }, thread: { select: { id: true, title: true } } } }) : [],
  ]);
  return (
    <div className="max-w-5xl space-y-6">
      <AdminHeader title="Moderation" description="Hide inappropriate reviews or discussion posts; pin and lock threads." />
      <nav className="flex gap-1 border-b border-sand">{[["reviews", "Reviews"], ["discussions", "Discussion threads"], ["replies", "Replies"]].map(([id, l]) => <Link key={id} href={`?tab=${id}`} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", tab === id ? "border-saffron-600 font-medium text-maroon-800" : "border-transparent text-muted")}>{l}</Link>)}</nav>
      <ul className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-2xl border border-sand bg-parchment p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} /><b>{r.user.name ?? r.user.email}</b><span className="text-muted">on {r.course.title}</span>{r.status !== "PUBLISHED" ? <Badge variant="muted">{r.status.toLowerCase()}</Badge> : null}<ActionButton size="sm" variant="ghost" className="ml-auto" action={moderateReview.bind(null, r.id, r.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED")}>{r.status === "PUBLISHED" ? "Hide" : "Publish"}</ActionButton></div>
            {r.title ? <p className="mt-1 font-medium">{r.title}</p> : null}
            {r.content ? <p className="mt-1 text-muted">{r.content}</p> : null}
          </li>
        ))}
        {threads.map((t) => (
          <li key={t.id} className="rounded-2xl border border-sand bg-parchment p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/discussions/${t.id}`} className="font-medium text-maroon-800 hover:underline" target="_blank">{t.title}</Link>
              <span className="text-muted">{t.course.title} · {t.user.name} · {t._count.posts} replies</span>
              {t.isPinned ? <Badge variant="gold">pinned</Badge> : null}{t.isLocked ? <Badge variant="outline">locked</Badge> : null}{t.status !== "PUBLISHED" ? <Badge variant="muted">hidden</Badge> : null}
              <span className="ml-auto flex gap-1">
                <ActionButton size="sm" variant="ghost" action={moderateThread.bind(null, t.id, { isPinned: !t.isPinned })}>{t.isPinned ? "Unpin" : "Pin"}</ActionButton>
                <ActionButton size="sm" variant="ghost" action={moderateThread.bind(null, t.id, { isLocked: !t.isLocked })}>{t.isLocked ? "Unlock" : "Lock"}</ActionButton>
                <ActionButton size="sm" variant="ghost" action={moderateThread.bind(null, t.id, { status: t.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED" })}>{t.status === "PUBLISHED" ? "Hide" : "Show"}</ActionButton>
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-muted">{t.body}</p>
          </li>
        ))}
        {posts.map((p) => (
          <li key={p.id} className="rounded-2xl border border-sand bg-parchment p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b>{p.user.name}</b><span className="text-muted">in <Link className="hover:underline" href={`/discussions/${p.thread.id}`}>{p.thread.title}</Link></span>{p.status !== "PUBLISHED" ? <Badge variant="muted">hidden</Badge> : null}<ActionButton size="sm" variant="ghost" className="ml-auto" action={moderatePost.bind(null, p.id, p.status === "PUBLISHED" ? "HIDDEN" : "PUBLISHED")}>{p.status === "PUBLISHED" ? "Hide" : "Show"}</ActionButton></div>
            <p className="mt-1 text-muted">{p.body}</p>
          </li>
        ))}
        {reviews.length + threads.length + posts.length === 0 ? <p className="text-sm text-muted">Nothing here yet.</p> : null}
      </ul>
    </div>
  );
}
