import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Client } from "discord.js";
import type { ClassId } from "../game/classes.ts";

export const EMOJI_ASSETS_DIR = join(process.cwd(), "assets", "emojis");
const EMOJI_CACHE_PATH = join(process.cwd(), "data", "emoji-ids.json");

export const EMOJI_NAMES = {
  // Starter T1 class emojis (T1 only!)
  mage_t1: "crypta_mage_t1",
  strength_t1: "crypta_strength_t1",
  dex_t1: "crypta_dex_t1",

  // Custom pixel UI icons
  blank: "blank",
  check: "crypta_check",
  cross: "crypta_cross",
  sword: "crypta_sword",
  shield: "crypta_shield",
  skull: "crypta_skull",
  boss: "crypta_boss",
  coin: "crypta_coin",
  xp: "crypta_xp",
  core: "crypta_core",
  key: "crypta_key",
  lock: "crypta_lock",
  scroll: "crypta_scroll",
  pin: "crypta_pin",
  clock: "crypta_clock",
  spark: "crypta_spark",
  arrow: "crypta_arrow",
  crown: "crypta_crown",
  heart: "crypta_heart",
  mana: "crypta_mana",
  pickaxe: "crypta_pickaxe",

  // Dungeon D1-D6 monsters & bosses
  mud_golem: "crypta_mud_golem",
  cave_bat: "crypta_cave_bat",
  plague_rat: "crypta_plague_rat",
  cave_spider: "crypta_cave_spider",
  goblin_raider: "crypta_goblin_raider",
  chitin_beetle: "crypta_chitin_beetle",
  restless_spirit: "crypta_restless_spirit",
  orc_warlord: "crypta_orc_warlord",
  venom_viper: "crypta_venom_viper",
  spore_toad: "crypta_spore_toad",
  sandmadillo: "crypta_sandmadillo",
  iron_troll: "crypta_iron_troll",
} as const;

export type EmojiKey = keyof typeof EMOJI_NAMES;

const OFFLINE_LABELS: Record<EmojiKey, string> = {
  blank: "  ",
  mage_t1: "[mage]",
  strength_t1: "[str]",
  dex_t1: "[dex]",
  check: "[ok]",
  cross: "[x]",
  sword: "[fight]",
  shield: "[guard]",
  skull: "[skull]",
  boss: "[boss]",
  coin: "[gold]",
  xp: "[xp]",
  core: "[core]",
  key: "[key]",
  lock: "[lock]",
  scroll: "[rules]",
  pin: "[zone]",
  clock: "[cd]",
  spark: "[evo]",
  arrow: "->",
  crown: "[apex]",
  heart: "[hp]",
  mana: "[mp]",
  pickaxe: "[mine]",
  mud_golem: "[golem]",
  cave_bat: "[bat]",
  plague_rat: "[rat]",
  cave_spider: "[spider]",
  goblin_raider: "[goblin]",
  chitin_beetle: "[beetle]",
  restless_spirit: "[spirit]",
  orc_warlord: "[warlord]",
  venom_viper: "[viper]",
  spore_toad: "[toad]",
  sandmadillo: "[armadillo]",
  iron_troll: "[troll]",
};

/** Known portal-uploaded emoji IDs that live in Developer Portal rather than assets/emojis/. */
const PORTAL_PRESEEDED_IDS: Record<string, string> = {
  blank: "1586430927989374976",
};

/** Runtime map of Discord Application Emoji name (`crypta_*` / `blank`) -> Snowflake ID. */
const syncedEmojiIds = new Map<string, string>(Object.entries(PORTAL_PRESEEDED_IDS));
let activeSyncPromise: Promise<void> | null = null;

