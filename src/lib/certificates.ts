import "server-only";
import { randomBytes } from "crypto";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import type { Certificate } from "@prisma/client";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/utils";
import { pdfSafe } from "@/lib/pdf-text";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

export function generateCertificateCode(now = new Date()) {
  const bytes = randomBytes(8);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `GK-${now.getFullYear()}-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function isCertificateEligible(course: { certificateEnabled: boolean; certificateMinProgress: number }, percent: number) {
  return course.certificateEnabled && percent >= course.certificateMinProgress;
}

export async function issueCertificateIfEligible(userId: string, courseId: string, percent: number) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    include: { instructors: { orderBy: { sortOrder: "asc" }, take: 1, include: { instructor: true } } },
  });
  if (!course || !isCertificateEligible(course, percent)) return null;
  const existing = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
  if (existing) return existing;
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  try {
    const cert = await db.certificate.create({
      data: {
        code: generateCertificateCode(),
        userId,
        courseId,
        studentName: user.name ?? user.email,
        courseTitle: course.title,
        instructorName: course.instructors[0]?.instructor.name ?? null,
        totalHours: Math.round((course.totalDurationSec / 3600) * 10) / 10,
      },
    });
    await db.notification.create({
      data: { userId, type: "certificate", title: "Certificate earned 🎉", body: `You completed “${course.title}”.`, link: `/certificates/mine` },
    });
    return cert;
  } catch {
    // Unique race: another request issued it first.
    return db.certificate.findUnique({ where: { userId_courseId: { userId, courseId } } });
  }
}

const MAROON = rgb(0.478, 0.122, 0.122);
const GOLD = rgb(0.71, 0.56, 0.24);
const INK = rgb(0.17, 0.15, 0.13);

export async function renderCertificatePdf(cert: Certificate) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate ${cert.code}`);
  pdf.setAuthor("Gurukul");
  const page = pdf.addPage([842, 595]); // A4 landscape
  const { width, height } = page.getSize();
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.99, 0.97, 0.93) });
  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: GOLD, borderWidth: 2 });
  page.drawRectangle({ x: 34, y: 34, width: width - 68, height: height - 68, borderColor: MAROON, borderWidth: 0.8 });
  // Corner lotus-like ornaments
  for (const [cx, cy] of [[60, 60], [width - 60, 60], [60, height - 60], [width - 60, height - 60]] as const) {
    for (let i = 0; i < 8; i++) {
      page.drawEllipse({ x: cx, y: cy, xScale: 3, yScale: 11, color: GOLD, opacity: 0.55, rotate: degrees(i * 22.5) });
    }
    page.drawCircle({ x: cx, y: cy, size: 3.5, color: MAROON });
  }

  const center = (raw: string, y: number, font = serif, size = 14, color = INK) => {
    const text = pdfSafe(raw);
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (width - w) / 2, y, size, font, color });
  };

  center("GURUKUL", height - 105, serifBold, 16, MAROON);
  center("Certificate of Completion", height - 150, serifBold, 34, MAROON);
  page.drawLine({ start: { x: width / 2 - 120, y: height - 168 }, end: { x: width / 2 + 120, y: height - 168 }, thickness: 1, color: GOLD });
  center("This is to certify that", height - 210, serifItalic, 15);
  center(cert.studentName, height - 255, serifBold, 30, INK);
  center("has successfully completed the course", height - 292, serifItalic, 15);
  const title = cert.courseTitle.length > 60 ? cert.courseTitle.slice(0, 57) + "…" : cert.courseTitle;
  center(title, height - 330, serifBold, 22, MAROON);
  if (cert.totalHours > 0) center(`${cert.totalHours} hours of guided study`, height - 358, serif, 13);

  const issued = cert.issuedAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  page.drawText(issued, { x: 120, y: 120, size: 13, font: serif, color: INK });
  page.drawLine({ start: { x: 110, y: 112 }, end: { x: 300, y: 112 }, thickness: 0.6, color: INK });
  page.drawText("Date of issue", { x: 120, y: 96, size: 10, font: sans, color: INK });

  if (cert.instructorName) {
    page.drawText(pdfSafe(cert.instructorName), { x: width - 300, y: 120, size: 13, font: serif, color: INK });
    page.drawLine({ start: { x: width - 310, y: 112 }, end: { x: width - 110, y: 112 }, thickness: 0.6, color: INK });
    page.drawText("Instructor", { x: width - 300, y: 96, size: 10, font: sans, color: INK });
  }
  center(`Verification ID: ${cert.code}`, 62, sans, 9.5, MAROON);
  center(`Verify at ${absoluteUrl(`/verify/${cert.code}`)}`, 48, sans, 8.5, INK);
  return pdf.save();
}
