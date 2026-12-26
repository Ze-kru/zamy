import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  type User,
} from "discord.js";
import { fetchAvatarDataUri, renderProfileCardPng } from "../cards/cardRenderer.ts";
import { renderWorldMapPng } from "../cards/mapRenderer.ts";
import type { PlayerRecord } from "../db/database.ts";
import {
  CLASS_LIST,
  CLASSES,
  MAX_LEVEL,
  computePlayerStats,
  getEvolutionTier,
  getNextEvolutionLevel,
  type ClassId,
} from "../game/classes.ts";
import type { CombatResult } from "../game/combat.ts";
import { getZoneBoss, getZoneMonsters } from "../game/enemies.ts";
import {
  COOLDOWN_MS,
  formatDurationCompact,
  getCooldownRemainingMs,
  xpForNextLevel,
} from "../game/progression.ts";
import { BOT_TERMS_SECTIONS, BOT_TERMS_SUMMARY, BOT_TERMS_VERSION } from "../game/rules.ts";
import {
  MAP_REALMS,
  MAP_REGIONS,
  WORLD_MAP_NODES,
  getMapNode,
  getNodesForRealm,
  type MapRealmId,
  type MapRegionId,
} from "../game/worldMap.ts";
import { buttonEmoji, classButtonEmoji, classEmoji, emoji, enemyEmoji } from "./emojis.ts";
import { DEFAULT_EMBED_COLOR, plainHeader, plainLine, plainSub, v2Panel, type PlainTextPayload } from "./v2.ts";

const SPRITES_V5_DIR = join(process.cwd(), "assets", "pixel_v5");

export function canAccessRelicRealm(player: PlayerRecord, unlocked: Set<string>, isOwner = false): boolean {
  if (isOwner) return true;
  return player.level >= 100 && (unlocked.has("UC") || unlocked.has("AW1"));
}

export function canAccessAbyssRealm(player: PlayerRecord, unlocked: Set<string>, isOwner = false): boolean {
  if (isOwner) return true;
  return player.level >= 85 || unlocked.has("D10") || unlocked.has("A1");
}

function getStarterClassSpriteBuffer(classId: ClassId): Buffer | null {
  const filePath = join(SPRITES_V5_DIR, `${classId}_t1_128.png`);
  if (!existsSync(filePath)) return null;
  return readFileSync(filePath);
}

