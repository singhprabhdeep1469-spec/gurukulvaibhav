/**
 * Background for the starter courses: where each text comes from and what it is. Shown on a course page only while
 * the course's own description still repeats its subtitle, so anything written in Admin → Courses takes its place.
 * These are notes about the texts, not translations of them.
 */
export type CourseNote = { source?: string; about: string[] };

export const COURSE_NOTES: Record<string, CourseNote> = {
  "vedic-chanting-fundamentals": {
    about: [
      "The Vedas were handed down by ear long before they were written. Every syllable has a fixed pitch and length, and a student learns both from a teacher before reading a line.",
      "This course starts at that point: the sounds of Sanskrit, the three svaras, how the marks above and below the letters show them, and the first Shanti mantras to practise on.",
    ],
  },
  "sri-rudram-namakam": {
    source: "Taittiriya Samhita 4.5, Krishna Yajurveda",
    about: [
      "The Namakam is the first part of Sri Rudram. Its eleven anuvakas salute Rudra in every form and place, and the word namaḥ returns through most of them.",
      "It is chanted in daily worship and in Rudrabhisheka. The course takes one anuvaka at a time, so that svara and meaning settle before the next begins.",
    ],
  },
  "sri-rudram-chamakam": {
    source: "Taittiriya Samhita 4.7, Krishna Yajurveda",
    about: [
      "The Chamakam follows the Namakam and also has eleven anuvakas. It takes its name from the refrain ca me, “and for me”, as it asks for everything that sustains a life, from food and strength to understanding.",
      "It is best studied after the Namakam, since the two are chanted together.",
    ],
  },
  "laghu-nyasam": {
    about: [
      "Nyasa means placing. In the Laghu Nyasam the reciter calls the deities to their places in the body, as a preparation for chanting Sri Rudram.",
      "It is short, and it is usually learned alongside the Namakam and Chamakam.",
    ],
  },
  "maha-nyasam": {
    about: [
      "The Maha Nyasam is the longer preparation recited before the great forms of Rudra worship. It brings together mantras from several parts of the Veda in a set order.",
      "It suits students who already chant Sri Rudram with steady svara.",
    ],
  },
  "purusha-suktam": {
    source: "Rigveda 10.90, also found in the other Vedas",
    about: ["The Purusha Suktam praises the cosmic Person from whom the worlds, the seasons and the Vedas themselves come forth. It is among the most widely chanted of the suktas, in temples and at home."],
  },
  "sri-suktam": {
    source: "Khila hymns of the Rigveda",
    about: ["The Sri Suktam is a hymn to Sri, the goddess Lakshmi, as radiance, nourishment and abundance. It is recited in the worship of Lakshmi."],
  },
  "narayana-suktam": {
    source: "Taittiriya Aranyaka, book 10 (Mahanarayana Upanishad)",
    about: ["The Narayana Suktam describes Narayana as the ground of all that is, seen and heard, within and without, and turns to meditation on the light in the heart."],
  },
  "durga-suktam": {
    source: "Taittiriya Aranyaka, book 10 (Mahanarayana Upanishad)",
    about: ["The Durga Suktam opens with a verse to Agni, Jātavedas, and asks to be carried across every difficulty as a boat crosses a river. It is recited in the worship of Durga."],
  },
  "medha-suktam": {
    source: "Taittiriya Aranyaka, book 10 (Mahanarayana Upanishad)",
    about: ["Medha is the power to understand and to remember. This short sukta prays for it, so it has a natural place at the start of any study."],
  },
  "mantra-pushpam": {
    source: "Taittiriya Aranyaka, Krishna Yajurveda",
    about: ["The Mantra Pushpam is chanted at the close of worship, when flowers are offered. Its best-known passage, on the waters and their flower, is usually recited together by everyone present."],
  },
  "vedic-sandhyavandanam": {
    about: [
      "Sandhyavandanam is the daily worship at the meeting points of the day: dawn, midday and dusk. The Gayatri is at its centre.",
      "The details differ between Vedas and family traditions. The course teaches each step and its reason, so that you can follow your own family’s practice with understanding.",
    ],
  },
  "vishnu-sahasranamam": {
    source: "Anushasana Parva, Mahabharata",
    about: ["Lying on the field at Kurukshetra, Bhishma answers Yudhishthira’s questions by reciting the thousand names of Vishnu. The names are set in verse, and learning to divide them correctly is half of learning to recite them well."],
  },
  "lalitha-sahasranamam": {
    source: "Brahmanda Purana",
    about: ["The thousand names of the goddess Lalitha are given in a dialogue between Hayagriva and the sage Agastya. The recitation runs through the whole hymn without repeating a name."],
  },
  "soundarya-lahari": {
    source: "Traditionally attributed to Adi Shankaracharya",
    about: ["The “wave of beauty” is a hymn of about a hundred verses to the Devi. The opening verses are known as Ananda Lahari, and the rest describe her form from crown to feet. The long shikhariṇī metre makes it rewarding to learn slowly."],
  },
  "kanakadhara-stotram": {
    source: "Traditionally attributed to Adi Shankaracharya",
    about: ["Tradition tells that Shankara, moved by a poor woman who had only one fruit to give him, sang this hymn to Lakshmi, and a shower of gold followed. The name means “stream of gold”."],
  },
  "aditya-hridayam": {
    source: "Yuddha Kanda, Valmiki Ramayana",
    about: ["On the battlefield, tired and facing Ravana, Rama is taught this hymn to the Sun by the sage Agastya. It is recited at sunrise, for steadiness and courage."],
  },
  "shiva-tandava-stotram": {
    source: "Traditionally attributed to Ravana",
    about: ["This hymn to the dancing Shiva is loved for its sound. Its driving rhythm and long compounds make it hard to begin, and very satisfying once the words are split and understood."],
  },
  "mahishasura-mardini-stotram": {
    about: ["Known by its opening words, Ayi Giri Nandini, this hymn praises Durga, who defeated the buffalo demon Mahishasura. Every verse ends on the same refrain, so it is a good hymn to learn in a group."],
  },
  "subrahmanya-bhujangam": {
    source: "Traditionally attributed to Adi Shankaracharya",
    about: ["A hymn to Subrahmanya, linked by tradition with the shrine at Tiruchendur. It is set in bhujaṅga-prayāta, a metre said to move like a snake, which gives the hymn its name."],
  },
  "bhaja-govindam": {
    source: "Traditionally attributed to Adi Shankaracharya",
    about: ["Also called Moha Mudgara, these verses tell the listener plainly to seek Govinda while there is time. The Sanskrit is simple, so it is a good first stotram for anyone learning the language."],
  },
  "hanuman-chalisa": {
    source: "Tulsidas, in Awadhi",
    about: ["Forty verses in praise of Hanuman, with opening and closing couplets. They are written in Awadhi and not in Sanskrit, and known by heart in homes across India. The course goes through the words one by one, so that a familiar prayer is also an understood one."],
  },
  "complete-bhagavad-gita": {
    source: "Bhishma Parva, Mahabharata",
    about: [
      "Eighteen chapters and seven hundred verses, spoken by Krishna to Arjuna between two armies. This course is planned to go through all of them in order.",
      "Each chapter has an overview, the shlokas with recitation and meaning, and a closing reflection on living what the chapter teaches.",
    ],
  },
  "gita-chapter-12-bhakti-yoga": {
    source: "Bhagavad Gita, chapter 12",
    about: ["Arjuna asks who knows yoga best, and Krishna answers with the way of devotion and the qualities of one who is dear to him. At twenty verses it is one of the shortest chapters, and often the first that people learn by heart."],
  },
  "essential-mantras": {
    source: "Includes the Gayatri (Rigveda 3.62.10) and the Maha Mrityunjaya (Rigveda 7.59.12)",
    about: ["Five mantras that are widely known and seldom explained. For each one: where it comes from, how each syllable is pronounced, what the words mean, and what tradition says about japa."],
  },
  "deity-mantras": {
    about: ["Mantras to Ganapati, Devi, Vishnu and Shiva, each with its source and setting. It follows on from Essential Mantras, once your pronunciation is steady."],
  },
  "sanskrit-alphabet-pronunciation": {
    about: ["The Sanskrit alphabet is arranged by where in the mouth each sound is made. Learn it in that order, and reading and pronunciation come together. By the end you will read a simple shloka in Devanagari on your own."],
  },
  "sanskrit-grammar-foundations": {
    about: ["Endings carry the meaning in Sanskrit, and words join when they meet. This course covers the nouns, the verbs, sandhi and samāsa that you need to start taking a verse apart yourself."],
  },
  "vedic-sanskrit-introduction": {
    about: ["The language of the Samhitas is older than classical Sanskrit. It keeps accents, verb forms and word order that later texts lost. This course is for students who read classical Sanskrit and want to approach the Vedas in their own language."],
  },
  "reading-shlokas": {
    about: ["A repeatable way to read any shloka: split the sandhi, find the verb, put the words in prose order, then read it again in metre. You practise it on verses from the Gita."],
  },
};
