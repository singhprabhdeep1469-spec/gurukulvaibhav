import { createHash, randomBytes } from "crypto";
import type { AuthTokenType } from "@prisma/client";
import { db } from "@/lib/db";

const TTL: Record<AuthTokenType, number> = {
  EMAIL_VERIFICATION: 1000 * 60 * 60 * 24, // 24h
  PASSWORD_RESET: 1000 * 60 * 30, // 30 min
};

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a single-use token; only its hash is stored. Older unused tokens of the same type are invalidated. */
export async function createAuthToken(userId: string, type: AuthTokenType) {
  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.authToken.deleteMany({ where: { userId, type, usedAt: null } }),
    db.authToken.create({
      data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + TTL[type]) },
    }),
  ]);
  return token;
}

/** Atomically consumes a token. Returns the userId, or null when invalid/expired/used. */
export async function consumeAuthToken(token: string, type: AuthTokenType) {
  const tokenHash = hashToken(token);
  const record = await db.authToken.findUnique({ where: { tokenHash } });
  if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date()) return null;
  const res = await db.authToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return res.count === 1 ? record.userId : null;
}
