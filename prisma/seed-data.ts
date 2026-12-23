/**
 * Demonstration catalogue. Course structures, durations and descriptions are realistic samples so the
 * platform can be evaluated end-to-end. Scripture passages included below are short, well-known public
 * domain verses; every seeded text is flagged `isPlaceholder` and translations are explicitly marked as
 * placeholders — replace them with your own verified content from Admin → Scripture.
 */

export type SeedLesson = { title: string; min: number; preview?: boolean; section?: string };
export type SeedModule = { title: string; lessons: SeedLesson[] };
export type SeedCourse = {
  slug: string;
  title: string;
  titleSanskrit?: string;
  subtitle: string;
  category: string;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "ALL_LEVELS";
  access: "FREE" | "PAID" | "SUBSCRIPTION";
  price?: number; // rupees
  compareAt?: number;
  instructor: string;
  featured?: boolean;
  tags: string[];
  objectives: string[];
  prerequisites?: string[];
  modules: SeedModule[];
  collection?: string; // links lessons to scripture sections
};

export const CATEGORIES = [
  { slug: "vedas-vedic-chanting", name: "Vedas & Vedic Chanting", nameSanskrit: "वेदपाठः", icon: "Flame", accentColor: "#7a1f1f", description: "Learn the Rudram, the great Suktas and Sandhyavandanam with correct svara, pronunciation and meaning." },
  { slug: "stotrams", name: "Stotrams", nameSanskrit: "स्तोत्राणि", icon: "Music", accentColor: "#b34d0c", description: "Devotional hymns from the Sahasranamams to Soundarya Lahari, taught line by line." },
  { slug: "bhagavad-gita", name: "Bhagavad Gita", nameSanskrit: "श्रीमद्भगवद्गीता", icon: "BookOpen", accentColor: "#2b2622", description: "All 18 chapters, verse by verse: shloka, transliteration, word meanings, translation and commentary." },
  { slug: "mantras", name: "Mantras", nameSanskrit: "मन्त्राः", icon: "Sparkles", accentColor: "#85601f", description: "Learn the meaning, pronunciation and traditional context of essential mantras." },
  { slug: "sanskrit-learning", name: "Sanskrit Learning", nameSanskrit: "संस्कृतम्", icon: "Languages", accentColor: "#e3cd92", description: "From the alphabet to Sandhi, Samasa and reading shlokas independently." },
];

export const INSTRUCTORS = [
  { slug: "raghavendra-sharma", name: "Vidwan Raghavendra Sharma", title: "Vedic chanting teacher", lineage: "Krishna Yajurveda tradition", specialties: ["Sri Rudram", "Suktas", "Svara"], languages: ["English", "Kannada", "Sanskrit"], featured: true },
  { slug: "meenakshi-iyer", name: "Dr. Meenakshi Iyer", title: "Sanskrit scholar & Gita teacher", lineage: "Vedanta studies", specialties: ["Bhagavad Gita", "Sanskrit grammar"], languages: ["English", "Tamil", "Hindi"], featured: true },
  { slug: "arvind-joshi", name: "Pandit Arvind Joshi", title: "Stotram & mantra teacher", lineage: "Devotional music tradition", specialties: ["Stotrams", "Mantras"], languages: ["English", "Hindi", "Marathi"], featured: true },
  { slug: "lakshmi-narayanan", name: "Smt. Lakshmi Narayanan", title: "Sanskrit language instructor", lineage: "Shastra studies", specialties: ["Sanskrit alphabet", "Pronunciation", "Sandhi"], languages: ["English", "Telugu"], featured: true },
];

const anuvakaLessons = (part: string, from: number, to: number, min = 22): SeedLesson[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ title: `${part} — Anuvaka ${from + i}: recitation & meaning`, min: min + ((i * 3) % 8), section: `${part}:${from + i}` }));

