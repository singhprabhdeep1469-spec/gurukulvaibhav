import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { renderCertificatePdf } from "@/lib/certificates";
import { jsonError } from "@/lib/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  const cert = await db.certificate.findUnique({ where: { id: (await params).id } });
  if (!cert || (cert.userId !== user.id && !can(user.role, "students:manage"))) return jsonError(404, "Not found");
  if (cert.revokedAt) return jsonError(410, "This certificate has been revoked.");
  const pdf = await renderCertificatePdf(cert);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="certificate-${cert.code}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