export function buildAgreementView(userId: string) {
  const body =
    BOT_TERMS_SECTIONS.map((s) => `**${s.title.toLowerCase()}**\n${s.body}`).join("\n\n") +
    `\n\n${plainLine("check", "agreement", BOT_TERMS_SUMMARY)}`;

  const acceptBtn = new ButtonBuilder()
    .setCustomId(`reg:accept:${userId}`)
    .setLabel("I Accept")
    .setStyle(ButtonStyle.Primary);
  const checkIcon = buttonEmoji("check");
  if (checkIcon) acceptBtn.setEmoji(checkIcon);

  const declineBtn = new ButtonBuilder()
    .setCustomId(`reg:decline:${userId}`)
    .setLabel("Decline")
    .setStyle(ButtonStyle.Secondary);
  const crossIcon = buttonEmoji("cross");
  if (crossIcon) declineBtn.setEmoji(crossIcon);

  return v2Panel({
    title: plainHeader("scroll", `adventurer registration  ·  rules v${BOT_TERMS_VERSION}`),
    subtitle: "read and accept before choosing your starter class",
    body,
    footer: `agreement v${BOT_TERMS_VERSION}  ·  fair play enforced`,
    innerRows: [new ActionRowBuilder<ButtonBuilder>().addComponents(acceptBtn, declineBtn)],
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildDeclinedView() {
  return v2Panel({
    title: plainHeader("cross", "registration cancelled"),
    body: "You declined the bot agreement. No profile was created.\nRun `!start` or `/start` anytime if you change your mind.",
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildClassSelectView(userId: string) {
  const files: AttachmentBuilder[] = [];
  const sections = CLASS_LIST.map((cls) => {
    const attachmentName = `${cls.id}_t1.png`;
    const spriteBuf = getStarterClassSpriteBuffer(cls.id);
    if (spriteBuf) {
      files.push(new AttachmentBuilder(spriteBuf, { name: attachmentName }));
    }

    return {
      markdown: [
        `${classEmoji(cls.id)}   **${cls.name.toLowerCase()}**  ·  \`${cls.primaryStat}\``,
        cls.description,
        plainSub(`tier 1: ${cls.tiers[0].title} -> tier 6: ${cls.tiers[5].title}`),
      ].join("\n"),
      thumbnailUrl: spriteBuf ? `attachment://${attachmentName}` : undefined,
      thumbnailAlt: `${cls.name} Tier 1 Sprite`,
    };
  });

  const buttons = CLASS_LIST.map((cls) => {
    const btn = new ButtonBuilder()
      .setCustomId(`reg:class:${userId}:${cls.id}`)
      .setLabel(cls.name)
      .setStyle(ButtonStyle.Secondary);
    const t1Emoji = classButtonEmoji(cls.id);
    if (t1Emoji) btn.setEmoji(t1Emoji);
    return btn;
  });

  return v2Panel({
    title: plainHeader("sword", "choose your starter class"),
    subtitle: "starts at level 1  ·  evolves every 20 levels (20 · 40 · 60 · 80 · 100)",
    sections,
    footer: "tier 1 base appearances shown above  ·  pick below to begin",
    innerRows: [new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons)],
    files,
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export async function buildProfilePayload(
  player: PlayerRecord & { classId: ClassId },
  discordUser?: User | null,
  headingNote?: string,
  extra?: { unlockedBadges?: string[]; coresCount?: number }
) {
  const avatarUrl = discordUser?.displayAvatarURL({
    extension: "png",
    size: 256,
    forceStatic: true,
  });
  const avatarDataUri = await fetchAvatarDataUri(avatarUrl);
  const displayName = discordUser?.globalName || discordUser?.username || player.username;
  const handle = discordUser?.username || player.username;

  const pngBuffer = renderProfileCardPng({
    username: displayName,
    handle,
    userId: player.userId,
    classId: player.classId,
    level: player.level,
    startedAt: player.startedAt,
    serialCode: player.serialCode,
    avatarDataUri,
    unlockedBadges: extra?.unlockedBadges,
  });

  const file = new AttachmentBuilder(pngBuffer, { name: "profile-card.png" });
  const cls = CLASSES[player.classId];
  const tier = getEvolutionTier(player.classId, player.level);
  const nextEvo = getNextEvolutionLevel(player.level);
  const stats = computePlayerStats(player.classId, player.level);
  const curZone = getMapNode(player.currentLocation);
  const xpNeed = xpForNextLevel(player.level);

  const details = [
    headingNote ? `> *${headingNote}*\n` : "",
    plainLine(cls.emojiKey, "class", `${cls.name}  ·  tier ${tier.tier}/6 (${tier.title})`),
    plainLine(
      "xp",
      "level",
      `${player.level}/${MAX_LEVEL} ${xpNeed > 0 ? `(\`${player.xp}/${xpNeed} xp\`)` : "(max)"}  ·  power \`${stats.power}\``
    ),
    plainLine(
      "coin",
      "purse",
      `\`${player.gold.toLocaleString()}\` gold  ·  ${emoji("pin")} \`${player.currentLocation}\` ${curZone?.name ?? ""}  ·  ${emoji("core")} \`${extra?.coresCount ?? 0}/5\``
    ),
  ]
    .filter(Boolean)
    .join("\n");

  return v2Panel({
    bannerUrl: "attachment://profile-card.png",
    title: `${classEmoji(player.classId)}   **${displayName.toLowerCase()}  ·  ${tier.title.toLowerCase()}**`,
    subtitle: `next evolution  ·  ${nextEvo ? `level ${nextEvo}` : "maxed (100)"}`,
    body: details,
    footer: `id ${player.userId}  ·  serial #${player.serialCode}`,
    innerRows: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`profile:refresh:${player.userId}`)
          .setLabel("Refresh")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`profile:roadmap:${player.userId}`)
          .setLabel("Evolution Roadmap")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`combat:map:${player.userId}:main`)
          .setLabel("World Map")
          .setStyle(ButtonStyle.Secondary)
      ),
    ],
    files: [file],
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildMapPayload(
  player: PlayerRecord,
  options: {
    realm?: MapRealmId;
    unlockedLocations: string[];
    cores: MapRegionId[];
    isOwner?: boolean;
    notice?: string;
  }
) {
  const unlockedSet = new Set(options.unlockedLocations.map((s) => s.toUpperCase()));
  const currentNode = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const viewRealm: MapRealmId = options.realm ?? currentNode.realm;
  const realmMeta = MAP_REALMS[viewRealm];

  const relicOpen = canAccessRelicRealm(player, unlockedSet, options.isOwner);
  const abyssOpen = canAccessAbyssRealm(player, unlockedSet, options.isOwner);

  const realmUnlocked = getNodesForRealm(viewRealm)
    .filter((n) => unlockedSet.has(n.id))
    .map((n) => n.id);

  const mapBuffer = renderWorldMapPng({
    realm: viewRealm,
    currentLocationId: currentNode.realm === viewRealm ? currentNode.id : undefined,
    unlockedLocationIds:
      viewRealm === "main"
        ? options.unlockedLocations
        : realmUnlocked.length > 0
          ? realmUnlocked
          : [],
  });

  const file = new AttachmentBuilder(mapBuffer, { name: "world-map.png" });
  const region = MAP_REGIONS[currentNode.regionId];
  const monsters = getZoneMonsters(currentNode).map((m) => `${enemyEmoji(m.id)} ${m.name}`).join("  ·  ");
  const boss = getZoneBoss(currentNode);

  const neighborIds = new Set<string>([...currentNode.nextExits, ...currentNode.sideExits]);
  for (const candidate of WORLD_MAP_NODES) {
    if (candidate.nextExits.includes(currentNode.id) || candidate.sideExits.includes(currentNode.id)) {
      neighborIds.add(candidate.id);
    }
  }
  const unlockedExits = [...neighborIds].filter((id) => unlockedSet.has(id));

  let lockBanner = "";
  if (viewRealm === "relic" && !relicOpen) {
    lockBanner = `\n${emoji("lock")}   preview mode  ·  unlocks at level 100 & uc (shattered crater)`;
  } else if (viewRealm === "abyss" && !abyssOpen) {
    lockBanner = `\n${emoji("lock")}   preview mode  ·  unlocks at level 85 or d10 (sanctum of the reaper)`;
  }

  const bodyLines = [
    options.notice ? `> *${options.notice}*\n` : "",
    plainLine("pin", "region", `${region.name}  ·  rec. lv \`${currentNode.minLevel}-${currentNode.maxLevel}\`  ·  ${emoji("core")} \`${options.cores.length}/5\``),
    plainLine("sword", "monsters", monsters),
    plainLine("boss", "guardian", `${enemyEmoji(boss.id, true)} ${boss.name}`),
    plainLine(
      "key",
      "exits",
      unlockedExits.length > 0
        ? unlockedExits.map((id) => `\`${id}\``).join("  ·  ")
        : "*defeat boss or fight to discover exits*"
    ) + lockBanner,
  ]
    .filter(Boolean)
    .join("\n");

  const mainBtn = new ButtonBuilder()
    .setCustomId(`map:realm:${player.userId}:main`)
    .setLabel("Main Descent")
    .setStyle(viewRealm === "main" ? ButtonStyle.Primary : ButtonStyle.Secondary);

  const relicBtn = new ButtonBuilder()
    .setCustomId(`map:realm:${player.userId}:relic`)
    .setLabel("Relic")
    .setStyle(viewRealm === "relic" ? ButtonStyle.Primary : ButtonStyle.Secondary);
  if (!relicOpen) {
    const lockIcon = buttonEmoji("lock");
    if (lockIcon) relicBtn.setEmoji(lockIcon);
    else relicBtn.setLabel("Relic [Locked]");
  }

  const abyssBtn = new ButtonBuilder()
    .setCustomId(`map:realm:${player.userId}:abyss`)
    .setLabel("Abyss")
    .setStyle(viewRealm === "abyss" ? ButtonStyle.Primary : ButtonStyle.Secondary);
  if (!abyssOpen) {
    const lockIcon = buttonEmoji("lock");
    if (lockIcon) abyssBtn.setEmoji(lockIcon);
    else abyssBtn.setLabel("Abyss [Locked]");
  }

  const refreshBtn = new ButtonBuilder()
    .setCustomId(`map:realm:${player.userId}:${viewRealm}`)
    .setLabel("Refresh")
    .setStyle(ButtonStyle.Secondary);

  const innerRows: ActionRowBuilder<ButtonBuilder>[] = [
    new ActionRowBuilder<ButtonBuilder>().addComponents(mainBtn, relicBtn, abyssBtn, refreshBtn),
  ];

  const quickExits = unlockedExits.slice(0, 4);
  if (quickExits.length > 0) {
    const travelRow = new ActionRowBuilder<ButtonBuilder>();
    for (const destId of quickExits) {
      const destNode = getMapNode(destId);
      const moveBtn = new ButtonBuilder()
        .setCustomId(`map:move:${player.userId}:${destId}`)
        .setLabel(`Go ${destId}${destNode ? ` · ${destNode.name}` : ""}`.slice(0, 45))
        .setStyle(ButtonStyle.Secondary);
      const arrowIcon = buttonEmoji("arrow");
      if (arrowIcon) moveBtn.setEmoji(arrowIcon);
      travelRow.addComponents(moveBtn);
    }
    innerRows.push(travelRow);
  }

  return v2Panel({
    bannerUrl: "attachment://world-map.png",
    title: `${emoji("pin")}   **${realmMeta.title.toLowerCase()}  ·  \`${currentNode.id}\` ${currentNode.name.toLowerCase()}**`,
    subtitle: `currently exploring ${currentNode.id.toLowerCase()}`,
    body: bodyLines,
    footer: `soul cores ${options.cores.length}/5  ·  use !travel <zone> or buttons below`,
    innerRows,
    files: [file],
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildPlaceView(
  player: PlayerRecord,
  unlockedLocations: string[],
  cores: MapRegionId[]
) {
  const node = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const region = MAP_REGIONS[node.regionId];
  const unlockedSet = new Set(unlockedLocations);
  const monsters = getZoneMonsters(node).map((m) => `${enemyEmoji(m.id)} ${m.name} (\`${m.element}\`)`).join("  ·  ");
  const boss = getZoneBoss(node);
  const allExits = [...node.nextExits, ...node.sideExits];
  const exitText =
    allExits.length > 0
      ? allExits.map((id) => (unlockedSet.has(id) ? `${emoji("check")} \`${id}\`` : `${emoji("lock")} \`${id}\``)).join("  ·  ")
      : "none (branch finale / crater)";

  return v2Panel({
    title: `${emoji("pin")}   **${node.id.toLowerCase()}  ·  ${node.name.toLowerCase()}**`,
    subtitle: `${MAP_REALMS[node.realm].title.toLowerCase()}  ·  ${region.name.toLowerCase()}`,
    body: [
      plainLine("shield", "level band", `\`${node.minLevel}-${node.maxLevel}\`  ·  ${emoji("boss")} **${boss.name}**  ·  ${emoji("core")} \`${cores.length}/5\``),
      plainLine("sword", "monsters", monsters),
      plainLine("key", "exits", exitText),
    ].join("\n"),
    footer: `lv ${player.level} (${player.xp}/${xpForNextLevel(player.level) || "max"} xp)  ·  ${player.gold.toLocaleString()} gold  ·  ${player.kills} kills`,
    innerRows: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`combat:map:${player.userId}:${node.realm}`)
          .setLabel("Open Map")
          .setStyle(ButtonStyle.Secondary)
      ),
    ],
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildCooldownsView(player: PlayerRecord, ephemeral = false) {
  const now = Date.now();
  const lines = (["fight", "boss", "battle"] as const).map((kind) => {
    const iso = kind === "fight" ? player.lastFightAt : kind === "boss" ? player.lastBossAt : player.lastBattleAt;
    const rem = getCooldownRemainingMs(iso, COOLDOWN_MS[kind], now);
    const icon = kind === "fight" ? "sword" : kind === "boss" ? "boss" : "skull";
    const cdSpan = kind === "fight" ? "30s" : kind === "boss" ? "5m" : "15m";
    const status = rem === 0 ? `${emoji("check")} ready` : `${emoji("clock")} **${formatDurationCompact(rem)}**`;
    return plainLine(icon, `${kind} (${cdSpan})`, status);
  });

  return v2Panel({
    title: plainHeader("clock", "action cooldowns"),
    body: lines.join("\n"),
    footer: `zone ${player.currentLocation}  ·  !fight  ·  !boss  ·  !battle`,
    accentColor: DEFAULT_EMBED_COLOR,
    ephemeral,
  });
}

/**
 * OwO-style compact plain-text output for repeatable actions (!fight, /fight, !boss, /boss, !battle):
 * normal Discord chat text with custom pixel emojis, no heavy container cards.
 */
export function buildCombatPayload(
  player: PlayerRecord & { classId: ClassId },
  outcome: CombatResult,
  meta: {
    levelsGained: number;
    newlyUnlockedLocations: string[];
    newlyGrantedCore: boolean;
    oldLevel: number;
  }
): PlainTextPayload {
  const node = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const newTier = getEvolutionTier(player.classId, player.level);
  const oldTier = getEvolutionTier(player.classId, meta.oldLevel);
  const evolved = newTier.tier > oldTier.tier;
  const displayName = player.username;
  const foeIcon = enemyEmoji(outcome.enemyId, outcome.mode !== "fight");
  const actorIcon = outcome.won ? classEmoji(player.classId) : emoji("skull");
  const indentPipe = `${emoji("blank")} |`;

  const lines: string[] = [];

  if (outcome.won) {
    lines.push(
      `${actorIcon} | **${displayName}**, ${outcome.mode === "boss" ? "slayed" : outcome.mode === "battle" ? "cleared" : "fought"} ${foeIcon} **${outcome.enemyName}** at \`${node.id}\` (\`${outcome.turns}t\` · ${emoji("heart")} \`${outcome.playerHpLeft}/${outcome.playerMaxHp}\`)`
    );
    const goldPart = outcome.goldGained > 0 ? ` · ${emoji("coin")} **+${outcome.goldGained}** gold` : "";
    const lvProgress =
      player.level >= MAX_LEVEL
        ? "max level"
        : `lv ${player.level} \`[${player.xp}/${xpForNextLevel(player.level)}]\``;
    lines.push(`${indentPipe} ${emoji("xp")} gained **+${outcome.xpGained}xp**${goldPart} (${lvProgress})`);
  } else {
    lines.push(
      `${actorIcon} | **${displayName}**, fell against ${foeIcon} **${outcome.enemyName}** at \`${node.id}\` (\`${outcome.turns}t\`)`
    );
    lines.push(`${indentPipe} ${emoji("xp")} gained **+${outcome.xpGained}xp** from battle experience`);
  }

  if (meta.levelsGained > 0) {
    lines.push(
      `${indentPipe} ${emoji("spark")} **level up!** lv \`${meta.oldLevel}\` ${emoji("arrow")} lv \`${player.level}\``
    );
  }
  if (evolved) {
    lines.push(
      `${indentPipe} ${emoji("crown")} **class evolution!** tier **${newTier.tier}/6** — **${newTier.title}** (${newTier.gloss})`
    );
  }
  if (meta.newlyUnlockedLocations.length > 0) {
    const names = meta.newlyUnlockedLocations
      .map((id) => `\`${id}\` (${getMapNode(id)?.name ?? id})`)
      .join(", ");
    lines.push(`${indentPipe} ${emoji("key")} unlocked exit: ${names}`);
  }
  if (meta.newlyGrantedCore) {
    const regName = MAP_REGIONS[node.regionId].name;
    lines.push(`${indentPipe} ${emoji("core")} claimed the **${regName}** soul core!`);
  }

  return {
    content: lines.join("\n"),
    allowedMentions: { parse: [] },
  };
}

export function buildPreviewPayload(classId: ClassId, level: number, requesterName: string) {
  const pngBuffer = renderProfileCardPng({
    username: requesterName,
    handle: `${classId}_preview`,
    userId: "0",
    classId,
    level,
    startedAt: new Date().toISOString(),
    serialCode: "PRV000",
    avatarDataUri: null,
  });

  const file = new AttachmentBuilder(pngBuffer, { name: "preview-card.png" });
  const cls = CLASSES[classId];
  const tier = getEvolutionTier(classId, level);

  return v2Panel({
    bannerUrl: "attachment://preview-card.png",
    title: `${classEmoji(classId)}   **card preview  ·  ${cls.name.toLowerCase()} (lv ${level})**`,
    body: plainLine("crown", "evolution", `tier ${tier.tier}/6 — **${tier.title}** (${tier.gloss})`),
    files: [file],
    accentColor: DEFAULT_EMBED_COLOR,
  });
}

export function buildRoadmapView(player: PlayerRecord & { classId: ClassId }, ephemeral = true) {
  const cls = CLASSES[player.classId];
  const sections = cls.tiers.map((t) => {
    const unlocked = player.level >= t.minLevel;
    const marker = unlocked ? emoji("check") : emoji("lock");
    const range = t.minLevel === 100 ? "lv 100" : `lv ${t.minLevel}-${t.maxLevel}`;
    return `${marker}   **tier ${t.tier} (${range})**  ·  ${t.title.toLowerCase()} *(${t.gloss})*\n> *${t.motto}*`;
  });

  return v2Panel({
    title: `${classEmoji(player.classId)}   **${cls.name.toLowerCase()} evolution roadmap  ·  lv ${player.level}/${MAX_LEVEL}**`,
    sections,
    accentColor: DEFAULT_EMBED_COLOR,
    ephemeral,
  });
}

export function buildHelpView(prefix: string, isOwner: boolean, ephemeral = false) {
  const coreCommands = [
    `${emoji("scroll")}   **start**  ·  \`${prefix}start\` / \`/start\` — accept rules & pick starter class`,
    `${emoji("crown")}   **profile**  ·  \`${prefix}profile [@user]\` (\`${prefix}p\`) — view profile card`,
    `${emoji("pin")}   **map**  ·  \`${prefix}map\` (\`${prefix}m\`) — main, relic & abyss realm map`,
    `${emoji("arrow")}   **travel**  ·  \`${prefix}travel <zone>\` (\`${prefix}t\`) — move to an unlocked zone`,
    `${emoji("key")}   **place**  ·  \`${prefix}place\` (\`${prefix}loc\`) — inspect zone monsters, boss & exits`,
    `${emoji("sword")}   **fight**  ·  \`${prefix}fight\` (\`${prefix}f\`) — 30s cd · battle zone monster`,
    `${emoji("boss")}   **boss**  ·  \`${prefix}boss\` (\`${prefix}b\`) — 5m cd · slay zone boss to unlock exits`,
    `${emoji("core")}   **battle**  ·  \`${prefix}battle\` — 15m cd · 3-wave soul core gauntlet`,
    `${emoji("clock")}   **cooldowns**  ·  \`${prefix}cd\` / \`/cooldowns\` — check combat readiness`,
  ].join("\n");

  const classLines = CLASS_LIST.map(
    (c) => `${classEmoji(c.id)}   **${c.name.toLowerCase()}**  ·  ${c.dundorStyle.toLowerCase()}`
  ).join("\n");

  const sections: string[] = [
    `**core commands**\n${coreCommands}`,
    `**starter classes (evolve every 20 levels · max 100)**\n${classLines}`,
  ];

  if (isOwner) {
    sections.push(
      [
        `**owner testing commands**`,
        `\`${prefix}setlevel [@user] <1-100>\` / \`/owner setlevel\``,
        `\`${prefix}setclass [@user] <mage|strength|dex>\` / \`/owner setclass\``,
        `\`${prefix}clearcd [@user]\` / \`/owner clearcd\``,
        `\`${prefix}clear [@user]\` / \`/owner clear\``,
        `\`${prefix}preview <mage|strength|dex> <1-100>\` / \`/owner preview\``,
      ].join("\n")
    );
  }

  return v2Panel({
    title: plainHeader("scroll", "crypta bot commands"),
    subtitle: "prefix or slash commands",
    sections,
    footer: "zero unicode emojis  ·  custom pixel assets",
    accentColor: DEFAULT_EMBED_COLOR,
    ephemeral,
  });
}