const suktaCourse = (slug: string, title: string, sanskrit: string, tags: string[], extra: Partial<SeedCourse> = {}): SeedCourse => ({
  slug,
  title,
  titleSanskrit: sanskrit,
  subtitle: `Learn ${title} with correct svara, word-by-word meaning and guided recitation practice.`,
  category: "vedas-vedic-chanting",
  level: "INTERMEDIATE",
  access: "SUBSCRIPTION",
  instructor: "raghavendra-sharma",
  tags,
  objectives: [`Chant ${title} with correct svara (udātta, anudātta, svarita)`, "Understand the meaning of each mantra", "Recite fluently along with the teacher", "Know the traditional context and occasions for recitation"],
  prerequisites: ["Ability to read Devanagari or IAST transliteration (recommended)"],
  modules: [
    { title: "Introduction", lessons: [{ title: "Context, source and significance", min: 14, preview: true }, { title: "Svara marks and pronunciation primer", min: 18 }] },
    { title: "Learning the mantras", lessons: [{ title: "Mantras — part 1, slow repetition", min: 26 }, { title: "Mantras — part 2, slow repetition", min: 24 }, { title: "Mantras — part 3, slow repetition", min: 25 }] },
    { title: "Meaning & practice", lessons: [{ title: "Word-by-word meaning", min: 32 }, { title: "Full recitation at natural pace", min: 15 }, { title: "Recitation practice with pauses", min: 20 }] },
  ],
  ...extra,
});

const stotramCourse = (slug: string, title: string, sanskrit: string, verses: number, extra: Partial<SeedCourse> = {}): SeedCourse => {
  const perLesson = Math.max(4, Math.round(verses / 8));
  const parts = Math.min(10, Math.ceil(verses / perLesson));
  return {
    slug,
    title,
    titleSanskrit: sanskrit,
    subtitle: `Line-by-line learning of ${title} with pronunciation, meaning and complete recitation.`,
    category: "stotrams",
    level: "BEGINNER",
    access: "PAID",
    price: 999,
    compareAt: 1499,
    instructor: "arvind-joshi",
    tags: [title.toLowerCase(), "stotram", "devotional"],
    objectives: [`Recite ${title} fluently and correctly`, "Understand the meaning of every verse", "Learn the traditional dhyana and phalashruti", "Build a daily recitation practice"],
    modules: [
      { title: "Getting started", lessons: [{ title: "Introduction and background", min: 12, preview: true }, { title: "Dhyana shlokas", min: 16 }] },
      {
        title: "Verse-by-verse learning",
        lessons: Array.from({ length: parts }, (_, i) => ({ title: `Verses ${i * perLesson + 1}–${Math.min(verses, (i + 1) * perLesson)}`, min: 18 + ((i * 5) % 12) })),
      },
      { title: "Complete recitation", lessons: [{ title: "Full recitation — learning pace", min: 35 }, { title: "Full recitation — natural pace", min: 22 }] },
    ],
    ...extra,
  };
};

const GITA_CHAPTERS: [string, number][] = [
  ["Arjuna Vishada Yoga", 47], ["Sankhya Yoga", 72], ["Karma Yoga", 43], ["Jnana Karma Sannyasa Yoga", 42], ["Karma Sannyasa Yoga", 29], ["Dhyana Yoga", 47],
  ["Jnana Vijnana Yoga", 30], ["Akshara Brahma Yoga", 28], ["Raja Vidya Raja Guhya Yoga", 34], ["Vibhuti Yoga", 42], ["Vishvarupa Darshana Yoga", 55], ["Bhakti Yoga", 20],
  ["Kshetra Kshetrajna Vibhaga Yoga", 35], ["Gunatraya Vibhaga Yoga", 27], ["Purushottama Yoga", 20], ["Daivasura Sampad Vibhaga Yoga", 24], ["Shraddhatraya Vibhaga Yoga", 28], ["Moksha Sannyasa Yoga", 78],
];
export { GITA_CHAPTERS };

