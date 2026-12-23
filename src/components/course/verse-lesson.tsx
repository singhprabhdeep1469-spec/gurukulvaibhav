/** One well-known verse, laid out the way a lesson presents it. Glosses are of single words, not a translation. */
const WORDS: [string, string, string][] = [
  ["कर्मणि", "karmaṇi", "in action"],
  ["एव", "eva", "only"],
  ["अधिकारः", "adhikāraḥ", "right, entitlement"],
  ["ते", "te", "your"],
  ["मा", "mā", "not"],
  ["फलेषु", "phaleṣu", "in the fruits"],
  ["कदाचन", "kadācana", "ever"],
];

export function VerseLesson() {
  return (
    <figure>
      <p lang="sa" className="sanskrit text-[1.7rem] leading-[1.9] text-maroon-800 sm:text-4xl sm:leading-[1.85] lg:text-[2.75rem] lg:leading-[1.8]">
        कर्मण्येवाधिकारस्ते<br className="sm:hidden" /> मा फलेषु कदाचन ।
      </p>
      <p className="sanskrit mt-3 text-lg italic text-saffron-700 sm:text-xl">karmaṇy evādhikāras te mā phaleṣu kadācana |</p>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-sand pt-7 sm:grid-cols-4">
        {WORDS.map(([dev, iast, en]) => (
          <div key={iast}>
            <dt><span lang="sa" className="sanskrit block text-2xl leading-snug text-charcoal">{dev}</span><span className="sanskrit block text-base italic leading-snug text-saffron-700">{iast}</span></dt>
            <dd className="text-base text-muted">{en}</dd>
          </div>
        ))}
      </dl>
      <figcaption className="mt-7 text-base text-muted">Bhagavad Gita 2.47, first line</figcaption>
    </figure>
  );
}
