import "dotenv/config";
import path from "node:path";

export interface BotConfig {
  token: string;
  clientId: string;
  guildId: string;
  prefix: string;
  databasePath: string;
  ownerIds: Set<string>;
}

export function loadConfig(requireAuth = true): BotConfig {
  const token = (process.env.DISCORD_TOKEN ?? "").trim();
  const clientId = (process.env.DISCORD_CLIENT_ID ?? "").trim();
  const guildId = (process.env.DISCORD_GUILD_ID ?? "").trim();
  const prefix = (process.env.BOT_PREFIX ?? "!").trim() || "!";
  const databasePath = path.resolve(process.env.DATABASE_PATH ?? "./data/game.db");

  const ownerIds = new Set(
    (process.env.BOT_OWNER_ID ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== "your_discord_user_id_here")
  );

  if (requireAuth) {
    if (!token || token === "your_bot_token_here") {
      throw new Error("DISCORD_TOKEN is missing (set it in .env or host Environment variables).");
    }
  }

  return {
    token,
    clientId,
    guildId,
    prefix,
    databasePath,
    ownerIds,
  };
}
