import { cn } from "@/lib/utils";

/**
 * Temple drawings. A nagara shikhara is built from one curve, repeated at several scales the way the stone towers are:
 * a tall central spire with smaller copies of itself leaning on its shoulders, an amalaka disc and a kalasha finial.
 */
const n = (v: number) => Number(v.toFixed(1));

function spirePath(cx: number, y: number, w: number, h: number) {
  const top = y - h * 0.8;
  const neck = w * 0.2;
  const side = (s: 1 | -1) => [n(cx + s * w), n(cx + s * w * 1.0), n(y - h * 0.38), n(cx + s * w * 0.62), n(y - h * 0.66), n(cx + s * neck), n(top)];
  const [lx, l1x, l1y, l2x, l2y, l3x, l3y] = side(-1) as number[];
  const [rx, r1x, r1y, r2x, r2y, r3x] = side(1) as number[];
  return `M${lx} ${n(y)}C${l1x} ${l1y} ${l2x} ${l2y} ${l3x} ${l3y}H${r3x}C${r2x} ${r2y} ${r1x} ${r1y} ${rx} ${n(y)}Z`;
}

type Tone = { fill: string; line: string; edge?: string };

function Crown({ cx, y, w, h, tone, flag }: { cx: number; y: number; w: number; h: number; tone: Tone; flag?: boolean }) {
  const top = y - h * 0.8;
  const r = w * 0.32;
  const ah = h * 0.045;
  return (
    <g>
      <rect x={n(cx - w * 0.13)} y={n(top - ah * 0.7)} width={n(w * 0.26)} height={n(ah)} fill={tone.fill} />
      <ellipse cx={n(cx)} cy={n(top - ah * 1.5)} rx={n(r)} ry={n(ah)} fill={tone.fill} />
      <path d={[-0.6, -0.2, 0.2, 0.6].map((k) => `M${n(cx + r * k)} ${n(top - ah * 2.2)}V${n(top - ah * 0.8)}`).join("")} stroke={tone.line} strokeWidth="1.2" fill="none" />
      <path d={`M${n(cx - w * 0.12)} ${n(top - ah * 2.4)}q${n(w * 0.12)} ${n(-h * 0.055)} ${n(w * 0.24)} 0z`} fill={tone.edge ?? tone.fill} />
      <path d={`M${n(cx - w * 0.03)} ${n(top - ah * 2.9)}L${n(cx)} ${n(y - h * 1.04)}L${n(cx + w * 0.03)} ${n(top - ah * 2.9)}z`} fill={tone.edge ?? tone.fill} />
      {flag ? <path d={`M${n(cx)} ${n(y - h * 1.03)}V${n(y - h * 1.17)}M${n(cx)} ${n(y - h * 1.17)}q${n(w * 0.22)} ${n(-h * 0.015)} ${n(w * 0.46)} ${n(h * 0.025)}q${n(-w * 0.2)} ${n(h * 0.01)} ${n(-w * 0.46)} ${n(h * 0.03)}z`} fill={tone.edge ?? tone.fill} stroke={tone.edge ?? tone.fill} strokeWidth="1.4" /> : null}
    </g>
  );
}

