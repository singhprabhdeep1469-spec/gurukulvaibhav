/**
 * Values with a safe fallback so a first deployment needs as few settings as possible.
 * Edge-safe (used by middleware): no Node APIs, only literal `process.env.X` reads.
 */

/** Public address of the site, without a trailing slash. On Vercel it defaults to the project's production address. */
export function siteUrl() {
  const explicit = process.env.APP_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (explicit || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/+$/, "");
}

/**
 * Key that signs sessions and expiring links. Set AUTH_SECRET to choose your own. Without it the database
 * connection string is used: it is secret, long and stable, and Auth.js derives the real key from it (HKDF).
 * Changing the database password then simply signs everyone out.
 */
export function authSecret() {
  return process.env.AUTH_SECRET?.trim() || process.env.DATABASE_URL;
}
