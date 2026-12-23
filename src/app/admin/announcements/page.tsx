import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminForm } from "@/components/admin/admin-form";
import { ActionButton } from "@/components/admin/action-button";
import { Badge } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { createAnnouncement, setAnnouncementPublished } from "@/server/actions/admin/site";

export const metadata = { title: "Announcements" };

export default async function AnnouncementsAdmin() {
  await requirePermissionPage("site:manage");
  const [items, courses] = await Promise.all([
    db.announcement.findMany({ orderBy: { publishedAt: "desc" }, take: 100, include: { course: { select: { title: true } }, createdBy: { select: { name: true } } } }),
    db.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_420px]">
      <div>
        <AdminHeader title="Announcements" description="Shown on student dashboards and sent as notifications; optionally emailed (students can opt out)." />
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="rounded-2xl border border-sand bg-parchment p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xl text-maroon-800">{a.title}</h3>
                <Badge variant="outline">{a.audience === "COURSE" ? a.course?.title : a.audience.toLowerCase()}</Badge>
                {a.sendEmail ? <Badge variant="gold">emailed</Badge> : null}
                {!a.isPublished ? <Badge variant="muted">hidden</Badge> : null}
                <span className="ml-auto text-xs text-muted">{a.publishedAt.toLocaleDateString("en-IN")} · {a.createdBy?.name ?? "system"}</span>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{a.body}</p>
              <ActionButton size="sm" variant="ghost" className="mt-2" action={setAnnouncementPublished.bind(null, a.id, !a.isPublished)}>{a.isPublished ? "Hide from dashboards" : "Show again"}</ActionButton>
            </li>
          ))}
          {items.length === 0 ? <p className="text-sm text-muted">No announcements yet.</p> : null}
        </ul>
      </div>
      <aside className="h-fit rounded-2xl border border-sand bg-parchment p-5 xl:sticky xl:top-20">
        <h2 className="mb-3 font-display text-xl text-maroon-800">New announcement</h2>
        <AdminForm action={createAnnouncement} submitLabel="Publish" resetOnSuccess>
          <Field label="Title" htmlFor="t"><Input id="t" name="title" required /></Field>
          <Field label="Message" htmlFor="b"><Textarea id="b" name="body" rows={6} required /></Field>
          <Field label="Audience" htmlFor="au"><Select id="au" name="audience" defaultValue="EVERYONE"><option value="EVERYONE">Everyone</option><option value="STUDENTS">All students</option><option value="SUBSCRIBERS">Active members</option><option value="COURSE">Students of one course</option></Select></Field>
          <Field label="Course (for course audience)" htmlFor="ci"><Select id="ci" name="courseId" defaultValue=""><option value="">—</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox name="sendEmail" />Also send by email</label>
        </AdminForm>
      </aside>
    </div>
  );
}