export const COURSES: SeedCourse[] = [
  {
    slug: "sri-rudram-namakam",
    title: "Sri Rudram — Namakam",
    titleSanskrit: "श्रीरुद्रम् — नमकम्",
    subtitle: "A complete, anuvaka-by-anuvaka course on the Namakam with svara, meaning and recitation practice.",
    category: "vedas-vedic-chanting",
    level: "INTERMEDIATE",
    access: "PAID",
    price: 2499,
    compareAt: 3499,
    instructor: "raghavendra-sharma",
    featured: true,
    tags: ["rudram", "namakam", "rudra", "shiva", "krishna yajurveda", "taittiriya samhita"],
    objectives: ["Chant all 11 anuvakas of the Namakam with correct svara", "Understand the structure and meaning of each anuvaka", "Recite the dhyanam and shanti mantras", "Practice complete recitation confidently"],
    prerequisites: ["Basic familiarity with Devanagari or transliteration", "Completion of 'Vedic Chanting Fundamentals' is recommended"],
    collection: "sri-rudram",
    modules: [
      { title: "Preparation", lessons: [{ title: "Welcome: the place of Sri Rudram in the Vedas", min: 16, preview: true }, { title: "Svara and the rules of Vedic recitation", min: 24, preview: true }, { title: "Dhyanam and opening mantras", min: 19 }] },
      { title: "Anuvakas 1–4", lessons: anuvakaLessons("Namakam", 1, 4) },
      { title: "Anuvakas 5–8", lessons: anuvakaLessons("Namakam", 5, 8) },
      { title: "Anuvakas 9–11", lessons: anuvakaLessons("Namakam", 9, 11) },
      { title: "Recitation practice", lessons: [{ title: "Complete Namakam at learning pace", min: 48 }, { title: "Complete Namakam at natural pace", min: 32 }] },
    ],
  },
  {
    slug: "sri-rudram-chamakam",
    title: "Sri Rudram — Chamakam",
    titleSanskrit: "श्रीरुद्रम् — चमकम्",
    subtitle: "Learn the eleven anuvakas of the Chamakam, the prayer for all that sustains life.",
    category: "vedas-vedic-chanting",
    level: "INTERMEDIATE",
    access: "PAID",
    price: 1999,
    instructor: "raghavendra-sharma",
    featured: true,
    tags: ["rudram", "chamakam", "shiva", "krishna yajurveda"],
    objectives: ["Chant all 11 anuvakas of the Chamakam", "Understand the meaning of the Chamakam's requests", "Combine Namakam and Chamakam in full recitation"],
    prerequisites: ["Sri Rudram — Namakam"],
    collection: "sri-rudram",
    modules: [
      { title: "Introduction", lessons: [{ title: "Structure and meaning of the Chamakam", min: 15, preview: true }] },
      { title: "Anuvakas 1–6", lessons: anuvakaLessons("Chamakam", 1, 6, 18) },
      { title: "Anuvakas 7–11", lessons: anuvakaLessons("Chamakam", 7, 11, 18) },
      { title: "Recitation practice", lessons: [{ title: "Complete Chamakam recitation", min: 28 }] },
    ],
  },
  suktaCourse("laghu-nyasam", "Laghu Nyasam", "लघुन्यासः", ["nyasam", "laghu nyasam", "rudram preparation"], { access: "SUBSCRIPTION" }),
  suktaCourse("maha-nyasam", "Maha Nyasam", "महान्यासः", ["nyasam", "maha nyasam", "rudram"], { level: "ADVANCED", access: "PAID", price: 2999 }),
  suktaCourse("purusha-suktam", "Purusha Suktam", "पुरुषसूक्तम्", ["purusha suktam", "rigveda", "sukta"], { featured: true }),
  suktaCourse("sri-suktam", "Sri Suktam", "श्रीसूक्तम्", ["sri suktam", "lakshmi", "rigveda khila", "sukta"], { featured: true }),
  suktaCourse("narayana-suktam", "Narayana Suktam", "नारायणसूक्तम्", ["narayana suktam", "vishnu", "sukta"]),
  suktaCourse("durga-suktam", "Durga Suktam", "दुर्गासूक्तम्", ["durga suktam", "devi", "sukta"]),
  suktaCourse("medha-suktam", "Medha Suktam", "मेधासूक्तम्", ["medha suktam", "intellect", "sukta"], { level: "BEGINNER" }),
  suktaCourse("mantra-pushpam", "Mantra Pushpam", "मन्त्रपुष्पम्", ["mantra pushpam", "taittiriya aranyaka"]),
  {
    slug: "vedic-sandhyavandanam",
    title: "Vedic Sandhyavandanam",
    titleSanskrit: "सन्ध्यावन्दनम्",
    subtitle: "Step-by-step guidance on the daily Sandhyavandanam: procedure, mantras and meaning.",
    category: "vedas-vedic-chanting",
    level: "BEGINNER",
    access: "SUBSCRIPTION",
    instructor: "raghavendra-sharma",
    tags: ["sandhyavandanam", "sandhya", "daily practice", "gayatri"],
    objectives: ["Perform Sandhyavandanam step by step", "Chant each mantra correctly", "Understand the meaning of every step"],
    modules: [
      { title: "Foundations", lessons: [{ title: "Why Sandhyavandanam?", min: 12, preview: true }, { title: "Items, posture and preparation", min: 15 }] },
      { title: "The procedure", lessons: [{ title: "Achamanam and Pranayamam", min: 18 }, { title: "Sankalpam", min: 14 }, { title: "Marjanam and Arghya Pradanam", min: 22 }, { title: "Gayatri Japam", min: 25 }, { title: "Upasthanam and conclusion", min: 20 }] },
      { title: "Practice", lessons: [{ title: "Complete guided Sandhyavandanam — morning", min: 30 }, { title: "Variations for midday and evening", min: 18 }] },
    ],
  },
  {
    slug: "vedic-chanting-fundamentals",
    title: "Vedic Chanting Fundamentals",
    titleSanskrit: "वेदपाठमूलानि",
    subtitle: "Your first course in Vedic chanting: svara, pronunciation, rhythm and the discipline of recitation.",
    category: "vedas-vedic-chanting",
    level: "BEGINNER",
    access: "FREE",
    instructor: "raghavendra-sharma",
    featured: true,
    tags: ["vedic chanting", "svara", "beginner", "pronunciation", "shiksha"],
    objectives: ["Understand the three svaras and how they are marked", "Pronounce Sanskrit sounds accurately", "Chant simple Shanti mantras with correct svara", "Build a structured daily practice"],
    modules: [
      { title: "Welcome", lessons: [{ title: "How this course works", min: 6, preview: true }, { title: "The oral tradition of the Vedas", min: 14, preview: true }] },
      { title: "Sound & svara", lessons: [{ title: "The Sanskrit sound system (Shiksha)", min: 22 }, { title: "Udātta, anudātta and svarita", min: 24 }, { title: "Reading svara marks in Devanagari", min: 18 }, { title: "Mātrā: the length of sounds", min: 16 }] },
      { title: "First chants", lessons: [{ title: "Om and the Shanti Patha", min: 20 }, { title: "Saha Navavatu", min: 15 }, { title: "Building a daily practice", min: 12 }] },
    ],
  },
  stotramCourse("vishnu-sahasranamam", "Vishnu Sahasranamam", "श्रीविष्णुसहस्रनामस्तोत्रम्", 108, { featured: true, price: 1499, compareAt: 2499, tags: ["vishnu sahasranamam", "vishnu", "sahasranama", "mahabharata"] }),
  stotramCourse("lalitha-sahasranamam", "Lalitha Sahasranamam", "श्रीललितासहस्रनामस्तोत्रम्", 182, { featured: true, price: 1499, tags: ["lalitha sahasranamam", "devi", "sahasranama", "brahmanda purana"] }),
  stotramCourse("soundarya-lahari", "Soundarya Lahari", "सौन्दर्यलहरी", 100, { level: "INTERMEDIATE", price: 1999, tags: ["soundarya lahari", "adi shankaracharya", "devi"] }),
  stotramCourse("kanakadhara-stotram", "Kanakadhara Stotram", "कनकधारास्तोत्रम्", 21, { access: "SUBSCRIPTION", tags: ["kanakadhara", "lakshmi", "adi shankaracharya"] }),
  stotramCourse("aditya-hridayam", "Aditya Hridayam", "आदित्यहृदयम्", 31, { access: "SUBSCRIPTION", tags: ["aditya hridayam", "surya", "ramayana"] }),
  stotramCourse("shiva-tandava-stotram", "Shiva Tandava Stotram", "शिवताण्डवस्तोत्रम्", 15, { price: 699, tags: ["shiva tandava", "shiva", "ravana"] }),
  stotramCourse("mahishasura-mardini-stotram", "Mahishasura Mardini Stotram", "महिषासुरमर्दिनिस्तोत्रम्", 21, { access: "SUBSCRIPTION", tags: ["mahishasura mardini", "durga", "devi"] }),
  stotramCourse("subrahmanya-bhujangam", "Subrahmanya Bhujangam", "सुब्रह्मण्यभुजङ्गम्", 33, { access: "SUBSCRIPTION", tags: ["subrahmanya bhujangam", "murugan", "skanda"] }),
  stotramCourse("bhaja-govindam", "Bhaja Govindam", "भज गोविन्दम्", 31, { access: "FREE", tags: ["bhaja govindam", "moha mudgara", "adi shankaracharya"] }),
  stotramCourse("hanuman-chalisa", "Hanuman Chalisa", "हनुमान चालीसा", 40, { access: "FREE", featured: true, tags: ["hanuman chalisa", "hanuman", "tulsidas", "awadhi"] }),
  {
    slug: "complete-bhagavad-gita",
    title: "The Complete Bhagavad Gita",
    titleSanskrit: "श्रीमद्भगवद्गीता",
    subtitle: "All 18 chapters, verse by verse — shloka, transliteration, word meanings, translation and practical reflection.",
    category: "bhagavad-gita",
    level: "ALL_LEVELS",
    access: "SUBSCRIPTION",
    instructor: "meenakshi-iyer",
    featured: true,
    tags: ["bhagavad gita", "gita", "krishna", "arjuna", "vedanta", "mahabharata"],
    objectives: ["Read and chant every shloka of the Gita", "Understand word-by-word meanings", "Grasp the central teachings of each chapter", "Apply the Gita's wisdom in daily life"],
    collection: "bhagavad-gita",
    modules: GITA_CHAPTERS.map(([name, verses], i) => ({
      title: `Chapter ${i + 1} — ${name}`,
      lessons: [
        { title: `Chapter ${i + 1} overview: ${name}`, min: 18 + (i % 5) * 2, preview: i === 0, section: `Chapter:${i + 1}` },
        { title: `Verses 1–${Math.ceil(verses / 2)}: recitation & meaning`, min: 30 + (i % 4) * 5, section: `Chapter:${i + 1}` },
        { title: `Verses ${Math.ceil(verses / 2) + 1}–${verses}: recitation & meaning`, min: 30 + (i % 3) * 6, section: `Chapter:${i + 1}` },
        { title: `Reflection: living Chapter ${i + 1}`, min: 14 },
      ],
    })),
  },
  {
    slug: "gita-chapter-12-bhakti-yoga",
    title: "Gita Chapter 12 — Bhakti Yoga",
    titleSanskrit: "भक्तियोगः",
    subtitle: "A focused, memorisation-friendly course on the twenty verses of the Yoga of Devotion.",
    category: "bhagavad-gita",
    level: "BEGINNER",
    access: "PAID",
    price: 499,
    instructor: "meenakshi-iyer",
    tags: ["bhagavad gita", "bhakti yoga", "chapter 12", "memorisation"],
    objectives: ["Memorise all 20 verses", "Understand the qualities of a devotee", "Chant with correct pronunciation"],
    collection: "bhagavad-gita",
    modules: [
      { title: "Learning the chapter", lessons: [{ title: "Introduction to Bhakti Yoga", min: 15, preview: true, section: "Chapter:12" }, { title: "Verses 1–7", min: 28, section: "Chapter:12" }, { title: "Verses 8–14", min: 28, section: "Chapter:12" }, { title: "Verses 15–20", min: 26, section: "Chapter:12" }] },
      { title: "Memorisation", lessons: [{ title: "Recitation drill", min: 20 }, { title: "Full chapter recitation", min: 12 }] },
    ],
  },
  {
    slug: "essential-mantras",
    title: "Essential Mantras: Meaning & Pronunciation",
    titleSanskrit: "मन्त्रविद्या",
    subtitle: "Gayatri, Maha Mrityunjaya, Panchakshari, Ashtakshari, Dwadashakshari and more — taught with care.",
    category: "mantras",
    level: "BEGINNER",
    access: "FREE",
    instructor: "arvind-joshi",
    featured: true,
    tags: ["gayatri mantra", "maha mrityunjaya", "panchakshari", "ashtakshari", "dwadashakshari", "mantra"],
    objectives: ["Pronounce each mantra correctly", "Understand meaning and source", "Learn traditional guidance on japa"],
    collection: "essential-mantras",
    modules: [
      { title: "Foundations", lessons: [{ title: "What is a mantra?", min: 12, preview: true }, { title: "Japa: method and discipline", min: 16 }] },
      { title: "Great mantras", lessons: [{ title: "Gayatri Mantra", min: 22, section: "Mantra:1" }, { title: "Maha Mrityunjaya Mantra", min: 20, section: "Mantra:2" }, { title: "Panchakshari Mantra (Om Namah Shivaya)", min: 14 }, { title: "Ashtakshari Mantra (Om Namo Narayanaya)", min: 14 }, { title: "Dwadashakshari Mantra (Om Namo Bhagavate Vasudevaya)", min: 15 }] },
    ],
  },
  {
    slug: "deity-mantras",
    title: "Mantras of the Deities",
    titleSanskrit: "देवतामन्त्राः",
    subtitle: "Ganapati, Devi, Vishnu and Shiva mantras with context, meaning and recitation.",
    category: "mantras",
    level: "INTERMEDIATE",
    access: "SUBSCRIPTION",
    instructor: "arvind-joshi",
    tags: ["ganapati mantra", "devi mantra", "vishnu mantra", "shiva mantra"],
    objectives: ["Learn key mantras for each deity", "Understand their sources", "Recite with correct pronunciation"],
    modules: [
      { title: "Ganapati mantras", lessons: [{ title: "Introduction to Ganapati upasana", min: 14, preview: true }, { title: "Ganapati mantras", min: 22 }] },
      { title: "Devi mantras", lessons: [{ title: "Devi mantras — part 1", min: 20 }, { title: "Devi mantras — part 2", min: 21 }] },
      { title: "Vishnu mantras", lessons: [{ title: "Vishnu mantras", min: 24 }] },
      { title: "Shiva mantras", lessons: [{ title: "Shiva mantras", min: 23 }] },
    ],
  },
  {
    slug: "sanskrit-alphabet-pronunciation",
    title: "Sanskrit Alphabet & Pronunciation",
    titleSanskrit: "वर्णमाला",
    subtitle: "Read and write Devanagari confidently and pronounce every Sanskrit sound correctly.",
    category: "sanskrit-learning",
    level: "BEGINNER",
    access: "FREE",
    instructor: "lakshmi-narayanan",
    featured: true,
    tags: ["sanskrit alphabet", "devanagari", "varnamala", "pronunciation", "iast"],
    objectives: ["Read and write all Devanagari letters", "Pronounce vowels and consonants accurately", "Read IAST transliteration", "Read simple words and shlokas"],
    modules: [
      { title: "Vowels", lessons: [{ title: "Introduction to Devanagari", min: 12, preview: true }, { title: "Short and long vowels", min: 20 }, { title: "Anusvara and Visarga", min: 14 }] },
      { title: "Consonants", lessons: [{ title: "Gutturals and palatals", min: 22 }, { title: "Cerebrals and dentals", min: 22 }, { title: "Labials, semi-vowels and sibilants", min: 24 }] },
      { title: "Reading", lessons: [{ title: "Conjunct consonants", min: 26 }, { title: "Reading your first shloka", min: 18 }, { title: "IAST transliteration", min: 16 }] },
    ],
  },
  {
    slug: "sanskrit-grammar-foundations",
    title: "Sanskrit Grammar Foundations",
    titleSanskrit: "व्याकरणप्रवेशः",
    subtitle: "Nouns, verbs, Sandhi and Samasa — everything you need to start understanding shlokas.",
    category: "sanskrit-learning",
    level: "INTERMEDIATE",
    access: "PAID",
    price: 2999,
    compareAt: 3999,
    instructor: "lakshmi-narayanan",
    tags: ["sanskrit grammar", "vyakarana", "sandhi", "samasa", "declension"],
    objectives: ["Decline common nouns", "Conjugate verbs in present tense", "Apply vowel and consonant Sandhi", "Identify the main types of Samasa"],
    prerequisites: ["Sanskrit Alphabet & Pronunciation"],
    modules: [
      { title: "Basic grammar", lessons: [{ title: "Parts of speech in Sanskrit", min: 18, preview: true }, { title: "Noun declension: masculine -a stems", min: 28 }, { title: "Verb conjugation: present tense", min: 30 }] },
      { title: "Sandhi", lessons: [{ title: "Vowel Sandhi", min: 32 }, { title: "Consonant Sandhi", min: 30 }, { title: "Visarga Sandhi", min: 26 }] },
      { title: "Samasa", lessons: [{ title: "Tatpurusha and Karmadharaya", min: 28 }, { title: "Dvandva, Bahuvrihi and Avyayibhava", min: 30 }] },
    ],
  },
  {
    slug: "vedic-sanskrit-introduction",
    title: "Introduction to Vedic Sanskrit",
    titleSanskrit: "वैदिकसंस्कृतम्",
    subtitle: "How Vedic Sanskrit differs from Classical Sanskrit, with readings from the Samhitas.",
    category: "sanskrit-learning",
    level: "ADVANCED",
    access: "SUBSCRIPTION",
    instructor: "lakshmi-narayanan",
    tags: ["vedic sanskrit", "samhita", "vedic grammar", "svara"],
    objectives: ["Recognise Vedic forms", "Read accented Vedic texts", "Understand Padapatha"],
    modules: [
      { title: "Foundations", lessons: [{ title: "Vedic vs Classical Sanskrit", min: 22, preview: true }, { title: "Accent in Vedic Sanskrit", min: 26 }, { title: "Padapatha and Samhitapatha", min: 28 }] },
      { title: "Readings", lessons: [{ title: "Reading selected Rigveda hymns", min: 34 }, { title: "Reading the Taittiriya Upanishad", min: 32 }] },
    ],
  },
  {
    slug: "reading-shlokas",
    title: "Reading & Understanding Shlokas",
    titleSanskrit: "श्लोकपठनम्",
    subtitle: "A practical method to split, parse and understand any shloka on your own.",
    category: "sanskrit-learning",
    level: "INTERMEDIATE",
    access: "SUBSCRIPTION",
    instructor: "meenakshi-iyer",
    tags: ["shloka", "anvaya", "meter", "chandas", "reading"],
    objectives: ["Split Sandhi in verses", "Construct anvaya (prose order)", "Recognise common meters"],
    modules: [
      { title: "Method", lessons: [{ title: "The four-step method", min: 16, preview: true }, { title: "Splitting Sandhi in verses", min: 24 }, { title: "Anvaya: prose order", min: 26 }] },
      { title: "Practice", lessons: [{ title: "Anushtubh meter", min: 22 }, { title: "Guided practice with Gita verses", min: 34 }] },
    ],
  },
];

