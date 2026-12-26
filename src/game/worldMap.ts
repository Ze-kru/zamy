export type MapRealmId = "main" | "relic" | "abyss";

export type MapRegionId =
  | "main_descent"
  | "mire_drains"
  | "cinder_caldera"
  | "rime_fissure"
  | "blighted_choir"
  | "stormspire"
  | "ashen_wastes"
  | "flesh_realm"
  | "meadows"
  | "tower"
  | "abbey"
  | "citadel"
  | "robots"
  | "deep_core"
  | "abyss_depths";

export interface MapRegionDef {
  id: MapRegionId;
  realm: MapRealmId;
  name: string;
  accent: string;
  glow: string;
  /** Optional label coordinate in the 960x600 map canvas */
  labelX?: number;
  labelY?: number;
  labelAnchor?: "start" | "middle" | "end";
}

export interface MapLocationNode {
  id: string;
  name: string;
  realm: MapRealmId;
  regionId: MapRegionId;
  kind: "floor" | "branch_end" | "crater" | "boss";
  minLevel: number;
  maxLevel: number;
  boss: string;
  hasSoulCore?: boolean;
  nextExits: string[];
  sideExits: string[];
  /** Coordinates in the 960x600 clean embed map canvas */
  x: number;
  y: number;
}

export const MAP_REALMS: Record<MapRealmId, { id: MapRealmId; title: string; subtitle: string; accent: string }> = {
  main: {
    id: "main",
    title: "ASHENSPIRE DESCENT",
    subtitle: "MAIN DESCENT  &  5 SOUL CORES",
    accent: "#d6b36a",
  },
  relic: {
    id: "relic",
    title: "RELIC REALMS",
    subtitle: "ASHEN WASTES  ·  CITADEL  ·  DEEP CORE",
    accent: "#d95b66",
  },
  abyss: {
    id: "abyss",
    title: "THE ABYSS",
    subtitle: "SIX FRACTURED RIFT CHAMBERS",
    accent: "#b878ff",
  },
};

export const MAP_REGIONS: Record<MapRegionId, MapRegionDef> = {
  main_descent: {
    id: "main_descent",
    realm: "main",
    name: "MAIN DESCENT",
    accent: "#e3c072",
    glow: "#8a6829",
  },
  mire_drains: {
    id: "mire_drains",
    realm: "main",
    name: "MIRE DRAINS",
    accent: "#48d492",
    glow: "#1b7048",
    labelX: 185,
    labelY: 118,
    labelAnchor: "middle",
  },
  cinder_caldera: {
    id: "cinder_caldera",
    realm: "main",
    name: "CINDER CALDERA",
    accent: "#ff7f4a",
    glow: "#9e3410",
    labelX: 775,
    labelY: 174,
    labelAnchor: "middle",
  },
  rime_fissure: {
    id: "rime_fissure",
    realm: "main",
    name: "RIME FISSURE",
    accent: "#66e0ff",
    glow: "#1e749e",
    labelX: 185,
    labelY: 274,
    labelAnchor: "middle",
  },
  blighted_choir: {
    id: "blighted_choir",
    realm: "main",
    name: "BLIGHTED CHOIR",
    accent: "#c47aff",
    glow: "#682aa1",
    labelX: 175,
    labelY: 422,
    labelAnchor: "middle",
  },
  stormspire: {
    id: "stormspire",
    realm: "main",
    name: "STORMSPIRE",
    accent: "#6ca6ff",
    glow: "#254dad",
    labelX: 775,
    labelY: 368,
    labelAnchor: "middle",
  },

  // Relic regions
  ashen_wastes: {
    id: "ashen_wastes",
    realm: "relic",
    name: "ASHEN WASTES",
    accent: "#e88a54",
    glow: "#8c441c",
    labelX: 480,
    labelY: 56,
    labelAnchor: "middle",
  },
  flesh_realm: {
    id: "flesh_realm",
    realm: "relic",
    name: "FLESH REALM",
    accent: "#e05263",
    glow: "#871b28",
    labelX: 210,
    labelY: 112,
    labelAnchor: "middle",
  },
  meadows: {
    id: "meadows",
    realm: "relic",
    name: "THE MEADOWS",
    accent: "#72d68f",
    glow: "#286e3d",
    labelX: 740,
    labelY: 112,
    labelAnchor: "middle",
  },
  tower: {
    id: "tower",
    realm: "relic",
    name: "THE TOWER",
    accent: "#f2c864",
    glow: "#946c19",
  },
  abbey: {
    id: "abbey",
    realm: "relic",
    name: "ST. SPOAGA ABBEY",
    accent: "#c484ff",
    glow: "#65299e",
    labelX: 210,
    labelY: 300,
    labelAnchor: "middle",
  },
  citadel: {
    id: "citadel",
    realm: "relic",
    name: "RELIC CITADEL",
    accent: "#f0d48f",
    glow: "#8f712c",
    labelX: 446,
    labelY: 392,
    labelAnchor: "end",
  },
  robots: {
    id: "robots",
    realm: "relic",
    name: "IRON AUTOMATA",
    accent: "#74c2e8",
    glow: "#256585",
    labelX: 740,
    labelY: 300,
    labelAnchor: "middle",
  },
  deep_core: {
    id: "deep_core",
    realm: "relic",
    name: "THE DEEP CORE",
    accent: "#ff6b94",
    glow: "#991f44",
  },

  // Abyss realm
  abyss_depths: {
    id: "abyss_depths",
    realm: "abyss",
    name: "FRACTURED RIFT",
    accent: "#c582ff",
    glow: "#6c24b5",
  },
};

