export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: { h: string; p: string }[] }) {
  return (
    <div className="container-page max-w-3xl py-16">
      <h1 className="font-display text-5xl font-semibold text-maroon-800">{title}</h1>
      <p className="mt-2 text-sm text-muted">{updated}</p>
      <div className="prose-gurukul mt-10">
        {sections.map((s) => (
          <section key={s.h}><h2>{s.h}</h2><p>{s.p}</p></section>
        ))}
      </div>
    </div>
  );
}
