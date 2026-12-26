import {
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Message,
  type User,
} from "discord.js";
import type { BotConfig } from "../config.ts";
import type { GameDatabase, PlayerRecord } from "../db/database.ts";
import { CLASSES, MAX_LEVEL, clampLevel, isClassId, type ClassId } from "../game/classes.ts";
import { runCombatEncounter, type CombatMode } from "../game/combat.ts";
import { COOLDOWN_MS, formatDurationCompact, getCooldownRemainingMs } from "../game/progression.ts";
import { getMapNode, type MapRealmId } from "../game/worldMap.ts";
import { emoji } from "./emojis.ts";
import { v2Notice } from "./v2.ts";
import {
  buildAgreementView,
  buildClassSelectView,
  buildCombatPayload,
  buildCooldownsView,
  buildDeclinedView,
  buildHelpView,
  buildMapPayload,
  buildPlaceView,
  buildPreviewPayload,
  buildProfilePayload,
  buildRoadmapView,
  canAccessAbyssRealm,
  canAccessRelicRealm,
} from "./views.ts";

export interface BotContext {
  db: GameDatabase;
  config: BotConfig;
  ownerIds: Set<string>;
}

export async function resolveOwnerIds(client: Client, configured: Set<string>): Promise<Set<string>> {
  const owners = new Set(configured);
  try {
    const app = await client.application?.fetch();
    if (app?.owner) {
      if ("members" in app.owner) {
        for (const member of app.owner.members.values()) {
          owners.add(member.id);
        }
      } else {
        owners.add(app.owner.id);
      }
    }
  } catch {
    // Non-fatal; rely on BOT_OWNER_ID from .env
  }
  return owners;
}

function isOwner(ctx: BotContext, userId: string): boolean {
  return ctx.ownerIds.has(userId);
}

function parseMentionId(token: string | undefined): string | null {
  if (!token) return null;
  const match = /^<@!?(\d+)>$/.exec(token.trim());
  if (match) return match[1];
  if (/^\d{17,20}$/.test(token.trim())) return token.trim();
  return null;
}

async function fetchUserSafe(client: Client, userId: string): Promise<User | null> {
  try {
    return await client.users.fetch(userId);
  } catch {
    return null;
  }
}

function executeTravel(
  ctx: BotContext,
  player: PlayerRecord,
  rawTargetId: string
): { ok: true; updated: PlayerRecord; destName: string } | { ok: false; reason: string } {
  const destId = rawTargetId.trim().toUpperCase();
  const node = getMapNode(destId);
  if (!node) {
    return { ok: false, reason: `Unknown zone \`${destId}\`. Open \`${ctx.config.prefix}map\` to see valid zones.` };
  }

  ctx.db.ensureStarterState(player.userId, player.level);
  const unlocked = new Set(ctx.db.getUnlockedLocations(player.userId));
  const owner = isOwner(ctx, player.userId);

  if (node.realm === "relic" && !canAccessRelicRealm(player, unlocked, owner)) {
    return { ok: false, reason: `${emoji("lock")}   **relic realms** unlock at **level 100** & **uc (shattered crater)**.` };
  }
  if (node.realm === "abyss" && !canAccessAbyssRealm(player, unlocked, owner)) {
    return { ok: false, reason: `${emoji("lock")}   **the abyss** unlocks at **level 85** or upon reaching **d10 (sanctum of the reaper)**.` };
  }

  const isRealmGate = (node.id === "AW1" || node.id === "A1") && !unlocked.has(node.id);
  if (isRealmGate) {
    ctx.db.unlockLocations(player.userId, [node.id]);
    unlocked.add(node.id);
  }

  if (!owner && !unlocked.has(destId)) {
    return {
      ok: false,
      reason: `${emoji("lock")}   zone \`${destId} · ${node.name}\` is not unlocked yet — fight or defeat the preceding boss guardian first.`,
    };
  }

  if (owner && !unlocked.has(destId)) {
    ctx.db.unlockLocations(player.userId, [destId]);
  }

  const updated = ctx.db.movePlayerTo(player.userId, destId)!;
  return { ok: true, updated, destName: `${node.id} · ${node.name}` };
}

