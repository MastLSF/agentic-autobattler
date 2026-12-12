"use strict";
const Compiler = (() => {
  function harness(key, firmware, intent) {
    const mech = Atlas.mechs[key];
    const sensors = Object.entries(Atlas.sensors).map(([id, s]) =>
      id + " = " + s[0] + (s.length > 2 ? " [" + s[2] + ", " + s[3] + "] " + s[5] : " (value=0)") + " / " + s[1] + "ms");
    const uFactors = Object.entries(Atlas.utilityFactors).map(([id, f]) =>
      id + "=" + f[0] + "/" + f[1] + "ms" + (f.length > 2 ? "[" + f[2] + ".." + f[3] + f[4] + "]" : "")).join(", ");
    const fSources = Object.entries(Atlas.forceSources).map(([id, s]) =>
      id + "=" + s[0] + "(" + s[1] + (s[3] ? "/" + s[2] + "all" : "") + "ms)").join(", ");
    return [
      "为 " + (typeof Brand !== "undefined" ? Brand.name : "Agentic Auto-Battler") + " 的「" + mech.name + "」编译战术固件。" + mech.desc,
      "战场为 " + Arena.W + " × " + Arena.H + " m，当前无障碍物。",
      "战术程序可选，完整语法与示例："+JSON.stringify({guide:Tactics.guide,example:Tactics.example(),teamCommand:CommandAI.guide}),
      "只返回 JSON 对象。name 1–32 字，支持三层可选大脑：rules（应急反射，0–16条，未配 utility 时至少1条）、可选 utility（综合效用打分，规则未命中时全量评定）、可选 steering（向量引力/斥力走位，动作选 VECTOR_MOVE 或 override=true 时接管移动）。",
      "计费公开透明：总耗时 = 基础 " + Atlas.latency.base + "ms + round(复杂度原始开销 × 当前惩罚系数 " + Atlas.latency.scale + ")。原始常驻 = 12×规则 + 3×规则条件 + utility(10×候选 + 2×因子 + 3×门槛 + 6×目标因子) + steering(compass 14 / sum 6 + 6×力数 + 2×门控)。反射规则命中即短路跳过 utility；进入 utility 全量计费；使用向量走位另加生效力源扫描开销。",
      "可用动作：" + mech.actions.map(id => id + "=" + Atlas.actions[id]).join(", "),
      "可用目标：" + Object.entries(Atlas.targets).map(([id, t]) => id + "=" + t[0] + "/" + t[1] + "ms").join(", "),
      "可用条件：\n" + sensors.join("\n"),
      "可选 utility 格式：{inertia:0..40, targetScorer?:[{factor,weight:-100..100,curve,min?,max?}], actions:[{name,action,target,lead,base:-100..100,conditions,factors:[...]}]}。\n效用因子：" + uFactors + "。\n效用曲线：" + Object.keys(Atlas.utilityCurves).join("/") + "。",
      "可选 steering 格式：{solver:'compass'|'sum', facing:'auto'|'target'|'move', override:false, deadzone:0..1, smooth:0..0.85, forces:[{name,source,mode:'single'|'all',kind,weight:0.05..6,minDist,maxDist,curve,dir:'auto'|'cw'|'ccw',veto:false,point?:[x,y],when:[]}]}。\n力源：" + fSources + "。\n力类型：" + Object.keys(Atlas.forceKinds).join("/") + "；衰减曲线：" + Object.keys(Atlas.forceCurves).join("/") + "。",
      "lead 为通用预判提前秒数（0–2）。所有数值字段均填数字。",
      "当前固件：\n" + JSON.stringify(firmware),
      "玩家的战术需求：\n" + (intent.trim() || "在保持机体特色的前提下，优化决策与走位。")
    ].join("\n\n");
  }
  function parse(raw, key) {
    const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let data;
    try { data = JSON.parse(text); } catch { throw Error("JSON 解析失败，请检查括号、引号与逗号。"); }
    return Atlas.validate(data, key);
  }
  async function compile(config,prompt,signal,system="",onMeta){
    const r=await ModelIO.session({...config,bridge:window.forgeDesk},{system}).next(prompt,signal);
    onMeta?.(r.meta);
    return r.answer;
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return; } catch {}
    const field = document.createElement("textarea");
    field.value = text; (document.querySelector("dialog[open]") || document.body).append(field);
    field.select(); const ok = document.execCommand("copy"); field.remove();
    if (!ok) throw Error("当前浏览器未允许复制，请手动复制提示词。");
  }
  return {harness, parse, compile, copy};
})();
