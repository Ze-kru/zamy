import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import {
  CLASSES,
  EVOLUTION_LEVELS,
  MAX_LEVEL,
  clampLevel,
  computePlayerStats,
  getEvolutionTier,
  getNextEvolutionLevel,
  type ClassId,
} from "../game/classes.ts";

export interface ProfileCardInput {
  username: string;
  handle?: string;
  userId: string;
  classId: ClassId;
  level: number;
  startedAt: string;
  serialCode: string;
  avatarDataUri?: string | null;
  unlockedBadges?: string[];
}

const FONT_CANDIDATES = [
  path.resolve("assets/fonts/Geologica-Regular.ttf"),
  path.resolve("assets/fonts/Geologica-Medium.ttf"),
  path.resolve("assets/fonts/Geologica-Bold.ttf"),
  path.resolve("assets/fonts/MartianMono-Regular.ttf"),
  path.resolve("assets/fonts/MartianMono-Bold.ttf"),
  "C:\\Windows\\Fonts\\YuGothM.ttc",
  "C:\\Windows\\Fonts\\YuGothR.ttc",
  "C:\\Windows\\Fonts\\meiryo.ttc",
];

const FONT_FILES = FONT_CANDIDATES.filter((p) => fs.existsSync(p));
const spriteCache = new Map<string, string>();

function loadPixelAssetUri(relPath: string): string {
  const fullPath = path.resolve("assets", relPath);
  const cached = spriteCache.get(fullPath);
  if (cached) return cached;
  const buf = fs.readFileSync(fullPath);
  const uri = `data:image/png;base64,${buf.toString("base64")}`;
  spriteCache.set(fullPath, uri);
  return uri;
}

const CODE39_GLYPHS: Record<string, string> = {
  "0": "bwbWBwBwb", "1": "BwbWbwbwB", "2": "bwBWbwbwB", "3": "BwBWbwbwb",
  "4": "bwbWBwbwB", "5": "BwbWBwbwb", "6": "bwBWBwbwb", "7": "bwbWbwBwB",
  "8": "BwbWbwBwb", "9": "bwBWbwBwb", A: "BwbwbWbwB", B: "bwBwbWbwB",
  C: "BwBwbWbwb", D: "bwbwBWbwB", E: "BwbwBWbwb", F: "bwBwBWbwb",
  G: "bwbwbWBwB", H: "BwbwbWBwb", I: "bwBwbWBwb", J: "bwbwBWBwb",
  K: "BwbwbwbWB", L: "bwBwbwbWB", M: "BwBwbwbWb", N: "bwbwBwbWB",
  O: "BwbwBwbWb", P: "bwBwBwbWb", Q: "bwbwbwBWB", R: "BwbwbwBWb",
  S: "bwBwbwBWb", T: "bwbwBwBWb", U: "BWbwbwbwB", V: "bWBwbwbwB",
  W: "BWBwbwbwb", X: "bWbwBwbwB", Y: "BWbwBwbwb", Z: "bWBwBwbwb",
  "-": "bWbwbwBwB", ".": "BWbwbwBwb", " ": "bWBwbwBwb", "*": "bWbwBwBwb",
};

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, Math.max(1, maxChars - 1)) + "…";
}

function cutRectPath(x: number, y: number, w: number, h: number, cut: number): string {
  const c = Math.max(0, Math.min(cut, w / 2, h / 2));
  return [
    `M ${(x + c).toFixed(1)} ${y.toFixed(1)}`,
    `L ${(x + w - c).toFixed(1)} ${y.toFixed(1)}`,
    `L ${(x + w).toFixed(1)} ${(y + c).toFixed(1)}`,
    `L ${(x + w).toFixed(1)} ${(y + h - c).toFixed(1)}`,
    `L ${(x + w - c).toFixed(1)} ${(y + h).toFixed(1)}`,
    `L ${(x + c).toFixed(1)} ${(y + h).toFixed(1)}`,
    `L ${x.toFixed(1)} ${(y + h - c).toFixed(1)}`,
    `L ${x.toFixed(1)} ${(y + c).toFixed(1)}`,
    "Z",
  ].join(" ");
}