function Spire({ cx, y, w, h, tone, bands = 9, flag }: { cx: number; y: number; w: number; h: number; tone: Tone; bands?: number; flag?: boolean }) {
  // Half-width of the spire at height t (0 = base, 1 = neck), read off the same Bézier curve.
  const at = (t: number) => {
    const u = 1 - t;
    return w * (u * u * u + 3 * u * u * t * 1.0 + 3 * u * t * t * 0.62 + t * t * t * 0.2);
  };
  const yAt = (t: number) => {
    const u = 1 - t;
    return y - h * (3 * u * u * t * 0.38 + 3 * u * t * t * 0.66 + t * t * t * 0.8);
  };
  const steps = Array.from({ length: bands }, (_, i) => (i + 1) / (bands + 1));
  return (
    <g>
      <path d={spirePath(cx, y, w, h)} fill={tone.fill} />
      <path d={steps.map((t) => `M${n(cx - at(t) * 0.97)} ${n(yAt(t))}H${n(cx + at(t) * 0.97)}`).join("")} stroke={tone.line} strokeWidth="1.3" fill="none" />
      <path d={spirePath(cx, y, w * 0.62, h * 0.995)} fill="none" stroke={tone.line} strokeWidth="1.6" />
      <path d={spirePath(cx, y, w * 0.26, h * 0.99)} fill={tone.line} opacity=".55" />
      {tone.edge ? <path d={spirePath(cx, y, w, h).replace(/H.*$/, "")} fill="none" stroke={tone.edge} strokeWidth="2.4" strokeLinecap="round" /> : null}
      <Crown cx={cx} y={y} w={w} h={h} tone={tone} flag={flag} />
    </g>
  );
}

/** Pillared hall with a stepped pyramid roof. */
function Hall({ cx, y, w, h, tone }: { cx: number; y: number; w: number; h: number; tone: Tone }) {
  const wall = h * 0.42;
  const tiers = 5;
  const th = (h - wall) / (tiers + 1.4);
  const pillars = 5;
  return (
    <g>
      <rect x={n(cx - w)} y={n(y - wall)} width={n(w * 2)} height={n(wall)} fill={tone.line} />
      {Array.from({ length: pillars }, (_, i) => {
        const px = cx - w + (w * 2 * (i + 0.5)) / pillars;
        return <path key={i} d={`M${n(px - w * 0.075)} ${n(y)}V${n(y - wall)}h${n(w * 0.15)}V${n(y)}z`} fill={tone.fill} />;
      })}
      {Array.from({ length: tiers }, (_, i) => {
        const half = w * 1.12 * (1 - i / (tiers + 0.6));
        const ty = y - wall - th * i;
        return <path key={i} d={`M${n(cx - half)} ${n(ty)}l${n(w * 0.09)} ${n(-th * 0.96)}H${n(cx + half - w * 0.09)}l${n(w * 0.09)} ${n(th * 0.96)}z`} fill={tone.fill} stroke={tone.line} strokeWidth="1" />;
      })}
      <Crown cx={cx} y={y - wall - th * tiers + (w * 0.5 * 0.8)} w={w * 0.5} h={w * 0.5} tone={tone} />
    </g>
  );
}

function Shrine({ cx, y, w, h, tone, flag }: { cx: number; y: number; w: number; h: number; tone: Tone; flag?: boolean }) {
  const wall = h * 0.2;
  const s = y - wall;
  const sh = h - wall;
  return (
    <g>
      <rect x={n(cx - w * 1.28)} y={n(s)} width={n(w * 2.56)} height={n(wall)} fill={tone.fill} />
      <path d={`M${n(cx - w * 1.34)} ${n(s)}H${n(cx + w * 1.34)}M${n(cx - w * 1.28)} ${n(s + wall * 0.3)}H${n(cx + w * 1.28)}`} stroke={tone.line} strokeWidth="2" />
      <path d={`M${n(cx - w * 0.2)} ${n(y)}V${n(y - wall * 0.5)}q${n(w * 0.2)} ${n(-wall * 0.42)} ${n(w * 0.4)} 0V${n(y)}z`} fill={tone.edge ?? tone.line} />
      <Spire cx={cx - w * 0.98} y={s} w={w * 0.3} h={sh * 0.4} tone={tone} bands={4} />
      <Spire cx={cx + w * 0.98} y={s} w={w * 0.3} h={sh * 0.4} tone={tone} bands={4} />
      <Spire cx={cx} y={s} w={w} h={sh} tone={tone} bands={13} flag={flag} />
      <Spire cx={cx - w * 0.62} y={s} w={w * 0.42} h={sh * 0.6} tone={tone} bands={6} />
      <Spire cx={cx + w * 0.62} y={s} w={w * 0.42} h={sh * 0.6} tone={tone} bands={6} />
      <Spire cx={cx} y={s} w={w * 0.5} h={sh * 0.5} tone={tone} bands={6} />
    </g>
  );
}

