import assert from "node:assert/strict";
import test from "node:test";
import { MessageFlags } from "discord.js";
import { buildProfileCardSvg, renderProfileCardPng } from "../cards/cardRenderer.ts";
import { buildWorldMapSvg, renderWorldMapPng } from "../cards/mapRenderer.ts";
import { clearSyncedEmojiIds, registerSyncedEmojiId } from "../bot/emojis.ts";
import { DEFAULT_EMBED_COLOR } from "../bot/v2.ts";
import {
  buildAgreementView,
  buildClassSelectView,
  buildCombatPayload,
  buildCooldownsView,
  buildHelpView,
  buildMapPayload,
} from "../bot/views.ts";
import { GameDatabase } from "../db/database.ts";
import { runCombatEncounter } from "./combat.ts";
import { getZoneBoss, getZoneMonsters } from "./enemies.ts";
import { applyXpGain, xpForNextLevel } from "./progression.ts";
import { WORLD_MAP_NODES, getMapNode } from "./worldMap.ts";
import {
  CLASS_LIST,
  EVOLUTION_LEVELS,
  MAX_LEVEL,
  clampLevel,
  computePlayerStats,
  getEvolutionTier,
  getNextEvolutionLevel,
} from "./classes.ts";

test("evolution tiers advance every 20 levels and cap at 100", () => {
  assert.equal(getEvolutionTier("mage", 1).tier, 1);
  assert.equal(getEvolutionTier("mage", 19).tier, 1);
  assert.equal(getEvolutionTier("mage", 20).tier, 2);
  assert.equal(getEvolutionTier("mage", 39).tier, 2);
  assert.equal(getEvolutionTier("mage", 40).tier, 3);
  assert.equal(getEvolutionTier("mage", 59).tier, 3);
  assert.equal(getEvolutionTier("mage", 60).tier, 4);
  assert.equal(getEvolutionTier("mage", 79).tier, 4);
  assert.equal(getEvolutionTier("mage", 80).tier, 5);
  assert.equal(getEvolutionTier("mage", 99).tier, 5);
  assert.equal(getEvolutionTier("mage", 100).tier, 6);
  assert.equal(clampLevel(150), MAX_LEVEL);
  assert.equal(clampLevel(-5), 1);

  assert.equal(getNextEvolutionLevel(1), 20);
  assert.equal(getNextEvolutionLevel(20), 40);
  assert.equal(getNextEvolutionLevel(99), 100);
  assert.equal(getNextEvolutionLevel(100), null);
});

test("class stat scaling reflects class identity", () => {
  const mage = computePlayerStats("mage", 100);
  const str = computePlayerStats("strength", 100);
  const dex = computePlayerStats("dex", 100);

  assert.ok(mage.int > str.int && mage.int > dex.int);
  assert.ok(str.str > mage.str && str.str > dex.str);
  assert.ok(dex.dex > mage.dex && dex.dex > str.dex);
});

test("database registration, owner setlevel, setclass, and clear flow", () => {
  const db = new GameDatabase(":memory:");
  try {
    assert.equal(db.getPlayer("u1"), null);

    const pending = db.acceptTerms("u1", "Tester");
    assert.ok(pending.acceptedTermsAt);
    assert.equal(pending.classId, null);
    assert.equal(db.isRegistered(pending), false);

    const registered = db.chooseClass("u1", "Tester", "dex");
    assert.equal(db.isRegistered(registered), true);
    assert.equal(registered.classId, "dex");
    assert.equal(registered.level, 1);

    const leveled = db.setLevel("u1", 80);
    assert.equal(leveled?.level, 80);

    const capped = db.setLevel("u1", 999);
    assert.equal(capped?.level, 100);

    const switched = db.setClass("u1", "strength");
    assert.equal(switched?.classId, "strength");

    assert.equal(db.clearPlayer("u1"), true);
    assert.equal(db.getPlayer("u1"), null);
    assert.equal(db.clearPlayer("u1"), false);
  } finally {
    db.close();
  }
});

test("renders valid PNG cards for all 3 classes across all 6 evolution milestones", () => {
  const startedAt = "2026-12-25T00:00:00.000Z";
  for (const cls of CLASS_LIST) {
    for (const level of EVOLUTION_LEVELS) {
      const svg = buildProfileCardSvg({
        username: "PlayerOne",
        handle: "playerone",
        userId: "12345",
        classId: cls.id,
        level,
        startedAt,
        serialCode: "AB12CD",
      });
      assert.ok(svg.includes(cls.name.toUpperCase()));
      assert.ok(svg.includes(`LV ${level}`));
      assert.ok(svg.includes("ACHIEVEMENT BADGES"));

      const png = renderProfileCardPng({
        username: "PlayerOne",
        handle: "playerone",
        userId: "12345",
        classId: cls.id,
        level,
        startedAt,
        serialCode: "AB12CD",
      });
      // PNG magic bytes: 89 50 4E 47
      assert.equal(png[0], 0x89);
      assert.equal(png[1], 0x50);
      assert.equal(png[2], 0x4e);
      assert.equal(png[3], 0x47);
      assert.ok(png.byteLength > 20_000);
    }
  }
});

