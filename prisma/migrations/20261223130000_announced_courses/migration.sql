-- A draft course can be listed publicly as "coming soon" while its lessons stay closed.
ALTER TABLE "Course" ADD COLUMN "isAnnounced" BOOLEAN NOT NULL DEFAULT false;

-- The starter outlines are announced. Any other draft stays hidden until an administrator ticks the box.
UPDATE "Course" SET "isAnnounced" = true WHERE "status" = 'DRAFT' AND "slug" IN (
  'sri-rudram-namakam',
  'sri-rudram-chamakam',
  'laghu-nyasam',
  'maha-nyasam',
  'purusha-suktam',
  'sri-suktam',
  'narayana-suktam',
  'durga-suktam',
  'medha-suktam',
  'mantra-pushpam',
  'vedic-sandhyavandanam',
  'vedic-chanting-fundamentals',
  'vishnu-sahasranamam',
  'lalitha-sahasranamam',
  'soundarya-lahari',
  'kanakadhara-stotram',
  'aditya-hridayam',
  'shiva-tandava-stotram',
  'mahishasura-mardini-stotram',
  'subrahmanya-bhujangam',
  'bhaja-govindam',
  'hanuman-chalisa',
  'complete-bhagavad-gita',
  'gita-chapter-12-bhakti-yoga',
  'essential-mantras',
  'deity-mantras',
  'sanskrit-alphabet-pronunciation',
  'sanskrit-grammar-foundations',
  'vedic-sanskrit-introduction',
  'reading-shlokas'
);

-- One clearly different colour per stream, only where the starter colour was never changed.
UPDATE "Category" SET "accentColor" = '#b34d0c' WHERE "slug" = 'stotrams' AND "accentColor" = '#9c430f';
UPDATE "Category" SET "accentColor" = '#2b2622' WHERE "slug" = 'bhagavad-gita' AND "accentColor" = '#5c1616';
UPDATE "Category" SET "accentColor" = '#85601f' WHERE "slug" = 'mantras' AND "accentColor" = '#7d3613';
UPDATE "Category" SET "accentColor" = '#e3cd92' WHERE "slug" = 'sanskrit-learning' AND "accentColor" = '#4a2b16';
