export type ClassId = "mage" | "strength" | "dex";

export const MAX_LEVEL = 100;
export const EVOLUTION_LEVELS = [1, 20, 40, 60, 80, 100] as const;

export interface EvolutionTier {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  minLevel: number;
  maxLevel: number;
  rankLabel: string;
  metalName: string;
  title: string;
  gloss: string;
  motto: string;
  accent: string;
  rim: string;
  glow: string;
  stitch: string;
  swatches: [string, string, string, string, string];
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  shortTag: string;
  kanji: string;
  primaryStat: "INT" | "STR" | "DEX";
  secondaryStat: string;
  emojiKey: "mage_t1" | "strength_t1" | "dex_t1";
  description: string;
  dundorStyle: string;
  baseStats: {
    hp: number;
    mp: number;
    str: number;
    dex: number;
    int: number;
    ac: number;
    ev: number;
  };
  perLevel: {
    hp: number;
    mp: number;
    str: number;
    dex: number;
    int: number;
    ac: number;
    ev: number;
  };
  tiers: [
    EvolutionTier,
    EvolutionTier,
    EvolutionTier,
    EvolutionTier,
    EvolutionTier,
    EvolutionTier,
  ];
}

export interface ComputedStats {
  hp: number;
  mp: number;
  str: number;
  dex: number;
  int: number;
  ac: number;
  ev: number;
  power: number;
}

