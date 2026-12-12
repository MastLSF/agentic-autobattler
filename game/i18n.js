"use strict";
const I18n = (() => {
  const storageKey = "aab.lang";
  let lang = "zh";
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "en" || saved === "zh") lang = saved;
  } catch {}
  const listeners = new Set();

  // Exact string map (ZH -> EN) covering HUD, modals, workshop, codex, assistant, replay, match pool, review & guide.
  const EXACT = {
    // Top bar & modes
    "战术助手": "Assistant",
    "回放": "Replays",
    "匹配池": "Match Pool",
    "沙盒演练": "Sandbox",
    "锦标赛": "Tournament",
    "演练": "MODE",
    "轮次": "ROUND",
    "部署阶段": "DEPLOYMENT",
    "交战中": "IN BATTLE",
    "回放中": "REPLAYING",
    "战斗回放": "REPLAYING",
    "战后结算": "RESULT",
    "战斗结束": "RESULT",
    "已暂停": "PAUSED",
    "左键选中 · WASD 平移 · Q/E/右键旋转 · 滚轮缩放": "Click to inspect · WASD pan · Q/E or RMB orbit · Scroll zoom",
    "WASD 平移 · Q/E/右键旋转 · 滚轮缩放": "WASD pan · Q/E or RMB orbit · Scroll zoom",
    "单位百科": "Codex",
    "工坊": "Workshop",
    "百科": "Codex",
    "展开/收起战术助手": "Toggle Tactical Assistant",
    "展开/收起战报回放列表": "Toggle Battle Replays",
    "上传当前配置或从匹配池拉取对手": "Publish team or fetch opponent from Match Pool",
    "重新开始当前模式": "Reset current run",
    "查看或切换敌方镜像阵容": "Inspect or switch enemy squad",
    "展开/收起机体工坊 (Tab)": "Toggle Mech Workshop (Tab)",
    "试玩指南与接入说明": "Playtest Guide & Agent Setup",
    "切换全屏 (F11)": "Toggle Fullscreen (F11)",
    "收起工坊，全屏观战": "Collapse workshop for fullscreen view",
    "在单位百科中查看当前机体": "View this mech in Mech Codex",
    "更换机体 ⇄": "Swap Mech ⇄",
    "战术固件": "Firmware",
    "固件库": "Library",
    "单机固件编译 / JSON 导入": "Unit Compiler / JSON Import",
    "我方": "ALLY",
    "敌方": "ENEMY",
    "装甲": "HP",
    "移速": "Speed",
    "射程": "Range",
    "间隔": "Reload",
    "斜视": "Angled",
    "侧观": "Side",
    "俯视": "Top",
    "斜视 · 38°": "Angled · 38°",
    "侧观 · 18°": "Side · 18°",
    "俯视 · 80°": "Top-Down · 80°",
    "缩小视角": "Zoom out",
    "放大视角": "Zoom in",
    "适配": "Fit",
    "居中并适配全场": "Center & fit arena",
    "暂停": "Pause",
    "继续": "Resume",
    "快速结束 ⏭": "Skip to Result ⏭",
    "立即结算当前对局或回放": "Resolve remaining frames immediately",
    "开始交战": "Start Battle",
    "自动交战中": "Auto-Battling",
    "退出回放": "Exit Replay",
    "返回部署": "Back to Prep",
    "从整场对局开始": "Start from the Whole Match",
    "我能查看双方编队和固件，调整部署，在副本中对比方案，再按时间复盘。": "I can inspect both squads and firmware, tune deployment, run batch comparisons, and review replays tick-by-tick.",
    "检查双方阵容，找出我方最容易被针对的位置。": "Inspect both squads and find our most vulnerable unit.",
    "让当前阵容分别对战五支镜像队，分析最难的一场。": "Run our squad against all 5 mirror stages and analyze the toughest matchup.",
    "复盘最近战报，找出第一次减员前发生了什么。": "Review the latest replay and explain what happened before the first KO.",
    "配置模型连接": "Configure Model Connection",
    "例如：查一下破阵为什么会离开铁砧。先对比两套方案，再告诉我差别。": "e.g. Check why Breacher left Anvil, or A/B test two firmware variants.",
    "结束回放": "End Replay",
    "下一轮": "Next Round",
    "开启新锦标赛": "New Tournament",
    "关闭": "Close",
    "左键部署 · WASD 平移 · Q/E/右键旋转 · 滚轮缩放": "Drag to deploy · WASD pan · Q/E or RMB orbit · Scroll zoom",
    "当前浏览器无法启用 WebGL。请在支持 WebGL 的浏览器中打开战场。": "WebGL is unavailable in this browser. Please open the arena in a WebGL-capable browser.",

    // 10 Mechs: names, roles, chassis, descriptions, positioning
    "铁砧": "Anvil",
    "哒哒蛛": "Twinspider",
    "破阵": "Breacher",
    "镇岳": "Siege Rail",
    "天锤": "Skyhammer",
    "飙风": "Squall",
    "影刃": "Specter",
    "钩爪": "Talon",
    "磁涡": "Vortex",
    "灵枢": "Beacon",

    "双足": "Biped",
    "履带": "Tracked",
    "六足": "Hexapod",
    "轮式": "Wheeled",

    "重盾先锋": "Shield Vanguard",
    "双管机炮": "Twin Autocannon",
    "锥面霰弹": "Cone Scattergun",
    "蓄能轨炮": "Charge Railgun",
    "曲射火炮": "Artillery Mortar",
    "突击战车": "Assault Car",
    "双刃刺客": "Twin-Blade Assassin",
    "电磁斗士": "Grapple Brawler",
    "引力护卫": "Gravity Escort",
    "超频增幅": "Overclock Support",

    // 5 Gauntlet squads
    "铁壁盾线": "Iron Line",
    "引力炮阵": "Gravity Barrage",
    "超频保核": "Overclock Core",
    "暗影截击": "Shadow Strike",
    "智核矩阵": "Apex Command",
    "智核协同中枢": "Apex Command Hub",

    // Chassis locomotion docs
    "朝向与移动方向一致时为全速。速度系数为 0.6 + 0.4 × max(0, cos(移动方向与朝向的夹角))²，横移和正面倒车为 60%。转身疾退会将机头转向撤离方向。":
      "Full speed when moving forward. Speed scales by 0.6 + 0.4 × max(0, cos(moveAngle − facing))²; strafing and facing backpedal run at 60%. Retreat Sprint turns the hull away.",
    "朝向与移动方向一致时为全速。速度系数为 0.6 + 0.4 × max(0, cos(移动方向与朝向的夹角))²，横移和正面倒车为 60%。转身疾退与侧向规避会将机头转向撤离方向。":
      "Full speed when moving forward. Speed scales by 0.6 + 0.4 × max(0, cos(moveAngle − facing))²; strafing and facing backpedal run at 60%. Retreat Sprint and Evade turn the hull toward escape.",
    "前后直线推进均可达到标称极速，无法横移；原地可按标称转速中心转向。沿车体轴线按 |cos(移动方向与朝向的夹角)|² 缩放推进速度，标配独立炮塔与机身朝向解耦。":
      "Full speed forward and reverse along hull axis with no lateral strafe; pivots in place at rated turn speed. Linear thrust scales by |cos(moveAngle − facing)|². Independent turret decouples aim from hull.",
    "机身可向任意方向等速移动，独立炮塔单独瞄准。架设、固定和收腿期间机身不能平移。":
      "Omnidirectional full-speed movement with an independent turret. Hull cannot translate while deploying, planted, or packing.",
    "前进与倒车均可达到标称极速，常规加减速度为 175 m/s²。车体转向速率乘以 0.26 + 0.74 × |纵向车速| / 极速，独立炮塔不受这一系数限制。":
      "Full speed forward and reverse with 175 m/s² acceleration. Turn rate scales by 0.26 + 0.74 × |longitudinal speed| / max speed; independent turret is unaffected.",

    // Mech descriptions & positioning
    "弧形前盾截住射向队友的火力。冲盾震击可打断目标动作。": "Curved frontal shield blocks incoming fire for allies. Shield Slam interrupts enemy actions.",
    "六足可以全速横移，每次齐射两发。架设后固定机身，提高射速与单发伤害。": "Omnidirectional hexapod firing twin bolts. Planting immobilizes the hull for major fire-rate and damage boosts.",
    "六枚弹片独立飞行，贴近可打满整束。推进滑步可带正面减伤贴脸并立即重置主炮冷却。": "Fires 6 independent pellets; deadly up close. Breach Boost dashes forward with 30% frontal mitigation and resets main gun cooldown on finish.",
    "中远距瞬发重炮，蓄力期间几乎不能转向，满蓄保持超时会过热重置。身板脆弱，需跟进找位并及时规避。": "Mid-long range hitscan railgun. Nearly locked in rotation while charging; holding full charge too long triggers overheat reset. Fragile hull requires positioning.",
    "中远距瞬发重炮，蓄力前半段保留小幅跟瞄、过半后几乎锁轴，满蓄保持超时会过热重置。身板脆弱，需跟进找位并及时规避。": "Mid-long range hitscan railgun. Retains partial tracking under 50% charge then locks rotation past 50%; holding full charge too long triggers overheat reset.",
    "履带自行曲射炮车，独立炮塔可越盾轰炸并标记集火，但拥有 220m 最小射程盲区，贴身极易被切。": "Tracked self-propelled mortar with independent turret. Arcs over shields and marks targets, but has a 220m minimum-range blind spot.",
    "履带自行曲射炮车，独立炮塔可越盾轰炸（双环衰减）并标记集火，但拥有 220m 最小射程盲区，贴身极易被切。": "Tracked self-propelled mortar with independent turret. Arcs over shields with dual-ring radial falloff and marks targets, but has a 220m minimum-range blind spot.",
    "前后双向极速，车体惯性大、转弯半径宽。独立炮塔支持预判射击，在开阔跑道里高速伸缩掠袭。": "High-speed bidirectional assault car with heavy inertia and wide turn radius. Independent turret supports lead fire during high-speed sweeps.",
    "贴身双刃快速斩击，绕背收益更高。相位冲刺独立冷却，可专盯敌方远程核心切入或保留脱身。": "Rapid close-range twin blades with high backstab bonus (1.82×). Phase Dash dives enemy backlines or escapes danger.",
    "贴身双刃快速斩击，绕背伤害更高且每次背击命中减少相位冲刺冷却。相位冲刺独立冷却，可在切入、追击与脱身间灵活切换。": "Rapid close-range twin blades with high backstab bonus (1.82×) and −0.9s Phase Dash CD per backstab hit. Phase Dash flexibly chains dives, chases, or escapes.",
    "直线钩索支持预判提前量出钩，将敌机拖至身前，打断充能、拔起炮座并截停车体。": "Linear grapple hook with lead aim. Pulls enemies in, interrupts charging, uproots planted turrets, and halts fast cars.",
    "履带重型引力战车，无常驻护盾但配独立炮塔。引力奇点预警后牵引并减速圈内敌机，用于反切护航或配合曲射/霰弹聚怪。": "Tracked heavy gravity vehicle without a frontal shield. Deploys a telegraphed Gravity Well that pulls and slows enemies to peel divers or set up AoE combos.",
    "六足轻量辅助核心，自卫火力微弱。可见能量链路持续叠层强化一名友机的伤害与射速，超距、眩晕或阵亡断链后快速衰减。": "Lightweight hexapod support with weak self-defense. Projects a visible Overclock Link to stack damage and fire-rate buffs on one ally; decays quickly if broken.",
    "六足辅助核心，配备自卫脉冲射线。可见能量链路持续叠层以伤害为主强化一名友机，超距、眩晕或阵亡断链后快速衰减。": "Hexapod support core with self-defense pulse beam. Projects a visible Overclock Link that mainly scales ally damage; decays quickly if broken.",

    "在前排挡住正面火力，给身后的队友争取输出空间。注意别让敌人绕到盾侧。": "Hold the frontline to shield allies behind you. Watch out for flankers slipping past the shield arc.",
    "一边横移一边持续输出。队友能稳住前线时，可以架设机炮换取更强火力。": "Strafe while outputting steady DPS. Plant turret for heavy firepower when allies hold the front.",
    "借助推进滑步绕盾贴近，滑步结束瞬间重置主炮可连续打出高额霰弹爆发。": "Use Breach Boost to slip around shields and chain an instant reloaded full-pellet shotgun burst.",
    "玻璃身板的中远距重炮。需要随战线寻找射界并在满蓄窗口内果断释放，落弹预警时应及时弃蓄走位。": "Glass-cannon mid-long range railgun. Advance for clean lines of sight, release before overheat, and abort charge to dodge mortars.",
    "履带自行火炮车，用曲射越盾压制或配合聚怪打溅射；严防刺客进入 220m 最小射程盲区。": "Tracked mortar vehicle bypassing shields and punishing grouped foes. Keep divers out of the 220m blind spot.",
    "利用开阔路线高速掠袭，前进或倒车时都能开火。转向半径大，贴边和频繁转向会拖累机动。": "Use open lanes for high-speed raids forward or in reverse. Avoid arena walls and tight turns.",
    "绕侧切入敌方后排，贴身攻击时优先找背面。相位冲刺也能留作脱身。": "Flank behind enemy backlines for high backstab damage. Save Phase Dash to dive or disengage.",
    "用抓钩打断蓄力或拖走架设中的敌机，把目标拉到近处。出手前留意目标走位和前方护盾。": "Hook charging or planted enemies into melee range. Watch target movement and enemy shields before firing.",
    "无盾履带控场前排。用引力奇点留住切后排的突击机，或把敌阵聚拢给天锤与破阵创造集中打击窗口。": "Unshielded tracked control frontline. Catch divers with Gravity Well or cluster enemies for Skyhammer and Breacher.",
    "后期持续强化核心。保持 420m 内安全拉线帮主力输出叠满 8 层超频，同时防备敌方高速突进与强控断链。": "Late-game scaling core. Stay within 420m to stack 8× Overclock on your carry while dodging dives and stuns.",

    // Actions
    "接敌开火": "Advance & Fire",
    "据守射击": "Hold & Fire",
    "正面倒退": "Backpedal Facing",
    "转身疾退": "Retreat Sprint",
    "保持射程": "Kite at Range",
    "护坦推进": "Follow Tank",
    "横移射击": "Strafe & Fire",
    "侧向规避": "Evade Hazard",
    "向量机动": "Vector Move",
    "冲盾震击": "Shield Slam",
    "架设炮座": "Plant Turret",
    "收起炮座": "Unplant Turret",
    "预测蓄炮": "Charge Rail",
    "释放轨炮": "Release Rail",
    "弃蓄重瞄": "Abort Charge",
    "数据链标记": "Mark Target",
    "直道钟摆": "Pendulum Drive",
    "紧急制动": "Emergency Brake",
    "迂回绕背": "Flank Behind",
    "相位突进": "Phase Dash",
    "电磁抓取": "Grapple Hook",
    "推进滑步": "Breach Boost",
    "引力奇点": "Gravity Well",
    "超频链路": "Overclock Link",

    // Targets
    "最近敌机": "Nearest Enemy",
    "残血敌机": "Lowest HP Enemy",
    "敌方后排": "Enemy Backline",
    "数据链目标": "Marked Target",
    "架设 / 蓄力敌机": "Planted / Charging Enemy",
    "最快敌机": "Fastest Enemy",
    "效用综合评定": "Utility Scored Target",
    "职阶：重装前排 (铁砧/钩爪/磁涡)": "Role: Frontline (Anvil/Talon/Vortex)",
    "职阶：远程火力 (镇岳/天锤/哒哒蛛/灵枢)": "Role: Ranged (Rail/Mortar/Spider/Beacon)",
    "职阶：近战突击 (影刃/破阵/钩爪)": "Role: Melee (Specter/Breacher/Talon)",
    "指定机种：镇岳": "Mech: Siege Rail",
    "指定机种：天锤": "Mech: Skyhammer",
    "指定机种：哒哒蛛": "Mech: Twinspider",
    "指定机种：飙风": "Mech: Squall",
    "指定机种：破阵": "Mech: Breacher",
    "指定机种：铁砧": "Mech: Anvil",
    "指定机种：影刃": "Mech: Specter",
    "指定机种：钩爪": "Mech: Talon",
    "指定机种：磁涡": "Mech: Vortex",
    "指定机种：灵枢": "Mech: Beacon",

    // Sensors, utility factors, force sources & curves
    "目标距离 ≤": "Target dist ≤",
    "目标距离 ≥": "Target dist ≥",
    "自身装甲 ≤": "Self HP ≤",
    "目标装甲 ≤": "Target HP ≤",
    "身处落弹圈": "In mortar zone",
    "处于预瞄线": "In rail laser",
    "直线射界畅通": "Clear line of fire",
    "战术动作就绪": "Skill ready",
    "存活友方重甲 ≥": "Alive ally tanks ≥",
    "当前蓄力 ≥": "Charge ≥",
    "目标偏离炮轴 ≥": "Target off-arc ≥",
    "炮座已架设": "Turret planted",
    "炮座已收起": "Turret mobile",
    "目标架设或蓄力中": "Target planted/charging",
    "目标移动速度 ≥": "Target speed ≥",
    "能源链路激活中": "Energy link active",
    "自身增幅层数 ≥": "Self buff stacks ≥",
    "身处引力场": "In gravity well",
    "处于安全区外": "Outside safe zone",

    "自身残血度": "Self HP missing",
    "自身健康度": "Self HP ratio",
    "目标残血度": "Target HP missing",
    "目标接近度": "Target proximity",
    "目标远离度": "Target farness",
    "目标在射程内": "Target in range",
    "处于预瞄激光": "In rail laser",
    "目标护盾充盈度": "Target shield ratio",
    "目标移动速度比": "Target speed ratio",
    "处于目标背击侧": "Target back exposed",
    "目标增幅层数比": "Target buff stacks",
    "自身增幅层数比": "Self buff stacks",
    "自身蓄力进度": "Self charge progress",
    "友方重甲接近度": "Ally tank proximity",
    "可链友机接近度": "Linkable ally proximity",
    "友方密集度": "Ally cluster",
    "敌方密集度": "Enemy cluster",
    "目标已被数据链标记": "Target is marked",

    "线性": "Linear",
    "危急暴增 (x²)": "Urgent (x²)",
    "平缓渐进 (√x)": "Root (√x)",
    "反向 (1−x)": "Invert (1−x)",
    "过半触发 (≥0.5)": "Step (≥0.5)",
    "恒定": "Constant",
    "线性衰减": "Linear falloff",
    "贴近急增 (平方)": "Urgent (squared)",
    "中段峰值": "Mid-peak",
    "引力 (靠近)": "Attract",
    "斥力 (远离)": "Repel",
    "理想距离环 (远吸近推)": "Ideal Range Band",
    "切向环绕 (绕侧)": "Orbit / Strafe",
    "垂直避让 (横跳)": "Sidestep",

    "当前锁定目标": "Current target",
    "敌方机体": "Enemy units",
    "友方机体": "Ally units",
    "友方重甲 (铁砧/钩爪/磁涡)": "Ally frontline (Anvil/Talon/Vortex)",
    "友方主力输出": "Ally carry",
    "敌方重甲": "Enemy frontline",
    "敌方远程": "Enemy ranged",
    "敌方近战": "Enemy melee",
    "敌方灵枢增幅机": "Enemy Beacon",
    "架设/蓄力敌机": "Planted/charging enemies",
    "迫击炮落弹红圈": "Mortar danger zone",
    "敌方引力奇点圈": "Enemy gravity well",
    "镇岳蓄力激光线": "Rail charge beam",
    "敌方抓钩飞行线": "Enemy grapple line",
    "逼近的敌方弹道": "Incoming projectiles",
    "敌方正前方炮口扇区": "Enemy muzzle cone",
    "友方狙击/抓钩射界": "Ally sniper/hook lane",
    "战场边界墙体": "Arena walls",
    "战场中心": "Arena center",
    "友方重盾身后掩护位": "Behind ally shield",
    "友方主力正面挡枪位": "Guard line in front of ally carry",
    "友方引力奇点中心": "Ally gravity well center",
    "目标背后背击位": "Behind target back",
    "指定战场坐标 [x, y]": "Arena point [x, y]",

    // Presets & common rule names
    "出厂默认": "Stock Default",
    "移动盾墙": "Mobile Shield Wall",
    "截击前锋": "Interrupt Vanguard",
    "锚定火力": "Anchored Firepower",
    "蟹步游击": "Crab Strafe",
    "效用罗盘游击": "Utility Compass Skirmish",
    "谨慎风筝": "Cautious Kite",
    "盾后爆冲": "Shield-Backed Boost",
    "势场绕盾突击": "Field Flank Assault",
    "短蓄速射": "Quick Half-Charge",
    "预判狙击": "Predictive Sniper",
    "定点清除": "Static Target Bombard",
    "预判截击飙风": "Intercept Squall",
    "急停变奏": "Brake Feint",
    "外线游骑": "Outer Flanker",
    "势场漂移掠袭": "Field Drift Raid",
    "远程猎手": "Backline Hunter",
    "保留脱身": "Save Dash Escape",
    "效用刺杀罗盘": "Utility Assassin Compass",
    "拔除炮台": "Uproot Turrets",
    "预判截停快车": "Intercept Fast Car",
    "护航反切": "Peel Escort",
    "势场引力开团": "Field Gravity Engage",
    "精准绑定主力": "Bind Carry & Escort",
    "效用罗盘伴随": "Utility Compass Escort",

    // Codex & Workshop
    "详细属性与武器": "Detailed Stats & Weapon",
    "专属战术动作": "Signature Skills",
    "出厂预设固件": "Stock Presets",
    "碰撞半径": "Hit Radius",
    "背击倍率": "Backstab Mult",
    "底盘类型": "Chassis",
    "护盾上限": "Shield Cap",
    "护盾扇角": "Shield Arc",
    "护盾恢复": "Shield Regen",
    "受损延迟": "Regen Delay",
    "最小射程盲区": "Min-Range Blind Spot",
    "爆炸伤害": "Blast Damage",
    "曲射延时": "Impact Delay",
    "爆炸半径": "Blast Radius",
    "独立炮塔": "Independent Turret",
    "单发伤害": "Damage",
    "齐射伤害": "Volley Damage",
    "炮弹速度": "Projectile Speed",
    "开火容差": "Fire Tolerance",
    "每次开火": "Per Shot",
    "弹片速度": "Pellet Speed",
    "散布": "Spread",
    "接敌距离": "Engage Stop Dist",
    "弹道": "Ballistics",
    "伤害曲线": "Damage Curve",
    "常规开火容差": "Normal Fire Arc",
    "炮口散布": "Muzzle Spread",
    "架设射速": "Planted Reload",
    "单次斩击": "Slash Damage",
    "背击冷却返还": "Backstab CD Refund",
    "单次拳击": "Punch Damage",
    "判定": "Hit Check",
    "自卫伤害": "Self-Defense Dmg",
    "发动条件": "Trigger",
    "冲刺": "Dash",
    "冷却": "Cooldown",
    "碰撞效果": "On Hit",
    "架设耗时": "Deploy Time",
    "收腿耗时": "Pack Time",
    "火力状态": "Weapon State",
    "喷射滑步": "Boost Dash",
    "减伤与装填": "Mitigation & Reload",
    "起蓄条件": "Charge Start",
    "满蓄与过载": "Full Charge & Overheat",
    "蓄力限制": "Charge Limit",
    "释放条件": "Release",
    "发射后": "After Shot",
    "效果": "Effect",
    "标记时间": "Mark Duration",
    "选敌效果": "Targeting Bonus",
    "发动距离": "Cast Range",
    "油门": "Throttle",
    "换向阈值": "Reverse Threshold",
    "跑道修正": "Lane Correction",
    "制动": "Brake",
    "触发距离": "Trigger Dist",
    "突进": "Dive",
    "脱离": "Escape",
    "钩索弹道": "Hook Shot",
    "控制效果": "CC Effect",
    "投掷距离": "Cast Range",
    "预警与持续": "Telegraph & Duration",
    "奇点效果": "Well Effect",
    "建链 / 断链": "Link / Break Range",
    "叠层与上限": "Stacking & Cap",
    "单层增益": "Per-Stack Buff",
    "选友规则": "Ally Selection",
    "固件可用 0–2 s 的 lead 指定提前量，瞄准点 = 目标位置 + 目标速度 × lead。": "Firmware supports 0–2 s lead aim: aimPoint = targetPos + targetVel × lead.",
    "挂载体": "Mounted",
    "挂载方案": "Mounted Preset",
    "本机延迟估算（另计中枢收令）": "Unit Latency Estimate (+Hub Read)",
    "战术程序 · 对象、记忆与协作": "Tactics Program · Bindings & Memory",
    "战术中枢 · 未启用": "Team CommandAI · Off",
    "LAYER 1 · 应急反射": "LAYER 1 · Reflex Rules",
    "自上而下短路": "Top-down short-circuit",
    "LAYER 2 · 效用综合决策": "LAYER 2 · Utility AI",
    "规则未命中时全量打分": "Score all actions on fallback",
    "LAYER 3 · 向量走位": "LAYER 3 · Vector Steering",
    "力场合力求解": "Force-field solver",
    "始终触发": "Always",
    "无条件": "Unconditional",
    "启用效用决策": "Enable Utility AI",
    "启用向量走位": "Enable Vector Steering",
    "编辑": "Edit",
    "移除": "Remove",
    "添加规则": "Add Rule",
    "保存到固件库": "Save to Library",
    "暂无已保存的个人固件。": "No saved personal firmwares yet.",
    "载入": "Load",
    "删除": "Delete",

    // After Action Report & Match Pool & Offline Share
    "我方胜利": "VICTORY",
    "镜像获胜": "DEFEAT",
    "平局": "DRAW",
    "↻ 重播本场": "↻ Replay",
    "战报详情": "Full Report",
    "收起战报": "Hide",
    "机体": "Unit",
    "输出": "Damage",
    "承伤": "Taken",
    "格挡": "Blocked",
    "技能/叠层": "Skills/Buff",
    "击毁": "KOs",
    "思考": "Think",
    "异步匹配池与阵容分享": "Match Pool & Team JSON Share",
    "匹配服务": "Match service",
    "官方匹配池": "Official pool",
    "自建匹配池": "Custom server",
    "撤回阵容": "Withdraw",
    "离线分享 · 队伍 JSON": "Offline sharing · Squad JSON",
    "发布后，其他玩家可以获取你的昵称、站位、机体固件和中枢。更新和撤回凭据仅保存在本机。": "Publishing shares your nickname, positions, firmware and CommandAI with other players. Your key to update or withdraw stays on this device.",
    "服务器地址": "Server URL",
    "公开昵称": "Display Name",
    "发布当前阵容": "Publish Current Squad",
    "拉取对手并载入": "Fetch & Load Opponent",
    "战斗仍在本机运行；此服务只交换配置。": "Battles run locally; this server only exchanges team configs.",
    "离线单队 JSON 分享（含 4 机、三层大脑、战术程序、中枢与站位）": "Offline Squad JSON Share (4 mechs, 3-layer brains, Tactics, CommandAI & positions)",
    "复制我方队伍 JSON": "Copy Ally Squad JSON",
    "粘贴导入为我方": "Import as Ally",
    "粘贴导入为敌方": "Import as Enemy",
    "粘贴单队 JSON，或点击下方按钮复制我方队伍。": "Paste squad JSON here, or copy your squad below.",
    "编辑敌方编队": "Edit Enemy Squad",
    "还原当前镜像": "Reset to Stock Mirror",
    "队级战术中枢 · 已启用": "Team CommandAI · Active",
    "更换我方机体": "Swap Ally Mech",
    "更换敌方机体": "Swap Enemy Mech",
    "重新开始当前模式": "Reset Current Mode",
    "清除本次战绩、部署与未保存的固件调整。个人固件库可在新局继续使用。": "Clear current run stats, deployment, and unsaved firmware edits. Your personal firmware library is kept.",
    "重开本局": "Reset Run",

    // Playtest Guide Modal
    "试玩指南 · 可编程智能体自走棋": "Playtest Guide · Agentic Auto-Battler",
    "方式 1 · 配置 API 直接游玩": "Option 1 · Built-in BYOK Assistant",
    "方式 2 · 外部 Agent 接管": "Option 2 · External Agent Takeover",
    "试玩预期提示：手动编程可玩性尚未验证": "Playtest Note: Manual Programming Not Yet Validated",
    "下次打开不再自动弹出": "Don't show automatically next time",
    "去配置 API": "Configure API",
    "异步匹配池": "Match Pool",
    "进入沙盘": "Enter Arena",

    // Assistant Drawer & Replay Drawer & Review Dialog
    "对话": "Chat",
    "工作区": "Workspace",
    "工具": "Tools",
    "连接": "Connect",
    "会话": "Chats",
    "新会话": "New Chat",
    "身份": "Mode",
    "协作": "Copilot",
    "顾问": "Advisor",
    "自主代理": "Autonomous",
    "＋ 新对话": "+ New",
    "搜索会话名称或内容": "Search chats...",
    "已归档": "Archived",
    "允许顾问暗中试跑 simulate（不改动当前部署）": "Allow Advisor read-only simulate runs (no live edits)",
    "最大心跳拍数": "Max Beats",
    "无进展熔断": "Stall Limit",
    "自主待命 · 发送长期目标即可启动心跳循环": "Autonomous idle · Send a long-term goal to start heartbeat loop",
    "急停自治": "Stop Auto",
    "看这里": "Pin Frame",
    "共同复盘": "2D Review",
    "撤销": "Undo",
    "停止": "Stop",
    "发送": "Send",
    "打开目录": "Open Folder",
    "新建笔记": "New Note",
    "刷新": "Refresh",
    "编队名称（可选）": "Squad name (optional)",
    "常驻偏好": "Preferences",
    "新建技能": "New Skill",
    "保存双方编队": "Save Both Squads",
    "筛选路径或搜索文件内容，回车搜索": "Filter path or press Enter to search content",
    "玩家和模型共用以下工具。可直接运行 JSON，或复制当前上下文交给外部模型，再粘贴它的调用。": "Player and model share the same tools. Run JSON directly or copy context for an external model.",
    "复制模型上下文": "Copy Context",
    "运行工具": "Run Tool",
    "已保存的配置": "Saved Profiles",
    "使用配置": "Load Profile",
    "删除配置": "Delete Profile",
    "接口协议": "API Protocol",
    "API 基址": "API Base URL",
    "模型 ID": "Model ID",
    "思考强度": "Reasoning Effort",
    "思考 token 预算": "Thinking Token Budget",
    "兼容接口思考开关": "Thinking Toggle",
    "服务商默认": "Provider default",
    "请求并显示接口提供的思考内容或摘要": "Request & show reasoning summary",
    "流式显示回复": "Stream responses",
    "工具调用": "Tool Calling",
    "自动 · 优先原生，明确不支持时回退": "Auto · Prefer native, fallback on unsupported",
    "仅原生 Function Calling": "Native Function Calling only",
    "文本兼容 · 仅工具调用使用 JSON": "Text JSON fallback only",
    "每次发送最多调用模型次数": "Max tool turns per send",
    "配置名称": "Profile Name",
    "加密保存 API Key": "Encrypt & save API Key",
    "保存命名配置": "Save Profile",
    "完成": "Done",
    "外部 Agent 接入（CLI / MCP / HTTP）": "External Agent Access (CLI / MCP / HTTP)",
    "开启本机外部接入（仅限 127.0.0.1，默认关闭）": "Enable local bridge (127.0.0.1 only, default OFF)",
    "外部权限档位": "Permission Tier",
    "只读观察（查询 / 复盘 / 副本试跑）": "Read-only (inspect / review / simulate)",
    "协作改阵（推荐 · 可改部署与固件，支持撤销）": "Collaborate (recommended · edit with undo)",
    "完整操控（额外允许开战 / 暂停 / 切模式）": "Full Control (also start / pause / switch mode)",
    "未开启": "Disabled",
    "复制 CLI 命令": "Copy CLI Cmd",
    "复制 MCP (stdio)": "Copy MCP (stdio)",
    "复制 MCP (HTTP)": "Copy MCP (HTTP)",
    "刷新令牌": "Rotate Token",
    "筛选战报文件名": "Filter report files...",
    "双局复盘": "Compare 2D",
    "报表详情": "Report",
    "A · 基准": "A · Baseline",
    "B · 对照（可选）": "B · Compare (optional)",
    "打开复盘": "Open Review",
    "查找首次分歧": "First Divergence",
    "全部槽位": "All Slots",
    "关注": "Focus Slot",
    "带这一帧去对话": "Send Frame to Chat",
    "钉住实验": "Pin Experiment",
    "未完实验": "Pinned Experiments",
    "同步播放": "Play",
    "上一帧": "Prev Tick",
    "下一帧": "Next Tick",
    "仅查看 A": "View A only",
    "还想弄清什么？下次从这里继续": "What do you want to investigate next?",

    // Canvas HUD short tags
    "中断": "STUN",
    "减速": "SLOW",
    "架设中": "DEPLOY",
    "已架设": "PLANTED",
    "收腿中": "PACK",
    "待机": "IDLE",
    "等待分支": "WAIT",
    "我方部署区": "ALLY DEPLOY",
    "敌方部署区": "ENEMY DEPLOY",
    "后方机动纵深": "REAR DEPTH",
    "终局安全区开始收缩": "Endgame safe zone shrinking",
    "安全区收缩击毁": "Zone shrink destroyed"
  };

  // Phrase / fragment replacements for dynamic composite strings when no exact hit exists
  const FRAGMENTS = [
    [/^(\d+)\.\s*(.+?)\s*\[中枢\]$/, (_, n, name) => `${n}. ${tr(name)} [Hub]`],
    [/^(\d+)\.\s*(铁壁盾线|引力炮阵|超频保核|暗影截击|智核矩阵)$/, (_, n, name) => `${n}. ${tr(name)}`],
    [/^第\s*(\d+)\s*\/\s*5\s*轮\s*·\s*累计\s*(\d+)\s*胜(.*)$/, (_, r, w, tail) => `Round ${r}/5 · ${w} Wins${tail.includes("结束") ? " · Tournament Complete" : ""}`],
    [/^(\d+)\s*条规则\s*·\s*([0-9–-]+)\s*ms$/, (_, n, ms) => `${n} rules · ${ms} ms`],
    [/^射程\s*(\d+)\s*m(.*)$/, (_, r, rest) => `Range ${r}m${tr(rest)}`],
    [/^近战\s*(\d+)\s*m(.*)$/, (_, r, rest) => `Melee ${r}m${tr(rest)}`],
    [/^\s*\/\s*盲区\s*(\d+)\s*m(.*)$/, (_, r, rest) => ` / Blind ${r}m${tr(rest)}`],
    [/^\s*\/\s*(冲盾|滑步|突进预设|抓钩|奇点|链路)\s*(\d+)\s*m$/, (_, lbl, m) => {
      const map = { "冲盾": "Slam", "滑步": "Boost", "突进预设": "Dash", "抓钩": "Hook", "奇点": "Well", "链路": "Link" };
      return ` / ${map[lbl] || lbl} ${m}m`;
    }],
    [/^效用决策\s*·\s*(.+?)(?:\s*·\s*(罗盘|叠加))?$/, (_, name, solver) => `Utility · ${tr(name)}${solver ? (solver === "罗盘" ? " · Compass" : " · Sum") : ""}`],
    [/^匹配\s*·\s*(.+)$/, (_, name) => `Match · ${name}`],
    [/^导入\s*·\s*(.+)$/, (_, name) => `Import · ${name}`],
    [/^战术程序\s*·\s*(.+)$/, (_, name) => `Tactics · ${tr(name)}`],
    [/^固件编译器\s*·\s*(.+)$/, (_, name) => `Compiler · ${tr(name)}`],
    [/^我方\s*·\s*(\d+)$/, (_, n) => `ALLY · ${n}`],
    [/^敌方\s*·\s*(\d+)$/, (_, n) => `ENEMY · ${n}`],
    [/^已载入对手：(.+)$/, (_, n) => `Loaded opponent: ${n}`],
    [/^已载入我方阵容：(.+)$/, (_, n) => `Loaded ally squad: ${n}`],
    [/^已载入敌方对手：(.+)$/, (_, n) => `Loaded enemy squad: ${n}`],
    [/^已复制我方单队 JSON（(\d+) 字符）。$/, (_, n) => `Copied ally squad JSON (${n} chars).`],
    [/^总伤害\s*(\d+)\s*:\s*(\d+)/, (_, a, b) => `Total Dmg ${a} : ${b}`]
  ];

  // Inline Chinese tokens replaced inside composite sentences (longest phrases first!)
  const INLINE = [
    ["LAYER 1 · 应急反射", "LAYER 1 · Reflex Rules"],
    ["LAYER 2 · 效用综合决策", "LAYER 2 · Utility AI"],
    ["LAYER 3 · 向量走位", "LAYER 3 · Vector Steering"],
    ["超时按剩余装甲比例总和裁定", "Timeout resolved by total remaining HP%"],
    ["职阶：重装前排 (铁砧/钩爪/磁涡)", "Role: Frontline"],
    ["职阶：远程火力 (镇岳/天锤/哒哒蛛/灵枢)", "Role: Ranged"],
    ["职阶：近战突击 (影刃/破阵/钩爪)", "Role: Melee"],
    ["目标架设或蓄力中", "Target planted/charging"],
    ["存活友方重甲", "Alive ally tanks"],
    ["目标偏离炮轴", "Target off-arc"],
    ["目标移动速度", "Target speed"],
    ["直线射界畅通", "Clear line of fire"],
    ["能源链路激活中", "Energy link active"],
    ["自身增幅层数", "Self buff stacks"],
    ["战术动作就绪", "Skill ready"],
    ["身处落弹圈", "In mortar zone"],
    ["处于预瞄线", "In rail laser"],
    ["身处引力场", "In gravity well"],
    ["炮座已架设", "Turret planted"],
    ["炮座已收起", "Turret mobile"],
    ["目标距离", "Target dist"],
    ["自身装甲", "Self HP"],
    ["目标装甲", "Target HP"],
    ["当前蓄力", "Charge"],
    ["最近敌机", "Nearest Enemy"], ["残血敌机", "Lowest HP Enemy"], ["敌方后排", "Enemy Backline"],
    ["数据链目标", "Marked Target"], ["架设 / 蓄力敌机", "Planted/Charging"], ["最快敌机", "Fastest Enemy"],
    ["效用综合评定", "Scored Target"], ["指定机种：", "Mech: "],
    ["重盾先锋", "Shield Vanguard"], ["双管机炮", "Twin Autocannon"], ["锥面霰弹", "Cone Scattergun"],
    ["蓄能轨炮", "Charge Railgun"], ["曲射火炮", "Artillery Mortar"], ["突击战车", "Assault Car"],
    ["双刃刺客", "Twin-Blade Assassin"], ["电磁斗士", "Grapple Brawler"], ["引力护卫", "Gravity Escort"],
    ["超频增幅", "Overclock Support"],
    ["自动交战中", "Auto-Battling"], ["退出回放", "Exit Replay"],
    ["中速预判轰炸", "Lead Bombard"], ["履带推进控场", "Tracked Control"], ["贴盾前压", "Shield Escort"],
    ["预判聚怪奇点", "Lead Gravity Well"], ["冲撞打断", "Bash Interrupt"], ["中断", "Interrupt"],
    ["预判抓钩", "Lead Hook"], ["推进切入", "Boost In"], ["独立游击", "Solo Skirmish"],
    ["链路锁定", "Mark Target"], ["维持核心链路", "Maintain Link"],
    ["投放引力奇点", "Gravity Well"], ["滑步贴脸", "Breach Boost"], ["冲盾震击", "Shield Slam"],
    ["蓄满释放", "Release Rail"], ["锁轴蓄能", "Charge Rail"], ["躲圈弃蓄", "Abort on Hazard"],
    ["贴身拉开盲区", "Back Off Blind Spot"], ["势场突击", "Field Assault"], ["罗盘蟹步", "Compass Strafe"],
    ["漂移掠袭", "Drift Raid"], ["绕背游走", "Flank Orbit"], ["相位切入", "Phase Dive"],
    ["出厂默认", "Stock Default"], ["压进射程", "Advance"], ["保持间距", "Kite"], ["规避落弹", "Evade"],
    ["协作 · 默认", "Copilot"], ["未配置模型", "No Model"], ["沙盒", "Sandbox"], ["默认", "Default"],
    ["开始交战", "Start Battle"], ["返回部署", "Back to Prep"], ["结束回放", "End Replay"],
    ["下一轮", "Next Round"], ["开启新锦标赛", "New Tournament"], ["快速结束", "Skip to Result"],
    ["战术助手", "Assistant"], ["单位百科", "Codex"], ["工坊", "Workshop"], ["回放", "Replays"],
    ["暂停", "Pause"], ["继续", "Resume"], ["部署阶段", "DEPLOYMENT"], ["交战中", "IN BATTLE"],
    ["战斗回放", "REPLAYING"], ["战斗结束", "RESULT"], ["铁砧", "Anvil"], ["哒哒蛛", "Twinspider"], ["破阵", "Breacher"], ["镇岳", "Siege Rail"],
    ["天锤", "Skyhammer"], ["飙风", "Squall"], ["影刃", "Specter"], ["钩爪", "Talon"],
    ["磁涡", "Vortex"], ["灵枢", "Beacon"],
    ["双足", "Biped"], ["履带", "Tracked"], ["六足", "Hexapod"], ["轮式", "Wheeled"],
    ["铁壁盾线", "Iron Line"], ["引力炮阵", "Gravity Barrage"], ["超频保核", "Overclock Core"],
    ["暗影截击", "Shadow Strike"], ["智核矩阵", "Apex Command"],
    ["沙盒演练", "Sandbox"], ["锦标赛", "Tournament"],
    ["盾挡", "Blocked"], ["首杀", "First KO"], ["击毁", "KO'd"], ["中枢交付", "Hub Deliveries"],
    ["常驻", "Base"], ["惩罚", "Scale"], ["反射", "Rules"], ["效用", "Utility"], ["力场", "Steering"],
    ["未满", "Gated"], ["已离场", "Destroyed"], ["装甲", "HP"], ["增幅", "Buff"], ["目标", "Target"],
    ["预判", "Lead"], [" 且 ", " & "], ["始终触发", "Always"],
    ["无", "None"], ["秒", "s"], ["层", " stacks"], ["台", " units"]
  ];

  function isEn() { return lang === "en"; }
  function getLang() { return lang; }

  function tr(text) {
    if (lang !== "en" || typeof text !== "string" || !text) return text;
    const trimmed = text.trim();
    if (!trimmed) return text;
    if (Object.hasOwn(EXACT, trimmed)) {
      return text.replace(trimmed, EXACT[trimmed]);
    }
    for (const [re, fn] of FRAGMENTS) {
      if (re.test(trimmed)) {
        const out = trimmed.replace(re, fn);
        return text.replace(trimmed, out);
      }
    }
    if (/[\u4e00-\u9fff]/.test(trimmed)) {
      let out = trimmed;
      for (const [zh, en] of INLINE) {
        if (out.includes(zh)) out = out.split(zh).join(en);
      }
      if (out !== trimmed) return text.replace(trimmed, out);
    }
    return text;
  }

  function mechName(key) {
    const m = typeof Atlas !== "undefined" ? Atlas.mechs[key] : null;
    if (!m) return key;
    return lang === "en" ? (EXACT[m.name] || m.code || m.name) : m.name;
  }

  // Long rich paragraphs inside Guide Modal translated explicitly
  const GUIDE_EN = {
    lead: "<strong>Agentic Auto-Battler</strong> is a programmable 4v4 tactical auto-battler built for <strong>autonomous AI agents</strong>. Hand off squad composition, deployment, 3-layer mech firmware, and post-battle review to your AI while you set strategy and watch live 3D combat.",
    opt1Desktop: "Open <strong>⌘ Assistant → Connect</strong> on the top left and add your own API key (OpenAI Chat Completions / Responses / Gemini) so the built-in assistant can analyze reports, edit squads, write firmware, and run batch simulations.",
    opt1Web: "Open <strong>⌘ Assistant → Connect</strong> on the top left and add your own API key (OpenAI / Responses / Gemini; CORS required in browser; keys stay in this page only).",
    opt2Desktop: "You are on Desktop: enable <strong>Local External Access</strong> at the bottom of <strong>⌘ Assistant → Connect</strong> (<code>127.0.0.1</code> HTTP / MCP / CLI) so Claude Code, Codex, Antigravity, or Claude Desktop can directly drive the arena and workspace.",
    opt2Web: "To connect local external agents (<strong>Claude Code / Codex / Antigravity / MCP</strong>) directly to the arena and workspace, please <strong>download the Desktop client</strong> and enable the local bridge.",
    notice: "This playtest focuses on <strong>Agent gameplay</strong> and <strong>3D spectating & replay</strong>. The manual rule/utility/steering editors in the Workshop are still early prototypes—handing firmware authoring to your Agent is strongly recommended."
  };

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA", "NOSCRIPT"]);
  const SKIP_IDS = new Set(["messages", "fileText", "manualTool", "manualResult", "programCode", "hubCode", "teamShareJson"]);
  const ATTRS = ["placeholder", "title", "aria-label"];

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.has(el.tagName) || SKIP_IDS.has(el.id) || el.hasAttribute("data-no-i18n")) return true;
    return false;
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    let p = node.parentElement;
    while (p) {
      if (shouldSkipElement(p)) return;
      p = p.parentElement;
    }
    if (lang === "en") {
      if (node.__i18nZh === undefined || (/[\u4e00-\u9fff]/.test(node.nodeValue) && node.nodeValue !== node.__i18nEn)) {
        node.__i18nZh = node.nodeValue;
      }
      const next = tr(node.__i18nZh);
      node.__i18nEn = next;
      if (node.nodeValue !== next) node.nodeValue = next;
    } else if (node.__i18nZh !== undefined) {
      if (node.nodeValue !== node.__i18nZh) node.nodeValue = node.__i18nZh;
    }
  }

  function translateAttrs(el) {
    if (!el || el.nodeType !== 1 || el.hasAttribute("data-no-i18n")) return;
    for (const attr of ATTRS) {
      if (!el.hasAttribute(attr)) continue;
      const cur = el.getAttribute(attr);
      el.__i18nAttrs ??= {};
      if (lang === "en") {
        if (el.__i18nAttrs[attr] === undefined || (/[\u4e00-\u9fff]/.test(cur) && cur !== el.__i18nAttrs[attr + "_en"])) {
          el.__i18nAttrs[attr] = cur;
        }
        const next = tr(el.__i18nAttrs[attr]);
        el.__i18nAttrs[attr + "_en"] = next;
        if (cur !== next) el.setAttribute(attr, next);
      } else if (el.__i18nAttrs[attr] !== undefined) {
        if (cur !== el.__i18nAttrs[attr]) el.setAttribute(attr, el.__i18nAttrs[attr]);
      }
    }
  }

  let applying = false;
  function translateTree(root) {
    if (!root || applying) return;
    applying = true;
    try {
      if (root.nodeType === 3) {
        translateTextNode(root);
        return;
      }
      if (root.nodeType === 1) translateAttrs(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeType === 1) translateAttrs(node);
        else if (node.nodeType === 3) translateTextNode(node);
      }
    } finally {
      applying = false;
    }
  }

  let observer = null;
  function ensureObserver() {
    if (observer || typeof MutationObserver === "undefined" || !document.body) return;
    observer = new MutationObserver(records => {
      if (applying || lang !== "en") return;
      for (const rec of records) {
        if (rec.type === "characterData") translateTextNode(rec.target);
        else if (rec.type === "attributes") translateAttrs(rec.target);
        else if (rec.type === "childList") {
          for (const n of rec.addedNodes) translateTree(n);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function syncLangButton() {
    const btn = document.getElementById("langToggle");
    if (btn) {
      btn.textContent = lang === "en" ? "中" : "EN";
      btn.setAttribute("aria-label", lang === "en" ? "Switch to Chinese" : "Switch to English");
      btn.title = lang === "en" ? "切换到中文界面" : "Switch to English UI";
    }
    if (document.documentElement) document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  }

  function setLang(next) {
    const target = next === "en" ? "en" : "zh";
    lang = target;
    try { localStorage.setItem(storageKey, lang); } catch {}
    syncLangButton();
    if (typeof document !== "undefined" && document.body) ensureObserver();
    for (const fn of listeners) {
      try { fn(lang); } catch {}
    }
    if (typeof document !== "undefined" && document.body) {
      translateTree(document.body);
    }
  }

  function toggle() { setLang(lang === "en" ? "zh" : "en"); }
  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function mount() {
    syncLangButton();
    ensureObserver();
    if (lang === "en" && document.body) translateTree(document.body);
  }

  return { getLang, isEn, setLang, toggle, onChange, tr, mechName, translateTree, mount, GUIDE_EN };
})();
if (typeof module !== "undefined" && module.exports) module.exports = I18n;
