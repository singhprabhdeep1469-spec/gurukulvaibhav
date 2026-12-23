import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, XCircle } from "lucide-react";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Certificate verification", robots: { index: false } };

export default async function VerifyCodePage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase().slice(0, 40);
  const cert = await db.certificate.findUnique({ where: { code }, include: { course: { select: { slug: true } } } });
  const valid = cert && !cert.revokedAt;
  return (
    <div className="container-page max-w-xl py-20">
      <div className="rounded-2xl border border-sand bg-parchment p-8 text-center">
        {valid ? <BadgeCheck className="mx-auto size-14 text-emerald-700" /> : <XCircle className="mx-auto size-14 text-red-700" />}
        <h1 className="mt-4 font-display text-4xl text-maroon-800">{valid ? "Valid certificate" : cert ? "Certificate revoked" : "Certificate not found"}</h1>
        <p className="mt-1 font-mono text-sm text-muted">{code}</p>
        {cert ? (
          <dl className="mt-8 space-y-3 text-left text-sm">
            <div className="flex justify-between border-b border-sand pb-2"><dt className="text-muted">Awarded to</dt><dd className="font-semibold">{cert.studentName}</dd></div>
            <div className="flex justify-between border-b border-sand pb-2"><dt className="text-muted">Course</dt><dd><Link className="text-saffron-700" href={`/courses/${cert.course.slug}`}>{cert.courseTitle}</Link></dd></div>
            {cert.instructorName ? <div className="flex justify-between border-b border-sand pb-2"><dt className="text-muted">Instructor</dt><dd>{cert.instructorName}</dd></div> : null}
            <div className="flex justify-between"><dt className="text-muted">Issued</dt><dd>{cert.issuedAt.toLocaleDateString("en-IN", { dateStyle: "long" })}</dd></div>
          </dl>
        ) : <p className="mt-4 text-sm text-muted">Please check the ID and try again.</p>}
      </div>
    </div>
  );
}
