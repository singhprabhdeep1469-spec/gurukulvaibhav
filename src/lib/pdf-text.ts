/** Standard PDF fonts only cover WinAnsi; replace other characters so rendering never crashes. */
const MAP: Record<string, string> = { "→": "->", "←": "<-", "₹": "INR ", "ā": "a", "ī": "i", "ū": "u", "ṛ": "r", "ṝ": "r", "ḷ": "l", "ṃ": "m", "ṁ": "m", "ḥ": "h", "ṅ": "n", "ñ": "n", "ṭ": "t", "ḍ": "d", "ṇ": "n", "ś": "s", "ṣ": "s" };
export function pdfSafe(s: string) {
  return Array.from(s)
    .map((ch) => {
      if (MAP[ch]) return MAP[ch];
      const code = ch.codePointAt(0)!;
      if (code < 0x100 || "—–‘’“”•…€™".includes(ch)) return ch;
      const plain = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
      return plain.length && plain.codePointAt(0)! < 0x100 ? plain : "";
    })
    .join("");
}
