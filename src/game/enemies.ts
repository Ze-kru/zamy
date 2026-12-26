import fs from "node:fs";
import path from "node:path";
import type { MapLocationNode } from "./worldMap.ts";

export type DamageElement = "physical" | "fire" | "cold" | "poison" | "electric" | "evil" | "acid" | "astral";

export interface EnemyTemplate {
  id: string;
  name: string;
  element: DamageElement;
  isBoss: boolean;
}

export interface EncounterPack {
  monsters: EnemyTemplate[];
  boss: EnemyTemplate;
}

/**
 * Main Descent (D1–D10) uses 5 paired floor brackets (4 unique assets per pair = 20 assets total),
 * so paired floors share the same 3 monsters & boss scaled up in strength, while UC and every
 * Special Branch (S, V, F, C, W) feature distinct unique enemies & Soul Core guardians.
 */
const PAIR_D1_D2: EncounterPack = {
  monsters: [
    { id: "plague_rat", name: "Plague Rat", element: "physical", isBoss: false },
    { id: "cave_bat", name: "Cave Bat", element: "physical", isBoss: false },
    { id: "venom_viper", name: "Venom Viper", element: "poison", isBoss: false },
  ],
  boss: { id: "mud_golem", name: "Mud Golem", element: "physical", isBoss: true },
};

const PAIR_D3_D4: EncounterPack = {
  monsters: [
    { id: "spore_toad", name: "Spore Toad", element: "poison", isBoss: false },
    { id: "cave_spider", name: "Cave Spider", element: "poison", isBoss: false },
    { id: "chitin_beetle", name: "Chitin Beetle", element: "physical", isBoss: false },
  ],
  boss: { id: "sandmadillo", name: "Sandmadillo", element: "physical", isBoss: true },
};

const PAIR_D5_D6: EncounterPack = {
  monsters: [
    { id: "goblin_raider", name: "Goblin Raider", element: "physical", isBoss: false },
    { id: "iron_troll", name: "Iron Troll", element: "physical", isBoss: false },
    { id: "restless_spirit", name: "Restless Spirit", element: "evil", isBoss: false },
  ],
  boss: { id: "orc_warlord", name: "Orc Warlord", element: "physical", isBoss: true },
};

const PAIR_D7_D8: EncounterPack = {
  monsters: [
    { id: "bone_ogre", name: "Bone Ogre", element: "physical", isBoss: false },
    { id: "night_siren", name: "Night Siren", element: "evil", isBoss: false },
    { id: "dusk_werecat", name: "Dusk Werecat", element: "physical", isBoss: false },
  ],
  boss: { id: "duskveil_vampire", name: "Duskveil Vampire", element: "evil", isBoss: true },
};

const PAIR_D9_D10: EncounterPack = {
  monsters: [
    { id: "dread_wraith", name: "Dread Wraith", element: "evil", isBoss: false },
    { id: "tomb_tarantula", name: "Tomb Tarantula", element: "poison", isBoss: false },
    { id: "dark_necromancer", name: "Dark Necromancer", element: "evil", isBoss: false },
  ],
  boss: { id: "grim_reaper", name: "Grim Reaper", element: "evil", isBoss: true },
};

const BRANCH_MIRE: EncounterPack = {
  monsters: [
    { id: "bile_slime", name: "Bile Slime", element: "acid", isBoss: false },
    { id: "venom_scorpion", name: "Venom Scorpion", element: "poison", isBoss: false },
    { id: "bog_basilisk", name: "Bog Basilisk", element: "acid", isBoss: false },
  ],
  boss: { id: "hydra", name: "Venom Hydra", element: "poison", isBoss: true },
};

const BRANCH_CINDER: EncounterPack = {
  monsters: [
    { id: "obsidian_golem", name: "Obsidian Golem", element: "fire", isBoss: false },
    { id: "ember_phoenix", name: "Ember Phoenix", element: "fire", isBoss: false },
    { id: "cinder_tortoise", name: "Cinder Tortoise", element: "fire", isBoss: false },
  ],
  boss: { id: "lava_kraken", name: "Lava Kraken", element: "fire", isBoss: true },
};

const BRANCH_RIME: EncounterPack = {
  monsters: [
    { id: "frost_tiger", name: "Frost Tiger", element: "cold", isBoss: false },
    { id: "rime_nymph", name: "Rime Nymph", element: "cold", isBoss: false },
    { id: "glacial_mammoth", name: "Glacial Mammoth", element: "cold", isBoss: false },
  ],
  boss: { id: "frozen_wyrm", name: "Frozen Wyrm", element: "cold", isBoss: true },
};

const BRANCH_BLIGHT: EncounterPack = {
  monsters: [
    { id: "blightkin_mage", name: "Blightkin Spore-Mage", element: "poison", isBoss: false },
    { id: "blightkin_zealot", name: "Blightkin Zealot", element: "evil", isBoss: false },
  ],
  boss: { id: "blightking_grenga", name: "The Blightking", element: "poison", isBoss: true },
};