function executeCombatAction(
  ctx: BotContext,
  player: PlayerRecord & { classId: ClassId },
  mode: CombatMode
) {
  ctx.db.ensureStarterState(player.userId, player.level);
  const rem = getCooldownRemainingMs(ctx.db.getCooldownIso(player, mode), COOLDOWN_MS[mode]);
  if (rem > 0) {
    return {
      ok: false as const,
      reason: `${emoji("clock")} | **${player.username}**, \`${mode}\` is on cooldown — ready in **${formatDurationCompact(rem)}**.`,
    };
  }

  const node = getMapNode(player.currentLocation) ?? getMapNode("D1")!;
  const result = runCombatEncounter({
    classId: player.classId,
    level: player.level,
    node,
    mode,
  });

  const unlockCandidates: string[] = [];
  if (result.won && result.discoveredExit) {
    unlockCandidates.push(...node.nextExits, ...node.sideExits);
  }

  const saved = ctx.db.recordCombatOutcome(player.userId, {
    mode,
    locationId: node.id,
    won: result.won,
    xpGained: result.xpGained,
    goldGained: result.goldGained,
    unlockCandidates,
    soulCoreRegion: result.grantedSoulCore ? node.regionId : undefined,
  });

  return {
    ok: true as const,
    payload: buildCombatPayload(saved.player as PlayerRecord & { classId: ClassId }, result, {
      levelsGained: saved.levelsGained,
      newlyUnlockedLocations: saved.newlyUnlockedLocations,
      newlyGrantedCore: saved.newlyGrantedCore,
      oldLevel: player.level,
    }),
  };
}

async function replyProfileForPlayer(
  db: GameDatabase,
  player: PlayerRecord & { classId: ClassId },
  discordUser?: User | null,
  headingNote?: string
) {
  db.ensureStarterState(player.userId, player.level);
  return buildProfilePayload(player, discordUser, headingNote, {
    unlockedBadges: db.getPlayerBadges(player.userId),
    coresCount: db.getPlayerCores(player.userId).length,
  });
}

