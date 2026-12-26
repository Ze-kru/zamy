import { REST, Routes } from "discord.js";
import { slashCommands } from "./bot/slashDefinitions.ts";
import { loadConfig } from "./config.ts";

export async function deploySlashCommands(
  token: string,
  clientId: string,
  guildId?: string
): Promise<{ scope: "guild" | "global"; count: number }> {
  const rest = new REST({ version: "10" }).setToken(token);
  const body = slashCommands.map((c) => c.toJSON());

  if (guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
    return { scope: "guild", count: body.length };
  }

  await rest.put(Routes.applicationCommands(clientId), { body });
  return { scope: "global", count: body.length };
}

const isMain = import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}`;
if (isMain) {
  const config = loadConfig(true);
  if (!config.clientId || config.clientId === "your_client_id_here") {
    throw new Error("DISCORD_CLIENT_ID is required in .env to deploy slash commands.");
  }
  const result = await deploySlashCommands(config.token, config.clientId, config.guildId || undefined);
  console.log(`Registered ${result.count} slash commands (${result.scope}).`);
}
