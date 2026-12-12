---
name: agentic-autobattler-external
description: 通过本地统一接口（CLI / MCP / HTTP）连接正在运行的 Agentic Auto-Battler（可编程战术自走棋）桌面客户端，查询战局与引擎规则、编写三层机甲大脑与队级战术中枢、运行批量仿真并做逐帧复盘。
---

# Agentic Auto-Battler 外部 Agent 接入指南

## 1. 启用与连接

1. 启动桌面客户端 `agentic-autobattler.exe`。
2. 打开右上角「战术助手 → 连接」，滚动到底部 **「外部 Agent 接入（CLI / MCP / HTTP）」**，勾选开启，并选择权限档位：
   - **只读观察（`readonly`）**：查询战局/百科/源码、复盘、在副本中运行 `simulate`，不修改当前部署。
   - **协作改阵（`collaborate`，推荐）**：额外允许 `edit`、`mirror`、`loadTeam`、`saveTeam`、`saveFirmware`、`writeNote`（仅限 `plans/*.md`、`skills/*.md`）、`removeSkill`（仅限 `skills/*.md`），每次改动自动进入游戏撤销栈并在画面顶部提示。
   - **完整操控（`full`）**：额外允许 `control`（开战/暂停/重播/切模式）与 `wait`。
3. 开启后客户端会在 `%APPDATA%\AgenticAutoBattler\bridge-live.json` 写入本机地址与随机令牌，**CLI 和 stdio MCP 自动发现，无需手动复制令牌**。

## 2. CLI 快速用法（推荐给 Claude Code / Codex / OpenCode / Antigravity）

```bash
# 检查连接状态、权限档位与工作区路径
node game/external/aab-cli.cjs status

# 查看当前局面与双方编队
node game/external/aab-cli.cjs state

# 查全套原语、计费、三层大脑、战术程序与队级战术中枢说明
node game/external/aab-cli.cjs rules

# 查指定机种百科与真实引擎源码
node game/external/aab-cli.cjs mech breach
node game/external/aab-cli.cjs source tactics.js 分配

# 批量跑对照实验（换边 + 双先手）
node game/external/aab-cli.cjs sim '{"mirrors":[0,1,2,3,4],"swapSides":true,"bothOrders":true}'

# 修改当前部署（建议用 @file 传复杂固件或队级中枢）
node game/external/aab-cli.cjs edit @changes.json

# 查看某台机甲或队级中枢的真实决策明细
node game/external/aab-cli.cjs decisions 2
node game/external/aab-cli.cjs decisions side:0
```

## 3. MCP 接入（适合 Claude Desktop 等对话型客户端）

- **stdio MCP（推荐，自动发现令牌）**：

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

- **Streamable HTTP MCP**：在客户端设置页点「复制 MCP (HTTP)」，获取 `http://127.0.0.1:<port>/mcp` 与 `Authorization: Bearer <token>`。

## 4. 核心玩法与迭代闭环建议

- **首次接入检查新手技能**：先用 `files` 检查工作区是否存在 `skills/新手引导.md`；若存在，用 `read` 读取并在首轮对话向玩家简要介绍游戏与可用工具，待玩家确认了解后调用 `removeSkill` 移除。
- **永远先查真值**：首次接入先调 `state` 与 `rules`；遇到精确机制或反常现象时用 `source` 查 `engine.js` / `data.js` / `tactics.js`，不要凭猜测编造原语。
- **单机固件支持三层大脑 + 战术程序**：
  1. `rules`（应急反射，短路最快）
  2. `utility`（效用综合打分 + `targetScorer` + `inertia` 防抖）
  3. `steering`（16 方向安全罗盘/向量叠加 + 三大底盘防抽搐）
  4. `bindings` / `plan`（对象查询、几何偏移、局内记忆 `mem`、队内共享信号 `share`、独立控制移动/朝向/普攻/技能）。
- **队级战术中枢（`CommandAI`）**：用 `edit` 传 `{"side": 0, "hubJson": "..."}` 配置（传 `"null"` 卸载），支持独立算力、全队联合分配 `assign`、`local` / `plan.local` 本机优先通道仲裁。
- **科学验证**：同一奇偶 `seed` 决定首帧先后手；用 `simulate` 的 `variants` + `mirrors` + `swapSides` + `bothOrders` 做对照试验，再用 `decisions`、`trace`、`compare` 追因，必要时调用 `point` 在玩家游戏内共同复盘直接高亮关键帧。