/** Short, well-known public-domain verses used to demonstrate the reading mode. Flagged as placeholders. */
export const GITA_VERSES: { ch: number; v: number; dev: string; iast: string; words: [string, string, string][] }[] = [
  {
    ch: 1,
    v: 1,
    dev: "धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः ।\nमामकाः पाण्डवाश्चैव किमकुर्वत सञ्जय ॥",
    iast: "dharmakṣetre kurukṣetre samavetā yuyutsavaḥ |\nmāmakāḥ pāṇḍavāś caiva kim akurvata sañjaya ||",
    words: [["धर्मक्षेत्रे", "dharma-kṣetre", "in the field of dharma"], ["कुरुक्षेत्रे", "kuru-kṣetre", "at Kurukshetra"], ["समवेताः", "samavetāḥ", "assembled"], ["युयुत्सवः", "yuyutsavaḥ", "desiring to fight"], ["सञ्जय", "sañjaya", "O Sanjaya"]],
  },
  {
    ch: 2,
    v: 20,
    dev: "न जायते म्रियते वा कदाचिन्\nनायं भूत्वा भविता वा न भूयः ।\nअजो नित्यः शाश्वतोऽयं पुराणो\nन हन्यते हन्यमाने शरीरे ॥",
    iast: "na jāyate mriyate vā kadācin\nnāyaṁ bhūtvā bhavitā vā na bhūyaḥ |\najo nityaḥ śāśvato 'yaṁ purāṇo\nna hanyate hanyamāne śarīre ||",
    words: [["न जायते", "na jāyate", "is not born"], ["म्रियते", "mriyate", "dies"], ["अजः", "ajaḥ", "unborn"], ["नित्यः", "nityaḥ", "eternal"], ["शरीरे", "śarīre", "the body"]],
  },
  {
    ch: 2,
    v: 47,
    dev: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥",
    iast: "karmaṇy evādhikāras te mā phaleṣu kadācana |\nmā karma-phala-hetur bhūr mā te saṅgo 'stv akarmaṇi ||",
    words: [["कर्मणि", "karmaṇi", "in action"], ["एव", "eva", "only"], ["अधिकारः", "adhikāraḥ", "right, entitlement"], ["फलेषु", "phaleṣu", "in the fruits"], ["कदाचन", "kadācana", "ever"], ["अकर्मणि", "akarmaṇi", "in inaction"]],
  },
  {
    ch: 4,
    v: 7,
    dev: "यदा यदा हि धर्मस्य ग्लानिर्भवति भारत ।\nअभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम् ॥",
    iast: "yadā yadā hi dharmasya glānir bhavati bhārata |\nabhyutthānam adharmasya tadātmānaṁ sṛjāmy aham ||",
    words: [["यदा यदा", "yadā yadā", "whenever"], ["धर्मस्य", "dharmasya", "of dharma"], ["ग्लानिः", "glāniḥ", "decline"], ["भारत", "bhārata", "O descendant of Bharata"]],
  },
  {
    ch: 18,
    v: 66,
    dev: "सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज ।\nअहं त्वा सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः ॥",
    iast: "sarva-dharmān parityajya mām ekaṁ śaraṇaṁ vraja |\nahaṁ tvā sarva-pāpebhyo mokṣayiṣyāmi mā śucaḥ ||",
    words: [["सर्वधर्मान्", "sarva-dharmān", "all dharmas"], ["परित्यज्य", "parityajya", "abandoning"], ["शरणम्", "śaraṇam", "refuge"], ["मा शुचः", "mā śucaḥ", "do not grieve"]],
  },
];

