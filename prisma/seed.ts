import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { normalizeForSearch } from "../src/lib/search-text";
import { CATEGORIES, COURSES, FAQS, GITA_CHAPTERS, GITA_VERSES, INSTRUCTORS, MANTRA_TEXTS, RUDRAM_FIRST } from "./seed-data";

const db = new PrismaClient();
const PLACEHOLDER_NOTE = "Demo content — verify and replace with your own reviewed text in Admin → Scripture.";

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

async function makeSamplePdf(title: string) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  page.drawRectangle({ x: 30, y: 30, width: 535, height: 782, borderColor: rgb(0.72, 0.57, 0.24), borderWidth: 1.5 });
  page.drawText("Gurukul — Study notes", { x: 60, y: 770, size: 12, font, color: rgb(0.48, 0.12, 0.12) });
  page.drawText(title, { x: 60, y: 730, size: 22, font: bold, color: rgb(0.48, 0.12, 0.12) });
  const lines = [
    "This is a sample downloadable resource created by the demo seed.",
    "Upload your own PDFs (text sheets, practice charts, svara guides)",
    "from Admin > Courses > Lessons > Resources.",
    "",
    "Files are stored privately and delivered through short-lived signed links",
    "only to students who have access to the lesson.",
  ];
  lines.forEach((l, i) => page.drawText(l, { x: 60, y: 680 - i * 20, size: 12, font }));
  return Buffer.from(await pdf.save());
}

/** The demo accounts have published passwords, so the demo data is only for a database on this computer. */
function assertLocalDatabase() {
  const host = new URL(process.env.DATABASE_URL ?? "postgresql://missing").hostname;
  if (["localhost", "127.0.0.1", "[::1]", "db", "postgres"].includes(host)) return;
  throw new Error(`Refusing to add demo accounts to a remote database (${host}). For a live site run: npx tsx prisma/setup.ts`);
}

