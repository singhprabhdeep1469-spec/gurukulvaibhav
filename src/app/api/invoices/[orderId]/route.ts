import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { renderInvoicePdf } from "@/lib/invoice";
import { getSetting } from "@/lib/settings";
import { jsonError } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  const order = await db.order.findUnique({ where: { id: (await params).orderId }, include: { items: true, invoice: true, payments: true } });
  if (!order || !order.invoice || (order.userId !== user.id && !can(user.role, "commerce:manage"))) return jsonError(404, "Not found");
  const g = await getSetting("site.general");
  const pdf = await renderInvoicePdf({ ...order, invoice: order.invoice }, { name: g.siteName, address: g.address, email: g.contactEmail });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${order.invoice.number}.pdf"`, "Cache-Control": "private, no-store" } });
}
