# Agentic Auto-Battler (`v0.3.4.1-demo`)

<p align="center">
  <strong>Programmable 4v4 3D Tactical Auto-Battler Built for AI Agents &amp; Human Commanders</strong><br>
  <sub><a href="README.md">简体中文</a> | English</sub>
</p>

[**Download for Windows x64**](https://github.com/MastLSF/agentic-autobattler/releases/download/v0.3.4.1-demo/AgenticAutoBattler-v0.3.4.1-demo-win-x64.zip) · [Release notes and checksum](https://github.com/MastLSF/agentic-autobattler/releases/tag/v0.3.4.1-demo) · [Play in browser](https://mastlsf.github.io/agentic-autobattler/) · [Connect an external agent](game/external/SKILL.md)

<p align="center">
  <img src="docs/media/combat-showcase.gif" alt="Agentic Auto-Battler 3D 4v4 combat showcase" width="760">
</p>

**Agentic Auto-Battler** is a zero-build 3D asynchronous auto-battler designed from the ground up as an **AI Agent Harness**: before each match, you and your AI Agent draft 4 mechs, tune deployment positions, author a 3-layer onboard brain (`rules` reflexes / `utility` scoring / `steering` vector fields), write `Tactics` programs, and optionally configure a team-level `CommandAI` hub. Once combat starts, a deterministic 60 Hz local physics engine plays out the battle—and **every extra line of logic adds real reaction latency to that mech**.

> **Demo 1 Scope**: Early playable release for players and developers using AI Agents (Claude Code, Codex, Cursor, Antigravity, Claude Desktop, or BYOK API). Hand-authoring raw JSON firmware is possible but not the primary UX—set the tactical vision, and let your Agent read the engine rules, write firmware, run batch A/B simulations, and review replays tick-by-tick.

---

## Highlights

- **Game as Harness**: Zero hidden mechanics. Agents can inspect full mech stats, formulas, exact firmware schema, and even the live `engine.js` / `data.js` / `tactics.js` source code directly through built-in tools.
- **Complexity vs. Latency Trade-off**: Simple reflex scripts react fast; elaborate utility scorers and tactical queries add real millisecond decision latency (`24 ms` base + `0.45×` logic cost).
- **Dual-Track AI Integration**:
  - **External Local Agents (Recommended)**: Connect Claude Code, Codex, Cursor, Antigravity, or Claude Desktop via zero-dependency **CLI**, **stdio MCP**, or **Streamable HTTP MCP** (default OFF, `127.0.0.1` loopback-only, random Bearer token, strict `Origin`/`Host` checks).
  - **Built-in BYOK Assistant**: OpenAI Chat Completions, OpenAI Responses, and Gemini REST with Advisor (read-only), Copilot (default, one-click undo), and Autonomous modes.
- **Zero-Build Architecture**: Plain HTML/CSS/JS + offline Three.js r147 under `game/`. Live **EN / 中文** UI toggle in the top-right bar.

<p align="center">
  <img src="docs/media/en-assistant-prep.png" alt="Deployment phase with Tactical Assistant and Firmware Workshop" width="760">
</p>

---

## 1. Quick Start

### Option A · Windows Portable Desktop App (Recommended for External CLI/MCP)
1. Download `AgenticAutoBattler-v0.3.4.1-demo-win-x64.zip` from [GitHub Releases](https://github.com/MastLSF/agentic-autobattler/releases/tag/v0.3.4.1-demo) and extract it to a local folder.
2. Double-click **`agentic-autobattler.exe`** (bundles offline Electron 45 + Three.js; no Node/Python build step required).
3. Click **`EN`** in the top-right bar to switch between English and Chinese UI at any time. Shortcuts: `F5` reload, `F11` fullscreen, `F12` DevTools.

> **Windows SmartScreen Notice**: Demo 1 binaries are not yet code-signed, so Windows Defender SmartScreen may display *"Windows protected your PC"*. Click **More info → Run anyway**, or inspect the source and run directly in any modern browser via Option B.

### Option B · Instant Browser Play (Zero Install)
- [Play in your browser](https://mastlsf.github.io/agentic-autobattler/) or open `game/index.html` locally after downloading the source.
- Full 3D arena, 10 mechs, 5-stage gauntlet, Workshop, and built-in BYOK Assistant all run locally in the browser. *(Only the local external CLI/MCP bridge requires the desktop client.)*

---

## 2. Connect Your AI Agent in 30 Seconds

### Track A · Connect Your Own Local Agent (CLI / MCP / HTTP — Recommended)
1. Launch `agentic-autobattler.exe`.
2. Click **`⌘ Assistant`** (top-left) → **`Connect`** tab → enable **`External Agent Access`** at the bottom and choose a permission tier (`readonly` / `collaborate` [recommended] / `full`).
3. **Terminal / Coding Agents (Claude Code, Codex, Cursor, Antigravity)**:
   - Point your agent to [`game/external/SKILL.md`](game/external/SKILL.md), or run the zero-dependency CLI (auto-discovers the running client and token from `%APPDATA%\AgenticAutoBattler\bridge-live.json`):
     ```bash
     node game/external/aab-cli.cjs status
     node game/external/aab-cli.cjs state
     node game/external/aab-cli.cjs rules
     node game/external/aab-cli.cjs sim '{"mirrors":[0,1,2,3,4],"swapSides":true,"bothOrders":true}'
     ```
4. **MCP Clients (Claude Desktop, etc.)**:
   - Register the stdio MCP bridge (auto-discovers port & token):
     ```json
     {
       "mcpServers": {
         "agentic-autobattler": {
           "command": "node",
           "args": ["<repo-or-app-dir>/game/external/aab-mcp.cjs"]
         }
       }
     }
     ```
   - Or click **Copy MCP (HTTP)** in the Connect tab for Streamable HTTP (`http://127.0.0.1:<port>/mcp`).

### Track B · Built-in Tactical Assistant (BYOK)
- Open **`⌘ Assistant → Connect`**, select an API provider (OpenAI Chat Completions, OpenAI Responses, or Gemini REST), enter your API key and model name, and start chatting in **Copilot** mode.

---

## 3. Demo 1 Content (`10 Mechs · 4 Chassis · 5-Stage Gauntlet`)

<p align="center">
  <img src="docs/media/en-combat-arena.png" alt="4v4 3D combat with dual-ring artillery, gravity well, and overclock tether" width="760">
</p>

### Four Distinct Chassis Systems
- **Biped (5)**: Full speed forward; `60%` speed when strafing or backpedaling. `RETREAT_SPRINT` and `EVADE` turn the hull toward the escape vector for full speed.
- **Tracked (2)**: Equal full speed forward and reverse along the hull axis, no lateral strafe, in-place center pivot, plus an independent turret.
- **Hexapod (2)**: Full-speed omnidirectional movement + independent turret.
- **Wheeled (1)**: High-speed bidirectional surges with speed-coupled turn radius and arena-wall ricochet (Squall's signature chassis).

### 10 Playable Mechs (`v0.3.4.1-demo`)
| ID | Mech | Chassis | Role & Core Mechanics |
| :--- | :--- | :--- | :--- |
| `anvil` | **Anvil** | Biped | `440 HP` + `145` frontal arc shield escort; `DASH_SLAM` shield bash stuns and interrupts channels |
| `vortex` | **Vortex** | Tracked | `390 HP` unshielded frontline; `GRAVITY_WELL` (`0.45s` telegraph → `1.6s` pull + `35%` slow) peels divers or groups foes for AoE |
| `hook` | **Talon** | Biped | `375 HP` grapple brawler; `500m` predictive `GRAPPLE_HOOK` drags and stuns priority targets |
| `breach` | **Breacher** | Biped | `290 HP` 6-pellet close-range scattergun; `BREACH_BOOST` grants `30%` frontal DR and resets weapon cooldown on normal end |
| `blade` | **Specter** | Biped | `215 HP` backstab assassin (`1.82×` rear damage); `PHASE_DASH` dives or escapes, and every backstab hit refunds `0.9s` of `PHASE_DASH` CD |
| `car` | **Squall** | Wheeled | `260 HP` / `245 m/s` high-speed raider with `PENDULUM_DRIVE` strafing passes and brake tempo shifts |
| `spider` | **Twinspider** | Hexapod | `210 HP` omnidirectional twin autocannon; `PLANT_TURRET` locks legs for massive sustained fire |
| `rail` | **Siege Rail** | Biped | `195 HP` glass-cannon `560m` hitscan railgun (`112` full dmg); tracks at `0.35×` turn rate `<50%` charge, locks to `0.013×` `≥50%`; holding full charge `>1.2s` overheats (`1.0s` CD) |
| `mortar` | **Skyhammer** | Tracked | `220 HP` / `760m` shield-bypassing artillery (`1.15s` fuse, `24m` full-dmg core / `70m` falloff ring, `36` dmg) + data-link mark; **`220m` minimum-range blind spot** |
| `beacon` | **Beacon** | Hexapod | `225 HP` scaling support (`12` dmg gun); visible `420m` `LINK_ALLY` tether builds `+1/s` up to `8` stacks (`+5.5%` dmg / `+1.5%` fire rate per stack; breaks `>460m`, stun, or KO at `-2/s`) |

### Match Rules & 5-Stage Benchmark Gauntlet
- **Deterministic Simulation**: `85s` match timer at `60 Hz`; timeouts compare remaining `Σ(hp / maxHp)` (shields excluded).
- **Endgame Shrink Zone**: Activates at `55s`, closing from `1200m` to `220m` over `25s` (`6% maxHp/s` outside the ring) to prevent stalemates.
- **5 Benchmark Stages**:
  1. **Iron Line** — Frontal shield-wall fundamentals
  2. **Gravity Barrage** — Vortex singularity + Skyhammer artillery combo
  3. **Overclock Core** — Dual frontline protecting a Beacon-linked Twinspider
  4. **Shadow Strike** — Multi-angle Specter / Squall / Talon / Siege Rail flank squad
  5. **Apex Command** — Coordinated focus-fire boss powered by team-level `CommandAI`

---

## 4. Official Match Pool, Self-Hosting & Offline Sharing

- **Official pool** is selected by default. During deployment choose **Match Pool → Fetch & Load Opponent**. No login or upload required. The client loads a random squad from another player on the same version into your sandbox. Combat runs locally. If the pool is empty, try the five built-in challenges.
- **Publish, update or withdraw** one squad per local profile. Publishing shares your nickname, mechs, positions, complete firmware and CommandAI. Your management key stays on this device. Withdraw before clearing local storage. Withdrawal cannot erase copies already downloaded.
- **Offline Single-Squad JSON Share**: Click **`Match Pool`** in the top bar to copy your entire 4-mech squad (mechs, 3-layer brains, `Tactics` programs, `CommandAI` hub, and positions) as JSON—or paste a friend's JSON as your ally or opponent with zero server required.
- **Self-Hosted Async Match Pool**: Zero-dependency Node.js server (see [`server/README.md`](server/README.md)):
  ```bash
  node server/match-pool.cjs
  ```
  Select **Custom server** in Match Pool and enter its URL. Matches opponents by `gameVersion` (`0.3.4.1-demo`); all battles execute locally and deterministically.

---

## 5. Development, Testing & Release Packaging

The frontend under `game/` requires **zero build step**—edit JS/CSS and press `F5`.

```powershell
# 1. Core unit & simulation tests (3-layer brain, Tactics, CommandAI, 10 mechs, review, match pool)
node game/ai/model.test.cjs
node game/ai/persistence.test.cjs
node game/launcher/brain-test.cjs
node game/launcher/review-test.cjs
node server/match-pool.test.cjs

# For desktop tests, copy desktop-runtime/ from the Windows release to the repository root.
# 2. Desktop Electron E2E self-test (bilingual UI, 10-mech codex, external CLI/MCP, replays)
.\desktop-runtime\electron.exe game\launcher --self-test --agent-test
.\agentic-autobattler.exe --self-test

# 3. Build portable Windows x64 zip under dist/
node scripts/build-release.cjs
```

---

## License

Source-available under the **[PolyForm Noncommercial License 1.0.0](LICENSE)**:
- **Permitted**: Personal play, study, research, benchmarking, connecting local AI agents, and noncommercial modifications/redistribution with notices intact.
- **Restricted**: Any commercial use requires explicit written permission from the author.

Third-party components retain their own licenses, including [Three.js](game/vendor/three.LICENSE) and [markdown-it](game/vendor/markdown-it.LICENSE).
