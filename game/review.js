"use strict";
// Replays use private worlds. Both panes and model tools read identical fixed-step frames.
const Review=(()=>{
  const {assert,io,stamp}=Harness, names={program:"战术状态 / 指令",target:"目标",action:"动作",hit:"命中 / 拦截",end:"结束时间"};
  const seconds=t=>+(t*Arena.step).toFixed(6), clock=t=>seconds(t).toFixed(3)+" 秒";
  const valid=f=>typeof f==="string"&&/^(reports|teams)\/[^/\\]+\.json$/.test(f);
  const read=async f=>JSON.parse(await io.read(f));
  function timeline(b){
    const w=Arena.create(b.teams,b.seed,b.hubs,b.hubScale),frames=[];
    let hits=[];
    w.onHit=e=>hits.push(e);
    for(;;){
      frames.push({units:w.units.map(Harness.summary),hits,hubs:w.hubs.map(h=>h?{pending:h.pending,current:h.current}:null)});
      if(w.done)return frames;
      hits=[];Arena.tick(w);
    }
  }
  function differences(a,b,filter){
    const first={},same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    const add=(kind,tick,id,left,right)=>{first[kind]??={kind,tick,seconds:seconds(tick),id,left,right}};
    for(let t=0;t<Math.min(a.length,b.length);t++){
      const l=a[t],r=b[t];
      for(const u of l.units){
        if(filter!=null&&filter!==u.id)continue;
        const v=r.units[u.id];
        const orders=[u,v].map(unit=>unit.program?{command:unit.program.command,memory:unit.program.memory,order:unit.program.order,team:unit.program.teamAfter}:null);
        if(!same(...orders))add("program",t,u.id,...orders);
        for(const k of ["target","action"]){
          const x=u.hp>0?u[k]:null,y=v.hp>0?v[k]:null;
          if(x!==y)add(k,t,u.id,x,y);
        }
      }
      if(!first.hit){
        const events=f=>f.hits.filter(e=>filter==null||[e.source,e.target].includes(filter))
          .slice().sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)));
        const x=events(l),y=events(r);
        if(!same(x,y)){
          const i=Array.from({length:Math.max(x.length,y.length)},(_,i)=>i).find(i=>!same(x[i],y[i]));
          add("hit",t,filter??(x[i]||y[i]).source,x,y);
        }
      }
    }
    if(a.length!==b.length)add("end",Math.min(a.length,b.length)-1,filter??0,seconds(a.length-1),seconds(b.length-1));
    return Object.values(first).sort((x,y)=>x.tick-y.tick);
  }
  function mount({game,el,button,error,show}){
    const $=id=>document.getElementById(id),pinFile="plans/review.json";
    let pending=null,pins=[],tracks=[],focus=null,filter=null,playing=0;
    function stop(){
      cancelAnimationFrame(playing);playing=0;$("rvPlay").textContent="同步播放";
    }
    function play(){
      if(playing){stop();return}
      const end=+$("rvTime").max,start=focus.tick===end?0:focus.tick,now=performance.now();
      $("rvPlay").textContent="暂停";
      function frame(time){
        const t=Math.min(end,start+Math.floor(Math.max(0,time-now)/1000/Arena.step));
        if(t!==focus.tick)seek(t,focus.id,true);
        if(t>=end)stop();else playing=requestAnimationFrame(frame);
      }
      playing=requestAnimationFrame(frame);
    }
    const dialog=el("dialog");dialog.id="review";
    dialog.innerHTML=`<div class="dialog-top"><h2>共同复盘</h2><button id="rvClose" class="minor">关闭</button></div>
      <div class="rvBody"><div class="rvPair"><label>A · 基准<select id="rvA"></select></label><label>B · 对照（可选）<select id="rvB"></select></label></div>
      <div class="agentBar"><button id="rvLoad" class="button primary">打开复盘</button><span id="rvStatus" role="status"></span></div>
      <div id="rvStage" hidden><div class="agentBar"><label>查找首次分歧 <select id="rvScope"><option value="">全部槽位</option></select></label><span id="rvDiff"></span></div>
      <div id="rvMaps" class="rvPair"></div><input type="range" min="0" step="1" id="rvTime" aria-label="共同时间轴">
      <div class="agentBar" id="rvSteps"></div><div class="agentBar"><label>关注 <select id="rvSlot"></select></label><button id="rvAttach" class="button primary">带这一帧去对话</button></div>
      <div class="agentBar"><input id="rvNote" maxlength="240" placeholder="还想弄清什么？下次从这里继续"><button class="minor" id="rvPin">钉住实验</button></div></div>
      <h3>未完实验</h3><div id="rvPins"></div></div>`;
    document.body.append(dialog);
    const status=t=>$("rvStatus").textContent=t;
    const guard=fn=>async()=>{try{await fn()}catch(e){status(e.message)}};
    const action=(t,fn)=>{const b=el("button",t,"minor");b.onclick=guard(fn);return b};
    const label=f=>clock(f.tick)+" · "+f.id+" 号槽"+(f.other?" · 双局":"");
    async function load(file){
      assert(valid(file),"请选择战报或编队 JSON");
      const data=await read(file),battle=Harness.validate(data.battle);
      const title=[data.engine&&data.engine!==Harness.versions.engine?"旧版 "+data.engine+" · 按当前引擎重演":"",data.label,Number.isInteger(data.mirror)?Atlas.ghosts[data.mirror]?.[0]:"",data.winner==null?"编队推演":(["我方胜","敌方胜"][data.winner]||"平局")].filter(Boolean).join(" · ");
      return {file,title,seed:battle.seed,frames:timeline(battle)};
    }
    function at(track,t){return track.frames[Math.min(t,track.frames.length-1)]}
    function reference(list,tick,id,note="",scope=null){
      assert(Number.isInteger(id)&&id>=0&&id<8,"槽位应为 0–7");
      assert(Number.isInteger(tick)&&tick>=0&&list.some(x=>tick<x.frames.length),"时间超出对局范围");
      return {file:list[0].file,other:list[1]?.file,tick,seconds:seconds(tick),id,scope,note:String(note).slice(0,240),
        frames:list.map(x=>({seed:x.seed,ended:tick>=x.frames.length-1,unit:at(x,tick).units[id],hits:at(x,tick).hits}))};
    }
    async function tool(c){
      const a=await load(c.file);
      if(c.tool==="point"){
        const list=c.other?[a,await load(c.other)]:[a];
        return {focus:reference(list,Math.round(c.seconds/Arena.step),c.id,c.note)};
      }
      assert(c.id==null||Number.isInteger(c.id)&&c.id>=0&&c.id<8,"槽位应为 0–7");
      const b=await load(c.other),first=differences(a.frames,b.frames,c.id),d=first[0];
      return {first,seeds:[a.seed,b.seed],focus:reference([a,b],d?.tick??0,d?.id??c.id??0,c.note,c.id??null)};
    }
    function attach(f){
      pending=f;const box=$("reviewPending");box.replaceChildren();
      if(f)box.append(button("↗ "+label(f),()=>open(f)),button("移除",()=>attach(null)));
    }
    async function here(){
      const s=game.state(),tick=s.tick,id=s.selected;
      let file=s.report;
      if(!file){
        const battle=game.battle();
        file="teams/现场-"+stamp()+".json";
        await io.write(file,JSON.stringify({battle,kind:"现场",phase:s.phase}));
      }
      attach({file,tick,id,seconds:seconds(tick),phase:s.phase,unit:s.live[id]});
      $("ask").focus();
    }
    function cards(node,m){
      const f=m.focus||m.result?.focus;if(!f)return;
      if(m.result?.first)node.append(el("div",m.result.first.map(d=>names[d.kind]+" "+clock(d.tick)).join(" · ")||"未发现所查分歧"));
      if(f.note)node.append(el("div",f.note));
      node.append(button("定位 · "+label(f),()=>open(f)));
    }
    function pinsUI(){
      const box=$("rvPins");box.replaceChildren();
      $("reviewOpen").textContent="共同复盘"+(pins.length?" · "+pins.length:"");
      if(!pins.length)box.append(el("small","钉住一个问题，保留时刻、槽位和两边的配置引用。"));
      for(const p of pins){
        const row=el("div",null,"agentBar");
        row.append(action(p.note+" · "+label(p),()=>open(p)),action("取消置顶",()=>store(pins.filter(x=>x!==p))));
        box.append(row);
      }
    }
    async function store(next){
      await io.write(pinFile,JSON.stringify(next,null,2));pins=next;pinsUI();
    }
    async function init(files){
      if(files.includes(pinFile)){const data=await read(pinFile);assert(Array.isArray(data),"复盘记录格式错误");pins=data}
      pinsUI();
    }
    async function open(f){
      stop();
      const files=(await Harness.listRecent(valid)).map(x=>x.name);
      for(const [id,sel] of [["rvA",f?.file],["rvB",f?.other]]){
        const box=$(id);box.replaceChildren();
        if(id==="rvB")box.add(new Option("仅查看 A",""));
        for(const file of files){
          const title=file.replace(/^(reports|teams)\//,(_,dir)=>dir==="reports"?"战报 · ":"编队 · ").replace(/\.json$/,"")
            .replace(/(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/,(_,d,h,m,s,ms)=>new Date(d+"T"+h+":"+m+":"+s+"."+ms+"Z").toLocaleString());
          box.add(new Option(title,file));
        }
        if(sel)box.value=sel;
      }
      $("rvStage").hidden=true;status(files.length?"按当前引擎重演，不改变场上部署。":"先试跑一局，或用「看这里」记录现场。");
      if(!dialog.open)dialog.showModal();
      if(f)await display(f);
    }
    async function display(f){
      stop();
      const list=await Promise.all([f.file,f.other].filter(Boolean).map(load));
      assert(list.length&&f.file,"请选择 A");
      tracks=list;filter=f.scope??null;
      $("rvTime").max=Math.max(...list.map(x=>x.frames.length))-1;
      for(const id of ["rvSlot","rvScope"]){
        const box=$(id);box.replaceChildren();
        if(id==="rvScope")box.add(new Option("全部槽位",""));
        for(const u of at(list[0],0).units)box.add(new Option(u.id+" · "+Atlas.mechs[u.key].name,u.id));
      }
      $("rvScope").value=filter??"";$("rvNote").value=f.note||"";
      $("rvStage").hidden=false;
      status(list.map((x,i)=>"AB"[i]+" 种子 "+x.seed).join("   ")+" · 按当前引擎重演");
      const d=diff();
      seek(f.tick??d?.tick??0,f.id??d?.id??0);
    }
    function diff(){
      const box=$("rvDiff");box.replaceChildren();$("rvScope").parentElement.hidden=tracks.length<2;
      if(tracks.length<2)return;
      const first=differences(tracks[0].frames,tracks[1].frames,filter);
      if(!first.length)box.textContent="未发现目标、动作、命中或结束时间差异";
      for(const d of first)box.append(action(names[d.kind]+" "+clock(d.tick),()=>seek(d.tick,d.id)));
      return first[0];
    }
    function map(track,i,t,id){
      const box=el("section"),{units,hits,hubs}=at(track,t),u=units[id],canvas=el("canvas");
      canvas.width=880;canvas.height=720;
      const c=canvas.getContext("2d");c.scale(.4,.4);
      c.fillStyle="#19221f";c.fillRect(0,0,Arena.W,Arena.H);
      c.strokeStyle="#34413b";c.lineWidth=3;
      for(let x=0;x<Arena.W;x+=200)for(let y=0;y<Arena.H;y+=200)c.strokeRect(x,y,200,200);
      const zr=Arena.zoneRadius?Arena.zoneRadius(t*Arena.step):Infinity;
      if(Number.isFinite(zr)){
        c.save();c.strokeStyle="#ff6b57";c.lineWidth=10;c.setLineDash([30,18]);
        c.beginPath();c.arc(Arena.W/2,Arena.H/2,zr,0,Math.PI*2);c.stroke();c.restore();
      }
      const target=units[u.target];
      if(target&&u.hp>0){c.strokeStyle="#ffe595";c.lineWidth=6;c.setLineDash([28,16]);c.beginPath();c.moveTo(u.x,u.y);c.lineTo(target.x,target.y);c.stroke();c.setLineDash([])}
      for(const v of units){
        if(v.hp>0&&v.linkTarget!=null){
          const ally=units[v.linkTarget];
          if(ally&&ally.hp>0){
            c.strokeStyle="#ffd96e";c.lineWidth=8+(ally.buff||0)*2;c.beginPath();c.moveTo(v.x,v.y);c.lineTo(ally.x,ally.y);c.stroke();
          }
        }
      }
      if(u.hp>0&&u.steer){
        const arrow=(vx,vy,lenPx,col,w)=>{
          const m=Math.hypot(vx,vy);if(m<1e-3)return;
          const x2=u.x+vx/m*lenPx,y2=u.y+vy/m*lenPx,a=Math.atan2(vy,vx);
          c.save();c.strokeStyle=col;c.fillStyle=col;c.lineWidth=w;
          c.beginPath();c.moveTo(u.x,u.y);c.lineTo(x2,y2);c.stroke();
          c.beginPath();c.moveTo(x2,y2);c.lineTo(x2-Math.cos(a-.45)*26,y2-Math.sin(a-.45)*26);c.lineTo(x2-Math.cos(a+.45)*26,y2-Math.sin(a+.45)*26);c.closePath();c.fill();c.restore();
        };
        for(const v of u.steer.vectors||[]){
          const col=v.veto||v.kind==="sidestep"?"#ffb84d":v.kind==="orbit"?"#5ed8ff":v.kind==="repel"?"#ff6b6b":"#5ef0a8";
          arrow(v.vx,v.vy,Math.min(260,80+Math.hypot(v.vx,v.vy)*65),col,7);
        }
        arrow(u.steer.fx,u.steer.fy,220,"#fff8dc",11);
      }
      for(const v of [...units.filter(x=>x.id!==id),u]){
        c.save();c.translate(v.x,v.y);c.globalAlpha=v.hp>0?1:.45;
        c.fillStyle=v.id<4?"#72dfcf":"#ffab77";c.strokeStyle=v.id===id?"#fff6bc":"#101916";c.lineWidth=v.id===id?13:5;
        c.beginPath();c.arc(0,0,58,0,Math.PI*2);c.fill();c.stroke();
        c.save();c.rotate(v.face);c.fillRect(59,-9,42,18);c.restore();
        c.fillStyle="#14211f";c.font="bold 78px sans-serif";c.textAlign="center";c.fillText(v.id,0,27);c.restore();
      }
      canvas.onclick=e=>{
        const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*Arena.W/r.width,y=(e.clientY-r.top)*Arena.H/r.height;
        const dist=v=>Math.hypot(v.x-x,v.y-y),v=units.slice().sort((a,b)=>dist(a)-dist(b))[0];
        if(dist(v)<140)seek(t,v.id);
      };
      box.append(el("strong","AB"[i]+" · "+track.title+" · "+Atlas.mechs[u.key].name+(t>=track.frames.length-1?" · 已结束，停在 "+clock(track.frames.length-1):"")),canvas,
        el("div",u.hp>0?"装甲 "+u.hp+(u.buff?" · 增幅 ×"+u.buff:"")+(u.slow?" · 减速":"")+" · 目标 "+(u.target??"无")+" · "+u.ms+" ms":"已离场"),
        el("div",u.hp>0?(u.rule||"等待决策")+" · "+(Atlas.actions[u.action]||u.action||"—"):""));
      const hub=hubs[id>>2];
      if(hub){
        const details=el("details"),pending=hub.pending;
        details.append(el("summary","中枢计算中 · "+pending.rule+" · "+pending.ms+" ms"),
          el("pre",JSON.stringify({计算中:pending,上次送达:hub.current},null,2),"plan-lines"));
        box.append(details);
      }
      if(u.program){
        const receipt=u.program.command;
        if(receipt){
          const labels={aim:"选敌",move:"移动",face:"朝向",fire:"普攻",skill:"技能"};
          const accepted=receipt.accepted.map(k=>labels[k]).join("、");
          const rejected=Object.entries(receipt.rejected).map(([k,v])=>labels[k]+" · "+v).join("，");
          box.append(el("div","中枢 #"+receipt.cycle+" "+receipt.rule+" · "+(receipt.expired?"读取时已过期":accepted||"本机执行")+(rejected?" · "+rejected:"")),
            el("small","采样 "+receipt.sampled.toFixed(3)+" → 送达 "+receipt.delivered.toFixed(3)+" → 读取 "+receipt.readAt.toFixed(3)+" · 到期 "+receipt.until.toFixed(3)+" 秒"));
        }
        const details=el("details");
        details.append(el("summary","战术程序 · "+(u.program.memory.state??"查看绑定与记忆")),el("pre",JSON.stringify(u.program,null,2),"plan-lines"));
        box.append(details);
      }
      if(u.hp>0&&u.utility?.scores?.length){
        box.append(el("small","效用评分："+u.utility.scores.slice(0,4).map(s=>(s.name===u.utility.winner?"★":"")+s.name+"("+(s.gated?"未满":s.score)+")").join(" · ")));
      }
      if(u.hp>0&&u.steer?.vectors?.length){
        box.append(el("small","向量力("+u.steer.solver+")："+u.steer.vectors.slice(0,4).map(v=>v.name+" "+v.mag).join(" · ")));
      }
      if(t<track.frames.length)for(const h of hits)box.append(el("small",h.source+" → "+h.target+" · "+(h.blocked!=null?"拦截 "+h.blocked:"伤害 "+Math.round(h.damage))));
      return box;
    }
    function seek(t,id,auto=false){
      if(!auto)stop();
      t=Math.max(0,Math.min(+$("rvTime").max,t));
      focus=reference(tracks,t,id,"",filter);
      $("rvSlot").value=id;$("rvTime").value=t;
      $("rvClock").textContent=clock(t)+" · 第 "+t+" 帧";
      $("rvMaps").replaceChildren(...tracks.map((x,i)=>map(x,i,t,id)));
    }
    const current=()=>({...focus,note:$("rvNote").value.trim()});
    $("rvSteps").append(el("strong"));$("rvSteps").firstChild.id="rvClock";
    const toggle=el("button","同步播放","minor");toggle.id="rvPlay";toggle.onclick=play;$("rvSteps").append(toggle);
    dialog.onclose=()=>{stop();tracks=[];$("rvMaps").replaceChildren()};
    for(const [title,dt] of [["−0.5 秒",-30],["上一帧",-1],["下一帧",1],["+0.5 秒",30]])
      $("rvSteps").append(action(title,()=>seek(focus.tick+dt,focus.id)));
    $("rvClose").onclick=()=>dialog.close();
    $("rvLoad").onclick=guard(()=>display({file:$("rvA").value,other:$("rvB").value}));
    for(const id of ["rvA","rvB"])$(id).onchange=()=>{stop();$("rvStage").hidden=true};
    $("rvSlot").onchange=e=>seek(focus.tick,+e.target.value);
    $("rvTime").oninput=e=>seek(+e.target.value,focus.id);
    $("rvScope").onchange=e=>{filter=e.target.value===""?null:+e.target.value;const d=diff();seek(d?.tick??focus.tick,d?.id??filter??focus.id)};
    $("rvAttach").onclick=()=>{stop();attach(current());dialog.close();show("talk");$("ask").focus()};
    $("rvPin").onclick=guard(async()=>{
      stop();const p=current();assert(p.note,"写一句下次想继续的问题");
      await store([p,...pins.filter(x=>JSON.stringify(x)!==JSON.stringify(p))]);status("已钉住，下次打开共同复盘即可继续。");
    });
    $("reviewHere").onclick=()=>here().catch(error);
    $("reviewOpen").onclick=()=>open(pending).catch(error);
    return {init,tool,cards,open,pending:()=>pending,clear:()=>attach(null),pins:()=>pins.slice(0,6)};
  }
  return {mount,timeline,differences};
})();
