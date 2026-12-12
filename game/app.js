"use strict";
(() => {
  const $ = id => document.getElementById(id), $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const esc = v => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const pad = n => String(n).padStart(2,"0"), copy = Atlas.clone;
  const button = (id,label,extra="") => '<button class="minor" data-do="'+id+'" '+extra+'>'+label+'</button>';
  const options = (entries,selected) => entries.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?"selected":"")+'>'+esc(t)+'</option>').join("");
  const choice = (id,entries,sel) => '<select id="'+id+'">'+options(entries,sel)+'</select>';
  const time = t => pad(Math.floor(t/60))+":"+pad(Math.floor(t%60))+"."+Math.floor(t*10)%10;
  const keyStore="forge-arena.firmware.v1";
  let library={}, mode="sandbox",slot=0,tab="firmware",speed=1,paused=false,carry=0,last=0,drag=null,pan=null,timer,request=null;
  let drawerOpen=true,reportHidden=false,enemySelection=null;
  const heldKeys=new Set(), cameraKeys=new Set("wasdqerf");
  const cam={x:0,z:0,dist:3500,pitch:.66,yaw:0};
  const aim={...cam}, cameraPresets=$$("[data-pitch]");
  let liveInsets=getInsets(),sceneDirty=true,fitCamera=true;
  function getInsets(){
    const narrow=window.innerWidth<=920;
    return {
      top:56,
      bottom:narrow?142:84,
      left:!narrow&&$("agentPanel")&&!$("agentPanel").hidden?522:!narrow&&$("replayPanel")&&!$("replayPanel").hidden?404:14,
      right:(drawerOpen&&!narrow)?380:14
    };
  }
  function setDrawer(openState){
    drawerOpen=openState;
    $("drawer").classList.toggle("collapsed",!drawerOpen);
    $("toggleDrawer").classList.toggle("active",drawerOpen);
    scene();
  }
  function shiftCamera(dx,dz){
    fitCamera=false;
    aim.x=cam.x=Arena.clamp(cam.x+dx,-Arena.W*.56,Arena.W*.56);
    aim.z=cam.z=Arena.clamp(cam.z+dz,-Arena.H*.56,Arena.H*.56);
    scene();
  }
  function setAngle(yaw,pitch){
    aim.yaw=yaw;
    aim.pitch=Arena.clamp(pitch,.22,1.44);
    for(const b of cameraPresets){
      const selected=Math.abs(Number(b.dataset.pitch)-aim.pitch)<.001;
      b.classList.toggle("sel",selected);b.setAttribute("aria-pressed",selected);
    }
  }
  function editing(){return document.querySelector("dialog[open]")||document.activeElement?.matches("input, textarea, select, #agentPanel *, #replayPanel *, #editor *")}
  function moveCamera(dt){
    if(editing()){heldKeys.clear();return}
    if(!heldKeys.size||drag||pan)return;
    const axis=(positive,negative)=>Number(heldKeys.has(positive))-Number(heldKeys.has(negative));
    const forward=axis("w","s"),strafe=axis("d","a");
    if(forward||strafe){
      const distance=cam.dist*.65*dt/Math.hypot(forward,strafe);
      const sin=Math.sin(cam.yaw),cos=Math.cos(cam.yaw);
      shiftCamera((strafe*cos-forward*sin)*distance,(-strafe*sin-forward*cos)*distance);
    }
    const yaw=axis("e","q"),pitch=axis("r","f");
    if(yaw||pitch)setAngle(aim.yaw+yaw*1.55*dt,aim.pitch+pitch*1.05*dt);
  }
  function easeCamera(now){
    const mix=1-Math.exp(-Math.min(60,now-last)/58);
    const target=getInsets();
    if(fitCamera&&sceneDirty&&!drag)aim.dist=Paint.fitDistance(field,aim,target);
    for(const [current,desired,epsilon] of [[cam,aim,.002],[liveInsets,target,.09]]){
      for(const key of Object.keys(current)){
        const diff=desired[key]-current[key];
        if(diff){current[key]=Math.abs(diff)<=epsilon?desired[key]:current[key]+diff*mix;scene()}
      }
    }
  }
  try {const raw=JSON.parse(localStorage.getItem(keyStore)||"{}");
    for(const key of Atlas.keys){library[key]=[];for(const fw of Array.isArray(raw?.[key])?raw[key]:[]){
      try{library[key].push(Atlas.validate(fw,key))}catch{}
    }}
  } catch {}
  function saveLibrary(key,list){
    const next={...library,[key]:list};
    try{localStorage.setItem(keyStore,JSON.stringify(next));library=next;assistant?.syncLibrary(key);return true}
    catch{notify("未能写入本地固件库。");return false}
  }
  function notify(msg){$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(timer);timer=setTimeout(()=>$("toast").classList.remove("show"),2600)}
  function newRun(){return {round:1,ghost:0,wins:0,phase:"prep",squad:Atlas.home.map((k,i)=>Arena.config(k,0,i)),drafts:{},opponents:{},lastBattle:null,summary:null,world:null}}
  const runs={tournament:newRun(),sandbox:newRun()};
  const run=()=>runs[mode], cfg=()=>team().squad[slot], mech=()=>Atlas.mechs[cfg().key], prep=()=>run().phase==="prep";
  const active=()=>["battle","replay"].includes(run().phase), selectedId=()=>enemySelection??slot;
  const side=()=>Number(mode==="sandbox"&&enemySelection!==null);
  const team=()=>side()?enemyTeam():run();
  const opponent=()=>enemyTeam().squad;
  function enemyTeam(){
    const r=run(),g=Atlas.ghosts[r.ghost];
    return r.opponents[r.ghost]??={squad:g[2].map((k,i)=>Arena.config(k,1,i,g[3][i])),drafts:{},hub:g[4]?copy(g[4]):null};
  }
  const hubs=()=>[run().hub??null,enemyTeam().hub??null];
  function preview(){if(prep())run().world=Arena.create([run().squad,opponent()],enemyTeam().seed??417+run().ghost,hubs(),run().hubScale)}
  function open(title,code,html,variant=""){
    heldKeys.clear();
    $("modal").className=variant;
    $("dialogTitle").textContent=title;$("dialogCode").textContent=code;$("dialogBody").innerHTML=html;
    if(!$("modal").open)$("modal").showModal();
    if(typeof I18n!=="undefined"&&I18n.isEn())I18n.translateTree($("modal"));
  }
  $("close").onclick=()=>$("modal").close();
  $("modal").addEventListener("close",()=>{request?.abort();request=null});
  function scene(){sceneDirty=true}
  function hud(){
    const r=run(),w=r.world;
    $("phase").textContent=({prep:"部署阶段",battle:"交战中",replay:"战斗回放",result:"战斗结束"})[r.phase]+(paused&&active()?" · 暂停":"");
    $("hint").textContent=(prep()?"左键部署 · ":active()?"左键选中 · ":"")+"WASD 平移 · Q/E/右键旋转 · 滚轮缩放";
    $("clock").textContent=time(w.time);
    $("pause").hidden=!active();$("pause").textContent=paused?"继续":"暂停";
    $("fastFinish").hidden=!active();
    $("launch").disabled=r.phase==="battle";
    $("launch").textContent=({prep:"开始交战  ▶",battle:"自动交战中",replay:"退出回放",result:mode==="sandbox"?"返回部署":r.round===5?"新锦标赛  ↻":"下一轮  →"})[r.phase];
  }
  function slots(){
    const faction=side(), squad=team().squad;
    $("sides").hidden=mode!=="sandbox";
    $$("[data-side]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.side===faction));
    $("slots").classList.toggle("enemy",!!faction);
    $("slots").innerHTML=squad.map((c,i)=>'<button class="slot '+(i+4*faction===selectedId()?"selected":"")+'" data-slot="'+i+'" aria-pressed="'+(i+4*faction===selectedId())+'"><canvas></canvas><div class="slot-meta"><span class="kicker">SLOT '+pad(i+1)+'</span><b>'+Atlas.mechs[c.key].name+'</b><small>'+Atlas.mechs[c.key].role+'</small></div></button>').join("");
    $$("#slots canvas").forEach((c,i)=>Paint.portrait(c,squad[i].key,false,faction));
  }
  function meter(fw){
    const [lo,hi]=Atlas.estimate(fw),mem=Atlas.memory(fw);
    const layers=["反射 "+fw.rules.length];
    if(fw.utility)layers.push("效用 "+fw.utility.actions.length);
    if(fw.steering)layers.push("向量 "+fw.steering.forces.length);
    return '<div class="meter"><div class="spread"><span>本机延迟估算（另计中枢收令）</span><b>'+lo+(lo!==hi?"–"+hi:"")+' ms</b></div><div class="track"><i style="width:'+Math.min(100,hi/3.5)+'%"></i></div><small class="muted">常驻 '+mem+' ms · 惩罚 '+Atlas.latency.scale+'× · '+layers.join(" · ")+'</small></div>';
  }
  function describeExpr(value){
    if(!Array.isArray(value))return String(value??"空");
    const [op,...args]=value,parts=args.map(describeExpr);
    const symbols={eq:"=",ne:"≠",le:"≤",ge:"≥",lt:"<",gt:">",and:"且",or:"或",add:"+",sub:"−",mul:"×",div:"÷"};
    if(symbols[op])return "("+parts.join(" "+symbols[op]+" ")+")";
    const labels={first:"首个",count:"数量",not:"非",exists:"存在",otherwise:"缺省",distance:"距离",offset:"相对点",position:"位置",predict:"预测",if:"如果",select:"筛选排序"};
    return (labels[op]||op)+"("+parts.join("，")+")";
  }
  function planText(plan){
    const labels={local:"本机优先",test:"条件",aim:"选敌",move:"移动到",face:"面向",fire:"允许普攻",skillTarget:"技能目标",skillAction:"技能",skillPoint:"技能方向点",bonus:"加分",point:"力源位置",ttl:"有效秒数"};
    const lines=[];
    for(const [k,v] of Object.entries(plan||{})){
      if(k==="set"||k==="share"){
        for(const [key,e] of Object.entries(v))lines.push((k==="set"?"记住 ":"共享 ")+key+" ← "+describeExpr(e));
      }else lines.push(labels[k]+" "+(k==="local"?v.join(" / "):describeExpr(v)));
    }
    return lines.length?'<div class="plan-lines">'+esc(lines.join("\n"))+'</div>':"";
  }
  function editHub(){
    const faction=side(),locked=!prep(),current=team().hub??null;
    const channels={aim:"选敌",move:"移动",face:"朝向",fire:"普攻",skill:"技能"};
    const rows=team().squad.map((unit,i)=>'<tr><th>'+pad(i+1)+' '+esc(Atlas.mechs[unit.key].name)+'</th>'+
      Object.entries(channels).map(([key,label])=>'<td><input type="checkbox" aria-label="'+esc(unit.key)+' '+label+'本机优先" data-unit="'+i+'" data-channel="'+key+'" '+
        (unit.fw.local?.includes(key)?"checked ":"")+(locked?"disabled":"")+'></td>').join("")+'</tr>').join("");
    open((faction?"敌方":"我方")+"战术中枢","TEAM CONTROL",'<div class="program-grid"><section class="stack">'+
      '<div class="spread"><b>队级程序 · JSON</b>'+(!locked?'<button class="minor" id="hubExample">全队集火</button><button class="minor" id="hubAssign">联合分配</button>':"")+'</div>'+
      '<label>双方中枢耗时倍率<input id="hubScale" type="number" min="0.25" max="4" step="0.05" value="'+(run().hubScale??1)+'" '+(locked||mode!=="sandbox"?"disabled":"")+'></label>'+
      '<textarea id="hubCode" spellcheck="false" aria-label="队级程序" '+(locked?"readonly":"")+'></textarea>'+
      (!locked?'<div class="actions"><button class="button primary" id="hubApply">应用到本队</button><button class="minor" id="hubOff">清空中枢草稿</button></div>':"")+
      '</section><section class="program-info"><b>本机优先</b><p>勾选后，该机体保留对应通道。其余通道在收到有效命令时服从中枢。单条规则还可用 plan.local 临时接管。</p>'+
      '<table class="authority"><thead><tr><th>机体</th>'+Object.values(channels).map(v=>'<th>'+v+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>设置随单位固件保存。队级程序随编队保存，留空并应用即可卸载。</p>'+
      '<div id="hubStatus" role="status"></div><div id="hubOrders"></div><details><summary>首轮计算明细</summary><pre id="hubPreview" class="plan-lines"></pre></details>'+
      '<details><summary>编程与计费说明</summary>'+Object.values(CommandAI.guide).map(v=>'<p>'+esc(v)+'</p>').join("")+'</details></section></div>',"program-dialog");
    const code=$("hubCode"),apply=$("hubApply");
    let draft=null;
    function inspect(){
      draft=null;
      $("hubPreview").textContent="";
      $("hubOrders").replaceChildren();
      try{
        const hub=CommandAI.validate(code.value.trim()?JSON.parse(code.value):null);
        const b=battle();
        b.hubScale=$("hubScale").valueAsNumber;
        b.hubs[faction]=hub;
        b.teams[faction].forEach((unit,i)=>{
          const local=Array.from(document.querySelectorAll('#dialogBody [data-unit="'+i+'"]:checked'),el=>el.dataset.channel);
          if(local.length)unit.fw.local=local;else delete unit.fw.local;
        });
        const validated=Harness.validate(b);
        if(hub){
          const world=Arena.create(validated.teams,validated.seed,validated.hubs,validated.hubScale);
          const first=world.hubs[faction].pending;
          $("hubStatus").textContent="首轮 · "+first.rule+" · 计算 "+first.ms+" ms · "+Math.round(first.due*Arena.step*1000)+" ms 送达";
          const describe=value=>{
            if(value==null)return "空";
            if(Number.isInteger(value.id)){
              const unit=world.units[value.id];
              return (unit.side===faction?"友":"敌")+pad(unit.id%4+1)+" "+unit.m.name;
            }
            if(Number.isFinite(value.x))return "("+Math.round(value.x)+", "+Math.round(value.y)+")";
            return typeof value==="object"?JSON.stringify(value):String(value);
          };
          const lines=validated.teams[faction].map((unit,i)=>{
            const order=first.orders[i]||{},parts=[];
            if("task" in order)parts.push("任务 "+describe(order.task));
            for(const [key,label] of Object.entries(channels)){
              const value=key==="skill"?order.skillAction??order.skillTarget??order.skillPoint:order[key];
              if(value===undefined)continue;
              if(unit.fw.local?.includes(key)){parts.push(label+"由本机保留");continue}
              if(key==="aim")parts.push(value==null?"本机选敌":"锁定 "+describe({id:value}));
              else if(key==="fire")parts.push(value?"允许普攻":"暂停普攻");
              else parts.push(label+" "+describe(value));
            }
            return pad(i+1)+" "+Atlas.mechs[unit.key].name+" · "+(parts.join("，")||"本机决策");
          });
          $("hubOrders").className="plan-lines";
          $("hubOrders").textContent=lines.join("\n");
          $("hubPreview").textContent=JSON.stringify({接收槽位:first.orders,共享信号:first.signals,绑定:first.bindings,有效秒数:first.ttl},null,2);
        }else $("hubStatus").textContent="中枢关闭 · 本队独立决策";
        draft=validated;
      }catch(error){$("hubStatus").textContent=error.message}
      if(apply)apply.disabled=!draft;
    }
    $("hubScale").oninput=inspect;
    code.value=current?JSON.stringify(current,null,2):"";
    code.oninput=inspect;
    document.querySelectorAll("#dialogBody [data-channel]").forEach(box=>box.onchange=inspect);
    if(apply){
      $("hubExample").onclick=()=>{code.value=JSON.stringify(CommandAI.example(),null,2);inspect()};
      $("hubAssign").onclick=()=>{code.value=JSON.stringify(CommandAI.assignmentExample(),null,2);inspect()};
      $("hubOff").onclick=()=>{code.value="";inspect()};
      apply.onclick=()=>{
        if(!draft||!prep())return;
        const owner=team();
        run().hubScale=draft.hubScale;
        owner.hub=draft.hubs[faction];
        owner.squad=draft.teams[faction];
        for(const unit of owner.squad)owner.drafts[unit.key]=copy(unit.fw);
        $("modal").close();preview();render();
      };
    }
    inspect();
  }
  function editProgram(){
    const c=cfg(),locked=!prep(),id=selectedId();
    const help=Object.entries(Tactics.guide).filter(([k])=>k!=="version").map(([k,v])=>
      '<p>'+esc(k==="operators"?"运算名与参数个数 "+JSON.stringify(v):v)+'</p>').join("");
    open("战术程序 · "+mech().name,"TACTICS",'<div class="program-grid"><section class="stack">'+
      '<div class="spread"><b>完整固件 · JSON</b>'+(!locked?'<button class="minor" id="programExample">载入掩护出击示例</button>':"")+'</div>'+
      '<textarea id="programCode" aria-label="完整固件" spellcheck="false" '+(locked?"readonly":"")+'></textarea>'+
      '<div class="actions"><button class="minor" id="programReset">回到当前固件</button>'+
      (!locked?'<button class="button primary" id="applyProgram">应用到当前机体</button>':"")+'</div></section>'+
      '<section class="program-info"><div id="programStatus" role="status"></div><details><summary>原语与计费说明</summary>'+help+'</details>'+
      '<details open><summary>开局首次决策 · 当前部署副本</summary><pre id="programPreview"></pre></details>'+
      '<div id="programSummary"></div></section></div>',"program-dialog");
    const code=$("programCode"),apply=$("applyProgram");
    let validated;
    function inspect(){
      validated=null;
      $("programPreview").textContent="";
      $("programSummary").replaceChildren();
      try{
        const fw=Atlas.validate(JSON.parse(code.value),c.key);
        const b=Harness.patch(battle(),[{id,fw}]);
        const first=Harness.decisions(b,{id,to:.15})[0];
        $("programPreview").textContent=first?JSON.stringify({规则:first.branches.find(r=>r.matched)?.rule||first.utility?.winner,
          目标:first.target,耗时毫秒:first.totalMs,绑定:first.program?.bindings,记忆:first.program?.memory,指令:first.program?.order},null,2):"尚未决策";
        $("programSummary").innerHTML=Object.entries(fw.bindings||{}).map(([k,v])=>'<p>'+esc(k+" = "+describeExpr(v))+'</p>').join("")+
          [...fw.rules,...(fw.utility?.actions||[]),...(fw.steering?.forces||[])].filter(r=>r.plan).map(r=>'<b>'+esc(r.name)+'</b>'+planText(r.plan)).join("");
        $("programStatus").innerHTML=meter(fw);
        validated=fw;
      }catch(error){$("programStatus").innerHTML='<span class="issue">'+esc(error.message)+'</span>'}
      if(apply)apply.disabled=!validated;
    }
    function load(fw){code.value=JSON.stringify(fw,null,2);code.scrollTop=0;inspect()}
    code.oninput=inspect;
    $("programReset").onclick=()=>load(c.fw);
    if(!locked){
      $("programExample").onclick=()=>load(Tactics.example());
      apply.onclick=()=>{if(validated&&prep()){c.fw=validated;$("modal").close();refreshDraft()}};
    }
    load(c.fw);
  }
  function firmware(){
    const f=cfg().fw,m=mech(),locked=!prep(),dis=locked?"disabled":"";
    const presets=m.presets.map((p,i)=>[i,p.name]);
    const canDelRule=f.rules.length>1||Boolean(f.utility);
    let html='<label>挂载方案'+choice("preset",[["","选择战术预设"],...presets],m.presets.findIndex(p=>JSON.stringify(p)===JSON.stringify(f)))+'</label>'+
      '<div class="spread"><b>'+esc(f.name)+'</b><span class="kicker">'+pad(f.rules.length)+' RULES</span></div>'+meter(f)+button('program','战术程序 · 对象、记忆与协作')+
      button("hub","战术中枢 · "+esc(team().hub?.name||"未启用"))+
      '<div class="layer-head"><span class="kicker">LAYER 1 · 应急反射</span><small class="muted">自上而下短路</small></div>'+
      '<div class="rules">'+(f.rules.length?f.rules.map((r,i)=>'<div class="rule"><div class="row"><b><span class="rule-index">'+pad(i+1)+'</span>'+esc(r.name)+'</b>'+button("edit-"+i,locked?"查看":"编辑")+'</div><p>'+
      (r.conditions.map(c=>{const s=Atlas.sensors[c.type];return s[0]+(s.length>2?" "+c.value+s[5]:"")}).join(" 且 ")||(r.plan?.test!==undefined||r.plan?.aim!==undefined?"按程序判定":"始终执行"))+'</p><small>'+(r.plan?.aim!==undefined?"程序选敌":Atlas.targets[r.target][0])+' → '+Atlas.actions[r.action]+(r.lead>0?' · 预判 '+r.lead+'s':'')+'</small>'+
      planText(r.plan)+(!locked?'<div class="actions">'+button("up-"+i,"↑",i?"aria-label=上移":"disabled")+button("down-"+i,"↓",i<f.rules.length-1?"aria-label=下移":"disabled")+button("remove-"+i,"移除",canDelRule?"":"disabled")+'</div>':"")+'</div>').join(""):'<p class="note">无急诊反射，直接进入效用评分决策。</p>')+'</div>'+
      button("add","＋ 添加反射规则",dis||(f.rules.length>=16?"disabled":""));
    // Layer 2: Utility AI
    html+='<div class="brain-section"><div class="layer-head"><span class="kicker">LAYER 2 · 效用综合决策</span>'+(f.utility?button("uToggle","停用",dis):button("uToggle","＋ 启用效用评分",dis))+'</div>';
    if(f.utility){
      const ut=f.utility;
      html+='<div class="row brain-meta"><small class="muted">防犹豫粘滞 +'+ut.inertia+' · 目标因子 '+ut.targetScorer.length+' 项</small>'+button("uMeta",locked?"查看":"目标与粘滞")+'</div>'+
        '<div class="rules">'+ut.actions.map((a,i)=>'<div class="rule"><div class="row"><b><span class="rule-index">U'+pad(i+1)+'</span>'+esc(a.name)+'</b>'+button("uEdit-"+i,locked?"查看":"编辑")+'</div>'+
        '<p>基础 '+a.base+' · '+a.factors.map(x=>Atlas.utilityFactors[x.factor][0]+(x.weight>=0?" +":" ")+x.weight).join(" / ")+'</p>'+
        '<small>'+(a.plan?.aim!==undefined?"程序选敌":Atlas.targets[a.target][0])+' → '+Atlas.actions[a.action]+(a.lead>0?' · 预判 '+a.lead+'s':'')+'</small>'+
        planText(a.plan)+(!locked?'<div class="actions">'+button("uDel-"+i,"移除",ut.actions.length===1?"disabled":"")+'</div>':"")+'</div>').join("")+'</div>'+
        button("uAdd","＋ 添加效用候选",dis||(ut.actions.length>=10?"disabled":""));
    }
    html+='</div>';
    // Layer 3: Vector Steering
    html+='<div class="brain-section"><div class="layer-head"><span class="kicker">LAYER 3 · 向量走位力场</span>'+(f.steering?button("sToggle","停用",dis):button("sToggle","＋ 启用向量走位",dis))+'</div>';
    if(f.steering){
      const st=f.steering;
      const facingLabel={auto:"底盘自适应",target:"始终盯目标",move:"转身疾跑"}[st.facing];
      html+='<div class="row brain-meta"><small class="muted">'+(st.solver==="compass"?"16方向安全罗盘":"纯向量叠加")+' · '+facingLabel+(st.override?" · 全局接管":"")+'</small>'+button("sMeta",locked?"查看":"底盘与罗盘")+'</div>'+
        '<div class="rules">'+st.forces.map((fc,i)=>{
          const tag=fc.veto||fc.kind==="sidestep"?"veto":fc.kind==="orbit"?"orbit":fc.kind==="repel"?"repel":"attract";
          return '<div class="rule"><div class="row"><b><i class="force-dot '+tag+'"></i>'+esc(fc.name)+'</b>'+button("sEdit-"+i,locked?"查看":"编辑")+'</div>'+
            '<p>'+Atlas.forceSources[fc.source][0]+(fc.mode==="all"?" (全部)":"")+' · '+Atlas.forceKinds[fc.kind]+' ×'+fc.weight+(fc.veto?' · 硬避险':'')+'</p>'+
            '<small>'+fc.minDist+'–'+fc.maxDist+'m · '+Atlas.forceCurves[fc.curve]+(fc.when?.length?' · 条件 '+fc.when.length:'')+'</small>'+
            planText(fc.plan)+(!locked?'<div class="actions">'+button("sDel-"+i,"移除",st.forces.length===1?"disabled":"")+'</div>':"")+'</div>';
        }).join("")+'</div>'+
        button("sAdd","＋ 添加向量力",dis||(st.forces.length>=12?"disabled":""));
    }
    html+='</div>';
    return html;
  }
  function workshop(){
    const c=cfg(),m=mech();
    $("slotCode").textContent=(side()?"敌方":"我方")+" · "+pad(slot+1);$("slotCode").classList.toggle("enemy",!!side());$("modelCode").textContent=m.code;$("unitName").textContent=m.name;
    $("unitRole").textContent=m.frame+" · "+m.role;$("hp").textContent=Math.round(m.hp);$("move").textContent=Math.round(m.speed)+" m/s";
    $("weaponRange").textContent=m.range+" m";$("reload").textContent=m.reload+" s";
    $("portrait").title=m.desc;Paint.portrait($("portrait"),c.key,true,side());$("swap").disabled=!prep();
    $$("[data-tab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.tab===tab));
    const lib=library[c.key]||[],locked=prep()?"":"disabled";
    if(tab==="firmware"){$("workshop").innerHTML=firmware();$("preset").disabled=!prep();$("preset").onchange=e=>{
      if(e.target.value!==""){c.fw=copy(m.presets[Number(e.target.value)]);refreshDraft()}
    }}
    if(tab==="library")$("workshop").innerHTML='<label>保存当前固件<div class="row"><input id="saveName" maxlength="32" value="'+esc(c.fw.name)+'" aria-label="固件名称">'+button("save","保存",locked)+'</div></label>'+
      '<p class="note">个人固件保存在本机当前客户端。使用相同名称保存会更新原方案。</p>'+
      (lib.length?lib.map((f,i)=>'<div class="item"><b>'+esc(f.name)+'</b><div class="spread"><small>'+f.rules.length+' 条规则 · 常驻 '+Atlas.memory(f)+' ms</small><div>'+button("load-"+i,"挂载",locked)+" "+button("delete-"+i,"删除",locked)+'</div></div></div>').join(""):'<p class="note">此机体暂无个人固件。</p>');
  }
  function codexDetails(rows,kind="codex-details"){
    return '<dl class="'+kind+'">'+rows.map(([label,value,icon])=>{
      const badge=icon?'<span class="codex-stat-icon '+icon+'" aria-hidden="true"></span>':"";
      return '<div><dt>'+badge+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>';
    }).join("")+'</dl>';
  }
  function codexSection(title,content){
    return '<details class="codex-section"><summary>'+title+'</summary><div class="codex-section-body">'+content+'</div></details>';
  }
  function dossierCard(key){
    const m=Atlas.mechs[key],d=m.dossier;
    const overview=[["最大装甲",m.hp,"armor"],["移速",m.speed+" m/s","speed"],
      ["主武器射程",m.range+" m","range"],["攻击间隔",m.reload+" s","interval"]];
    const stats=[["底盘",m.frame],["转向速率",m.turn+" rad/s"],["碰撞半径",d.radius+" m"]];
    const weapon=[...d.weapon,["背击倍率",d.backHit?"×"+d.backHit+"；来袭方向与目标正面的夹角 > 0.51π rad":"曲射爆炸无背击加成"]];
    const s=d.shield;
    if(s){
      stats.push(["护盾上限",s.capacity],["护盾前弧","±"+s.arc+" rad"],["护盾回复",s.recharge+"/s"]);
      weapon.push(["护盾拦截","±"+Math.round(s.arc*180/Math.PI)+"° 前弧内拦截入射攻击，判定半径 "+(d.radius+11)+" m；受击后 "+s.delay+" s 开始回复"]);
    }
    const skills=d.skills.map(({id,stats,note})=>'<div class="codex-card"><h4>'+esc(Atlas.actions[id])+' <code>'+esc(id)+'</code></h4>'+codexDetails(stats)+(note?'<p class="note">'+esc(note)+'</p>':'')+'</div>').join("");
    const presets=m.presets.map(fw=>{
      const [lo,hi]=Atlas.estimate(fw);
      return '<li><b>'+esc(fw.name)+'</b><span>'+fw.rules.length+' 条规则 · '+lo+(lo!==hi?'–'+hi:'')+' ms</span></li>';
    }).join("");
    return '<div class="codex-hero"><canvas aria-label="'+esc(m.name)+'机体肖像"></canvas><div><span class="kicker">'+esc(m.code)+'</span><h3>'+esc(m.name)+' · '+esc(m.role)+'</h3><p>'+esc(d.positioning)+'</p></div></div>'+
      codexDetails(overview,"codex-stats")+
      codexSection("详细属性与武器",'<p>'+esc(m.desc)+'</p><p class="note">'+esc(d.locomotion)+'</p>'+
        '<div class="codex-card">'+codexDetails([...stats,...weapon])+
        '<p class="note">固件可用 0–2 s 的 lead 指定提前量，瞄准点 = 目标位置 + 目标速度 × lead。</p></div>')+
      codexSection("专属战术动作",skills||'<p class="muted">使用通用战术动作，可用 lead 调整霰弹预瞄。</p>')+
      codexSection("出厂预设固件",'<ul class="codex-presets">'+presets+'</ul>');
  }
  function openCodex(key){
    const list=Atlas.keys.map(id=>{
      const m=Atlas.mechs[id];
      return '<button class="codex-entry" data-mech="'+id+'" aria-pressed="false"><canvas aria-hidden="true"></canvas><span><b>'+esc(m.name)+'</b><small class="kicker">'+esc(m.code)+'</small><span class="codex-frame">'+esc(m.frame)+'</span><span class="codex-role">'+esc(m.role)+'</span></span></button>';
    }).join("");
    open("单位百科","MECH CODEX",'<div class="codex-grid"><div class="codex-roster" role="group" aria-label="机体列表">'+list+'</div><article id="codexDossier"></article></div>',"codex-dialog");
    const body=$("dialogBody"),article=$("codexDossier"),entries=$$("[data-mech]",body);
    function inspect(id){
      entries.forEach(b=>b.setAttribute("aria-pressed",b.dataset.mech===id));
      const openSections=$$(".codex-section",article).map(section=>section.open);
      article.innerHTML=dossierCard(id);
      $$(".codex-section",article).forEach((section,index)=>{section.open=!!openSections[index]});
      Paint.portrait(article.querySelector("canvas"),id,true);
      body.scrollTop=0;
    }
    for(const b of entries){
      Paint.portrait(b.querySelector("canvas"),b.dataset.mech);
      b.onclick=()=>inspect(b.dataset.mech);
    }
    inspect(key);
  }
  $("codex").onclick=()=>openCodex(run().world?.units[selectedId()]?.key??cfg().key);
  $("workshopCodex").onclick=()=>openCodex(cfg().key);
  function refreshDraft(){team().drafts[cfg().key]=copy(cfg().fw);preview();workshop();scene();persist()}
  function renderReport(){
    const r=run(),s=r.summary,box=$("report");
    box.hidden=r.phase!=="result"||!s||reportHidden;
    if(box.hidden)return;
    const name=s.winner<0?"平局":s.winner===0?"我方胜利":"镜像获胜";
    const firstKo=s.events?.[0];
    const teamSum=side=>{
      const list=s.units.filter(u=>u.side===side);
      return {dmg:Math.round(list.reduce((n,u)=>n+u.stats.damage,0)),blk:Math.round(list.reduce((n,u)=>n+u.stats.blocked,0))};
    };
    const t0=teamSum(0),t1=teamSum(1);
    const highlights=[
      "总伤害 "+t0.dmg+" : "+t1.dmg,
      (t0.blk||t1.blk)?"盾挡 "+t0.blk+" : "+t1.blk:"",
      firstKo?"首杀 "+time(firstKo.t)+" · "+firstKo.text:"",
      s.hubs?.some(Boolean)?"中枢交付 "+(s.hubs[0]?.delivered??0)+" : "+(s.hubs[1]?.delivered??0):""
    ].filter(Boolean).join(" · ");
    box.innerHTML='<div class="spread"><div><span class="kicker">AFTER ACTION REPORT</span><h2>'+name+'</h2></div><div class="row">'+button("replay","↻ 重播本场")+button("details","战报详情")+button("hideReport","收起战报")+'</div></div><p class="note">'+time(s.time)+' · '+(mode==="sandbox"?"沙盒演练": "第 "+r.round+" / 5 轮 · 累计 "+r.wins+" 胜"+(r.round===5?" · 锦标赛结束":""))+
      (s.time>=Arena.limit?" · 超时按剩余装甲比例总和裁定":"")+'</p><p class="note">'+esc(highlights)+'</p><div class="table-wrap"><table><thead><tr>'+["机体","装甲","输出","承伤","格挡","技能/叠层","击毁","思考"].map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+
      s.units.map(u=>{
        const skillCol=u.stats.skills+(u.stats.peakBuff?" / ×"+u.stats.peakBuff:"");
        return '<tr><td><i class="dot '+(u.side?"coral":"teal")+'"></i> '+u.m.name+'</td>'+[Math.ceil(u.hp),Math.round(u.stats.damage),Math.round(u.stats.taken),Math.round(u.stats.blocked),skillCol,u.stats.kills,Math.round(u.stats.cpu/(u.stats.thoughts||1))+" ms"].map(v=>'<td>'+v+'</td>').join("")+'</tr>';
      }).join("")+'</tbody></table></div>';
  }
  function render(){
    const r=run();if(!r.world)preview();
    $("tournament").classList.toggle("active",mode==="tournament");$("sandbox").classList.toggle("active",mode==="sandbox");
    $("tournament").disabled=$("sandbox").disabled=active();$("unitCompiler").disabled=!prep();
    $("roundLabel").textContent=mode==="sandbox"?"演练":"轮次";$("round").innerHTML=mode==="sandbox"?"FREE":pad(r.round)+' <em>/ 05</em>';
    $("foeName").textContent=(mode==="sandbox"&&r.opponents[r.ghost]?.label)||Atlas.ghosts[r.ghost][0];
    $("drawer").classList.toggle("collapsed",!drawerOpen);
    $("toggleDrawer").classList.toggle("active",drawerOpen);
    hud();slots();workshop();renderReport();scene();persist();
    if(typeof I18n!=="undefined"&&I18n.isEn())I18n.translateTree(document.body);
  }
  function begin(replay=false){
    const r=run();
    if(!replay){r.reportFile=null;r.lastBattle=battle()}
    r.world=Arena.create(r.lastBattle.teams,r.lastBattle.seed,r.lastBattle.hubs,r.lastBattle.hubScale);r.phase=replay?"replay":"battle";
    reportHidden=false;
    drawerOpen=false; // Auto-collapse workshop for unobstructed fullscreen battle
    paused=false;carry=0;last=performance.now();drag=null;render();
  }
  function finish(interrupted=false){
    const r=run(),w=r.world;
    if(r.phase==="battle"){
      r.summary=w;if(w.winner===0)r.wins++;
      assistant.archive(r.lastBattle,w,mode).then(file=>{if(r.summary===w)r.reportFile=file;assistant.onBattleFinished?.(file,w)}).catch(e=>notify("战报保存失败 · "+e.message));
    }else if(r.phase==="replay"){
      if(w.done)r.summary=w;
      else if(interrupted&&!r.summary){r.phase="prep";paused=false;carry=0;preview();render();return}
      else r.world=r.summary;
    }
    r.phase="result";reportHidden=false;paused=false;carry=0;render();
  }
  function fastFinish(){
    const r=run(),w=r.world;
    if(!active()||!w)return;
    while(!w.done)Arena.tick(w);
    finish();
  }
  $("fastFinish").onclick=fastFinish;
  $("launch").onclick=()=>{
    const r=run();if(prep())return begin();if(r.phase==="replay")return finish(true);if(r.phase!=="result")return;
    if(mode==="tournament"&&r.round===5)runs[mode]=newRun();
    else {if(mode==="tournament"){r.round++;r.ghost=r.round-1}r.phase="prep";r.summary=null}
    drawerOpen=true;if(mode==="tournament")enemySelection=null;
    preview();render();
  };
  $("report").onclick=e=>{
    const btn=e.target.closest("[data-do]");if(!btn)return;
    if(btn.dataset.do==="replay")begin(true);
    if(btn.dataset.do==="details")assistant.lastReport();
    if(btn.dataset.do==="hideReport"){reportHidden=true;renderReport()}
  };
  $("toggleDrawer").onclick=()=>setDrawer(!drawerOpen);
  $("closeDrawer").onclick=()=>setDrawer(false);
  $("fullscreen").onclick=()=>{
    if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});
    else document.exitFullscreen?.().catch(()=>{});
  };
  document.addEventListener("fullscreenchange",()=>setTimeout(scene,50));
  $("pause").onclick=()=>{paused=!paused;carry=0;hud()};
  $("speeds").innerHTML=[.25,.5,1,2].map(n=>'<button data-speed="'+n+'" class="'+(n===1?"sel":"")+'">'+n+'×</button>').join("");
  $("speeds").onclick=e=>{const b=e.target.closest("[data-speed]");if(!b)return;speed=Number(b.dataset.speed);$$("#speeds button").forEach(x=>x.classList.toggle("sel",x===b))};
  for(const id of ["tournament","sandbox"])$(id).onclick=()=>{if(mode!==id){mode=id;paused=false;drag=null;enemySelection=null;reportHidden=false;if(prep())drawerOpen=true;render()}};
  $("reset").onclick=()=>{
    open("重新开始当前模式","RESET RUN",'<div class="stack"><p>清除本次战绩、部署与未保存的固件调整。个人固件库可在新局继续使用。</p><button class="button primary" id="confirmReset">重开本局</button></div>');
    $("confirmReset").onclick=()=>{$("modal").close();runs[mode]=newRun();slot=0;enemySelection=null;paused=false;carry=0;drawerOpen=true;reportHidden=false;render()};
  };
  function select(id,openIfPrep=false){slot=id%4;enemySelection=id>=4?id:null;if(openIfPrep&&prep()&&!drawerOpen)setDrawer(true);slots();workshop();scene()}
  function inspectUnit(id){
    const u=run().world.units[id];
    if(!u||u.hp<=0)return;
    if(u.side===0||mode==="sandbox"){select(u.id);return}
    enemySelection=u.id;slots();scene();
  }
  $("sides").onclick=e=>{const b=e.target.closest("[data-side]");if(b&&mode==="sandbox"&&!drag)select(4*Number(b.dataset.side)+slot,true)};
  $("slots").onclick=e=>{const b=e.target.closest("[data-slot]");if(b&&!drag)select(4*side()+Number(b.dataset.slot),true)};
  $$("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;workshop()});
  $("swap").onclick=()=>{
    if(!prep())return;
    open(side()?"更换敌方机体":"更换我方机体","MECH HANGAR",'<div class="catalog">'+Atlas.keys.map(k=>{const m=Atlas.mechs[k];return '<button class="card" data-key="'+k+'"><canvas></canvas><b>'+m.name+' · '+m.frame+'</b><small>'+m.desc+'</small></button>'}).join("")+'</div>');
    $$("#dialogBody [data-key]").forEach(b=>{
      const key=b.dataset.key;Paint.portrait(b.querySelector("canvas"),key,false,side());
      b.onclick=()=>{
        const r=team(),old=cfg(),other=r.squad.findIndex(c=>c.key===key);
        if(other>=0){const c=r.squad[other];r.squad[other]={...old,x:c.x,y:c.y};r.squad[slot]={...c,x:old.x,y:old.y}}
        else{r.drafts[old.key]=copy(old.fw);const c=Arena.config(key,side(),slot);Object.assign(c,{x:old.x,y:old.y,fw:copy(r.drafts[key]||c.fw)});r.squad[slot]=c}
        $("modal").close();preview();render();
      };
    });
  };
  $("intel").onclick=()=>{
    const r=run(),g=Atlas.ghosts[r.ghost],foeTitle=(mode==="sandbox"&&r.opponents[r.ghost]?.label)||g[0],foeHub=enemyTeam().hub;
    open(foeTitle,g[1],'<div class="stack">'+(mode==="sandbox"&&prep()?'<label>敌方编队（切换时保留各队修改）'+choice("ghost",Atlas.ghosts.map((g,i)=>[i,(i+1)+". "+g[0]+(g[4]?" [中枢]":"")]),r.ghost)+'</label>':"")+
      (foeHub?'<div class="item"><b>队级战术中枢 · 已启用</b><small>'+esc(foeHub.name)+'</small></div>':"")+
      opponent().map(c=>'<div class="item"><b>'+Atlas.mechs[c.key].name+' · '+Atlas.mechs[c.key].role+'</b><small>'+esc(c.fw.name)+'</small></div>').join("")+'</div>');
    if($("ghost")){
      $("dialogBody").insertAdjacentHTML("beforeend",'<div class="actions"><button class="button primary" id="editEnemy">编辑敌方编队</button><button class="minor" id="restoreEnemy">还原当前镜像</button></div>');
      $("editEnemy").onclick=()=>{$("modal").close();select(4+slot,true)};
      $("restoreEnemy").onclick=()=>{
        if(!confirm("还原当前敌方编队的机体、部署和固件？"))return;
        delete r.opponents[r.ghost];preview();render();$("intel").click();
      };
    }
    if($("ghost"))$("ghost").onchange=e=>{r.ghost=+e.target.value;preview();render();$("intel").click()};
  };
  $("matchPool").onclick=()=>{
    open("异步匹配池与阵容分享","DEMO 1 / "+Brand.version,`
      <div class="stack match-panel">
        <div class="row">
          <label>匹配服务<select id="poolType"><option value="official">官方匹配池</option><option value="custom">自建匹配池</option></select></label>
          <label>公开昵称<input id="matchName" maxlength="32"></label>
        </div>
        <label id="customPool" hidden>服务器地址<input id="matchUrl" type="url" spellcheck="false"></label>
        <div class="pool-line">${run().squad.map(c=>'<span>'+esc(I18n.mechName(c.key))+'</span>').join("")}</div>
        <p class="muted">发布后，其他玩家可以获取你的昵称、站位、机体固件和中枢。更新和撤回凭据仅保存在本机。</p>
        <div class="actions">
          <button class="button primary" id="findMatch">拉取对手并载入</button>
          <button class="button" id="publishMatch">发布当前阵容</button>
          <button class="minor" id="removeMatch" hidden>撤回阵容</button>
        </div>
        <div class="status" id="matchStatus" role="status"></div>
        <details class="program-info"><summary>离线分享 · 队伍 JSON</summary><div class="stack">
          <textarea id="teamShareJson" rows="4" spellcheck="false" placeholder="粘贴单队 JSON，或点击下方按钮复制我方队伍。"></textarea>
          <div class="actions"><button class="button" id="copyTeamJson">复制我方队伍 JSON</button><button class="minor" id="importTeamHome">粘贴导入为我方</button><button class="minor" id="importTeamFoe">粘贴导入为敌方</button></div>
          <span class="issue status" id="shareStatus" role="status"></span>
        </div></details>
      </div>`);
    const base=()=>{const b=Harness.validate(battle());return {schemaVersion:1,protocol:"aab-demo1",gameVersion:Brand.version,
      displayName:$("matchName").value.trim()||"匿名指挥官",team:b.teams[0],hub:b.hubs[0]}};
    MatchPool.mount({config:base,ready:prep,load(c){
      const enemy=c.team.map(u=>({...u,x:Arena.W-u.x})),current=battle();
      const validated=Harness.validate({teams:[current.teams[0],enemy],hubs:[current.hubs[0],c.hub??null],hubScale:1,
        seed:crypto.getRandomValues(new Uint32Array(1))[0]});
      loadIntoPrep(validated);
      const nickname=String(c.displayName||"匿名指挥官").slice(0,32);
      enemyTeam().label=(I18n.isEn()?"Match · ":"匹配 · ")+nickname;
      persist();render();$("modal").close();notify((I18n.isEn()?"Opponent loaded · ":"已载入对手 · ")+nickname);
    }});
    $("copyTeamJson").onclick=async()=>{
      const st=$("shareStatus");
      try{
        Harness.validate(battle());
        const text=JSON.stringify(base(),null,2);
        $("teamShareJson").value=text;
        await Compiler.copy(text);
        st.textContent="已复制我方单队 JSON（"+text.length+" 字符）。";
      }catch(e){st.textContent="导出失败："+e.message}
    };
    const importTeam=asEnemy=>{
      const st=$("shareStatus");
      try{
        if(!prep())throw Error("请先回到部署阶段再导入队伍");
        const raw=JSON.parse($("teamShareJson").value.trim());
        const cfgObj=raw.config||raw;
        if(!Array.isArray(cfgObj?.team)||cfgObj.team.length!==4)throw Error("JSON 需要包含 4 台机体的 team 数组");
        const current=battle();
        const incoming=cfgObj.team.map(u=>({key:u.key,x:asEnemy?Arena.W-u.x:u.x,y:u.y,fw:u.fw}));
        const input={teams:asEnemy?[current.teams[0],incoming]:[incoming,current.teams[1]],seed:current.seed,hubs:asEnemy?[current.hubs[0],cfgObj.hub??null]:[cfgObj.hub??null,current.hubs[1]],hubScale:current.hubScale};
        const validated=Harness.validate(input);
        if(asEnemy&&mode!=="sandbox")$("sandbox").click();
        loadIntoPrep(validated);
        if(asEnemy&&cfgObj.displayName)enemyTeam().label="导入 · "+String(cfgObj.displayName).slice(0,24);
        persist();render();$("modal").close();
        notify((asEnemy?"已载入敌方对手":"已载入我方阵容")+(cfgObj.displayName?"："+cfgObj.displayName:""));
      }catch(e){st.textContent="导入失败："+e.message}
    };
    $("importTeamHome").onclick=()=>importTeam(false);
    $("importTeamFoe").onclick=()=>importTeam(true);
  };
  function editRule(i,add=false){
    const c=cfg(),rules=c.fw.rules,readOnly=!prep();
    const d=add?{name:"接敌反应",target:"nearest",action:"ADVANCE",lead:.6,conditions:[{type:"near",value:260}]}:copy(rules[i]);
    function updated(){const fw=copy(c.fw);if(add)fw.rules.splice(i,0,d);else fw.rules[i]=d;return fw}
    function draw(){
      open(readOnly?"查看战术规则":add?"添加战术规则":"编辑战术规则","RULE EDITOR",'<div class="stack"><label>规则名称<input id="rName" maxlength="24" value="'+esc(d.name)+'"></label><label>目标选择'+choice("rTarget",Object.entries(Atlas.targets).map(([k,s])=>[k,s[0]]),d.target)+'</label><div class="conditions"><b>全部条件满足时</b>'+
        d.conditions.map((v,n)=>{const s=Atlas.sensors[v.type];return '<div class="row"><select aria-label="条件" data-sensor="'+n+'">'+options(Object.entries(Atlas.sensors).map(([k,s])=>[k,s[0]]),v.type)+'</select>'+
          (s.length>2?'<input data-value="'+n+'" aria-label="阈值" type="number" min="'+s[2]+'" max="'+s[3]+'" value="'+v.value+'"><small>'+s[5]+'</small>':"")+button("cut-"+n,"×",'aria-label="移除条件"')+'</div>'}).join("")+
        planText(d.plan)+(d.conditions.length||d.plan?"":'<p class="note">无条件，始终执行。</p>')+button("condition","＋ 条件",d.conditions.length>=8?"disabled":"")+'</div><label>执行动作'+choice("rAction",mech().actions.map(k=>[k,Atlas.actions[k]]),d.action)+'</label>'+
        '<label>预判旋转 / 射击提前量（秒 · 0=直瞄当前位置，适用于蓄力炮/迫击炮/抓钩/弹道射击）<input id="lead" type="number" min="0" max="2" step=".05" value="'+(d.lead??0)+'"></label>'+
        '<div id="estimate"></div><span class="issue" id="ruleErr"></span>'+(!readOnly?'<button class="button primary" id="applyRule">应用规则</button>':"")+'</div>');
      const updateMeter=()=>$("estimate").innerHTML=meter(updated());updateMeter();
      if(readOnly){$$("#dialogBody input,#dialogBody select,#dialogBody button").forEach(el=>el.disabled=true);return}
      $("rName").oninput=e=>d.name=e.target.value;$("rTarget").onchange=e=>{d.target=e.target.value;updateMeter()};
      $("rAction").onchange=e=>{d.action=e.target.value;draw()};if($("lead"))$("lead").oninput=e=>d.lead=e.target.valueAsNumber;
      $$("[data-sensor]").forEach(el=>el.onchange=()=>{d.conditions[+el.dataset.sensor]={type:el.value,value:Atlas.sensors[el.value][4]??0};draw()});
      $$("[data-value]").forEach(el=>el.oninput=()=>d.conditions[+el.dataset.value].value=el.valueAsNumber);
      $$("#dialogBody [data-do]").forEach(b=>b.onclick=()=>{
        if(b.dataset.do==="condition")d.conditions.push({type:"near",value:260});else d.conditions.splice(+b.dataset.do.split("-")[1],1);draw()
      });
      $("applyRule").onclick=()=>{try{c.fw=Atlas.validate(updated(),c.key);$("modal").close();refreshDraft()}catch(e){$("ruleErr").textContent=e.message}};
    }draw();
  }
  function editUtilityMeta(){
    const c=cfg(),readOnly=!prep(),ut=copy(c.fw.utility);
    function draw(){
      open(readOnly?"查看效用全局与目标评分":"编辑效用粘滞与目标评分","UTILITY CONFIG",'<div class="stack"><label>防犹豫粘滞加分（0–40，正在执行的动作自动加此分防止反复横跳）<input id="uInertia" type="number" min="0" max="40" value="'+ut.inertia+'"></label>'+
        '<div class="conditions"><b>综合目标评分因子（选敌设为「效用综合评定」时生效）</b>'+
        ut.targetScorer.map((f,n)=>'<div class="row"><select data-uf="'+n+'">'+options(Object.entries(Atlas.utilityFactors).map(([k,v])=>[k,v[0]]),f.factor)+'</select><select data-uc="'+n+'">'+options(Object.entries(Atlas.utilityCurves),f.curve)+'</select><input data-uw="'+n+'" type="number" min="-100" max="100" value="'+f.weight+'" aria-label="权重">'+button("cut-"+n,"×")+'</div>').join("")+
        (ut.targetScorer.length?"":'<p class="note">未配置目标因子时，效用选敌默认等同于最近敌机。</p>')+button("addF","＋ 目标因子",ut.targetScorer.length>=8?"disabled":"")+'</div>'+
        '<div id="estimate"></div><span class="issue" id="uErr"></span>'+(!readOnly?'<button class="button primary" id="applyU">应用设置</button>':"")+'</div>');
      const next=()=>{const fw=copy(c.fw);fw.utility=ut;return fw};
      $("estimate").innerHTML=meter(next());
      if(readOnly){$$("#dialogBody input,#dialogBody select,#dialogBody button").forEach(el=>el.disabled=true);return}
      $("uInertia").oninput=e=>ut.inertia=e.target.valueAsNumber;
      $$("[data-uf]").forEach(el=>el.onchange=()=>{const spec=Atlas.utilityFactors[el.value];ut.targetScorer[+el.dataset.uf]={factor:el.value,weight:35,curve:"linear",...(spec.length>2?{min:spec[2],max:spec[3]}:{})};draw()});
      $$("[data-uc]").forEach(el=>el.onchange=()=>{ut.targetScorer[+el.dataset.uc].curve=el.value});
      $$("[data-uw]").forEach(el=>el.oninput=()=>{ut.targetScorer[+el.dataset.uw].weight=el.valueAsNumber});
      $$("#dialogBody [data-do]").forEach(b=>b.onclick=()=>{if(b.dataset.do==="addF")ut.targetScorer.push({factor:"enemyHpLow",weight:40,curve:"linear"});else ut.targetScorer.splice(+b.dataset.do.split("-")[1],1);draw()});
      $("applyU").onclick=()=>{try{c.fw=Atlas.validate(next(),c.key);$("modal").close();refreshDraft()}catch(e){$("uErr").textContent=e.message}};
    }draw();
  }
  function editUtilityAction(i,add=false){
    const c=cfg(),readOnly=!prep();
    const d=add?{name:"综合进攻",action:"VECTOR_MOVE",target:"scored",lead:.4,base:20,conditions:[],factors:[{factor:"enemyHpLow",weight:45,curve:"linear"}]}:copy(c.fw.utility.actions[i]);
    const next=()=>{const fw=copy(c.fw);if(add)fw.utility.actions.splice(i,0,d);else fw.utility.actions[i]=d;return fw};
    function draw(){
      open(readOnly?"查看效用候选":add?"添加效用候选":"编辑效用候选","UTILITY ACTION",'<div class="stack"><label>候选名称<input id="uaName" maxlength="24" value="'+esc(d.name)+'"></label>'+
        '<div class="row"><label>目标选择'+choice("uaTarget",Object.entries(Atlas.targets).map(([k,s])=>[k,s[0]]),d.target)+'</label><label>执行动作'+choice("uaAction",mech().actions.map(k=>[k,Atlas.actions[k]]),d.action)+'</label></div>'+
        '<div class="row"><label>基础分 (−100..100)<input id="uaBase" type="number" min="-100" max="100" value="'+d.base+'"></label><label>预判提前量 (秒)<input id="uaLead" type="number" min="0" max="2" step=".05" value="'+(d.lead??0)+'"></label></div>'+
        '<div class="conditions"><b>打分因子（全部相加，支持负扣分）</b>'+d.factors.map((f,n)=>'<div class="row"><select data-uf="'+n+'">'+options(Object.entries(Atlas.utilityFactors).map(([k,v])=>[k,v[0]]),f.factor)+'</select><select data-uc="'+n+'">'+options(Object.entries(Atlas.utilityCurves),f.curve)+'</select><input data-uw="'+n+'" type="number" min="-100" max="100" value="'+f.weight+'">'+button("cutF-"+n,"×",d.factors.length===1?"disabled":"")+'</div>').join("")+button("addF","＋ 打分因子",d.factors.length>=8?"disabled":"")+'</div>'+
        '<div class="conditions"><b>硬门槛条件（可选，不满足则淘汰）</b>'+d.conditions.map((v,n)=>{const s=Atlas.sensors[v.type];return '<div class="row"><select data-sensor="'+n+'">'+options(Object.entries(Atlas.sensors).map(([k,s])=>[k,s[0]]),v.type)+'</select>'+(s.length>2?'<input data-value="'+n+'" type="number" min="'+s[2]+'" max="'+s[3]+'" value="'+v.value+'"><small>'+s[5]+'</small>':"")+button("cutC-"+n,"×")+'</div>'}).join("")+button("addC","＋ 硬门槛",d.conditions.length>=4?"disabled":"")+'</div>'+
        '<div id="estimate"></div><span class="issue" id="uErr"></span>'+(!readOnly?'<button class="button primary" id="applyUA">应用候选</button>':"")+'</div>');
      $("estimate").innerHTML=meter(next());
      if(readOnly){$$("#dialogBody input,#dialogBody select,#dialogBody button").forEach(el=>el.disabled=true);return}
      $("uaName").oninput=e=>d.name=e.target.value;$("uaTarget").onchange=e=>{d.target=e.target.value;draw()};$("uaAction").onchange=e=>{d.action=e.target.value;draw()};
      $("uaBase").oninput=e=>d.base=e.target.valueAsNumber;$("uaLead").oninput=e=>d.lead=e.target.valueAsNumber;
      $$("[data-uf]").forEach(el=>el.onchange=()=>{const spec=Atlas.utilityFactors[el.value];d.factors[+el.dataset.uf]={factor:el.value,weight:35,curve:"linear",...(spec.length>2?{min:spec[2],max:spec[3]}:{})};draw()});
      $$("[data-uc]").forEach(el=>el.onchange=()=>{d.factors[+el.dataset.uc].curve=el.value});
      $$("[data-uw]").forEach(el=>el.oninput=()=>{d.factors[+el.dataset.uw].weight=el.valueAsNumber});
      $$("[data-sensor]").forEach(el=>el.onchange=()=>{d.conditions[+el.dataset.sensor]={type:el.value,value:Atlas.sensors[el.value][4]??0};draw()});
      $$("[data-value]").forEach(el=>el.oninput=()=>d.conditions[+el.dataset.value].value=el.valueAsNumber);
      $$("#dialogBody [data-do]").forEach(b=>b.onclick=()=>{
        const [op,idx]=b.dataset.do.split("-");
        if(op==="addF")d.factors.push({factor:"inRange",weight:30,curve:"linear"});
        else if(op==="cutF")d.factors.splice(+idx,1);
        else if(op==="addC")d.conditions.push({type:"ready",value:0});
        else if(op==="cutC")d.conditions.splice(+idx,1);
        draw();
      });
      $("applyUA").onclick=()=>{try{c.fw=Atlas.validate(next(),c.key);$("modal").close();refreshDraft()}catch(e){$("uErr").textContent=e.message}};
    }draw();
  }
  function editSteeringMeta(){
    const c=cfg(),readOnly=!prep(),st=copy(c.fw.steering);
    const next=()=>{const fw=copy(c.fw);fw.steering=st;return fw};
    open(readOnly?"查看向量走位与底盘设置":"编辑向量走位与底盘设置","STEERING CONFIG",'<div class="stack"><label>合成求解器'+choice("stSolver",[["compass","16 方向安全罗盘（推荐，防抵消卡死且适配轮式底盘）"],["sum","纯向量叠加（最省算力）"]],st.solver)+'</label>'+
      '<label>双足朝向模式'+choice("stFacing",[["auto","底盘自适应（近战稳头侧滑，远距/急躲带锁冲刺）"],["target","始终锁定目标（绝不甩头，60%侧步/倒车）"],["move","转向移动方向全速跑"]],st.facing)+'</label>'+
      '<label class="row"><input id="stOver" type="checkbox" style="width:auto" '+(st.override?"checked":"")+'><span>用向量力场接管所有常规移动动作（不仅是「向量机动」）</span></label>'+
      '<div class="row"><label>防抖死区 (0–1)<input id="stDead" type="number" min="0" max="1" step=".02" value="'+st.deadzone+'"></label><label>方向平滑 (0–0.85)<input id="stSmooth" type="number" min="0" max=".85" step=".05" value="'+st.smooth+'"></label></div>'+
      '<div id="estimate"></div><span class="issue" id="sErr"></span>'+(!readOnly?'<button class="button primary" id="applySM">应用设置</button>':"")+'</div>');
    const upd=()=>$("estimate").innerHTML=meter(next());upd();
    if(readOnly){$$("#dialogBody input,#dialogBody select,#dialogBody button").forEach(el=>el.disabled=true);return}
    $("stSolver").onchange=e=>{st.solver=e.target.value;upd()};$("stFacing").onchange=e=>st.facing=e.target.value;
    $("stOver").onchange=e=>{st.override=e.target.checked;upd()};$("stDead").oninput=e=>st.deadzone=e.target.valueAsNumber;$("stSmooth").oninput=e=>st.smooth=e.target.valueAsNumber;
    $("applySM").onclick=()=>{try{c.fw=Atlas.validate(next(),c.key);$("modal").close();refreshDraft()}catch(e){$("sErr").textContent=e.message}};
  }
  function editForce(i,add=false){
    const c=cfg(),readOnly=!prep();
    const d=add?{name:"躲避红圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.5,minDist:0,maxDist:170,curve:"urgent",dir:"auto",veto:true,when:[]}:copy(c.fw.steering.forces[i]);
    const next=()=>{const fw=copy(c.fw);if(add)fw.steering.forces.splice(i,0,d);else fw.steering.forces[i]=d;return fw};
    function draw(){
      const spec=Atlas.forceSources[d.source];
      open(readOnly?"查看向量力":add?"添加向量力":"编辑向量力","VECTOR FORCE",'<div class="stack"><label>力场名称<input id="fName" maxlength="24" value="'+esc(d.name)+'"></label>'+
        '<div class="row"><label>力源'+choice("fSource",Object.entries(Atlas.forceSources).map(([k,v])=>[k,v[0]]),d.source)+'</label><label>方向类型'+choice("fKind",Object.entries(Atlas.forceKinds),d.kind)+'</label></div>'+
        '<div class="row"><label>权重 (0.05–6)<input id="fWeight" type="number" min=".05" max="6" step=".1" value="'+d.weight+'"></label><label>衰减曲线'+choice("fCurve",Object.entries(Atlas.forceCurves),d.curve)+'</label></div>'+
        '<div class="row"><label>'+(d.kind==="band"?"理想近界 (m)":"最小生效距 (m)")+'<input id="fMin" type="number" min="0" max="2600" value="'+d.minDist+'"></label><label>'+(d.kind==="band"?"理想远界 (m)":"最大生效距 (m)")+'<input id="fMax" type="number" min="0" max="2600" value="'+d.maxDist+'"></label></div>'+
        (spec[3]?'<label>扫描范围'+choice("fMode",[["single","最近单个"],["all","范围内全部叠加（算力更高）"]],d.mode)+'</label>':"")+
        (d.kind==="orbit"?'<label>环绕方向'+choice("fDir",[["auto","自动选空旷侧"],["cw","顺时针"],["ccw","逆时针"]],d.dir)+'</label>':"")+
        (d.source==="point"?'<div class="row"><label>坐标 X<input id="fPx" type="number" min="0" max="2200" value="'+(d.point?.[0]??1100)+'"></label><label>坐标 Y<input id="fPy" type="number" min="0" max="1800" value="'+(d.point?.[1]??900)+'"></label></div>':"")+
        '<label class="row"><input id="fVeto" type="checkbox" style="width:auto" '+(d.veto?"checked":"")+'><span>硬避险（罗盘直接封死危险方向，并突破平滑惯性瞬躲）</span></label>'+
        '<div class="conditions"><b>条件门控（可选，全满足才启用此力）</b>'+(d.when||[]).map((v,n)=>{const s=Atlas.sensors[v.type];return '<div class="row"><select data-sensor="'+n+'">'+options(Object.entries(Atlas.sensors).map(([k,s])=>[k,s[0]]),v.type)+'</select>'+(s.length>2?'<input data-value="'+n+'" type="number" min="'+s[2]+'" max="'+s[3]+'" value="'+v.value+'"><small>'+s[5]+'</small>':"")+button("cutW-"+n,"×")+'</div>'}).join("")+button("addW","＋ 门控条件",(d.when||[]).length>=4?"disabled":"")+'</div>'+
        '<div id="estimate"></div><span class="issue" id="fErr"></span>'+(!readOnly?'<button class="button primary" id="applyF">应用力场</button>':"")+'</div>');
      $("estimate").innerHTML=meter(next());
      if(readOnly){$$("#dialogBody input,#dialogBody select,#dialogBody button").forEach(el=>el.disabled=true);return}
      $("fName").oninput=e=>d.name=e.target.value;
      $("fSource").onchange=e=>{d.source=e.target.value;if(d.source==="point"&&!d.point)d.point=[1100,900];draw()};
      $("fKind").onchange=e=>{d.kind=e.target.value;draw()};$("fCurve").onchange=e=>d.curve=e.target.value;
      $("fWeight").oninput=e=>d.weight=e.target.valueAsNumber;$("fMin").oninput=e=>d.minDist=e.target.valueAsNumber;$("fMax").oninput=e=>d.maxDist=e.target.valueAsNumber;
      if($("fMode"))$("fMode").onchange=e=>{d.mode=e.target.value;draw()};
      if($("fDir"))$("fDir").onchange=e=>d.dir=e.target.value;
      if($("fPx"))$("fPx").oninput=e=>d.point=[e.target.valueAsNumber,d.point?.[1]??900];
      if($("fPy"))$("fPy").oninput=e=>d.point=[d.point?.[0]??1100,e.target.valueAsNumber];
      $("fVeto").onchange=e=>d.veto=e.target.checked;
      $$("[data-sensor]").forEach(el=>el.onchange=()=>{d.when[+el.dataset.sensor]={type:el.value,value:Atlas.sensors[el.value][4]??0};draw()});
      $$("[data-value]").forEach(el=>el.oninput=()=>d.when[+el.dataset.value].value=el.valueAsNumber);
      $$("#dialogBody [data-do]").forEach(b=>b.onclick=()=>{
        const [op,idx]=b.dataset.do.split("-");
        if(op==="addW")(d.when??=[]).push({type:"hp",value:40});else d.when.splice(+idx,1);draw();
      });
      $("applyF").onclick=()=>{try{c.fw=Atlas.validate(next(),c.key);$("modal").close();refreshDraft()}catch(e){$("fErr").textContent=e.message}};
    }draw();
  }
  $("workshop").onclick=e=>{
    const b=e.target.closest("[data-do]");if(!b)return;
    const [op,num]=b.dataset.do.split("-"),i=+num,c=cfg(),rules=c.fw.rules,lib=library[c.key]||[];
    if(op==="hub")return editHub();
    if(op==="program")return editProgram();
    if(op==="edit")return editRule(i);
    if(op==="uMeta")return editUtilityMeta();
    if(op==="uEdit")return editUtilityAction(i);
    if(op==="sMeta")return editSteeringMeta();
    if(op==="sEdit")return editForce(i);
    if(!prep())return;
    if(op==="add"){const fallback=rules.findIndex(r=>!r.conditions.length&&r.plan?.aim===undefined&&r.plan?.test===undefined);return editRule(fallback<0?rules.length:fallback,true)}
    if(op==="remove")rules.splice(i,1);
    if(op==="up"||op==="down"){const j=i+(op==="up"?-1:1);[rules[i],rules[j]]=[rules[j],rules[i]]}
    if(op==="uToggle"){
      if(c.fw.utility){
        delete c.fw.utility;
        if(!c.fw.rules.length)c.fw.rules.push({name:"接敌开火",target:"nearest",action:"ADVANCE",lead:.6,conditions:[]});
      }else{
        c.fw.utility={inertia:12,targetScorer:[{factor:"enemyHpLow",weight:45,curve:"linear"},{factor:"enemyDistNear",weight:35,curve:"linear",min:0,max:650}],
          actions:[{name:"综合机动",action:c.fw.steering?"VECTOR_MOVE":"ADVANCE",target:"scored",lead:.4,base:30,conditions:[],factors:[{factor:"inRange",weight:25,curve:"linear"}]}]};
      }
    }
    if(op==="uAdd")return editUtilityAction(c.fw.utility.actions.length,true);
    if(op==="uDel")c.fw.utility.actions.splice(i,1);
    if(op==="sToggle"){
      if(c.fw.steering)delete c.fw.steering;
      else c.fw.steering={solver:"compass",facing:c.key==="car"?"move":"auto",override:false,deadzone:.16,smooth:.32,forces:[
        {name:"最佳射程环",source:"target",mode:"single",kind:"band",weight:1.4,minDist:Math.round(mech().range*.45),maxDist:Math.round(mech().range*.85),curve:"linear",dir:"auto",veto:false,when:[]},
        {name:"躲避落弹圈",source:"mortarZone",mode:"single",kind:"repel",weight:3.6,minDist:0,maxDist:170,curve:"urgent",dir:"auto",veto:true,when:[]},
        {name:"离墙缓冲",source:"arenaEdge",mode:"single",kind:"repel",weight:1.8,minDist:0,maxDist:c.key==="car"?260:140,curve:"urgent",dir:"auto",veto:c.key==="car",when:[]}
      ]};
    }
    if(op==="sAdd")return editForce(c.fw.steering.forces.length,true);
    if(op==="sDel")c.fw.steering.forces.splice(i,1);
    if(op==="load")c.fw=copy(lib[i]);
    if(op==="save"){
      const name=$("saveName").value.trim();if(!name)return notify("请输入固件名称。");
      const f=Atlas.validate({...c.fw,name},c.key),newLib=lib.filter(x=>x.name!==name).concat(f);
      if(!saveLibrary(c.key,newLib))return;c.fw=copy(f);notify("已保存 "+name);
    }
    if(op==="delete"){if(!saveLibrary(c.key,lib.filter((_,n)=>n!==i)))return;notify("已删除个人固件")}
    refreshDraft();
  };
  const field=$("field");
  function point(x,y){return Paint.pickGround(field,x,y)}
  function deploy(x,y){
    const c=cfg(),dz=Arena.deployZone;
    const minX=side()?Arena.W-dz.maxX:dz.minX,maxX=side()?Arena.W-dz.minX:dz.maxX;
    const p={x:Arena.clamp(x,minX+24,maxX-24),y:Arena.clamp(y,dz.minY+24,dz.maxY-24)};
    if(team().squad.some(v=>v!==c&&Arena.dist(v,p)<52))return;
    Object.assign(c,p);Object.assign(run().world.units[selectedId()],p);scene();
  }
  function zoom(factor){fitCamera=false;aim.dist=Paint.clampDistance(aim.dist*factor)}
  field.addEventListener("contextmenu",e=>e.preventDefault());
  field.addEventListener("wheel",e=>{
    e.preventDefault();
    if(drag)return;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?field.clientHeight:1);
    zoom(Math.exp(Arena.clamp(delta,-260,260)*.0016));
  },{passive:false});
  $("zoomIn").onclick=()=>zoom(1/1.24);
  $("zoomOut").onclick=()=>zoom(1.24);
  $("zoomFit").onclick=()=>{
    aim.x=aim.z=0;
    fitCamera=true;scene();
  };
  for(const b of cameraPresets)b.onclick=()=>setAngle(aim.yaw,Number(b.dataset.pitch));
  field.onpointerdown=e=>{
    if(![0,1,2].includes(e.button)||drag||pan)return;
    e.preventDefault();
    field.focus({preventScroll:true});
    field.setPointerCapture(e.pointerId);
    Object.assign(aim,cam);
    const orbit=e.button===2||(e.button===0&&e.shiftKey);
    if(!orbit&&e.button===0&&prep()){
      const p=point(e.clientX,e.clientY);
      const hit=Paint.pickUnit(field,e.clientX,e.clientY,run().world,mode==="sandbox"?undefined:0);
      const i=hit??(p?run().world.units.findIndex(c=>(mode==="sandbox"||!c.side)&&Arena.dist(c,p)<26):-1);
      if(i>=0){
        select(i,true);
        if(p){drag={id:e.pointerId,dx:cfg().x-p.x,dy:cfg().y-p.y};field.dataset.gesture="deploy"}
        return;
      }
    }
    const inspect=!orbit&&e.button===0&&active();
    pan={id:e.pointerId,orbit,inspect,moved:!inspect,x:e.clientX,y:e.clientY};
    field.dataset.gesture=orbit?"orbit":"pan";
  };
  field.onpointermove=e=>{
    if(pan?.id===e.pointerId){
      if(!pan.moved&&Math.hypot(e.clientX-pan.x,e.clientY-pan.y)<6)return;
      pan.moved=true;
      if(pan.orbit)setAngle(aim.yaw-(e.clientX-pan.x)*.006,aim.pitch+(e.clientY-pan.y)*.005);
      else{
        const from=point(pan.x,pan.y), to=point(e.clientX,e.clientY);
        if(from&&to)shiftCamera(from.x-to.x,from.y-to.y);
      }
      pan.x=e.clientX;pan.y=e.clientY;
    }
    if(drag?.id===e.pointerId&&prep()){
      const p=point(e.clientX,e.clientY);
      if(p)deploy(p.x+drag.dx,p.y+drag.dy);
    }
  };
  field.onpointerup=field.onlostpointercapture=field.onpointercancel=e=>{
    if(drag?.id===e.pointerId){drag=null;persist()}
    if(pan?.id===e.pointerId){
      if(e.type==="pointerup"&&pan.inspect&&!pan.moved&&active()&&Math.hypot(e.clientX-pan.x,e.clientY-pan.y)<6){
        inspectUnit(Paint.pickUnit(field,e.clientX,e.clientY,run().world));
      }
      pan=null;
    }
    if(!pan&&!drag)delete field.dataset.gesture;
  };
  field.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(prep()&&delta){e.preventDefault();deploy(cfg().x+delta[0]*12,cfg().y+delta[1]*12);persist()}
  };
  window.addEventListener("keydown",e=>{
    if(editing()){heldKeys.clear();return}
    if(e.key==="Tab"){e.preventDefault();setDrawer(!drawerOpen);return}
    const key=e.key.toLowerCase();
    if(e.ctrlKey||e.metaKey||e.altKey||!cameraKeys.has(key))return;
    e.preventDefault();
    if(!e.repeat)heldKeys.add(key);
  });
  window.addEventListener("keyup",e=>heldKeys.delete(e.key.toLowerCase()));
  window.addEventListener("blur",()=>heldKeys.clear());
  document.addEventListener("focusin",()=>{if(editing())heldKeys.clear()});
  const api={provider:"openai",responses:{base:"https://api.openai.com/v1",model:"",key:""},openai:{base:"https://api.openai.com/v1",model:"",key:""},gemini:{base:"https://generativelanguage.googleapis.com/v1beta",model:"",key:""}};
  $("unitCompiler").onclick=()=>{
    if(!prep())return;const c=cfg(),m=mech();
    open("固件编译器 · "+m.name,"BYOK COMPILER",'<div class="stack"><div class="row"><label>API 协议'+choice("provider",[["openai","OpenAI 兼容"],["responses","OpenAI Responses"],["gemini","Gemini REST"]],api.provider)+'</label><label>模型 ID<input id="apiModel" placeholder="服务商提供的模型 ID"></label></div><label>API 基址<input id="apiBase" type="url"></label><label>API Key（沿用战术助手设置）<input id="apiKey" type="password" autocomplete="off"></label><label>思考参数沿用战术助手的连接设置。战术需求<textarea id="intent" rows="2" placeholder="例如：敌方逼近时收腿，安全距离内架设炮台。"></textarea></label><div class="actions"><button class="button" id="copyPrompt">复制 Harness Prompt</button><button class="button" id="generate">调用 API 编译</button></div><label>固件 JSON · 可手动粘贴<textarea rows="6" id="json" spellcheck="false"></textarea></label><div id="compileThought"></div><span class="issue status" id="apiStatus" role="status"></span><button class="button primary" id="import">校验并挂载固件</button></div>');
    let connection;
    const sync=()=>{
      const provider=$("provider").value;
      connection={...api[provider],provider};
      $("apiBase").value=connection.base;$("apiModel").value=connection.model;$("apiKey").value=connection.key;
    };
    sync();
    $("provider").onchange=sync;
    $("apiBase").oninput=e=>{
      if(connection.base!==e.target.value){connection.key="";$("apiKey").value=""}
      connection.base=e.target.value;
    };
    $("apiModel").oninput=e=>connection.model=e.target.value;
    $("apiKey").oninput=e=>connection.key=e.target.value;
    const prompt=()=>Compiler.harness(c.key,c.fw,$("intent").value);
    $("json").placeholder=JSON.stringify(m.presets[0],null,2);
    $("copyPrompt").onclick=async()=>{const text=prompt();try{await Compiler.copy(text);$("apiStatus").textContent="已复制提示词。"}catch(e){$("apiStatus").textContent=e.message;$("intent").value=text;$("intent").select()}};
    $("generate").onclick=async()=>{
      const control=new AbortController();request=control;const btn=$("generate"),status=$("apiStatus");btn.disabled=true;status.textContent="正在编译…";
      try{const result=await Compiler.compile({...connection},prompt(),control.signal,"",meta=>{if($("compileThought"))$("compileThought").replaceChildren(ModelView.thinking(meta))});
        if(control.signal.aborted)return;$("json").value=result;Compiler.parse(result,c.key);status.textContent="校验通过，可以挂载。";
      }catch(e){if(!control.signal.aborted)status.textContent=e.message}
      finally{btn.disabled=false;if(request===control)request=null}
    };
    $("import").onclick=()=>{try{c.fw=Compiler.parse($("json").value,c.key);$("modal").close();tab="firmware";refreshDraft();notify("已挂载 "+c.fw.name)}catch(e){$("apiStatus").textContent=e.message}};
  };

  // The assistant edits the same configurations as the workshop. Battles always use snapshots.
  const battle=()=>copy({teams:[run().squad,opponent()],hubs:hubs(),hubScale:run().hubScale??1,seed:enemyTeam().seed??417+run().ghost});
  const sandboxKey="forge.sandbox.v1";
  function persist(){
    const {squad,ghost,drafts,opponents,hub,hubScale}=runs.sandbox;
    try{localStorage.setItem(sandboxKey,JSON.stringify({squad,ghost,drafts,opponents,hub,hubScale}))}
    catch{notify("本地空间不足，未保存沙盒部署")}
  }
  try{
    const saved=JSON.parse(localStorage.getItem(sandboxKey));
    if(saved&&Atlas.ghosts[saved.ghost]){
      for(const enemy of Object.values(saved.opponents))Harness.validate({teams:[saved.squad,enemy.squad],hubScale:saved.hubScale,hubs:[saved.hub??null,enemy.hub??null],seed:enemy.seed??417});
      Object.assign(runs.sandbox,saved);
    }
  }catch{notify("旧沙盒配置无法载入，已使用默认编队")}
  const check=Harness.assert;
  function writeSandboxBattle(input){
    const b=Harness.validate(input);
    if(mode!=="sandbox"){mode="sandbox";enemySelection=null}
    const r=runs.sandbox, enemy=enemyTeam();
    for(const [i,t] of [r,enemy].entries()){
      for(const c of t.squad)t.drafts[c.key]=copy(c.fw);
      t.hub=b.hubs[i];
      t.squad=b.teams[i];
      for(const c of t.squad)t.drafts[c.key]=copy(c.fw);
    }
    r.hubScale=b.hubScale;
    enemy.seed=b.seed;
    delete enemy.label;
    return b;
  }
  function loadIntoPrep(input){
    writeSandboxBattle(input);
    const r=runs.sandbox;
    r.phase="prep";r.summary=null;r.reportFile=null;reportHidden=false;paused=false;carry=0;drag=null;
    preview();render();
  }
  function playBattle(input,reportFile=null){
    const b=writeSandboxBattle(input);
    const r=runs.sandbox;
    r.lastBattle=copy(b);
    r.reportFile=reportFile;
    r.summary=null;
    r.world=Arena.create(b.teams,b.seed,b.hubs,b.hubScale);
    r.phase="replay";
    reportHidden=false;
    drawerOpen=false;
    paused=false;carry=0;last=performance.now();drag=null;
    render();
  }
  function applyBattle(input){
    check(prep(),"请先返回部署");
    const b=Harness.validate(input),current=Harness.validate(battle());
    if(mode!=="sandbox")check(JSON.stringify(b.teams[1])===JSON.stringify(current.teams[1])&&JSON.stringify(b.hubs[1])===JSON.stringify(current.hubs[1])&&b.hubScale===1&&b.seed===current.seed,"锦标赛敌队、倍率与种子固定");
    for(const [i,t] of [run(),enemyTeam()].entries()){
      for(const c of t.squad)t.drafts[c.key]=copy(c.fw);
      t.hub=b.hubs[i];
      t.squad=b.teams[i];
      for(const c of t.squad)t.drafts[c.key]=copy(c.fw);
    }
    run().hubScale=b.hubScale;
    enemyTeam().seed=b.seed;preview();render();
  }
  function control(action){
    if(["sandbox","tournament"].includes(action)){check(!active(),"战斗中无法切换");$(action).click()}
    else if(action==="start"){check(prep(),"需处于部署阶段");begin()}
    else if(action==="finish"){check(active(),"没有进行中的战斗");fastFinish()}
    else if(action==="replay"){check(run().phase==="result","需要本场战报");begin(true)}
    else if(action==="return"&&run().phase==="replay")finish(true);
    else if(action==="return"||action==="next"){
      check(run().phase==="result"&&((mode==="sandbox")===(action==="return")),"沙盒战后用 return，锦标赛用 next");$("launch").click();
    }else if(["pause","resume"].includes(action)){check(active(),"没有进行中的战斗");paused=action==="pause";carry=0;hud()}
    else throw Error("未知操作");
  }
  const assistant=Agent.mount({
    capture(){
      const r=run(),w=r.world,id=selectedId();
      if(!$("fieldError").hidden)throw Error("战场尚未正常渲染");
      // Read immediately after WebGL draw, before the browser discards the drawing buffer.
      Paint.draw(field,w,prep(),id,cam,liveInsets);
      const frame={mode,phase:r.phase,paused,seconds:w.time,tick:w.ticks,selected:id,name:w.units[id].m.name,
        report:prep()?null:r.reportFile||null,units:w.units.map(Harness.summary)};
      return Vision.battlefield(field,$("hud2d"),frame,liveInsets);
    },
    api,scene,battle,applyBattle,loadIntoPrep,playBattle,control,library:()=>copy(library),
    store(key,list){check(saveLibrary(key,list),"固件保存失败")},
    state:()=>{const w=run().world;return {mode,phase:run().phase,round:run().round,mirror:run().ghost,selected:selectedId(),report:prep()?null:run().reportFile||null,paused,tick:w?.ticks??0,time:w?.time??0,live:w?w.units.map(Harness.summary):[]}},
    unit(id){const u=run().world.units[id];check(u,"槽位不存在");const {m,...live}=u;return {config:battle().teams.flat()[id],live:copy(live)}},
    mirror(i){check(mode==="sandbox"&&prep()&&Number.isInteger(i)&&Atlas.ghosts[i],"仅沙盒部署可选镜像 0–4");run().ghost=i;preview();render()},
  });
  window.addEventListener("pagehide",persist);
  function frame(now){
    const dt=Math.max(0,(now-last)/1000);
    moveCamera(Math.min(.06,dt));
    easeCamera(now);
    if(active()&&!paused){
      carry+=Math.min(.12,dt)*speed;
      const w=run().world;
      while(carry>=Arena.step&&!w.done){Arena.tick(w);carry-=Arena.step}
      if(w.done)finish();else {scene();hud()}
    }
    if(sceneDirty&&run().world){
      sceneDirty=false;
      const fitDist=Paint.fitDistance(field,cam,liveInsets);
      $("zoomLabel").textContent=Math.round(fitDist/cam.dist*100)+"%";
      Paint.draw(field,run().world,prep(),selectedId(),cam,liveInsets);
    }
    last=now;requestAnimationFrame(frame);
  }
  window.addEventListener("resize",scene);
  const guideKey="aab.guide.dismissed";
  function openGuide(){
    const isDesktop=Boolean(window.forgeDesk);
    const dismissed=localStorage.getItem(guideKey)==="1";
    const en=typeof I18n!=="undefined"&&I18n.isEn();
    const gEn=en?I18n.GUIDE_EN:null;
    open("试玩指南 · 可编程智能体自走棋","PLAYTEST GUIDE",
      '<div class="stack">'+
        '<p class="guide-lead">'+(en?gEn.lead:'<strong>Agentic Auto-Battler</strong> 是一款面向<strong>智能体自主游玩</strong>的可编程 4v4 战术自走棋。你可以将编队调整、站位部署、机甲行为脚本与战后复盘交由 AI 推进，自己负责定战术方向与观看 3D 实机交战。')+'</p>'+
        '<div class="guide-grid">'+
          '<section class="guide-card"><h4>方式 1 · 配置 API 直接游玩</h4><p>'+(en?(isDesktop?gEn.opt1Desktop:gEn.opt1Web):('点击左上角 <strong>⌘ 战术助手 → 连接</strong>，填入你自己的模型 API（支持 OpenAI 兼容 / Responses / Gemini），即可让内置助手分析战报、改阵、编写战术固件并自动试跑。'+(isDesktop?'':'（网页直连需接口支持 CORS，密钥仅在当前页面生效。）')))+'</p></section>'+
          '<section class="guide-card"><h4>方式 2 · 外部 Agent 接管</h4><p>'+(en?(isDesktop?gEn.opt2Desktop:gEn.opt2Web):(isDesktop
            ?'当前已是桌面版：可在 <strong>⌘ 战术助手 → 连接</strong> 底部开启「本机外部接入」（<code>127.0.0.1</code> HTTP / MCP / CLI），让本机 Claude Code、Codex、Antigravity 等外部智能体直接操控战场与工作区。'
            :'如需用本机 <strong>Claude Code / Codex / Antigravity / MCP</strong> 等外部智能体直接操控沙盘与本地工作区，请<strong>下载桌面版</strong>并开启本机外部接入开关。'))+'</p></section>'+
        '</div>'+
        '<div class="guide-notice"><b>试玩预期提示：手动编程可玩性尚未验证</b><p>'+(en?gEn.notice:'当前试玩版重点验证 <strong>Agent 操作体验</strong>与 <strong>3D 观战复盘</strong>。右侧「机体工坊」中的手动规则 / 效用 / 向量编辑界面仍处于早期形态，纯手动编程的易用性与可玩性尚未验证，建议优先交给智能体进行编排与迭代。')+'</p></div>'+
        '<div class="guide-foot">'+
          '<label class="guide-check"><input type="checkbox" id="guideHide"'+(dismissed?' checked':'')+'><span>下次打开不再自动弹出</span></label>'+
          '<div class="actions">'+
            '<button class="minor" id="guideLang" data-no-i18n>'+(en?'中文':'English')+'</button>'+
            '<button class="button primary" id="guideApi">去配置 API</button>'+
            '<button class="button" id="guidePool">异步匹配池</button>'+
            '<button class="button" id="guideStart">进入沙盘</button>'+
          '</div>'+
        '</div>'+
      '</div>',
      "guide-dialog"
    );
    $("guideHide").onchange=e=>{
      try{if(e.target.checked)localStorage.setItem(guideKey,"1");else localStorage.removeItem(guideKey)}catch{}
    };
    $("guideLang").onclick=()=>{if(typeof I18n!=="undefined"){I18n.toggle();openGuide()}};
    $("guideApi").onclick=()=>{$("modal").close();assistant.openSettings()};
    $("guidePool").onclick=()=>{$("modal").close();$("matchPool").click()};
    $("guideStart").onclick=()=>$("modal").close();
  }
  if($("guide"))$("guide").onclick=openGuide;
  if($("langToggle")&&typeof I18n!=="undefined"){
    $("langToggle").onclick=()=>I18n.toggle();
    I18n.onChange(()=>{render();if($("modal").open&&$("modal").classList.contains("guide-dialog"))openGuide()});
    I18n.mount();
  }
  cam.dist=aim.dist=Paint.fitDistance(field,cam,liveInsets);
  render();requestAnimationFrame(frame);
  if(!new URLSearchParams(location.search).has("selfTest")&&localStorage.getItem(guideKey)!=="1"){
    requestAnimationFrame(()=>openGuide());
  }
})();