const BRANCH_STORMSPIRE: EncounterPack = {
  monsters: [
    { id: "lightning_hound", name: "Lightning Hound", element: "electric", isBoss: false },
    { id: "volt_stingray", name: "Volt Stingray", element: "electric", isBoss: false },
    { id: "tempest_wizard", name: "Tempest Wizard", element: "electric", isBoss: false },
  ],
  boss: { id: "electro_dragon", name: "Electro Dragon", element: "electric", isBoss: true },
};

export const ZONE_ENCOUNTERS: Record<string, EncounterPack> = {
  // Paired Main Descent Brackets (D1-D2, D3-D4, D5-D6, D7-D8, D9-D10)
  D1: PAIR_D1_D2,
  D2: PAIR_D1_D2,
  D3: PAIR_D3_D4,
  D4: PAIR_D3_D4,
  D5: PAIR_D5_D6,
  D6: PAIR_D5_D6,
  D7: PAIR_D7_D8,
  D8: PAIR_D7_D8,
  D9: PAIR_D9_D10,
  D10: PAIR_D9_D10,

  // Shattered Crater (UC)
  UC: {
    monsters: [
      { id: "crater_sentinel", name: "Crater Sentinel", element: "astral", isBoss: false },
      { id: "crater_voidmage", name: "Crater Void-Mage", element: "astral", isBoss: false },
    ],
    boss: { id: "crater_legionnaire", name: "Crater Legionnaire", element: "astral", isBoss: true },
  },

  // Unique Special Branches
  S1: BRANCH_MIRE,
  S2: BRANCH_MIRE,
  S3: BRANCH_MIRE,
  S4: BRANCH_MIRE,

  V1: BRANCH_CINDER,
  V2: BRANCH_CINDER,
  V3: BRANCH_CINDER,
  V4: BRANCH_CINDER,

  F1: BRANCH_RIME,
  F2: BRANCH_RIME,
  F3: BRANCH_RIME,
  F4: BRANCH_RIME,

  C1: BRANCH_BLIGHT,
  C2: BRANCH_BLIGHT,
  C3: BRANCH_BLIGHT,

  W1: BRANCH_STORMSPIRE,
  W2: BRANCH_STORMSPIRE,
  W3: BRANCH_STORMSPIRE,
  W4: BRANCH_STORMSPIRE,

  // Relic & Abyss encounters
  AW1: {
    monsters: [
      { id: "ashen_mouse", name: "Ashen Mouse", element: "fire", isBoss: false },
      { id: "basaltanny", name: "Basaltanny", element: "physical", isBoss: false },
      { id: "wandering_charcoal", name: "Wandering Charcoal", element: "fire", isBoss: false },
    ],
    boss: { id: "melter", name: "Melter", element: "fire", isBoss: true },
  },
  FR1: {
    monsters: [
      { id: "flesh_zombie", name: "Fleshbound Zombie", element: "evil", isBoss: false },
      { id: "rotten_clump", name: "Rotten Clump", element: "poison", isBoss: false },
    ],
    boss: { id: "shurba", name: "Shurba", element: "evil", isBoss: true },
  },
  A1: {
    monsters: [
      { id: "small_abomination", name: "Small Abomination", element: "evil", isBoss: false },
      { id: "abyss_lurker", name: "Abyss Lurker", element: "evil", isBoss: false },
      { id: "ominous_shadow", name: "Ominous Shadow", element: "evil", isBoss: false },
    ],
    boss: { id: "fungus_creature", name: "Fungus Creature", element: "evil", isBoss: true },
  },
  A6: {
    monsters: [
      { id: "vivid_hallucination", name: "Vivid Hallucination", element: "astral", isBoss: false },
      { id: "void_phantom", name: "Phantom", element: "astral", isBoss: false },
    ],
    boss: { id: "the_forgotten_one", name: "The Forgotten One", element: "astral", isBoss: true },
  },
};

export function getZoneMonsters(node: MapLocationNode): EnemyTemplate[] {
  const pack = ZONE_ENCOUNTERS[node.id];
  if (pack && pack.monsters.length > 0) return pack.monsters;
  return [
    { id: `${node.id.toLowerCase()}_sentry`, name: `${node.name} Sentry`, element: "physical", isBoss: false },
    { id: `${node.id.toLowerCase()}_stalker`, name: `${node.name} Stalker`, element: "evil", isBoss: false },
  ];
}

export function getZoneBoss(node: MapLocationNode): EnemyTemplate {
  const pack = ZONE_ENCOUNTERS[node.id];
  if (pack?.boss) return pack.boss;
  return { id: `${node.id.toLowerCase()}_boss`, name: node.boss, element: "astral", isBoss: true };
}

export function rollZoneMonster(node: MapLocationNode): EnemyTemplate {
  const list = getZoneMonsters(node);
  return list[Math.floor(Math.random() * list.length)]!;
}

export function getEnemySpriteBuffer(enemyId: string): Buffer | null {
  const filePath = path.resolve("assets/pixel_v5/enemies", `${enemyId}_x2.png`);
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath);
}
