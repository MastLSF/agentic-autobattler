"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const brand = require(path.join(root, "game", "brand.js"));
const version = brand.version || "0.3.4.0-demo";
const bundleName = `AgenticAutoBattler-v${version}-win-x64`;
const distRoot = path.join(root, "dist");
const stageDir = path.join(distRoot, bundleName);
const zipPath = path.join(distRoot, bundleName + ".zip");

const includePaths = [
  "agentic-autobattler.exe",
  "LICENSE",
  "README.md",
  "README.en.md",
  "docs/media",
  "desktop-runtime",
  "game",
  "server",
  "scripts/build-pool.cjs"
];

const skipNames = new Set([
  ".git",
  ".agent-traces",
  "data",
  "match-data",
  "node_modules",
  ".env"
]);

function copyFiltered(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (skipNames.has(entry) || entry.startsWith(".env.") || /\.(dmp|rpt|log)$/i.test(entry)) continue;
      copyFiltered(path.join(src, entry), path.join(dst, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

fs.mkdirSync(distRoot, { recursive: true });
fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });
fs.mkdirSync(stageDir, { recursive: true });

for (const rel of includePaths) {
  const src = path.join(root, rel);
  if (!fs.existsSync(src)) throw new Error("Missing release asset: " + rel);
  fs.mkdirSync(path.dirname(path.join(stageDir,rel)),{recursive:true});
  copyFiltered(src, path.join(stageDir, rel));
}

if (process.platform === "win32") {
  try {
    execFileSync("icacls.exe", [
      path.join(stageDir, "desktop-runtime"),
      "/grant",
      "*S-1-15-2-1:(OI)(CI)(RX)"
    ], { stdio: "ignore" });
  } catch {}
  execFileSync("powershell.exe", [
    "-NoProfile",
    "-Command",
    `Compress-Archive -Path '${stageDir.replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`
  ], { stdio: "inherit" });
}

const zipSizeMb = fs.existsSync(zipPath) ? (fs.statSync(zipPath).size / 1024 / 1024).toFixed(1) : "n/a";
console.log(`RELEASE_READY dir=${stageDir} zip=${zipPath} sizeMB=${zipSizeMb}`);
