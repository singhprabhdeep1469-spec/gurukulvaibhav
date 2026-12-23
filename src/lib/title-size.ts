/**
 * Rough set width of a title, in ems of the display face. Sanskrit compounds cannot be broken, so a title is sized
 * to the box it stands in. Counted from the letters: a full letter, a half form before a virama, a vowel sign with its
 * own stem. Checked against the measured widths of all the starter titles, which it never falls more than 5% under.
 */
export function widthInEms(text: string): number {
  const chars = [...text];
  let w = 0;
  chars.forEach((c, i) => {
    if (/\s/.test(c)) w += 0.3;
    else if (/[ािीोौः]/.test(c)) w += 0.36;
    else if (/\p{Script=Devanagari}/u.test(c)) {
      if (/\p{L}/u.test(c)) w += chars[i + 1] === "्" && /\p{L}/u.test(chars[i + 2] ?? "") ? 0.42 : 0.8;
    } else if (/\p{M}/u.test(c)) return;
    else w += /[—–]/.test(c) ? 1 : 0.56;
  });
  return Math.max(1, w * 1.05);
}

/** Largest size up to `max` rem at which the title fits its container on one line (needs container-type: inline-size). */
export function fitTitle(text: string, max: number) {
  return `min(${max}rem, calc(98cqi / ${widthInEms(text).toFixed(2)}))`;
}