export const WORLD_MAP_NODES: MapLocationNode[] = [
  // =========================================================================
  // REALM 1: MAIN DESCENT & 5 CORES (Clean organic cave layout, 960x600)
  // =========================================================================
  { id: "D1", name: "Dank Cellars", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 1, maxLevel: 5, boss: "Mud Golem", nextExits: ["D2"], sideExits: [], x: 480, y: 102 },
  { id: "D2", name: "Gnawbone Warren", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 5, maxLevel: 12, boss: "Rat King", nextExits: ["D3"], sideExits: [], x: 480, y: 140 },
  { id: "D3", name: "Sporelight Grotto", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 12, maxLevel: 18, boss: "Walking Mushroom", nextExits: ["D4"], sideExits: [], x: 480, y: 178 },
  { id: "D4", name: "Chitinous Hollows", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 18, maxLevel: 24, boss: "Sandmadillo", nextExits: ["D5"], sideExits: ["S1"], x: 480, y: 216 },
  { id: "D5", name: "Grimtooth Hold", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 24, maxLevel: 32, boss: "Cyclops", nextExits: ["D6"], sideExits: [], x: 480, y: 256 },
  { id: "D6", name: "Bloodiron Barracks", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 32, maxLevel: 40, boss: "Orc Warlord", nextExits: ["D7"], sideExits: ["V1"], x: 480, y: 296 },
  { id: "D7", name: "Petrified Pit", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 40, maxLevel: 54, boss: "Gorgon", nextExits: ["D8"], sideExits: ["F1"], x: 480, y: 342 },
  { id: "D8", name: "Duskveil Ossuary", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 55, maxLevel: 68, boss: "Vampire", nextExits: ["D9"], sideExits: [], x: 480, y: 390 },
  { id: "D9", name: "Widow's Necropolis", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 68, maxLevel: 80, boss: "Medusa", nextExits: ["D10"], sideExits: ["W1"], x: 480, y: 438 },
  { id: "D10", name: "Sanctum of the Reaper", realm: "main", regionId: "main_descent", kind: "floor", minLevel: 80, maxLevel: 92, boss: "Reaper", nextExits: ["UC"], sideExits: [], x: 480, y: 486 },
  { id: "UC", name: "Shattered Crater", realm: "main", regionId: "main_descent", kind: "crater", minLevel: 92, maxLevel: 100, boss: "Crater Legionnaire", nextExits: [], sideExits: [], x: 480, y: 540 },

  // Mire Drains (off D4, upper left)
  { id: "S1", name: "Bile Conduit", realm: "main", regionId: "mire_drains", kind: "floor", minLevel: 25, maxLevel: 32, boss: "Sludge Horror", nextExits: ["S2"], sideExits: [], x: 356, y: 196 },
  { id: "S2", name: "Silt Sluice", realm: "main", regionId: "mire_drains", kind: "floor", minLevel: 32, maxLevel: 38, boss: "Mire Leech", nextExits: ["S3"], sideExits: [], x: 266, y: 170 },
  { id: "S3", name: "Venom Basin", realm: "main", regionId: "mire_drains", kind: "floor", minLevel: 38, maxLevel: 44, boss: "Bile Drake", nextExits: ["S4"], sideExits: [], x: 176, y: 192 },
  { id: "S4", name: "Hydra's Sump", realm: "main", regionId: "mire_drains", kind: "branch_end", minLevel: 44, maxLevel: 50, boss: "Venom Hydra", hasSoulCore: true, nextExits: [], sideExits: [], x: 92, y: 162 },

  // Cinder Caldera (off D6, upper-mid right)
  { id: "V1", name: "Slag Vein", realm: "main", regionId: "cinder_caldera", kind: "floor", minLevel: 38, maxLevel: 44, boss: "Ember Hound", nextExits: ["V2"], sideExits: [], x: 604, y: 264 },
  { id: "V2", name: "Obsidian Vent", realm: "main", regionId: "cinder_caldera", kind: "floor", minLevel: 44, maxLevel: 50, boss: "Magma Brute", nextExits: ["V3"], sideExits: [], x: 694, y: 230 },
  { id: "V3", name: "Ashphoenix Roost", realm: "main", regionId: "cinder_caldera", kind: "floor", minLevel: 50, maxLevel: 56, boss: "Ash Phoenix", nextExits: ["V4"], sideExits: [], x: 784, y: 258 },
  { id: "V4", name: "Molten Abyss", realm: "main", regionId: "cinder_caldera", kind: "branch_end", minLevel: 56, maxLevel: 62, boss: "Infernal Colossus", hasSoulCore: true, nextExits: [], sideExits: [], x: 868, y: 224 },

  // Rime Fissure (off D7, mid left)
  { id: "F1", name: "Frostbite Shelf", realm: "main", regionId: "rime_fissure", kind: "floor", minLevel: 44, maxLevel: 50, boss: "Ice Stalker", nextExits: ["F2"], sideExits: [], x: 356, y: 334 },
  { id: "F2", name: "Glacial Grotto", realm: "main", regionId: "rime_fissure", kind: "floor", minLevel: 50, maxLevel: 56, boss: "Rime Golem", nextExits: ["F3"], sideExits: ["C1"], x: 266, y: 356 },
  { id: "F3", name: "Permafrost Chasm", realm: "main", regionId: "rime_fissure", kind: "floor", minLevel: 56, maxLevel: 62, boss: "Frost Giant", nextExits: ["F4"], sideExits: [], x: 176, y: 324 },
  { id: "F4", name: "Wyrm's Glacier", realm: "main", regionId: "rime_fissure", kind: "branch_end", minLevel: 62, maxLevel: 68, boss: "Glacier Wyrm", hasSoulCore: true, nextExits: [], sideExits: [], x: 92, y: 304 },

  // Blighted Choir (off F2, lower left)
  { id: "C1", name: "Spore Cloister", realm: "main", regionId: "blighted_choir", kind: "floor", minLevel: 58, maxLevel: 64, boss: "Choir Acolyte", nextExits: ["C2"], sideExits: [], x: 266, y: 468 },
  { id: "C2", name: "Feral Keep", realm: "main", regionId: "blighted_choir", kind: "floor", minLevel: 64, maxLevel: 70, boss: "Feral Warden", nextExits: ["C3"], sideExits: [], x: 178, y: 504 },
  { id: "C3", name: "Blightking's Throne", realm: "main", regionId: "blighted_choir", kind: "branch_end", minLevel: 70, maxLevel: 78, boss: "The Blightking", hasSoulCore: true, nextExits: [], sideExits: [], x: 92, y: 480 },

  // Stormspire (off D9, lower right)
  { id: "W1", name: "Spark Gallery", realm: "main", regionId: "stormspire", kind: "floor", minLevel: 74, maxLevel: 80, boss: "Volt Harpy", nextExits: ["W2"], sideExits: [], x: 604, y: 438 },
  { id: "W2", name: "Arc Vault", realm: "main", regionId: "stormspire", kind: "floor", minLevel: 80, maxLevel: 85, boss: "Arc Guardian", nextExits: ["W3"], sideExits: [], x: 694, y: 468 },
  { id: "W3", name: "Tempest Spire", realm: "main", regionId: "stormspire", kind: "floor", minLevel: 85, maxLevel: 90, boss: "Storm Sentinel", nextExits: ["W4"], sideExits: [], x: 784, y: 428 },
  { id: "W4", name: "Thunder Wyrm's Eyrie", realm: "main", regionId: "stormspire", kind: "branch_end", minLevel: 90, maxLevel: 96, boss: "Thunder Wyrm", hasSoulCore: true, nextExits: [], sideExits: [], x: 868, y: 464 },

  // =========================================================================
  // REALM 2: RELIC REALMS (Exact Dundor Relic Tree)
  // =========================================================================
  { id: "AW1", name: "Ashen Wastes I", realm: "relic", regionId: "ashen_wastes", kind: "floor", minLevel: 100, maxLevel: 105, boss: "Melter", nextExits: ["AW2"], sideExits: [], x: 480, y: 84 },
  { id: "AW2", name: "Ashen Wastes II", realm: "relic", regionId: "ashen_wastes", kind: "floor", minLevel: 110, maxLevel: 115, boss: "Barker", nextExits: ["AW3"], sideExits: ["FR1", "M1"], x: 480, y: 132 },
  { id: "AW3", name: "Ashen Wastes III", realm: "relic", regionId: "ashen_wastes", kind: "floor", minLevel: 120, maxLevel: 125, boss: "Fume Walker", nextExits: ["AW4"], sideExits: [], x: 480, y: 180 },
  { id: "AW4", name: "Ashen Wastes IV", realm: "relic", regionId: "ashen_wastes", kind: "floor", minLevel: 130, maxLevel: 135, boss: "Choruba", nextExits: ["AW5"], sideExits: [], x: 480, y: 228 },
  { id: "AW5", name: "Ashen Wastes V", realm: "relic", regionId: "ashen_wastes", kind: "floor", minLevel: 140, maxLevel: 145, boss: "Mutilated Spongi", nextExits: ["T1"], sideExits: [], x: 480, y: 274 },

  // Flesh Realm (off AW2 left, descending column)
  { id: "FR1", name: "Flesh Realm I", realm: "relic", regionId: "flesh_realm", kind: "floor", minLevel: 150, maxLevel: 155, boss: "Shurba", nextExits: ["FR2"], sideExits: [], x: 240, y: 136 },
  { id: "FR2", name: "Flesh Realm II", realm: "relic", regionId: "flesh_realm", kind: "floor", minLevel: 160, maxLevel: 165, boss: "Scarab", nextExits: ["FR3"], sideExits: [], x: 210, y: 180 },
  { id: "FR3", name: "Flesh Realm III", realm: "relic", regionId: "flesh_realm", kind: "floor", minLevel: 170, maxLevel: 175, boss: "Flesh Fiend", nextExits: ["FR4"], sideExits: [], x: 182, y: 224 },
  { id: "FR4", name: "Flesh Realm IV", realm: "relic", regionId: "flesh_realm", kind: "boss", minLevel: 180, maxLevel: 185, boss: "Sanguine Heart", nextExits: [], sideExits: [], x: 156, y: 268 },

  // Meadows + The Tower (off AW2 right)
  { id: "M1", name: "Meadows I", realm: "relic", regionId: "meadows", kind: "floor", minLevel: 150, maxLevel: 155, boss: "Thorn Stag", nextExits: ["M2"], sideExits: [], x: 720, y: 136 },
  { id: "M2", name: "Meadows II", realm: "relic", regionId: "meadows", kind: "floor", minLevel: 160, maxLevel: 165, boss: "Grove Warden", nextExits: ["M3"], sideExits: [], x: 744, y: 180 },
  { id: "M3", name: "Meadows III", realm: "relic", regionId: "meadows", kind: "floor", minLevel: 170, maxLevel: 175, boss: "Briar Spirit", nextExits: ["M4"], sideExits: [], x: 768, y: 224 },
  { id: "M4", name: "Meadows IV", realm: "relic", regionId: "meadows", kind: "boss", minLevel: 180, maxLevel: 185, boss: "Verdant Elder", nextExits: [], sideExits: ["TO"], x: 792, y: 268 },
  { id: "TO", name: "The Tower", realm: "relic", regionId: "tower", kind: "crater", minLevel: 190, maxLevel: 210, boss: "Spire Sentinel", nextExits: [], sideExits: [], x: 874, y: 256 },

  // Relic Citadel T1-T5 -> Deep Core
  { id: "T1", name: "Citadel I", realm: "relic", regionId: "citadel", kind: "floor", minLevel: 185, maxLevel: 195, boss: "Gate Captain", nextExits: ["T2"], sideExits: [], x: 480, y: 326 },
  { id: "T2", name: "Citadel II", realm: "relic", regionId: "citadel", kind: "floor", minLevel: 195, maxLevel: 205, boss: "Bastion Knight", nextExits: ["T3"], sideExits: [], x: 480, y: 368 },
  { id: "T3", name: "Citadel III", realm: "relic", regionId: "citadel", kind: "floor", minLevel: 205, maxLevel: 215, boss: "Relic Prelate", nextExits: ["T4"], sideExits: [], x: 480, y: 410 },
  { id: "T4", name: "Citadel IV", realm: "relic", regionId: "citadel", kind: "floor", minLevel: 215, maxLevel: 225, boss: "High Justicar", nextExits: ["T5"], sideExits: [], x: 480, y: 452 },
  { id: "T5", name: "Citadel V", realm: "relic", regionId: "citadel", kind: "boss", minLevel: 225, maxLevel: 240, boss: "Sovereign Echo", nextExits: ["DC"], sideExits: ["B1", "R1"], x: 480, y: 496 },
  { id: "DC", name: "The Deep Core", realm: "relic", regionId: "deep_core", kind: "crater", minLevel: 240, maxLevel: 300, boss: "Core Titan", nextExits: [], sideExits: [], x: 480, y: 548 },

  // Abbey of St. Spoaga (bottom-left ascending B1->B5 from T5)
  { id: "B1", name: "Abbey I", realm: "relic", regionId: "abbey", kind: "floor", minLevel: 200, maxLevel: 210, boss: "Choir Monk", nextExits: ["B2"], sideExits: [], x: 312, y: 496 },
  { id: "B2", name: "Abbey II", realm: "relic", regionId: "abbey", kind: "floor", minLevel: 210, maxLevel: 220, boss: "Spoaga Canticle", nextExits: ["B3"], sideExits: [], x: 252, y: 454 },
  { id: "B3", name: "Abbey III", realm: "relic", regionId: "abbey", kind: "floor", minLevel: 220, maxLevel: 230, boss: "Censer Wraith", nextExits: ["B4"], sideExits: [], x: 204, y: 412 },
  { id: "B4", name: "Abbey IV", realm: "relic", regionId: "abbey", kind: "floor", minLevel: 230, maxLevel: 240, boss: "Prior of Ash", nextExits: ["B5"], sideExits: [], x: 162, y: 370 },
  { id: "B5", name: "Abbey V", realm: "relic", regionId: "abbey", kind: "boss", minLevel: 240, maxLevel: 255, boss: "Saint Spoaga", nextExits: [], sideExits: [], x: 126, y: 328 },

  // Iron Automata / Robots (bottom-right ascending R1->R5 from T5)
  { id: "R1", name: "Robots I", realm: "relic", regionId: "robots", kind: "floor", minLevel: 200, maxLevel: 210, boss: "Brass Walker", nextExits: ["R2"], sideExits: [], x: 648, y: 496 },
  { id: "R2", name: "Robots II", realm: "relic", regionId: "robots", kind: "floor", minLevel: 210, maxLevel: 220, boss: "Arc Servo", nextExits: ["R3"], sideExits: [], x: 708, y: 454 },
  { id: "R3", name: "Robots III", realm: "relic", regionId: "robots", kind: "floor", minLevel: 220, maxLevel: 230, boss: "Siege Construct", nextExits: ["R4"], sideExits: [], x: 756, y: 412 },
  { id: "R4", name: "Robots IV", realm: "relic", regionId: "robots", kind: "floor", minLevel: 230, maxLevel: 240, boss: "Chrono Frame", nextExits: ["R5"], sideExits: [], x: 798, y: 370 },
  { id: "R5", name: "Robots V", realm: "relic", regionId: "robots", kind: "boss", minLevel: 240, maxLevel: 255, boss: "Prime Engine", nextExits: [], sideExits: [], x: 834, y: 328 },

  // =========================================================================
  // REALM 3: THE ABYSS (A1–A6 winding crystal & blood rift chambers)
  // =========================================================================
  { id: "A1", name: "Outer Breach", realm: "abyss", regionId: "abyss_depths", kind: "floor", minLevel: 85, maxLevel: 120, boss: "Fungus Creature", nextExits: ["A2"], sideExits: [], x: 164, y: 128 },
  { id: "A2", name: "Gazing Hollow", realm: "abyss", regionId: "abyss_depths", kind: "floor", minLevel: 110, maxLevel: 200, boss: "Corruptor", nextExits: ["A3"], sideExits: [], x: 418, y: 168 },
  { id: "A3", name: "Withered Choir", realm: "abyss", regionId: "abyss_depths", kind: "floor", minLevel: 130, maxLevel: 300, boss: "The Boiled One", nextExits: ["A4"], sideExits: [], x: 726, y: 196 },
  { id: "A4", name: "Crimson Rift", realm: "abyss", regionId: "abyss_depths", kind: "floor", minLevel: 190, maxLevel: 400, boss: "The Horrors", nextExits: ["A5"], sideExits: [], x: 642, y: 356 },
  { id: "A5", name: "Carrion Trench", realm: "abyss", regionId: "abyss_depths", kind: "floor", minLevel: 250, maxLevel: 666, boss: "Fleshed Caricature", nextExits: ["A6"], sideExits: [], x: 326, y: 404 },
  { id: "A6", name: "Heart of the Void", realm: "abyss", regionId: "abyss_depths", kind: "crater", minLevel: 420, maxLevel: 666, boss: "The Forgotten One", nextExits: [], sideExits: [], x: 488, y: 512 },
];

export const WORLD_MAP_INDEX: Record<string, MapLocationNode> = Object.fromEntries(
  WORLD_MAP_NODES.map((node) => [node.id, node])
);

export function getMapNode(id: string): MapLocationNode | undefined {
  return WORLD_MAP_INDEX[id.toUpperCase()];
}

export function getNodesForRealm(realm: MapRealmId): MapLocationNode[] {
  return WORLD_MAP_NODES.filter((node) => node.realm === realm);
}
