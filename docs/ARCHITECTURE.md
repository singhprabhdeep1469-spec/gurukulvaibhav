# Gurukul LMS — Architecture

## Overview
A single Next.js 15 (App Router) application with clearly separated layers. Server Components render pages,
Server Actions and Route Handlers mutate data, and every mutation passes through server-side validation (zod)
and authorization (`src/lib/auth/guards.ts`, `src/lib/access.ts`). PostgreSQL (via Prisma) is the system of record.
Large media never touches the database — only provider IDs and storage keys are stored.

```
src/
  app/
    (site)/        public marketing + catalog pages (home, courses, categories, instructors, pricing, library…)
    (auth)/        login, register, forgot/reset password, verify email
    (student)/     dashboard, my-learning, bookmarks, notes, certificates, subscription, settings
    learn/         full-screen course player
    admin/         admin dashboard (role-guarded in layout + every action)
    api/           auth, webhooks (payments, video), progress, media proxies, PDFs, uploads
  components/      ui primitives (shadcn-style), layout, course, player, sanskrit, admin
  lib/
    auth/          Auth.js config, password hashing, tokens, guards (requireUser / requireRole)
    video/         VideoProvider interface + Mux, Cloudflare Stream, S3/R2 (HLS/MP4), local dev, external URL
    storage/       StorageProvider interface + S3-compatible (R2/S3) and local disk (signed URLs)
    payments/      PaymentProvider interface + Razorpay and a dev simulator; pricing, coupons, fulfilment
    email/         EmailProvider interface + Resend and console (dev)
    access.ts      single source of truth for "can this user watch this lesson?"
    progress.ts    progress, completion, streaks, learning hours
    certificates.ts eligibility + issuance + PDF rendering
    rate-limit.ts  DB-backed fixed-window limiter (works on serverless)
    audit.ts       admin audit log
  server/actions/  Server Actions grouped by domain (admin/*, student/*, auth)
prisma/            schema, migrations, seed
tests/             vitest unit + DB integration tests
```

## Key decisions
* **Auth.js v5** with Credentials (bcrypt) + Google OAuth (enabled when env vars exist). JWT sessions; the `jwt`
  callback re-reads the user's role/active flag and `sessionVersion` from the DB so role changes, suspension and
  "log out everywhere" take effect immediately.
* **RBAC**: `Role` enum (STUDENT, INSTRUCTOR, CONTENT_MANAGER, ADMIN) + a permission matrix in
  `src/lib/auth/permissions.ts`. Middleware only does a coarse redirect; real checks happen server-side.
* **Content hierarchy**: Category → Course → CourseModule → Lesson. Lessons reference a reusable `VideoAsset`.
* **Scripture structures** are data, not pages: `TextCollection` (e.g. Bhagavad Gita, Sri Rudram) →
  nested `TextSection`s (Chapter / Namakam → Anuvaka) → `SanskritText` units (verse / mantra) with
  `WordGloss`es and multi-language `Translation`s (translation, commentary, line explanation, practical notes).
  Lessons attach to a section or to individual texts and can sync verses to video timestamps.
* **Video**: `VideoProvider` abstraction. Uploads go browser → provider (direct upload URL), never through our server.
  Playback URLs are minted per request after an access check and are signed when the provider supports it.
* **Payments**: `PaymentProvider` abstraction (Razorpay now, Stripe later). Orders are created server-side with
  server-computed prices; fulfilment happens only after signature verification or a verified webhook, idempotently
  (`WebhookEvent`, unique provider payment IDs). Card data never reaches our servers.
  Subscriptions are modelled as prepaid periods (monthly/annual) that extend `currentPeriodEnd`; trials are supported.
* **Search**: denormalised `searchText` on courses/texts with a `pg_trgm` GIN index — fast ILIKE search over
  titles, Sanskrit names (Devanagari + transliteration), tags and instructors without an external search service.
* **Rate limiting**: DB-backed so it works across serverless instances.