test("world map defines Main, Relic, and Abyss realms and renders clean PNG maps", () => {
  assert.ok(WORLD_MAP_NODES.length >= 60);
  const coreNodes = WORLD_MAP_NODES.filter((n) => n.hasSoulCore);
  assert.equal(coreNodes.length, 5);
  assert.equal(getMapNode("uc")?.kind, "crater");
  assert.equal(getMapNode("dc")?.realm, "relic");
  assert.equal(getMapNode("a6")?.realm, "abyss");

  for (const realm of ["main", "relic", "abyss"] as const) {
    const svg = buildWorldMapSvg({ realm });
    assert.ok(svg.includes("ASHENSPIRE") || svg.includes("RELIC") || svg.includes("ABYSS"));

    const png = renderWorldMapPng({ realm });
    assert.equal(png[0], 0x89);
    assert.equal(png[1], 0x50);
    assert.equal(png[2], 0x4e);
    assert.equal(png[3], 0x47);
    assert.ok(png.byteLength > 30_000);
  }
});

test("combat simulation, XP level-up, unlocks, Soul Cores, and interactive map payload work end-to-end", () => {
  const xpRes = applyXpGain(1, 0, xpForNextLevel(1) + 15);
  assert.equal(xpRes.newLevel, 2);
  assert.equal(xpRes.levelsGained, 1);

  const db = new GameDatabase(":memory:");
  try {
    db.acceptTerms("p1", "Tester");
    const player = db.chooseClass("p1", "Tester", "mage");
    assert.equal(player.currentLocation, "D1");
    assert.deepEqual(db.getUnlockedLocations("p1"), ["D1"]);
    assert.deepEqual(db.getPlayerBadges("p1"), ["first_oath"]);

    const d1 = getMapNode("D1")!;
    const d2 = getMapNode("D2")!;
    assert.deepEqual(getZoneMonsters(d1), getZoneMonsters(d2));
    assert.equal(getZoneBoss(d1).id, getZoneBoss(d2).id);

    // Deterministic high-roll seeded combat victory in D1
    const fightRes = runCombatEncounter({
      classId: "mage",
      level: 5,
      node: d1,
      mode: "boss",
      rng: () => 0.4,
    });
    assert.equal(fightRes.won, true);
    assert.equal(fightRes.discoveredExit, true);
    assert.equal(fightRes.enemyId, "mud_golem");

    const saved = db.recordCombatOutcome("p1", {
      mode: "boss",
      locationId: "D1",
      won: true,
      xpGained: fightRes.xpGained,
      goldGained: fightRes.goldGained,
      unlockCandidates: d1.nextExits,
    });
    assert.ok(saved.player.gold > player.gold);
    assert.deepEqual(saved.newlyUnlockedLocations, ["D2"]);

    const combatMsg = buildCombatPayload(
      saved.player as typeof saved.player & { classId: "mage" },
      fightRes,
      {
        levelsGained: saved.levelsGained,
        newlyUnlockedLocations: saved.newlyUnlockedLocations,
        newlyGrantedCore: saved.newlyGrantedCore,
        oldLevel: 5,
      }
    );
    assert.equal(typeof combatMsg.content, "string");
    assert.ok(combatMsg.content.includes("Mud Golem"));
    assert.ok(combatMsg.content.includes("xp"));
    assert.ok(!("components" in combatMsg));
    assert.ok(!("embeds" in combatMsg));

    // Battle at S4 claims Mire Drains Soul Core
    const s4 = getMapNode("S4")!;
    const battleRes = runCombatEncounter({
      classId: "dex",
      level: 52,
      node: s4,
      mode: "battle",
      rng: () => 0.35,
    });
    assert.equal(battleRes.won, true);
    assert.equal(battleRes.grantedSoulCore, true);

    const coreSave = db.recordCombatOutcome("p1", {
      mode: "battle",
      locationId: "S4",
      won: true,
      xpGained: battleRes.xpGained,
      goldGained: battleRes.goldGained,
      unlockCandidates: [],
      soulCoreRegion: s4.regionId,
    });
    assert.equal(coreSave.newlyGrantedCore, true);
    assert.deepEqual(db.getPlayerCores("p1"), ["mire_drains"]);

    const moved = db.movePlayerTo("p1", "D2")!;
    assert.equal(moved.currentLocation, "D2");
    assert.equal(db.clearCooldowns("p1"), true);

    const mapMsg = buildMapPayload(moved, {
      realm: "main",
      unlockedLocations: db.getUnlockedLocations("p1"),
      cores: db.getPlayerCores("p1"),
    });
    assert.equal(mapMsg.flags, MessageFlags.IsComponentsV2);
    assert.equal(mapMsg.files.length, 1);
    assert.equal(mapMsg.components.length, 1);
    const mapJson = mapMsg.components[0]!.toJSON();
    assert.equal(mapJson.accent_color, DEFAULT_EMBED_COLOR);
    assert.ok(mapJson.components.length >= 4);
  } finally {
    db.close();
  }
});

