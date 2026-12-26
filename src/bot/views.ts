import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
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
import { getEnemySpriteBuffer, getZoneBoss, getZoneMonsters } from "../game/enemies.ts";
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

export function canAccessRelicRealm(player: PlayerRecord, unlocked: Set<string>, isOwner = false): boolean {
  if (isOwner) return true;
  return player.level >= 100 && (unlocked.has("UC") || unlocked.has("AW1"));
}

export function canAccessAbyssRealm(player: PlayerRecord, unlocked: Set<string>, isOwner = false): boolean {
  if (isOwner) return true;
  return player.level >= 85 || unlocked.has("D10") || unlocked.has("A1");
}

function v2Reply(container: ContainerBuilder, files: AttachmentBuilder[] = [], ephemeral = false) {
  return {
    flags: ephemeral ? (MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral) : MessageFlags.IsComponentsV2,
    components: [container],
    files,
    attachments: [] as [],
  };
}

export function buildAgreementView(userId: string) {
  const container = new ContainerBuilder()
    .setAccentColor(0xe9bd6a)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## 📜 Adventurer Registration · Terms & Rules\nWelcome! Before choosing your class, please read and accept the bot agreement (**v${BOT_TERMS_VERSION}**).`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        BOT_TERMS_SECTIONS.map((s) => `**${s.title}**\n${s.body}`).join("\n\n") +
          `\n\n**Agreement:** ${BOT_TERMS_SUMMARY}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`reg:accept:${userId}`).setLabel("I Accept").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`reg:decline:${userId}`).setLabel("Decline").setStyle(ButtonStyle.Danger)
      )
    );

  return v2Reply(container);
}

export function buildDeclinedView() {
  const container = new ContainerBuilder()
    .setAccentColor(0x6b645c)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## Registration Cancelled\nYou declined the bot agreement. No profile was created.\nRun `!start` or `/start` anytime if you change your mind."
      )
    );

  return v2Reply(container);
}

export function buildClassSelectView(userId: string) {
  const classSummary = CLASS_LIST.map(
    (cls) =>
      `${cls.emoji} **${cls.name} (${cls.primaryStat})**\n${cls.description}\n*Path:* \`${cls.tiers[0].title}\` → \`${cls.tiers[5].title}\``
  ).join("\n\n");

  const container = new ContainerBuilder()
    .setAccentColor(0x78a6ff)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "## ⚔️ Choose Your Starter Class\nPick one of the **3 core classes**. Each starts at **Level 1** and evolves visually & in rank **every 20 levels** (`20 → 40 → 60 → 80 → 100`, capped at **100**)."
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(classSummary))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`reg:class:${userId}:mage`).setLabel("Mage").setEmoji("🔮").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`reg:class:${userId}:strength`).setLabel("Strength").setEmoji("⚔️").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`reg:class:${userId}:dex`).setLabel("Dex").setEmoji("🗡️").setStyle(ButtonStyle.Success)
      )
    );

  return v2Reply(container);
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

  const summary = [
    headingNote ? `> ${headingNote}\n` : "",
    `### ${cls.emoji} ${displayName} — ${tier.title}`,
    `**Class:** ${cls.name} · **Level:** ${player.level}/${MAX_LEVEL} ${xpNeed > 0 ? `(\`${player.xp}/${xpNeed} XP\`)` : "(MAX)"} · **Tier:** ${tier.tier}/6`,
    `**Power:** \`${stats.power}\` · **Gold:** \`${player.gold.toLocaleString()}\` · **Zone:** \`${player.currentLocation}\` ${curZone?.name ?? ""} · **Cores:** \`${extra?.coresCount ?? 0}/5\``,
    `**Next Evolution:** ${nextEvo ? `Level ${nextEvo}` : "Maxed (100)"}`,
  ]
    .filter(Boolean)
    .join("\n");

  const container = new ContainerBuilder()
    .setAccentColor(Number.parseInt(tier.accent.slice(1), 16))
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL("attachment://profile-card.png").setDescription(`${displayName} Profile Card`)
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(summary))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`profile:refresh:${player.userId}`).setLabel("Refresh Card").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`profile:roadmap:${player.userId}`).setLabel("Evolution Roadmap").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`combat:map:${player.userId}:main`).setLabel("World Map").setStyle(ButtonStyle.Secondary)
      )
    );

  return v2Reply(container, [file]);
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
  const monsters = getZoneMonsters(currentNode).map((m) => m.name).join(", ");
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
    lockBanner = "\n🔒 *Preview Mode — Unlocks at Level 100 & UC (Shattered Crater).*";
  } else if (viewRealm === "abyss" && !abyssOpen) {
    lockBanner = "\n🔒 *Preview Mode — Unlocks at Level 85 or D10 (Sanctum of the Reaper).*";
  }

  const bodyLines = [
    options.notice ? `> ${options.notice}\n` : "",
    `### ${realmMeta.title} — Current Zone: \`${currentNode.id}\` · ${currentNode.name}`,
    `**Region:** ${region.name} · **Rec. Level:** \`${currentNode.minLevel}–${currentNode.maxLevel}\` · **Soul Cores:** \`${options.cores.length}/5\``,
    `**Monsters:** ${monsters} · **Boss:** ${boss.name}`,
    `**Exits:** ${unlockedExits.length > 0 ? unlockedExits.map((id) => `\`${id}\``).join(", ") : "*Defeat boss or fight to discover exits*"}` +
      lockBanner,
  ]
    .filter(Boolean)
    .join("\n");

  const container = new ContainerBuilder()
    .setAccentColor(Number.parseInt(realmMeta.accent.slice(1), 16))
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL("attachment://world-map.png").setDescription(`${realmMeta.title} Map`)
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyLines))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`map:realm:${player.userId}:main`)
          .setLabel("Main Descent")
          .setStyle(viewRealm === "main" ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`map:realm:${player.userId}:relic`)
          .setLabel(relicOpen ? "Relic" : "🔒 Relic")
          .setStyle(viewRealm === "relic" ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`map:realm:${player.userId}:abyss`)
          .setLabel(abyssOpen ? "Abyss" : "🔒 Abyss")
          .setStyle(viewRealm === "abyss" ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`map:realm:${player.userId}:${viewRealm}`)
          .setLabel("Refresh")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  const quickExits = unlockedExits.slice(0, 4);
  if (quickExits.length > 0) {
    const travelRow = new ActionRowBuilder<ButtonBuilder>();
    for (const destId of quickExits) {
      const destNode = getMapNode(destId);
      travelRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`map:move:${player.userId}:${destId}`)
          .setLabel(`Go ${destId}${destNode ? ` · ${destNode.name}` : ""}`.slice(0, 45))
          .setStyle(ButtonStyle.Success)
      );
    }
    container.addActionRowComponents(travelRow);
  }

  return v2Reply(container, [file]);
}

export function buildPlaceView(
  player: PlayerRecord,
  unlockedLocations: string[],
  cores: MapRegionId[]
) {
  const node = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const region = MAP_REGIONS[node.regionId];
  const unlockedSet = new Set(unlockedLocations);
  const monsters = getZoneMonsters(node).map((m) => `${m.name} (\`${m.element}\`)`).join(", ");
  const boss = getZoneBoss(node);
  const allExits = [...node.nextExits, ...node.sideExits];
  const exitText =
    allExits.length > 0
      ? allExits.map((id) => (unlockedSet.has(id) ? `✅ \`${id}\`` : `🔒 \`${id}\``)).join(" · ")
      : "None (Branch Finale / Crater)";

  const container = new ContainerBuilder()
    .setAccentColor(Number.parseInt(region.accent.slice(1), 16))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          `## 📍 ${node.id} · ${node.name}`,
          `**Realm:** ${MAP_REALMS[node.realm].title} — **Region:** ${region.name}`,
          `**Level Band:** \`${node.minLevel}–${node.maxLevel}\` · **Boss:** 💀 **${boss.name}** · **Soul Cores:** 💎 \`${cores.length}/5\``,
        ].join("\n")
      )
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          `**Monsters:** ${monsters}`,
          `**Forward Exits:** ${exitText}`,
          `**Purse:** Level **${player.level}** (\`${player.xp}/${xpForNextLevel(player.level) || "MAX"} XP\`) · Gold: **${player.gold.toLocaleString()}** · Kills: **${player.kills}**`,
        ].join("\n")
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`combat:map:${player.userId}:${node.realm}`).setLabel("Open Map").setStyle(ButtonStyle.Primary)
      )
    );

  return v2Reply(container);
}

