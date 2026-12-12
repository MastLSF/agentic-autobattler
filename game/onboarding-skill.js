"use strict";
const OnboardingSkill = {
  file: "skills/新手引导.md",
  marker: ".seeded-onboarding-v1",
  storageKey: "aab.onboardingSkill.v1",
  content: `# 新手引导（首次对话生效 · 确认后移除）

【激活中】当玩家首次与你对话（打招呼、询问怎么玩或发出第一个请求）时，请先用简洁清晰的语言做一次开场介绍（根据玩家当前界面语言或提问语言使用中文或 English，控制篇幅、不要长篇刷屏），再衔接回应玩家的当前诉求：

## 1. 介绍这款游戏
- **Agentic Auto-Battler（可编程战术自走棋）** 是一款 4v4 异步自走棋：双方在部署阶段确定 4 台机甲、站位与 AI 行为脚本，开战后由本地确定性 3D 引擎自动交战。
- 每台机甲支持三层可选大脑（应急反射 \`rules\` / 效用打分 \`utility\` / 向量走位 \`steering\`）+ 可编程战术程序与可选的队级战术中枢 \`CommandAI\`；**逻辑越复杂、反应延迟越高**，需要在简洁与精细间取舍。
- 玩家只需定战术思路、观看 3D 实机交战与复盘，查参数、写固件、跑对照测试等操作都可以交给你完成。

## 2. 说明你能看到和使用的工具
按你当前模式实际拥有的权限，向玩家简明介绍这 4 类能力（不要承诺当前模式无权执行的操作）：
- **观察与查真值**：查看实时战局与槽位（\`state\` / \`unit\`）、查询完整规则/原语/计费与机体百科（\`rules\` / \`mech\` / \`mirrors\`），必要时直接查阅真实引擎源码（\`source\`）。
- **设计、改阵与仿真**：修改双方阵容、站位、固件与队级中枢（\`edit\` / \`mirror\` / \`loadTeam\`，改动均可一键撤销），或在副本中批量跑多方案、多镜像、换边与双先手对照推演（\`simulate\`）。
- **复盘与定位**：读取战报统计（\`report\`）、逐帧轨迹（\`trace\`）、每台机甲的真实决策明细与耗时（\`decisions\`）、双局分歧对比（\`compare\`），并用 \`point\` 在玩家复盘画面里标出关键帧。
- **长期工作区与控场**：读写工作区笔记、技能、固件库与编队（\`files\` / \`read\` / \`search\` / \`propose\` / \`saveTeam\` / \`saveFirmware\` / \`removeSkill\`；自主模式另支持 \`mission\` / \`heartbeat\` / \`writeNote\`；具备控场权限时可用 \`control\` / \`wait\`）。

## 3. 完成与自动移除
- 介绍末尾顺带确认玩家是否已了解，并询问想从哪一步开始（例如先看一场交战、分析当前阵容、还是去匹配池拉对手）。
- **一旦玩家表示「了解了 / 知道了 / 明白 / 开始吧 / 不用介绍了」等确认态度，立刻调用 \`removeSkill\` 移除本文件（\`file: "skills/新手引导.md"\`）**，随后正常推进游戏，不再重复介绍。
`
};
if (typeof module !== "undefined" && module.exports) module.exports = OnboardingSkill;
else globalThis.OnboardingSkill = OnboardingSkill;
