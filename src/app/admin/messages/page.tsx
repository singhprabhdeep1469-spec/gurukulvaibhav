import { Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermissionPage } from "@/lib/auth/guards";
import { AdminHeader } from "@/components/admin/admin-header";
import { ActionButton } from "@/components/admin/action-button";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/misc";
import { deleteMessage, setMessageRead } from "@/server/actions/admin/site";

export const metadata = { title: "Contact messages" };

export default async function MessagesAdmin({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePermissionPage("site:manage");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [msgs, total] = await Promise.all([db.contactMessage.findMany({ orderBy: [{ isRead: "asc" }, { createdAt: "desc" }], skip: (page - 1) * 30, take: 30 }), db.contactMessage.count()]);
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Contact messages" description="Messages from the contact form. Reply from your own email client." />
      <ul className="space-y-3">
        {msgs.map((m) => (
          <li key={m.id} className={`rounded-2xl border p-4 ${m.isRead ? "border-sand bg-parchment" : "border-saffron-300 bg-saffron-50"}`}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {!m.isRead ? <Badge variant="gold">new</Badge> : null}
              <b>{m.name}</b>
              <a className="text-saffron-700 hover:underline" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: " + (m.subject ?? "Your message to Gurukul"))}`}>{m.email}</a>
              <span className="ml-auto text-xs text-muted">{m.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            {m.subject ? <p className="mt-2 font-medium">{m.subject}</p> : null}
            <p className="mt-1 whitespace-pre-line text-sm">{m.message}</p>
            <div className="mt-2 flex gap-1">
              <ActionButton size="sm" variant="ghost" action={setMessageRead.bind(null, m.id, !m.isRead)}>{m.isRead ? "Mark unread" : "Mark read"}</ActionButton>
              <ActionButton size="sm" variant="ghost" confirm="Delete message?" action={deleteMessage.bind(null, m.id)}><Trash2 />Delete</ActionButton>
            </div>
          </li>
        ))}
        {msgs.length === 0 ? <p className="text-sm text-muted">No messages.</p> : null}
      </ul>
      <Pager page={page} pageSize={30} total={total} query={sp} />
    </div>
  );
}
