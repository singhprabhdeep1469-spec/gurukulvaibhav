import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/guards";
import { getLessonAccess } from "@/lib/access";
import { recordHeartbeat } from "@/lib/progress";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError, jsonError } from "@/lib/api";

const schema = z.object({
  lessonId: z.string().min(1).max(40),
  positionSec: z.number().min(0).max(24 * 3600),
  watchedDeltaSec: z.number().min(0).max(3600),
  durationSec: z.number().min(0).max(24 * 3600).optional(),
  ended: z.boolean().optional(),
});

/** Player heartbeat. Accepts JSON or text/plain (navigator.sendBeacon). */
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError(401, "Please sign in.");
    await enforceRateLimit(`progress:${user.id}`, 30, 60);
    const body = schema.parse(JSON.parse(await req.text()));
    const access = await getLessonAccess(user, body.lessonId);
    if (!access.lesson || !access.canWatch) return jsonError(403, "No access");
    const res = await recordHeartbeat(user.id, access.lesson, body);
    return NextResponse.json({ completed: res.completed, newlyCompleted: res.newlyCompleted, percent: res.percent, certificate: res.certificate ? { code: res.certificate.code } : null });
  } catch (e) {
    return handleApiError(e);
  }
}
