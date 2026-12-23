# Gurukul — Vedic Learning Platform

A complete learning management system for Vedic chanting, stotrams, mantras, the Bhagavad Gita and Sanskrit.
It is built to hold hundreds of hours of video, and the content team manages everything themselves:
courses, lessons, videos, scripture texts, pricing and the website.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · PostgreSQL + Prisma · Auth.js v5 ·
Mux / Cloudflare Stream / S3 (R2) video · S3/R2 file storage · Razorpay · Resend · Vercel.

## Put it online

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsinghprabhdeep1469-spec%2FHari-Har&project-name=gurukul&repository-name=gurukul&env=ADMIN_EMAIL%2CADMIN_PASSWORD&envDescription=The%20email%20and%20a%20new%20password%20%2810%2B%20characters%2C%20with%20letters%20and%20numbers%29%20you%20will%20sign%20in%20to%20Gurukul%20with.&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D)

Works from a phone. Sign in to Vercel with GitHub, add the free Neon database when asked (choose **Singapore**, the
nearest region to India), then type the email and password you want to manage the site with. The database, your
administrator account and a set of draft course outlines are created for you. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

Payments, email, video and file uploads can be connected later, one at a time. Until then the site says "opens soon"
in those places instead of failing.

## Features

**Learners**
- Catalog with search (Devanagari, IAST and plain spellings all match), filters by category, level, price and duration.
- Course pages with curriculum, preview lessons, instructors, reviews and FAQs.
- Lesson player: adaptive HLS, quality and speed selection, captions, resume, autoplay-next, keyboard shortcuts,
  bookmarks and timestamped notes, automatic completion at 90%.
- Sanskrit reading mode alongside the video: Devanagari, transliteration, word-by-word meanings,
  translations in several languages, pronunciation notes. Chapter/verse navigation (Bhagavad Gita) and
  anuvaka navigation (Sri Rudram). A scripture library usable outside courses.
- Dashboard: continue learning, progress, streaks, learning hours, certificates.
- Wishlist, reviews, per-course discussions, notifications.
- Certificates (PDF) with public verification at `/verify/<code>`.
- Accounts: email/password with verification, Google sign-in, password reset, profile and avatar,
  "sign out everywhere", billing history with invoice PDFs.

**Commerce**
- Free courses, paid courses, membership plans (monthly/annual) with free trials, course bundles, coupons.
- Razorpay checkout. Payments are verified on the server (signature and webhook) and fulfilled idempotently.
  Refunds reverse access automatically. Card data never touches this application.

**Admin** (`/admin`, role-based: Admin, Content manager, Instructor)
- Courses → modules → lessons with reordering, drafts/publishing, duplication, preview lessons.
- Video library: direct browser-to-provider uploads (resumable for large files), status sync, captions.
- **Bulk CSV import** of lessons (validated, all-or-nothing, re-runnable) and of scripture verses.
- Scripture editor: collections, nested sections, verses, word glosses, translations and commentaries.
- Students (grant/revoke access, memberships, roles), orders and refunds, subscriptions, plans, coupons, bundles.
- Website: homepage hero and stats, announcements (in-app and email), testimonials, FAQs, learning paths,
  contact messages, moderation of reviews and discussions.
- Analytics (revenue, signups, watch time) and an audit log of every administrative change.

## Quick start

```bash
cp .env.example .env        # then set AUTH_SECRET (openssl rand -base64 32)
npm install
npx prisma migrate deploy   # needs a running PostgreSQL 14+, see docs/SETUP.md
npm run db:seed
npm run dev
```

Open http://localhost:3000. Demo accounts created by the local seed (it refuses to run against a remote database):

| Role | Email | Password |
|---|---|---|
| Admin | admin@gurukul.local | Admin@12345 |
| Content manager | content@gurukul.local | Content@12345 |
| Student | student@gurukul.local | Student@12345 |

Without any external keys the app runs in **development mode**: videos and files are stored on local disk,
emails are printed to the server console, and checkout uses a built-in payment simulator.

## About the sample content

The seed creates realistic course structures, but **all scripture translations, commentaries and meanings in
the demo data are labelled placeholders**. They are not authentic translations. Replace them with reviewed
texts from your teachers in Admin → Scripture texts, or import them by CSV. Sample verses are flagged
"placeholder" and the library shows a notice until you replace them.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit tests (no database needed) |
| `npm run test:integration` | Payment fulfilment tests against a disposable database (`TEST_DATABASE_URL`) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |

## Documentation

- [docs/SETUP.md](docs/SETUP.md): local development, environment variables, each integration step by step.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): production on Vercel with managed Postgres, R2/S3, Mux or Cloudflare, Razorpay, Resend.
- [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md): for the content team. Adding courses, uploading video, bulk imports, scripture.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): code layout and key design decisions.
