import { createReadStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { LOCAL_STORAGE_ROOT, safeKey, verifySignature } from "@/lib/storage";

const TYPES: Record<string, string> = { ".pdf": "application/pdf", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".vtt": "text/vtt", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

/** Local-storage private files, served only with a valid signed, expiring URL. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = safeKey((await params).key.join("/"));
  const url = new URL(req.url);
  const exp = Number(url.searchParams.get("exp"));
  if (!exp || exp < Date.now() / 1000 || !verifySignature(`${key}:${exp}`, url.searchParams.get("sig") ?? "")) return new Response("Forbidden", { status: 403 });
  const file = path.join(LOCAL_STORAGE_ROOT, key);
  try {
    const stat = await fs.stat(file);
    const name = url.searchParams.get("name")?.replace(/[^\w.\- ]/g, "") || path.basename(key);
    return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
      headers: {
        "Content-Type": TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": String(stat.size),
        "Content-Disposition": `${url.searchParams.get("name") ? "attachment" : "inline"}; filename="${name}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