async function main() {
  assertLocalDatabase();
  console.log("🌱 Seeding Gurukul demo data…");

  // ── Users ──
  const pw = (p: string) => bcrypt.hash(p, 12);
  const admin = await db.user.upsert({
    where: { email: "admin@gurukul.local" },
    update: {},
    create: { name: "Gurukul Admin", email: "admin@gurukul.local", role: "ADMIN", emailVerified: new Date(), passwordHash: await pw("Admin@12345"), profile: { create: {} } },
  });
  await db.user.upsert({
    where: { email: "content@gurukul.local" },
    update: {},
    create: { name: "Content Manager", email: "content@gurukul.local", role: "CONTENT_MANAGER", emailVerified: new Date(), passwordHash: await pw("Content@12345"), profile: { create: {} } },
  });
  const student = await db.user.upsert({
    where: { email: "student@gurukul.local" },
    update: {},
    create: { name: "Aditi Rao", email: "student@gurukul.local", role: "STUDENT", emailVerified: new Date(), passwordHash: await pw("Student@12345"), profile: { create: { city: "Bengaluru", country: "India", dailyGoalMinutes: 20 } } },
  });

  // ── Categories & instructors ──
  const cat: Record<string, string> = {};
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await db.category.upsert({ where: { slug: c.slug }, update: {}, create: { ...c, sortOrder: i } });
    cat[c.slug] = row.id;
  }
  const inst: Record<string, string> = {};
  for (const [i, t] of INSTRUCTORS.entries()) {
    const row = await db.instructor.upsert({
      where: { slug: t.slug },
      update: {},
      create: {
        slug: t.slug,
        name: t.name,
        title: t.title,
        lineage: t.lineage,
        specialties: t.specialties,
        languages: t.languages,
        isFeatured: t.featured,
        sortOrder: i,
        bio: `${t.name} teaches ${t.specialties.join(", ")} with a focus on correct pronunciation and understanding. (Sample profile — replace with the real biography in Admin → Instructors.)`,
      },
    });
    inst[t.slug] = row.id;
  }

  // ── Demo media ──
  const localVideo = await db.videoAsset.upsert({
    where: { provider_providerAssetId: { provider: "LOCAL", providerAssetId: "videos/demo-local.mp4" } },
    update: {},
    create: { title: "Demo lesson video (local MP4)", provider: "LOCAL", providerAssetId: "videos/demo-local.mp4", status: "READY", durationSec: 150, originalFilename: "demo-local.mp4", createdById: admin.id },
  });
  const hlsVideo = await db.videoAsset.upsert({
    where: { provider_providerAssetId: { provider: "EXTERNAL", providerAssetId: "demo-hls" } },
    update: {},
    create: { title: "Demo lesson video (adaptive HLS 360p/720p)", provider: "EXTERNAL", providerAssetId: "demo-hls", sourceUrl: "/demo-media/hls/master.m3u8", status: "READY", durationSec: 150, requireSignedUrls: false, createdById: admin.id },
  });
  for (const v of [localVideo, hlsVideo]) {
    await db.captionTrack.upsert({
      where: { videoAssetId_language: { videoAssetId: v.id, language: "en" } },
      update: {},
      create: { videoAssetId: v.id, language: "en", label: "English", url: "/demo-media/captions-en.vtt", isDefault: false },
    });
  }
  const pdfKey = "resources/demo/study-notes.pdf";
  const pdfPath = path.join(process.cwd(), "storage", pdfKey);
  await fs.mkdir(path.dirname(pdfPath), { recursive: true });
  await fs.writeFile(pdfPath, await makeSamplePdf("Sample study notes"));

  // ── Scripture collections ──
  const gita = await db.textCollection.upsert({
    where: { slug: "bhagavad-gita" },
    update: {},
    create: { slug: "bhagavad-gita", title: "Bhagavad Gita", titleDevanagari: "श्रीमद्भगवद्गीता", levelLabels: ["Chapter"], unitLabel: "Verse", sortOrder: 0, description: "Seven hundred verses in eighteen chapters. Demo installation includes a few sample verses; add the rest in Admin → Scripture or via CSV import.", sourceNote: PLACEHOLDER_NOTE },
  });
  const gitaSections: Record<number, string> = {};
  for (const [i, [name, verses]] of GITA_CHAPTERS.entries()) {
    const existing = await db.textSection.findFirst({ where: { collectionId: gita.id, number: i + 1, parentId: null } });
    const s = existing ?? (await db.textSection.create({ data: { collectionId: gita.id, number: i + 1, title: `Chapter ${i + 1}: ${name}`, sortOrder: i, summary: `${verses} verses.` } }));
    gitaSections[i + 1] = s.id;
  }
  for (const v of GITA_VERSES) {
    const reference = `${v.ch}.${v.v}`;
    if (await db.sanskritText.findFirst({ where: { collectionId: gita.id, reference } })) continue;
    await db.sanskritText.create({
      data: {
        collectionId: gita.id,
        sectionId: gitaSections[v.ch],
        reference,
        number: v.v,
        sortOrder: v.v,
        devanagari: v.dev,
        transliteration: v.iast,
        isPlaceholder: true,
        pronunciationNotes: "Demo note — add your teacher's pronunciation guidance here (svara, mātrā, conjuncts).",
        videoStartSec: 10,
        videoEndSec: 60,
        searchText: normalizeForSearch(v.dev, v.iast, `gita ${reference}`, v.words.map((w) => `${w[0]} ${w[1]} ${w[2]}`).join(" ")),
        words: { create: v.words.map((w, i) => ({ word: w[0], transliteration: w[1], meaning: w[2], sortOrder: i })) },
        translations: {
          create: [
            { language: "en", kind: "TRANSLATION", content: `[Placeholder] English translation of Bhagavad Gita ${reference} — add your verified translation in Admin → Scripture.` },
            { language: "hi", kind: "TRANSLATION", content: `[प्लेसहोल्डर] भगवद्गीता ${reference} का हिन्दी अनुवाद — कृपया प्रशासन पैनल में सत्यापित अनुवाद जोड़ें।` },
            { language: "en", kind: "COMMENTARY", content: "[Placeholder] Commentary and practical interpretation go here. Teachers can add multiple commentaries per verse, each with author and source." },
          ],
        },
      },
    });
  }

  const rudram = await db.textCollection.upsert({
    where: { slug: "sri-rudram" },
    update: {},
    create: { slug: "sri-rudram", title: "Sri Rudram", titleDevanagari: "श्रीरुद्रप्रश्नः", levelLabels: ["Part", "Anuvaka"], unitLabel: "Mantra", sortOrder: 1, description: "Namakam and Chamakam from the Krishna Yajurveda Taittiriya Samhita, organised by anuvaka.", sourceNote: PLACEHOLDER_NOTE },
  });
  const rudramSections: Record<string, string> = {};
  for (const [pi, part] of ["Namakam", "Chamakam"].entries()) {
    const parent = (await db.textSection.findFirst({ where: { collectionId: rudram.id, parentId: null, title: part } })) ?? (await db.textSection.create({ data: { collectionId: rudram.id, title: part, titleDevanagari: part === "Namakam" ? "नमकम्" : "चमकम्", number: pi + 1, sortOrder: pi } }));
    for (let a = 1; a <= 11; a++) {
      const child = (await db.textSection.findFirst({ where: { parentId: parent.id, number: a } })) ?? (await db.textSection.create({ data: { collectionId: rudram.id, parentId: parent.id, number: a, title: `Anuvaka ${a}`, sortOrder: a } }));
      rudramSections[`${part}:${a}`] = child.id;
    }
  }
  if (!(await db.sanskritText.findFirst({ where: { collectionId: rudram.id } }))) {
    await db.sanskritText.create({
      data: {
        collectionId: rudram.id,
        sectionId: rudramSections["Namakam:1"],
        reference: "Namakam 1.1",
        number: 1,
        devanagari: RUDRAM_FIRST.dev,
        transliteration: RUDRAM_FIRST.iast,
        isPlaceholder: true,
        pronunciationNotes: "Demo note — Vedic svara marks are omitted in this sample. Add the accented text (udātta/anudātta/svarita) in Admin → Scripture.",
        searchText: normalizeForSearch(RUDRAM_FIRST.dev, RUDRAM_FIRST.iast, "rudram namakam anuvaka 1"),
        translations: { create: [{ language: "en", kind: "TRANSLATION", content: "[Placeholder] Add your verified translation of this mantra." }, { language: "en", kind: "LINE_EXPLANATION", content: "[Placeholder] Line-by-line explanation goes here." }] },
      },
    });
  }

  const mantras = await db.textCollection.upsert({
    where: { slug: "essential-mantras" },
    update: {},
    create: { slug: "essential-mantras", title: "Essential Mantras", titleDevanagari: "मन्त्राः", levelLabels: ["Mantra"], unitLabel: "Line", sortOrder: 2, description: "Well-known mantras with transliteration and pronunciation guidance.", sourceNote: PLACEHOLDER_NOTE },
  });
  const mantraSections: Record<string, string> = {};
  for (const [i, m] of MANTRA_TEXTS.entries()) {
    const sec = (await db.textSection.findFirst({ where: { collectionId: mantras.id, number: i + 1 } })) ?? (await db.textSection.create({ data: { collectionId: mantras.id, number: i + 1, title: m.ref, sortOrder: i } }));
    mantraSections[`Mantra:${i + 1}`] = sec.id;
    if (await db.sanskritText.findFirst({ where: { sectionId: sec.id } })) continue;
    await db.sanskritText.create({
      data: {
        collectionId: mantras.id,
        sectionId: sec.id,
        reference: m.ref,
        number: 1,
        devanagari: m.dev,
        transliteration: m.iast,
        pronunciationNotes: m.notes,
        isPlaceholder: true,
        searchText: normalizeForSearch(m.dev, m.iast, m.ref),
        translations: { create: [{ language: "en", kind: "TRANSLATION", content: `[Placeholder] Add your verified English translation of the ${m.ref}.` }, { language: "hi", kind: "TRANSLATION", content: "[प्लेसहोल्डर] सत्यापित हिन्दी अनुवाद जोड़ें।" }] },
      },
    });
  }
  const sectionLookup = (collection: string | undefined, key?: string) => {
    if (!collection || !key) return null;
    if (collection === "bhagavad-gita") return gitaSections[Number(key.split(":")[1])] ?? null;
    if (collection === "sri-rudram") return rudramSections[key] ?? null;
    if (collection === "essential-mantras") return mantraSections[key] ?? null;
    return null;
  };

  // ── Courses ──
  const courseIds: Record<string, string> = {};
  let videoToggle = 0;
  for (const [ci, c] of COURSES.entries()) {
    const existing = await db.course.findUnique({ where: { slug: c.slug } });
    if (existing) {
      courseIds[c.slug] = existing.id;
      continue;
    }
    const course = await db.course.create({
      data: {
        slug: c.slug,
        title: c.title,
        titleSanskrit: c.titleSanskrit,
        subtitle: c.subtitle,
        description: `${c.subtitle}\n\nThis course follows the traditional sequence of learning: first listening carefully, then repeating slowly with the teacher, then understanding the meaning, and finally reciting at a natural pace. Each lesson includes the text in Devanagari with transliteration, and where available word-by-word meanings, translations and pronunciation notes.\n\n(Demo course created by the seed script — edit everything in Admin → Courses.)`,
        categoryId: cat[c.category]!,
        level: c.level,
        accessType: c.access,
        price: (c.price ?? 0) * 100,
        compareAtPrice: c.compareAt ? c.compareAt * 100 : null,
        objectives: c.objectives,
        prerequisites: c.prerequisites ?? [],
        tags: c.tags,
        status: "PUBLISHED",
        isFeatured: Boolean(c.featured),
        sortOrder: ci,
        language: "English",
        publishedAt: new Date(Date.now() - (COURSES.length - ci) * 86400_000 * 3),
        instructors: { create: { instructorId: inst[c.instructor]!, role: "Lead instructor" } },
      },
    });
    courseIds[c.slug] = course.id;
    let lessonOrder = 0;
    for (const [mi, m] of c.modules.entries()) {
      const mod = await db.courseModule.create({ data: { courseId: course.id, title: m.title, sortOrder: mi } });
      for (const l of m.lessons) {
        const asset = videoToggle++ % 2 === 0 ? hlsVideo : localVideo;
        const lesson = await db.lesson.create({
          data: {
            courseId: course.id,
            moduleId: mod.id,
            slug: slugify(l.title) + (c.modules.some((mm, j) => j !== mi && mm.lessons.some((ll) => slugify(ll.title) === slugify(l.title))) ? `-${mi + 1}` : ""),
            title: l.title,
            description: `In this lesson: ${l.title.toLowerCase()}. Follow along with the text below the video and use reading mode to see the Devanagari, transliteration and meanings side by side.`,
            sortOrder: lessonOrder++,
            durationSec: l.min * 60,
            isPreview: Boolean(l.preview),
            videoAssetId: asset.id,
            textSectionId: sectionLookup(c.collection, l.section),
            pronunciationNotes: l.section ? "Listen first, then repeat each line slowly. Pay attention to long vowels (ā, ī, ū) and aspirated consonants (kh, gh, th, dh, ph, bh)." : null,
          },
        });
        if (lessonOrder <= 2) {
          await db.lessonResource.create({ data: { courseId: course.id, lessonId: lesson.id, title: "Study notes (PDF)", type: "PDF", storageKey: pdfKey, mimeType: "application/pdf", sizeBytes: 2000 } });
        }
      }
    }
    // Course-level stats + search text
    const lessons = await db.lesson.findMany({ where: { courseId: course.id }, select: { title: true, durationSec: true } });
    const catName = CATEGORIES.find((x) => x.slug === c.category)!.name;
    const instName = INSTRUCTORS.find((x) => x.slug === c.instructor)!.name;
    await db.course.update({
      where: { id: course.id },
      data: {
        lessonCount: lessons.length,
        totalDurationSec: lessons.reduce((s, l) => s + l.durationSec, 0),
        searchText: normalizeForSearch(c.title, c.titleSanskrit, c.subtitle, c.tags.join(" "), catName, instName, c.level, c.modules.map((m) => m.title).join(" "), lessons.map((l) => l.title).join(" ")),
      },
    });
  }

  // ── Plans, bundles, coupons ──
  const monthly = await db.plan.upsert({
    where: { slug: "monthly" },
    update: {},
    create: { slug: "monthly", name: "Monthly", interval: "MONTH", price: 49900, trialDays: 7, sortOrder: 0, description: "Full access, billed every month.", features: ["All members-only courses", "All paid courses included in membership", "Certificates of completion", "Downloadable study material", "Cancel anytime"] },
  });
  await db.plan.upsert({
    where: { slug: "annual" },
    update: {},
    create: { slug: "annual", name: "Annual", interval: "YEAR", price: 499900, compareAtPrice: 598800, isHighlighted: true, sortOrder: 1, description: "Best value — two months free.", features: ["Everything in Monthly", "Two months free", "Priority access to new courses", "Live Q&A sessions (when scheduled)"] },
  });
  void monthly;
  const bundle = await db.bundle.upsert({
    where: { slug: "vedic-suktas-collection" },
    update: {},
    create: { slug: "vedic-suktas-collection", title: "Sri Rudram Complete", description: "Namakam and Chamakam together at a special price.", price: 349900, compareAtPrice: 449800 },
  });
  for (const [i, s] of ["sri-rudram-namakam", "sri-rudram-chamakam"].entries()) {
    await db.bundleCourse.upsert({ where: { bundleId_courseId: { bundleId: bundle.id, courseId: courseIds[s]! } }, update: {}, create: { bundleId: bundle.id, courseId: courseIds[s]!, sortOrder: i } });
  }
  await db.coupon.upsert({ where: { code: "WELCOME20" }, update: {}, create: { code: "WELCOME20", description: "20% off your first purchase", discountType: "PERCENT", value: 20, perUserLimit: 1 } });
  await db.coupon.upsert({ where: { code: "NAMASTE100" }, update: {}, create: { code: "NAMASTE100", description: "₹100 off any course", discountType: "FIXED", value: 10000, scope: "COURSES", minOrderAmount: 50000 } });

  // ── Learning paths ──
  const paths = [
    { slug: "begin-with-sanskrit", title: "Begin with Sanskrit", icon: "Languages", description: "From the alphabet to reading shlokas on your own.", courses: ["sanskrit-alphabet-pronunciation", "sanskrit-grammar-foundations", "reading-shlokas"] },
    { slug: "vedic-chanting-journey", title: "The Vedic Chanting Journey", icon: "Flame", description: "Fundamentals, Suktas and the complete Sri Rudram.", courses: ["vedic-chanting-fundamentals", "purusha-suktam", "laghu-nyasam", "sri-rudram-namakam", "sri-rudram-chamakam"] },
    { slug: "gita-path", title: "Walking with the Gita", icon: "BookOpen", description: "Start with Bhakti Yoga, then study all eighteen chapters.", courses: ["gita-chapter-12-bhakti-yoga", "complete-bhagavad-gita"] },
    { slug: "daily-devotion", title: "Daily Devotional Practice", icon: "Sun", description: "Mantras and Stotrams for a meaningful daily sadhana.", courses: ["essential-mantras", "hanuman-chalisa", "vishnu-sahasranamam", "aditya-hridayam"] },
  ];
  for (const [i, p] of paths.entries()) {
    const row = await db.learningPath.upsert({ where: { slug: p.slug }, update: {}, create: { slug: p.slug, title: p.title, description: p.description, icon: p.icon, sortOrder: i } });
    for (const [j, s] of p.courses.entries()) {
      await db.learningPathCourse.upsert({ where: { pathId_courseId: { pathId: row.id, courseId: courseIds[s]! } }, update: {}, create: { pathId: row.id, courseId: courseIds[s]!, sortOrder: j } });
    }
  }

  // ── Website content ──
  if ((await db.faq.count()) === 0) {
    await db.faq.createMany({ data: FAQS.map((f, i) => ({ question: f.q, answer: f.a, group: f.group, sortOrder: i })) });
  }
  if ((await db.testimonial.count()) === 0) {
    await db.testimonial.createMany({
      data: [
        { name: "Sample testimonial", location: "Replace in Admin → Testimonials", quote: "Share what your students say about learning the Rudram with svara, step by step, at their own pace.", sortOrder: 0 },
        { name: "Sample testimonial", location: "Replace in Admin → Testimonials", quote: "Highlight how the Devanagari, transliteration and word meanings next to the video helped a learner understand the Gita.", sortOrder: 1 },
        { name: "Sample testimonial", location: "Replace in Admin → Testimonials", quote: "Add a quote from a parent or family that learned Stotrams together through the platform.", sortOrder: 2 },
      ],
    });
  }
  if ((await db.announcement.count()) === 0) {
    await db.announcement.create({ data: { title: "Welcome to Gurukul", body: "New courses are added regularly. Start with Vedic Chanting Fundamentals — it is free.", audience: "EVERYONE", createdById: admin.id } });
  }

  // ── Demo student activity ──
  const fundamentals = await db.course.findUniqueOrThrow({ where: { slug: "vedic-chanting-fundamentals" }, include: { lessons: { orderBy: { sortOrder: "asc" } } } });
  const essentials = await db.course.findUniqueOrThrow({ where: { slug: "essential-mantras" }, include: { lessons: { orderBy: { sortOrder: "asc" } } } });
  if ((await db.enrollment.count({ where: { userId: student.id } })) === 0) {
    const now = Date.now();
    await db.enrollment.create({ data: { userId: student.id, courseId: fundamentals.id, source: "FREE", lastLessonId: fundamentals.lessons[4]!.id, lastAccessedAt: new Date(now - 3600_000) } });
    await db.enrollment.create({ data: { userId: student.id, courseId: essentials.id, source: "FREE", lastLessonId: essentials.lessons[2]!.id, lastAccessedAt: new Date(now - 86400_000) } });
    const done = fundamentals.lessons.slice(0, 4);
    for (const [i, l] of done.entries()) {
      await db.lessonProgress.create({ data: { userId: student.id, lessonId: l.id, courseId: fundamentals.id, completed: true, completedAt: new Date(now - (5 - i) * 86400_000), watchedSec: 150, durationSec: 150, lastWatchedAt: new Date(now - (5 - i) * 86400_000) } });
    }
    await db.lessonProgress.create({ data: { userId: student.id, lessonId: fundamentals.lessons[4]!.id, courseId: fundamentals.id, positionSec: 64, watchedSec: 64, durationSec: 150, lastWatchedAt: new Date(now - 3600_000) } });
    await db.lessonProgress.create({ data: { userId: student.id, lessonId: essentials.lessons[2]!.id, courseId: essentials.id, positionSec: 40, watchedSec: 40, durationSec: 150, lastWatchedAt: new Date(now - 86400_000) } });
    await db.enrollment.update({ where: { userId_courseId: { userId: student.id, courseId: fundamentals.id } }, data: { progressPercent: Math.round((4 / fundamentals.lessons.length) * 100) } });
    for (let d = 0; d < 6; d++) {
      const date = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
      date.setUTCDate(date.getUTCDate() - d);
      await db.learningDay.create({ data: { userId: student.id, date, seconds: 600 + d * 120 } });
    }
    const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
    await db.studentProfile.update({ where: { userId: student.id }, data: { currentStreak: 6, longestStreak: 9, lastActiveDate: today, totalWatchSeconds: 6 * 600 + 15 * 120 } });
    await db.bookmark.create({ data: { userId: student.id, lessonId: fundamentals.lessons[3]!.id, positionSec: 42, label: "Svarita example" } });
    await db.savedLesson.create({ data: { userId: student.id, lessonId: essentials.lessons[2]!.id } });
    await db.note.create({ data: { userId: student.id, lessonId: fundamentals.lessons[3]!.id, courseId: fundamentals.id, positionSec: 30, content: "Udātta is unmarked; anudātta has a line below; svarita has a vertical line above. Practise slowly." } });
    await db.review.create({ data: { userId: student.id, courseId: fundamentals.id, rating: 5, title: "Clear and patient teaching", content: "Demo review written by the demo student account." } });
    await db.course.update({ where: { id: fundamentals.id }, data: { ratingAverage: 5, ratingCount: 1, enrollmentCount: 1 } });
    await db.course.update({ where: { id: essentials.id }, data: { enrollmentCount: 1 } });
    await db.wishlistItem.create({ data: { userId: student.id, courseId: courseIds["sri-rudram-namakam"]! } });
    await db.notification.create({ data: { userId: student.id, type: "welcome", title: "Welcome to Gurukul 🙏", body: "Your learning dashboard is ready.", link: "/dashboard" } });
    // A completed course with certificate, for demo purposes
    const medha = await db.course.findUniqueOrThrow({ where: { slug: "medha-suktam" }, include: { lessons: true, instructors: { include: { instructor: true } } } });
    await db.enrollment.create({ data: { userId: student.id, courseId: medha.id, source: "ADMIN_GRANT", progressPercent: 100, completedAt: new Date(now - 7 * 86400_000), lastAccessedAt: new Date(now - 7 * 86400_000) } });
    for (const l of medha.lessons) {
      await db.lessonProgress.create({ data: { userId: student.id, lessonId: l.id, courseId: medha.id, completed: true, completedAt: new Date(now - 8 * 86400_000), watchedSec: 150, durationSec: 150, lastWatchedAt: new Date(now - 8 * 86400_000) } });
    }
    await db.certificate.create({
      data: { code: "GK-DEMO-MEDH-A001", userId: student.id, courseId: medha.id, studentName: "Aditi Rao", courseTitle: medha.title, instructorName: medha.instructors[0]?.instructor.name, totalHours: Math.round((medha.totalDurationSec / 3600) * 10) / 10, issuedAt: new Date(now - 7 * 86400_000) },
    });
  }

  // ── Site settings defaults are code-level; store nothing unless edited. ──
  const counts: Prisma.PrismaPromise<number>[] = [db.course.count(), db.lesson.count(), db.sanskritText.count()];
  const [courses, lessons, texts] = await db.$transaction(counts);
  const hours = ((await db.lesson.aggregate({ _sum: { durationSec: true } }))._sum.durationSec ?? 0) / 3600;
  console.log(`✅ Done: ${courses} courses, ${lessons} lessons (${hours.toFixed(0)} h of planned content), ${texts} sample texts.`);
  console.log("   Admin:   admin@gurukul.local / Admin@12345");
  console.log("   Content: content@gurukul.local / Content@12345");
  console.log("   Student: student@gurukul.local / Student@12345");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
