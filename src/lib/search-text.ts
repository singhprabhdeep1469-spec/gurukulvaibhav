/** Pure helpers shared by the app and scripts (no server-only imports). */
export function normalizeForSearch(...parts: (string | null | undefined)[]) {
  const raw = parts.filter(Boolean).join(" ").toLowerCase();
  // Also index a diacritic-free copy so "sukta" matches "sūkta".
  const plain = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  return (plain === raw ? raw : `${raw} ${plain}`).replace(/\s+/g, " ").slice(0, 20000);
}
