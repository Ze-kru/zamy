import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

// Prefer native TypeScript execution on Node 24+ (zero compile spike on 256MB hosts),
// or prebuilt dist/index.js if present, falling back to tsc on older Node versions.
const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);

if (nodeMajor >= 24 && fs.existsSync("./src/index.ts")) {
  await import("./src/index.ts");
} else if (fs.existsSync("./dist/index.js")) {
  await import("./dist/index.js");
} else {
  const require = createRequire(import.meta.url);
  const tscBin = require.resolve("typescript/bin/tsc");
  execFileSync(process.execPath, [tscBin], { stdio: "inherit" });
  await import("./dist/index.js");
}
