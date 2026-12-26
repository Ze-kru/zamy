import { MAX_LEVEL } from "./classes.ts";

export type ActionCooldownKind = "fight" | "boss" | "battle";

export const COOLDOWN_MS: Record<ActionCooldownKind, number> = {
  fight: 30_000,
  boss: 300_000,
  battle: 900_000,
};

export interface BadgeMilestone {
  id: string;
  minLevel: number;
  label: string;
}

export const BADGE_MILESTONES: BadgeMilestone[] = [
  { id: "first_oath", minLevel: 1, label: "First Oath" },
  { id: "awakened", minLevel: 20, label: "Awakened (Lv 20)" },
  { id: "ascendant", minLevel: 40, label: "Ascendant (Lv 40)" },
  { id: "sovereign", minLevel: 60, label: "Sovereign (Lv 60)" },
  { id: "mythic", minLevel: 80, label: "Mythic (Lv 80)" },
  { id: "apex_crown", minLevel: 100, label: "Apex Crown (Lv 100)" },
];

export function badgesForLevel(level: number): string[] {
  return BADGE_MILESTONES.filter((b) => level >= b.minLevel).map((b) => b.id);
}

export function xpForNextLevel(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  const lvl = Math.max(1, Math.floor(level));
  return Math.round(35 + (lvl - 1) * 28 + Math.pow(lvl - 1, 1.55) * 3.2);
}

export interface LevelUpResult {
  newLevel: number;
  newXp: number;
  levelsGained: number;
}

export function applyXpGain(currentLevel: number, currentXp: number, gainedXp: number): LevelUpResult {
  let lvl = Math.max(1, Math.min(MAX_LEVEL, currentLevel));
  let xp = Math.max(0, currentXp) + Math.max(0, Math.round(gainedXp));
  let levelsGained = 0;

  while (lvl < MAX_LEVEL) {
    const needed = xpForNextLevel(lvl);
    if (xp < needed) break;
    xp -= needed;
    lvl += 1;
    levelsGained += 1;
  }

  if (lvl >= MAX_LEVEL) {
    xp = 0;
  }

  return { newLevel: lvl, newXp: xp, levelsGained };
}

export function getCooldownRemainingMs(lastTimestampIso: string | null, cooldownMs: number, nowMs = Date.now()): number {
  if (!lastTimestampIso) return 0;
  const last = Date.parse(lastTimestampIso);
  if (Number.isNaN(last)) return 0;
  return Math.max(0, last + cooldownMs - nowMs);
}

export function formatDurationCompact(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}
