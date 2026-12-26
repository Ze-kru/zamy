import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import {
  MAP_REALMS,
  MAP_REGIONS,
  WORLD_MAP_INDEX,
  getNodesForRealm,
  type MapRealmId,
  type MapRegionId,
} from "../game/worldMap.ts";

export interface WorldMapRenderInput {
  realm?: MapRealmId;
  currentLocationId?: string;
  unlockedLocationIds?: string[];
}

const FONT_CANDIDATES = [
  path.resolve("assets/fonts/Geologica-Regular.ttf"),
  path.resolve("assets/fonts/Geologica-Medium.ttf"),
  path.resolve("assets/fonts/Geologica-Bold.ttf"),
  path.resolve("assets/fonts/MartianMono-Regular.ttf"),
  path.resolve("assets/fonts/MartianMono-Bold.ttf"),
];

const FONT_FILES = FONT_CANDIDATES.filter((p) => fs.existsSync(p));
const assetCache = new Map<string, string>();

function loadAssetUri(relPath: string): string {
  const fullPath = path.resolve("assets", relPath);
  const cached = assetCache.get(fullPath);
  if (cached) return cached;
  const uri = `data:image/png;base64,${fs.readFileSync(fullPath).toString("base64")}`;
  assetCache.set(fullPath, uri);
  return uri;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

const REALM_BG: Record<MapRealmId, string> = {
  main: "pixel_v5/map/bg_main_x3.png",
  relic: "pixel_v5/map/bg_relic_x3.png",
  abyss: "pixel_v5/map/bg_abyss_x3.png",
};

const REGION_CORE_ICONS: Partial<Record<MapRegionId, string>> = {
  mire_drains: "pixel_v5/map/core_mire_x3.png",
  cinder_caldera: "pixel_v5/map/core_cinder_x3.png",
  rime_fissure: "pixel_v5/map/core_rime_x3.png",
  blighted_choir: "pixel_v5/map/core_blight_x3.png",
  stormspire: "pixel_v5/map/core_storm_x3.png",
};

export function buildWorldMapSvg(input: WorldMapRenderInput = {}): string {
  const W = 960;
  const H = 600;
  const realmId: MapRealmId = input.realm ?? "main";
  const realmMeta = MAP_REALMS[realmId];
  const realmNodes = getNodesForRealm(realmId);

  const defaultNodeId = realmId === "main" ? "D1" : realmId === "relic" ? "AW1" : "A1";
  const currentId = (input.currentLocationId || defaultNodeId).toUpperCase();

  const unlockedSet = new Set(
    (input.unlockedLocationIds && input.unlockedLocationIds.length > 0
      ? input.unlockedLocationIds
      : realmNodes.map((n) => n.id)
    ).map((s) => s.toUpperCase())
  );

  const bgUri = loadAssetUri(REALM_BG[realmId]);
  const citadelUri = loadAssetUri("pixel_v5/map/citadel_gate_x3.png");
  const craterUri = loadAssetUri("pixel_v5/map/crater_altar_x3.png");
  const playerPinUri = loadAssetUri("pixel_v5/map/player_pin_x3.png");
  const compassUri = loadAssetUri("pixel_v5/map/compass_rose_x3.png");

  // Connecting paths along chamber routes
  const edgesSvg: string[] = [];
  for (const node of realmNodes) {
    for (const nextId of node.nextExits) {
      const target = WORLD_MAP_INDEX[nextId];
      if (!target || target.realm !== realmId) continue;
      const open = unlockedSet.has(node.id) && unlockedSet.has(target.id);
      const col = MAP_REGIONS[target.regionId].accent;
      edgesSvg.push(
        `<line x1="${node.x}" y1="${node.y}" x2="${target.x}" y2="${target.y}" stroke="${open ? col : "#363140"}" stroke-opacity="${open ? 0.52 : 0.45}" stroke-width="1.8"/>`
      );
    }
    for (const sideId of node.sideExits) {
      const target = WORLD_MAP_INDEX[sideId];
      if (!target || target.realm !== realmId) continue;
      const open = unlockedSet.has(node.id) && unlockedSet.has(target.id);
      const col = MAP_REGIONS[target.regionId].accent;
      edgesSvg.push(
        `<line x1="${node.x}" y1="${node.y}" x2="${target.x}" y2="${target.y}" stroke="${open ? col : "#363140"}" stroke-opacity="${open ? 0.65 : 0.45}" stroke-width="1.6" stroke-dasharray="4 3"/>`
      );
    }
  }

  // Clean Region Titles floated right near each branch
  const regionTitlesSvg: string[] = [];
  for (const reg of Object.values(MAP_REGIONS)) {
    if (reg.realm !== realmId || reg.labelX === undefined || reg.labelY === undefined) continue;
    regionTitlesSvg.push(
      `<text x="${reg.labelX}" y="${reg.labelY}" text-anchor="${reg.labelAnchor ?? "middle"}" font-family="Geologica" font-weight="700" font-size="11.5" fill="${reg.accent}" fill-opacity="0.92" letter-spacing="1.8">${escapeXml(reg.name)}</text>`
    );
  }

  // Simple Room Nodes + Minimal Code Badges (D1, S2, AW4, A3...)
  const nodesSvg: string[] = [];
  for (const node of realmNodes) {
    const reg = MAP_REGIONS[node.regionId];
    const unlocked = unlockedSet.has(node.id);
    const isCurrent = node.id === currentId;

    if (node.kind === "crater") {
      nodesSvg.push(
        `<circle cx="${node.x}" cy="${node.y}" r="18" fill="${reg.glow}" fill-opacity="0.32" stroke="${reg.accent}" stroke-opacity="0.7" stroke-width="1.2"/>`,
        `<image href="${craterUri}" x="${node.x - 16}" y="${node.y - 16}" width="32" height="32" opacity="${unlocked ? 1 : 0.42}"/>`
      );
    } else if (node.hasSoulCore && REGION_CORE_ICONS[node.regionId]) {
      const coreUri = loadAssetUri(REGION_CORE_ICONS[node.regionId]!);
      nodesSvg.push(
        `<circle cx="${node.x}" cy="${node.y}" r="15" fill="${reg.glow}" fill-opacity="0.36" stroke="${reg.accent}" stroke-opacity="0.78" stroke-width="1.2"/>`,
        `<image href="${coreUri}" x="${node.x - 13}" y="${node.y - 13}" width="26" height="26" opacity="${unlocked ? 1 : 0.42}"/>`
      );
    } else if (node.kind === "boss") {
      nodesSvg.push(
        `<polygon points="${node.x},${node.y - 9} ${node.x + 9},${node.y} ${node.x},${node.y + 9} ${node.x - 9},${node.y}" fill="${unlocked ? reg.accent : "#18151f"}" stroke="${isCurrent ? "#ffffff" : reg.accent}" stroke-width="1.5"/>`,
        `<circle cx="${node.x}" cy="${node.y}" r="2.8" fill="#09080c"/>`
      );
    } else {
      const r = isCurrent ? 7 : 5.5;
      nodesSvg.push(
        isCurrent
          ? `<circle cx="${node.x}" cy="${node.y}" r="12" fill="${reg.accent}" fill-opacity="0.28" stroke="#ffffff" stroke-width="1.2"/>`
          : "",
        `<polygon points="${node.x},${node.y - r} ${node.x + r},${node.y} ${node.x},${node.y + r} ${node.x - r},${node.y}" fill="${unlocked ? reg.accent : "#17141d"}" stroke="${isCurrent ? "#ffffff" : unlocked ? "#e8e0d4" : "#4d4659"}" stroke-width="${isCurrent ? 1.6 : 1.1}"/>`
      );
    }

    if (isCurrent) {
      nodesSvg.push(
        `<image href="${playerPinUri}" x="${node.x - 11}" y="${node.y - 31}" width="22" height="22"/>`
      );
    }

    // Minimal clean ID tag (`D1`, `S4`, `AW2`, `A6 · Boss Name` for abyss!)
    const isSpine =
      node.regionId === "main_descent" ||
      node.regionId === "ashen_wastes" ||
      node.regionId === "citadel";
    const showFullName = realmId === "abyss" || node.id === "UC" || node.id === "DC" || node.id === "TO";
    const labelText = showFullName ? `${node.id} · ${node.name}` : node.id;

    let lx = node.x;
    let ly = node.y - 11;
    let anchor: "start" | "middle" | "end" = "middle";

    if (node.id === "UC" || node.id === "DC") {
      lx = node.x;
      ly = node.y + 34;
    } else if (node.id === "TO") {
      lx = node.x;
      ly = node.y + 30;
    } else if (realmId === "abyss") {
      lx = node.x;
      ly = node.y + (node.id === "A1" || node.id === "A3" || node.id === "A6" ? 26 : -17);
    } else if (isSpine) {
      lx = node.x + 13;
      ly = node.y + 3.5;
      anchor = "start";
    } else if (node.hasSoulCore) {
      lx = node.x;
      ly = node.y + 27;
    } else {
      lx = node.x;
      ly = node.y + 18;
    }

    nodesSvg.push(
      `<text x="${lx}" y="${ly}" text-anchor="${anchor}" font-family="Martian Mono" font-weight="700" font-size="${showFullName ? 9.5 : 9}" fill="${isCurrent ? "#ffffff" : unlocked ? "#efe7db" : "#61596e"}" stroke="#060509" stroke-width="3" paint-order="stroke">${escapeXml(labelText)}</text>`
    );
  }

  // Optional dark gothic Citadel crowning Main Descent
  const citadelEmblem =
    realmId === "main"
      ? `<image href="${citadelUri}" x="456" y="34" width="48" height="48"/>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Pure Deep Void Ground (borderless for Discord Embed top) -->
  <rect width="${W}" height="${H}" fill="#060509"/>

  <!-- Organic Carved Cavern Artwork -->
  <image href="${bgUri}" x="0" y="0" width="${W}" height="${H}"/>

  <!-- Clean Title Header (upper left) & Compass (upper right) -->
  <text x="38" y="52" font-family="Geologica" font-weight="700" font-size="22" fill="#f2eadf" letter-spacing="1.4">${escapeXml(realmMeta.title)}</text>
  <text x="38" y="70" font-family="Martian Mono" font-size="9.5" fill="${realmMeta.accent}" letter-spacing="1.4">${escapeXml(realmMeta.subtitle)}</text>
  <image href="${compassUri}" x="${W - 76}" y="34" width="40" height="40" opacity="0.88"/>

  ${citadelEmblem}
  ${edgesSvg.join("")}
  ${regionTitlesSvg.join("")}
  ${nodesSvg.join("")}

  <!-- Tiny Unobtrusive Map Key Bottom-Right -->
  <image href="${playerPinUri}" x="${W - 220}" y="${H - 42}" width="16" height="16"/>
  <text x="${W - 199}" y="${H - 30}" font-family="Martian Mono" font-size="8.5" fill="#9e958a">YOU</text>
  <polygon points="${W - 154},${H - 34} ${W - 149},${H - 29} ${W - 154},${H - 24} ${W - 159},${H - 29}" fill="${realmMeta.accent}"/>
  <text x="${W - 144}" y="${H - 30}" font-family="Martian Mono" font-size="8.5" fill="#9e958a">OPEN</text>
  <polygon points="${W - 102},${H - 34} ${W - 97},${H - 29} ${W - 102},${H - 24} ${W - 107},${H - 29}" fill="#17141d" stroke="#595166"/>
  <text x="${W - 92}" y="${H - 30}" font-family="Martian Mono" font-size="8.5" fill="#6b6378">LOCKED</text>
</svg>`;
}

export function renderWorldMapPng(input: WorldMapRenderInput = {}): Buffer {
  const svg = buildWorldMapSvg(input);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: "Geologica",
    },
  });
  return resvg.render().asPng();
}
