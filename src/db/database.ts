import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { clampLevel, type ClassId } from "../game/classes.ts";
import { applyXpGain, badgesForLevel, type ActionCooldownKind } from "../game/progression.ts";
import { getMapNode, type MapRegionId } from "../game/worldMap.ts";

export interface PlayerRecord {
  userId: string;
  username: string;
  acceptedTermsAt: string | null;
  classId: ClassId | null;
  level: number;
  xp: number;
  gold: number;
  currentLocation: string;
  kills: number;
  bossClears: number;
  resurrections: number;
  lastFightAt: string | null;
  lastBossAt: string | null;
  lastBattleAt: string | null;
  startedAt: string;
  serialCode: string;
  updatedAt: string;
}

interface RawPlayerRow {
  user_id: string;
  username: string;
  accepted_terms_at: string | null;
  class_id: string | null;
  level: number;
  xp: number;
  gold: number;
  current_location: string;
  kills: number;
  boss_clears: number;
  resurrections: number;
  last_fight_at: string | null;
  last_boss_at: string | null;
  last_battle_at: string | null;
  started_at: string;
  serial_code: string;
  updated_at: string;
}

function mapRow(row: RawPlayerRow | undefined): PlayerRecord | null {
  if (!row) return null;
  return {
    userId: row.user_id,
    username: row.username,
    acceptedTermsAt: row.accepted_terms_at,
    classId: (row.class_id as ClassId | null) ?? null,
    level: row.level,
    xp: row.xp,
    gold: row.gold ?? 0,
    currentLocation: row.current_location || "D1",
    kills: row.kills ?? 0,
    bossClears: row.boss_clears ?? 0,
    resurrections: row.resurrections ?? 0,
    lastFightAt: row.last_fight_at ?? null,
    lastBossAt: row.last_boss_at ?? null,
    lastBattleAt: row.last_battle_at ?? null,
    startedAt: row.started_at,
    serialCode: row.serial_code,
    updatedAt: row.updated_at,
  };
}