function loadCachedEmojiIds(): void {
  for (const [name, id] of Object.entries(PORTAL_PRESEEDED_IDS)) {
    syncedEmojiIds.set(name, id);
  }
  try {
    if (!existsSync(EMOJI_CACHE_PATH)) return;
    const raw = JSON.parse(readFileSync(EMOJI_CACHE_PATH, "utf8")) as Record<string, string>;
    for (const [name, id] of Object.entries(raw)) {
      if (typeof id === "string" && /^\d+$/.test(id)) {
        syncedEmojiIds.set(name, id);
      }
    }
  } catch {
    // Ignore malformed cache; portal sync will rebuild it
  }
}

function saveCachedEmojiIds(): void {
  try {
    mkdirSync(dirname(EMOJI_CACHE_PATH), { recursive: true });
    const obj = Object.fromEntries(syncedEmojiIds.entries());
    writeFileSync(EMOJI_CACHE_PATH, JSON.stringify(obj, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only test environments
  }
}

loadCachedEmojiIds();

export function registerSyncedEmojiId(name: string, id: string): void {
  syncedEmojiIds.set(name, id);
}

export function clearSyncedEmojiIds(): void {
  syncedEmojiIds.clear();
}

export function emoji(key: EmojiKey): string {
  const name = EMOJI_NAMES[key];
  const id = syncedEmojiIds.get(name);
  if (id) {
    return `<:${name}:${id}>`;
  }
  return OFFLINE_LABELS[key];
}

export function classEmoji(classId: ClassId): string {
  if (classId === "mage") return emoji("mage_t1");
  if (classId === "strength") return emoji("strength_t1");
  return emoji("dex_t1");
}

export function classButtonEmoji(classId: ClassId): { id: string; name: string } | undefined {
  const key: EmojiKey = classId === "mage" ? "mage_t1" : classId === "strength" ? "strength_t1" : "dex_t1";
  return buttonEmoji(key);
}

export function enemyEmoji(enemyId: string, isBoss = false): string {
  if (enemyId in EMOJI_NAMES) {
    return emoji(enemyId as EmojiKey);
  }
  return isBoss ? emoji("boss") : emoji("sword");
}

export function buttonEmoji(key: EmojiKey): { id: string; name: string } | undefined {
  const name = EMOJI_NAMES[key];
  const id = syncedEmojiIds.get(name);
  if (!id) return undefined;
  return { id, name };
}

export async function whenEmojisReady(): Promise<void> {
  if (activeSyncPromise) {
    await activeSyncPromise;
  }
}

/**
 * Syncs all custom PNGs in `assets/emojis/*.png` into Discord Application Emojis
 * (`client.application.emojis`) so every message renders real custom pixel art.
 */
export function syncApplicationEmojis(client: Client): Promise<{ total: number; uploaded: number }> {
  const run = async (): Promise<{ total: number; uploaded: number }> => {
    const app = await client.application?.fetch();
    if (!app) {
      return { total: 0, uploaded: 0 };
    }

    const existing = await app.emojis.fetch();
    for (const appEmoji of existing.values()) {
      if (appEmoji.name) {
        syncedEmojiIds.set(appEmoji.name, appEmoji.id);
      }
    }

    let uploaded = 0;
    if (existsSync(EMOJI_ASSETS_DIR)) {
      const files = readdirSync(EMOJI_ASSETS_DIR)
        .filter((f) => f.toLowerCase().endsWith(".png"))
        .sort();

      for (const file of files) {
        const name = file.slice(0, -4);
        if (syncedEmojiIds.has(name)) continue;

        try {
          const created = await app.emojis.create({
            attachment: join(EMOJI_ASSETS_DIR, file),
            name,
          });
          if (created.name) {
            syncedEmojiIds.set(created.name, created.id);
            uploaded += 1;
            saveCachedEmojiIds();
          }
        } catch (err) {
          console.warn(`Failed to upload application emoji ${name}:`, err);
        }
      }
    }

    saveCachedEmojiIds();
    return { total: syncedEmojiIds.size, uploaded };
  };

  const promise = run();
  activeSyncPromise = promise.then(
    () => undefined,
    () => undefined
  );
  return promise;
}
