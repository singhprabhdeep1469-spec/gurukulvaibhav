# Deploying to production

The reference setup is **Vercel** (app and cron) + **managed PostgreSQL** (Neon, Supabase, RDS, Railway…) +
**Mux or Cloudflare Stream** (video) + **Cloudflare R2 or S3** (files) + **Razorpay** + **Resend**.
Any Node.js host that can run `next start` works the same way.

## Quick start (works from a phone)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsinghprabhdeep1469-spec%2FHari-Har&project-name=gurukul&repository-name=gurukul&env=ADMIN_EMAIL%2CADMIN_PASSWORD&envDescription=The%20email%20and%20a%20new%20password%20%2810%2B%20characters%2C%20with%20letters%20and%20numbers%29%20you%20will%20sign%20in%20to%20Gurukul%20with.&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)

1. Sign in to Vercel with GitHub. Vercel makes its own copy of this repository, called `gurukul`, in your GitHub
   account, and publishes from that copy. Later code changes go to the copy.
2. When it asks for a database, accept Neon, pick the **Free** plan and the **Singapore** region (`vercel.json` runs the
   app in Singapore too, so the two sit next to each other).
3. Fill in `ADMIN_EMAIL` and `ADMIN_PASSWORD` (10+ characters, letters and numbers), then press **Deploy**.
4. Open `/login` on the new address and sign in. Your dashboard is at `/admin`.

Each production build runs `npm run vercel-build`, which applies migrations, creates the first administrator, and fills an
empty database with categories, FAQs and draft course outlines (`prisma/setup.ts`). It never adds demo accounts, sample
teachers or testimonials, and never changes existing content.

**What works straight away:** the public site, admin, writing and publishing courses, the scripture library, free courses.
**What waits for a service:** see step 4 below.

**Forgot the admin password before email is connected?** Set a new `ADMIN_PASSWORD` and `ADMIN_RESET=1` in Vercel, redeploy,
then delete `ADMIN_RESET`.

**Plan:** Vercel's free Hobby plan is for personal, non-commercial use. Move to a paid plan before you sell courses.

## Netlify instead of Vercel (free, and selling is allowed)

`netlify.toml` holds the settings, so Netlify needs three values only.

1. On Neon, create a **Free** project in **AWS US East (Ohio)** and copy its connection string. The region matters:
   Netlify's Free plan runs the site in Ohio, and with the database in Singapore some pages took nearly four seconds in a test.
2. On Netlify, import this repository and add `DATABASE_URL` (that connection string), `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. Deploy. The first production build prepares the database, exactly as on Vercel. Test builds never touch it.

**Limits of the Free plan:** 300 credits a month, with no overage charge. When they run out, every site on the account is
paused until the next month. A production deploy costs 15 credits and 1 GB of traffic costs 20, so group code changes together.
Choosing another region needs a Pro plan. The daily job in step 5 needs an outside scheduler there.

## 1. Database (only if you set things up by hand)
1. Create a Postgres 14+ database and set `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct, used for migrations).
   Neon and the Vercel integration provide both.
2. Vercel runs the setup during the build. On another host run `npx tsx prisma/setup.ts` with the same variables.

## 2. Vercel project
1. Import the repository. Framework preset: Next.js. The build command `npm run build` already runs `prisma generate`.
2. Environment variables (Production, and Preview with test keys). See `.env.example`:

