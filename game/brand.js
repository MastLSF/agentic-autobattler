"use strict";
const Brand = {
  id: "agentic-autobattler",
  name: "Agentic Auto-Battler",
  zhName: "可编程战术自走棋",
  subtitle: "Programmable 4v4 Tactics",
  shortId: "aab",
  dataDir: "AgenticAutoBattler",
  legacyDataDir: "ForgeArena",
  appUserModelId: "AgenticAutoBattler.Desktop",
  cliFile: "aab-cli.cjs",
  mcpFile: "aab-mcp.cjs",
  clientHeader: "X-AAB-Client",
  legacyClientHeader: "X-Forge-Client",
  envPrefix: "AAB_BRIDGE",
  legacyEnvPrefix: "FORGE_BRIDGE",
  launcherExe: "agentic-autobattler.exe",
  gameDir: "game",
  matchPool: "https://aab-match-pool.minormoon17.chatgpt.site",
  version: "0.3.4.1-demo"
};
if (typeof module !== "undefined" && module.exports) module.exports = Brand;
else globalThis.Brand = Brand;