export const MANTRA_TEXTS = [
  {
    ref: "Gayatri Mantra",
    dev: "ॐ भूर्भुवः स्वः ।\nतत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि ।\nधियो यो नः प्रचोदयात् ॥",
    iast: "oṁ bhūr bhuvaḥ svaḥ |\ntat savitur vareṇyaṁ bhargo devasya dhīmahi |\ndhiyo yo naḥ pracodayāt ||",
    notes: "Demo pronunciation note: observe the visarga in “bhuvaḥ” and “svaḥ” as a soft echo of the preceding vowel; “vareṇyaṁ” is commonly taught with care on the retroflex ṇ.",
  },
  {
    ref: "Maha Mrityunjaya Mantra",
    dev: "ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम् ।\nउर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात् ॥",
    iast: "oṁ tryambakaṁ yajāmahe sugandhiṁ puṣṭi-vardhanam |\nurvārukam iva bandhanān mṛtyor mukṣīya mā 'mṛtāt ||",
    notes: "Demo pronunciation note: “tryambakaṁ” begins with the conjunct t-r-y; keep the ṛ in “mṛtyor” as a vowel, not “ri”.",
  },
];

export const RUDRAM_FIRST = {
  dev: "ॐ नमो भगवते रुद्राय ॥\nनमस्ते रुद्र मन्यव उतो त इषवे नमः ।\nनमस्ते अस्तु धन्वने बाहुभ्यामुत ते नमः ॥",
  iast: "oṁ namo bhagavate rudrāya ||\nnamas te rudra manyava uto ta iṣave namaḥ |\nnamas te astu dhanvane bāhubhyām uta te namaḥ ||",
};

