# Discord Game Bot (Phase 1)

A TypeScript + `discord.js` v14 RPG game bot featuring:
- **Registration & Rules Agreement** (no real-money/Nitro trading, no scripts/automation) via interactive buttons
- **3 Starter Classes** (`Mage`, `Strength`, `Dex`) inspired by Dundor, capped at **Level 100** with visual & title **evolutions every 20 levels** (`1`, `20`, `40`, `60`, `80`, `100`)
- **Ryoku-stitched Profile Cards** rendered in high-DPI PNG (`@resvg/resvg-js`) using Lithic chamfered panels, precision tick rulers, stitched seams, telemetry leader lines, Code 39 barcodes, and class artwork
- **Owner Testing Commands** (`setlevel`, `setclass`, `clear`, `preview`) to inspect every class and evolution variant

## Setup

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. In the [Discord Developer Portal](https://discord.com/developers/applications):
   - Create an Application → **Bot** → copy the **Token** into `DISCORD_TOKEN`
   - Under **Privileged Gateway Intents**, enable **Message Content Intent** (required for `!` prefix commands)
   - Copy **Application ID** into `DISCORD_CLIENT_ID`
   - Put your Discord User ID into `BOT_OWNER_ID`
   - Optionally put your test server's ID into `DISCORD_GUILD_ID` for instant slash-command updates
   - Invite the bot with `bot` + `applications.commands` scopes and `Send Messages`, `Attach Files`, `Embed Links`, `Read Message History` permissions
3. Run in development mode:
   ```powershell
   npm.cmd run dev
   ```
   Or build and run compiled JS:
   ```powershell
   npm.cmd run build
   npm.cmd start
   ```

## Commands

### Player
- `!start` / `/start` — Accept the bot rules and choose `Mage`, `Strength`, or `Dex`
- `!profile [@user]` / `!p` / `/profile` — View your Ryoku-stitched profile card
- `!help` / `/help` — Show command overview

### Bot Owner
- `!setlevel [@user] <1-100>` or `/owner setlevel` — Set level to preview evolution tiers
- `!setclass [@user] <mage|strength|dex>` or `/owner setclass` — Switch class
- `!clear [@user]` or `/owner clear` — Reset registration & profile
- `!preview <mage|strength|dex> <1-100>` or `/owner preview` — Preview any variant without saving

## Preview Cards Locally

Generate PNGs for all 3 classes × 6 evolution levels (`1, 20, 40, 60, 80, 100`) into `data/previews/`:
```powershell
npm.cmd run preview-cards
```