export function buildCooldownsView(player: PlayerRecord, ephemeral = false) {
  const now = Date.now();
  const lines = (["fight", "boss", "battle"] as const).map((kind) => {
    const iso = kind === "fight" ? player.lastFightAt : kind === "boss" ? player.lastBossAt : player.lastBattleAt;
    const rem = getCooldownRemainingMs(iso, COOLDOWN_MS[kind], now);
    const label = kind === "fight" ? "⚔️ Fight (`30s`)" : kind === "boss" ? "💀 Boss (`5m`)" : "🔥 Battle (`15m`)";
    return rem === 0 ? `✅ ${label} — **Ready**` : `⏳ ${label} — Ready in **${formatDurationCompact(rem)}**`;
  });

  const container = new ContainerBuilder()
    .setAccentColor(0xd6b36a)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ⏱️ Action Cooldowns\n${lines.join("\n")}`));

  return v2Reply(container, [], ephemeral);
}

export function buildCombatPayload(
  player: PlayerRecord & { classId: ClassId },
  outcome: CombatResult,
  meta: {
    levelsGained: number;
    newlyUnlockedLocations: string[];
    newlyGrantedCore: boolean;
    oldLevel: number;
  }
) {
  const cls = CLASSES[player.classId];
  const node = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const newTier = getEvolutionTier(player.classId, player.level);
  const oldTier = getEvolutionTier(player.classId, meta.oldLevel);
  const evolved = newTier.tier > oldTier.tier;

  const titlePrefix = outcome.mode === "boss" ? "Boss" : outcome.mode === "battle" ? "Battle" : "Fight";
  const color = !outcome.won
    ? 0x9e2b38
    : evolved
      ? Number.parseInt(newTier.accent.slice(1), 16)
      : 0x4ad493;

  const rewardLines: string[] = [];
  rewardLines.push(
    `**XP:** \`+${outcome.xpGained}\` (${player.level >= MAX_LEVEL ? "MAX LEVEL" : `Lv ${player.level} · ${player.xp}/${xpForNextLevel(player.level)} XP`})`
  );
  if (outcome.goldGained > 0) {
    rewardLines.push(`**Gold:** \`+${outcome.goldGained}\` (Total: \`${player.gold.toLocaleString()}\`)`);
  }
  if (meta.levelsGained > 0) {
    rewardLines.push(`⬆️ **LEVEL UP!** Lv \`${meta.oldLevel}\` → Lv \`${player.level}\``);
  }
  if (evolved) {
    rewardLines.push(
      `✨ **CLASS EVOLUTION! Tier ${newTier.tier}/6 — ${newTier.title}** (${newTier.gloss})! Run \`/profile\` to see your new look!`
    );
  }
  if (meta.newlyUnlockedLocations.length > 0) {
    const names = meta.newlyUnlockedLocations
      .map((id) => `\`${id}\` (${getMapNode(id)?.name ?? id})`)
      .join(", ");
    rewardLines.push(`🗝️ **Exit Discovered:** Unlocked ${names}!`);
  }
  if (meta.newlyGrantedCore) {
    const regName = MAP_REGIONS[node.regionId].name;
    rewardLines.push(`💎 **SOUL CORE CLAIMED!** Absorbed the **${regName}** Soul Core!`);
  }

  const headerMarkdown = [
    outcome.won
      ? `### ${cls.emoji} ${titlePrefix} Victory · ${outcome.enemyName} (${node.id})`
      : `### 💀 ${titlePrefix} Defeat · ${outcome.enemyName} (${node.id})`,
    `**Element:** \`${outcome.enemyElement}\` · **HP:** \`${outcome.playerHpLeft}/${outcome.playerMaxHp}\` · **MP:** \`${outcome.playerMpLeft}/${outcome.playerMaxMp}\` · **Turns:** \`${outcome.turns}\``,
  ].join("\n");

  const spriteBuffer = getEnemySpriteBuffer(outcome.enemyId);
  const files: AttachmentBuilder[] = [];
  const container = new ContainerBuilder().setAccentColor(color);

  if (spriteBuffer) {
    files.push(new AttachmentBuilder(spriteBuffer, { name: "enemy.png" }));
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerMarkdown))
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL("attachment://enemy.png").setDescription(outcome.enemyName)
        )
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(headerMarkdown));
  }

  container
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(outcome.highlights.join("\n")))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**${outcome.won ? "Rewards & Progress" : "Aftermath"}**\n${rewardLines.join("\n")}`)
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`combat:again:${player.userId}:${outcome.mode}`).setLabel(`${titlePrefix} Again`).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`combat:map:${player.userId}:${node.realm}`).setLabel("Open Map").setStyle(ButtonStyle.Secondary)
      )
    );

  return v2Reply(container, files);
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

  const container = new ContainerBuilder()
    .setAccentColor(Number.parseInt(tier.accent.slice(1), 16))
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL("attachment://preview-card.png").setDescription(`${cls.name} Lv ${level}`)
      )
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### Card Preview · ${cls.name} (Lv ${level})\n**Evolution:** Tier ${tier.tier}/6 — **${tier.title}** (${tier.gloss})`
      )
    );

  return v2Reply(container, [file]);
}

