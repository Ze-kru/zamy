import fs from "node:fs";
import path from "node:path";
import { renderWorldMapPng } from "../cards/mapRenderer.ts";

const outDir = path.resolve("data/previews");
fs.mkdirSync(outDir, { recursive: true });

// 1. Main Descent & 5 Soul Cores (Mid progression sample: D1..D7, Mire unlocked)
fs.writeFileSync(
  path.join(outDir, "map_main.png"),
  renderWorldMapPng({
    realm: "main",
    currentLocationId: "D4",
    unlockedLocationIds: ["D1", "D2", "D3", "D4", "D5", "S1", "S2", "S3", "S4"],
  })
);

// 2. Relic Realms (unlocked up to T3, FR1..FR4, M1..M2)
fs.writeFileSync(
  path.join(outDir, "map_relic.png"),
  renderWorldMapPng({
    realm: "relic",
    currentLocationId: "AW5",
    unlockedLocationIds: ["AW1", "AW2", "AW3", "AW4", "AW5", "FR1", "FR2", "FR3", "FR4", "M1", "M2", "T1", "T2"],
  })
);

// 3. The Abyss (A1..A6)
fs.writeFileSync(
  path.join(outDir, "map_abyss.png"),
  renderWorldMapPng({
    realm: "abyss",
    currentLocationId: "A3",
    unlockedLocationIds: ["A1", "A2", "A3", "A4"],
  })
);

console.log(`Generated simple embed map previews (main, relic, abyss) in ${outDir}`);
