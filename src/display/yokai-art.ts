// Yokai drawings: (category, level, id prefix) -> SVG text.
// Typed port of docs/mock/yokai-art.js. Pure: no DOM, no network, no global state, no randomness.
// Level 1 = Banish now (scary), 2 = Banish soon (uneasy), 3 = Leave it be (calm, sleepy).
// Nothing from a review comment goes in: the only inputs are a category, a level and the id prefix.
import { MOST_URGENT_ALLOWED } from "../engine/rules.js";
import { URGENCIES } from "../engine/types.js";
import type { Category, Urgency } from "../engine/types.js";

const INK = "#1a1022";

/** A prefix is a lower-case letter followed by lower-case letters, digits and hyphens. */
const PREFIX_PATTERN = /^[a-z][a-z0-9-]*$/;

type SkinColours = readonly [string, string];

const SKIN: Readonly<Record<"calm" | "pale" | "sick", SkinColours>> = {
  calm: ["#fff6e8", "#f1dcc0"],
  pale: ["#eeeaf4", "#c9c3d8"],
  sick: ["#e8efd2", "#b9c493"],
};

/** Stroke attributes shared by outlines. */
const sw = (w = 3.5): string =>
  `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

function defs(p: string, skin: SkinColours): string {
  return `<defs>
      <radialGradient id="${p}skin" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="${skin[0]}"/><stop offset="1" stop-color="${skin[1]}"/></radialGradient>
      <linearGradient id="${p}shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
      <filter id="${p}blur"><feGaussianBlur stdDeviation="10"/></filter>
      <filter id="${p}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>`;
}

type Wisp = readonly [number, number, number];

const WISPS_SCARY: readonly Wisp[] = [[16, 40, 1.05], [184, 50, 0.9], [22, 150, 0.75], [180, 160, 0.8], [100, -8, 0.6]];
const WISPS_UNEASY: readonly Wisp[] = [[178, 44, 0.75], [22, 66, 0.6], [176, 150, 0.5]];

function wisps(level: Urgency, p: string): string {
  if (level === 3) return "";
  const col = level === 1 ? "#c2185b" : "#f5a623";
  const pos = level === 1 ? WISPS_SCARY : WISPS_UNEASY;
  return pos
    .map(
      ([x, y, k], i) =>
        `<g transform="translate(${x} ${y}) scale(${k})"><g class="wisp" style="animation-delay:${-i * 0.7}s" filter="url(#${p}glow)"><path d="M0 14 C-12 14 -12 -2 -4 -6 C-2 -12 4 -18 2 -26 C10 -18 12 -6 10 2 C12 8 8 14 0 14Z" fill="${col}" opacity=".85"/><circle cx="-2" cy="6" r="3" fill="${level === 1 ? "#ffb3c8" : "#fff"}" opacity=".9"/></g></g>`,
    )
    .join("");
}

const aura = (level: Urgency, p: string): string =>
  level === 1 ? `<ellipse cx="100" cy="112" rx="98" ry="100" fill="#000" opacity=".6" filter="url(#${p}blur)"/>` : "";
const ground = (w = 50): string => `<ellipse cx="100" cy="192" rx="${w}" ry="6" fill="#000" opacity=".4"/>`;
const zzz = (x: number, y: number): string =>
  `<text x="${x}" y="${y}" font-size="15" font-weight="700" fill="#9fb4d6" font-family="sans-serif">z</text><text x="${x + 10}" y="${y - 10}" font-size="11" font-weight="700" fill="#9fb4d6" font-family="sans-serif">z</text>`;
const sweat = (x: number, y: number): string =>
  `<text x="${x - 6}" y="${y + 14}" font-size="16" font-weight="800" fill="#f5b942" font-family="sans-serif">…</text>`;

/**
 * One eye with its brow. `mirrorBrow` flips the level 1 brow so the right eye frowns the other way.
 * The pupil group has the class `pu` so the page can move it.
 */
