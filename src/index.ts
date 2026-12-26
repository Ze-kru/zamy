import { Events, Client, GatewayIntentBits } from "discord.js";
import { syncApplicationEmojis, whenEmojisReady } from "./bot/emojis.ts";
import {
  handleButtonInteraction,
  handlePrefixMessage,
  handleSlashCommand,
  resolveOwnerIds,
  type BotContext,
} from "./bot/handlers.ts";
import { loadConfig } from "./config.ts";
import { GameDatabase } from "./db/database.ts";
import { deploySlashCommands } from "./deployCommands.ts";

async function main(): Promise<void> {
  const config = loadConfig(true);
  const db = new GameDatabase(config.databasePath);

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  const ctx: BotContext = {
    db,
    config,
    ownerIds: new Set(config.ownerIds),
  };

  client.once(Events.ClientReady, async (readyClient) => {
    ctx.ownerIds = await resolveOwnerIds(readyClient, config.ownerIds);
    console.log(`Logged in as ${readyClient.user.tag} | Prefix: ${config.prefix}`);
    console.log(`Owner IDs: ${ctx.ownerIds.size > 0 ? Array.from(ctx.ownerIds).join(", ") : "(none resolved)"}`);

    try {
      const emojiSync = await syncApplicationEmojis(readyClient);
      console.log(`Custom emojis synced: ${emojiSync.total} active (${emojiSync.uploaded} newly uploaded).`);
    } catch (err) {
      console.warn("Application emoji sync failed:", err);
    }

    if (config.clientId && config.clientId !== "your_client_id_here") {
      try {
        const res = await deploySlashCommands(config.token, config.clientId, config.guildId || undefined);
        console.log(
          `Synced ${res.count} slash commands (${res.scope}${config.guildId ? ` ${config.guildId}` : ""}).`
        );
      } catch (err) {
        console.warn("Could not auto-sync slash commands:", err);
      }
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    try {
      await whenEmojisReady();
      await handlePrefixMessage(ctx, message);
    } catch (err) {
      console.error("Prefix command error:", err);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      await whenEmojisReady();
      if (interaction.isChatInputCommand()) {
        await handleSlashCommand(ctx, interaction);
      } else if (interaction.isButton()) {
        await handleButtonInteraction(ctx, interaction);
      }
    } catch (err) {
      console.error("Interaction error:", err);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "Something went wrong handling that action.", ephemeral: true });
      }
    }
  });

  const shutdown = () => {
    console.log("Shutting down...");
    db.close();
    client.destroy();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await client.login(config.token);
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
