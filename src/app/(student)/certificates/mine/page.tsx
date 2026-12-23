import type { Metadata } from "next";
import Link from "next/link";
import { Award, Download, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";

export const metadata: Metadata = { title: "My certificates" };

export default async function MyCertificatesPage() {
  const user = await requireUser("/certificates/mine");
  const certs = await db.certificate.findMany({ where: { userId: user.id, revokedAt: null }, orderBy: { issuedAt: "desc" } });
  return (
    <div>
      <h1 className="font-display text-4xl font-semibold text-maroon-800">Certificates</h1>
      {certs.length === 0 ? (
        <div className="mt-8"><EmptyState icon={<Award />} title="No certificates yet" body="Complete a course to earn a certificate with a public verification ID." /></div>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {certs.map((c) => (
            <div key={c.id} className="relative overflow-hidden rounded-2xl border-2 border-gold-400/60 bg-parchment p-6">
              <div className="absolute inset-2 rounded-xl border border-maroon-700/20" />
              <div className="relative">
                <Award className="size-8 text-gold-500" />
                <p className="mt-3 text-xs uppercase tracking-[0.2em] text-muted">Certificate of completion</p>
                <h2 className="mt-1 font-display text-2xl text-maroon-800">{c.courseTitle}</h2>
                <p className="mt-1 text-sm text-muted">Issued {c.issuedAt.toLocaleDateString("en-IN", { dateStyle: "long" })}{c.instructorName ? ` · ${c.instructorName}` : ""}</p>
                <p className="mt-3 font-mono text-xs text-saffron-700">ID: {c.code}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button asChild size="sm"><a href={`/api/certificates/${c.id}/pdf`}><Download />Download PDF</a></Button>
                  <Button asChild size="sm" variant="outline"><Link href={`/verify/${c.code}`}><ExternalLink />Public verification</Link></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