export const FAQS = [
  { group: "General", q: "Do I need to know Sanskrit to join?", a: "No. Every lesson shows the Devanagari text alongside English transliteration, and our beginner courses teach the alphabet and pronunciation from scratch." },
  { group: "General", q: "How are the courses structured?", a: "Each course is divided into modules and short lessons. Chanting courses follow the traditional order: listen, repeat slowly, understand the meaning, then recite at natural pace." },
  { group: "Learning", q: "Can I learn at my own pace?", a: "Yes. The player remembers where you stopped, you can change playback speed, add bookmarks and notes, and pick up on any device." },
  { group: "Learning", q: "Will I get a certificate?", a: "Courses with certificates enabled issue a downloadable PDF certificate with a unique verification ID when you complete the required progress." },
  { group: "Membership", q: "What does the membership include?", a: "Membership gives access to all members-only courses and to every paid course marked as included in membership, for as long as your membership is active." },
  { group: "Membership", q: "Can I cancel my membership?", a: "Yes, anytime from Subscription & billing. You keep access until the end of the period you have paid for." },
  { group: "Payments", q: "Which payment methods are accepted?", a: "Payments are processed securely by Razorpay: UPI, cards, net banking and popular wallets. We never see or store your card details." },
  { group: "Payments", q: "Do you provide invoices?", a: "Yes. An invoice is generated for every successful payment and can be downloaded from Subscription & billing." },
];