function renderCode39Bars(
  text: string,
  startX: number,
  startY: number,
  height: number,
  unit: number,
  fill: string
): string {
  const sanitized = text.toUpperCase().replace(/[^0-9A-Z.\- ]/g, "-");
  const coded = `*${sanitized}*`;
  const bars: string[] = [];
  let x = 0;

  for (let i = 0; i < coded.length; i++) {
    const glyph = CODE39_GLYPHS[coded[i]];
    if (!glyph) continue;
    for (let j = 0; j < glyph.length; j++) {
      const ch = glyph[j];
      const w = (ch === "B" || ch === "W" ? 3 : 1) * unit;
      if (ch === "b" || ch === "B") {
        bars.push(`<rect x="${(startX + x).toFixed(1)}" y="${startY}" width="${w.toFixed(1)}" height="${height}" fill="${fill}"/>`);
      }
      x += w;
    }
    x += unit;
  }

  return bars.join("");
}

function formatStartedDate(iso: string): { short: string; daysAgo: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { short: "Unknown", daysAgo: "0d" };
  }
  const short = date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const diffDays = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
  const daysAgo = diffDays === 0 ? "Today" : `${diffDays}d ago`;
  return { short, daysAgo };
}

function resolveBadgesForPlayer(level: number, explicit?: string[]): { file: string; label: string; unlocked: boolean }[] {
  const catalog = [
    { id: "first_oath", file: "first_oath_x3.png", label: "OATH", minLevel: 1 },
    { id: "awakened", file: "awakened_x3.png", label: "LV 20", minLevel: 20 },
    { id: "ascendant", file: "ascendant_x3.png", label: "LV 40", minLevel: 40 },
    { id: "sovereign", file: "sovereign_x3.png", label: "LV 60", minLevel: 60 },
    { id: "mythic", file: "mythic_x3.png", label: "LV 80", minLevel: 80 },
    { id: "apex_crown", file: "apex_crown_x3.png", label: "APEX", minLevel: 100 },
  ];

  return catalog.map((item) => ({
    file: item.file,
    label: item.label,
    unlocked: explicit ? explicit.includes(item.id) : level >= item.minLevel,
  }));
}

