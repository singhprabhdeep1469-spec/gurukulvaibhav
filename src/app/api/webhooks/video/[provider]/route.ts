import { NextResponse } from "next/server";
import { Prisma, type VideoProviderKind } from "@prisma/client";
import { db } from "@/lib/db";
import { applyAssetUpdate, videoProvider } from "@/lib/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS: Record<string, VideoProviderKind> = { mux: "MUX", cloudflare: "CLOUDFLARE" };

export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const kind = KINDS[(await params).provider];
  if (!kind) return NextResponse.json({ error: "unknown provider" }, { status: 404 });
  const provider = videoProvider(kind);
  if (!provider.verifyWebhook) return NextResponse.json({ error: "unsupported" }, { status: 404 });
  const raw = await req.text();
  let result;
  try {
    result = await provider.verifyWebhook(raw, req.headers);
  } catch (e) {
    console.warn(`[video-webhook:${kind}] rejected:`, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  if (!result) return NextResponse.json({ ok: true, ignored: true });

  try {
    await db.webhookEvent.create({ data: { provider: kind.toLowerCase(), eventId: result.eventId, type: result.type, payload: JSON.parse(raw) as Prisma.InputJsonValue, processedAt: new Date() } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({ ok: true, duplicate: true });
    throw e;
  }

  const { providerAssetId, providerUploadId, assetRowId } = result.match;
  const asset = await db.videoAsset.findFirst({
    where: {
      provider: kind,
      OR: [
        ...(assetRowId ? [{ id: assetRowId }] : []),
        ...(providerAssetId ? [{ providerAssetId }] : []),
        ...(providerUploadId ? [{ providerUploadId }] : []),
      ],
    },
  });
  if (asset) await applyAssetUpdate(asset, result.update);
  return NextResponse.json({ ok: true, matched: Boolean(asset) });
}
