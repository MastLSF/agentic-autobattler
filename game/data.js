"use strict";
const Atlas = (() => {
  const actions = {
    ADVANCE:"接敌开火", HOLD:"据守射击", BACKPEDAL_FACE:"正面倒退", RETREAT_SPRINT:"转身疾退",
    KITE_BACK:"保持射程", FOLLOW_TANK:"护坦推进", STRAFE:"横移射击", EVADE:"侧向规避",
    VECTOR_MOVE:"向量机动",
    DASH_SLAM:"冲盾震击", PLANT_TURRET:"架设炮座", UNPLANT_TURRET:"收起炮座",
    CHARGE_RAIL:"预测蓄炮", RELEASE_RAIL:"释放轨炮", ABORT_CHARGE:"弃蓄重瞄",
    MARK_TARGET:"数据链标记", PENDULUM_DRIVE:"直道钟摆", EMERGENCY_BRAKE:"紧急制动",
    FLANK:"迂回绕背", PHASE_DASH:"相位突进", GRAPPLE_HOOK:"电磁抓取",
    BREACH_BOOST:"推进滑步", GRAVITY_WELL:"引力奇点", LINK_ALLY:"超频链路"
  };
  const targets = {
    nearest:["最近敌机",12],
    weak:["残血敌机",29],
    rear:["敌方后排",32],
    marked:["数据链目标",19],
    fixed:["架设 / 蓄力敌机",36],
    fast:["最快敌机",31],
    scored:["效用综合评定",14],
    tank:["职阶：重装前排 (铁砧/钩爪/磁涡)",25],
    ranged:["职阶：远程火力 (镇岳/天锤/哒哒蛛/灵枢)",28],
    melee:["职阶：近战突击 (影刃/破阵/钩爪)",26],
    mech_rail:["指定机种：镇岳",30],
    mech_mortar:["指定机种：天锤",30],
    mech_spider:["指定机种：哒哒蛛",28],
    mech_car:["指定机种：飙风",28],
    mech_breach:["指定机种：破阵",28],
    mech_anvil:["指定机种：铁砧",24],
    mech_blade:["指定机种：影刃",28],
    mech_hook:["指定机种：钩爪",26],
    mech_vortex:["指定机种：磁涡",26],
    mech_beacon:["指定机种：灵枢",28]
  };
  // label, scan time, minimum, maximum, initial threshold, unit
  const sensors = {
    near:["目标距离 ≤",13,0,2800,320,"m"], far:["目标距离 ≥",13,0,2800,480,"m"],
    hp:["自身装甲 ≤",5,0,100,40,"%"], enemyHP:["目标装甲 ≤",15,0,100,45,"%"],
    hazard:["身处落弹圈",24], laser:["处于预瞄线",27], clear:["直线射界畅通",25],
    ready:["战术动作就绪",5], tanks:["存活友方重甲 ≥",23,0,4,1,"台"], 
    charge:["当前蓄力 ≥",5,0,100,72,"%"], offArc:["目标偏离炮轴 ≥",17,1,180,12,"°"],
    planted:["炮座已架设",5], mobile:["炮座已收起",5], special:["目标架设或蓄力中",16],
    speed:["目标移动速度 ≥",16,0,280,85,"m/s"],
    linked:["能源链路激活中",5], buffed:["自身增幅层数 ≥",5,0,8,4,"层"], inGravity:["身处引力场",20],
    outsideZone:["处于安全区外",5]
  };
  // Utility AI factors: [label, evalMs, defaultMin?, defaultMax?, unit?]
  const utilityFactors = {
    selfHpLow:["自身残血度",4],
    selfHpHigh:["自身健康度",4],
    enemyHpLow:["目标残血度",5],
    enemyDistNear:["目标接近度",5,0,800,"m"],
    enemyDistFar:["目标远离度",5,0,800,"m"],
    inRange:["目标在射程内",4],
    clearShot:["直线射界畅通",12],
    skillReady:["战术动作就绪",4],
    inHazard:["身处落弹圈",10],
    inLaser:["处于预瞄激光",12],
    inGravity:["身处引力场",10],
    targetSpecial:["目标架设或蓄力中",6],
    targetShielded:["目标护盾充盈度",5],
    targetSpeed:["目标移动速度比",5],
    targetBackExposed:["处于目标背击侧",6],
    targetBuffed:["目标增幅层数比",5],
    selfBuffed:["自身增幅层数比",4],
    chargeLevel:["自身蓄力进度",4],
    isPlanted:["炮座已架设",4],
    allyTankNear:["友方重甲接近度",8,0,800,"m"],
    allyLinkable:["可链友机接近度",7,0,460,"m"],
    allyCluster:["友方密集度",9],
    enemyCluster:["敌方密集度",9],
    isMarked:["目标已被数据链标记",5],
    outsideZone:["处于安全区外",5]
  };
  const utilityCurves = {
    linear:"线性",
    urgent:"危急暴增 (x²)",
    root:"平缓渐进 (√x)",
    invert:"反向 (1−x)",
    step:"过半触发 (≥0.5)"
  };
  // Vector steering force sources: [label, singleMs, allMs, supportsAll]
  const forceSources = {
    target:["当前锁定目标",4,4,false],
    enemy:["敌方机体",5,11,true],
    ally:["友方机体",5,11,true],
    allyTank:["友方重甲 (铁砧/钩爪/磁涡)",6,10,true],
    allyCarry:["友方主力输出",6,10,true],
    enemyTank:["敌方重甲",6,10,true],
    enemyRanged:["敌方远程",6,10,true],
    enemyMelee:["敌方近战",6,10,true],
    enemyBeacon:["敌方灵枢增幅机",6,10,true],
    enemyFixed:["架设/蓄力敌机",7,11,true],
    mortarZone:["迫击炮落弹红圈",9,9,false],
    gravityZone:["敌方引力奇点圈",9,9,false],
    railBeam:["镇岳蓄力激光线",10,10,false],
    hookLine:["敌方抓钩飞行线",9,9,false],
    projectile:["逼近的敌方弹道",10,10,false],
    enemyFireArc:["敌方正前方炮口扇区",9,9,false],
    allyFireLine:["友方狙击/抓钩射界",9,9,false],
    arenaEdge:["战场边界墙体",5,5,false],
    arenaCenter:["战场中心",4,4,false],
    allyShieldBehind:["友方重盾身后掩护位",7,7,false],
    allyGuardLine:["友方主力正面挡枪位",8,8,false],
    allyWell:["友方引力奇点中心",7,7,false],
    targetBack:["目标背后背击位",6,6,false],
    point:["指定战场坐标 [x, y]",4,4,false]
  };
  const forceKinds = {
    attract:"引力 (靠近)",
    repel:"斥力 (远离)",
    band:"理想距离环 (远吸近推)",
    orbit:"切向环绕 (绕侧)",
    sidestep:"垂直避让 (横跳)"
  };
  const forceCurves = {
    constant:"恒定",
    linear:"线性衰减",
    urgent:"贴近急增 (平方)",
    peak:"中段峰值"
  };
  const mortarBlast={delay:1.15,innerRadius:24,radius:70,damage:36};
  const shrink={start:55,duration:25,startRadius:1200,minRadius:220,dpsRatio:.06};
  const universal = ["ADVANCE","HOLD","BACKPEDAL_FACE","RETREAT_SPRINT","KITE_BACK","FOLLOW_TANK","STRAFE","EVADE","FLANK","VECTOR_MOVE"];
  const r = (name,action,conditions=[],target="nearest",lead=.6) => ({name,action,target,lead,conditions:conditions.map(c=>({type:c[0],value:c[1]??0}))});
  const p=(name,...rules)=>({name,rules});
  const safe=r("规避落弹","EVADE",[["hazard"]]);
  const chase=r("压进射程","ADVANCE");
  const kite=r("保持间距","KITE_BACK");
  const unit=(name,code,frame,role,desc,hp,speed,turn,range,reload,extra,presets)=>({name,code,frame,role,desc,hp,speed,turn,range,reload,actions:universal.concat(extra),presets});
  const mechs={
    anvil:unit("铁砧","ANVIL","双足","重盾先锋","弧形前盾截住射向队友的火力。冲盾震击可打断目标动作。",440,68,2.2,195,.8,["DASH_SLAM"],[
      p("出厂默认",r("冲盾震击","DASH_SLAM",[["near",175],["ready"]]),chase),
      p("移动盾墙",r("带盾后撤","BACKPEDAL_FACE",[["hp",48],["near",260]]),chase),
      p("截击前锋",safe,r("截断读条","DASH_SLAM",[["near",195],["ready"]],"fixed"),chase)
    ]),
    spider:unit("哒哒蛛","TWINSPIDER","六足","双管机炮","六足可以全速横移，每次齐射两发。架设后固定机身，提高射速与单发伤害。",210,94,4.8,350,.43,["PLANT_TURRET","UNPLANT_TURRET"],[
      p("出厂默认",kite),p("锚定火力",r("紧急撤锚","UNPLANT_TURRET",[["planted"],["near",165]]),r("建立炮位","PLANT_TURRET",[["near",335],["far",185],["clear"]]),chase),
      p("蟹步游击",safe,r("横移压制","STRAFE",[["near",335]]),chase),
      {name:"效用罗盘游击",rules:[r("危急撤锚","UNPLANT_TURRET",[["planted"],["hazard"]])],
        utility:{inertia:12,targetScorer:[{factor:"enemyHpLow",weight:42,curve:"linear"},{factor:"enemyDistNear",weight:36,curve:"linear",min:0,max:620},{factor:"targetSpecial",weight:26,curve:"linear"}],
          actions:[
            {name:"架炮压制",action:"PLANT_TURRET",target:"scored",lead:.35,base:8,conditions:[{type:"mobile",value:0},{type:"clear",value:0}],factors:[{factor:"inRange",weight:34,curve:"linear"},{factor:"enemyDistFar",weight:28,curve:"linear",min:140,max:340},{factor:"inHazard",weight:-85,curve:"linear"},{factor:"inLaser",weight:-85,curve:"linear"}]},
            {name:"收腿避险",action:"UNPLANT_TURRET",target:"scored",lead:.3,base:0,conditions:[{type:"planted",value:0}],factors:[{factor:"enemyDistNear",weight:75,curve:"urgent",min:0,max:200},{factor:"inLaser",weight:90,curve:"linear"},{factor:"selfHpLow",weight:32,curve:"linear"}]},
            {name:"罗盘蟹步",action:"VECTOR_MOVE",target:"scored",lead:.35,base:36,conditions:[],factors:[{factor:"inRange",weight:20,curve:"linear"},{factor:"isPlanted",weight:-40,curve:"linear"}]}
          ]},
        steering:{solver:"compass",facing:"target",override:false,deadzone:.15,smooth:.25,forces:[
          {name:"最佳射程环",source:"target",mode:"single",kind:"band",weight:1.4,minDist:220,maxDist:315,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"全向绕侧",source:"target",mode:"single",kind:"orbit",weight:.85,minDist:0,maxDist:460,curve:"constant",dir:"auto",veto:false,when:[]},
          {name:"躲红圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.8,minDist:0,maxDist:170,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"横躲激光",source:"railBeam",mode:"single",kind:"sidestep",weight:3.4,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"远离近战",source:"enemyMelee",mode:"all",kind:"repel",weight:1.8,minDist:0,maxDist:210,curve:"urgent",dir:"auto",veto:false,when:[]},
          {name:"离墙缓冲",source:"arenaEdge",mode:"single",kind:"repel",weight:1.6,minDist:0,maxDist:150,curve:"urgent",dir:"auto",veto:false,when:[]}
        ]}}
    ]),
    breach:unit("破阵","BREACHER","双足","锥面霰弹","六枚弹片独立飞行，贴近可打满整束。推进滑步可带正面减伤贴脸并立即重置主炮冷却。",290,92,3.6,320,.88,["BREACH_BOOST"],[
      p("出厂默认",r("滑步贴脸","BREACH_BOOST",[["ready"],["near",245],["far",90]]),chase),
      p("谨慎风筝",safe,r("倒退点射","KITE_BACK",[["near",300]]),chase),
      p("盾后爆冲",r("推进切入","BREACH_BOOST",[["ready"],["near",220],["far",85]]),r("贴盾前压","FOLLOW_TANK",[["tanks",1]]),r("独立游击","KITE_BACK")),
      {name:"势场绕盾突击",rules:[r("残血脱战规避","EVADE",[["hazard"]]),r("爆冲装填贴脸","BREACH_BOOST",[["ready"],["near",230],["far",85]],"scored",.25)],
        utility:{inertia:10,targetScorer:[{factor:"enemyHpLow",weight:48,curve:"linear"},{factor:"enemyDistNear",weight:42,curve:"linear",min:0,max:560},{factor:"targetShielded",weight:-28,curve:"linear"}],
          actions:[
            {name:"势场突击",action:"VECTOR_MOVE",target:"scored",lead:.35,base:45,conditions:[],factors:[{factor:"selfHpHigh",weight:25,curve:"linear"},{factor:"enemyHpLow",weight:30,curve:"linear"}]}
          ]},
        steering:{solver:"compass",facing:"auto",override:false,deadzone:.16,smooth:.32,forces:[
          {name:"贴脸散射环",source:"target",mode:"single",kind:"band",weight:1.6,minDist:55,maxDist:115,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"绕开重盾正面",source:"enemyTank",mode:"all",kind:"orbit",weight:1.1,minDist:0,maxDist:320,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"躲落弹圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.8,minDist:0,maxDist:170,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"躲引力场",source:"gravityZone",mode:"single",kind:"repel",weight:3.0,minDist:0,maxDist:190,curve:"urgent",dir:"auto",veto:false,when:[]},
          {name:"横躲激光",source:"railBeam",mode:"single",kind:"sidestep",weight:3.2,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"残血回盾后",source:"allyShieldBehind",mode:"single",kind:"attract",weight:2.8,minDist:0,maxDist:900,curve:"linear",dir:"auto",veto:false,when:[{type:"hp",value:38}]},
          {name:"防贴边",source:"arenaEdge",mode:"single",kind:"repel",weight:1.5,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:false,when:[]}
        ]}}
    ]),
    rail:unit("镇岳","SIEGE RAIL","双足","蓄能轨炮","中远距瞬发重炮，蓄力前半段保留小幅跟瞄、过半后几乎锁轴，满蓄保持超时会过热重置。身板脆弱，需跟进找位并及时规避。",195,62,2.3,560,1.05,["CHARGE_RAIL","RELEASE_RAIL","ABORT_CHARGE"],[
      p("出厂默认",r("蓄满释放","RELEASE_RAIL",[["charge",94]]),r("躲圈弃蓄","ABORT_CHARGE",[["hazard"],["charge",5]]),safe,r("锁轴蓄能","CHARGE_RAIL",[["clear"],["near",545]]),chase),
      p("短蓄速射",r("半蓄点放","RELEASE_RAIL",[["charge",48]]),r("躲圈弃蓄","ABORT_CHARGE",[["hazard"],["charge",5]]),safe,r("快速捕捉","CHARGE_RAIL",[["clear"],["near",550]],"nearest",.28),chase),
      p("预判狙击",r("躲圈弃蓄","ABORT_CHARGE",[["hazard"],["charge",5]]),safe,r("脱靶弃蓄","ABORT_CHARGE",[["charge",12],["offArc",14]]),r("重炮释放","RELEASE_RAIL",[["charge",84]]),r("提前量锁定","CHARGE_RAIL",[["clear"],["near",550]],"nearest",.85),r("拉开射距","KITE_BACK",[["near",280]]),chase)
    ]),
    mortar:{...unit("天锤","SKYHAMMER","履带","曲射火炮","履带自行曲射炮车，独立炮塔可越盾轰炸（双环衰减）并标记集火，但拥有 220m 最小射程盲区，贴身极易被切。",220,64,2.1,760,2.15,["MARK_TARGET"],[
      p("出厂默认",r("贴身拉开盲区","RETREAT_SPRINT",[["near",225]]),r("链路锁定","MARK_TARGET",[["ready"],["near",750]],"nearest",.42),r("中速预判轰炸","KITE_BACK",[],"nearest",.85)),
      p("定点清除",r("贴身拉开盲区","RETREAT_SPRINT",[["near",225]]),r("零提前量砸炮位","KITE_BACK",[],"fixed",0)),
      p("预判截击飙风",safe,r("贴身撤离","RETREAT_SPRINT",[["near",230]]),r("高提前量封飙风","KITE_BACK",[],"mech_car",1.05),r("协同收割","KITE_BACK",[],"marked",.65))
    ]),minRange:220},
    car:unit("飙风","SQUALL","轮式","突击战车","前后双向极速，车体惯性大、转弯半径宽。独立炮塔支持预判射击，在开阔跑道里高速伸缩掠袭。",260,245,1.2,380,.38,["PENDULUM_DRIVE","EMERGENCY_BRAKE"],[
      p("出厂默认",r("高速往返掠袭","PENDULUM_DRIVE",[],"nearest",.22)),
      p("急停变奏",r("预瞄急刹","EMERGENCY_BRAKE",[["laser"]]),r("直道钟摆","PENDULUM_DRIVE",[],"ranged",.25)),
      p("外线游骑",safe,r("绕侧猎杀远程","FLANK",[],"ranged",.25)),
      {name:"势场漂移掠袭",rules:[r("激光急刹","EMERGENCY_BRAKE",[["laser"]],"ranged",.22)],
        steering:{solver:"compass",facing:"move",override:false,deadzone:.12,smooth:.42,forces:[
          {name:"外线射程环",source:"target",mode:"single",kind:"band",weight:1.4,minDist:210,maxDist:340,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"大弧掠袭",source:"target",mode:"single",kind:"orbit",weight:1.35,minDist:0,maxDist:650,curve:"constant",dir:"auto",veto:false,when:[]},
          {name:"提前离墙",source:"arenaEdge",mode:"single",kind:"repel",weight:3.2,minDist:0,maxDist:280,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"躲红圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.6,minDist:0,maxDist:185,curve:"urgent",dir:"auto",veto:true,when:[]}
        ]},
        utility:{inertia:14,targetScorer:[{factor:"enemyHpLow",weight:40,curve:"linear"},{factor:"enemyDistNear",weight:35,curve:"linear",min:0,max:750},{factor:"targetSpecial",weight:30,curve:"linear"}],
          actions:[{name:"漂移掠袭",action:"VECTOR_MOVE",target:"scored",lead:.24,base:50,conditions:[],factors:[{factor:"inRange",weight:20,curve:"linear"}]}]}}
    ]),
    blade:unit("影刃","SPECTER","双足","双刃刺客","贴身双刃快速斩击，绕背伤害更高且每次背击命中减少相位冲刺冷却。相位冲刺独立冷却，可在切入、追击与脱身间灵活切换。",215,134,5.2,50,.29,["PHASE_DASH"],[
      p("出厂默认",r("相位切入","PHASE_DASH",[["near",255],["far",58],["ready"]]),chase),
      p("远程猎手",r("切入远程核心","PHASE_DASH",[["near",270],["far",58],["ready"]],"ranged"),r("绕后刺杀","FLANK",[],"ranged")),
      p("保留脱身",r("相位避险","PHASE_DASH",[["hazard"],["ready"]]),r("残血脱离","PHASE_DASH",[["hp",30],["ready"]]),r("侧翼进攻","FLANK")),
      {name:"效用刺杀罗盘",rules:[r("红圈闪避","PHASE_DASH",[["hazard"],["ready"]],"nearest",.2)],
        utility:{inertia:10,targetScorer:[{factor:"enemyHpLow",weight:55,curve:"urgent"},{factor:"enemyDistNear",weight:40,curve:"linear",min:0,max:650},{factor:"targetBackExposed",weight:32,curve:"linear"},{factor:"targetSpecial",weight:28,curve:"linear"}],
          actions:[
            {name:"相位突袭",action:"PHASE_DASH",target:"scored",lead:.22,base:12,conditions:[{type:"ready",value:0},{type:"near",value:265},{type:"far",value:55}],factors:[{factor:"enemyHpLow",weight:45,curve:"linear"},{factor:"targetSpecial",weight:30,curve:"linear"},{factor:"selfHpHigh",weight:25,curve:"linear"}]},
            {name:"绕背游走",action:"VECTOR_MOVE",target:"scored",lead:.15,base:34,conditions:[],factors:[{factor:"targetBackExposed",weight:22,curve:"linear"},{factor:"enemyDistNear",weight:25,curve:"linear",min:0,max:420}]}
          ]},
        steering:{solver:"compass",facing:"auto",override:false,deadzone:.14,smooth:.25,forces:[
          {name:"直插背击位",source:"targetBack",mode:"single",kind:"attract",weight:2.1,minDist:0,maxDist:900,curve:"constant",dir:"auto",veto:false,when:[]},
          {name:"避开敌方正面",source:"enemyFireArc",mode:"single",kind:"repel",weight:1.7,minDist:0,maxDist:360,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"躲红圈",source:"mortarZone",mode:"single",kind:"repel",weight:4.0,minDist:0,maxDist:170,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"横躲激光",source:"railBeam",mode:"single",kind:"sidestep",weight:3.5,minDist:0,maxDist:145,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"离墙缓冲",source:"arenaEdge",mode:"single",kind:"repel",weight:1.4,minDist:0,maxDist:130,curve:"urgent",dir:"auto",veto:false,when:[]}
        ]}}
    ]),
    hook:unit("钩爪","TALON","双足","电磁斗士","直线钩索支持预判提前量出钩，将敌机拖至身前，打断充能、拔起炮座并截停车体。",375,84,2.8,56,.61,["GRAPPLE_HOOK"],[
      p("出厂默认",r("预判抓钩","GRAPPLE_HOOK",[["near",485],["far",65],["ready"],["clear"]],"nearest",.32),chase),
      p("拔除炮台",r("强拆固定炮位","GRAPPLE_HOOK",[["special"],["near",495],["ready"]],"fixed",0),chase),
      p("预判截停快车",r("提前量钩飙风","GRAPPLE_HOOK",[["near",495],["speed",75],["ready"]],"mech_car",.48),r("前排搏击","ADVANCE"))
    ]),
    vortex:unit("磁涡","VORTEX","履带","引力护卫","履带重型引力战车，无常驻护盾但配独立炮塔。引力奇点预警后牵引并减速圈内敌机，用于反切护航或配合曲射/霰弹聚怪。",390,78,2.2,225,.72,["GRAVITY_WELL"],[
      p("出厂默认",r("投放引力奇点","GRAVITY_WELL",[["ready"],["near",365]],"nearest",.35),chase),
      p("护航反切",safe,r("截留突进敌机","GRAVITY_WELL",[["ready"],["near",370]],"melee",.25),r("前线拦截","ADVANCE",[],"melee",.2)),
      {name:"势场引力开团",rules:[r("红圈规避","EVADE",[["hazard"]]),r("预判聚怪奇点","GRAVITY_WELL",[["ready"],["near",370]],"scored",.35)],
        utility:{inertia:12,targetScorer:[{factor:"enemyCluster",weight:45,curve:"linear"},{factor:"enemyDistNear",weight:35,curve:"linear",min:0,max:420},{factor:"targetBuffed",weight:30,curve:"linear"}],
          actions:[{name:"履带推进控场",action:"VECTOR_MOVE",target:"scored",lead:.3,base:42,conditions:[],factors:[{factor:"enemyDistNear",weight:25,curve:"linear",min:0,max:360}]}]},
        steering:{solver:"compass",facing:"auto",override:false,deadzone:.15,smooth:.3,forces:[
          {name:"前压控制环",source:"target",mode:"single",kind:"band",weight:1.5,minDist:140,maxDist:210,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"躲落弹圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.5,minDist:0,maxDist:165,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"横躲激光",source:"railBeam",mode:"single",kind:"sidestep",weight:3.0,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"防贴边",source:"arenaEdge",mode:"single",kind:"repel",weight:1.6,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:false,when:[]}
        ]}}
    ]),
    beacon:unit("灵枢","BEACON","六足","超频增幅","六足辅助核心，配备自卫脉冲射线。可见能量链路持续叠层以伤害为主强化一名友机，超距、眩晕或阵亡断链后快速衰减。",225,88,4.6,360,.62,["LINK_ALLY"],[
      p("出厂默认",safe,r("维持核心链路","LINK_ALLY",[["near",700]]),kite),
      {name:"精准绑定主力",bindings:{
        carry:["first",["select","ally",["ne","$it.key","beacon"],["add",["mul","$it.range",1],["mul","$it.ratio",180]],"desc"]],
        threat:["first",["select","enemy",true,["distance","$carry","$it"],"asc"]],
        anchor:["offset","$carry","$threat",-140,85]
      },rules:[
        r("躲避落弹","EVADE",[["hazard"]]),
        {name:"绑定主力并伴随",target:"nearest",action:"HOLD",lead:.35,conditions:[],plan:{skillAction:"LINK_ALLY",skillTarget:"$carry",move:"$anchor",test:["exists","$carry"]}},
        kite
      ]},
      {name:"效用罗盘伴随",rules:[r("规避落弹","EVADE",[["hazard"]]),r("拉线增幅","LINK_ALLY",[["near",680]])],
        utility:{inertia:12,targetScorer:[{factor:"enemyDistNear",weight:40,curve:"linear",min:0,max:520},{factor:"enemyHpLow",weight:25,curve:"linear"}],
          actions:[{name:"伴随拉线",action:"VECTOR_MOVE",target:"scored",lead:.3,base:44,conditions:[],factors:[{factor:"allyLinkable",weight:35,curve:"linear",min:0,max:420},{factor:"selfHpHigh",weight:15,curve:"linear"}]}]},
        steering:{solver:"compass",facing:"target",override:false,deadzone:.14,smooth:.26,forces:[
          {name:"跟随主力输出",source:"allyCarry",mode:"single",kind:"band",weight:1.9,minDist:120,maxDist:280,curve:"linear",dir:"auto",veto:false,when:[]},
          {name:"远离敌方近战",source:"enemyMelee",mode:"all",kind:"repel",weight:2.5,minDist:0,maxDist:280,curve:"urgent",dir:"auto",veto:false,when:[]},
          {name:"躲红圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.9,minDist:0,maxDist:175,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"躲引力场",source:"gravityZone",mode:"single",kind:"repel",weight:3.2,minDist:0,maxDist:185,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"横躲激光",source:"railBeam",mode:"single",kind:"sidestep",weight:3.4,minDist:0,maxDist:145,curve:"urgent",dir:"auto",veto:true,when:[]},
          {name:"防贴边",source:"arenaEdge",mode:"single",kind:"repel",weight:1.6,minDist:0,maxDist:140,curve:"urgent",dir:"auto",veto:false,when:[]}
        ]}}
    ])
  };
  const locomotion={
    "双足":"朝向与移动方向一致时为全速。速度系数为 0.6 + 0.4 × max(0, cos(移动方向与朝向的夹角))²，横移和正面倒车为 60%。转身疾退与侧向规避会将机头转向撤离方向。",
    "履带":"前后直线推进均可达到标称极速，无法横移；原地可按标称转速中心转向。沿车体轴线按 |cos(移动方向与朝向的夹角)|² 缩放推进速度，标配独立炮塔与机身朝向解耦。",
    "六足":"机身可向任意方向等速移动，独立炮塔单独瞄准。架设、固定和收腿期间机身不能平移。",
    "轮式":"前进与倒车均可达到标称极速，常规加减速度为 175 m/s²。车体转向速率乘以 0.26 + 0.74 × |纵向车速| / 极速，独立炮塔不受这一系数限制。"
  };
  const dossier={
    anvil:{radius:17,shield:{capacity:145,arc:1.15,recharge:11,delay:2},skillRange:{label:"冲盾",meters:205},
      weapon:[["单发伤害","17"],["炮弹速度","405 m/s"],["开火容差","< 0.24 rad，按预判方向判定"]],
      skills:[{id:"DASH_SLAM",stats:[["发动条件","目标中心距 < 205 m，预判角偏差 < 0.24 rad"],["冲刺","460 m/s，最长 0.41 s"],["冷却","5 s"],["碰撞效果","双方碰撞半径之和 + 7 m 内命中，造成 34 伤害、0.76 s 眩晕并打断"]],note:"lead 改变冲刺方向；接触敌机或撞到边界时会结束冲刺。"}]},
    spider:{radius:14,weapon:[["齐射伤害","2 × 6，架设完成后 2 × 10"],["炮弹速度","470 m/s"],["炮口散布","两发各偏离炮轴 ±0.028 rad"],["独立炮塔","4.2 rad/s，开火容差 < 0.24 rad"],["架设射速","攻击间隔乘以 0.62，基础间隔 0.43 → 0.2666 s"]],
      skills:[{id:"PLANT_TURRET",stats:[["架设耗时","0.84 s"],["火力状态","架设完成才获得伤害与间隔加成，无独立冷却"]],note:"架设期间仍可用移动状态的伤害与间隔开火。lead 调整独立炮塔的瞄准方向。"},
        {id:"UNPLANT_TURRET",stats:[["收腿耗时","0.58 s"],["火力状态","开始收腿即恢复正常射击参数，结束后才恢复移动，无独立冷却"]]}]},
    breach:{radius:14,skillRange:{label:"滑步",meters:126},weapon:[["每次开火","6 枚独立弹片，每枚 9 伤害，全部命中为 54"],["弹片速度","465 m/s"],["散布","相邻弹片相隔 0.092 rad，最外侧为 ±0.23 rad"],["开火容差","< 0.24 rad，按预判方向判定"],["接敌距离","接敌开火的基础接近逻辑在 62 m 内且射界畅通时停止前进"]],
      skills:[{id:"BREACH_BOOST",stats:[["喷射滑步","420 m/s，持续 0.30 s（约 126 m）"],["减伤与装填","滑步期间正面受击减伤 30%；滑步正常结束瞬间立即重置主炮冷却"],["冷却","5.5 s"]],note:"lead 或 plan.skillPoint 决定滑步方向；中途被眩晕/抓钩打断会取消滑步且不重置冷却。"}]},
    rail:{radius:14,weapon:[["弹道","瞬时直线，命中首个障碍、护盾或敌机"],["伤害曲线","7 + 105 × 蓄力比例^1.7；未蓄力 7，满蓄 112"],["常规开火容差","< 0.24 rad，按预判方向判定"]],
      skills:[{id:"CHARGE_RAIL",stats:[["起蓄条件","目标中心距 ≤ 560 m，武器就绪，预判角偏差 < 0.065 rad"],["满蓄与过载","1.64 s 蓄满；满蓄保持超过 1.2 s 未释放将过热清零并进入 1.0 s 冷却"],["蓄力限制","机身停步；蓄力 < 50% 时转速为 0.35×，≥ 50% 后锁轴至 0.013×"]],note:"lead 决定起蓄前的预瞄方向。短蓄阶段可小幅跟瞄压制，追求满蓄重炮则须提前锁轴预瞄。"},
        {id:"RELEASE_RAIL",stats:[["释放条件","已在蓄力；沿当前炮轴发射，无二次距离或角度门槛"],["发射后","清空蓄力，武器进入 1.05 s 攻击间隔"]]},
        {id:"ABORT_CHARGE",stats:[["效果","决策命中时立即清空蓄力，停步重瞄；没有额外冷却"]]}]},
    mortar:{radius:14,backHit:false,weapon:[["最小射程盲区","220 m（目标或落点距自身 < 220 m 无法开火）"],["爆炸伤害","距机体外缘 ≤ 24 m 满伤 36，24–70 m 线性衰减至 0，绕过护盾、无背击倍率"],["曲射延时","1.15 s，发射时确定落点"],["爆炸半径","满伤内圈 24 m / 衰减外圈 70 m（均按落点距敌机外缘判定）"],["独立炮塔","4.2 rad/s，开火容差 < 0.24 rad"]],
      skills:[{id:"MARK_TARGET",stats:[["标记时间","5 s"],["冷却","6 s"],["选敌效果","队伍同时保留 1 个标记，使用数据链目标选择器时，被标记目标的排序分值减 3200"],["发动距离","引擎未设独立距离门槛，按固件条件与选敌执行"]],note:"lead 不改变标记目标；曲射落点为目标位置 + 目标速度 × lead，限制在战场内且距自身 ≥ 220 m。"}]},
    car:{radius:14,weapon:[["单发伤害","10"],["炮弹速度","520 m/s"],["独立炮塔","6.6 rad/s，开火容差 < 0.24 rad"]],
      skills:[{id:"PENDULUM_DRIVE",stats:[["油门","指令车速 ±245 m/s，常规加减速度 175 m/s²，无独立冷却"],["换向阈值","目标在车体前轴的投影 < 190 m 时切倒车，> 540 m 时切前进；也会按前后 165 m 的边界探测换向"],["跑道修正","绕侧目标横向偏置 150 m，跑道限制在距侧边至少 150 m，车头修正角上限 ±0.48 rad"]],note:"lead 调整独立炮塔预瞄。普通行驶在移动方向余弦 < −0.35 时优先倒车。撞边时若车速 > 65 m/s，会以反向 65 m/s 回弹并眩晕 0.22 s。"},
        {id:"EMERGENCY_BRAKE",stats:[["制动","目标车速归零，减速度 500 m/s²"],["冷却","无独立冷却，制动时仍按独立炮塔规则射击"]]}]},
    blade:{radius:14,melee:true,backHit:1.82,skillRange:{label:"突进预设",meters:255},
      weapon:[["单次斩击","11（背击 ×1.82 = 20.02）"],["背击冷却返还","每次背击命中减少相位冲刺剩余冷却 0.9 s"],["判定","瞬时直线单次命中，按预判方向发起，角偏差 < 0.95 rad"]],
      skills:[{id:"PHASE_DASH",stats:[["触发距离","引擎未设硬上限；出厂默认固件为 58–255 m"],["突进","560 m/s，时长夹在 0.05–0.36 s，按 (目标距离 − 30 m) / 560 计算；最长约 201.6 m"],["脱离","身处落弹圈或自身装甲 ≤30% 时脱离，持续 0.32 s，约 179.2 m"],["冷却","4.8 s（每次背击命中 −0.9 s）"]],note:"lead 调整突进方向；落弹规避时朝远离落点的方向移动。突进本身不造成伤害；连续背击可快速刷好下一发相位用于脱身或转火。"}]},
    hook:{radius:14,melee:true,skillRange:{label:"抓钩",meters:500},
      weapon:[["单次拳击","25"],["判定","瞬时直线单次命中，按预判方向发起，角偏差 < 0.95 rad"]],
      skills:[{id:"GRAPPLE_HOOK",stats:[["发动条件","目标中心距 ≤ 500 m，预判角偏差 < 0.16 rad"],["钩索弹道","600 m/s，命中伤害 19"],["控制效果","命中存活敌机时打断，眩晕 0.64 s，最高 620 m/s 拖拽 0.58 s；中心距 < 39 m 时停止"],["冷却","5.5 s"]],note:"lead 调整出钩瞄准。护盾能拦截钩索。"}]},
    vortex:{radius:16,skillRange:{label:"奇点",meters:380},
      weapon:[["单发伤害","15"],["炮弹速度","430 m/s"],["独立炮塔","4.4 rad/s，开火容差 < 0.24 rad"]],
      skills:[{id:"GRAVITY_WELL",stats:[["投掷距离","≤ 380 m（支持 lead 预判或 plan.skillPoint 指定落点）"],["预警与持续","0.45 s 预警圈 → 1.60 s 激活生效，半径 135 m"],["奇点效果","激活瞬伤 14（无背击）；持续施加 135 m/s 向心牵引与 35% 减速（无眩晕）"],["冷却","7.5 s"]],note:"持续 1.60 s 可覆盖天锤 1.15 s 曲射延时；战术程序可通过 $allyWell / $enemyWell 读取奇点坐标与剩余时间。本体无护盾，需注意远程集火。"}]},
    beacon:{radius:14,skillRange:{label:"链路",meters:420},
      weapon:[["自卫伤害","12"],["炮弹速度","470 m/s"],["独立炮塔","4.6 rad/s，开火容差 < 0.24 rad"]],
      skills:[{id:"LINK_ALLY",stats:[["建链 / 断链","420 m 内建立可见能量链路，超 460 m 或眩晕/阵亡/切目标立即断链"],["叠层与上限","持续连线每 1.0 s 叠 1 层，上限 8 层；断链后每秒衰减 2 层"],["单层增益","被链友机每层 +5.5% 伤害、+1.5% 射速（满 8 层 +44% 伤害 / +12% 射速，综合约 ×1.61）"],["选友规则","可用 plan.skillTarget 或 CommandAI 精确指定友机；否则默认优先 420 m 内主力输出"]],note:"拉线期间可全向移动并自卫射击。能量光束与叠层在战场完全可见，双方战术程序均可通过 buffStacks / linkTarget / linkedBy 读取。"}]}
  };
  const positioning={
    anvil:"在前排挡住正面火力，给身后的队友争取输出空间。注意别让敌人绕到盾侧。",
    spider:"一边横移一边持续输出。队友能稳住前线时，可以架设机炮换取更强火力。",
    breach:"借助推进滑步绕盾贴近，滑步结束瞬间重置主炮可连续打出高额霰弹爆发。",
    rail:"玻璃身板的中远距重炮。需要随战线寻找射界并在满蓄窗口内果断释放，落弹预警时应及时弃蓄走位。",
    mortar:"履带自行火炮车，用曲射越盾压制或配合聚怪打溅射；严防刺客进入 220m 最小射程盲区。",
    car:"利用开阔路线高速掠袭，前进或倒车时都能开火。转向半径大，贴边和频繁转向会拖累机动。",
    blade:"绕侧切入敌方后排，贴身攻击时优先找背面。相位冲刺也能留作脱身。",
    hook:"用抓钩打断蓄力或拖走架设中的敌机，把目标拉到近处。出手前留意目标走位和前方护盾。",
    vortex:"无盾履带控场前排。用引力奇点留住切后排的突击机，或把敌阵聚拢给天锤与破阵创造集中打击窗口。",
    beacon:"后期持续强化核心。保持 420m 内安全拉线帮主力输出叠满 8 层超频，同时防备敌方高速突进与强控断链。"
  };
  for(const [key,m] of Object.entries(mechs)){
    m.dossier={positioning:positioning[key],backHit:1.4,locomotion:locomotion[m.frame],...dossier[key]};
  }
  const keys=Object.keys(mechs), home=["anvil","spider","breach","rail"];
  const apexHub={
    name:"智核协同中枢",
    bindings:{
      front:["first",["select","team",["eq","$it.key","anvil"],0,"asc"]],
      anchor:["otherwise","$front",["first",["select","team",true,"$it.hp","desc"]]],
      focus:["first",["select","enemy",true,["add",["mul","$it.ratio",320],["distance","$anchor","$it"]],"asc"]]
    },
    rules:[{
      name:"近距残血同步集火",
      test:["exists","$focus"],
      ttl:1.2,
      share:{focus:"$focus"},
      orders:[
        {slot:1,task:"游击集火",aim:"$focus"},
        {slot:2,task:"爆冲收割",aim:"$focus"},
        {slot:3,task:"曲射点杀",aim:"$focus"}
      ]
    }]
  };
  const ghosts=[
    ["铁壁盾线","IRON LINE",["anvil","spider","breach","car"],[0,1,0,0],null],
    ["引力炮阵","GRAVITY BARRAGE",["vortex","mortar","anvil","breach"],[2,0,1,2],null],
    ["超频保核","OVERCLOCK CORE",["anvil","vortex","spider","beacon"],[1,1,1,1],null],
    ["暗影截击","SHADOW STRIKE",["blade","car","hook","rail"],[3,3,2,2],null],
    ["智核矩阵","APEX COMMAND",["anvil","spider","breach","mortar"],[0,0,0,0],apexHub]
  ];
  const clone=x=>JSON.parse(JSON.stringify(x));
  function validateConditions(list,max,err){
    if(!Array.isArray(list)||list.length>max)err("条件数量需要 0–"+max+" 个");
    return list.map(c=>{
      if(!c||!Object.hasOwn(sensors,c.type))err("未知条件");
      const spec=sensors[c.type];
      if(spec.length>2&&(!Number.isFinite(c.value)||c.value<spec[2]||c.value>spec[3]))err(spec[0]+" 超出范围");
      return {type:c.type,value:spec.length>2?c.value:0};
    });
  }
  function validateFactor(f,err){
    if(!f||!Object.hasOwn(utilityFactors,f.factor))err("未知效用因子");
    const spec=utilityFactors[f.factor];
    const weight=f.weight??25,curve=f.curve||"linear";
    if(!Number.isFinite(weight)||weight<-100||weight>100)err("因子权重需在 -100–100");
    if(!Object.hasOwn(utilityCurves,curve))err("未知效用曲线");
    const out={factor:f.factor,weight,curve};
    if(spec.length>2){
      const min=f.min??spec[2],max=f.max??spec[3];
      if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max>2800||max<=min)err("因子区间无效");
      out.min=min;out.max=max;
    }
    return out;
  }
  function validateUtility(input,key){
    const err=msg=>{throw Error("效用决策 · "+msg)};
    const str=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.trim().length<=n;
    if(!input||typeof input!=="object")err("配置格式错误");
    const inertia=input.inertia??12;
    if(!Number.isFinite(inertia)||inertia<0||inertia>40)err("防犹豫惯性分需在 0–40");
    const rawScorer=input.targetScorer??[];
    if(!Array.isArray(rawScorer)||rawScorer.length>8)err("目标评分因子需 0–8 条");
    const targetScorer=rawScorer.map((f,i)=>validateFactor(f,m=>err("目标因子 "+(i+1)+" · "+m)));
    if(!Array.isArray(input.actions)||!input.actions.length||input.actions.length>10)err("效用候选动作需 1–10 项");
    const acts=input.actions.map((a,i)=>{
      const aerr=m=>err("候选 "+(i+1)+" · "+m);
      if(!a||!str(a.name,24))aerr("名称需要 1–24 个字符");
      if(!mechs[key].actions.includes(a.action)||!Object.hasOwn(targets,a.target))aerr("动作或目标不适用于此机体");
      const lead=a.lead??.6,base=a.base??0;
      if(!Number.isFinite(lead)||lead<0||lead>2)aerr("提前量需要在 0–2 秒之间");
      if(!Number.isFinite(base)||base<-100||base>100)aerr("基础分需要在 -100–100 之间");
      const conditions=validateConditions(a.conditions??[],4,aerr);
      if(!Array.isArray(a.factors)||!a.factors.length||a.factors.length>8)aerr("打分因子需要 1–8 条");
      return {...(a.plan!==undefined?{plan:clone(a.plan)}:{}),name:a.name.trim(),action:a.action,target:a.target,lead,base,conditions,factors:a.factors.map((f,j)=>validateFactor(f,m=>aerr("因子 "+(j+1)+" · "+m)))};
    });
    return {inertia,targetScorer,actions:acts};
  }
  function validateSteering(input){
    const err=msg=>{throw Error("向量走位 · "+msg)};
    const str=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.trim().length<=n;
    if(!input||typeof input!=="object")err("配置格式错误");
    const solver=input.solver||"compass",facing=input.facing||"auto",override=!!input.override;
    const deadzone=input.deadzone??.18,smooth=input.smooth??.35;
    if(!["sum","compass"].includes(solver))err("solver 仅支持 sum 或 compass");
    if(!["auto","target","move"].includes(facing))err("facing 仅支持 auto、target 或 move");
    if(!Number.isFinite(deadzone)||deadzone<0||deadzone>1)err("死区需在 0–1 之间");
    if(!Number.isFinite(smooth)||smooth<0||smooth>.85)err("平滑度需在 0–0.85 之间");
    if(!Array.isArray(input.forces)||!input.forces.length||input.forces.length>12)err("力场项需 1–12 条");
    const forces=input.forces.map((f,i)=>{
      const ferr=m=>err("力 "+(i+1)+" · "+m);
      if(!f||!str(f.name,24))ferr("名称需要 1–24 个字符");
      if(!Object.hasOwn(forceSources,f.source))ferr("未知力源 "+f.source);
      if(!Object.hasOwn(forceKinds,f.kind))ferr("未知力类型 "+f.kind);
      const spec=forceSources[f.source],mode=spec[3]&&f.mode==="all"?"all":"single";
      const weight=f.weight??1,minDist=f.minDist??0,maxDist=f.maxDist??(f.kind==="band"?320:600);
      const curve=f.curve||"linear",dir=f.dir||"auto",veto=!!f.veto;
      if(!Number.isFinite(weight)||weight<.05||weight>6)ferr("权重需在 0.05–6 之间");
      if(!Number.isFinite(minDist)||!Number.isFinite(maxDist)||minDist<0||maxDist>2600||maxDist<minDist)ferr("距离区间无效");
      if(!Object.hasOwn(forceCurves,curve))ferr("未知衰减曲线");
      if(!["cw","ccw","auto"].includes(dir))ferr("环绕方向需为 cw、ccw 或 auto");
      const when=validateConditions(f.when??[],4,ferr);
      const out={...(f.plan!==undefined?{plan:clone(f.plan)}:{}),name:f.name.trim(),source:f.source,mode,kind:f.kind,weight,minDist,maxDist,curve,dir,veto,when};
      if(f.source==="point"&&f.plan?.point===undefined){
        if(!Array.isArray(f.point)||f.point.length!==2||!f.point.every(Number.isFinite))ferr("指定坐标需要 [x, y]");
        out.point=[Math.max(0,Math.min(2200,f.point[0])),Math.max(0,Math.min(1800,f.point[1]))];
      }
      return out;
    });
    return {solver,facing,override,deadzone,smooth,forces};
  }
  function validate(input,key){
    const hasUtility=Boolean(input?.utility);
    if(!input||!Array.isArray(input.rules)||(!hasUtility&&!input.rules.length)||input.rules.length>16)throw Error(hasUtility?"规则需要 0–16 条":"每套固件需要 1–16 条规则");
    const str=(s,n)=>typeof s==="string"&&s.trim().length>0&&s.trim().length<=n;
    if(!str(input.name,32))throw Error("固件名称需要 1–32 个字符");
    const out={name:input.name.trim(),rules:input.rules.map((rule,i)=>{
      const err=msg=>{throw Error("规则 "+(i+1)+" · "+msg)};
      if(!rule||!str(rule.name,24))err("名称需要 1–24 个字符");
      if(!mechs[key].actions.includes(rule.action)||!Object.hasOwn(targets,rule.target))err("动作或目标不适用于此机体");
      const lead=rule.lead??.6;
      if(!Number.isFinite(lead)||lead<0||lead>2)err("提前量需要在 0–2 秒之间");
      return {...(rule.plan!==undefined?{plan:clone(rule.plan)}:{}),name:rule.name.trim(),action:rule.action,target:rule.target,lead,conditions:validateConditions(rule.conditions,8,err)};
    })};
    if(input.utility)out.utility=validateUtility(input.utility,key);
    if(input.steering)out.steering=validateSteering(input.steering);
    if(input.bindings!==undefined)out.bindings=clone(input.bindings);
    if(input.local!==undefined)out.local=CommandAI.local(input.local);
    Tactics.inspect(out);
    for(const row of [...out.rules,...(out.utility?.actions||[])]){
      const skill=row.plan?.skillAction;
      if(skill!==undefined&&(!universal.includes(row.action)||!["MARK_TARGET","DASH_SLAM","PHASE_DASH","GRAPPLE_HOOK","PLANT_TURRET","UNPLANT_TURRET","CHARGE_RAIL","RELEASE_RAIL","ABORT_CHARGE","BREACH_BOOST","GRAVITY_WELL","LINK_ALLY"].includes(skill)||!mechs[key].actions.includes(skill))){
        throw Error(row.name+" · skillAction 需要通用移动动作和本机专属技能");
      }
    }
    return out;
  }
  const latency={base:24,scale:.45};
  const applyScale=extra=>Math.round(extra*latency.scale);
  function steeringMemory(s){
    return s?(s.solver==="compass"?14:6)+s.forces.length*6+s.forces.reduce((n,f)=>n+(f.when?.length||0)*2,0):0;
  }
  function utilityMemory(u){
    return u?u.actions.length*10+u.actions.reduce((n,a)=>n+a.factors.length*2+(a.conditions?.length||0)*3,0)+(u.targetScorer?.length||0)*6:0;
  }
  const rawMemoryExtra=fw=>fw.rules.length*12+fw.rules.reduce((sum,rule)=>sum+rule.conditions.length*3,0)+utilityMemory(fw.utility)+steeringMemory(fw.steering)+Tactics.inspect(fw).nodes;
  const memory=fw=>latency.base+applyScale(rawMemoryExtra(fw));
  const branch=rule=>8+(rule.plan?.aim===undefined?targets[rule.target][1]:0);
  function steeringEvalCost(s){
    if(!s)return 0;
    return s.forces.reduce((sum,f)=>{
      const spec=forceSources[f.source];
      return sum+(f.mode==="all"?spec[2]:spec[1])+(f.when?.length?f.when.reduce((m,c)=>m+sensors[c.type][1],0):0);
    },0);
  }
  function utilityEvalCost(u){
    if(!u)return 0;
    const scorer=(u.targetScorer?.length||0)?u.targetScorer.reduce((n,f)=>n+utilityFactors[f.factor][1],0)+10:0;
    return scorer+u.actions.reduce((sum,a)=>sum+6+targets[a.target][1]+a.conditions.reduce((n,c)=>n+sensors[c.type][1],0)+a.factors.reduce((n,f)=>n+utilityFactors[f.factor][1],0),0);
  }
  function estimate(fw){
    const memExtra=rawMemoryExtra(fw),steerMax=steeringEvalCost(fw.steering);
    const program=Tactics.inspect(fw);
    const scorer=fw.utility?.targetScorer;
    const scan=scorer?.length?10+scorer.reduce((n,f)=>n+utilityFactors[f.factor][1],0):0;
    const full=r=>branch(r)+r.conditions.reduce((n,c)=>n+sensors[c.type][1],0);
    const usesSteer=act=>Boolean(fw.steering&&(act==="VECTOR_MOVE"||fw.steering.override));
    let extra=memExtra,ends=[],paid=false;
    for(const rule of fw.rules){
      if(!paid&&rule.target==="scored"&&rule.plan?.aim===undefined){extra+=scan;paid=true}
      const sExtra=usesSteer(rule.action)?steerMax:0;
      ends.push(latency.base+applyScale(extra+full(rule)+sExtra));
      extra+=full(rule)+9;
      if(!rule.conditions.length&&rule.plan?.test===undefined&&rule.plan?.aim===undefined)break;
    }
    const fallsThrough=!fw.rules.length||fw.rules.every(rule=>rule.conditions.length||rule.plan?.test!==undefined||rule.plan?.aim!==undefined);
    if(fallsThrough){
      if(fw.utility){
        const utilCost=utilityEvalCost(fw.utility)-(paid?scan:0);
        const anySteer=fw.utility.actions.some(a=>usesSteer(a.action));
        ends.push(latency.base+applyScale(extra+utilCost+(anySteer?steerMax:0)));
      }else ends.push(latency.base+applyScale(extra));
    }
    // Conditional scans and short-circuited expressions can cost less than the full path.
    const variable=program.nodes||steerMax||fw.rules.some(r=>r.conditions.length>1)||fw.utility?.actions.some(a=>a.conditions.length||a.target!=="scored"&&scan);
    return [variable?memory(fw):Math.min(...ends),Math.max(...ends)+Math.ceil(program.maxCost*latency.scale)];
  }
  return {mechs,keys,home,ghosts,mortarBlast,shrink,targets,sensors,actions,utilityFactors,utilityCurves,forceSources,forceKinds,forceCurves,latency,applyScale,rawMemoryExtra,clone,validate,memory,branch,steeringMemory,utilityMemory,steeringEvalCost,utilityEvalCost,estimate};
})();
