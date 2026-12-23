import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/my-learning", "/bookmarks", "/notes", "/account", "/checkout", "/learn/", "/certificates/mine"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
