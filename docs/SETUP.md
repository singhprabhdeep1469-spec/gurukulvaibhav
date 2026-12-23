# Local setup

## Requirements
- Node.js 20 or newer (22 recommended)
- PostgreSQL 14 or newer, with the `pg_trgm` extension (bundled with standard Postgres; the first migration enables it)

## 1. Database

Any Postgres works. With Docker:

```bash
docker run -d --name gurukul-db -p 5432:5432 -e POSTGRES_USER=gurukul -e POSTGRES_PASSWORD=gurukul -e POSTGRES_DB=gurukul postgres:16
```

## 2. Environment

```bash
cp .env.example .env
```

Set at least `DATABASE_URL` and `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

Every other integration is optional locally. `.env.example` documents each variable.
The app validates its environment at startup (`src/lib/env.ts`) and reports exactly which value is wrong.

## 3. Install, migrate, seed, run

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

The seed is idempotent: running it again updates the demo data and never duplicates it.

## Development modes (no external accounts needed)

| Area | Development behaviour | Production provider |
|---|---|---|
| Video | `VIDEO_PROVIDER=local`: uploads saved under `./storage/videos`, served as MP4 through short-lived signed URLs | Mux or Cloudflare Stream (adaptive HLS), or S3/R2 + CDN |
| Files | `STORAGE_PROVIDER=local`: `./storage`, HMAC-signed expiring links | S3 or Cloudflare R2 |
| Payments | `PAYMENT_PROVIDER=dev`: a simulator page lets you approve or decline a payment. It goes through the same verification and fulfilment code as Razorpay. **Refused when `NODE_ENV=production`.** | Razorpay |
| Email | `EMAIL_PROVIDER=console`: emails (verification links, password resets, receipts) are printed to the terminal | Resend |
| Google sign-in | Button hidden until both keys are set | Google OAuth |

## Integrations

### Google sign-in
1. Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* (Web application).
2. Authorised redirect URI: `http://localhost:3000/api/auth/callback/google` (and your production URL).
3. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

A Google account whose email matches an existing user is linked to it only when Google reports the email as verified.

### Mux (recommended for video)
1. Mux dashboard → Settings → **Access Tokens**: create a token with *Mux Video* read/write. Set `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET`.
2. Settings → **Signing Keys**: create a key. Set `MUX_SIGNING_KEY_ID` and `MUX_SIGNING_PRIVATE_KEY` (the base64 private key).
   Paid lessons then get signed playback URLs that expire.
3. Settings → **Webhooks**: add `https://<your-domain>/api/webhooks/video/mux`, then copy the signing secret into `MUX_WEBHOOK_SECRET`.
4. Set `VIDEO_PROVIDER=mux`.

Locally, webhooks can't reach localhost. That's fine: the admin video page has a **Sync status** button that asks Mux directly.

### Cloudflare Stream
1. Cloudflare dashboard → Stream. Note your account ID and the `customer-xxxx` code in any video's embed URL.
2. Create an API token with **Stream: Edit**. Set `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STREAM_API_TOKEN` and `CLOUDFLARE_STREAM_CUSTOMER_CODE`.
3. Signed URLs: create a signing key (`POST /accounts/{id}/stream/keys`). Set `CLOUDFLARE_STREAM_SIGNING_KEY_ID` and `CLOUDFLARE_STREAM_SIGNING_JWK`.
4. Webhook: `PUT /accounts/{id}/stream/webhook` with `notificationUrl=https://<your-domain>/api/webhooks/video/cloudflare`. Put the returned `secret` in `CLOUDFLARE_STREAM_WEBHOOK_SECRET`.
5. Set `VIDEO_PROVIDER=cloudflare`. Files up to 200 MB upload in one request; larger files upload resumably (tus).

### S3 / Cloudflare R2 (files, and optionally video)
1. Create a bucket. For R2: R2 → Create bucket, then *Manage R2 API tokens* → Object Read & Write.
2. Set `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`,
   `S3_ENDPOINT` (R2: `https://<account>.r2.cloudflarestorage.com`) and `S3_REGION` (R2: `auto`).
3. Public images (course thumbnails, avatars) need a public URL: connect a custom domain or enable the r2.dev URL, then set `S3_PUBLIC_BASE_URL`.
   Private files (PDFs, audio, captions) are always served through signed, expiring links.
4. **CORS** on the bucket is required for browser uploads. Allow `PUT` from your site's origin with the `Content-Type` header:
   ```json
   [{ "AllowedOrigins": ["https://your-domain.com", "http://localhost:3000"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
   ```
5. `VIDEO_PROVIDER=s3` serves MP4 or pre-transcoded HLS from the bucket through `VIDEO_CDN_BASE_URL`.
   It does no transcoding, so use Mux or Cloudflare if you want adaptive streaming created for you.

### Razorpay
1. Razorpay dashboard (start in **Test mode**) → Account & Settings → API Keys. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Webhooks → Add: URL `https://<your-domain>/api/webhooks/razorpay`, a strong secret (`RAZORPAY_WEBHOOK_SECRET`),
   events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`.
3. Set `PAYMENT_PROVIDER=razorpay`.

How a payment is trusted: the server creates the Razorpay order with a server-computed price. After checkout, the browser
returns Razorpay's signature, which the server verifies with the key secret. Independently, the webhook (HMAC verified,
deduplicated) fulfils the order if the browser never comes back. Fulfilment is idempotent and checks the amount paid.
Locally, use a tunnel (e.g. `cloudflared tunnel --url http://localhost:3000`) to receive webhooks. Without one, the
browser confirmation path still completes test payments.

### Resend (email)
1. Resend → Domains: add and verify your sending domain (SPF/DKIM DNS records).
2. API Keys → create one. Set `RESEND_API_KEY`, `EMAIL_FROM="Gurukul <no-reply@your-domain.com>"` and `EMAIL_PROVIDER=resend`.

## Tests

```bash
npm test                    # unit tests: pricing, coupons, access rules, streaks, CSV parsers, signatures, upload safety
```

The integration tests exercise payment fulfilment, race conditions, refunds, bundles and membership periods against a
real database. Use a **separate, disposable** database. The tests create and delete their own rows.

```bash
createdb gurukul_test   # or: CREATE DATABASE gurukul_test;
DATABASE_URL=postgresql://gurukul:gurukul@localhost:5432/gurukul_test npx prisma migrate deploy
TEST_DATABASE_URL=postgresql://gurukul:gurukul@localhost:5432/gurukul_test npm run test:integration
```

## Troubleshooting
- **"Invalid environment configuration"**: the message lists the variables that failed validation.
- **Uploaded video stuck in "Processing"**: open it in Admin → Video library and press *Sync status*, or check the provider webhook.
- **Browser upload to S3/R2 fails**: almost always bucket CORS (see above) or the CSP. `next.config.ts` allows `*.r2.cloudflarestorage.com` and `*.amazonaws.com`. Add your own endpoint if it differs.
- **Search finds nothing after a bulk SQL change**: course search text is rebuilt when a course is saved. Re-save the course, or re-run the import.