export async function handleSlashCommand(ctx: BotContext, interaction: ChatInputCommandInteraction): Promise<void> {
  const { commandName } = interaction;

  if (commandName === "start") {
    const existing = ctx.db.getPlayer(interaction.user.id);
    if (ctx.db.isRegistered(existing)) {
      await interaction.deferReply();
      const payload = await replyProfileForPlayer(
        ctx.db,
        existing,
        interaction.user,
        "You are already registered! Here is your current profile card:"
      );
      await interaction.editReply(payload);
      return;
    }

    if (existing?.acceptedTermsAt) {
      await interaction.reply(buildClassSelectView(interaction.user.id));
      return;
    }

    await interaction.reply(buildAgreementView(interaction.user.id));
    return;
  }

  if (commandName === "profile") {
    const targetUser = interaction.options.getUser("user") ?? interaction.user;
    const player = ctx.db.getPlayer(targetUser.id);
    if (!ctx.db.isRegistered(player)) {
      const msg =
        targetUser.id === interaction.user.id
          ? `You haven't registered yet! Run \`${ctx.config.prefix}start\` or \`/start\` first.`
          : `**${targetUser.username}** hasn't registered yet.`;
      await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply();
    const payload = await replyProfileForPlayer(ctx.db, player, targetUser);
    await interaction.editReply(payload);
    return;
  }

  if (commandName === "map") {
    const player = ctx.db.getPlayer(interaction.user.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: `Run \`${ctx.config.prefix}start\` or \`/start\` first!`, flags: MessageFlags.Ephemeral });
      return;
    }
    ctx.db.ensureStarterState(player.userId, player.level);
    const realm = (interaction.options.getString("realm") as MapRealmId | null) ?? undefined;
    await interaction.deferReply();
    const payload = buildMapPayload(player, {
      realm,
      unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
      cores: ctx.db.getPlayerCores(player.userId),
      isOwner: isOwner(ctx, player.userId),
    });
    await interaction.editReply(payload);
    return;
  }

  if (commandName === "travel") {
    const player = ctx.db.getPlayer(interaction.user.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: `Run \`${ctx.config.prefix}start\` or \`/start\` first!`, flags: MessageFlags.Ephemeral });
      return;
    }
    const zone = interaction.options.getString("zone", true);
    const res = executeTravel(ctx, player, zone);
    if (!res.ok) {
      await interaction.reply(v2Notice(res.reason, true));
      return;
    }
    await interaction.deferReply();
    const destNode = getMapNode(res.updated.currentLocation);
    const payload = buildMapPayload(res.updated, {
      realm: destNode?.realm,
      unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
      cores: ctx.db.getPlayerCores(player.userId),
      isOwner: isOwner(ctx, player.userId),
      notice: `${emoji("pin")} arrived at **${res.destName}**.`,
    });
    await interaction.editReply(payload);
    return;
  }

  if (commandName === "place") {
    const player = ctx.db.getPlayer(interaction.user.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: `Run \`${ctx.config.prefix}start\` or \`/start\` first!`, flags: MessageFlags.Ephemeral });
      return;
    }
    ctx.db.ensureStarterState(player.userId, player.level);
    await interaction.reply(
      buildPlaceView(player, ctx.db.getUnlockedLocations(player.userId), ctx.db.getPlayerCores(player.userId))
    );
    return;
  }

  if (commandName === "fight" || commandName === "boss" || commandName === "battle") {
    const player = ctx.db.getPlayer(interaction.user.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: `Run \`${ctx.config.prefix}start\` or \`/start\` first!`, flags: MessageFlags.Ephemeral });
      return;
    }
    const res = executeCombatAction(ctx, player, commandName as CombatMode);
    if (!res.ok) {
      await interaction.reply({ content: res.reason, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
      return;
    }
    await interaction.reply(res.payload);
    return;
  }

  if (commandName === "cooldowns") {
    const player = ctx.db.getPlayer(interaction.user.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: `Run \`${ctx.config.prefix}start\` or \`/start\` first!`, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply(buildCooldownsView(player, true));
    return;
  }

  if (commandName === "help") {
    await interaction.reply(buildHelpView(ctx.config.prefix, isOwner(ctx, interaction.user.id), true));
    return;
  }

  if (commandName === "owner") {
    if (!isOwner(ctx, interaction.user.id)) {
      await interaction.reply({ content: "Only the bot owner can use `/owner` commands.", flags: MessageFlags.Ephemeral });
      return;
    }

    const sub = interaction.options.getSubcommand();
    if (sub === "preview") {
      const rawClass = interaction.options.getString("class", true);
      const level = interaction.options.getInteger("level", true);
      if (!isClassId(rawClass)) return;
      await interaction.deferReply();
      const payload = buildPreviewPayload(rawClass, level, interaction.user.globalName || interaction.user.username);
      await interaction.editReply(payload);
      return;
    }

    const targetUser = interaction.options.getUser("user") ?? interaction.user;

    if (sub === "clear") {
      const deleted = ctx.db.clearPlayer(targetUser.id);
      await interaction.reply({
        content: deleted
          ? `Cleared registration & profile for **${targetUser.username}** (\`${targetUser.id}\`).`
          : `No saved profile found for **${targetUser.username}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === "clearcd") {
      const cleared = ctx.db.clearCooldowns(targetUser.id);
      await interaction.reply({
        content: cleared
          ? `Reset combat cooldowns for **${targetUser.username}**.`
          : `No saved profile found for **${targetUser.username}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const player = ctx.db.getPlayer(targetUser.id);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({
        content: `**${targetUser.username}** is not registered yet. Have them run \`/start\` first (or use \`/owner preview\`).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === "setlevel") {
      const level = interaction.options.getInteger("level", true);
      const updated = ctx.db.setLevel(targetUser.id, level);
      if (!updated || !ctx.db.isRegistered(updated)) return;
      await interaction.deferReply();
      const payload = await replyProfileForPlayer(
        ctx.db,
        updated,
        targetUser,
        `Owner updated **${targetUser.username}** to **Level ${updated.level}/${MAX_LEVEL}**.`
      );
      await interaction.editReply(payload);
      return;
    }

    if (sub === "setclass") {
      const rawClass = interaction.options.getString("class", true);
      if (!isClassId(rawClass)) return;
      const updated = ctx.db.setClass(targetUser.id, rawClass);
      if (!updated || !ctx.db.isRegistered(updated)) return;
      await interaction.deferReply();
      const payload = await replyProfileForPlayer(
        ctx.db,
        updated,
        targetUser,
        `Owner switched **${targetUser.username}** to **${CLASSES[rawClass].name}**.`
      );
      await interaction.editReply(payload);
    }
  }
}

export async function handleButtonInteraction(ctx: BotContext, interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split(":");
  const [scope, action, targetUserId, extra] = parts;

  if (scope === "reg") {
    if (interaction.user.id !== targetUserId) {
      await interaction.reply({
        content: `This registration menu belongs to <@${targetUserId}>. Run \`${ctx.config.prefix}start\` or \`/start\` for yourself.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (action === "decline") {
      await interaction.update(buildDeclinedView());
      return;
    }

    if (action === "accept") {
      const displayName = interaction.user.globalName || interaction.user.username;
      const existing = ctx.db.getPlayer(interaction.user.id);
      if (ctx.db.isRegistered(existing)) {
        await interaction.deferUpdate();
        const payload = await replyProfileForPlayer(ctx.db, existing, interaction.user, "You are already registered:");
        await interaction.editReply(payload);
        return;
      }

      ctx.db.acceptTerms(interaction.user.id, displayName);
      await interaction.update(buildClassSelectView(interaction.user.id));
      return;
    }

    if (action === "class" && extra && isClassId(extra)) {
      const existing = ctx.db.getPlayer(interaction.user.id);
      if (!existing?.acceptedTermsAt) {
        await interaction.update(buildAgreementView(interaction.user.id));
        return;
      }
      if (ctx.db.isRegistered(existing)) {
        await interaction.deferUpdate();
        const payload = await replyProfileForPlayer(ctx.db, existing, interaction.user, "You already chose a class:");
        await interaction.editReply(payload);
        return;
      }

      await interaction.deferUpdate();
      const displayName = interaction.user.globalName || interaction.user.username;
      const registered = ctx.db.chooseClass(interaction.user.id, displayName, extra);
      if (!ctx.db.isRegistered(registered)) return;

      const payload = await replyProfileForPlayer(
        ctx.db,
        registered,
        interaction.user,
        `Registration complete! Welcome as a **${CLASSES[extra].name}** (Level 1) at \`D1 · Dank Cellars\`.`
      );
      await interaction.editReply(payload);
      return;
    }
  }

  if (scope === "profile") {
    const player = ctx.db.getPlayer(targetUserId);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: "That profile no longer exists.", flags: MessageFlags.Ephemeral });
      return;
    }

    if (action === "roadmap") {
      await interaction.reply(buildRoadmapView(player, true));
      return;
    }

    if (action === "refresh") {
      await interaction.deferUpdate();
      const targetUser = await fetchUserSafe(interaction.client, targetUserId);
      const payload = await replyProfileForPlayer(ctx.db, player, targetUser);
      await interaction.editReply(payload);
      return;
    }
  }

  if (scope === "map" || scope === "combat") {
    if (interaction.user.id !== targetUserId) {
      await interaction.reply({
        content: `Run \`${ctx.config.prefix}map\` or \`/fight\` to act for yourself.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const player = ctx.db.getPlayer(targetUserId);
    if (!ctx.db.isRegistered(player)) {
      await interaction.reply({ content: "Register first with `/start`.", flags: MessageFlags.Ephemeral });
      return;
    }

    ctx.db.ensureStarterState(player.userId, player.level);

    if (scope === "combat" && action === "again" && (extra === "fight" || extra === "boss" || extra === "battle")) {
      const res = executeCombatAction(ctx, player, extra);
      if (!res.ok) {
        await interaction.reply({ content: res.reason, flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.reply(res.payload);
      return;
    }

    if (scope === "combat" && action === "map") {
      const realm = (extra as MapRealmId | undefined) ?? undefined;
      await interaction.deferReply();
      const payload = buildMapPayload(player, {
        realm,
        unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
        cores: ctx.db.getPlayerCores(player.userId),
        isOwner: isOwner(ctx, player.userId),
      });
      await interaction.editReply(payload);
      return;
    }

    if (action === "realm" && (extra === "main" || extra === "relic" || extra === "abyss")) {
      await interaction.deferUpdate();
      const payload = buildMapPayload(player, {
        realm: extra,
        unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
        cores: ctx.db.getPlayerCores(player.userId),
        isOwner: isOwner(ctx, player.userId),
      });
      await interaction.editReply(payload);
      return;
    }

    if (action === "move" && extra) {
      const res = executeTravel(ctx, player, extra);
      if (!res.ok) {
        await interaction.reply(v2Notice(res.reason, true));
        return;
      }
      await interaction.deferUpdate();
      const destNode = getMapNode(res.updated.currentLocation);
      const payload = buildMapPayload(res.updated, {
        realm: destNode?.realm,
        unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
        cores: ctx.db.getPlayerCores(player.userId),
        isOwner: isOwner(ctx, player.userId),
        notice: `${emoji("pin")} moved to **${res.destName}**.`,
      });
      await interaction.editReply(payload);
    }
  }
}

export async function handlePrefixMessage(ctx: BotContext, message: Message): Promise<void> {
  if (message.author.bot) return;
  const prefix = ctx.config.prefix;
  if (!message.content.startsWith(prefix)) return;

  const rawBody = message.content.slice(prefix.length).trim();
  if (!rawBody) return;

  const args = rawBody.split(/\s+/);
  const cmd = args.shift()?.toLowerCase();
  if (!cmd) return;

  if (cmd === "start" || cmd === "register") {
    const existing = ctx.db.getPlayer(message.author.id);
    if (ctx.db.isRegistered(existing)) {
      const payload = await replyProfileForPlayer(
        ctx.db,
        existing,
        message.author,
        "You are already registered! Here is your current profile card:"
      );
      await message.reply(payload);
      return;
    }
    if (existing?.acceptedTermsAt) {
      await message.reply(buildClassSelectView(message.author.id));
      return;
    }
    await message.reply(buildAgreementView(message.author.id));
    return;
  }

  if (cmd === "profile" || cmd === "p" || cmd === "card") {
    const targetId = parseMentionId(args[0]) ?? message.author.id;
    const player = ctx.db.getPlayer(targetId);
    if (!ctx.db.isRegistered(player)) {
      const text =
        targetId === message.author.id
          ? `You haven't registered yet! Use \`${prefix}start\` first.`
          : "That player hasn't registered yet.";
      await message.reply(text);
      return;
    }

    const targetUser = targetId === message.author.id ? message.author : await fetchUserSafe(message.client, targetId);
    const payload = await replyProfileForPlayer(ctx.db, player, targetUser);
    await message.reply(payload);
    return;
  }

  if (cmd === "map" || cmd === "m") {
    const player = ctx.db.getPlayer(message.author.id);
    if (!ctx.db.isRegistered(player)) {
      await message.reply(`Use \`${prefix}start\` first.`);
      return;
    }
    ctx.db.ensureStarterState(player.userId, player.level);
    const arg = args[0]?.toLowerCase();
    const realm: MapRealmId | undefined = arg === "main" || arg === "relic" || arg === "abyss" ? arg : undefined;
    const payload = buildMapPayload(player, {
      realm,
      unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
      cores: ctx.db.getPlayerCores(player.userId),
      isOwner: isOwner(ctx, player.userId),
    });
    await message.reply(payload);
    return;
  }

  if (cmd === "travel" || cmd === "t" || cmd === "go") {
    const player = ctx.db.getPlayer(message.author.id);
    if (!ctx.db.isRegistered(player)) {
      await message.reply(`Use \`${prefix}start\` first.`);
      return;
    }
    const zone = args[0];
    if (!zone) {
      await message.reply(`Usage: \`${prefix}travel <zoneId>\` (e.g. \`${prefix}travel D2\`)`);
      return;
    }
    const res = executeTravel(ctx, player, zone);
    if (!res.ok) {
      await message.reply(v2Notice(res.reason));
      return;
    }
    const destNode = getMapNode(res.updated.currentLocation);
    const payload = buildMapPayload(res.updated, {
      realm: destNode?.realm,
      unlockedLocations: ctx.db.getUnlockedLocations(player.userId),
      cores: ctx.db.getPlayerCores(player.userId),
      isOwner: isOwner(ctx, player.userId),
      notice: `${emoji("pin")} arrived at **${res.destName}**.`,
    });
    await message.reply(payload);
    return;
  }

  if (cmd === "place" || cmd === "loc" || cmd === "location") {
    const player = ctx.db.getPlayer(message.author.id);
    if (!ctx.db.isRegistered(player)) {
      await message.reply(`Use \`${prefix}start\` first.`);
      return;
    }
    ctx.db.ensureStarterState(player.userId, player.level);
    await message.reply(
      buildPlaceView(player, ctx.db.getUnlockedLocations(player.userId), ctx.db.getPlayerCores(player.userId))
    );
    return;
  }

  if (cmd === "fight" || cmd === "f" || cmd === "boss" || cmd === "b" || cmd === "battle") {
    const player = ctx.db.getPlayer(message.author.id);
    if (!ctx.db.isRegistered(player)) {
      await message.reply(`Use \`${prefix}start\` first.`);
      return;
    }
    const mode: CombatMode = cmd === "boss" || cmd === "b" ? "boss" : cmd === "battle" ? "battle" : "fight";
    const res = executeCombatAction(ctx, player, mode);
    if (!res.ok) {
      await message.reply(res.reason);
      return;
    }
    await message.reply(res.payload);
    return;
  }

  if (cmd === "cooldowns" || cmd === "cd") {
    const player = ctx.db.getPlayer(message.author.id);
    if (!ctx.db.isRegistered(player)) {
      await message.reply(`Use \`${prefix}start\` first.`);
      return;
    }
    await message.reply(buildCooldownsView(player, false));
    return;
  }

  if (cmd === "help" || cmd === "h") {
    await message.reply(buildHelpView(prefix, isOwner(ctx, message.author.id), false));
    return;
  }

  // Owner testing commands
  if (cmd === "setlevel" || cmd === "setlvl") {
    if (!isOwner(ctx, message.author.id)) {
      await message.reply("Only the bot owner can use `setlevel`.");
      return;
    }

    const maybeMention = parseMentionId(args[0]);
    const targetId = maybeMention ?? message.author.id;
    const levelArg = maybeMention ? args[1] : args[0];
    const parsedLevel = Number.parseInt(levelArg ?? "", 10);

    if (!Number.isFinite(parsedLevel) || parsedLevel < 1 || parsedLevel > MAX_LEVEL) {
      await message.reply(`Usage: \`${prefix}setlevel [@user] <1-100>\``);
      return;
    }

    const player = ctx.db.getPlayer(targetId);
    if (!ctx.db.isRegistered(player)) {
      await message.reply("Target user is not registered yet.");
      return;
    }

    const updated = ctx.db.setLevel(targetId, clampLevel(parsedLevel));
    if (!updated || !ctx.db.isRegistered(updated)) return;
    const targetUser = targetId === message.author.id ? message.author : await fetchUserSafe(message.client, targetId);
    const payload = await replyProfileForPlayer(
      ctx.db,
      updated,
      targetUser,
      `Owner updated **${targetUser?.username ?? updated.username}** to **Level ${updated.level}/${MAX_LEVEL}**.`
    );
    await message.reply(payload);
    return;
  }

  if (cmd === "setclass") {
    if (!isOwner(ctx, message.author.id)) {
      await message.reply("Only the bot owner can use `setclass`.");
      return;
    }

    const maybeMention = parseMentionId(args[0]);
    const targetId = maybeMention ?? message.author.id;
    const classArg = (maybeMention ? args[1] : args[0])?.toLowerCase();

    if (!classArg || !isClassId(classArg)) {
      await message.reply(`Usage: \`${prefix}setclass [@user] <mage|strength|dex>\``);
      return;
    }

    const player = ctx.db.getPlayer(targetId);
    if (!ctx.db.isRegistered(player)) {
      await message.reply("Target user is not registered yet.");
      return;
    }

    const updated = ctx.db.setClass(targetId, classArg);
    if (!updated || !ctx.db.isRegistered(updated)) return;
    const targetUser = targetId === message.author.id ? message.author : await fetchUserSafe(message.client, targetId);
    const payload = await replyProfileForPlayer(
      ctx.db,
      updated,
      targetUser,
      `Owner switched **${targetUser?.username ?? updated.username}** to **${CLASSES[classArg].name}**.`
    );
    await message.reply(payload);
    return;
  }

  if (cmd === "clearcd") {
    if (!isOwner(ctx, message.author.id)) {
      await message.reply("Only the bot owner can use `clearcd`.");
      return;
    }

    const targetId = parseMentionId(args[0]) ?? message.author.id;
    const cleared = ctx.db.clearCooldowns(targetId);
    await message.reply(
      cleared ? `Reset combat cooldowns for <@${targetId}>.` : `No saved profile found for <@${targetId}>.`
    );
    return;
  }

  if (cmd === "clear" || cmd === "reset") {
    if (!isOwner(ctx, message.author.id)) {
      await message.reply("Only the bot owner can use `clear`.");
      return;
    }

    const targetId = parseMentionId(args[0]) ?? message.author.id;
    const deleted = ctx.db.clearPlayer(targetId);
    await message.reply(
      deleted
        ? `Cleared registration & profile for <@${targetId}> (\`${targetId}\`).`
        : `No saved profile found for <@${targetId}>.`
    );
    return;
  }

  if (cmd === "preview") {
    if (!isOwner(ctx, message.author.id)) {
      await message.reply("Only the bot owner can use `preview`.");
      return;
    }

    const rawClass = args[0]?.toLowerCase() ?? "";
    const rawLevel = Number.parseInt(args[1] ?? "", 10);
    if (!isClassId(rawClass) || !Number.isFinite(rawLevel) || rawLevel < 1 || rawLevel > MAX_LEVEL) {
      await message.reply(`Usage: \`${prefix}preview <mage|strength|dex> <1-100>\``);
      return;
    }

    const payload = buildPreviewPayload(rawClass, rawLevel, message.author.globalName || message.author.username);
    await message.reply(payload);
  }
}
