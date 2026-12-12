"use strict";
const Harness=(()=>{
  const clone=Atlas.clone,pretty=x=>JSON.stringify(x,null,2),stamp=()=>new Date().toISOString().replace(/[:.]/g,"-")+"-"+Math.random().toString(36).slice(2,6);
  const disk=window.forgeDesk, prefix="forge.workspace.";
  const io=disk||{
    list:async()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)).sort(),
    listMeta:async()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>({name:k.slice(prefix.length),mtimeMs:0})).sort((a,b)=>b.name.localeCompare(a.name)),
    read:async n=>{const s=localStorage.getItem(prefix+n);if(s===null)throw Error("文件不存在");return s},
    write:async(n,s)=>localStorage.setItem(prefix+n,s),
    remove:async n=>{if(!/^skills\/[-_ .\p{L}\p{N}]+\.md$/u.test(n))throw Error("仅允许移除 skills/*.md 技能文件");if(localStorage.getItem(prefix+n)===null)throw Error("文件不存在");localStorage.removeItem(prefix+n);return true},
    source:async n=>{const r=await fetch(n);if(!r.ok)throw Error("源码读取失败");return r.text()}
  };
  function parseStampMs(name){
    const m=String(name).match(/(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/);
    return m?Date.parse(m[1]+"T"+m[2]+":"+m[3]+":"+m[4]+"."+m[5]+"Z")||0:0;
  }
  async function listRecent(filterFn,dir){
    const items=typeof io.listMeta==="function"?await io.listMeta(dir):(await io.list()).map(name=>({name,mtimeMs:parseStampMs(name)}));
    const filtered=filterFn?items.filter(x=>filterFn(x.name)):items.slice();
    filtered.sort((a,b)=>(b.mtimeMs||parseStampMs(b.name))-(a.mtimeMs||parseStampMs(a.name))||b.name.localeCompare(a.name));
    return filtered;
  }
  const assert=(v,msg)=>{if(!v)throw Error(msg)};
  const round=x=>Math.round(x*100)/100;
  const summary=u=>{
    const out={id:u.id,key:u.key,hp:round(u.hp),x:round(u.x),y:round(u.y),shield:round(u.shield),target:u.target,rule:u.ruleName,action:u.act,ms:u.ms,face:round(u.face),gun:round(u.gun),cd:round(u.cd),skill:round(u.skill),charge:round(u.charge),vx:round(u.vx),vy:round(u.vy),stun:round(u.stun)};
    if(Math.floor(u.buff||0)>0)out.buff=Math.floor(u.buff);
    if(u.linkTarget!=null)out.linkTarget=u.linkTarget;
    if(u.slow>0)out.slow=round(u.slow);
    if(u.program)out.program=u.program;
    if(u.steerDebug)out.steer={solver:u.steerDebug.solver,veto:u.steerDebug.veto,fx:u.steerDebug.fx,fy:u.steerDebug.fy,vectors:u.steerDebug.vectors};
    if(u.utilityDebug)out.utility={winner:u.utilityDebug.winner,scores:u.utilityDebug.scores.map(s=>({name:s.name,action:s.action,score:s.score,gated:s.gated}))};
    return out;
  };
  function validate(input){
    assert(Array.isArray(input.teams)&&input.teams.length===2&&Number.isInteger(input.seed)&&input.seed>=0&&input.seed<=4294967295,"需要双方阵容和 uint32 seed");
    const teams=input.teams.map((team,side)=>{
      assert(Array.isArray(team)&&team.length===4&&new Set(team.map(c=>c.key)).size===4,"每方四台，机种不可重复。交换机种请同时修改两个槽位");
      return team.map(({key,x,y,fw},i)=>{
        assert(Atlas.keys.includes(key),"未知机种 "+key);
        const z=Arena.deployZone,dx=side?Arena.W-x:x;
        assert(Number.isFinite(x)&&Number.isFinite(y)&&dx>=z.minX+24&&dx<=z.maxX-24&&y>=z.minY+24&&y<=z.maxY-24,"槽位 "+(side*4+i)+" 超出部署区");
        assert(!team.slice(0,i).some(c=>Arena.dist(c,{x,y})<52),"同队机体中心至少间隔 52 m");
        return {key,x,y,fw:Atlas.validate(fw,key)};
      });
    });
    const hubs=input.hubs??[null,null];
    assert(Array.isArray(hubs)&&hubs.length===2,"hubs 需要双方配置");
    const hubScale=input.hubScale??1;
    assert(Number.isFinite(hubScale)&&hubScale>=.25&&hubScale<=4,"双方中枢耗时倍率需 0.25–4");
    return {teams,seed:input.seed,hubScale,hubs:hubs.map(CommandAI.validate)};
  }
  function patch(base,changes=[]){
    assert(Array.isArray(changes),"changes 必须是数组");
    const out=clone(base);
    for(const change of changes){
      if("hubScale" in change){
        assert(Object.keys(change).length===1,"倍率请单独设置");
        out.hubScale=change.hubScale;
        continue;
      }
      if("hub" in change||"hubJson" in change){
        assert([0,1].includes(change.side)&&Object.keys(change).length===2,"中枢修改需要 side 和 hub 或 hubJson");
        out.hubs??=[null,null];
        out.hubs[change.side]=CommandAI.validate("hubJson" in change?JSON.parse(change.hubJson):change.hub);
        continue;
      }
      const {id,key,x,y,preset,fw}=change;
      assert(Number.isInteger(id)&&id>=0&&id<8,"槽位 id 为 0–7");
      assert(Object.keys(change).every(k=>["id","key","x","y","preset","fw","fwJson"].includes(k)),"未知修改字段");
      const c=out.teams[id>>2][id%4],next=key??c.key;
      assert(Atlas.keys.includes(next),"未知机种 "+next);
      if(next!==c.key||preset!==undefined)c.fw=clone(Atlas.mechs[next].presets[preset??0]??null);
      c.key=next;if(x!==undefined)c.x=x;if(y!==undefined)c.y=y;assert(fw===undefined||change.fwJson===undefined,"fw 与 fwJson 只能选一个");
      if(fw!==undefined)c.fw=clone(fw);
      if(change.fwJson!==undefined)c.fw=JSON.parse(change.fwJson);
    }
    return validate(out);
  }
  const overview=b=>({seed:b.seed,hubScale:b.hubScale??1,hubs:b.hubs??[null,null],units:b.teams.flat().map((c,id)=>({id,key:c.key,x:round(c.x),y:round(c.y),firmware:c.fw.name,latencyMs:Atlas.estimate(c.fw)}))});
  const versions={engine:"0.3.4.1-demo",command:1,primitives:Tactics.guide.version,roster:"0.3.4.1-demo",latencyScale:Atlas.latency.scale};
  function report(battle,w,kind){
    const units=w.units.map(u=>{
      const s=u.stats;
      const stats={...s,meanMs:round(s.cpu/Math.max(1,s.thoughts)),travel:round(u.travel),
        stationarySeconds:round(s.stationaryTicks*Arena.step),idleSeconds:round(s.idleTicks*Arena.step),fireFraction:s.readyTicks?round(s.fired/s.readyTicks):null,
        stateSeconds:Object.fromEntries(Object.entries(s.states).map(([k,n])=>[k,round(n*Arena.step)]))};
      return {...summary(u),stats};
    });
    return {version:1,...versions,kind,date:new Date().toISOString(),battle:clone(battle),
      command:w.hubs.map(h=>h?{cycles:h.cycles,delivered:h.delivered,totalMs:h.totalMs,last:h.current}:null),winner:w.winner,timeout:w.time>=Arena.limit,seconds:round(w.time),events:w.events,units};
  }
  function experiments(base,options){
    const mirrors=options.mirrors??[null],variants=options.variants??[{}],cases=[];
    assert(Array.isArray(mirrors)&&mirrors.length&&Array.isArray(variants)&&variants.length,"镜像和方案需为非空数组");
    for(const [index,variant] of variants.entries())for(const mirror of mirrors){
      const initial=clone(base);
      if(mirror!==null){
        const g=Atlas.ghosts[mirror];
        assert(Number.isInteger(mirror)&&g,"未知镜像编号");
        initial.hubs??=[null,null];
        initial.hubs[1]=g[4]?CommandAI.validate(g[4]):null;
        initial.teams[1]=g[2].map((k,j)=>Arena.config(k,1,j,g[3][j]));
        initial.seed=417+mirror;
      }
      if(options.seed!==undefined)initial.seed=options.seed;
      const battle=patch(initial,[...(options.changes??[]),...(variant.changes??[])]);
      for(const side of options.swapSides?[0,1]:[0]){
        const teams=side?battle.teams.slice().reverse().map(team=>team.map(c=>({...c,x:Arena.W-c.x}))):battle.teams;
        for(const seed of options.bothOrders?[battle.seed,(battle.seed^1)>>>0]:[battle.seed]){
          const hubs=side?battle.hubs.slice().reverse():battle.hubs;
          cases.push({battle:{teams,seed,hubs,hubScale:battle.hubScale},mirror,side,index,label:variant.label??options.label??""});
        }
      }
    }
    return cases;
  }
  function standings(runs){
    const groups=new Map();
    for(const r of runs){
      const key=r.index+"/"+r.mirror;
      if(!groups.has(key))groups.set(key,{index:r.index,label:r.label,mirror:r.mirror,wins:0,losses:0,draws:0,timeouts:0,samples:{}});
      const group=groups.get(key),outcome=r.winner<0?"draws":r.winner===r.side?"wins":"losses";
      group[outcome]++;
      if(r.timeout)group.timeouts++;
      group.samples[outcome]??=r.file;
      if(r.timeout)group.samples.timeout??=r.file;
    }
    return Array.from(groups.values());
  }
  async function simulateAsync(b,signal){
    const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale);
    while(!w.done){
      signal?.throwIfAborted();
      for(let i=0;i<120&&!w.done;i++)Arena.tick(w);
      if(!w.done)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return report(b,w,"simulation");
  }
  function simulate(b){
    const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale);
    while(!w.done)Arena.tick(w);
    return report(b,w,"simulation");
  }
  // Reconstruct any interval from the original input and the same fixed-step engine.
  function trace(b,{from=0,to=from+5,every=.5,ids,events=true}){
    assert([from,to,every].every(Number.isFinite)&&from>=0&&to>=from&&every>0,"时间单位秒，要求 0 ≤ from ≤ to，every > 0");
    const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale),frames=[],hits=[],last=new Map(),counts={};
    const include=id=>!ids||ids.includes(id);
    if(events)w.onHit=e=>{if(w.time>=from&&(include(e.source)||include(e.target)))hits.push({t:round(w.time),...e})};
    let next=from;
    while(w.time<=to+1e-7){
      let changed=false;
      for(const u of w.units.filter(u=>include(u.id))){
        const state=[u.ruleName,u.target,u.hp>0].join("|");
        if(last.get(u.id)!==state){changed=true;last.set(u.id,state)}
        if(w.time>=from&&u.hp>0){const k=u.id+" "+u.ruleName;counts[k]=(counts[k]||0)+1}
      }
      if(w.time+1e-7>=from&&(changed||w.time+1e-7>=next||w.done)){
        frames.push({t:round(w.time),units:w.units.filter(u=>include(u.id)).map(summary)});
        if(w.time+1e-7>=next)next+=Math.max(every,Arena.step);
      }
      if(w.done)break;
      Arena.tick(w);
    }
    return {ruleTicks:counts,hits,frames};
  }
  function decisions(b,{id,side,from=0,to=from+1}){
    if(side!==undefined){
      assert([0,1].includes(side)&&id===undefined&&Number.isFinite(from)&&Number.isFinite(to)&&from>=0&&to>=from,"查询中枢请单独传 side 和有效时间段");
      const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale),rows=[];
      if(!w.hubs[side])return rows;
      if(from===0)rows.push({event:"sample",t:0,...w.hubs[side].pending});
      w.onCommand=e=>{if(e.side===side&&e.t>=from&&e.t<=to)rows.push(e)};
      while(!w.done&&w.time<to)Arena.tick(w);
      return rows;
    }
    assert(Number.isInteger(id)&&id>=0&&id<8&&Number.isFinite(from)&&Number.isFinite(to)&&from>=0&&to>=from,"需要 id 0–7 和有效秒数区间");
    const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale),rows=[];
    w.onDecision=d=>{if(d.id===id&&d.t>=from&&d.t<=to)rows.push(d)};
    while(!w.done&&w.time<to)Arena.tick(w);
    return rows;
  }
  // Search by gameplay vocabulary as well as literal implementation names.
  function sourceLines(text,{find="",line=1,count=75}){
    const topics=[
      [/超时|限时|时限|胜负|胜利|判胜|结算|平局|timeout|time limit|victory/i,["limit","scores","winner"]],
      [/种子|随机|先手|seed|random/i,["seed","const order"]],
      [/耗时|计费|延迟|短路|思考|latency|timeout cost/i,["function decide","Atlas.memory","Atlas.branch","u.think","const memory","const branch"]],
      [/友军|友方|跟随|护坦|队友|follow/i,["FOLLOW_TANK","tanks","u.side"]],
      [/护盾|拦截|shield/i,["shield","intercept"]],
      [/预判|提前量|lead/i,["lead","aimPt"]],
      [/选敌|选择器|锁敌|targeting/i,["function pick","selector","const targets"]],
      [/冷却|cooldown/i,["u.cd","u.skill"]],
      [/部署|布阵|deployment/i,["deployZone","spots"]],
      [/碰撞|阻挡|collision/i,["intercept","circleTimes","function place"]],
      [/效用|打分|评分|utility|粘滞|inertia/i,["evalUtilityFactor","pickScored","utilityDebug","utilityFactors"]],
      [/向量|势场|罗盘|引力|斥力|steering|compass|force/i,["computeSteering","sampleForce","COMPASS_DIRS","carReverse","sprintLock","forceSources"]],
      [/中枢|主控|分配|指挥|收令|仲裁|command|hub|assign/i,["CommandAI","function assign","function compute","function resolve","hubScale"]],
      [/程序|绑定|表达式|记忆|信号|状态|tactics|bindings|share|mem|plan/i,["const Tactics","function session","function apply","boards","stateAge"]],
      [/履带|磁涡|引力|奇点|减速|灵枢|链路|增幅|叠层|盲区|滑步|过载|衰减|安全区|收圈|缩圈|背击|vortex|beacon|gravity|link|buff|minRange|falloff|shrink|zone/i,["履带","wells","GRAVITY_WELL","LINK_ALLY","BREACH_BOOST","minRange","chargeHold","buff","mortarDamage","zoneRadius","shrink"]]
    ];
    const terms=[...new Set([find,...topics.flatMap(([re,keys])=>re.test(find)?keys:[]),
      ...Atlas.keys.filter(k=>find.includes(Atlas.mechs[k].name)).map(k=>'"'+k+'"'),
      ...Object.entries(Atlas.actions).filter(([,v])=>find.includes(v)).map(([k])=>k)])];
    const lower=terms.map(t=>t.toLowerCase()),rows=text.split("\n").map((v,i)=>[i+1,v]);
    const hits=rows.filter(([i,v])=>i>=line&&lower.some(t=>v.toLowerCase().includes(t)));
    if(!hits.length)return {matches:0,query:find,tried:terms,hint:"未命中。可换用 rules 或 mech 查询，或按以下函数入口用 line 阅读上下文。",entries:rows.filter(([,v])=>/^\s*(function |const \w+=\{)/.test(v)).map(([i,v])=>i+" "+v.trim().split("{")[0])};
    const page=hits.slice(0,Math.max(1,count));
    return (terms.length>1?"检索 "+terms.join(" / ")+"\n":"")+page.map(([i,v])=>i+" "+v).join("\n")+(hits.length>page.length?"\n继续查询 line="+(page.at(-1)[0]+1):"");
  }
  const schema={
    point:"{file,seconds,id,other?,note?} 给玩家发送可点击的复盘定位，注明观察理由。file 和可选对照 other 使用 reports/ 或 teams/ 的 JSON，时间为秒，槽位 0–7。不会改变部署或自动置顶。",
    compare:"{file,other,id?,note?} 逐帧对照两份战报或编队，返回首次目标、动作、命中或拦截、结束时间分歧和可点击定位。可限槽位（命中含来源和受击）。按当前引擎重演，分歧不等于因果。",
    decisions:"战报或编队均可。{file?,id?,side?,from?,to?} 传 side 0/1 查看中枢，或传 id 查看本机采纳和拒绝。按当前引擎重演指定槽位的每次真实决策。含逐条目标、距离、已检查条件、短路结果、命中动作和各项耗时。默认前1秒",
    wait:"{seconds?:最多等待的现实秒数，默认15} 等待当前实战或回放结束，超时返回最新状态，可继续等待",

    state:"当前模式、阶段、选中槽、双方部署和实时状态。id 0–3 我方，4–7 敌方。unit {id} 查询该槽完整配置与实时数据",
    unit:"{id:0..7}",rules:"动作、感知、选敌、坐标、计费、固件格式和限制",mech:"{key} 完整百科、预设、物理参数",
    source:"{file:engine.js|data.js|tactics.js,find?:字符串,line?:起始行,count?:行数} 可用中文机制名、英文别名或代码片段，返回带行号的实际实现，查精确判定、常量和动作语义",
    mirrors:"五支原始镜像模板",mirror:"{index:0..4} 沙盒部署时切换到对应可编辑队伍，保留各队修改",
    edit:"{changes:[{id,key?,x?,y?,preset?:从0开始,fw?:完整固件,fwJson?:完整固件JSON字符串，含表达式时原生工具用此字段}]} 也可单独追加 {side:0或1,hubJson:中枢JSON字符串}，字符串 null 卸载。原子更新当前部署。换机默认预设0，同队不能重复，互换要同时给两个槽。可撤销",
    simulate:"{changes?:同edit,teamFile?:存档或战报路径,mirrors?:原始敌队编号数组,seed?:整数,label?:说明,variants?:[{label?,changes?}],swapSides?:双向换边,bothOrders?:两种先手,compact?:仅汇总} 镜像×方案×换边×先手，先替换镜像再应用公共和方案修改。换边镜像部署X，固件绝对坐标照原值。按原方案视角汇总，逐局winner为场上阵营，side为原方案所在阵营。批量默认只返回汇总和代表战报，compact:false列出全部。每局均保存，批量返回实验索引 file，用 read 分页",
    report:"{file?:战报路径} 默认最新战报。winner 0我方 1敌方 -1平局。返回双方终局、伤害和事件",
    trace:"战报或编队均可。{file?,from?:秒,to?:秒,every?:采样间隔秒,ids?:槽位数组,events?:布尔} 用战报原始配置重演，查位置、目标、规则切换、装甲、命中和拦截。默认前5秒，长结果缩小范围或分页",
    library:"{key?} 玩家固件库，edit 的 fw 可直接使用其中的固件",
    history:"{start,count?} 按0起始序号取当前对话原始消息及工具结果，默认取1条",
    files:"{query?:文件名片段} 工作区目录",read:"{file,offset?:字符偏移,limit?:长度} 读文件",search:"{query,folder?} 搜索笔记、固件、战报或过往对话内容",
    propose:"{file:memory/名称.md 或 skills/名称.md 或 plans/名称.md,text:完整内容} 提交给玩家确认后保存。先读同名旧文件，保留仍有效的信息。memory/preferences.md 自动加载",
    removeSkill:"{file:skills/名称.md,reason?:说明} 移除已失效或一次性完成的技能文件（仅限 skills/*.md；例如玩家确认已了解开场引导后，立即移除 skills/新手引导.md）",
    saveTeam:"{name,changes?} 保存当前或候选双方部署、固件和种子到新 teams 文件",loadTeam:"{file} 将 teams 或 reports 的双方配置载入当前沙盒，可撤销",
    saveFirmware:"{id,name} 将该槽固件另存至个人固件库，名称不可覆盖",
    control:"{action:start|pause|resume|replay|return|next|sandbox|tournament} 操作实际界面。仅在玩家要求时开始对战、切模式或推进轮次。批量试验用 simulate"
  };
  const autoSchema={
    mission:"{goal?,status?,note?,nextCheck?,done?,reason?} 自主模式专用：读取或更新持久化目标板 plans/mission.md。达成目标或无法继续推进时设 done=true 并说明 reason，即可结束自治循环。",
    heartbeat:"{seconds?:下次唤醒延迟秒数(0.5–30),waitFor?:'none'|'battle',note?} 自主模式专用：结束当前拍思考并以干净上下文预约下一次心跳唤醒。waitFor='battle' 时在当前实战结束后立即唤醒。",
    writeNote:"{file:plans/名称.md 或 skills/名称.md,text:完整内容} 自主模式专用：直接落盘策略或技能文档（不覆盖 memory/preferences.md，后者仍走 propose）。"
  };
  const rules=()=>({
    versions,command:CommandAI.guide,commandExample:CommandAI.example(),assignmentExample:CommandAI.assignmentExample(),program:Tactics.guide,example:Tactics.example(),
    metrics:"stats.rules 为命中次数，states 为存活帧数，stateSeconds 为阶段秒数。switches 为连续有效目标切换次数。stationarySeconds 为速度低于 1 m/s 的存活秒数，idleSeconds 为无动作秒数。fireFraction 为满足普攻执行条件的帧中实际允许开火的比例，无机会为 null。meanMs/peakMs 为决策耗时。",
    seed:"当前种子仅通过奇偶决定首帧更新顺序，之后逐帧交替。同奇偶种子不会产生不同随机样本。",size:[Arena.W,Arena.H],step:Arena.step,limit:Arena.limit,cover:Arena.cover,
    deployment:"绝对米坐标，我方 x444..916，敌方 x1284..1756，双方 y184..1616，同队间距≥52。角度为弧度，+x 朝向为0。",
    victory:"全灭或超时结算，按各机剩余装甲比例之和比较。无友伤，直射可穿友军，敌方机体和正面护盾可拦截。曲射采用双环衰减（距机体外缘 ≤24 m 满伤，24–70 m 线性衰减至 0）。55 秒起安全区从半径 1200 m 线性收缩至 220 m，圈外每秒扣除 6% 最大装甲。",
    mortarBlast:Atlas.mortarBlast,shrink:Atlas.shrink,
    firmware:{
      name:"1–32字符",
      rules:[{name:"1–24字符",target:"目标ID（含 scored）",action:"机体支持的动作（含通用 VECTOR_MOVE）",lead:"0–2 秒，默认0.6",conditions:[{type:"感知ID",value:"数值，无阈值填0"}]}],
      utility:"可选。{inertia:0–40防犹豫粘滞分, targetScorer?:[{factor,weight,curve,min?,max?}], actions:[{name,action,target,lead?,base?,conditions?,factors:[...]}]}",
      steering:"可选。{solver:'compass'|'sum', facing:'auto'|'target'|'move', override?:布尔, deadzone?:0–1, smooth?:0–0.85, forces:[{name,source,mode?:'single'|'all',kind,weight:0.05–6,minDist?,maxDist?,curve?,dir?:'auto'|'cw'|'ccw',veto?:布尔,point?:[x,y],when?:条件数组}]}"
    },
    semantics:"三层可选大脑：1) rules 应急反射（0–16条，无 utility 时至少1条），自上而下短路执行，最快；2) utility 效用综合决策（全部规则未命中时触发），全量打分所有候选并加当前动作粘滞分 inertia，不短路；3) steering 向量走位，动作选 VECTOR_MOVE 或 override=true 时生效。compass 使用 16 方向安全罗盘；轮式与履带自动偏置前后轴向并带换挡滞回，双足 auto 默认稳头侧滑、远距/避险带滞回锁冲刺，六足全向零损耗。不能自造原语。查 source 获取完整公式。",
    latency:"总耗时 = 基础 "+Atlas.latency.base+"ms + round(复杂度原始开销 × 惩罚系数 "+Atlas.latency.scale+")。原始常驻 = 12×规则数+3×规则条件数 + utility(10×候选+2×因子+3×门槛+6×目标因子) + steering(compass14/sum6 + 6×力数 + 2×门控条件)。动态：命中反射直接短路跳过 utility；进入 utility 全量评估所有候选与因子；启用向量走位另加当拍生效力源扫描开销。当前为宽松试验档位（"+Atlas.latency.scale+"×），便于探索复杂多元策略。",
    latencyConfig:Atlas.latency,
    actions:Atlas.actions,targets:Atlas.targets,sensors:Atlas.sensors,
    utilityFactors:Atlas.utilityFactors,utilityCurves:Atlas.utilityCurves,
    forceSources:Atlas.forceSources,forceKinds:Atlas.forceKinds,forceCurves:Atlas.forceCurves,
    format:"目标=[名称,ms]，感知=[名称,ms,最小,最大,默认,单位]，效用因子=[名称,ms,默认最小?,默认最大?,单位?]，力源=[名称,singleMs,allMs,支持all]"
  });
  return {io,listRecent,stamp,pretty,assert,validate,patch,overview,summary,versions,experiments,standings,report,simulate,simulateAsync,trace,decisions,sourceLines,schema,autoSchema,rules};
})();
