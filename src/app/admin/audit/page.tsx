import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader, SearchBox } from "@/components/admin/admin-header";
import { Pager } from "@/components/admin/pager";
import { Table } from "@/components/ui/misc";

export const metadata = { title: "Audit log" };
const PAGE = 100;

export default async function AuditAdmin({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePermissionPage("audit:view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.AuditLogWhereInput = sp.q ? { OR: [{ action: { contains: sp.q } }, { entityType: { contains: sp.q } }, { entityId: sp.q }, { actor: { email: { contains: sp.q, mode: "insensitive" } } }] } : {};
  const [rows, total] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { email: true } } } }), db.auditLog.count({ where })]);
  return (
    <div>
      <AdminHeader title="Audit log" description="Every administrative change and sensitive account event, with who did it and from where." />
      <SearchBox defaultValue={sp.q} placeholder="Action (e.g. course.update), entity, id or actor email" />
      <Table>
        <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th><th>IP</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap text-xs">{r.createdAt.toLocaleString("en-IN", { dateStyle: "short", timeStyle: "medium" })}</td>
              <td className="text-xs">{r.actor?.email ?? "system"}</td>
              <td className="font-mono text-xs">{r.action}</td>
              <td className="text-xs">{r.entityType}<div className="font-mono text-muted">{r.entityId?.slice(0, 26)}</div></td>
              <td className="max-w-md truncate font-mono text-[11px] text-muted" title={r.metadata ? JSON.stringify(r.metadata) : ""}>{r.metadata ? JSON.stringify(r.metadata) : ""}</td>
              <td className="text-xs text-muted">{r.ip}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pager page={page} pageSize={PAGE} total={total} query={sp} />
    </div>
  );
}
