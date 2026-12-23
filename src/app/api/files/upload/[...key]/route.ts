import { createWriteStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { LOCAL_STORAGE_ROOT, safeKey, verifySignature } from "@/lib/storage";

export const maxDuration = 300;
const MAX_BYTES = 8 * 1024 * 1024 * 1024; // 8 GB

/** Local equivalent of an S3 presigned PUT: accepts a streamed upload to a pre-authorised key. */
export async function PUT(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = safeKey((await params).key.join("/"));
  const url = new URL(req.url);
  const exp = Number(url.searchParams.get("exp"));
  if (!exp || exp < Date.now() / 1000 || !verifySignature(`upload:${key}:${exp}`, url.searchParams.get("sig") ?? "")) return new Response("Forbidden", { status: 403 });
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) return new Response("Too large", { status: 413 });
  if (!req.body) return new Response("Empty body", { status: 400 });
  const file = path.join(LOCAL_STORAGE_ROOT, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(req.body as never), createWriteStream(file));
  return new Response(null, { status: 200 });
}
