import fs from "node:fs";
import path from "node:path";
import { renderProfileCardPng } from "../cards/cardRenderer.ts";
import { CLASS_LIST } from "../game/classes.ts";

const outDir = path.resolve("data/previews");
fs.mkdirSync(outDir, { recursive: true });

const sampleAvatarPath = path.resolve("assets/pixel_v3/badges/first_oath_x3.png");
const sampleAvatarUri = fs.existsSync(sampleAvatarPath)
  ? `data:image/png;base64,${fs.readFileSync(sampleAvatarPath).toString("base64")}`
  : null;

const startedAt = new Date(Date.now() - 14 * 86_400_000).toISOString();
const TARGET_LEVELS = [1, 20, 40, 60, 80, 100] as const;

for (const cls of CLASS_LIST) {
  for (const level of TARGET_LEVELS) {
    const png = renderProfileCardPng({
      username: "Zky",
      handle: "zky.dev",
      userId: "123456789012345678",
      classId: cls.id,
      level,
      startedAt,
      serialCode: `${cls.id.slice(0, 2).toUpperCase()}${String(level).padStart(4, "0")}`,
      avatarDataUri: sampleAvatarUri,
    });
    const filePath = path.join(outDir, `${cls.id}_lv${level}.png`);
    fs.writeFileSync(filePath, png);
  }
}

console.log(`Generated ${CLASS_LIST.length * TARGET_LEVELS.length} evolution preview cards in ${outDir}`);