export function buildRoadmapView(player: PlayerRecord & { classId: ClassId }, ephemeral = true) {
  const cls = CLASSES[player.classId];
  const lines = cls.tiers.map((t) => {
    const unlocked = player.level >= t.minLevel;
    const marker = unlocked ? "✅" : "🔒";
    const range = t.minLevel === 100 ? "Lv 100" : `Lv ${t.minLevel}–${t.maxLevel}`;
    return `${marker} **Tier ${t.tier} (${range})** — ${t.title} *(${t.gloss})*\n> ${t.motto}`;
  });

  const container = new ContainerBuilder()
    .setAccentColor(Number.parseInt(getEvolutionTier(player.classId, player.level).accent.slice(1), 16))
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${cls.emoji} ${cls.name} Evolution Roadmap *(Lv ${player.level}/${MAX_LEVEL})*\n\n${lines.join("\n\n")}`
      )
    );

  return v2Reply(container, [], ephemeral);
}

export function buildHelpView(prefix: string, isOwner: boolean, ephemeral = false) {
  const coreCommands = [
    `\`${prefix}start\` / \`/start\` — Accept rules and pick \`Mage\`, \`Strength\`, or \`Dex\``,
    `\`${prefix}profile [@user]\` (\`${prefix}p\`) / \`/profile\` — View your Ryoku profile card`,
    `\`${prefix}map\` (\`${prefix}m\`) / \`/map\` — Open the interactive realm map (Main, Relic, Abyss)`,
    `\`${prefix}travel <zone>\` (\`${prefix}t\`) / \`/travel\` — Move to an unlocked zone (\`D2\`, \`S1\`, etc.)`,
    `\`${prefix}place\` (\`${prefix}loc\`) / \`/place\` — Inspect current zone monsters, boss & exits`,
    `\`${prefix}fight\` (\`${prefix}f\`) — 30s CD · Fight monster for XP, Gold & exit discovery`,
    `\`${prefix}boss\` (\`${prefix}b\`) — 5m CD · Slay zone boss to guarantee exit unlocks`,
    `\`${prefix}battle\` — 15m CD · 3-wave gauntlet to claim **Soul Cores**`,
    `\`${prefix}cd\` / \`/cooldowns\` — Check combat readiness`,
  ].join("\n");

  const classLines = CLASS_LIST.map((c) => `${c.emoji} **${c.name}** — ${c.dundorStyle}`).join("\n");

  const container = new ContainerBuilder()
    .setAccentColor(0xe9bd6a)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("## 📖 Ashenspire Game Bot Commands\nUse either **prefix commands** or **slash commands** below.")
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Core Gameplay**\n${coreCommands}`))
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Starter Classes (Evolve every 20 levels, max 100)**\n${classLines}`));

  if (isOwner) {
    const ownerCmds = [
      `\`${prefix}setlevel [@user] <1-100>\` / \`/owner setlevel\``,
      `\`${prefix}setclass [@user] <mage|strength|dex>\` / \`/owner setclass\``,
      `\`${prefix}clearcd [@user]\` / \`/owner clearcd\` — Reset combat cooldowns`,
      `\`${prefix}clear [@user]\` / \`/owner clear\` — Wipe registration/profile`,
      `\`${prefix}preview <mage|strength|dex> <1-100>\` / \`/owner preview\``,
    ].join("\n");
    container
      .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Owner Testing Commands**\n${ownerCmds}`));
  }

  return v2Reply(container, [], ephemeral);
}
