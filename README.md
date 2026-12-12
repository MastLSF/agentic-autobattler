# Agentic Auto-Battler · 可编程战术自走棋 (`v0.3.4.1-demo`)

<p align="center">
  <strong>面向 AI Agent 与人类指挥官共同游玩的零构建 3D 异步 4v4 战术自走棋</strong><br>
  <sub>简体中文 | <a href="README.en.md">English</a></sub>
</p>

[**下载 Windows 版（x64）**](https://github.com/MastLSF/agentic-autobattler/releases/download/v0.3.4.1-demo/AgenticAutoBattler-v0.3.4.1-demo-win-x64.zip) · [发布说明与校验码](https://github.com/MastLSF/agentic-autobattler/releases/tag/v0.3.4.1-demo) · [免下载试玩](https://mastlsf.github.io/agentic-autobattler/) · [接入外部 Agent](game/external/SKILL.md)

**QQ 交流群：1139898628** · 欢迎分享阵容、交流战术和反馈试玩体验。

<p align="center">
  <img src="docs/media/combat-showcase.gif" alt="Agentic Auto-Battler 3D 4v4 实机交战演示" width="760">
</p>

**Agentic Auto-Battler** 是一款以 **「游戏即 Harness」** 为核心理念打造的 3D 异步战术自走棋：在战前编排 4 台机甲、部署站位、编写三层机载大脑（`rules` 应急反射 / `utility` 效用打分 / `steering` 向量力场）、`Tactics` 战术程序与可选队级中枢 `CommandAI`；开战后由本地确定性 60 Hz 物理引擎自动推演，**逻辑越复杂，单机反应延迟越高**。

> **Demo 1 定位说明**：面向社区玩家与自带 Agent（Claude Code / Codex / Cursor / Antigravity / Claude Desktop / BYOK API）的早期可玩试玩版。手动编辑 JSON 固件虽可行但并非主体验目标——强烈建议由你拍板战术方向，让 Agent 自主查规则、写固件、跑批量对照仿真并逐帧复盘。

---

## 核心特性

- **游戏即 Harness（无黑盒）**：不隐藏引擎参数，也不对大模型设限；Agent 可直接通过内置工具读取 10 机全量数值、固件原语表，甚至直读 `engine.js` / `data.js` / `tactics.js` 源码验证机制。
- **复杂度与反应延迟耦合**：逻辑越简洁，响应越快；堆砌条件判断、效用因子与复杂态势查询会真实增加单机决策延迟（`24 ms` 基础延迟 + `0.45×` 逻辑算力惩罚）。
- **内外双轨 AI 接入**：
  - **外部本机 Agent 接入（推荐）**：一键向你本机的 Claude Code / Codex / Cursor / Antigravity / Claude Desktop 开放 **CLI / stdio MCP / Streamable HTTP MCP**（默认关闭，仅监听 `127.0.0.1`，强制随机 Bearer Token 与 `Origin`/`Host` 校验）。
  - **游戏内置战术助手（BYOK）**：支持 OpenAI Chat Completions / OpenAI Responses / Gemini REST，提供顾问（只读）、协作（默认，改动可一键撤销）、自主代理三档模式。
- **零构建纯前端 + 实时中英双语**：`game/` 下为纯 HTML/CSS/JS + 离线 Three.js r147，顶栏右侧一键切换 **中 / EN** 界面。

<p align="center">
  <img src="docs/media/zh-combat-arena.png" alt="中文界面 4v4 实机交战画面" width="760">
</p>

---

## 1. 快速启动

### 方式 A · Windows 免安装桌面版（推荐，支持外部 CLI / MCP）
1. 从 [GitHub Releases](https://github.com/MastLSF/agentic-autobattler/releases/tag/v0.3.4.1-demo) 下载 `AgenticAutoBattler-v0.3.4.1-demo-win-x64.zip` 并解压至本地任意目录。
2. 直接双击根目录 **`agentic-autobattler.exe`**（内置离线 Electron 45 与 Three.js，无需安装 Node/Python 或任何构建工具）。
3. 顶栏右侧支持一键 **中 / EN** 实时双语切换；快捷键：`F5` 刷新、`F11` 全屏、`F12` 开发者工具。

> **Windows SmartScreen 提示**：Demo 1 暂未购买商业代码签名证书，首次双击可能弹出「Windows 已保护你的电脑」拦截提示，点击 **「更多信息 → 仍要运行」** 即可；也可直接审阅源码后用方式 B 在浏览器零安装运行。

### 方式 B · 纯浏览器零安装直玩
- [免下载试玩](https://mastlsf.github.io/agentic-autobattler/)，或下载源码后用现代浏览器打开 `game/index.html`。
- 完整 3D 战场、10 机百科、5 关挑战、工坊与内置 BYOK 助手均可在浏览器离线运行（仅本机外部 CLI/MCP 网关需桌面版）。

---

## 2. 30 秒接入你的 AI Agent

### 方式 A：接入你本机已有的外部 Agent（CLI / MCP / HTTP，推荐）
1. 启动 `agentic-autobattler.exe`，点击左上角 **「⌘ 战术助手 → 连接」**，在底部开启 **「外部 Agent 接入」** 并选择权限档位（只读观察 / 协作改阵 [推荐] / 完整操控）。
2. **终端型 Agent（Claude Code / Codex / Cursor / Antigravity）**：
   - 将 [`game/external/SKILL.md`](game/external/SKILL.md) 交给你的 Agent，或直接调用零依赖 CLI（自动从 `%APPDATA%\AgenticAutoBattler\bridge-live.json` 发现本机端口与令牌）：
     ```bash
     node game/external/aab-cli.cjs status
     node game/external/aab-cli.cjs state
     node game/external/aab-cli.cjs rules
     node game/external/aab-cli.cjs sim '{"mirrors":[0,1,2,3,4],"swapSides":true,"bothOrders":true}'
     ```
3. **MCP 客户端（Claude Desktop 等）**：
   - 配置 stdio MCP 转发器（自动发现端口与令牌）：
     ```json
     {
       "mcpServers": {
         "agentic-autobattler": {
           "command": "node",
           "args": ["<游戏目录>/game/external/aab-mcp.cjs"]
         }
       }
     }
     ```
   - 也可在连接设置页一键复制 Streamable HTTP MCP（`http://127.0.0.1:<port>/mcp`）。

### 方式 B：使用游戏内置战术助手（BYOK）
- 在左上角 **「⌘ 战术助手 → 连接」** 填入 OpenAI Chat Completions / OpenAI Responses / Gemini REST 兼容接口与 API Key，在 **协作** 模式下即可开始让内置助手调阵容、写固件、跑对照与复盘。

---

## 3. Demo 1 核心内容（10 机 · 4 底盘 · 5 关挑战）

### 四种差异化底盘
- **双足（5 台）**：正面全速，横移与倒车 60% 速度；`RETREAT_SPRINT` 与 `EVADE` 会将机头转向撤离/规避方向跑满全速（铁砧、破阵、镇岳、影刃、钩爪）。
- **履带（2 台）**：前后直线等速、无法横移、原地中心转向，标配独立炮塔（天锤、磁涡）。
- **六足（2 台）**：全向等速移动 + 独立炮塔（哒哒蛛、灵枢）。
- **轮式（1 台）**：前后极速伸缩、速度耦合转弯半径与撞墙反弹（飙风专属特色）。

### 10 台机甲一览（`v0.3.4.1-demo`）
| 代号 | 机甲 | 底盘 | 定位与核心机制 |
| :--- | :--- | :--- | :--- |
| `anvil` | **铁砧** | 双足 | 440 HP + 145 正面弧盾护航，冲盾震击（`DASH_SLAM`）眩晕并打断读条 |
| `vortex` | **磁涡** | 履带 | 390 HP 无盾前排，引力奇点（`GRAVITY_WELL`）0.45s 预警后持续 1.6s 牵引 + 35% 减速，反切护航或配合聚怪溅射 |
| `hook` | **钩爪** | 双足 | 375 HP 电磁斗士，500m 直线预判抓钩（`GRAPPLE_HOOK`）拖拽并眩晕打断 |
| `breach` | **破阵** | 双足 | 290 HP 6 弹片近距霰弹爆发，推进滑步（`BREACH_BOOST`）带正面 30% 减伤且正常结束重置主炮冷却 |
| `blade` | **影刃** | 双足 | 215 HP 背击刺客（1.82× 背击倍率），相位突进（`PHASE_DASH`）切后排或脱身，**每次背击命中返还 0.9s 相位突进冷却** |
| `car` | **飙风** | 轮式 | 260 HP / 245 m/s 双向极速游骑，支持钟摆掠袭（`PENDULUM_DRIVE`）与急停变奏 |
| `spider` | **哒哒蛛** | 六足 | 210 HP 全向双管机炮，架设（`PLANT_TURRET`）锁定支腿大幅提升持续火力 |
| `rail` | **镇岳** | 双足 | 195 HP 脆皮 560m 瞬发轨炮（满蓄 112 伤），**50% 蓄力前保留 0.35× 跟瞄、≥50% 锁轴至 0.013×**，满蓄保持超 1.2s 自动过热清零并进 1.0s 冷却 |
| `mortar` | **天锤** | 履带 | 220 HP / 760m 越盾曲射火炮（**1.15s 引信，距外缘 ≤24m 满伤 36、24–70m 线性衰减至 0**）+ 数据链标记，带 **220m 最小射程盲区** |
| `beacon` | **灵枢** | 六足 | 225 HP 后期核心（主炮 12 伤自保），420m 内可见能量链路（`LINK_ALLY`）每秒叠 1 层（上限 8 层，**每层 +5.5% 伤 / +1.5% 射速**），超 460m / 眩晕 / 阵亡断链后每秒 -2 层衰减 |

### 对局规则与 5 关梯度 Agent 基准挑战
- **确定性仿真**：85 秒时限、60 Hz 固定步长；超时比较双方剩余 `Σ(hp/maxHp)`（不计护盾）。
- **终局收圈**：第 `55 s` 起安全区由 `1200 m` 经 `25 s` 线性缩至 `220 m`（圈外每秒扣 `6%` 最大装甲），杜绝残局拖平。
- **5 关基准镜像**：
  1. **铁壁盾线**（基础正面盾墙）
  2. **引力炮阵**（磁涡聚怪 + 天锤曲射协同）
  3. **超频保核**（双前排 + 哒哒蛛 + 灵枢后期叠层）
  4. **暗影截击**（影刃 + 飙风 + 钩爪 + 镇岳多线绕切）
  5. **智核矩阵**（开启队级中枢 `CommandAI` 的协同集火 Boss）

---

## 4. 异步匹配池与离线单队分享

- **官方匹配池**默认启用。部署时点击「匹配池」→「拉取对手并载入」，无需账号或先发布。系统随机选取其他同版本玩家的公开阵容，载入沙盒敌方，战斗在本机运行。暂无对手时可先挑战镜像队。
- **发布与撤回** 仅在你主动发布时共享昵称、机体、站位、固件和中枢，其他玩家能读到完整策略。每台设备的当前客户端可更新或撤回一支队伍。管理凭据保存在本地，清除客户端数据前请先撤回，已被他人复制的阵容不会同步删除。
- **离线单队 JSON 分享**：点击顶栏 **「匹配池」** 弹窗底部，一键复制我方完整单队 JSON（含 4 机、三层大脑、战术程序、中枢与站位），或粘贴他人配置导入为我方 / 敌方对手，零服务器直接约战。
- **自建异步匹配池**：详见 [`server/README.md`](server/README.md)，零第三方依赖 Node.js 服务：
  ```bash
  node server/match-pool.cjs
  ```
  在「匹配池」中选择「自建匹配池」，填写服务地址。按 `gameVersion`（`0.3.4.1-demo`）匹配同版本对手，战斗全部在本机确定性执行。

---

## 5. 本地开发、测试与打包

本项目保持零构建纯前端结构（`game/`），修改 JS/CSS 后按 `F5` 即可生效：

```powershell
# 1. 核心单测与仿真验收（三层大脑、战术程序、中枢、10 机机制、复盘与匹配池）
node game/ai/model.test.cjs
node game/ai/persistence.test.cjs
node game/launcher/brain-test.cjs
node game/launcher/review-test.cjs
node server/match-pool.test.cjs

# 从源码运行桌面版前，请将 Windows 便携包的 desktop-runtime/ 复制到仓库根目录。
# 2. 桌面客户端端到端自检（含双语界面、10 机百科、外部 CLI/MCP、引导 Skill 与回放抽屉）
.\desktop-runtime\electron.exe game\launcher --self-test --agent-test
.\agentic-autobattler.exe --self-test

# 3. 打包干净的 Windows 免安装 Release 压缩包（输出至 dist/）
node scripts/build-release.cjs
```

---

## 许可协议

本项目采用 **[PolyForm Noncommercial License 1.0.0](LICENSE)**（源码公开、非商用许可）：
- **允许**：个人试玩、学习研究、技术测评、自建非商用匹配池、接入本地 AI Agent 以及非商业用途的二次修改与分享（需保留协议与版权声明）。
- **禁止**：未经作者明确书面授权，不得将本项目代码或衍生作品用于任何商业用途。

第三方组件保留各自许可，包括 [Three.js](game/vendor/three.LICENSE) 和 [markdown-it](game/vendor/markdown-it.LICENSE)。