/** The opening picture: a riverside temple against the rising sun, seen from across the water. */
export function TempleDawn({ className }: { className?: string }) {
  const far: Tone = { fill: "#c2590f", line: "#d06a1c" };
  const mid: Tone = { fill: "#8a2f12", line: "#9f3d15" };
  const near: Tone = { fill: "#4a1313", line: "#6b2016", edge: "#f3ac57" };
  const shore = 520;
  return (
    <svg viewBox="0 0 1440 620" preserveAspectRatio="xMidYMax slice" className={cn("block", className)} aria-hidden="true">
      <circle cx="940" cy="352" r="232" fill="#f9cd90" opacity=".16" />
      <circle cx="940" cy="352" r="176" fill="#f9cd90" opacity=".28" />
      <circle cx="940" cy="352" r="128" fill="#fde7c8" />
      <Shrine cx={262} y={shore} w={24} h={84} tone={far} />
      <Shrine cx={352} y={shore} w={27} h={94} tone={far} />
      <Hall cx={452} y={shore} w={36} h={64} tone={far} />
      <Shrine cx={1366} y={shore} w={54} h={196} tone={far} />
      <Hall cx={1262} y={shore} w={48} h={92} tone={far} />
      <Hall cx={170} y={shore} w={34} h={58} tone={far} />
      <Shrine cx={70} y={shore} w={34} h={124} tone={mid} />
      <Shrine cx={628} y={shore} w={58} h={214} tone={mid} />
      <Shrine cx={1196} y={shore} w={72} h={262} tone={mid} />
      <Hall cx={768} y={shore} w={76} h={158} tone={near} />
      <Shrine cx={948} y={shore} w={102} h={432} tone={near} flag />
      {/* ghat steps down to the river */}
      <path d={`M0 ${shore}H1440V552H0z`} fill="#3d0f10" />
      <path d="M0 528H1440M0 536H1440M0 544H1440" stroke="#5c1a16" strokeWidth="2" />
      <path d="M0 552H1440V620H0z" fill="#9c430f" />
      <path d="M812 552h264l40 68H772z" fill="#f3ac57" opacity=".8" />
      <path d="M0 566h560M720 562h470M1240 574h200M90 588h420M690 584h560M0 606h300M420 604h470M1010 608h430" stroke="#5c1a16" strokeWidth="3" strokeLinecap="round" opacity=".75" />
      <path d="M850 572h190M826 594h226M880 611h120" stroke="#fde7c8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** One-colour skyline for the footer and the sign-in pages. */
export function TempleSkyline({ className }: { className?: string }) {
  const t: Tone = { fill: "currentColor", line: "currentColor" };
  return (
    <svg viewBox="0 0 1200 120" preserveAspectRatio="xMidYMax slice" className={cn("block w-full", className)} aria-hidden="true">
      <Hall cx={120} y={120} w={34} h={48} tone={t} />
      <Shrine cx={210} y={120} w={22} h={76} tone={t} />
      <Shrine cx={300} y={120} w={16} h={52} tone={t} />
      <Shrine cx={470} y={120} w={20} h={66} tone={t} />
      <Hall cx={556} y={120} w={26} h={44} tone={t} />
      <Shrine cx={630} y={120} w={27} h={98} tone={t} />
      <Shrine cx={724} y={120} w={18} h={60} tone={t} />
      <Shrine cx={930} y={120} w={24} h={84} tone={t} />
      <Hall cx={1010} y={120} w={28} h={46} tone={t} />
      <Shrine cx={1100} y={120} w={16} h={54} tone={t} />
      <path d="M0 114H1200V120H0z" fill="currentColor" />
    </svg>
  );
}
