import assert from "node:assert/strict";
import test from "node:test";
import { MessageFlags } from "discord.js";
import { buildProfileCardSvg, renderProfileCardPng } from "../cards/cardRenderer.ts";
import { buildWorldMapSvg, renderWorldMapPng } from "../cards/mapRenderer.ts";
import { buildCombatPayload, buildMapPayload } from "../bot/views.ts";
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
    assert.equal(combatMsg.flags, MessageFlags.IsComponentsV2);
    assert.equal(combatMsg.files.length, 1); // attached mud_golem sprite thumbnail
    assert.equal(combatMsg.components.length, 1);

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
    assert.ok(mapMsg.components[0]!.toJSON().components.length >= 4);
  } finally {
    db.close();
  }
});
