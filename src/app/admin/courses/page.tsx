import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox } from "@/components/admin/admin-header";
import { Button } from "@/components/ui/button";
import { Badge, Table } from "@/components/ui/misc";
import { formatDuration, formatPrice } from "@/lib/utils";

export const metadata = { title: "Courses" };

const STATUS = { PUBLISHED: "success", DRAFT: "muted", ARCHIVED: "outline" } as const;

export default async function AdminCourses({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string }> }) {
  await requirePermissionPage("content:manage");
  const sp = await searchParams;
  const where: Prisma.CourseWhereInput = {
    ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { slug: { contains: sp.q.toLowerCase() } }, { titleSanskrit: { contains: sp.q } }] } : {}),
    ...(sp.status && sp.status in STATUS ? { status: sp.status as keyof typeof STATUS } : {}),
    ...(sp.category ? { categoryId: sp.category } : {}),
  };
  const [courses, categories] = await Promise.all([
    db.course.findMany({ where, orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { title: "asc" }], include: { category: { select: { name: true } } } }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  const totalSec = courses.reduce((s, c) => s + c.totalDurationSec, 0);
  return (
    <div>
      <AdminHeader title="Courses" description={`${courses.length} courses · ${formatDuration(totalSec)} of content`} actions={<Button asChild><Link href="/admin/courses/new"><Plus />New course</Link></Button>} />
      <SearchBox defaultValue={sp.q} placeholder="Search title, slug or Sanskrit name">
        <select name="status" defaultValue={sp.status ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All statuses</option><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select>
        <select name="category" defaultValue={sp.category ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </SearchBox>
      <Table>
        <thead><tr><th>Course</th><th>Category</th><th>Access</th><th>Lessons</th><th>Duration</th><th>Students</th><th>Status</th></tr></thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.id}>
              <td><Link href={`/admin/courses/${c.id}`} className="font-medium text-maroon-800 hover:underline">{c.title}</Link>{c.isFeatured ? <Badge variant="gold" className="ml-2">Featured</Badge> : null}<div className="text-xs text-muted">/{c.slug}</div></td>
              <td>{c.category.name}</td>
              <td>{c.accessType === "PAID" ? formatPrice(c.price) : c.accessType === "FREE" ? "Free" : "Members"}</td>
              <td>{c.lessonCount}</td>
              <td>{formatDuration(c.totalDurationSec)}</td>
              <td>{c.enrollmentCount}</td>
              <td><Badge variant={STATUS[c.status]}>{c.status.toLowerCase()}</Badge></td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
