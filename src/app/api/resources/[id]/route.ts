import { siteUrl } from "@/lib/site-url";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/guards";
import { getCourseAccess, getLessonAccess } from "@/lib/access";
import { storage } from "@/lib/storage";
import { jsonError } from "@/lib/api";

/** Downloads a lesson/course resource through a short-lived signed URL after an access check. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Please sign in.");
  const res = await db.lessonResource.findUnique({ where: { id }, include: { course: true } });
  if (!res) return jsonError(404, "Not found");
  const allowed = res.lessonId ? (await getLessonAccess(user, res.lessonId)).canWatch : (await getCourseAccess(user, res.course)).canWatch;
  if (!allowed) return jsonError(403, "No access");
  if (res.url) return NextResponse.redirect(res.url);
  if (!res.storageKey) return jsonError(404, "File missing");
  const ext = res.storageKey.split(".").pop();
  const name = `${res.title.replace(/[^\w\- ]/g, "").slice(0, 60) || "resource"}.${ext}`;
  const signed = await storage().signedDownloadUrl(res.storageKey, 300, res.isDownloadable ? name : undefined);
  return NextResponse.redirect(new URL(signed, siteUrl()));
}