export const CLASSES: Record<ClassId, ClassDefinition> = {
  mage: {
    id: "mage",
    name: "Mage",
    shortTag: "ARCANE · INT",
    kanji: "魔",
    primaryStat: "INT",
    secondaryStat: "MP & Spell Power",
    emojiKey: "mage_t1",
    description:
      "Scholar of the Astral Spire. Scales Intelligence, Mana reserves, and devastating elemental sorcery.",
    dundorStyle: "INT / Spellcasting · Mystic Staves & Grimoires",
    baseStats: { hp: 85, mp: 60, str: 6, dex: 8, int: 16, ac: 3, ev: 8 },
    perLevel: { hp: 7.5, mp: 6.2, str: 0.25, dex: 0.4, int: 1.55, ac: 0.35, ev: 0.45 },
    tiers: [
      {
        tier: 1,
        minLevel: 1,
        maxLevel: 19,
        rankLabel: "TIER I · BASE",
        metalName: "ASH STONE",
        title: "Apprentice Arcanist",
        gloss: "見習い魔導",
        motto: "A single ember lit in the quiet dark.",
        accent: "#78a6ff",
        rim: "#6c7a96",
        glow: "#4d78cc",
        stitch: "#89a8d9",
        swatches: ["#141923", "#253047", "#4d78cc", "#78a6ff", "#dbe9ff"],
      },
      {
        tier: 2,
        minLevel: 20,
        maxLevel: 39,
        rankLabel: "TIER II · LV 20",
        metalName: "VERDIGRIS",
        title: "Runic Spellweaver",
        gloss: "紋章術師",
        motto: "Sigils stitched in ink and living ether.",
        accent: "#4fd1b5",
        rim: "#3ea690",
        glow: "#2b8a78",
        stitch: "#7ce8d0",
        swatches: ["#101d1b", "#1d3834", "#2b8a78", "#4fd1b5", "#d8fff6"],
      },
      {
        tier: 3,
        minLevel: 40,
        maxLevel: 59,
        rankLabel: "TIER III · LV 40",
        metalName: "LAPIS AZURE",
        title: "Astral Conjurer",
        gloss: "星霊術師",
        motto: "Rings of starlight answer the lifted staff.",
        accent: "#6ea8ff",
        rim: "#4d82eb",
        glow: "#365fd1",
        stitch: "#a2c5ff",
        swatches: ["#0f1526", "#1d294a", "#365fd1", "#6ea8ff", "#e6f0ff"],
      },
      {
        tier: 4,
        minLevel: 60,
        maxLevel: 79,
        rankLabel: "TIER IV · LV 60",
        metalName: "SOLAR GOLD",
        title: "Solar Archmage",
        gloss: "太陽大魔導",
        motto: "Law and fire bound beneath a golden halo.",
        accent: "#f0c25e",
        rim: "#d69c38",
        glow: "#b87a1d",
        stitch: "#ffe08a",
        swatches: ["#1c150c", "#382914", "#b87a1d", "#f0c25e", "#fff1c7"],
      },
      {
        tier: 5,
        minLevel: 80,
        maxLevel: 99,
        rankLabel: "TIER V · LV 80",
        metalName: "CRIMSON JASPER",
        title: "Crimson Voidcaster",
        gloss: "深淵魔導",
        motto: "Three grimoires open where the sky fractures.",
        accent: "#ff6b8b",
        rim: "#d93d64",
        glow: "#9e2044",
        stitch: "#ff9cb2",
        swatches: ["#1e0d14", "#3b1725", "#9e2044", "#ff6b8b", "#ffe0e8"],
      },
      {
        tier: 6,
        minLevel: 100,
        maxLevel: 100,
        rankLabel: "TIER VI · APEX 100",
        metalName: "PRISMATIC",
        title: "Celestial Magus",
        gloss: "天界賢者",
        motto: "Crowned in twin stars at the summit of arcane form.",
        accent: "#c59bff",
        rim: "#f2cb6b",
        glow: "#7f5af0",
        stitch: "#f5dc93",
        swatches: ["#151024", "#281f45", "#7f5af0", "#c59bff", "#f5dc93"],
      },
    ],
  },

  strength: {
    id: "strength",
    name: "Strength",
    shortTag: "VANGUARD · STR",
    kanji: "剛",
    primaryStat: "STR",
    secondaryStat: "AC & Heavy Arms",
    emojiKey: "strength_t1",
    description:
      "Ironclad frontline titan. Stacks Strength, Armor Class, and crushing two-handed weapons.",
    dundorStyle: "STR / Armor Build · Axes, Spears & Heavy Plate",
    baseStats: { hp: 120, mp: 20, str: 16, dex: 7, int: 6, ac: 10, ev: 4 },
    perLevel: { hp: 11.5, mp: 1.5, str: 1.6, dex: 0.35, int: 0.2, ac: 1.35, ev: 0.2 },
    tiers: [
      {
        tier: 1,
        minLevel: 1,
        maxLevel: 19,
        rankLabel: "TIER I · BASE",
        metalName: "RAW IRON",
        title: "Iron Squire",
        gloss: "鉄の従者",
        motto: "Unbroken steel holds the first gate.",
        accent: "#d18f5c",
        rim: "#8a7b70",
        glow: "#9e6238",
        stitch: "#cfa888",
        swatches: ["#171310", "#2e251e", "#9e6238", "#d18f5c", "#f2dfd0"],
      },
      {
        tier: 2,
        minLevel: 20,
        maxLevel: 39,
        rankLabel: "TIER II · LV 20",
        metalName: "TEMPERED JADE",
        title: "Vanguard Bastion",
        gloss: "前衛重装",
        motto: "A fortress strapped to shoulders of iron.",
        accent: "#6fc48d",
        rim: "#4b9666",
        glow: "#2f6e48",
        stitch: "#9ee0b5",
        swatches: ["#101a13", "#1e3325", "#2f6e48", "#6fc48d", "#dcf7e6"],
      },
      {
        tier: 3,
        minLevel: 40,
        maxLevel: 59,
        rankLabel: "TIER III · LV 40",
        metalName: "COBALT STEEL",
        title: "Colossus Breaker",
        gloss: "巨神砕き",
        motto: "Every blow splits shields and stone alike.",
        accent: "#6ba4ff",
        rim: "#4677cc",
        glow: "#2e5499",
        stitch: "#a3c6ff",
        swatches: ["#101624", "#1d2a42", "#2e5499", "#6ba4ff", "#e0ecff"],
      },
      {
        tier: 4,
        minLevel: 60,
        maxLevel: 79,
        rankLabel: "TIER IV · LV 60",
        metalName: "GILDED PLATE",
        title: "Gilded Warlord",
        gloss: "黄金覇王",
        motto: "Forged in sovereign gold, unyielding in battle.",
        accent: "#ebb752",
        rim: "#c98b2c",
        glow: "#9c6716",
        stitch: "#ffe099",
        swatches: ["#1c1509", "#362811", "#9c6716", "#ebb752", "#fff0c4"],
      },
      {
        tier: 5,
        minLevel: 80,
        maxLevel: 99,
        rankLabel: "TIER V · LV 80",
        metalName: "BLOOD IRON",
        title: "Crimson Juggernaut",
        gloss: "紅蓮巨兵",
        motto: "Armor stained in embers from a hundred sieges.",
        accent: "#ff6659",
        rim: "#cf3c30",
        glow: "#942118",
        stitch: "#ffa099",
        swatches: ["#1f0f0d", "#3d1b18", "#942118", "#ff6659", "#ffe0dd"],
      },
      {
        tier: 6,
        minLevel: 100,
        maxLevel: 100,
        rankLabel: "TIER VI · APEX 100",
        metalName: "ASHERITE APEX",
        title: "Titan of Ashenspire",
        gloss: "灰塔の巨人",
        motto: "An immortal citadel crowned in blazing halberds.",
        accent: "#ffae52",
        rim: "#f5d376",
        glow: "#d65a28",
        stitch: "#ffe8a3",
        swatches: ["#1c110d", "#382118", "#d65a28", "#ffae52", "#ffe8a3"],
      },
    ],
  },

  dex: {
    id: "dex",
    name: "Dex",
    shortTag: "SHADOW · DEX",
    kanji: "迅",
    primaryStat: "DEX",
    secondaryStat: "EV & Twin Blades",
    emojiKey: "dex_t1",
    description:
      "Razor-edged phantom duelist. Stacks Dexterity, Evasion, and lethal critical blades.",
    dundorStyle: "DEX / Evasion & Stab · Blades & Light Garb",
    baseStats: { hp: 92, mp: 32, str: 8, dex: 16, int: 8, ac: 4, ev: 14 },
    perLevel: { hp: 8.5, mp: 2.6, str: 0.45, dex: 1.6, int: 0.35, ac: 0.4, ev: 1.45 },
    tiers: [
      {
        tier: 1,
        minLevel: 1,
        maxLevel: 19,
        rankLabel: "TIER I · BASE",
        metalName: "SLATE SILK",
        title: "Shadow Initiate",
        gloss: "影の門下",
        motto: "Unseen steps leave only cold air behind.",
        accent: "#65d4b6",
        rim: "#548a7c",
        glow: "#36695b",
        stitch: "#96e3ce",
        swatches: ["#0f1715", "#1c2b27", "#36695b", "#65d4b6", "#d9fff5"],
      },
      {
        tier: 2,
        minLevel: 20,
        maxLevel: 39,
        rankLabel: "TIER II · LV 20",
        metalName: "WIND JADE",
        title: "Phantom Blade",
        gloss: "幻影剣士",
        motto: "Faster than the eye can follow the arc.",
        accent: "#4ce08a",
        rim: "#32ad66",
        glow: "#1f7d47",
        stitch: "#8df0b6",
        swatches: ["#0d1a12", "#173322", "#1f7d47", "#4ce08a", "#d6ffea"],
      },
      {
        tier: 3,
        minLevel: 40,
        maxLevel: 59,
        rankLabel: "TIER III · LV 40",
        metalName: "TEMPEST BLUE",
        title: "Gale Assassin",
        gloss: "疾風暗殺",
        motto: "Two crescent edges carved from stormwind.",
        accent: "#47c7ff",
        rim: "#2995cc",
        glow: "#1b6a99",
        stitch: "#94dfff",
        swatches: ["#0c161f", "#172b3d", "#1b6a99", "#47c7ff", "#dcf5ff"],
      },
      {
        tier: 4,
        minLevel: 60,
        maxLevel: 79,
        rankLabel: "TIER IV · LV 60",
        metalName: "MIRAGE GOLD",
        title: "Gilded Mirage",
        gloss: "黄金蜃気楼",
        motto: "Strike the shimmer, and you cut only light.",
        accent: "#f2c85b",
        rim: "#cca033",
        glow: "#967119",
        stitch: "#ffe396",
        swatches: ["#1a150b", "#332914", "#967119", "#f2c85b", "#fff2cc"],
      },
      {
        tier: 5,
        minLevel: 80,
        maxLevel: 99,
        rankLabel: "TIER V · LV 80",
        metalName: "BLOOD MOON",
        title: "Bloodmoon Stalker",
        gloss: "血月夜叉",
        motto: "Six blades orbit beneath a scarlet crescent.",
        accent: "#ff5c7a",
        rim: "#cc3352",
        glow: "#911c36",
        stitch: "#ff99ac",
        swatches: ["#1c0c11", "#381620", "#911c36", "#ff5c7a", "#ffdce4"],
      },
      {
        tier: 6,
        minLevel: 100,
        maxLevel: 100,
        rankLabel: "TIER VI · APEX 100",
        metalName: "ECLIPSE APEX",
        title: "Eclipse Sovereign",
        gloss: "蝕の君主",
        motto: "Where shadow and corona meet, nothing touches you.",
        accent: "#5ef2d6",
        rim: "#f5d376",
        glow: "#8a5cf6",
        stitch: "#aefae9",
        swatches: ["#0e121c", "#1d2538", "#8a5cf6", "#5ef2d6", "#f5d376"],
      },
    ],
  },
};

