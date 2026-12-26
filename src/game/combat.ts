import { computePlayerStats, getEvolutionTier, type ClassId } from "./classes.ts";
import { getZoneBoss, rollZoneMonster, type EnemyTemplate } from "./enemies.ts";
import type { MapLocationNode } from "./worldMap.ts";

export type CombatMode = "fight" | "boss" | "battle";

export interface CombatRequest {
  classId: ClassId;
  level: number;
  node: MapLocationNode;
  mode: CombatMode;
  rng?: () => number;
}

export interface CombatResult {
  won: boolean;
  mode: CombatMode;
  enemyId: string;
  enemyName: string;
  enemyElement: string;
  turns: number;
  playerHpLeft: number;
  playerMaxHp: number;
  playerMpLeft: number;
  playerMaxMp: number;
  xpGained: number;
  goldGained: number;
  discoveredExit: boolean;
  grantedSoulCore: boolean;
  highlights: string[];
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function buildEnemyStats(targetLevel: number, mode: CombatMode, waveBoss: boolean) {
  // Reference benchmark calibrated against computePlayerStats at targetLevel
  const effectiveLevel = Math.max(1, targetLevel);
  const ref = computePlayerStats("strength", effectiveLevel);
  const mult = waveBoss ? (mode === "battle" ? 1.55 : 1.42) : 0.72;

  const maxHp = Math.max(14, Math.round(ref.hp * mult * (0.48 + Math.min(effectiveLevel, 100) * 0.004)));
  const atkBase = 7 + effectiveLevel * 2.15 + Math.pow(effectiveLevel, 1.15) * 0.65;
  const atkMult = waveBoss ? 1.32 : 0.88;
  const atkMin = Math.max(3, Math.round(atkBase * atkMult * 0.85));
  const atkMax = Math.max(5, Math.round(atkBase * atkMult * 1.15));
  const ac = Math.round(effectiveLevel * (waveBoss ? 0.55 : 0.3));
  const ev = Math.round(8 + effectiveLevel * (waveBoss ? 0.85 : 0.6));

  return { maxHp, atkMin, atkMax, ac, ev };
}

function simulateWave(
  classId: ClassId,
  level: number,
  enemy: EnemyTemplate,
  enemyLevel: number,
  mode: CombatMode,
  waveBoss: boolean,
  hpStart: number,
  mpStart: number,
  rng: () => number,
  log: string[]
) {
  const p = computePlayerStats(classId, level);
  const e = buildEnemyStats(enemyLevel, mode, waveBoss);

  let pHp = hpStart;
  let pMp = mpStart;
  let eHp = e.maxHp;
  let dist = 6;
  let stealthBroken = classId !== "dex";
  let turns = 0;

  // Opening flavor
  if (classId === "dex") {
    log.push(`Stealth approach vs **${enemy.name}** (\`${e.maxHp} HP\`) from range \`${dist}\`.`);
  } else if (classId === "mage") {
    log.push(`Arcane duel vs **${enemy.name}** (\`${e.maxHp} HP\`) at distance \`${dist}\`.`);
  } else {
    log.push(`Charging **${enemy.name}** (\`${e.maxHp} HP\`) from distance \`${dist}\`.`);
  }

  while (pHp > 0 && eHp > 0 && turns < 32) {
    turns += 1;

    // 1. Player Turn
    pHp = Math.min(p.hp, pHp + Math.max(1, Math.round(p.hp * 0.015)));
    pMp = Math.min(p.mp, pMp + Math.max(2, Math.round(p.mp * 0.04)));

    if (classId === "mage" && pMp >= 10) {
      // Mage attacks cleanly from any distance with arcane bolts
      const mpCost = Math.min(pMp, 10 + Math.floor(level * 0.25));
      pMp -= mpCost;
      const spellPower = (14 + p.int * 2.05) * randRange(rng, 0.9, 1.15);
      const dmg = Math.max(4, Math.round(spellPower - e.ac * 0.35));
      eHp = Math.max(0, eHp - dmg);
      if (turns === 1 || eHp === 0) {
        log.push(`• Turn ${turns}: Arcane Bolt strikes for **${dmg}** dmg (\`${eHp}\` HP left).`);
      }
      if (dist > 0) dist = Math.max(0, dist - 1);
    } else if (dist > 0) {
      // Closing distance
      const step = classId === "strength" ? 2 : classId === "dex" ? 2 : 1;
      dist = Math.max(0, dist - step);

      if (classId === "dex" && !stealthBroken) {
        const sneakChance = Math.min(0.92, 0.58 + (p.ev / Math.max(20, p.ev + e.ev)) * 0.35);
        if (rng() <= sneakChance && dist === 0) {
          const stabDmg = Math.max(10, Math.round((12 + p.dex * 2.4) * 2.25 * randRange(rng, 0.95, 1.15) - e.ac * 0.3));
          eHp = Math.max(0, eHp - stabDmg);
          stealthBroken = true;
          log.push(`• Turn ${turns}: **Shadow Backstab** from stealth deals **${stabDmg}** critical dmg!`);
        } else if (rng() > sneakChance) {
          stealthBroken = true;
          log.push(`• Turn ${turns}: Shadow step spotted at range \`${dist}\`!`);
        }
      }
    } else {
      // Melee strike at dist 0
      const baseStat = classId === "strength" ? p.str : classId === "dex" ? p.dex : p.int * 0.7;
      const hitChance = Math.max(0.55, Math.min(0.96, 0.78 + (level - enemyLevel) * 0.008));
      if (rng() <= hitChance) {
        const raw = (11 + baseStat * 1.95) * randRange(rng, 0.88, 1.14);
        const dmg = Math.max(4, Math.round(raw - e.ac * 0.5));
        eHp = Math.max(0, eHp - dmg);
        if (eHp === 0) {
          const verb = classId === "strength" ? "Titan Cleave" : classId === "dex" ? "Twin-Blade Finish" : "Staff Strike";
          log.push(`• Turn ${turns}: ${verb} finishes **${enemy.name}** (**${dmg}** dmg).`);
        }
      } else if (turns <= 4) {
        log.push(`• Turn ${turns}: Attack grazed past ${enemy.name}.`);
      }
    }

    if (eHp <= 0) break;

    // 2. Enemy Turn
    if (dist > 0) {
      // Enemy closes distance unless ranged elemental caster hits at range
      const rangedEnemy = enemy.element !== "physical" && dist <= 3 && rng() < 0.45;
      if (rangedEnemy) {
        const dodgeProb = Math.min(0.75, (p.ev / (p.ev + 35 + enemyLevel * 1.1)) * 0.85);
        if (rng() < dodgeProb) {
          if (log.length < 5) log.push(`• Turn ${turns}: Evaded ${enemy.name}'s ${enemy.element} bolt!`);
        } else {
          const eDmg = Math.max(2, Math.round(randRange(rng, e.atkMin, e.atkMax) * 0.72 - p.ac * 0.4));
          pHp = Math.max(0, pHp - eDmg);
        }
      } else {
        dist = Math.max(0, dist - 1);
      }
    } else {
      const dodgeProb = Math.min(0.78, (p.ev / (p.ev + 25 + enemyLevel * 1.25)) * 0.9);
      if (rng() < dodgeProb) {
        if (log.length < 5) log.push(`• Turn ${turns}: Dodged ${enemy.name}'s counterstrike!`);
      } else {
        const rawE = randRange(rng, e.atkMin, e.atkMax);
        const mitigation = p.ac * (enemy.element === "physical" ? 0.65 : 0.42);
        const eDmg = Math.max(2, Math.round(rawE - mitigation));
        pHp = Math.max(0, pHp - eDmg);
      }
    }
  }

  return {
    won: eHp <= 0 && pHp > 0,
    turns,
    pHp,
    pMp,
  };
}

export function runCombatEncounter(req: CombatRequest): CombatResult {
  const rng = req.rng ?? Math.random;
  const p = computePlayerStats(req.classId, req.level);
  const zoneMid = Math.round((req.node.minLevel + req.node.maxLevel) / 2);
  const highlights: string[] = [];

  if (req.mode === "battle") {
    // 3-wave gauntlet: 2 zone monsters + Boss Guardian
    const boss = getZoneBoss(req.node);
    const waveEnemies: Array<{ tmpl: EnemyTemplate; isBoss: boolean; lvl: number }> = [
      { tmpl: rollZoneMonster(req.node), isBoss: false, lvl: req.node.minLevel },
      { tmpl: rollZoneMonster(req.node), isBoss: false, lvl: zoneMid },
      { tmpl: boss, isBoss: true, lvl: req.node.maxLevel },
    ];

    let curHp = p.hp;
    let curMp = p.mp;
    let totalTurns = 0;

    for (let i = 0; i < waveEnemies.length; i++) {
      const w = waveEnemies[i]!;
      const waveLog: string[] = [];
      const res = simulateWave(req.classId, req.level, w.tmpl, w.lvl, "battle", w.isBoss, curHp, curMp, rng, waveLog);
      totalTurns += res.turns;
      curHp = res.pHp;
      curMp = res.pMp;
      highlights.push(`**Wave ${i + 1}/3 — ${w.tmpl.name}:** ${res.won ? `Cleared (${res.turns}t)` : `Defeated (${res.turns}t)`}`);
      if (!res.won) {
        const failXp = Math.max(8, Math.round((12 + req.node.minLevel * 4.5) * 0.25));
        return {
          won: false,
          mode: "battle",
          enemyId: w.tmpl.id,
          enemyName: w.tmpl.name,
          enemyElement: w.tmpl.element,
          turns: totalTurns,
          playerHpLeft: 0,
          playerMaxHp: p.hp,
          playerMpLeft: curMp,
          playerMaxMp: p.mp,
          xpGained: failXp,
          goldGained: 0,
          discoveredExit: false,
          grantedSoulCore: false,
          highlights,
        };
      }
      if (i < waveEnemies.length - 1) {
        curHp = Math.min(p.hp, curHp + Math.round(p.hp * 0.18));
        curMp = Math.min(p.mp, curMp + Math.round(p.mp * 0.22));
      }
    }

    const baseXp = Math.round((45 + req.node.maxLevel * 12) * 1.45);
    const baseGold = Math.round((35 + req.node.maxLevel * 9) * 1.5);
    return {
      won: true,
      mode: "battle",
      enemyId: boss.id,
      enemyName: boss.name,
      enemyElement: boss.element,
      turns: totalTurns,
      playerHpLeft: curHp,
      playerMaxHp: p.hp,
      playerMpLeft: curMp,
      playerMaxMp: p.mp,
      xpGained: baseXp,
      goldGained: baseGold,
      discoveredExit: true,
      grantedSoulCore: Boolean(req.node.hasSoulCore),
      highlights,
    };
  }

  const enemy = req.mode === "boss" ? getZoneBoss(req.node) : rollZoneMonster(req.node);
  const enemyLevel = req.mode === "boss" ? req.node.maxLevel : zoneMid;
  const res = simulateWave(req.classId, req.level, enemy, enemyLevel, req.mode, req.mode === "boss", p.hp, p.mp, rng, highlights);

  if (!res.won) {
    const consolationXp = Math.max(4, Math.round((12 + enemyLevel * 3.5) * 0.2));
    highlights.push(`• You fell against **${enemy.name}**. Gained \`+${consolationXp} XP\` from experience.`);
    return {
      won: false,
      mode: req.mode,
      enemyId: enemy.id,
      enemyName: enemy.name,
      enemyElement: enemy.element,
      turns: res.turns,
      playerHpLeft: 0,
      playerMaxHp: p.hp,
      playerMpLeft: res.pMp,
      playerMaxMp: p.mp,
      xpGained: consolationXp,
      goldGained: 0,
      discoveredExit: false,
      grantedSoulCore: false,
      highlights: highlights.slice(0, 5),
    };
  }

  const tierBonus = 1 + (getEvolutionTier(req.classId, req.level).tier - 1) * 0.05;
  const modeMult = req.mode === "boss" ? 2.4 : 1.0;
  const xpGained = Math.max(12, Math.round((18 + enemyLevel * 6.8) * modeMult * randRange(rng, 0.92, 1.1)));
  const goldGained = Math.max(8, Math.round((12 + enemyLevel * 4.5) * modeMult * tierBonus * randRange(rng, 0.88, 1.15)));
  const discoveredExit = req.mode === "boss" ? true : rng() < 0.14;

  return {
    won: true,
    mode: req.mode,
    enemyId: enemy.id,
    enemyName: enemy.name,
    enemyElement: enemy.element,
    turns: res.turns,
    playerHpLeft: res.pHp,
    playerMaxHp: p.hp,
    playerMpLeft: res.pMp,
    playerMaxMp: p.mp,
    xpGained,
    goldGained,
    discoveredExit,
    grantedSoulCore: false,
    highlights: highlights.slice(0, 5),
  };
}
