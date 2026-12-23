import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/guards";
import { videoProvider } from "@/lib/video";
import { handleApiError, jsonError } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Staff-only preview of any video asset (no enrollment needed). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertPermission("content:manage");
    const asset = await db.videoAsset.findUnique({ where: { id: (await params).id } });
    if (!asset) return jsonError(404, "Not found");
    if (asset.status !== "READY") return jsonError(409, "Video is not ready yet");
    return NextResponse.json(await videoProvider(asset.provider).playback(asset, { ttlSec: 3600 }), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return handleApiError(e);
  }
}
