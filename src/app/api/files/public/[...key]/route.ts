import { promises as fs } from "fs";
import path from "path";
import { LOCAL_STORAGE_ROOT, safeKey } from "@/lib/storage";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif" };
const PUBLIC_PREFIXES = ["covers/", "avatars/", "instructors/", "site/", "categories/"];

/** Local-storage public files (images only, whitelisted prefixes). In production use S3/R2 public URLs. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const key = safeKey((await params).key.join("/"));
    const ext = path.extname(key).toLowerCase();
    if (!PUBLIC_PREFIXES.some((p) => key.startsWith(p)) || !TYPES[ext]) return new Response("Not found", { status: 404 });
    const data = await fs.readFile(path.join(LOCAL_STORAGE_ROOT, key));
    return new Response(new Uint8Array(data), { headers: { "Content-Type": TYPES[ext]!, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