| Variable | Value |
|---|---|
| `DATABASE_URL` | pooled connection string |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | first administrator, used only while no administrator exists |
| `AUTH_SECRET` | optional: `openssl rand -base64 32`. Without it, sessions are signed with a key derived from `DATABASE_URL` |
| `APP_URL` | optional on Vercel (defaults to the project's production address). Set it for a custom domain: `https://your-domain.com`, no trailing slash. Enables HSTS and `upgrade-insecure-requests` |
| `AUTH_TRUST_HOST` | `true` |
| `VIDEO_PROVIDER` | `mux` or `cloudflare` (+ their keys) |
| `STORAGE_PROVIDER` | `s3` (+ `S3_*`) |
| `PAYMENT_PROVIDER` | leave empty: `off` until both Razorpay keys are set, then `razorpay`. `dev` is refused in production |
| `EMAIL_PROVIDER` | leave empty: turns on when `RESEND_API_KEY` is set (+ `EMAIL_FROM`) |
| `CRON_SECRET` | random string of 16+ characters |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | optional |
| `GST_PERCENT` | `0` for tax-inclusive prices, or e.g. `18` |

> `STORAGE_PROVIDER=local` and `VIDEO_PROVIDER=local` must not be used on Vercel: its filesystem is read-only and
> temporary. Any host without a persistent disk has the same limitation.

3. Deploy, then add your custom domain.

## 3. Webhooks (after the domain is live)
| Service | URL | Notes |
|---|---|---|
| Razorpay | `https://your-domain.com/api/webhooks/razorpay` | events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed` |
| Mux | `https://your-domain.com/api/webhooks/video/mux` | secret → `MUX_WEBHOOK_SECRET` |
| Cloudflare Stream | `https://your-domain.com/api/webhooks/video/cloudflare` | secret → `CLOUDFLARE_STREAM_WEBHOOK_SECRET` |

All webhooks verify signatures and are recorded in the `WebhookEvent` table, so a retried delivery is processed only once.
A failed processing attempt returns HTTP 500, which makes the provider retry.

## 4. Connecting services later
| Service | Until it is connected |
|---|---|
| Google sign-in or Resend | Learners cannot create accounts; the sign-up page says so. Either one opens sign-up |
| Razorpay | Prices show, and the buy buttons say "opens soon" |
| S3 / Cloudflare R2 | No image, PDF, audio or caption uploads. Courses use the built-in cover art |
| Mux / Cloudflare Stream | No video uploads. Lessons can hold text and scripture |
| `CRON_SECRET` | The daily membership clean-up does not run (only needed once you sell memberships) |

Add the variables in Vercel → Settings → Environment Variables, then redeploy. SETUP.md has the steps for each service.

## 5. Scheduled job
`vercel.json` schedules `/api/cron/subscriptions` daily. It expires lapsed memberships, sends 3-day renewal reminders and
prunes rate-limit rows. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically once `CRON_SECRET` is set.
On another host, call it daily:
```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/subscriptions
```
Access checks never depend on this job: an expired period is denied in real time. The job only tidies statuses and sends reminders.

## 6. Go-live checklist
- [ ] Razorpay **live** keys, and a webhook created in live mode (test and live webhooks are separate)
- [ ] One real low-value purchase, then a refund from Admin → Orders: confirm access is granted, then removed
- [ ] Resend domain verified; a password-reset email arrives
- [ ] Upload a video in Admin → Video library and confirm it reaches "Ready" (webhook working)
- [ ] Your admin account uses a strong password
- [ ] Placeholder scripture content replaced or unpublished (the library flags placeholders)
- [ ] Settings → homepage text, contact email and social links updated
- [ ] Legal pages (`/privacy`, `/terms`) reviewed by you. The provided text is a starting template.
- [ ] `https://your-domain.com/sitemap.xml` and `/robots.txt` load; submit the sitemap to Google Search Console

## Security notes
- Security headers (CSP, frame denial, nosniff, referrer and permissions policies, HSTS) are set in `next.config.ts`.
  Allowed third-party origins are derived from your env (storage and CDN URLs). If you add a provider, add its origin there.
- The CSP keeps `'unsafe-inline'` for scripts because Next.js injects inline bootstrap scripts. Moving to nonces requires
  per-request rendering via middleware; it's a possible future hardening.
- Every admin mutation re-checks the user's role on the server and writes to the audit log. Role changes, suspensions
  and "sign out everywhere" take effect within about a minute (session revalidation).
- Uploaded files are type-checked by content (magic bytes), size-limited, and stored under random keys.
- Login, registration, password reset, checkout and uploads are rate-limited in the database (works across serverless instances).

## Scaling notes
- 300+ hours of video is no load on the app: video bytes stream from Mux/Cloudflare/CDN. The database stores metadata only.
- Announcements with "also send by email" are sent in batches inside the request. For lists above a few thousand
  students, raise the function timeout (Vercel Pro `maxDuration`) or move sending to a queue (e.g. Inngest, QStash).
- Analytics are computed live with SQL. If they slow down with very large data, add a materialised daily summary.

## Backups
Enable your database provider's point-in-time recovery. Video lives with the video provider; files in R2/S3
(enable bucket versioning if you want undelete).
