import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/my-learning/:path*",
    "/bookmarks/:path*",
    "/notes/:path*",
    "/certificates/mine/:path*",
    "/account/:path*",
    "/checkout/:path*",
    "/admin/:path*",
  ],
};