export function buildProfileCardSvg(input: ProfileCardInput): string {
  const level = clampLevel(input.level);
  const classDef = CLASSES[input.classId];
  const tier = getEvolutionTier(input.classId, level);
  const nextEvo = getNextEvolutionLevel(level);
  const stats = computePlayerStats(input.classId, level);
  const started = formatStartedDate(input.startedAt);

  // Load v5 128x128 pixel-art sprite for all 6 evolution tiers
  const heroUri = loadPixelAssetUri(`pixel_v5/${input.classId}_t${tier.tier}_x3.png`);
  const frameUri = loadPixelAssetUri(`pixel_v3/frames/tier_${tier.tier}_x4.png`);
  const emptyBadgeUri = loadPixelAssetUri("pixel_v3/badges/empty_x3.png");
  const badges = resolveBadgesForPlayer(level, input.unlockedBadges);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  // Minimal Dark Editorial + Ryoku Lithic Canvas
  const W = 1120;
  const H = 620;
  const bg = "#09080b";
  const surface = "#131116";
  const recessed = "#0e0c11";
  const hairline = "#2c2733";
  const fg = "#f0e8dc";
  const fg2 = "#b5aca0";
  const fg3 = "#736b64";

  const displayName = escapeXml(truncateText(input.username, 16));
  const handle = escapeXml(truncateText(input.handle || input.username.toLowerCase(), 22));
  const serial = escapeXml(input.serialCode.slice(0, 6).toUpperCase());
  const barcodeText = `DUN-${serial}`;

  // Subtle corner stitch ticks (Ryoku precision without clutter)
  const stitchTicks = `
    <g stroke="${tier.accent}" stroke-opacity="0.55" stroke-width="1.2">
      <line x1="28" y1="22" x2="40" y2="22"/><line x1="22" y1="28" x2="22" y2="40"/>
      <line x1="${W - 40}" y1="22" x2="${W - 28}" y2="22"/><line x1="${W - 22}" y1="28" x2="${W - 22}" y2="40"/>
      <line x1="28" y1="${H - 22}" x2="40" y2="${H - 22}"/><line x1="22" y1="${H - 40}" x2="22" y2="${H - 28}"/>
      <line x1="${W - 40}" y1="${H - 22}" x2="${W - 28}" y2="${H - 22}"/><line x1="${W - 22}" y1="${H - 40}" x2="${W - 22}" y2="${H - 28}"/>
    </g>
  `;

  // Avatar (Discord Profile Picture or clean fallback)
  const avatarSvg = input.avatarDataUri
    ? `
      <defs>
        <clipPath id="avatarClip">
          <path d="${cutRectPath(56, 56, 76, 76, 10)}"/>
        </clipPath>
      </defs>
      <image href="${input.avatarDataUri}" x="56" y="56" width="76" height="76" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)"/>
      <path d="${cutRectPath(56, 56, 76, 76, 10)}" fill="none" stroke="${tier.rim}" stroke-opacity="0.85" stroke-width="1.5"/>
    `
    : `
      <path d="${cutRectPath(56, 56, 76, 76, 10)}" fill="${recessed}" stroke="${hairline}" stroke-width="1.5"/>
      <circle cx="94" cy="86" r="11" fill="none" stroke="${fg3}" stroke-width="1.5"/>
      <path d="M76 116 C78 103, 110 103, 112 116" fill="none" stroke="${fg3}" stroke-width="1.5"/>
    `;

  // Minimal 3px Level Progress Bar + 6 diamond nodes
  const barX = 56;
  const barY = 186;
  const barW = 548;
  const fillW = Math.max(8, Math.round((level / MAX_LEVEL) * barW));
  const evoNodes = EVOLUTION_LEVELS.map((m, i) => {
    const nx = barX + Math.round(((m - 1) / (MAX_LEVEL - 1)) * barW);
    const active = level >= m;
    const align = i === 0 ? "start" : i === 5 ? "end" : "middle";
    return `
      <polygon points="${nx},${barY - 4} ${nx + 5},${barY + 1} ${nx},${barY + 6} ${nx - 5},${barY + 1}"
               fill="${active ? tier.accent : recessed}" stroke="${active ? tier.rim : hairline}" stroke-width="1.2"/>
      <text x="${nx}" y="${barY + 21}" text-anchor="${align}" font-family="Martian Mono" font-size="8.5" fill="${active ? fg2 : fg3}">${m}</text>
    `;
  }).join("");

  // Minimal Editorial Stat Strip (no heavy inner boxes — pure typography & clean hairlines)
  const primaryStatLabel = classDef.id === "mage" ? "INTELLECT" : classDef.id === "strength" ? "STRENGTH" : "DEXTERITY";
  const primaryStatVal = classDef.id === "mage" ? stats.int : classDef.id === "strength" ? stats.str : stats.dex;
  const topStats = [
    { label: primaryStatLabel, value: String(primaryStatVal), highlight: true },
    { label: "HEALTH", value: String(stats.hp), highlight: false },
    { label: "MANA", value: String(stats.mp), highlight: false },
    { label: "POWER", value: String(stats.power), highlight: true },
  ];
  const statGridSvg = topStats
    .map((s, idx) => {
      const sx = 56 + idx * 140;
      return `
        <g>
          ${idx > 0 ? `<line x1="${sx - 18}" y1="244" x2="${sx - 18}" y2="292" stroke="${hairline}" stroke-width="1"/>` : ""}
          <text x="${sx}" y="256" font-family="Martian Mono" font-size="9.5" fill="${fg3}" letter-spacing="1">${s.label}</text>
          <text x="${sx}" y="288" font-family="Geologica" font-weight="700" font-size="28" fill="${s.highlight ? tier.accent : fg}">${escapeXml(s.value)}</text>
        </g>
      `;
    })
    .join("");

  // Secondary attributes line
  const subStatsLine = `STR ${stats.str}   ·   DEX ${stats.dex}   ·   INT ${stats.int}   ·   AC ${stats.ac}   ·   EV ${stats.ev}`;

  // 6 Achievement Badge Slots (clean horizontal row at bottom-left)
  const slotSize = 72;
  const slotGap = 18;
  const badgeSlotsSvg = badges
    .map((badge, idx) => {
      const bx = 56 + idx * (slotSize + slotGap);
      const by = 436;
      const iconUri = badge.unlocked ? loadPixelAssetUri(`pixel_v3/badges/${badge.file}`) : emptyBadgeUri;
      return `
        <g>
          <path d="${cutRectPath(bx, by, slotSize, slotSize, 8)}" fill="${recessed}"
                stroke="${badge.unlocked ? tier.rim : hairline}" stroke-opacity="${badge.unlocked ? 0.78 : 0.75}" stroke-width="1.2"/>
          <image href="${iconUri}" x="${bx + 14}" y="${by + 10}" width="44" height="44" opacity="${badge.unlocked ? 1 : 0.45}"/>
          <text x="${bx + slotSize / 2}" y="${by + 64}" text-anchor="middle" font-family="Martian Mono" font-size="8"
                fill="${badge.unlocked ? fg2 : fg3}" letter-spacing="0.6">${escapeXml(badge.label)}</text>
        </g>
      `;
    })
    .join("");

  // Compact Code 39 Barcode in quiet footer
  const microBarcode = renderCode39Bars(barcodeText, 56, 558, 12, 0.9, fg3);

  // Right Showcase Card (407x533, exact 110:144 ratio)
  const cardW = 407;
  const cardH = 533;
  const cardX = 656;
  const cardY = 44;
  const heroSize = 384;
  const heroX = cardX + (cardW - heroSize) / 2;
  const heroY = cardY + 26;

  // Per-class foot & staff ground contacts in exact hero pixel coordinates (3x of 128x128)
  const footContacts =
    input.classId === "mage"
      ? [
          { cx: heroX + 55 * 3, cy: heroY + 113 * 3 - 1, rx: 19, ry: 5.5 }, // back boot
          { cx: heroX + 78 * 3, cy: heroY + 116 * 3 - 1, rx: 19, ry: 5.5 }, // front boot
          { cx: heroX + 46 * 3, cy: heroY + 111 * 3, rx: 8, ry: 3 },        // staff tip
        ]
      : input.classId === "strength"
      ? [
          { cx: heroX + 48 * 3, cy: heroY + 117 * 3 - 1, rx: 22, ry: 6 },   // front left boot
          { cx: heroX + 80 * 3, cy: heroY + 113 * 3 - 1, rx: 21, ry: 5.5 }, // back right boot
        ]
      : [
          { cx: heroX + 47 * 3, cy: heroY + 116 * 3 - 1, rx: 20, ry: 5.5 }, // front left boot
          { cx: heroX + 78 * 3, cy: heroY + 113 * 3 - 1, rx: 19, ry: 5.5 }, // back right boot
        ];

  const contactShadowsSvg = footContacts
    .map(
      (c) =>
        `<ellipse cx="${c.cx.toFixed(1)}" cy="${c.cy.toFixed(1)}" rx="${c.rx}" ry="${c.ry}" fill="#040307" opacity="0.92"/>`
    )
    .join("");

  // Radiating subtle sun-rays inside showcase (inspired by 1075656692262246424.jpg!)
  const rayCx = cardX + cardW / 2;
  const rayCy = cardY + 230;
  const rays: string[] = [];
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const x2 = rayCx + Math.cos(rad) * 280;
    const y2 = rayCy + Math.sin(rad) * 280;
    rays.push(`<line x1="${rayCx}" y1="${rayCy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${tier.accent}" stroke-opacity="0.065" stroke-width="1"/>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="showcaseGlow" cx="50%" cy="44%" r="52%">
      <stop offset="0%" stop-color="${tier.glow}" stop-opacity="0.34"/>
      <stop offset="65%" stop-color="${tier.glow}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${recessed}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="showcaseClip">
      <rect x="${cardX + 18}" y="${cardY + 20}" width="${cardW - 36}" height="${cardH - 40}"/>
    </clipPath>
  </defs>

  <!-- Outer Matte Ground -->
  <rect width="${W}" height="${H}" fill="${bg}"/>

  <!-- Single Minimal Chamfered Ryoku Card Surface -->
  <path d="${cutRectPath(16, 16, W - 32, H - 32, 16)}" fill="${surface}" stroke="${tier.rim}" stroke-opacity="0.45" stroke-width="1.2"/>
  ${stitchTicks}

  <!-- Left Column: Identity -->
  ${avatarSvg}
  <text x="150" y="76" font-family="Martian Mono" font-size="10" fill="${tier.accent}" letter-spacing="1.4">${escapeXml(classDef.name.toUpperCase())}  ·  TIER ${tier.tier} / 6  ·  LV ${level}</text>
  <text x="150" y="114" font-family="Geologica" font-weight="700" font-size="36" fill="${fg}">${displayName}</text>
  <text x="150" y="136" font-family="Martian Mono" font-size="11" fill="${fg2}">@${handle}  ·  Started ${escapeXml(started.short)} (${escapeXml(started.daysAgo)})</text>

  <!-- Minimal Level & Evolution Line -->
  <text x="56" y="172" font-family="Martian Mono" font-size="9.5" fill="${fg3}" letter-spacing="0.8">PROGRESSION</text>
  <text x="604" y="172" text-anchor="end" font-family="Martian Mono" font-size="9.5" fill="${fg2}">${nextEvo ? `NEXT EVOLUTION AT LV ${nextEvo}` : "APEX CAP · LEVEL 100"}</text>
  <rect x="${barX}" y="${barY}" width="${barW}" height="3" fill="${hairline}"/>
  <rect x="${barX}" y="${barY}" width="${fillW}" height="3" fill="${tier.accent}"/>
  ${evoNodes}

  <!-- Clean Editorial Stats -->
  <line x1="56" y1="226" x2="604" y2="226" stroke="${hairline}" stroke-width="1"/>
  ${statGridSvg}
  <text x="56" y="330" font-family="Martian Mono" font-size="10.5" fill="${fg2}" letter-spacing="0.6">${escapeXml(subStatsLine)}</text>
  <text x="56" y="362" font-family="Geologica" font-style="italic" font-size="13" fill="${fg3}">“${escapeXml(tier.motto)}”</text>
  <line x1="56" y1="384" x2="604" y2="384" stroke="${hairline}" stroke-width="1"/>

  <!-- 6 Achievement Badge Slots -->
  <text x="56" y="418" font-family="Martian Mono" font-size="9.5" fill="${fg2}" letter-spacing="1.2">ACHIEVEMENT BADGES</text>
  <text x="578" y="418" text-anchor="end" font-family="Martian Mono" font-size="9.5" fill="${tier.accent}">${unlockedCount} / 6 UNLOCKED</text>
  ${badgeSlotsSvg}

  <!-- Quiet Footer -->
  ${microBarcode}
  <text x="578" y="568" text-anchor="end" font-family="Martian Mono" font-size="9" fill="${fg3}" letter-spacing="1.2">NO. ${serial}  ·  DUNDOR</text>

  <!-- Right Column: Minimal Pixel-Art Character Showcase -->
  <rect x="${cardX + 16}" y="${cardY + 18}" width="${cardW - 32}" height="${cardH - 36}" fill="${recessed}"/>
  <g clip-path="url(#showcaseClip)">
    <rect x="${cardX + 18}" y="${cardY + 20}" width="${cardW - 36}" height="${cardH - 40}" fill="url(#showcaseGlow)"/>
    ${rays.join("")}
    <!-- Ground Horizon & Carved Stone Dais (eliminates hovering, anchors boots solidly) -->
    <rect x="${cardX + 18}" y="${cardY + 348}" width="${cardW - 36}" height="${cardH - 368}" fill="#0a080d" opacity="0.88"/>
    <line x1="${cardX + 18}" y1="${cardY + 348}" x2="${cardX + cardW - 18}" y2="${cardY + 348}" stroke="${hairline}" stroke-opacity="0.55" stroke-width="1"/>
    <!-- Perspective Beveled Dais Plinth -->
    <ellipse cx="${cardX + cardW / 2}" cy="${cardY + 378}" rx="124" ry="24" fill="#060509" stroke="#241f2c" stroke-width="1.2"/>
    <ellipse cx="${cardX + cardW / 2}" cy="${cardY + 368}" rx="124" ry="23" fill="#18151f" stroke="${tier.rim}" stroke-opacity="0.42" stroke-width="1.2"/>
    <ellipse cx="${cardX + cardW / 2}" cy="${cardY + 368}" rx="102" ry="16" fill="#14111a" stroke="${tier.accent}" stroke-opacity="0.24" stroke-width="1"/>
    <!-- Ambient stance shadow + exact sole-hugging contact shadows -->
    <ellipse cx="${cardX + cardW / 2}" cy="${cardY + 369}" rx="72" ry="11" fill="#06050a" opacity="0.58"/>
    ${contactShadowsSvg}
    <!-- 128x128 Pixel-Art Hero (exact 3x = 384x384 integer scale) -->
    <image href="${heroUri}" x="${heroX}" y="${heroY}" width="${heroSize}" height="${heroSize}" preserveAspectRatio="xMidYMid meet"/>
  </g>
  <!-- Minimal Pixel Gothic Filigree Frame -->
  <image href="${frameUri}" x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}"/>

  <!-- Showcase Bottom Class Title -->
  <text x="${cardX + cardW / 2}" y="${cardY + 462}" text-anchor="middle" font-family="Geologica" font-weight="700" font-size="18" fill="${fg}" letter-spacing="1.6">${escapeXml(tier.title.toUpperCase())}</text>
  <text x="${cardX + cardW / 2}" y="${cardY + 484}" text-anchor="middle" font-family="Martian Mono, Yu Gothic UI, Meiryo" font-size="10" fill="${tier.accent}" letter-spacing="1.4">${escapeXml(tier.metalName)}  ·  ${escapeXml(tier.gloss)}</text>
</svg>`;
}

export async function fetchAvatarDataUri(avatarUrl: string | null | undefined): Promise<string | null> {
  if (!avatarUrl) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(avatarUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "DiscordGameBot/1.0",
        Accept: "image/png,image/*;q=0.8",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/png";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${contentType};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export function renderProfileCardPng(input: ProfileCardInput): Buffer {
  const svg = buildProfileCardSvg(input);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1400 },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: "Geologica",
    },
  });
  return resvg.render().asPng();
}
