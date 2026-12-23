/**
 * Prepares a live site. Runs before every production build on Vercel and Netlify (`npm run vercel-build`):
 *   1. applies database migrations,
 *   2. creates the first administrator from ADMIN_EMAIL and ADMIN_PASSWORD,
 *   3. fills an empty database with the categories, FAQs and DRAFT course outlines.
 * It is safe to run again: existing content and accounts are left alone. No demo accounts, sample teachers,
 * testimonials or prices on sale are created here (those belong to the local demo seed, prisma/seed.ts).
 */
import { execFileSync } from "child_process";
import { randomUUID } from "crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { zEmail, zPassword } from "../src/lib/validation";
import { normalizeForSearch } from "../src/lib/search-text";
import { slugify } from "../src/lib/utils";
import { CATEGORIES, COURSES, FAQS, GITA_CHAPTERS } from "./seed-data";

function stop(message: string): never {
  console.error(`\n✖ Gurukul setup stopped: ${message}\n`);
  process.exit(1);
}

async function createAdmin(db: PrismaClient) {
  const reset = process.env.ADMIN_RESET === "1";
  const existingAdmin = await db.user.findFirst({ where: { role: "ADMIN", isActive: true } });
  if (existingAdmin && !reset) return console.log("✓ Administrator already exists");

  const email = zEmail.safeParse(process.env.ADMIN_EMAIL ?? "");
  if (!email.success) stop("set ADMIN_EMAIL to the email address you will sign in with.");
  const password = zPassword.safeParse(process.env.ADMIN_PASSWORD ?? "");
  if (!password.success) stop("ADMIN_PASSWORD needs at least 10 characters, with letters and numbers.");

  const data = { role: "ADMIN" as const, isActive: true, emailVerified: new Date(), passwordHash: await hashPassword(password.data) };
  await db.user.upsert({
    where: { email: email.data },
    update: { ...data, sessionVersion: { increment: 1 } },
    create: { ...data, email: email.data, name: "Administrator", profile: { create: {} } },
  });
  console.log(reset ? "✓ Administrator password reset (now remove ADMIN_RESET)" : "✓ Administrator created");
}

async function addStarterContent(db: PrismaClient) {
  if ((await db.category.count()) > 0) return console.log("✓ Content already exists");
  // One transaction: a failed first run leaves nothing half-made, so the next run starts clean.
  await db.$transaction(
    async (tx) => {
      // Ids are made here so everything goes in a handful of bulk inserts, even over a slow connection.
      const categories = CATEGORIES.map((c, i) => ({ id: randomUUID(), ...c, sortOrder: i }));
      const categoryOf = new Map(categories.map((c) => [c.slug, c]));
      const gitaId = randomUUID();
      const courses: Prisma.CourseCreateManyInput[] = [];
      const modules: Prisma.CourseModuleCreateManyInput[] = [];
      const lessons: Prisma.LessonCreateManyInput[] = [];

      for (const [ci, c] of COURSES.entries()) {
        const courseId = randomUUID();
        const category = categoryOf.get(c.category)!;
        const used = new Set<string>();
        let order = 0;
        for (const [mi, m] of c.modules.entries()) {
          const moduleId = randomUUID();
          modules.push({ id: moduleId, courseId, title: m.title, sortOrder: mi });
          for (const l of m.lessons) {
            const base = slugify(l.title) || "lesson";
            let slug = base;
            for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
            used.add(slug);
            lessons.push({ courseId, moduleId, slug, title: l.title, sortOrder: order++, isPreview: Boolean(l.preview) });
          }
        }
        courses.push({
          id: courseId, slug: c.slug, title: c.title, titleSanskrit: c.titleSanskrit, subtitle: c.subtitle, description: c.subtitle,
          categoryId: category.id, level: c.level, accessType: c.access, price: (c.price ?? 0) * 100,
          objectives: c.objectives, prerequisites: c.prerequisites ?? [], tags: c.tags,
          status: "DRAFT", isAnnounced: true, isFeatured: Boolean(c.featured), sortOrder: ci, language: "English", lessonCount: order,
          searchText: normalizeForSearch(c.title, c.titleSanskrit, c.subtitle, c.tags.join(" "), category.name),
        });
      }

      await tx.category.createMany({ data: categories });
      // Answers about payments and membership stay hidden until those are on sale.
      await tx.faq.createMany({ data: FAQS.map((f, i) => ({ question: f.q, answer: f.a, group: f.group, sortOrder: i, isPublished: f.group !== "Payments" && f.group !== "Membership" })) });
      await tx.textCollection.create({
        data: { id: gitaId, slug: "bhagavad-gita", title: "Bhagavad Gita", titleDevanagari: "श्रीमद्भगवद्गीता", levelLabels: ["Chapter"], unitLabel: "Verse", description: "Seven hundred verses in eighteen chapters.", isPublished: false },
      });
      await tx.textSection.createMany({ data: GITA_CHAPTERS.map(([name, verses], i) => ({ collectionId: gitaId, number: i + 1, title: `Chapter ${i + 1}: ${name}`, sortOrder: i, summary: `${verses} verses.` })) });
      await tx.course.createMany({ data: courses });
      await tx.courseModule.createMany({ data: modules });
      await tx.lesson.createMany({ data: lessons });
    },
    { timeout: 60_000, maxWait: 20_000 },
  );
  console.log(`✓ Added ${CATEGORIES.length} categories and ${COURSES.length} draft course outlines`);
}

/** Only the real site may change the database: test builds of branches and pull requests must not. */
function isPreviewBuild() {
  const context = process.env.VERCEL_ENV || (process.env.NETLIFY ? process.env.CONTEXT : undefined);
  return Boolean(context) && context !== "production";
}

/** Migrations need a direct connection. Neon gives it separately, or as the pooled address without "-pooler". */
function directUrl(pooled: string) {
  return process.env.DATABASE_URL_UNPOOLED || pooled.replace(/^([^/]*\/\/[^/]*)-pooler(\.[^/]*neon\.tech)/, "$1$2");
}

async function main() {
  if (isPreviewBuild()) return console.log("Preview build: database left untouched");
  if (!process.env.DATABASE_URL) stop("no database is connected. Set DATABASE_URL to your Postgres address (on Vercel, Storage can create a Neon database for you), then deploy again.");
  const url = directUrl(process.env.DATABASE_URL);
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    await createAdmin(db);
    await addStarterContent(db);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