function eye(
  cx: number, cy: number, r: number, level: Urgency, p: string, look = 0, delay = 0, mirrorBrow = false,
): string {
  if (level === 3) return `<path d="M${cx - r} ${cy} q${r} ${r * 0.75} ${r * 2} 0" fill="none" ${sw(3)}/>`;
  if (level === 2) {
    const lx = cx + r * 0.3;
    return `<path d="M${cx - r} ${cy + 1} Q${cx} ${cy - r * 1.2} ${cx + r} ${cy - 2} Q${cx} ${cy + r * 1.05} ${cx - r} ${cy + 1}Z" fill="#fff8e0" ${sw(2.5)}/><g class="pu"><circle cx="${lx}" cy="${cy}" r="${r * 0.55}" fill="#d98a00"/><circle cx="${lx}" cy="${cy}" r="${r * 0.26}" fill="${INK}"/><circle cx="${lx - r * 0.2}" cy="${cy - r * 0.2}" r="${r * 0.13}" fill="#fff"/></g>`;
  }
  const brow = mirrorBrow
    ? `M${cx + r + 3} ${cy - r * 1.05} L${cx - r - 3} ${cy - r * 0.3}`
    : `M${cx - r - 3} ${cy - r * 1.05} L${cx + r + 3} ${cy - r * 0.3}`;
  return (
    `<ellipse cx="${cx}" cy="${cy + 2}" rx="${r * 1.35}" ry="${r * 1.3}" fill="#2a0d1e" opacity=".55"/>`
    + `<g class="yk-eye" style="animation-delay:${delay}s"><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 1.05}" fill="#f3e7c8" ${sw(2.5)}/>`
    + `<path d="M${cx - r + 1} ${cy - 2} l${r * 0.4} 1 l${r * 0.2} -2 M${cx + r - 1} ${cy + 2} l-${r * 0.4} -1 l-${r * 0.2} 3" stroke="#c4102a" stroke-width="1.1" fill="none"/>`
    + `<g class="pu"><circle cx="${cx + look}" cy="${cy + 1}" r="${r * 0.6}" fill="#ff1238" filter="url(#${p}glow)"/>`
    + `<ellipse cx="${cx + look}" cy="${cy + 1}" rx="${r * 0.13}" ry="${r * 0.5}" fill="#0a0006"/></g></g>`
    + `<path class="yk-brow" d="${brow}" ${sw(4)}/>`
  );
}

function eyes(x1: number, x2: number, y: number, r: number, level: Urgency, p: string, look = 0): string {
  if (level === 2) {
    // one brow is raised and worried, the other is lifted
    return (
      eye(x1, y, r, 2, p, look) + eye(x2, y, r, 2, p, look)
      + `<path d="M${x1 - r - 2} ${y - r * 1.25} L${x1 + r + 1} ${y - r * 0.75}" ${sw(3.2)}/><path d="M${x2 - r - 1} ${y - r * 1.5} Q${x2} ${y - r * 2.1} ${x2 + r + 2} ${y - r * 1.4}" fill="none" ${sw(3.2)}/>`
    );
  }
  if (level === 3) return eye(x1, y, r, 3, p, look) + eye(x2, y, r, 3, p, look);
  return eye(x1, y, r, 1, p, look) + eye(x2, y, r, 1, p, look, 0.15, true);
}

function grin(cx: number, cy: number, w: number): string {
  let teeth = `M${cx - w + 4} ${cy + 2}`;
  for (let x = cx - w + 4, i = 0; x < cx + w - 4; x += 4, i++) teeth += ` l2 ${i % 2 ? -6 : 7}`;
  return `<g class="yk-mouth"><path d="M${cx - w} ${cy} Q${cx} ${cy + w * 1.2} ${cx + w} ${cy} Q${cx} ${cy + w * 0.4} ${cx - w} ${cy}Z" fill="#12020a" ${sw(3)}/><path d="${teeth}" stroke="#f3eedc" stroke-width="2" fill="none"/></g>`;
}

const blush = (x1: number, x2: number, y: number): string =>
  `<ellipse cx="${x1}" cy="${y}" rx="6" ry="3.5" fill="#ff9fb6" opacity=".8"/><ellipse cx="${x2}" cy="${y}" rx="6" ry="3.5" fill="#ff9fb6" opacity=".8"/>`;
