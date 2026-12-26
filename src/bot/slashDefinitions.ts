import { SlashCommandBuilder } from "discord.js";

const CLASS_CHOICES = [
  { name: "Mage (INT / Arcane)", value: "mage" },
  { name: "Strength (STR / Armor)", value: "strength" },
  { name: "Dex (DEX / Evasion)", value: "dex" },
] as const;

const REALM_CHOICES = [
  { name: "Main Descent & 5 Cores", value: "main" },
  { name: "Relic Realms", value: "relic" },
  { name: "The Abyss", value: "abyss" },
] as const;

export const slashCommands = [
  new SlashCommandBuilder()
    .setName("start")
    .setDescription("Accept the bot agreement and pick your starter class (Mage, Strength, or Dex)"),

  new SlashCommandBuilder()
    .setName("profile")
    .setDescription("View your Ryoku-stitched player profile card")
    .addUserOption((opt) =>
      opt.setName("user").setDescription("Another registered player to inspect").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("map")
    .setDescription("Open the dungeon map with realm tabs and quick travel buttons")
    .addStringOption((opt) =>
      opt.setName("realm").setDescription("Initial realm view").setRequired(false).addChoices(...REALM_CHOICES)
    ),

  new SlashCommandBuilder()
    .setName("travel")
    .setDescription("Travel to any unlocked dungeon zone (e.g. D1, D2, S1, AW1, A1)")
    .addStringOption((opt) =>
      opt.setName("zone").setDescription("Destination zone ID (e.g. D2, S1, UC)").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("place")
    .setDescription("Inspect your current zone, enemies, boss, gold, and exits"),

  new SlashCommandBuilder()
    .setName("fight")
    .setDescription("Battle a monster in your current zone to earn XP, Gold, and exit discoveries"),

  new SlashCommandBuilder()
    .setName("boss")
    .setDescription("Challenge your current zone's Guardian Boss to unlock new exits"),

  new SlashCommandBuilder()
    .setName("battle")
    .setDescription("Fight a 3-wave gauntlet (earns Soul Cores at branch finales S4, V4, F4, C3, W4)"),

  new SlashCommandBuilder()
    .setName("cooldowns")
    .setDescription("Check your fight, boss, and battle readiness"),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show commands and class evolution overview"),

  new SlashCommandBuilder()
    .setName("owner")
    .setDescription("Bot owner testing tools (setlevel, setclass, clear, clearcd, preview)")
    .addSubcommand((sub) =>
      sub
        .setName("setlevel")
        .setDescription("Set a player's level (1-100) to preview evolution variants")
        .addIntegerOption((opt) =>
          opt.setName("level").setDescription("Target level (1-100)").setMinValue(1).setMaxValue(100).setRequired(true)
        )
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target player (defaults to you)").setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("setclass")
        .setDescription("Change a registered player's class")
        .addStringOption((opt) =>
          opt
            .setName("class")
            .setDescription("New class")
            .setRequired(true)
            .addChoices(...CLASS_CHOICES)
        )
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target player (defaults to you)").setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("clear")
        .setDescription("Clear a player's registration and profile data")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target player (defaults to you)").setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("clearcd")
        .setDescription("Reset combat cooldowns for testing")
        .addUserOption((opt) =>
          opt.setName("user").setDescription("Target player (defaults to you)").setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("preview")
        .setDescription("Render a class/level card variant without changing saved data")
        .addStringOption((opt) =>
          opt
            .setName("class")
            .setDescription("Class to preview")
            .setRequired(true)
            .addChoices(...CLASS_CHOICES)
        )
        .addIntegerOption((opt) =>
          opt.setName("level").setDescription("Level (1-100)").setMinValue(1).setMaxValue(100).setRequired(true)
        )
    ),
];
