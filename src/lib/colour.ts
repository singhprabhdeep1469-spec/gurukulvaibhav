/** Text colour that stays readable on a stream's own colour (WCAG relative luminance). */
export function inkOn(hex: string | null | undefined): "light" | "dark" {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return "light";
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.3 ? "dark" : "light";
}
export const DEFAULT_ACCENT = "#7a1f1f";
