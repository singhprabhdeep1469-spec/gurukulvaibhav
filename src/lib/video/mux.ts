import { createHmac, createPrivateKey, timingSafeEqual } from "crypto";
import { SignJWT } from "jose";
import type { VideoAsset } from "@prisma/client";
import { env } from "@/lib/env";
import type { AssetUpdate, DirectUpload, Playback, VideoProvider, WebhookResult } from "./types";

const API = "https://api.mux.com/video/v1";

export class MuxProvider implements VideoProvider {
  readonly kind = "MUX" as const;
  get supportsSignedPlayback() {
    return Boolean(env().MUX_SIGNING_KEY_ID && env().MUX_SIGNING_PRIVATE_KEY);
  }

  private async api<T>(path: string, init?: RequestInit): Promise<T> {
    const e = env();
    if (!e.MUX_TOKEN_ID || !e.MUX_TOKEN_SECRET) throw new Error("Mux is not configured (MUX_TOKEN_ID / MUX_TOKEN_SECRET)");
    const res = await fetch(API + path, {
      ...init,
      headers: {
        Authorization: "Basic " + Buffer.from(`${e.MUX_TOKEN_ID}:${e.MUX_TOKEN_SECRET}`).toString("base64"),
        "Content-Type": "application/json",
        ...init?.headers,
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Mux API ${res.status}: ${await res.text()}`);
    return res.status === 204 ? (undefined as T) : ((await res.json()) as { data: T }).data;
  }

  async createDirectUpload(opts: { assetRowId: string; origin: string }): Promise<DirectUpload> {
    const data = await this.api<{ id: string; url: string }>("/uploads", {
      method: "POST",
      body: JSON.stringify({
        cors_origin: opts.origin,
        new_asset_settings: {
          playback_policy: [this.supportsSignedPlayback ? "signed" : "public"],
          passthrough: opts.assetRowId,
          video_quality: "plus",
        },
      }),
    });
    return { uploadUrl: data.url, method: "PUT", providerUploadId: data.id };
  }

  private fromAsset(a: { id: string; status: string; duration?: number; aspect_ratio?: string; playback_ids?: { id: string }[]; errors?: { messages?: string[] } }): AssetUpdate {
    const status = a.status === "ready" ? "READY" : a.status === "errored" ? "ERRORED" : "PROCESSING";
    const playbackId = a.playback_ids?.[0]?.id;
    return {
      providerAssetId: a.id,
      status,
      durationSec: a.duration ? Math.round(a.duration) : undefined,
      aspectRatio: a.aspect_ratio,
      playbackId,
      errorMessage: a.errors?.messages?.join("; ") ?? null,
    };
  }

  async sync(asset: VideoAsset): Promise<AssetUpdate> {
    let assetId = asset.providerAssetId;
    if (!assetId && asset.providerUploadId) {
      const up = await this.api<{ asset_id?: string; status: string }>(`/uploads/${asset.providerUploadId}`);
      if (!up.asset_id) return { status: up.status === "errored" || up.status === "cancelled" ? "ERRORED" : "WAITING_UPLOAD" };
      assetId = up.asset_id;
    }
    if (!assetId) return {};
    return this.fromAsset(await this.api(`/assets/${assetId}`));
  }

  private async sign(playbackId: string, aud: "v" | "t", ttlSec: number) {
    const e = env();
    const pem = Buffer.from(e.MUX_SIGNING_PRIVATE_KEY!, "base64").toString("utf8");
    // Mux issues PKCS#1 RSA keys; Node's createPrivateKey accepts both PKCS#1 and PKCS#8.
    const key = createPrivateKey(pem);
    return new SignJWT({ sub: playbackId, aud })
      .setProtectedHeader({ alg: "RS256", kid: e.MUX_SIGNING_KEY_ID! })
      .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSec)
      .sign(key);
  }

  async playback(asset: VideoAsset, { ttlSec }: { ttlSec: number }): Promise<Playback> {
    if (!asset.playbackId) throw new Error("Asset has no playback id yet");
    if (this.supportsSignedPlayback && asset.requireSignedUrls) {
      const [v, t] = await Promise.all([this.sign(asset.playbackId, "v", ttlSec), this.sign(asset.playbackId, "t", ttlSec)]);
      return {
        src: `https://stream.mux.com/${asset.playbackId}.m3u8?token=${v}`,
        type: "application/x-mpegURL",
        poster: `https://image.mux.com/${asset.playbackId}/thumbnail.webp?token=${t}`,
        expiresAt: Date.now() + ttlSec * 1000,
      };
    }
    return {
      src: `https://stream.mux.com/${asset.playbackId}.m3u8`,
      type: "application/x-mpegURL",
      poster: `https://image.mux.com/${asset.playbackId}/thumbnail.webp`,
    };
  }

  async remove(asset: VideoAsset) {
    if (asset.providerAssetId) await this.api(`/assets/${asset.providerAssetId}`, { method: "DELETE" });
  }

  async verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookResult> {
    const secret = env().MUX_WEBHOOK_SECRET;
    if (!secret) throw new Error("MUX_WEBHOOK_SECRET not configured");
    const header = headers.get("mux-signature") ?? "";
    const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
    const t = Number(parts.t);
    if (!t || Math.abs(Date.now() / 1000 - t) > 300) throw new Error("Stale or missing webhook timestamp");
    const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
    if (!parts.v1 || expected.length !== parts.v1.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1))) {
      throw new Error("Invalid Mux signature");
    }
    const evt = JSON.parse(rawBody) as { id: string; type: string; data: Record<string, unknown> & { id: string; upload_id?: string; passthrough?: string } };
    if (!evt.type.startsWith("video.asset.")) return null;
    return {
      eventId: evt.id,
      type: evt.type,
      match: { providerAssetId: evt.data.id, providerUploadId: evt.data.upload_id, assetRowId: evt.data.passthrough },
      update: evt.type === "video.asset.deleted" ? { status: "ERRORED", errorMessage: "Deleted at provider" } : this.fromAsset(evt.data as never),
    };
  }
}