test("Zuko V2 panels use 0x18191C, T1 starter images, custom emojis only, and zero default Unicode emojis", () => {
  const unicodeEmojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  clearSyncedEmojiIds();
  registerSyncedEmojiId("crypta_mage_t1", "1001");
  registerSyncedEmojiId("crypta_strength_t1", "1002");
  registerSyncedEmojiId("crypta_dex_t1", "1003");
  registerSyncedEmojiId("crypta_sword", "1004");
  registerSyncedEmojiId("crypta_check", "1005");
  registerSyncedEmojiId("crypta_scroll", "1006");
  registerSyncedEmojiId("crypta_mud_golem", "1007");
  registerSyncedEmojiId("crypta_xp", "1008");
  registerSyncedEmojiId("crypta_coin", "1009");
  registerSyncedEmojiId("blank", "1586430927989374976");

  try {
    const agreement = buildAgreementView("u99");
    const agreeJson = agreement.components[0]!.toJSON();
    assert.equal(agreeJson.accent_color, DEFAULT_EMBED_COLOR);
    assert.equal(unicodeEmojiRegex.test(JSON.stringify(agreeJson)), false);

    const classPicker = buildClassSelectView("u99");
    assert.equal(classPicker.flags, MessageFlags.IsComponentsV2);
    assert.equal(classPicker.files.length, 3);
    assert.deepEqual(
      classPicker.files.map((f) => f.name),
      ["mage_t1.png", "strength_t1.png", "dex_t1.png"]
    );
    const pickerJson = classPicker.components[0]!.toJSON();
    assert.equal(pickerJson.accent_color, DEFAULT_EMBED_COLOR);
    const pickerText = JSON.stringify(pickerJson);
    assert.equal(unicodeEmojiRegex.test(pickerText), false);
    assert.ok(pickerText.includes("<:crypta_mage_t1:1001>"));
    assert.ok(pickerText.includes("<:crypta_strength_t1:1002>"));
    assert.ok(pickerText.includes("<:crypta_dex_t1:1003>"));
    assert.ok(pickerText.includes("attachment://mage_t1.png"));
    assert.ok(pickerText.includes("attachment://strength_t1.png"));
    assert.ok(pickerText.includes("attachment://dex_t1.png"));

    const help = buildHelpView("!", true, true);
    const helpJson = help.components[0]!.toJSON();
    assert.equal(helpJson.accent_color, DEFAULT_EMBED_COLOR);
    assert.equal(unicodeEmojiRegex.test(JSON.stringify(helpJson)), false);

    const db = new GameDatabase(":memory:");
    try {
      db.acceptTerms("u99", "Zky");
      const p = db.chooseClass("u99", "Zky", "mage") as ReturnType<typeof db.chooseClass> & { classId: "mage" };
      const cdView = buildCooldownsView(p, true);
      const cdJson = cdView.components[0]!.toJSON();
      assert.equal(cdJson.accent_color, DEFAULT_EMBED_COLOR);
      assert.equal(unicodeEmojiRegex.test(JSON.stringify(cdJson)), false);

      const d1 = getMapNode("D1")!;
      const res = runCombatEncounter({ classId: "mage", level: 5, node: d1, mode: "boss", rng: () => 0.4 });
      const owoMsg = buildCombatPayload(p, res, {
        levelsGained: 0,
        newlyUnlockedLocations: ["D2"],
        newlyGrantedCore: false,
        oldLevel: 1,
      });
      assert.equal(unicodeEmojiRegex.test(owoMsg.content), false);
      assert.ok(owoMsg.content.includes("<:crypta_mage_t1:1001> | "));
      assert.ok(owoMsg.content.includes("<:blank:1586430927989374976> | <:crypta_xp:1008>"));
      assert.ok(owoMsg.content.includes("<:crypta_mud_golem:1007>"));
    } finally {
      db.close();
    }
  } finally {
    clearSyncedEmojiIds();
  }
});
