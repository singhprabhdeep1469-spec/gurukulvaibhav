import { createReadStream, promises as fs } from "fs";
import { Readable } from "stream";
import { db } from "@/lib/db";
import { LOCAL_STORAGE_ROOT, safeKey, verifySignature } from "@/lib/storage";
import path from "path";

/** Streams a LOCAL video asset with HTTP Range support, only with a valid, unexpired signature. */
export async function GET(req: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await params;
  const url = new URL(req.url);
  const exp = Number(url.searchParams.get("exp"));
  const sig = url.searchParams.get("sig") ?? "";
  if (!exp || exp < Date.now() / 1000 || !verifySignature(`video:${assetId}:${exp}`, sig)) return new Response("Forbidden", { status: 403 });
  const asset = await db.videoAsset.findUnique({ where: { id: assetId } });
  if (!asset || asset.provider !== "LOCAL" || !asset.providerAssetId) return new Response("Not found", { status: 404 });
  const file = path.join(LOCAL_STORAGE_ROOT, safeKey(asset.providerAssetId));
  let stat;
  try {
    stat = await fs.stat(file);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const range = req.headers.get("range");
  const headers: Record<string, string> = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" };
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m?.[1] ? Number(m[1]) : 0;
    const end = m?.[2] ? Math.min(Number(m[2]), stat.size - 1) : Math.min(start + 4 * 1024 * 1024 - 1, stat.size - 1);
    if (start >= stat.size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { ...headers, "Content-Length": String(stat.size) } });
}
