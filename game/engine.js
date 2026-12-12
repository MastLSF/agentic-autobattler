"use strict";
const Arena = (() => {
  const W=2200,H=1800, step=1/60,limit=85;
  const deployZone={minX:420,maxX:940,minY:160,maxY:H-160};
  const cover=[];
  const spots=[[860,720],[720,420],[800,1220],[640,960]];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)), len=(x,y)=>Math.hypot(x,y);
  const dist=(a,b)=>len(a.x-b.x,a.y-b.y);
  const ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const rotate=(a,b,max)=>a+clamp(wrap(b-a),-max,max);
  function rectHit(x,y,dx,dy,b,pad=0){
    let a=0,z=1;
    for(const [start,delta,min,max] of [[x,dx,b.x-pad,b.x+b.w+pad],[y,dy,b.y-pad,b.y+b.h+pad]]){
      if(Math.abs(delta)<1e-8){if(start<min||start>max)return Infinity;continue}
      const t1=(min-start)/delta,t2=(max-start)/delta;
      a=Math.max(a,Math.min(t1,t2));z=Math.min(z,Math.max(t1,t2));if(a>z)return Infinity;
    }return a;
  }
  function circleTimes(x,y,dx,dy,u,r){
    const ox=x-u.x,oy=y-u.y,a=dx*dx+dy*dy,b=ox*dx+oy*dy,c=ox*ox+oy*oy-r*r,disc=b*b-a*c;
    if(a<1e-9||disc<0)return [];
    const s=Math.sqrt(disc);return [(-b-s)/a,(-b+s)/a].filter(t=>t>=0&&t<=1);
  }
  function clear(a,b){return !cover.some(o=>rectHit(a.x,a.y,b.x-a.x,b.y-a.y,o)<Infinity)}
  function config(key,side,i,preset=0){
    const [x,y]=spots[i];return {key,x:side?W-x:x,y,fw:Atlas.clone(Atlas.mechs[key].presets[preset])};
  }
  function create(teams,seed=417,hubs=[],hubScale=1){
    const world={hubScale,hubs:[0,1].map(side=>CommandAI.create(hubs[side],side)),boards:[Object.create(null),Object.create(null)],units:[],shots:[],shells:[],wells:[],fx:[],time:0,ticks:0,seed:seed>>>0,nextId:0,done:false,winner:-1,marks:[null,null],events:[],shrinkAnnounced:false};
    teams.forEach((team,side)=>team.forEach((cfg,i)=>{
      const m=Atlas.mechs[cfg.key],angle=side?Math.PI:0,max=m.hp;
      const shield=cfg.key==="anvil"?145:0;
      const r=m.dossier?.radius??(cfg.key==="anvil"?17:cfg.key==="vortex"?16:14);
      world.units.push({...Atlas.clone(cfg),id:side*4+i,side,m,max,hp:max,face:angle,gun:angle,r,
        vx:0,vy:0,drive:0,shield,shieldMax:shield,shieldDelay:0,stun:0,cd:0,skill:0,
        think:.04+i*.018,ms:0,ruleName:"待机",act:"HOLD",target:null,lead:.6,charge:0,charging:false,chargeHold:0,
        anchor:"mobile",setup:0,dash:null,pull:null,slow:0,buff:0,linkTarget:null,travel:0,sideStep:i%2?1:-1,pend:1,
        steerX:0,steerY:0,sprintLock:0,sprintMode:false,carReverse:false,lastChoice:"",steerDebug:null,utilityDebug:null,
        stateSince:0,mem:Object.create(null),order:null,program:null,steerIntent:[0,0],
        stats:{stationaryTicks:0,switches:0,peakMs:0,readyTicks:0,fired:0,idleTicks:0,rules:Object.create(null),states:Object.create(null),damage:0,taken:0,blocked:0,kills:0,thoughts:0,cpu:0,hits:0,shots:0,skills:0,peakBuff:0,buffSeconds:0}});
    }));
    CommandAI.tick(world);
    return world;
  }
  function effect(w,kind,x,y,x2,y2,t=.18,side=0){w.fx.push({kind,x,y,x2,y2,life:t,total:t,side})}
  function interrupt(u,duration){
    u.stun=Math.max(u.stun,duration);u.anchor="mobile";u.setup=0;u.charging=false;u.charge=0;u.chargeHold=0;u.dash=null;u.linkTarget=null;u.drive=u.vx=u.vy=0;u.think=0;
  }
  function zoneRadius(time){
    const s=Atlas.shrink;
    if(!s||time<s.start)return Infinity;
    const p=clamp((time-s.start)/s.duration,0,1);
    return s.startRadius-(s.startRadius-s.minRadius)*p;
  }
  function outsideZone(w,u){
    const r=zoneRadius(w.time);
    return Number.isFinite(r)&&len(u.x-W/2,u.y-H/2)>r;
  }
  function mortarDamage(centerDistance,bodyRadius,baseDamage=Atlas.mortarBlast.damage){
    const edgeDistance=Math.max(0,centerDistance-bodyRadius),{innerRadius,radius}=Atlas.mortarBlast;
    if(edgeDistance>=radius)return 0;
    return baseDamage*(edgeDistance<=innerRadius?1:(radius-edgeDistance)/(radius-innerRadius));
  }
  function hurt(w,a,u,damage,origin,flank=true){
    if(u.hp<=0)return;
    const back=flank&&Math.abs(wrap(ang(u,origin)-u.face))>Math.PI*.51;
    const mit=u.dash?.breach&&!back?.7:1;
    const amount=Math.min(u.hp,damage*mit*(back?1.4:1)*(back&&a.key==="blade"?1.3:1));
    if(back&&a&&a.key==="blade")a.skill=Math.max(0,a.skill-.9);
    w.onHit?.({source:a.id,target:u.id,damage:amount,back});
    u.hurtAgo=a.hitAgo=w.time;
    u.hp-=amount;u.stats.taken+=amount;a.stats.damage+=amount;a.stats.hits++;
    if(!u.hp){u.linkTarget=null;a.stats.kills++;effect(w,"wreck",u.x,u.y,0,0,.55,u.side);w.events.push({t:w.time,text:a.m.name+" 击毁 "+u.m.name})}
  }
  function intercept(w,owner,x,y,dx,dy,body=true){
    let t=Infinity,unit=null,kind="";
    function hit(n,k,u){if(n<t){t=n;kind=k;unit=u}}
    for(const o of cover)hit(rectHit(x,y,dx,dy,o),"cover",null);
    for(const u of w.units){
      if(u.side===owner.side||u.hp<=0)continue;
      if(u.shield>0){
        for(const n of circleTimes(x,y,dx,dy,u,u.r+11)){
          const normal=Math.atan2(y+dy*n-u.y,x+dx*n-u.x);
          if(Math.abs(wrap(normal-u.face))<1.15&&dx*Math.cos(normal)+dy*Math.sin(normal)<0)hit(n,"shield",u);
        }
      }
      if(body)for(const n of circleTimes(x,y,dx,dy,u,u.r))hit(n,"body",u);
    }
    return {t,unit,kind,x:x+dx*Math.min(t,1),y:y+dy*Math.min(t,1)};
  }
  function applyHit(w,a,h,damage,kind,from){
    if(!h.kind)return;
    effect(w,"impact",h.x,h.y,0,0,.16,a.side);
    if(h.kind==="shield"){
      w.onHit?.({source:a.id,target:h.unit.id,blocked:damage});
      h.unit.stats.blocked+=damage;h.unit.shield=Math.max(0,h.unit.shield-damage);h.unit.shieldDelay=2;return;
    }
    if(h.kind!=="body")return;
    hurt(w,a,h.unit,damage,from);
    if(kind==="hook"&&h.unit.hp>0&&a.hp>0){
      interrupt(h.unit,.64);h.unit.pull={id:a.id,left:.58};effect(w,"hook",a.x,a.y,h.unit.x,h.unit.y,.25,a.side);
    }
  }
  function applyUtilityCurve(x,curve){
    const c=clamp(x,0,1);
    if(curve==="urgent")return c*c;
    if(curve==="root")return Math.sqrt(c);
    if(curve==="invert")return 1-c;
    if(curve==="step")return c>=.5?1:0;
    return c;
  }
  function evalUtilityFactor(w,u,v,f){
    const lo=f.min??0,hi=f.max??800,span=Math.max(1,hi-lo);
    switch(f.factor){
      case "selfHpLow":return 1-u.hp/u.max;
      case "selfHpHigh":return u.hp/u.max;
      case "enemyHpLow":return v?1-v.hp/v.max:0;
      case "enemyDistNear":return v?1-clamp((dist(u,v)-lo)/span,0,1):0;
      case "enemyDistFar":return v?clamp((dist(u,v)-lo)/span,0,1):0;
      case "inRange":return v&&dist(u,v)<=u.m.range?1:0;
      case "clearShot":{if(!v)return 0;const h=intercept(w,u,u.x,u.y,v.x-u.x,v.y-u.y);return !h.kind||h.unit===v?1:0}
      case "skillReady":return u.skill<=0?1:0;
      case "inHazard":return hazard(w,u)?1:0;
      case "inLaser":return laser(w,u)?1:0;
      case "inGravity":return gravityHazard(w,u)?1:0;
      case "targetSpecial":return v&&(v.anchor!=="mobile"||v.charging)?1:0;
      case "targetShielded":return v&&v.shieldMax?v.shield/v.shieldMax:0;
      case "targetSpeed":return v?clamp(len(v.vx,v.vy)/260,0,1):0;
      case "targetBackExposed":return v?clamp((Math.abs(wrap(ang(v,u)-v.face))-Math.PI*.35)/(Math.PI*.65),0,1):0;
      case "targetBuffed":return v?clamp(Math.floor(v.buff||0)/8,0,1):0;
      case "selfBuffed":return clamp(Math.floor(u.buff||0)/8,0,1);
      case "chargeLevel":return u.charging?clamp(u.charge,0,1):0;
      case "isPlanted":return u.anchor==="planted"?1:0;
      case "allyTankNear":{
        const t=w.units.filter(x=>x!==u&&x.side===u.side&&x.hp>0&&["anvil","hook","vortex"].includes(x.key)).sort((a,b)=>dist(a,u)-dist(b,u))[0];
        return t?1-clamp((dist(u,t)-lo)/span,0,1):0;
      }
      case "allyLinkable":{
        const t=pickCarryAlly(w,u);
        return t?1-clamp((dist(u,t)-lo)/span,0,1):0;
      }
      case "allyCluster":return clamp(w.units.filter(x=>x!==u&&x.side===u.side&&x.hp>0&&dist(u,x)<=220).length/3,0,1);
      case "enemyCluster":return clamp(w.units.filter(x=>x.side!==u.side&&x.hp>0&&dist(u,x)<=260).length/4,0,1);
      case "isMarked":return v&&w.marks[u.side]?.id===v.id?1:0;
      case "outsideZone":return outsideZone(w,u)?1:0;
    }return 0;
  }
  function pickScored(w,u){
    const scorer=u.fw.utility?.targetScorer;
    if(!scorer?.length)return pick(w,u,"nearest");
    let best=null,bestScore=-Infinity;
    for(const v of w.units){
      if(v.side===u.side||v.hp<=0)continue;
      let sc=0;
      for(const f of scorer)sc+=applyUtilityCurve(evalUtilityFactor(w,u,v,f),f.curve)*f.weight;
      if(sc>bestScore){bestScore=sc;best=v}
    }
    return best;
  }
  function pick(w,u,selector){
    if(selector==="scored")return pickScored(w,u);
    let best=null,score=Infinity;
    for(const v of w.units){
      if(v.side===u.side||v.hp<=0)continue;
      const d=dist(u,v);let n=d;
      if(selector==="weak")n=v.hp/v.max*2400+d*.15;
      else if(selector==="rear")n=u.side?v.x:W-v.x;
      else if(selector==="fixed")n=d-(v.anchor!=="mobile"||v.charging?2600:0);
      else if(selector==="tank")n=d-(v.key==="anvil"||v.key==="hook"||v.key==="vortex"?2600:0);
      else if(selector==="ranged")n=d-(v.key==="rail"||v.key==="mortar"||v.key==="spider"||v.key==="beacon"?2600:0);
      else if(selector==="melee")n=d-(v.key==="blade"||v.key==="breach"||v.key==="hook"?2600:0);
      else if(selector==="fast")n=d-len(v.vx,v.vy)*10;
      else if(selector==="marked"&&w.marks[u.side]?.id===v.id)n-=3200;
      else if(selector.startsWith("mech_")&&v.key===selector.slice(5))n-=3200;
      if(n<score){score=n;best=v}
    }return best;
  }
  const carryPriority={spider:90,rail:85,mortar:80,breach:76,car:70,vortex:55,anvil:50,hook:48,blade:44,beacon:10};
  function pickCarryAlly(w,u,maxDist=420){
    const cur=u.linkTarget!=null?w.units[u.linkTarget]:null;
    if(cur&&cur.hp>0&&cur.side===u.side&&cur!==u&&dist(u,cur)<=460)return cur;
    const allies=w.units.filter(x=>x!==u&&x.side===u.side&&x.hp>0&&dist(u,x)<=maxDist);
    if(!allies.length)return null;
    allies.sort((a,b)=>((carryPriority[b.key]||40)+b.hp/b.max*15-dist(u,b)*.04)-((carryPriority[a.key]||40)+a.hp/a.max*15-dist(u,a)*.04));
    return allies[0];
  }
  function hazard(w,u){
    let soonest=null;
    for(const s of w.shells)if(s.side!==u.side&&dist(s,u)<s.radius+u.r&&(!soonest||s.left<soonest.left))soonest=s;
    return soonest;
  }
  function gravityHazard(w,u){return w.wells.find(g=>g.side!==u.side&&dist(g,u)<g.radius+u.r)}
  function laser(w,u){
    return w.units.some(v=>v.side!==u.side&&v.hp>0&&v.charging&&clear(v,u)&&dist(v,u)<v.m.range+20&&Math.abs(Math.sin(wrap(ang(v,u)-v.gun)))*dist(v,u)<38&&Math.cos(ang(v,u)-v.gun)>0);
  }
  function condition(w,u,v,c){
    const n=c.value;
    switch(c.type){
      case "near":return dist(u,v)<=n;case "far":return dist(u,v)>=n;
      case "hp":return u.hp/u.max*100<=n;case "enemyHP":return v.hp/v.max*100<=n;
      case "hazard":return !!hazard(w,u);case "laser":return laser(w,u);
      case "inGravity":return !!gravityHazard(w,u);
      case "linked":return u.key==="beacon"?(u.linkTarget!=null&&w.units[u.linkTarget]?.hp>0):w.units.some(x=>x.hp>0&&x.side===u.side&&x.linkTarget===u.id);
      case "buffed":return Math.floor(u.buff||0)>=n;
      case "clear":{const h=intercept(w,u,u.x,u.y,v.x-u.x,v.y-u.y);return !h.kind||h.unit===v}
      case "ready":return u.skill<=0;case "tanks":return w.units.filter(t=>t.side===u.side&&t.hp>0&&["anvil","hook","vortex"].includes(t.key)).length>=n;
      case "charge":return u.charging&&u.charge*100>=n;case "offArc":return Math.abs(wrap(ang(u,v)-u.gun))*180/Math.PI>=n;
      case "planted":return u.anchor==="planted";case "mobile":return u.anchor==="mobile";
      case "special":return v.anchor!=="mobile"||v.charging;case "speed":return len(v.vx,v.vy)>=n;
      case "outsideZone":return outsideZone(w,u);
    }return false;
  }
  function usesSteering(u){
    const s=u.fw.steering;
    if(!s)return false;
    if(u.act==="VECTOR_MOVE")return true;
    if(!s.override)return false;
    return !["IDLE","HOLD","PLANT_TURRET","UNPLANT_TURRET","EMERGENCY_BRAKE","ABORT_CHARGE","CHARGE_RAIL","RELEASE_RAIL"].includes(u.act);
  }
  function decide(w,u){
    // A mounted program is immutable during combat. Recompute when a new firmware is mounted.
    if(u.costFirmware!==u.fw){u.costFirmware=u.fw;u.memoryCost=Atlas.rawMemoryExtra(u.fw)}
    let extraMs=u.memoryCost,choice=null,target=null,utilAudit=null;
    const audit=w.onDecision?{t:w.time,id:u.id,baseMs:Atlas.latency.base+Atlas.applyScale(u.memoryCost),latencyScale:Atlas.latency.scale,branches:[]}:null;
    const receipt=CommandAI.receive(w,u);
    const ctx=Tactics.session(w,u,CommandAI.inbox(receipt));
    const scorerCost=u.fw.utility?.targetScorer?.length?u.fw.utility.targetScorer.reduce((n,f)=>n+Atlas.utilityFactors[f.factor][1],0)+10:0;
    let scorerPaid=false,scoredTarget=null;
    const pickWithCost=sel=>{
      if(sel==="scored"&&scorerCost){
        if(!scorerPaid){extraMs+=scorerCost;scoredTarget=pick(w,u,sel);scorerPaid=true}
        return scoredTarget;
      }
      return pick(w,u,sel);
    };
    function candidate(row){
      ctx.target(null);
      const v=row.plan?.aim!==undefined?ctx.enemy(row.plan.aim):pickWithCost(row.target);
      ctx.target(v);
      return v;
    }
    for(const r of u.fw.rules){
      extraMs+=Atlas.branch(r);const v=candidate(r);
      if(!v){
        audit?.branches.push({rule:r.name,matched:false,reason:"无有效敌方目标"});
        extraMs+=9;continue;
      }
      const row=audit?{rule:r.name,selector:r.target,target:v.id,distance:dist(u,v),selectionMs:Atlas.branch(r),checks:[]}:null;
      let yes=true;
      for(const c of r.conditions){
        const cost=Atlas.sensors[c.type][1],pass=condition(w,u,v,c);
        extraMs+=cost;
        if(row)row.checks.push({...c,pass,ms:cost});
        if(!pass){yes=false;break}
      }
      if(yes&&r.plan?.test!==undefined){
        yes=!!ctx.read(r.plan.test);
        row?.checks.push({test:r.plan.test,pass:yes});
      }
      if(row)audit.branches.push({...row,matched:yes,failureMs:yes?0:9});
      if(yes){choice=r;target=v;break}extraMs+=9;
    }
    u.utilityDebug=null;
    if(!choice&&u.fw.utility){
      const ut=u.fw.utility,scores=[];
      let bestScore=-Infinity;
      for(const a of ut.actions){
        extraMs+=Atlas.branch(a)-2;
        const v=candidate(a);
        if(!v){scores.push({name:a.name,gated:true,reason:"无有效敌方目标",score:null});continue}
        let pass=true;
        for(const c of a.conditions){
          extraMs+=Atlas.sensors[c.type][1];
          if(!condition(w,u,v,c)){pass=false;break}
        }
        if(pass&&a.plan?.test!==undefined)pass=!!ctx.read(a.plan.test);
        if(!pass){scores.push({name:a.name,action:a.action,target:v.id,score:null,gated:true});continue}
        let sc=a.base;
        const breakdown=[];
        for(const f of a.factors){
          extraMs+=Atlas.utilityFactors[f.factor][1];
          const raw=evalUtilityFactor(w,u,v,f),delta=applyUtilityCurve(raw,f.curve)*f.weight;
          sc+=delta;
          breakdown.push({factor:f.factor,val:Math.round(raw*100)/100,delta:Math.round(delta*10)/10});
        }
        if(a.plan?.bonus!==undefined){
          const value=ctx.read(a.plan.bonus),delta=Number.isFinite(value)?value:0;
          sc+=delta;breakdown.push({factor:"plan.bonus",val:value,delta});
        }
        const sticky=u.lastChoice===a.name?ut.inertia:0;
        sc+=sticky;
        const entry={name:a.name,action:a.action,target:v.id,score:Math.round(sc*10)/10,sticky,breakdown};
        scores.push(entry);
        if(sc>bestScore){bestScore=sc;choice=a;target=v}
      }
      scores.sort((a,b)=>(b.score??-1e9)-(a.score??-1e9));
      u.utilityDebug={winner:choice?.name||"",inertia:ut.inertia,scores:scores.slice(0,5)};
      utilAudit=u.utilityDebug;
    }
    const command=CommandAI.resolve(w,u,receipt,choice?.plan);
    const localTarget=target;
    if(command.aim!=null)target=w.units[command.aim];
    if(!target&&Object.keys(command).length)target=pick(w,u,"nearest");
    if(u.target!=null&&target&&u.target!==target.id)u.stats.switches++;
    u.act=choice?.action||(target?"HOLD":"IDLE");u.target=target?.id??null;u.lead=choice?.lead??0;
    u.ruleName=choice?.name||"等待分支";u.lastChoice=choice?.name||"";
    ctx.target(target);
    u.steerDebug=null;
    if(usesSteering(u)&&target&&choice?.plan?.move===undefined&&!("move" in command)){
      const s=u.fw.steering,active=[];
      for(const f of s.forces){
        let on=true;
        if(f.when?.length){
          for(const c of f.when){extraMs+=Atlas.sensors[c.type][1];if(!condition(w,u,target,c)){on=false;break}}
        }
        if(on&&f.plan?.test!==undefined)on=!!ctx.read(f.plan.test);
        if(!on)continue;
        const spec=Atlas.forceSources[f.source];
        extraMs+=f.mode==="all"?spec[2]:spec[1];
        if(f.source==="point"&&f.plan?.point!==undefined){
          const p=ctx.pos(ctx.read(f.plan.point));
          if(p)active.push({...f,point:[p.x,p.y]});
        }else active.push(f);
      }
      u.steerIntent=computeSteering(w,u,target,active);
    }
    ctx.target(localTarget);
    u.order=ctx.apply(choice?.plan);
    if(receipt){
      extraMs+=receipt.readCost;
      receipt.localTarget=localTarget?.id??null;
      receipt.readAt=w.time;
      if(command.skillAction){
        delete u.order.skillTarget;
        delete u.order.skillPoint;
      }
      delete command.aim;
      Object.assign(u.order,command);
    }
    u.skillAction=u.order.skillAction??u.act;
    extraMs+=ctx.cost;
    u.program=receipt||ctx.cost||Object.keys(u.mem).length||choice?.plan?{
      command:receipt,bindings:ctx.bindings,memory:{...u.mem},teamRead:ctx.team,teamAfter:{...w.boards[u.side]},
      order:u.order,rawCost:ctx.cost
    }:null;
    const ms=Atlas.latency.base+Atlas.applyScale(extraMs);
    u.ms=ms;u.think=ms/1000;
    u.stats.peakMs=Math.max(u.stats.peakMs,ms);
    u.stats.rules[u.ruleName]=(u.stats.rules[u.ruleName]||0)+1;
    if(audit)w.onDecision({...audit,target:u.target,program:u.program,utility:utilAudit,steer:u.steerDebug,action:u.act,lead:u.lead,rawExtraMs:extraMs,totalMs:ms});
    u.stats.thoughts++;u.stats.cpu+=ms;
    if(u.skillAction==="PLANT_TURRET"&&u.anchor==="mobile"){u.anchor="deploy";u.setup=.84}
    if(u.skillAction==="UNPLANT_TURRET"&&u.anchor==="planted"){u.anchor="pack";u.setup=.58}
    if(u.skillAction==="ABORT_CHARGE"){u.charging=false;u.charge=0;u.chargeHold=0}
  }
  function place(u,x,y){
    const border=u.r+7;let nx=clamp(x,border,W-border),ny=clamp(y,border,H-border);
    let blocked=nx!==x||ny!==y;
    for(const o of cover){
      if(nx>o.x-u.r&&nx<o.x+o.w+u.r&&ny>o.y-u.r&&ny<o.y+o.h+u.r){
        blocked=true;
        const faces=[[Math.abs(nx-o.x+u.r),o.x-u.r,ny],[Math.abs(nx-o.x-o.w-u.r),o.x+o.w+u.r,ny],
          [Math.abs(ny-o.y+u.r),nx,o.y-u.r],[Math.abs(ny-o.y-o.h-u.r),nx,o.y+o.h+u.r]];
        faces.sort((a,b)=>a[0]-b[0]);[,nx,ny]=faces[0];
      }
    }u.x=nx;u.y=ny;return blocked;
  }
  function route(u,goal){
    const o=cover.find(b=>rectHit(u.x,u.y,goal.x-u.x,goal.y-u.y,b,u.r+3)<Infinity);
    if(!o)return goal;
    const pad=u.r+9,corners=[[o.x-pad,o.y-pad],[o.x+o.w+pad,o.y-pad],[o.x-pad,o.y+o.h+pad],[o.x+o.w+pad,o.y+o.h+pad]].map(([x,y])=>({x,y}));
    const visible=corners.filter(c=>dist(u,c)>4&&rectHit(u.x,u.y,c.x-u.x,c.y-u.y,o,u.r)<Infinity===false);
    visible.sort((a,b)=>(dist(a,u)+dist(a,goal)+(rectHit(a.x,a.y,goal.x-a.x,goal.y-a.y,o,u.r)<Infinity?90:0))-(dist(b,u)+dist(b,goal)+(rectHit(b.x,b.y,goal.x-b.x,goal.y-b.y,o,u.r)<Infinity?90:0)));
    return visible[0]||goal;
  }
  function vectorToward(u,goal){const a=ang(u,route(u,goal));return [Math.cos(a),Math.sin(a)]}
  function pointToSeg(px,py,ax,ay,bx,by){
    const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
    const t=l2>1e-6?clamp(((px-ax)*dx+(py-ay)*dy)/l2,0,1):0;
    const cx=ax+dx*t,cy=ay+dy*t;
    return {x:cx,y:cy,d:len(px-cx,py-cy),nx:dx/(Math.sqrt(l2)||1),ny:dy/(Math.sqrt(l2)||1)};
  }
  function forceFalloff(d,minD,maxD,curve){
    if(maxD<=minD)return d<=maxD?1:0;
    if(d>maxD)return 0;
    const t=clamp(1-(Math.max(d,minD)-minD)/(maxD-minD),0,1);
    if(curve==="constant")return 1;
    if(curve==="urgent")return t*t;
    if(curve==="peak")return Math.sin(t*Math.PI);
    return t;
  }
  function sampleForce(w,u,v,f){
    const alive=w.units.filter(x=>x.hp>0),enemies=alive.filter(x=>x.side!==u.side),allies=alive.filter(x=>x.side===u.side&&x!==u);
    const pickList=list=>f.mode==="all"?list:list.slice().sort((a,b)=>dist(a,u)-dist(b,u)).slice(0,1);
    const items=[];
    switch(f.source){
      case "target":if(v)items.push({x:v.x,y:v.y});break;
      case "enemy":for(const e of pickList(enemies))items.push({x:e.x,y:e.y});break;
      case "ally":for(const a of pickList(allies))items.push({x:a.x,y:a.y});break;
      case "allyTank":for(const a of pickList(allies.filter(x=>["anvil","hook","vortex"].includes(x.key))))items.push({x:a.x,y:a.y});break;
      case "allyCarry":{
        const sorted=allies.slice().sort((a,b)=>(carryPriority[b.key]||40)-(carryPriority[a.key]||40)||dist(a,u)-dist(b,u));
        for(const a of (f.mode==="all"?sorted:sorted.slice(0,1)))items.push({x:a.x,y:a.y});
        break;
      }
      case "enemyTank":for(const e of pickList(enemies.filter(x=>["anvil","hook","vortex"].includes(x.key))))items.push({x:e.x,y:e.y});break;
      case "enemyRanged":for(const e of pickList(enemies.filter(x=>["rail","mortar","spider","beacon"].includes(x.key))))items.push({x:e.x,y:e.y});break;
      case "enemyMelee":for(const e of pickList(enemies.filter(x=>["blade","breach","hook"].includes(x.key))))items.push({x:e.x,y:e.y});break;
      case "enemyBeacon":for(const e of pickList(enemies.filter(x=>x.key==="beacon")))items.push({x:e.x,y:e.y});break;
      case "enemyFixed":for(const e of pickList(enemies.filter(x=>x.anchor!=="mobile"||x.charging)))items.push({x:e.x,y:e.y});break;
      case "mortarZone":for(const s of w.shells)if(s.side!==u.side)items.push({x:s.x,y:s.y,pad:s.radius+u.r});break;
      case "gravityZone":for(const g of w.wells)if(g.side!==u.side)items.push({x:g.x,y:g.y,pad:g.radius+u.r});break;
      case "railBeam":
        for(const e of enemies)if(e.charging){
          const seg=pointToSeg(u.x,u.y,e.x,e.y,e.x+Math.cos(e.gun)*e.m.range,e.y+Math.sin(e.gun)*e.m.range);
          items.push({x:seg.x,y:seg.y,line:true,lx:seg.nx,ly:seg.ny});
        }break;
      case "hookLine":
        for(const p of w.shots)if(p.kind==="hook"&&w.units[p.owner].side!==u.side){
          const spd=len(p.dx,p.dy)||1,seg=pointToSeg(u.x,u.y,p.x,p.y,p.x+p.dx/spd*p.left,p.y+p.dy/spd*p.left);
          items.push({x:seg.x,y:seg.y,line:true,lx:seg.nx,ly:seg.ny});
        }break;
      case "projectile":
        for(const p of w.shots)if(w.units[p.owner].side!==u.side){
          const spd=len(p.dx,p.dy)||1,look=Math.min(p.left,260);
          const seg=pointToSeg(u.x,u.y,p.x,p.y,p.x+p.dx/spd*look,p.y+p.dy/spd*look);
          if(seg.d<f.maxDist)items.push({x:seg.x,y:seg.y,line:true,lx:seg.nx,ly:seg.ny});
        }break;
      case "enemyFireArc":
        for(const e of enemies){
          const a=ang(e,u),d=dist(e,u);
          if(d<Math.min(e.m.range,f.maxDist)&&Math.abs(wrap(a-e.gun))<.42){
            const seg=pointToSeg(u.x,u.y,e.x,e.y,e.x+Math.cos(e.gun)*e.m.range,e.y+Math.sin(e.gun)*e.m.range);
            items.push({x:seg.x,y:seg.y,line:true,lx:seg.nx,ly:seg.ny});
          }
        }break;
      case "allyFireLine":
        for(const a of allies)if(a.charging||a.key==="hook"){
          const seg=pointToSeg(u.x,u.y,a.x,a.y,a.x+Math.cos(a.gun)*a.m.range,a.y+Math.sin(a.gun)*a.m.range);
          items.push({x:seg.x,y:seg.y,line:true,lx:seg.nx,ly:seg.ny});
        }break;
      case "arenaEdge":{
        const edges=[[0,u.y],[W,u.y],[u.x,0],[u.x,H]];
        for(const [ex,ey] of edges)if(len(u.x-ex,u.y-ey)<f.maxDist)items.push({x:ex,y:ey});
        break;
      }
      case "arenaCenter":items.push({x:W/2,y:H/2});break;
      case "allyShieldBehind":{
        const t=allies.filter(x=>x.key==="anvil"||x.key==="hook"||x.key==="vortex").sort((a,b)=>dist(a,u)-dist(b,u))[0];
        if(t&&v){const a=ang(v,t);items.push({x:clamp(t.x+Math.cos(a)*58,40,W-40),y:clamp(t.y+Math.sin(a)*58,40,H-40)})}
        break;
      }
      case "allyGuardLine":{
        const carry=allies.slice().sort((a,b)=>(carryPriority[b.key]||40)-(carryPriority[a.key]||40)||dist(a,u)-dist(b,u))[0];
        const threat=carry&&enemies.slice().sort((a,b)=>dist(a,carry)-dist(b,carry))[0];
        if(carry&&threat){
          const d=dist(carry,threat),stepDist=Math.min(d*.45,68),a=ang(carry,threat);
          items.push({x:clamp(carry.x+Math.cos(a)*stepDist,40,W-40),y:clamp(carry.y+Math.sin(a)*stepDist,40,H-40)});
        }
        break;
      }
      case "allyWell":for(const g of w.wells)if(g.side===u.side)items.push({x:g.x,y:g.y});break;
      case "targetBack":if(v)items.push({x:clamp(v.x-Math.cos(v.face)*56,40,W-40),y:clamp(v.y-Math.sin(v.face)*56,40,H-40)});break;
      case "point":if(f.point)items.push({x:f.point[0],y:f.point[1]});break;
    }
    const out=[];
    for(const it of items){
      const dx=it.x-u.x,dy=it.y-u.y,d=len(dx,dy);
      let vx=0,vy=0,mag=0,isDanger=false;
      if(f.kind==="band"){
        if(d>f.maxDist){mag=forceFalloff(d-f.maxDist,0,Math.max(260,f.maxDist),f.curve==="constant"?"constant":"linear");const n=d||1;vx=dx/n;vy=dy/n}
        else if(d<f.minDist){mag=forceFalloff(d,0,Math.max(1,f.minDist),f.curve);const n=d||1;vx=-dx/n;vy=-dy/n;isDanger=true}
      }else if(f.kind==="attract"){
        if(d>6){mag=forceFalloff(d,f.minDist,f.maxDist,f.curve);vx=dx/d;vy=dy/d}
      }else if(f.kind==="repel"){
        mag=forceFalloff(d,f.minDist,f.maxDist,f.curve);
        if(mag>0){
          const n=d>1e-3?d:1,ax=d>1e-3?-dx/n:Math.cos(u.face+Math.PI),ay=d>1e-3?-dy/n:Math.sin(u.face+Math.PI);
          vx=ax;vy=ay;isDanger=true;
        }
      }else if(f.kind==="orbit"){
        mag=forceFalloff(d,f.minDist,f.maxDist,f.curve);
        if(mag>0&&d>1e-3){
          const nx=dx/d,ny=dy/d;
          let sign=f.dir==="cw"?1:f.dir==="ccw"?-1:u.sideStep;
          if(f.dir==="auto"){
            const p1x=u.x-ny*sign*120,p1y=u.y+nx*sign*120;
            const p2x=u.x+ny*sign*120,p2y=u.y-nx*sign*120;
            const m1=Math.min(p1x,W-p1x,p1y,H-p1y),m2=Math.min(p2x,W-p2x,p2y,H-p2y);
            if(m2>m1+40)sign=-sign;
          }
          vx=-ny*sign;vy=nx*sign;
        }
      }else if(f.kind==="sidestep"){
        mag=forceFalloff(d,f.minDist,f.maxDist,f.curve);
        if(mag>0){
          if(it.line){
            const px=-it.ly,py=it.lx;
            const dot=(u.x-it.x)*px+(u.y-it.y)*py;
            const sign=Math.abs(dot)>2?Math.sign(dot):u.sideStep;
            vx=px*sign;vy=py*sign;isDanger=true;
          }else{
            const n=d>1e-3?d:1,sign=u.sideStep;
            vx=-dy/n*sign;vy=dx/n*sign;isDanger=true;
          }
        }
      }
      if(mag>1e-4)out.push({name:f.name,kind:f.kind,source:f.source,vx:vx*mag*f.weight,vy:vy*mag*f.weight,mag:mag*f.weight,isDanger,veto:f.veto&&mag>.12,dangerDir:isDanger&&!it.line?[dx/(d||1),dy/(d||1)]:null});
    }
    return out;
  }
  const COMPASS_N=16,COMPASS_DIRS=Array.from({length:COMPASS_N},(_,i)=>{const a=i*Math.PI*2/COMPASS_N;return [Math.cos(a),Math.sin(a)]});
  function computeSteering(w,u,v,active){
    const s=u.fw.steering;
    if(!s||!v){u.steerDebug=null;return [0,0]}
    const raw=[];
    for(const f of active)raw.push(...sampleForce(w,u,v,f));
    const anyVeto=raw.some(r=>r.veto);
    let rx=0,ry=0,compassScores=null;
    if(s.solver==="sum"){
      for(const r of raw){rx+=r.vx;ry+=r.vy}
    }else{
      const interest=new Float64Array(COMPASS_N),danger=new Float64Array(COMPASS_N),blocked=new Uint8Array(COMPASS_N);
      for(const r of raw){
        const rl=len(r.vx,r.vy);if(rl<1e-6)continue;
        const ux=r.vx/rl,uy=r.vy/rl;
        for(let k=0;k<COMPASS_N;k++){
          const [cx,cy]=COMPASS_DIRS[k];
          const align=cx*ux+cy*uy;
          if(r.isDanger){
            if(align>0)interest[k]+=align*rl*(r.veto?1.45:.85);
            const bad=r.dangerDir?(cx*r.dangerDir[0]+cy*r.dangerDir[1]):(-align);
            if(bad>0){
              danger[k]+=bad*rl;
              if(r.veto&&bad>.25)blocked[k]=1;
            }
          }else if(align>0)interest[k]+=align*rl;
        }
      }
      // Chassis physical alignment filter: wheeled & tracked vehicles prefer forward/reverse arcs, never side-spin
      const isWheeled=u.m.frame==="轮式",isTracked=u.m.frame==="履带",fx=Math.cos(u.face),fy=Math.sin(u.face),driveSign=Math.abs(u.drive)>20?Math.sign(u.drive):0;
      const net=new Float64Array(COMPASS_N);
      let best=-Infinity,bestIdx=-1;
      for(let k=0;k<COMPASS_N;k++){
        const [cx,cy]=COMPASS_DIRS[k];
        let val=blocked[k]?-1e6:interest[k]-danger[k]*1.15;
        if((isWheeled||isTracked)&&!blocked[k]){
          const axisAlign=Math.abs(cx*fx+cy*fy);
          const wheelFactor=isWheeled?(.15+.85*axisAlign*axisAlign):(.45+.55*axisAlign*axisAlign);
          val=val>0?val*wheelFactor:val;
          if(isWheeled&&driveSign&&(cx*fx*driveSign+cy*fy*driveSign)>.45)val+=.25;
        }
        net[k]=val;
        if(val>best){best=val;bestIdx=k}
      }
      if(bestIdx>=0&&best>1e-6&&raw.length){
        const prev=(bestIdx+COMPASS_N-1)%COMPASS_N,next=(bestIdx+1)%COMPASS_N;
        const w0=Math.max(0,net[bestIdx])+1e-3,wL=Math.max(0,net[prev]),wR=Math.max(0,net[next]);
        rx=COMPASS_DIRS[bestIdx][0]*w0+COMPASS_DIRS[prev][0]*wL*.55+COMPASS_DIRS[next][0]*wR*.55;
        ry=COMPASS_DIRS[bestIdx][1]*w0+COMPASS_DIRS[prev][1]*wL*.55+COMPASS_DIRS[next][1]*wR*.55;
      }
      compassScores=Array.from(net,x=>x<-1e5?-1:Math.round(x*100)/100);
    }
    const mag=len(rx,ry);
    let nx=0,ny=0;
    if(mag>1e-8&&mag>=s.deadzone){nx=rx/mag;ny=ry/mag}
    // Smooth steering direction; hard veto threats bypass smoothing for instant dodge
    const alpha=anyVeto||(!nx&&!ny)?1:(1-s.smooth);
    u.steerX=u.steerX*(1-alpha)+nx*alpha;
    u.steerY=u.steerY*(1-alpha)+ny*alpha;
    const fl=len(u.steerX,u.steerY);
    const out=fl>1e-8&&fl>=s.deadzone*.5?[u.steerX/fl,u.steerY/fl]:[0,0];
    // Aggregate top vectors by force name for crisp UI & replay inspection
    const grouped=new Map();
    for(const r of raw){
      const prev=grouped.get(r.name)||{name:r.name,kind:r.kind,vx:0,vy:0,veto:false};
      prev.vx+=r.vx;prev.vy+=r.vy;prev.veto=prev.veto||r.veto;grouped.set(r.name,prev);
    }
    const vectors=[...grouped.values()].map(g=>({...g,vx:Math.round(g.vx*100)/100,vy:Math.round(g.vy*100)/100,mag:Math.round(len(g.vx,g.vy)*100)/100}))
      .sort((a,b)=>b.mag-a.mag).slice(0,6);
    u.steerDebug={solver:s.solver,veto:anyVeto,fx:Math.round(out[0]*100)/100,fy:Math.round(out[1]*100)/100,vectors,compass:compassScores};
    return out;
  }
  function intent(w,u,v){
    if(u.order&&"move" in u.order){
      const p=u.order.move;
      return p&&dist(u,p)>8?vectorToward(u,p):[0,0];
    }
    if(usesSteering(u))return u.steerIntent;
    u.steerDebug=null;
    const a=ang(u,v),d=dist(u,v),x=Math.cos(a),y=Math.sin(a),range=u.m.range;
    switch(u.act){
      case "IDLE":case "HOLD":case "PLANT_TURRET":case "UNPLANT_TURRET":case "EMERGENCY_BRAKE":case "ABORT_CHARGE":return [0,0];
      case "CHARGE_RAIL":case "RELEASE_RAIL":return [0,0];
      case "BACKPEDAL_FACE":case "RETREAT_SPRINT":return [-x,-y];
      case "EVADE":{const h=hazard(w,u);const dir=h&&dist(h,u)>2?ang(h,u):a+u.sideStep*Math.PI/2;return [Math.cos(dir),Math.sin(dir)]}
      case "STRAFE":return [-y*u.sideStep,x*u.sideStep];
      case "KITE_BACK":case "MARK_TARGET":case "LINK_ALLY":
        if(u.m.minRange&&d<u.m.minRange+25)return [-x,-y];
        if(!clear(u,v)||d>range*.88)return vectorToward(u,v);
        if(d<range*.55)return [-x,-y];return [-y*u.sideStep*.66,x*u.sideStep*.66];
      case "FOLLOW_TANK":{
        const tank=w.units.filter(t=>t!==u&&t.side===u.side&&t.hp>0&&["anvil","hook","vortex"].includes(t.key)).sort((l,r)=>dist(l,u)-dist(r,u))[0];
        if(tank&&dist(tank,v)>110){const g={x:tank.x-x*33,y:tank.y-y*33+u.sideStep*24};if(dist(u,g)>16)return vectorToward(u,g);return [0,0]}
        break;
      }
      case "FLANK":{
        const g={x:v.x-Math.cos(v.face)*44,y:v.y-Math.sin(v.face)*44};
        if(d>115){g.x-=y*u.sideStep*70;g.y+=x*u.sideStep*70}
        if(dist(u,g)>10)return vectorToward(u,g);return [0,0];
      }
    }
    const stop= u.key==="breach"?62:range*.74;
    return d>stop||!clear(u,v)?vectorToward(u,v):[0,0];
  }
  function motion(w,u,v,dt){
    if(u.pull){const a=w.units[u.pull.id],d=dist(u,a);if(a.hp<=0||d<39||u.pull.left<=0){u.pull=null;return}
      const f=Math.min(620*dt,d-36)/d;const hit=place(u,u.x+(a.x-u.x)*f,u.y+(a.y-u.y)*f);u.pull.left-=dt;if(hit)u.pull=null;return}
    if(u.stun>0||!v)return;
    if(u.dash){const dash=u.dash,hit=place(u,u.x+dash.dx*dt,u.y+dash.dy*dt);
      if(dash.slam){const contact=w.units.find(t=>t.side!==u.side&&t.hp>0&&dist(t,u)<u.r+t.r+7);
        if(contact){hurt(w,u,contact,34,u);interrupt(contact,.76);effect(w,"slam",u.x,u.y,0,0,.3,u.side);u.dash=null;return}}
      dash.left-=dt;
      if(dash.left<=0||hit){
        if(dash.breach)u.cd=0;
        u.dash=null;
      }
      return}
    const [ix,iy]=intent(w,u,v),n=len(ix,iy),moveAngle=n?Math.atan2(iy,ix):u.face;
    const speed=u.m.speed*(1-(u.slow||0)),turn=u.m.turn;
    if(u.m.frame==="轮式"){
      // Probe forward/backward clearance against arena walls & cover so car never wedges itself
      const blockedAlong=(angle,probe)=>{
        const tx=u.x+Math.cos(angle)*probe,ty=u.y+Math.sin(angle)*probe,pad=u.r+18;
        if(tx<pad||tx>W-pad||ty<pad||ty>H-pad)return true;
        return cover.some(o=>rectHit(u.x,u.y,tx-u.x,ty-u.y,o,u.r+12)<Infinity);
      };
      const frontBlocked=blockedAlong(u.face,165),backBlocked=blockedAlong(u.face+Math.PI,165);
      let sign=1,desired=moveAngle,gas=n?speed:0;
      if(u.act==="PENDULUM_DRIVE"&&!Object.hasOwn(u.order||{},"move")){
        const projection=(v.x-u.x)*Math.cos(u.face)+(v.y-u.y)*Math.sin(u.face);
        // Flip direction cleanly before hitting a wall or cover ahead/behind
        if(u.pend===1&&frontBlocked&&!backBlocked)u.pend=-1;
        else if(u.pend===-1&&backBlocked&&!frontBlocked)u.pend=1;
        else if(u.pend===1&&projection<190&&!backBlocked)u.pend=-1;
        else if(u.pend===-1&&projection>540&&!frontBlocked)u.pend=1;
        sign=u.pend;gas=speed;
        // Sweep a clean flank line near target's Y so car stays inside gun range across the wide arena
        let laneY=clamp(v.y+u.sideStep*150,150,H-150);
        if(frontBlocked&&backBlocked){
          laneY=u.y<H/2?H-180:180;
        }
        const yErr=clamp((laneY-u.y)/280,-0.48,0.48);
        desired=u.side?Math.PI-yErr*sign:yErr*sign;
      }else if(usesSteering(u)){
        // Hysteresis gear selector prevents wheeled car from oscillating at forward/reverse boundary
        const align=n?Math.cos(moveAngle-u.face):1;
        if(!u.carReverse&&align<-.52)u.carReverse=true;
        else if(u.carReverse&&align>.35)u.carReverse=false;
        sign=u.carReverse?-1:1;
        desired=u.carReverse?moveAngle+Math.PI:moveAngle;
        if(sign===1&&frontBlocked&&!backBlocked){u.carReverse=true;sign=-1;desired=u.face}
        else if(sign===-1&&backBlocked&&!frontBlocked){u.carReverse=false;sign=1;desired=u.face}
      }else{
        if(n&&Math.cos(moveAngle-u.face)<-.35){sign=-1;desired=moveAngle+Math.PI}
        if(sign===1&&frontBlocked&&!backBlocked){sign=-1;desired=u.face}
        else if(sign===-1&&backBlocked&&!frontBlocked){sign=1;desired=u.face}
      }
      if(u.act==="EMERGENCY_BRAKE")gas=0;
      const accel=u.act==="EMERGENCY_BRAKE"?500:175;
      u.drive+=clamp(sign*gas-u.drive,-accel*dt,accel*dt);
      if(!n&&u.order?.face!=null)desired=Number.isFinite(u.order.face)?u.order.face:ang(u,u.order.face);
      const turnFloor=.26;
      u.face=rotate(u.face,desired,turn*(turnFloor+(1-turnFloor)*Math.abs(u.drive)/speed)*dt);
      const crash=place(u,u.x+Math.cos(u.face)*u.drive*dt,u.y+Math.sin(u.face)*u.drive*dt);
      if(crash&&Math.abs(u.drive)>65){
        const bounceDir=-Math.sign(u.drive)||1;
        u.stun=Math.max(u.stun,.22);
        u.drive=bounceDir*65;
        u.pend=bounceDir;
        place(u,u.x+Math.cos(u.face)*bounceDir*8,u.y+Math.sin(u.face)*bounceDir*8);
        effect(w,"slam",u.x,u.y,0,0,.22,u.side);
      }
      return;
    }
    if(u.m.frame==="履带"){
      let desired=u.face,sign=1;
      if(n){
        const align=Math.cos(moveAngle-u.face);
        if(!u.carReverse&&align<-.35)u.carReverse=true;
        else if(u.carReverse&&align>.25)u.carReverse=false;
        sign=u.carReverse?-1:1;
        desired=u.carReverse?moveAngle+Math.PI:moveAngle;
      }else if(u.order?.face!=null){
        desired=Number.isFinite(u.order.face)?u.order.face:ang(u,u.order.face);
      }
      u.face=rotate(u.face,desired,turn*dt);
      if(n){
        const axial=Math.cos(moveAngle-u.face);
        const factor=axial*axial;
        const dir=axial>=0?1:-1;
        place(u,u.x+Math.cos(u.face)*dir*speed*factor*dt,u.y+Math.sin(u.face)*dir*speed*factor*dt);
      }
      return;
    }
    const aimPt=u.lead>0?{x:v.x+v.vx*u.lead,y:v.y+v.vy*u.lead}:v;
    let facing=ang(u,aimPt);
    if(usesSteering(u)){
      u.sprintLock=Math.max(0,u.sprintLock-dt);
      const mode=u.fw.steering.facing;
      if(mode==="move"&&n)facing=moveAngle;
      else if(mode==="auto"&&n){
        const wantSprint=dist(u,v)>u.m.range*1.05||(u.steerDebug?.veto&&dist(u,v)>140);
        if(wantSprint!==u.sprintMode&&u.sprintLock<=0){u.sprintMode=wantSprint;u.sprintLock=.45}
        if(u.sprintMode)facing=moveAngle;
      }
    }else if(u.act==="RETREAT_SPRINT"||u.act==="EVADE"||((u.act==="ADVANCE"||u.act==="FLANK")&&n&&dist(u,v)>80))facing=moveAngle;
    if(u.key==="rail"&&u.skillAction==="CHARGE_RAIL")facing=ang(u,aimPt);
    if(u.order?.face!=null)facing=Number.isFinite(u.order.face)?u.order.face:ang(u,u.order.face);
    u.face=rotate(u.face,facing,turn*(u.charging?(u.charge<.5?.35:.013):1)*dt);
    if(u.anchor!=="mobile"||u.charging)return;
    const factor=u.m.frame==="六足"?1:.6+.4*Math.max(0,Math.cos(moveAngle-u.face))**2;
    place(u,u.x+ix*speed*factor*dt,u.y+iy*speed*factor*dt);
  }
  function shoot(w,u,a,speed,dmg,range,kind){
    w.shots.push({id:w.nextId++,x:u.x+Math.cos(a)*(u.r-2),y:u.y+Math.sin(a)*(u.r-2),dx:Math.cos(a)*speed,dy:Math.sin(a)*speed,left:range,owner:u.id,kind,dmg});u.stats.shots++;u.shotAgo=w.time;
  }
  function rail(w,u,power){
    const dx=Math.cos(u.gun)*u.m.range,dy=Math.sin(u.gun)*u.m.range,h=intercept(w,u,u.x,u.y,dx,dy);
    effect(w,"rail",u.x,u.y,h.x,h.y,.23,u.side);u.stats.shots++;u.shotAgo=w.time;
    const stacks=Math.floor(u.buff||0),dmg=(7+105*power**1.7)*(1+.055*stacks);
    applyHit(w,u,h,dmg,"rail",u);
    u.charging=false;u.charge=0;u.chargeHold=0;u.cd=u.m.reload/(1+.015*stacks);
  }
  function weapons(w,u,v,dt){
    if(!v||u.stun>0||u.pull||u.act==="IDLE")return;
    const aimPt=u.lead>0?{x:v.x+v.vx*u.lead,y:v.y+v.vy*u.lead}:v;
    const a=ang(u,aimPt),d=dist(u,v),m=u.m;
    const stacks=Math.floor(u.buff||0),buffDmg=1+.055*stacks,buffCd=1/(1+.015*stacks);
    if(u.key==="rail"){u.gun=u.face;
      if(u.skillAction==="CHARGE_RAIL"&&!u.charging&&u.cd<=0&&d<=m.range&&Math.abs(wrap(a-u.gun))<.065){u.charging=true;u.chargeHold=0;u.stats.skills++}
      if(u.charging){
        u.charge=Math.min(1,u.charge+dt/1.64);
        if(u.charge>=1)u.chargeHold+=dt;
        if(u.skillAction==="RELEASE_RAIL"){rail(w,u,u.charge);return}
        if(u.chargeHold>=1.2){u.charging=false;u.charge=0;u.chargeHold=0;u.cd=1;effect(w,"overheat",u.x,u.y,0,0,.32,u.side)}
        return;
      }
    }else if(u.key==="car"||u.key==="spider"||u.key==="mortar"||u.key==="vortex"||u.key==="beacon"){
      const turretRate=u.key==="car"?6.6:u.key==="beacon"?4.6:u.key==="vortex"?4.4:4.2;
      u.gun=rotate(u.gun,a,turretRate*dt);
    }else u.gun=u.face;
    const aligned=Math.abs(wrap(a-u.gun))<(u.key==="blade"||u.key==="hook"?.95:.24);
    if(u.key==="beacon"&&u.skillAction==="LINK_ALLY"){
      let ally=null;
      if("skillTarget" in (u.order||{})){
        const t=w.units[u.order.skillTarget];
        if(t&&t.hp>0&&t.side===u.side&&t!==u)ally=t;
      }else ally=pickCarryAlly(w,u,420);
      if(ally&&dist(u,ally)<=(ally.id===u.linkTarget?460:420)){
        if(u.linkTarget!==ally.id){u.linkTarget=ally.id;u.stats.skills++;u.skillAgo=w.time}
      }
    }
    const rawSkill="skillTarget" in (u.order||{})?w.units[u.order.skillTarget] : v;
    const skill=rawSkill&&rawSkill.side!==u.side?rawSkill:null;
    if(u.skill<=0&&skill?.hp>0){
      const sa=ang(u,{x:skill.x+skill.vx*u.lead,y:skill.y+skill.vy*u.lead}),sd=dist(u,skill);
      if(u.skillAction==="MARK_TARGET"){w.marks[u.side]={id:skill.id,left:5};u.skill=6;u.stats.skills++;u.skillAgo=w.time}
      if(u.skillAction==="GRAPPLE_HOOK"&&sd<=500&&Math.abs(wrap(sa-u.gun))<.16){shoot(w,u,u.gun,600,19*buffDmg,500,"hook");u.skill=5.5;u.stats.skills++;u.skillAgo=w.time}
      if(u.skillAction==="DASH_SLAM"&&Math.abs(wrap(sa-u.gun))<.24&&sd<205){u.dash={dx:Math.cos(sa)*460,dy:Math.sin(sa)*460,left:.41,slam:true};u.skill=5;u.stats.skills++;u.skillAgo=w.time}
      if(u.skillAction==="BREACH_BOOST"){
        const point=u.order?.skillPoint;
        const dir=point?ang(u,point):sa;
        u.dash={dx:Math.cos(dir)*420,dy:Math.sin(dir)*420,left:.3,breach:true};
        u.skill=5.5;u.stats.skills++;u.skillAgo=w.time;
        effect(w,"boost",u.x,u.y,u.x+u.dash.dx*.3,u.y+u.dash.dy*.3,.25,u.side);
      }
      if(u.skillAction==="GRAVITY_WELL"){
        const point=u.order?.skillPoint||{x:clamp(skill.x+skill.vx*u.lead,0,W),y:clamp(skill.y+skill.vy*u.lead,0,H)};
        if(dist(u,point)<=380){
          w.wells.push({id:w.nextId++,x:clamp(point.x,0,W),y:clamp(point.y,0,H),ox:u.x,oy:u.y,side:u.side,owner:u.id,delay:.45,left:1.6,radius:135,active:false,dmg:14*buffDmg});
          u.skill=7.5;u.stats.skills++;u.skillAgo=w.time;
        }
      }
      if(u.skillAction==="PHASE_DASH"){
        const danger=hazard(w,u),escape=danger||u.hp/u.max<=.30;
        const point=u.order?.skillPoint;
        const dir=point?ang(u,point):danger?(dist(u,danger)>1?ang(danger,u):sa+Math.PI/2):escape?sa+Math.PI:sa;
        u.dash={dx:Math.cos(dir)*560,dy:Math.sin(dir)*560,left:point?clamp(dist(u,point)/560,.05,.36):escape?.32:Math.min(.36,Math.max(.05,(sd-30)/560))};
        u.skill=4.8;u.stats.skills++;u.skillAgo=w.time;effect(w,"phase",u.x,u.y,u.x+u.dash.dx*u.dash.left,u.y+u.dash.dy*u.dash.left,.24,u.side);
      }
    }
    if(u.cd>0||d>m.range||(m.minRange&&d<m.minRange)||!aligned||u.skillAction==="ABORT_CHARGE"||u.skillAction==="CHARGE_RAIL")return;
    if(u.key==="mortar"){
      const lead=u.lead??.4,tx=clamp(v.x+v.vx*lead,0,W),ty=clamp(v.y+v.vy*lead,0,H);
      if(Math.hypot(tx-u.x,ty-u.y)<m.minRange)return;
    }
    u.stats.readyTicks++;
    if(u.order?.fire===false)return;
    u.stats.fired++;
    u.cd=m.reload*buffCd;
    switch(u.key){
      case "anvil":shoot(w,u,u.gun,405,17*buffDmg,m.range,"bolt");break;
      case "spider":{
        const fixed=u.anchor==="planted";
        for(const offset of [-.028,.028])shoot(w,u,u.gun+offset,470,(fixed?10:6)*buffDmg,m.range,"twin");
        u.cd*= (fixed?.62:1);break;
      }
      case "breach":for(let i=0;i<6;i++)shoot(w,u,u.gun+(i-2.5)*.092,465,9*buffDmg,m.range,"pellet");break;
      case "rail":rail(w,u,0);break;
      case "mortar":{
        const {delay,innerRadius,radius,damage}=Atlas.mortarBlast,lead=u.lead??.4;
        w.shells.push({x:clamp(v.x+v.vx*lead,0,W),y:clamp(v.y+v.vy*lead,0,H),ox:u.x,oy:u.y,side:u.side,owner:u.id,left:delay,totalDelay:delay,innerRadius,radius,dmg:damage*buffDmg});u.stats.shots++;u.shotAgo=w.time;
        break;
      }
      case "car":shoot(w,u,u.gun,520,10*buffDmg,m.range,"bolt");break;
      case "vortex":shoot(w,u,u.gun,430,15*buffDmg,m.range,"pulse");break;
      case "beacon":shoot(w,u,u.gun,470,12*buffDmg,m.range,"beam");break;
      case "blade":case "hook":{
        const h=intercept(w,u,u.x,u.y,Math.cos(a)*m.range,Math.sin(a)*m.range);
        effect(w,"slash",u.x,u.y,v.x,v.y,.13,u.side);u.stats.shots++;u.shotAgo=w.time;
        applyHit(w,u,h,(u.key==="hook"?25:11)*buffDmg,u.key==="blade"?"blade":"punch",u);break;
      }
    }
  }
  function tick(w,dt=step){
    if(w.done)return;
    w.ticks++;w.time=w.ticks*dt;
    for(const u of w.units)u.slow=0;
    for(let i=0;i<2;i++)if(w.marks[i]&&(w.marks[i].left-=dt)<=0)w.marks[i]=null;
    w.wells=w.wells.filter(g=>{
      if(!g.active){
        g.delay-=dt;
        if(g.delay>1e-7)return true;
        g.active=true;
        effect(w,"gravity",g.x,g.y,g.radius,0,.35,g.side);
        for(const u of w.units)if(u.hp>0&&u.side!==g.side&&dist(u,g)<g.radius+u.r)hurt(w,w.units[g.owner],u,g.dmg??14,g,false);
      }
      g.left-=dt;
      if(g.left<=1e-7)return false;
      for(const u of w.units){
        if(u.hp<=0||u.side===g.side)continue;
        const d=dist(u,g);
        if(d<g.radius+u.r){
          u.slow=Math.max(u.slow,.35);
          if(d>18&&u.anchor==="mobile"&&!u.charging&&!u.pull){
            const pull=Math.min(135*dt,d-16);
            place(u,u.x+(g.x-u.x)/d*pull,u.y+(g.y-u.y)/d*pull);
          }
        }
      }
      return true;
    });
    const linkedIds=new Set();
    for(const u of w.units){
      if(u.linkTarget==null)continue;
      const ally=w.units[u.linkTarget];
      if(u.hp<=0||u.stun>0||!ally||ally.hp<=0||ally.side!==u.side||dist(u,ally)>460){u.linkTarget=null;continue}
      linkedIds.add(ally.id);
    }
    for(const u of w.units){
      if(u.hp<=0){u.buff=0;continue}
      if(linkedIds.has(u.id)){
        u.buff=Math.min(8,u.buff+dt);
        u.stats.buffSeconds+=dt;
        u.stats.peakBuff=Math.max(u.stats.peakBuff,Math.floor(u.buff));
      }else if(u.buff>0){
        u.buff=Math.max(0,u.buff-2*dt);
      }
    }
    CommandAI.tick(w);
    const old=w.units.map(u=>[u.x,u.y]);
    // Alternate initiative each tick. The seed also fixes the first side to update.
    const order=(w.ticks+w.seed)%2?w.units:w.units.slice().reverse();
    for(const u of order){
      if(u.hp<=0)continue;
      for(const k of ["cd","skill","stun","shieldDelay","think"])u[k]=Math.max(0,u[k]-dt);
      if(!u.shieldDelay)u.shield=Math.min(u.shieldMax,u.shield+dt*11);
      if(u.setup>0){u.setup=Math.max(0,u.setup-dt);if(!u.setup)u.anchor=u.anchor==="deploy"?"planted":"mobile"}
      if(!u.think&&!u.stun&&!u.pull)decide(w,u);
      const v=w.units[u.target];motion(w,u,v?.hp>0?v:u.order?.move?{...u.order.move,vx:0,vy:0}:null,dt);
      if(v?.hp>0)weapons(w,u,v,dt);
      const state=typeof u.mem.state==="object"?JSON.stringify(u.mem.state):String(u.mem.state??"默认");
      u.stats.states[state]=(u.stats.states[state]||0)+1;
      if(u.act==="IDLE")u.stats.idleTicks++;
    }
    for(let i=0;i<w.units.length;i++){
      const u=w.units[i];if(u.hp<=0)continue;
      for(let j=i+1;j<w.units.length;j++){
        const v=w.units[j];if(v.hp<=0)continue;
        const d=dist(u,v),gap=u.r+v.r-d;if(gap<=0)continue;
        const nx=d?(v.x-u.x)/d:1,ny=d?(v.y-u.y)/d:0;
        const movable=t=>t.anchor==="mobile"&&!t.charging;
        const f=movable(u)?(movable(v)?.5:1):0;
        if(f)place(u,u.x-nx*gap*f,u.y-ny*gap*f);
        if(movable(v))place(v,v.x+nx*gap*(1-f),v.y+ny*gap*(1-f));
      }
    }
    for(const u of w.units){
      u.vx=(u.x-old[u.id][0])/dt;u.vy=(u.y-old[u.id][1])/dt;
      const speed=len(u.vx,u.vy);
      u.travel+=speed*dt;
      if(u.hp>0&&speed<1)u.stats.stationaryTicks++;
    }
    w.shots=w.shots.filter(p=>{
      const speed=len(p.dx,p.dy),time=Math.min(dt,p.left/speed),dx=p.dx*time,dy=p.dy*time,owner=w.units[p.owner];
      const h=intercept(w,owner,p.x,p.y,dx,dy);if(h.kind){applyHit(w,owner,h,p.dmg,p.kind,{x:p.x-p.dx*.1,y:p.y-p.dy*.1});return false}
      p.x+=dx;p.y+=dy;p.left-=speed*time;return p.left>.01&&p.x>0&&p.x<W&&p.y>0&&p.y<H;
    });
    w.shells=w.shells.filter(s=>{s.left-=dt;if(s.left>1e-7)return true;
      effect(w,"burst",s.x,s.y,s.radius,0,.35,s.side);
      const base=Atlas.mortarBlast.damage;
      for(const u of w.units){
        if(u.hp<=0||u.side===s.side)continue;
        const falloff=mortarDamage(dist(u,s),u.r,base);
        if(falloff>0)hurt(w,w.units[s.owner],u,(s.dmg??base)*(falloff/base),s,false);
      }
      return false;
    });
    const zr=zoneRadius(w.time);
    if(Number.isFinite(zr)){
      if(!w.shrinkAnnounced){w.shrinkAnnounced=true;w.events.push({t:w.time,text:"终局安全区开始收缩"})}
      for(const u of w.units){
        if(u.hp<=0||len(u.x-W/2,u.y-H/2)<=zr)continue;
        const dmg=Math.min(u.hp,u.max*Atlas.shrink.dpsRatio*dt);
        u.hp-=dmg;u.stats.taken+=dmg;u.hurtAgo=w.time;
        if(u.hp<=0){u.linkTarget=null;effect(w,"wreck",u.x,u.y,0,0,.55,u.side);w.events.push({t:w.time,text:"安全区收缩击毁 "+u.m.name})}
      }
    }
    w.fx=w.fx.filter(f=>(f.life-=dt)>0);
    const scores=[0,1].map(side=>w.units.filter(u=>u.side===side).reduce((n,u)=>n+u.hp/u.max,0));
    if(!scores[0]||!scores[1]||w.time>=limit){w.done=true;w.winner=Math.abs(scores[0]-scores[1])<1e-6?-1:scores[0]>scores[1]?0:1}
  }
  return {W,H,deployZone,cover,spots,config,create,tick,step,limit,dist,ang,clamp,rectHit,intercept,hazard,gravityHazard,laser,zoneRadius,mortarDamage,decide,place};
})();