export const CLASS_LIST: ClassDefinition[] = [
  CLASSES.mage,
  CLASSES.strength,
  CLASSES.dex,
];

export function isClassId(value: string): value is ClassId {
  return value === "mage" || value === "strength" || value === "dex";
}

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
}

export function getEvolutionTier(classId: ClassId, level: number): EvolutionTier {
  const lvl = clampLevel(level);
  const tiers = CLASSES[classId].tiers;
  for (const tier of tiers) {
    if (lvl >= tier.minLevel && lvl <= tier.maxLevel) {
      return tier;
    }
  }
  return tiers[0];
}

export function getNextEvolutionLevel(level: number): number | null {
  const lvl = clampLevel(level);
  for (const milestone of EVOLUTION_LEVELS) {
    if (milestone > 1 && lvl < milestone) {
      return milestone;
    }
  }
  return null;
}

export function computePlayerStats(classId: ClassId, level: number): ComputedStats {
  const lvl = clampLevel(level);
  const def = CLASSES[classId];
  const steps = lvl - 1;
  const tierBonus = 1 + (getEvolutionTier(classId, lvl).tier - 1) * 0.08;

  const hp = Math.round((def.baseStats.hp + def.perLevel.hp * steps) * tierBonus);
  const mp = Math.round((def.baseStats.mp + def.perLevel.mp * steps) * tierBonus);
  const str = Math.round(def.baseStats.str + def.perLevel.str * steps);
  const dex = Math.round(def.baseStats.dex + def.perLevel.dex * steps);
  const int = Math.round(def.baseStats.int + def.perLevel.int * steps);
  const ac = Math.round((def.baseStats.ac + def.perLevel.ac * steps) * tierBonus);
  const ev = Math.round((def.baseStats.ev + def.perLevel.ev * steps) * tierBonus);

  const power = Math.round(hp * 0.35 + mp * 0.3 + (str + dex + int) * 3.2 + (ac + ev) * 2.4);

  return { hp, mp, str, dex, int, ac, ev, power };
}