const smile = (cx: number, cy: number): string => `<path d="M${cx - 5} ${cy} q5 4 10 0" fill="none" ${sw(2.6)}/>`;
const oh = (cx: number, cy: number): string =>
  `<path d="M${cx - 12} ${cy - 4} Q${cx - 2} ${cy + 9} ${cx + 13} ${cy - 8}" fill="none" ${sw(2.8)}/><path d="M${cx - 12} ${cy - 4} l-3 -2 M${cx + 13} ${cy - 8} l3 -3" ${sw(2.4)}/><path d="M${cx + 3} ${cy + 1.2} l2.2 5.5 l2.2 -6.5z" fill="#fff" ${sw(1.4)}/>`;

type Drawer = (level: Urgency, p: string) => string;

// ---------------- 9 yokai ----------------
const DRAW: Readonly<Record<Category, Drawer>> = {
  // Mokumokuren
  "secret-exposure"(level, p) {
    let s = `<rect x="32" y="22" width="136" height="160" rx="18" fill="${level === 1 ? "#cfc3a2" : "#f1e6cc"}" ${sw(4)}/><rect x="32" y="22" width="136" height="160" rx="18" fill="url(#${p}shade)"/>`;
    if (level === 1) s += `<path d="M40 30 q20 40 6 80 q-6 30 10 60" stroke="#7a5a3a" stroke-width="10" opacity=".25" fill="none"/><path d="M150 28 q-14 50 4 90" stroke="#5a2a2a" stroke-width="8" opacity=".25" fill="none"/>`;
    s += `<path d="M32 76 H168 M32 128 H168 M77 22 V182 M123 22 V182" stroke="#8a6a46" stroke-width="5"/><rect x="32" y="22" width="136" height="160" rx="18" fill="none" ${sw(4)}/>`;
    if (level === 2) s += `<path d="M136 92 l7 -5 l5 8 l7 -3 l-3 10 l-12 2z" fill="${INK}"/>`;
    if (level === 1) s += `<path d="M128 84 l10 -8 l6 10 l10 -4 l-2 14 l8 6 l-14 6 l-4 10 l-10 -8 l-6 2z" fill="#07030a"/><path d="M36 168 l12 -10 l6 8 l10 -2 l-4 12 z" fill="#07030a"/><path class="yk-claw" d="M136 96 q4 14 0 26 M142 94 q8 14 4 28 M148 96 q10 10 8 24" stroke="#d6d3e6" stroke-width="5" stroke-linecap="round" fill="none"/>`;
    const spots: readonly (readonly [number, number])[] = [[55, 50], [100, 48], [146, 52], [54, 102], [146, 148], [100, 154], [56, 140], [145, 52]];
    const n = level === 3 ? 3 : level === 2 ? 5 : 8;
    spots.slice(0, n).forEach(([x, y], i) => {
      s += eye(x, y, level === 1 ? 12 : 11, level, p, i % 2 ? 2 : -2, i * 0.22);
    });
    s += level === 3 ? smile(100, 104) + zzz(150, 36) : level === 2 ? oh(100, 104) + sweat(176, 30) : grin(100, 96, 34);
    return s;
  },

  // Rokurokubi
  "no-timeout"(level, p) {
    const NECK: Readonly<Record<Urgency, number>> = { 3: 6, 2: 50, 1: 72 };
    const neck = NECK[level];
    const hx = level === 1 ? 128 : 100;
    const hy = 128 - neck;
    let s = ground();
    s += `<path d="M64 196 Q64 150 100 146 Q136 150 136 196Z" fill="#3e5a9a" ${sw()}/><path d="M64 196 Q64 150 100 146 Q136 150 136 196Z" fill="url(#${p}shade)"/>`;
    s += `<path d="M86 148 L100 170 L114 148" fill="#f6e7d0" ${sw(3)}/><path d="M68 176 H132" stroke="#f3c64f" stroke-width="7"/>`;
    if (neck > 10) {
      const d = `M100 150 C ${level === 1 ? 50 : 84} ${150 - neck * 0.35}, ${level === 1 ? 175 : 116} ${150 - neck * 0.7}, ${hx} ${hy + 28}`;
      s += `<path d="${d}" stroke="${INK}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="${d}" stroke="url(#${p}skin)" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    }
    s += `<circle cx="${hx}" cy="${hy + 4}" r="34" fill="url(#${p}skin)" ${sw()}/>`;
    s += `<path d="M${hx - 35} ${hy + 6} Q${hx - 36} ${hy - 34} ${hx} ${hy - 34} Q${hx + 36} ${hy - 34} ${hx + 35} ${hy + 6} Q${hx + 20} ${hy - 14} ${hx + 4} ${hy - 10} Q${hx - 12} ${hy - 16} ${hx - 35} ${hy + 6}Z" fill="#20182a" ${sw(3)}/>`;
    s += `<ellipse cx="${hx}" cy="${hy - 40}" rx="20" ry="13" fill="#20182a" ${sw(3)}/><path d="M${hx + 10} ${hy - 46} l22 -12" stroke="#e6b84a" stroke-width="3"/><circle cx="${hx + 33}" cy="${hy - 59}" r="5" fill="#ff7aa2" ${sw(2)}/>`;
    if (level === 1) s += `<path d="M${hx - 34} ${hy + 4} q-16 22 -8 48 M${hx - 28} ${hy - 4} q-22 18 -20 52 M${hx + 34} ${hy + 4} q14 24 4 50 M${hx + 26} ${hy - 6} q22 20 16 54" stroke="#20182a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += eyes(hx - 12, hx + 12, hy + 8, 8, level, p, level === 1 ? 2 : 0);
    if (level === 3) s += blush(hx - 22, hx + 22, hy + 22);
    s += level === 3
      ? smile(hx, hy + 24) + zzz(hx + 30, hy - 22)
      : level === 2
        ? oh(hx, hy + 26) + sweat(hx + 40, hy - 10)
        : grin(hx, hy + 18, 26) + `<path class="yk-tongue" d="M${hx + 4} ${hy + 36} q3 16 -6 24 q-4 4 -2 10" stroke="#b0123a" stroke-width="6" stroke-linecap="round" fill="none"/>`;
    return s;
  },

  // Zashiki-warashi, always gentle
  "harmless"(_level, p) {
    return ground(46) + `<path d="M60 192 Q60 140 100 136 Q140 140 140 192Z" fill="#d2405e" ${sw()}/><path d="M60 192 Q60 140 100 136 Q140 140 140 192Z" fill="url(#${p}shade)"/>
        <circle cx="78" cy="160" r="5" fill="#ffd6e0"/><circle cx="122" cy="172" r="5" fill="#ffd6e0"/><circle cx="104" cy="182" r="4" fill="#ffd6e0"/>
        <path d="M86 138 L100 158 L114 138" fill="#f6e7d0" ${sw(3)}/>
        <circle cx="100" cy="92" r="40" fill="url(#${p}skin)" ${sw()}/>
        <path d="M58 104 Q54 46 100 46 Q146 46 142 104 L132 104 L132 82 Q100 74 68 82 L68 104Z" fill="#20182a" ${sw(3)}/>
        <path d="M70 82 H130" stroke="#20182a" stroke-width="12"/>
        ${eyes(84, 116, 100, 9, 3, p)}${blush(72, 128, 112)}${smile(100, 116)}${zzz(140, 50)}
        <circle cx="152" cy="160" r="16" fill="#fff3f6" ${sw(3)}/><path d="M138 154 Q152 168 166 154 M140 168 Q152 150 164 168" stroke="#e05a7a" stroke-width="3" fill="none"/>
        <path d="M30 60 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4z" fill="#ffd6e8" opacity=".8"/>`;
  },

  // Nurarihyon: old man with a huge gourd head, slipping in uninvited
  "vulnerability"(level, p) {
    const lean = level === 1 ? 10 : 0;
    let s = ground(54);
    if (level === 1) s += `<path d="M150 40 V192 M150 40 H190 V192" stroke="#3a2a20" stroke-width="6" fill="#120a0e"/><path d="M150 40 L170 48 V184 L150 192Z" fill="#2a1c14" ${sw(2)}/>`;
    s += `<g transform="rotate(${lean} 100 150)">`;
    s += `<path d="M56 194 Q58 136 100 130 Q142 136 144 194Z" fill="#5b3b7a" ${sw()}/><path d="M56 194 Q58 136 100 130 Q142 136 144 194Z" fill="url(#${p}shade)"/>`;
    s += `<path d="M84 132 L100 160 L116 132" fill="#d9c7a8" ${sw(3)}/><path d="M100 160 V194" stroke="${INK}" stroke-width="2.5"/>`;
    // gourd-shaped bald head
    s += `<path d="M100 18 C132 18 140 52 132 72 C146 82 144 120 116 128 L84 128 C56 120 54 82 68 72 C60 52 68 18 100 18Z" fill="url(#${p}skin)" ${sw()}/>`;
    s += `<path d="M78 42 q6 -10 14 -12 M118 40 q-4 -8 -10 -10" stroke="#fff" stroke-opacity=".55" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M64 98 q-10 -4 -8 6 M136 98 q10 -4 8 6" fill="none" ${sw(2.5)}/>`;
    s += `<path d="M70 118 q30 18 60 0" stroke="#e9e4dc" stroke-width="8" fill="none" stroke-linecap="round"/>`; // beard
    s += eyes(86, 114, 96, 7, level, p, level === 2 ? 3 : 0);
    if (level === 3) s += blush(76, 124, 108);
    s += level === 3
      ? smile(100, 112) + `<rect x="122" y="140" width="18" height="16" rx="3" fill="#7fa89a" ${sw(2.5)}/><path d="M126 136 q2 -6 0 -10 M134 136 q2 -6 0 -10" stroke="#cfe6dd" stroke-width="2" fill="none"/>` + zzz(136, 32)
      : level === 2
        ? oh(100, 112) + `<path d="M118 112 l26 -10" stroke="#6b4a2a" stroke-width="4"/><rect x="142" y="96" width="10" height="7" rx="2" fill="#c9a05a" ${sw(2)}/>`
        : grin(100, 108, 24);
    s += `</g>`;
    return s;
  },

  // Amanojaku: contrary little oni
  "logic-bug"(level, p) {
    let s = ground(46);
    const skin = level === 1 ? "#b8322a" : "#e8775a";
    s += `<path d="M68 194 Q66 150 100 144 Q134 150 132 194Z" fill="#2f4a3a" ${sw()}/><path d="M76 150 L100 172 L124 150" fill="none" stroke="#e8c36a" stroke-width="5"/>`;
    s += `<circle cx="100" cy="96" r="42" fill="${skin}" ${sw()}/><circle cx="100" cy="96" r="42" fill="url(#${p}shade)"/>`;
    s += `<path d="M64 84 Q60 48 100 50 Q140 48 136 84 Q122 66 100 70 Q78 66 64 84Z" fill="#20182a" ${sw(3)}/>`;
    const horn = level === 1 ? "M92 52 L100 14 L108 52Z M66 66 L56 34 L78 58Z M134 66 L144 34 L122 58Z" : "M92 54 L100 30 L108 54Z";
    s += `<path d="${horn}" fill="#f3e6c4" ${sw(3)}/>`;
    if (level === 3) {
      s += eyes(84, 116, 98, 8, 3, p) + `<path d="M92 118 q8 -6 16 0" fill="none" ${sw(2.6)}/><path d="M72 160 Q100 146 128 160" stroke="${INK}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M72 160 Q100 146 128 160" stroke="${skin}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M76 150 Q100 166 124 150" stroke="${INK}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M76 150 Q100 166 124 150" stroke="${skin}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M140 82 q8 -4 10 4 q-6 2 -10 -4z" fill="#ffb3a0" ${sw(2)}/>` + zzz(138, 52);
    } else if (level === 2) {
      s += eyes(84, 116, 98, 8, 2, p, 3) + `<path d="M104 118 q5 10 -1 13" stroke="#ff5a7a" stroke-width="6" stroke-linecap="round" fill="none"/>` + oh(100, 116)
        + `<path d="M150 120 q8 -10 18 -4 M156 108 l6 -8" stroke="#f3e6c4" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    } else {
      s += eyes(84, 116, 96, 9, 1, p) + grin(100, 112, 24) + `<path class="yk-bolt" d="M150 150 l18 -30 l-8 2 l10 -18" stroke="#ffb020" stroke-width="4" fill="none" filter="url(#${p}glow)"/>`;
    }
    return s;
  },

  // Gaki: hungry ghost with a huge belly and an empty bowl
  "excessive-scraping"(level, p) {
    let s = ground(52);
    s += `<path d="M78 170 L70 194 M122 170 L130 194" ${sw(6)}/><path d="M78 170 L70 194 M122 170 L130 194" stroke="#d9d0b0" stroke-width="3"/>`;
    s += `<ellipse cx="100" cy="146" rx="${level === 1 ? 42 : 34}" ry="${level === 1 ? 34 : 28}" fill="url(#${p}skin)" ${sw()}/>`;
    s += `<path d="M86 150 q14 8 28 0" fill="none" ${sw(2)} stroke-opacity=".5"/>`;
    if (level === 1) s += `<g class="yk-arm-l"><path d="M70 132 Q46 140 40 104" ${sw(6)} fill="none"/><path d="M34 104 l-6 -8 M40 102 l0 -10 M46 104 l6 -8" ${sw(3)}/></g><g class="yk-arm-r"><path d="M130 132 Q154 140 160 104" ${sw(6)} fill="none"/><path d="M154 104 l-6 -8 M160 102 l0 -10 M166 104 l6 -8" ${sw(3)}/></g>`;
    if (level !== 1) s += `<path d="M58 140 Q66 168 84 172" ${sw(6)} fill="none"/><path d="M142 140 Q134 168 116 172" ${sw(6)} fill="none"/><path d="M74 168 Q100 196 126 168 Z" fill="#7a5a3a" ${sw(3)}/><path d="M78 170 H122" stroke="#c9a05a" stroke-width="2"/>`;
    s += `<circle cx="100" cy="74" r="38" fill="url(#${p}skin)" ${sw()}/>`;
    s += `<path d="M70 52 q6 -10 12 -6 M100 40 q2 -10 8 -8 M126 50 q6 -8 10 -2" fill="none" ${sw(2.5)}/>`;
    s += eyes(86, 114, 72, level === 1 ? 10 : 8, level, p);
    s += level === 3
      ? smile(100, 92) + zzz(138, 40)
      : level === 2
        ? oh(100, 94) + `<path d="M88 92 q-2 8 0 12" stroke="#8fd8ff" stroke-width="3" fill="none" stroke-linecap="round"/>`
        : `<ellipse cx="100" cy="98" rx="20" ry="16" fill="#12020a" ${sw(3)}/><path d="M84 92 l3 6 l3 -5 l3 6 l3 -5 l3 6 l3 -5 l3 6 l3 -5 l3 5" stroke="#f3eedc" stroke-width="2" fill="none"/>`;
    return s;
  },

  // Nurikabe: a stone wall that blocks the road (no face, no limbs)
  "performance"(level, p) {
    const HEIGHT: Readonly<Record<Urgency, number>> = { 3: 70, 2: 120, 1: 170 };
    const h = HEIGHT[level];
    const top = 192 - h;
    let s = `<path d="M10 192 L190 192" stroke="#3a3446" stroke-width="3"/><path d="M60 192 L84 150 M140 192 L116 150" stroke="#3a3446" stroke-width="2" stroke-dasharray="6 6"/>`;
    s += `<rect x="38" y="${top}" width="124" height="${h}" rx="10" fill="${level === 1 ? "#6e6a63" : "#9a958a"}" ${sw()}/><rect x="38" y="${top}" width="124" height="${h}" rx="10" fill="url(#${p}shade)"/>`;
    for (let y = top + 26, r = 0; y < 192; y += 26, r++) {
      s += `<path d="M40 ${y} H160" stroke="${INK}" stroke-width="2.2" opacity=".7"/>`;
      for (let x = 40 + (r % 2 ? 31 : 0) + 31; x < 160; x += 62) s += `<path d="M${x} ${y - 26} V${y}" stroke="${INK}" stroke-width="2.2" opacity=".7"/>`;
    }
    if (level === 3) s += `<path d="M44 ${top + 6} q20 -10 40 0 q16 -8 30 2 q18 -10 44 0" stroke="#5f8f5a" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="60" cy="186" r="5" fill="#ffd6e8"/><circle cx="140" cy="184" r="4" fill="#fff3a8"/>` + zzz(150, top - 6);
    if (level === 2) s += `<path d="M100 ${top + 4} l-6 20 l10 14 l-8 22" stroke="${INK}" stroke-width="3" fill="none"/>` + sweat(168, top + 10);
    if (level === 1) {
      s += `<path class="yk-crack" d="M100 ${top + 2} l-10 30 l16 22 l-14 34 l12 26 l-8 30 M60 ${top + 60} l18 12 l-4 20 M140 ${top + 40} l-16 16 l8 18" stroke="#ff2a3a" stroke-width="4" fill="none" filter="url(#${p}glow)"/>`
        + `<path d="M150 ${top} l18 -12 l-6 -2 l12 -10" stroke="#ff2a3a" stroke-width="3" fill="none" opacity=".7"/>`;
    }
    return s;
  },

  // Noppera-bo: faceless, holding a blank name tag
  "unclear-naming"(level, p) {
    let s = ground(46);
    s += `<path d="M62 194 Q62 142 100 138 Q138 142 138 194Z" fill="#4b5a6e" ${sw()}/><path d="M62 194 Q62 142 100 138 Q138 142 138 194Z" fill="url(#${p}shade)"/><path d="M86 140 L100 160 L114 140" fill="#e9e4dc" ${sw(3)}/>`;
    s += `<ellipse cx="100" cy="88" rx="38" ry="46" fill="url(#${p}skin)" ${sw()}/>`;
    s += `<path d="M62 80 Q58 36 100 38 Q142 36 138 80 Q132 56 100 54 Q68 56 62 80Z" fill="#20182a" ${sw(3)}/>`;
    s += `<path d="M78 70 q8 -6 16 -4" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    if (level === 2) s += sweat(146, 62) + `<text x="140" y="44" font-size="22" font-weight="800" fill="#e5e7eb" font-family="sans-serif">?</text>`;
    s += `<g transform="rotate(-8 100 166)"><rect x="70" y="150" width="60" height="30" rx="4" fill="#f3e6c4" ${sw(3)}/><path d="M100 150 l-8 -14 M100 150 l8 -14" ${sw(2)}/>`;
    s += level === 3
      ? `<path d="M80 166 H120" stroke="#b9ae90" stroke-width="2" stroke-dasharray="4 4"/>`
      : `<text x="100" y="172" text-anchor="middle" font-size="16" font-weight="800" fill="${INK}" font-family="monospace">x2_tmp</text>`;
    s += `</g>`;
    if (level === 3) s += zzz(140, 46);
    return s;
  },

  // Tsukumogami: an old umbrella that came alive
  "outdated-code"(level, p) {
    let s = ground(40);
    if (level === 3) {
      s += `<path d="M100 26 L84 150 Q100 160 116 150Z" fill="#c9784a" ${sw()}/><path d="M100 26 L84 150 Q100 160 116 150Z" fill="url(#${p}shade)"/>`;
      s += `<path d="M100 26 L96 150 M100 26 L106 150" ${sw(2)} opacity=".6"/><path d="M100 150 V188" ${sw(5)}/><path d="M100 150 V188" stroke="#d9c7a8" stroke-width="2.5"/>`;
      s += `<path d="M106 70 q8 4 4 10 M90 110 q-8 6 -2 10" stroke="#e9e4dc" stroke-opacity=".5" stroke-width="2" fill="none"/>`;
      s += `<path d="M118 40 L150 40 L150 74" stroke="#c9c3dd" stroke-opacity=".45" fill="none"/><path d="M118 40 L150 74 M134 40 L150 58 M118 52 q14 4 20 18" stroke="#c9c3dd" stroke-opacity=".45" fill="none"/>`;
      s += eyes(94, 106, 96, 4, 3, p) + zzz(120, 28);
      return s;
    }
    s += `<path d="M24 92 Q100 10 176 92 Q160 86 146 94 Q132 84 118 94 Q100 84 82 94 Q68 84 54 94 Q40 86 24 92Z" fill="#c9784a" ${sw()}/><path d="M24 92 Q100 10 176 92 Q160 86 146 94 Q132 84 118 94 Q100 84 82 94 Q68 84 54 94 Q40 86 24 92Z" fill="url(#${p}shade)"/>`;
    s += `<path d="M100 32 L54 92 M100 32 L82 92 M100 32 L118 92 M100 32 L146 92" ${sw(2)} opacity=".55"/><path d="M60 70 l-6 10 l8 2z M138 64 l8 8 l-8 4z" fill="#1a1022" opacity=".7"/>`;
    s += `<circle cx="100" cy="64" r="14" fill="#fff" ${sw(2.5)}/><circle cx="102" cy="66" r="8" fill="${INK}"/><circle cx="99" cy="62" r="3" fill="#fff"/>`;
    s += `<path d="M100 80 q14 4 8 22 q-4 -10 -8 -8" fill="#ff5a7a" ${sw(2.5)}/>`;
    s += `<path d="M100 94 V150" ${sw(5)}/><path d="M100 94 V150" stroke="#d9c7a8" stroke-width="2.5"/><path d="M100 150 l-10 30 l20 0" fill="#e8b46a" ${sw(3)}/>`;
    s += sweat(150, 30) + `<path d="M140 176 l10 -4 M146 186 l12 -2" stroke="#c9c3dd" stroke-width="2" opacity=".6"/>`;
    return s;
  },
};

/** Red glow behind the yokai and black drips in front of it, for level 1 only. */
function horror(level: Urgency, p: string): readonly [string, string] {
  if (level !== 1) return ["", ""];
  const back = `<defs><radialGradient id="${p}up" cx="50%" cy="100%" r="70%"><stop offset="0" stop-color="#ff1a2a" stop-opacity=".55"/><stop offset="1" stop-color="#ff1a2a" stop-opacity="0"/></radialGradient></defs><rect x="-20" y="60" width="240" height="160" fill="url(#${p}up)"/>`;
  const drips = `<path d="M-10 -12 H210 V-2 Q196 -2 194 14 Q192 26 188 14 Q186 0 170 -2 Q160 -2 158 30 Q156 44 152 30 Q150 2 134 -2 H96 Q86 -2 84 18 Q82 30 78 18 Q76 0 60 -2 Q46 -2 44 40 Q42 54 38 40 Q36 0 20 -2 Q8 -2 6 10 Q4 20 0 10 L-10 -2Z" fill="#05020a"/>`;
  return [back, drips];
}

/**
 * Draws one yokai as SVG text.
 *
 * Every id in the text is `idPrefix` followed by a fixed name, so two prefixes never share an id.
 * A level more urgent than the category can reach (engine table) is drawn at the most urgent reachable level.
 * Throws if `idPrefix` does not match /^[a-z][a-z0-9-]*$/ or `level` is not 1, 2 or 3.
 */
export function drawYokai(category: Category, level: Urgency, idPrefix: string): string {
  if (typeof idPrefix !== "string" || !PREFIX_PATTERN.test(idPrefix)) {
    throw new Error(`Invalid drawing id prefix: ${JSON.stringify(idPrefix)}`);
  }
  if (!URGENCIES.includes(level)) {
    throw new Error(`Invalid urgency level: ${String(level)}`);
  }
  const p = idPrefix;
  // A smaller number is more urgent, so the less urgent of the two numbers wins.
  const shown: Urgency = Math.max(level, MOST_URGENT_ALLOWED[category]) as Urgency;
  const skin = category === "excessive-scraping" && shown === 1 ? SKIN.sick : shown === 1 ? SKIN.pale : SKIN.calm;
  const body = DRAW[category](shown, p);
  const [back, front] = horror(shown, p);
  const shadow = shown === 2
    ? `<defs><filter id="${p}sil"><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/><feGaussianBlur stdDeviation="1.5"/></filter></defs><g filter="url(#${p}sil)" opacity=".55" transform="translate(124 196) scale(1.45 1.35) skewX(-14) translate(-100 -196)">${body}</g>`
    : "";
  const big = shown === 1
    ? `<g transform="translate(100 112) scale(1.12) translate(-100 -112)"><g class="yk-body">${body}</g></g>`
    : body;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" overflow="visible">${defs(p, skin)}${back}${shadow}${aura(shown, p)}${wisps(shown, p)}${big}${front}</svg>`;
}