export function generateSerialCode(userId: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${userId}:${Date.now()}:${crypto.randomBytes(4).toString("hex")}`)
    .digest("hex");
  return hash.slice(0, 6).toUpperCase();
}

export class GameDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS players (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        accepted_terms_at TEXT,
        class_id TEXT CHECK (class_id IS NULL OR class_id IN ('mage', 'strength', 'dex')),
        level INTEGER NOT NULL DEFAULT 1,
        xp INTEGER NOT NULL DEFAULT 0,
        gold INTEGER NOT NULL DEFAULT 0,
        current_location TEXT NOT NULL DEFAULT 'D1',
        kills INTEGER NOT NULL DEFAULT 0,
        boss_clears INTEGER NOT NULL DEFAULT 0,
        resurrections INTEGER NOT NULL DEFAULT 0,
        last_fight_at TEXT,
        last_boss_at TEXT,
        last_battle_at TEXT,
        started_at TEXT NOT NULL,
        serial_code TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS player_unlocks (
        user_id TEXT NOT NULL,
        location_id TEXT NOT NULL,
        boss_defeated INTEGER NOT NULL DEFAULT 0,
        discovered_at TEXT NOT NULL,
        PRIMARY KEY (user_id, location_id)
      );

      CREATE TABLE IF NOT EXISTS player_cores (
        user_id TEXT NOT NULL,
        region_id TEXT NOT NULL,
        obtained_at TEXT NOT NULL,
        PRIMARY KEY (user_id, region_id)
      );

      CREATE TABLE IF NOT EXISTS player_badges (
        user_id TEXT NOT NULL,
        badge_id TEXT NOT NULL,
        unlocked_at TEXT NOT NULL,
        PRIMARY KEY (user_id, badge_id)
      );
    `);

    // Backfill columns cleanly if migrating an existing Phase 1 database
    const existingCols = new Set(
      (this.db.prepare("PRAGMA table_info(players)").all() as Array<{ name: string }>).map((c) => c.name)
    );
    const additions: Array<[string, string]> = [
      ["gold", "INTEGER NOT NULL DEFAULT 0"],
      ["current_location", "TEXT NOT NULL DEFAULT 'D1'"],
      ["kills", "INTEGER NOT NULL DEFAULT 0"],
      ["boss_clears", "INTEGER NOT NULL DEFAULT 0"],
      ["resurrections", "INTEGER NOT NULL DEFAULT 0"],
      ["last_fight_at", "TEXT"],
      ["last_boss_at", "TEXT"],
      ["last_battle_at", "TEXT"],
    ];
    for (const [col, def] of additions) {
      if (!existingCols.has(col)) {
        this.db.exec(`ALTER TABLE players ADD COLUMN ${col} ${def}`);
      }
    }
  }

  getPlayer(userId: string): PlayerRecord | null {
    const row = this.db.prepare("SELECT * FROM players WHERE user_id = ?").get(userId) as RawPlayerRow | undefined;
    return mapRow(row);
  }

  isRegistered(player: PlayerRecord | null): player is PlayerRecord & { classId: ClassId; acceptedTermsAt: string } {
    return Boolean(player && player.acceptedTermsAt && player.classId);
  }

  acceptTerms(userId: string, username: string): PlayerRecord {
    const now = new Date().toISOString();
    const existing = this.getPlayer(userId);
    if (existing) {
      this.db
        .prepare(
          `UPDATE players
           SET username = ?,
               accepted_terms_at = COALESCE(accepted_terms_at, ?),
               updated_at = ?
           WHERE user_id = ?`
        )
        .run(username, now, now, userId);
      return this.getPlayer(userId)!;
    }

    const serial = generateSerialCode(userId);
    this.db
      .prepare(
        `INSERT INTO players (
          user_id, username, accepted_terms_at, class_id, level, xp, gold, current_location,
          kills, boss_clears, resurrections, started_at, serial_code, updated_at
        ) VALUES (?, ?, ?, NULL, 1, 0, 0, 'D1', 0, 0, 0, ?, ?, ?)`
      )
      .run(userId, username, now, now, serial, now);
    return this.getPlayer(userId)!;
  }

  chooseClass(userId: string, username: string, classId: ClassId): PlayerRecord {
    const now = new Date().toISOString();
    const existing = this.getPlayer(userId);
    if (!existing) {
      throw new Error("Player must accept terms before choosing a class.");
    }
    if (existing.classId) {
      this.ensureStarterState(userId, existing.level);
      return existing;
    }

    this.db
      .prepare(
        `UPDATE players
         SET username = ?,
             class_id = ?,
             level = 1,
             xp = 0,
             gold = 25,
             current_location = 'D1',
             started_at = ?,
             updated_at = ?
         WHERE user_id = ?`
      )
      .run(username, classId, now, now, userId);
    this.ensureStarterState(userId, 1);
    return this.getPlayer(userId)!;
  }

  ensureStarterState(userId: string, level: number): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT OR IGNORE INTO player_unlocks (user_id, location_id, boss_defeated, discovered_at)
         VALUES (?, 'D1', 0, ?)`
      )
      .run(userId, now);
    this.syncBadgesForLevel(userId, level);
  }

  setLevel(userId: string, level: number): PlayerRecord | null {
    const existing = this.getPlayer(userId);
    if (!existing) return null;
    const clamped = clampLevel(level);
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE players
         SET level = ?,
             xp = 0,
             updated_at = ?
         WHERE user_id = ?`
      )
      .run(clamped, now, userId);
    this.syncBadgesForLevel(userId, clamped);
    return this.getPlayer(userId);
  }

  setClass(userId: string, classId: ClassId): PlayerRecord | null {
    const existing = this.getPlayer(userId);
    if (!existing) return null;
    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE players SET class_id = ?, updated_at = ? WHERE user_id = ?")
      .run(classId, now, userId);
    return this.getPlayer(userId);
  }

  updateUsername(userId: string, username: string): void {
    const now = new Date().toISOString();
    this.db.prepare("UPDATE players SET username = ?, updated_at = ? WHERE user_id = ?").run(username, now, userId);
  }

  getUnlockedLocations(userId: string): string[] {
    const rows = this.db
      .prepare("SELECT location_id FROM player_unlocks WHERE user_id = ?")
      .all(userId) as Array<{ location_id: string }>;
    if (rows.length === 0) return ["D1"];
    return rows.map((r) => r.location_id);
  }

  unlockLocations(userId: string, locationIds: string[]): string[] {
    const now = new Date().toISOString();
    const newlyUnlocked: string[] = [];
    const stmt = this.db.prepare(
      `INSERT OR IGNORE INTO player_unlocks (user_id, location_id, boss_defeated, discovered_at)
       VALUES (?, ?, 0, ?)`
    );
    for (const rawId of locationIds) {
      const id = rawId.toUpperCase();
      if (!getMapNode(id)) continue;
      const res = stmt.run(userId, id, now);
      if (res.changes > 0) {
        newlyUnlocked.push(id);
      }
    }
    return newlyUnlocked;
  }

  markBossDefeated(userId: string, locationId: string): void {
    this.db
      .prepare(
        `UPDATE player_unlocks
         SET boss_defeated = 1
         WHERE user_id = ? AND location_id = ?`
      )
      .run(userId, locationId.toUpperCase());
  }

  movePlayerTo(userId: string, locationId: string): PlayerRecord | null {
    const id = locationId.toUpperCase();
    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE players SET current_location = ?, updated_at = ? WHERE user_id = ?")
      .run(id, now, userId);
    return this.getPlayer(userId);
  }

  getPlayerCores(userId: string): MapRegionId[] {
    const rows = this.db
      .prepare("SELECT region_id FROM player_cores WHERE user_id = ?")
      .all(userId) as Array<{ region_id: string }>;
    return rows.map((r) => r.region_id as MapRegionId);
  }

  grantSoulCore(userId: string, regionId: MapRegionId): boolean {
    const now = new Date().toISOString();
    const res = this.db
      .prepare("INSERT OR IGNORE INTO player_cores (user_id, region_id, obtained_at) VALUES (?, ?, ?)")
      .run(userId, regionId, now);
    return res.changes > 0;
  }

  getPlayerBadges(userId: string): string[] {
    const rows = this.db
      .prepare("SELECT badge_id FROM player_badges WHERE user_id = ?")
      .all(userId) as Array<{ badge_id: string }>;
    return rows.map((r) => r.badge_id);
  }

  syncBadgesForLevel(userId: string, level: number): string[] {
    const now = new Date().toISOString();
    const newlyEarned: string[] = [];
    const stmt = this.db.prepare(
      "INSERT OR IGNORE INTO player_badges (user_id, badge_id, unlocked_at) VALUES (?, ?, ?)"
    );
    for (const badgeId of badgesForLevel(level)) {
      const res = stmt.run(userId, badgeId, now);
      if (res.changes > 0) newlyEarned.push(badgeId);
    }
    return newlyEarned;
  }

  getCooldownIso(player: PlayerRecord, kind: ActionCooldownKind): string | null {
    if (kind === "fight") return player.lastFightAt;
    if (kind === "boss") return player.lastBossAt;
    return player.lastBattleAt;
  }

  recordCombatOutcome(
    userId: string,
    params: {
      mode: ActionCooldownKind;
      locationId: string;
      won: boolean;
      xpGained: number;
      goldGained: number;
      unlockCandidates: string[];
      soulCoreRegion?: MapRegionId;
    }
  ): {
    player: PlayerRecord;
    levelsGained: number;
    newlyUnlockedLocations: string[];
    newlyGrantedCore: boolean;
  } {
    const current = this.getPlayer(userId);
    if (!current) {
      throw new Error("Player not found.");
    }

    const now = new Date().toISOString();
    const { newLevel, newXp, levelsGained } = applyXpGain(current.level, current.xp, params.xpGained);
    const cooldownCol =
      params.mode === "fight" ? "last_fight_at" : params.mode === "boss" ? "last_boss_at" : "last_battle_at";
    const addKill = params.won ? 1 : 0;
    const addBossClear = params.won && params.mode !== "fight" ? 1 : 0;

    this.db
      .prepare(
        `UPDATE players
         SET level = ?,
             xp = ?,
             gold = gold + ?,
             kills = kills + ?,
             boss_clears = boss_clears + ?,
             ${cooldownCol} = ?,
             updated_at = ?
         WHERE user_id = ?`
      )
      .run(newLevel, newXp, params.goldGained, addKill, addBossClear, now, now, userId);

    this.syncBadgesForLevel(userId, newLevel);

    let newlyUnlockedLocations: string[] = [];
    let newlyGrantedCore = false;
    if (params.won) {
      if (params.mode !== "fight") {
        this.markBossDefeated(userId, params.locationId);
      }
      if (params.unlockCandidates.length > 0) {
        newlyUnlockedLocations = this.unlockLocations(userId, params.unlockCandidates);
      }
      if (params.soulCoreRegion) {
        newlyGrantedCore = this.grantSoulCore(userId, params.soulCoreRegion);
      }
    }

    return {
      player: this.getPlayer(userId)!,
      levelsGained,
      newlyUnlockedLocations,
      newlyGrantedCore,
    };
  }

  clearCooldowns(userId: string): boolean {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `UPDATE players
         SET last_fight_at = NULL,
             last_boss_at = NULL,
             last_battle_at = NULL,
             updated_at = ?
         WHERE user_id = ?`
      )
      .run(now, userId);
    return res.changes > 0;
  }

  clearPlayer(userId: string): boolean {
    this.db.prepare("DELETE FROM player_unlocks WHERE user_id = ?").run(userId);
    this.db.prepare("DELETE FROM player_cores WHERE user_id = ?").run(userId);
    this.db.prepare("DELETE FROM player_badges WHERE user_id = ?").run(userId);
    const res = this.db.prepare("DELETE FROM players WHERE user_id = ?").run(userId);
    return res.changes > 0;
  }

  close(): void {
    this.db.close();
  }
}
