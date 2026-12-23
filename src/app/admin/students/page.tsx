import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox } from "@/components/admin/admin-header";
import { Pager } from "@/components/admin/pager";
import { Avatar, Badge, Table } from "@/components/ui/misc";

export const metadata = { title: "Students" };
const PAGE = 50;

export default async function StudentsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }> }) {
  await requirePermissionPage("students:manage");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.UserWhereInput = {
    ...(sp.q ? { OR: [{ email: { contains: sp.q, mode: "insensitive" } }, { name: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.role && ["STUDENT", "INSTRUCTOR", "CONTENT_MANAGER", "ADMIN"].includes(sp.role) ? { role: sp.role as never } : {}),
    ...(sp.status === "suspended" ? { isActive: false } : sp.status === "unverified" ? { emailVerified: null } : {}),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { profile: { select: { currentStreak: true, totalWatchSeconds: true, lastActiveDate: true } }, _count: { select: { enrollments: true } } } }),
    db.user.count({ where }),
  ]);
  return (
    <div>
      <AdminHeader title="Students & users" description="Search learners, review activity, grant access and manage roles." />
      <SearchBox defaultValue={sp.q} placeholder="Search name or email">
        <select name="role" defaultValue={sp.role ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">All roles</option><option value="STUDENT">Students</option><option value="INSTRUCTOR">Instructors</option><option value="CONTENT_MANAGER">Content managers</option><option value="ADMIN">Admins</option></select>
        <select name="status" defaultValue={sp.status ?? ""} className="h-10 rounded-xl border border-sand bg-white/70 px-3 text-sm"><option value="">Any status</option><option value="suspended">Suspended</option><option value="unverified">Email unverified</option></select>
      </SearchBox>
      <Table>
        <thead><tr><th>User</th><th>Role</th><th>Courses</th><th>Hours</th><th>Streak</th><th>Last active</th><th>Joined</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td><Link href={`/admin/students/${u.id}`} className="flex items-center gap-3 hover:underline"><Avatar src={u.image} name={u.name ?? u.email} className="size-8" /><span><span className="block font-medium text-maroon-800">{u.name ?? "—"}</span><span className="text-xs text-muted">{u.email}</span></span></Link></td>
              <td><Badge variant={u.role === "STUDENT" ? "muted" : "gold"}>{u.role.replace("_", " ").toLowerCase()}</Badge>{!u.isActive ? <Badge variant="danger" className="ml-1">suspended</Badge> : null}{!u.emailVerified ? <Badge variant="outline" className="ml-1">unverified</Badge> : null}</td>
              <td>{u._count.enrollments}</td>
              <td>{((u.profile?.totalWatchSeconds ?? 0) / 3600).toFixed(1)}</td>
              <td>{u.profile?.currentStreak ?? 0}</td>
              <td className="text-xs">{u.profile?.lastActiveDate?.toLocaleDateString("en-IN") ?? "—"}</td>
              <td className="text-xs">{u.createdAt.toLocaleDateString("en-IN")}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pager page={page} pageSize={PAGE} total={total} query={sp} />
    </div>
  );
}
