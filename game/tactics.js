"use strict";
// Expressions carry only JSON values. A unit reference is {id}, a point is {x,y}.
// Reads resolve live units at decision time. Writes commit together after selection.
const Tactics=(()=>{
  const arity={
    assign:1,assigned:2,select:4,first:1,at:2,count:1,exists:1,not:1,and:2,or:2,if:3,otherwise:2,
    eq:2,ne:2,lt:2,le:2,gt:2,ge:2,add:2,sub:2,mul:2,div:2,min:2,max:2,
    clear:2,distance:2,closing:2,bearing:2,angle:2,eta:3,point:2,predict:2,mid:2,offset:4,between:3,position:1
  };
  const fields="id slot key side x y vx vy hp max ratio shield shieldMax cd skill charge charging anchor stun range minRange speed face gun marked target hazard hazardLeft laser slow inGravity gravityLeft outsideZone buffStacks linkTarget linkedBy stateAge hurtAgo hitAgo shotAgo skillAgo left delay totalLeft active radius".split(" ");
  const roots=["self","target","it","time","remaining","zoneRadius","allyWell","enemyWell","mem","team","command"];
  const nameOK=k=>/^[\p{L}_][\p{L}\p{N}_]{0,31}$/u.test(k)&&!Object.hasOwn(Object.prototype,k);
  function check(ok,message){if(!ok)throw Error("战术程序 · "+message)}
  function entries(obj,path){
    check(obj&&typeof obj==="object"&&!Array.isArray(obj),path+" 需要对象");
    const list=Object.entries(obj);
    check(list.length<=32,path+" 最多 32 项");
    for(const [k] of list)check(nameOK(k),path+" 名称无效 "+k);
    return list;
  }
  function referenceCost(root,parts){
    const hazardCost=(parts.includes("hazard")||parts.includes("hazardLeft"))?24:0;
    const gravityCost=(parts.includes("inGravity")||parts.includes("gravityLeft")||root==="allyWell"||root==="enemyWell")?12:0;
    return (root==="team"||root==="command"?6:1)+hazardCost+gravityCost+(parts.includes("laser")?27:0);
  }
  const operationCost=op=>op==="select"?16:op==="clear"?25:2;
  function inspect(fw,central=false){
    const known=new Set(roots);
    let nodes=0,maxCost=0;
    function visit(e,path,inside=false,depth=0){
      check(++nodes<=512&&depth<=16,path+" 表达式太复杂");
      if(Array.isArray(e)){
        const [op,...args]=e;
        check(Object.hasOwn(arity,op)&&args.length===arity[op],path+" 运算或参数数量错误 "+op);
        if(op==="assign")check(central&&!inside&&path.startsWith("bindings."),path+" 联合分配仅限中枢绑定且不可嵌套查询");
        if(op==="select"){
          check(!inside&&["ally","enemy","all","team"].includes(args[0])&&["asc","desc"].includes(args[3]),path+" 查询需要范围、条件、排序值和 asc/desc，禁止嵌套查询");
        }
        maxCost+=operationCost(op)*(inside?8:1);
        args.forEach((a,i)=>visit(a,path+"."+op+i,inside||op==="select"||op==="assign",depth+1));
        return;
      }
      check(e===null||typeof e==="boolean"||Number.isFinite(e)||(typeof e==="string"&&e.length<=64),path+" 需要常量、引用或表达式");
      if(typeof e!=="string"||!e.startsWith("$"))return;
      const [root,...parts]=e.slice(1).split(".");
      check(known.has(root)&&(root!=="it"||inside),path+" 未定义 "+e);
      if(root==="mem"||root==="team"||root==="command")check(nameOK(parts.shift()||""),path+" 缺少变量名");
      check(root!=="target"||!path.startsWith("bindings."),path+" 绑定阶段尚未选敌");
      check(parts.every(k=>fields.includes(k)),path+" 未知属性 "+e);
      maxCost+=referenceCost(root,parts)*(inside?8:1);
    }
    for(const [k,e] of entries(fw.bindings??{},"bindings")){
      check(!known.has(k),"重复名称 "+k);
      visit(e,"bindings."+k);
      known.add(k);
    }
    function plan(row,allowed){
      if(row.plan===undefined)return;
      for(const [k,e] of entries(row.plan,row.name)){
        const path=row.name+"."+k;
        if(k==="local"&&allowed.includes("aim")){CommandAI.local(e);continue}
        check(allowed.includes(k),path+" 未支持");
        if(k==="skillAction")check(typeof e==="string"&&!e.startsWith("$"),path+" 需要技能动作 ID");
        if(k==="set"||k==="share"){
          for(const [key,value] of entries(e,path)){
            visit(value,path+"."+key);
            maxCost+=k==="share"?12:4;
          }
        }else visit(e,path);
      }
    }
    const commands=["aim","test","move","face","fire","skillTarget","skillAction","skillPoint","set","share","ttl"];
    for(const r of fw.rules)plan(r,commands);
    for(const a of fw.utility?.actions||[])plan(a,[...commands,"bonus"]);
    for(const f of fw.steering?.forces||[])plan(f,f.source==="point"?["test","point"]:["test"]);
    return {nodes,maxCost};
  }
  const finite=Number.isFinite;
  const point=(x,y)=>finite(x)&&finite(y)?{x,y}:null;
  const first=v=>Array.isArray(v)?v[0]??null:v;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function session(w,u,command={}){
    const board=w.boards[u.side],team=Object.create(null);
    for(const [key,item] of Object.entries(board)){
      if(item.until<=w.time)delete board[key];
      else team[key]=item.value;
    }
    const wellInfo=side=>{
      const list=(w.wells||[]).filter(g=>g.side===side).sort((a,b)=>(b.active?1:0)-(a.active?1:0)||(a.active?a.left:a.delay)-(b.active?b.left:b.delay));
      const g=list[0];
      if(!g)return null;
      const delay=g.active?0:Math.max(0,g.delay), left=Math.max(0,g.left);
      return {x:g.x,y:g.y,active:!!g.active,delay,left,totalLeft:delay+left,radius:g.radius};
    };
    const zr=Arena.zoneRadius?Arena.zoneRadius(w.time):Infinity;
    const vars=Object.assign(Object.create(null),{self:u.id==null?null:{id:u.id},command,target:null,time:w.time,remaining:Arena.limit-w.time,zoneRadius:Number.isFinite(zr)?zr:9999,allyWell:wellInfo(u.side),enemyWell:wellInfo(1-u.side),mem:u.mem,team});
    const ctx={cost:0,bindings:{},team};
    function unit(value){
      const v=w.units[first(value)?.id];
      return v?.hp>0?v:null;
    }
    function pos(value){
      const v=unit(value)||first(value);
      return point(v?.x,v?.y);
    }
    function field(value,k){
      const v=unit(value);
      if(!v)return first(value)?.[k]??null;
      switch(k){
        case "ratio":return v.hp/v.max;
        case "range":return v.m.range;
        case "minRange":return v.m.minRange??0;
        case "speed":return Math.hypot(v.vx,v.vy);
        case "slot":return v.id%4;
        case "marked":return w.marks[u.side]?.id===v.id;
        case "target":return w.units[v.target]?.hp>0?{id:v.target}:null;
        case "hazard":return !!Arena.hazard(w,v);
        case "hazardLeft":{const h=Arena.hazard(w,v);return h?Math.max(0,h.left):0}
        case "laser":return Arena.laser(w,v);
        case "slow":return v.slow??0;
        case "inGravity":return !!(Arena.gravityHazard&&Arena.gravityHazard(w,v));
        case "gravityLeft":{const g=Arena.gravityHazard&&Arena.gravityHazard(w,v);return g?(g.active?Math.max(0,g.left):Math.max(0,g.delay)+Math.max(0,g.left)):0}
        case "outsideZone":{const r=Arena.zoneRadius?Arena.zoneRadius(w.time):Infinity;return Number.isFinite(r)&&Math.hypot(v.x-Arena.W/2,v.y-Arena.H/2)>r}
        case "buffStacks":return Math.floor(v.buff||0);
        case "linkTarget":return v.linkTarget!=null&&w.units[v.linkTarget]?.hp>0?{id:v.linkTarget}:null;
        case "linkedBy":{
          const src=w.units.find(x=>x.hp>0&&x.side===v.side&&x.linkTarget===v.id);
          return src?{id:src.id}:null;
        }
        case "stateAge":return w.time-v.stateSince;
        case "hurtAgo":case "hitAgo":case "shotAgo":case "skillAgo":return v[k]==null?null:w.time-v[k];
        default:return v[k]??null;
      }
    }
    // At most four units per side. Prefer covering more slots, then maximize total score.
    function assign(score){
      const allies=w.units.filter(v=>v.hp>0&&v.side===u.side);
      const enemies=w.units.filter(v=>v.hp>0&&v.side!==u.side);
      const previousSelf=vars.self;
      const pairs=allies.map(ally=>{
        vars.self={id:ally.id};
        return enemies.map(enemy=>{
          vars.it={id:enemy.id};
          return read(score);
        });
      });
      vars.self=previousSelf;
      vars.it=null;
      let best={count:-1,total:0};
      const slots=[null,null,null,null];
      function search(i,used,count,total){
        if(i===allies.length){
          ctx.cost++;
          if(count>best.count||(count===best.count&&total>best.total)){
            best={count,total,slots:slots.slice()};
          }
          return;
        }
        const slot=allies[i].id%4;
        for(let j=0;j<enemies.length;j++){
          if((used&(1<<j))||!finite(pairs[i][j]))continue;
          slots[slot]={id:enemies[j].id};
          search(i+1,used|(1<<j),count+1,total+pairs[i][j]);
        }
        slots[slot]=null;
        search(i+1,used,count,total);
      }
      search(0,0,0,0);
      return {...best,pairs,allies:allies.map(v=>v.id),enemies:enemies.map(v=>v.id)};
    }
    function read(e){
      if(!Array.isArray(e)){
        if(typeof e!=="string"||!e.startsWith("$"))return e;
        const [root,...parts]=e.slice(1).split(".");
        let value=vars[root];
        if(root==="team"||root==="mem"||root==="command")value=value[parts.shift()];
        ctx.cost+=referenceCost(root,parts);
        for(const k of parts)value=field(value,k);
        if(Array.isArray(value))return value.filter(ref=>unit(ref));
        if(value?.id!=null&&!unit(value))return null;
        return value??null;
      }
      const [op,x,y,z,t]=e;
      ctx.cost+=operationCost(op);
      if(op==="assign")return assign(x);
      if(op==="select"){
        const rows=[];
        for(const v of w.units){
          if(v.hp<=0||(x==="enemy"&&v.side===u.side)||(x==="team"&&v.side!==u.side)||(x==="ally"&&(v.side!==u.side||v.id===vars.self?.id)))continue;
          vars.it={id:v.id};
          if(read(y)){
            const rank=read(z);
            if(finite(rank))rows.push({ref:vars.it,rank});
          }
        }
        return rows.sort((a,b)=>t==="desc"?b.rank-a.rank:a.rank-b.rank).map(r=>r.ref);
      }
      const a=read(x);
      if(op==="if")return read(a?y:z);
      if(op==="and")return !!a&&!!read(y);
      if(op==="or")return !!a||!!read(y);
      if(op==="otherwise")return first(a)!=null?a:read(y);
      if(op==="not")return !a;
      if(op==="exists")return first(a)!=null;
      if(op==="first")return first(a);
      if(op==="count")return Array.isArray(a)?a.length:0;
      if(op==="position")return pos(a);
      const b=read(y);
      if(op==="assigned")return Number.isInteger(b)?a?.slots?.[b]??null:null;
      if(op==="at")return Array.isArray(a)&&Number.isInteger(b)?a[b]??null:null;
      if(op==="eq"||op==="ne"){
        const same=JSON.stringify(first(a))===JSON.stringify(first(b));
        return op==="eq"?same:!same;
      }
      if(op==="point")return point(a,b);
      if(op==="predict"){
        const v=unit(a);
        return v&&finite(b)?point(v.x+v.vx*b,v.y+v.vy*b):null;
      }
      if(finite(a)&&finite(b)){
        switch(op){
          case "lt":return a<b;case "le":return a<=b;case "gt":return a>b;case "ge":return a>=b;
          case "min":return Math.min(a,b);case "max":return Math.max(a,b);
          case "add":return finite(a+b)?a+b:null;case "sub":return finite(a-b)?a-b:null;
          case "mul":return finite(a*b)?a*b:null;case "div":return finite(a/b)?a/b:null;
        }
      }
      const p=pos(a),q=pos(b);
      if(!p||!q)return null;
      const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
      if(op==="clear"){
        const source=unit(a),target=unit(b);
        if(!source||!target)return false;
        const hit=Arena.intercept(w,source,p.x,p.y,dx,dy);
        return !hit.kind||hit.unit===target;
      }
      if(op==="distance")return d;
      if(op==="bearing")return angle;
      if(op==="angle")return unit(a)?wrap(angle-unit(a).face):null;
      if(op==="mid")return point((p.x+q.x)/2,(p.y+q.y)/2);
      if(op==="offset"){
        const forward=read(z),left=read(t);
        if(!finite(forward)||!finite(left)||!d)return null;
        return point(p.x+(forward*dx-left*dy)/d,p.y+(forward*dy+left*dx)/d);
      }
      if(op==="between"){
        const distFromA=read(z);
        if(!finite(distFromA)||!d)return null;
        const clamped=Math.max(0,Math.min(d,distFromA));
        return point(p.x+dx*clamped/d,p.y+dy*clamped/d);
      }
      const va=unit(a),vb=unit(b);
      const closing=d?((va?.vx??0)-(vb?.vx??0))*dx/d+((va?.vy??0)-(vb?.vy??0))*dy/d:0;
      if(op==="closing")return closing;
      if(op==="eta"){
        const radius=read(z);
        return !finite(radius)?null:d<=radius?0:closing>0?(d-radius)/closing:null;
      }
      return null;
    }
    for(const [k,e] of Object.entries(u.fw.bindings||{}))ctx.bindings[k]=vars[k]=read(e);
    function target(v){vars.target=v?{id:v.id}:null}
    function enemy(e){
      const v=unit(read(e));
      return v&&v.side!==u.side?v:null;
    }
    function apply(plan={}){
      const order={fire:plan.fire===undefined||!!read(plan.fire)};
      for(const k of ["move","face","skillPoint"])if(k in plan){
        const value=read(plan[k]);
        order[k]=k==="face"&&finite(value)?wrap(value):pos(value);
      }
      if("skillAction" in plan)order.skillAction=plan.skillAction;
      if("skillTarget" in plan)order.skillTarget=unit(read(plan.skillTarget))?.id??null;
      const next=Object.create(null);
      for(const [k,e] of Object.entries(plan.set||{})){next[k]=read(e);ctx.cost+=4}
      const ttl=read(plan.ttl??3);
      for(const [k,e] of Object.entries(plan.share||{})){
        const value=read(e);
        ctx.cost+=12;
        if(value==null||!finite(ttl)||ttl<=0)delete board[k];
        else board[k]={value,until:w.time+ttl,writer:u.id};
      }
      for(const [k,value] of Object.entries(next)){
        if(k==="state"&&value!==(u.mem.state??null))u.stateSince=w.time;
        if(value==null)delete u.mem[k];else u.mem[k]=value;
      }
      return order;
    }
    return Object.assign(ctx,{read,pos,target,enemy,apply,recipient:v=>{vars.self=v?{id:v.id}:null}});
  }
  function example(){
    const state=["otherwise","$mem.state","掩护"];
    const cover=["offset","$guard","$threat",-65,0];
    const row=(name,plan,action="HOLD")=>({name,target:"nearest",action,conditions:[],plan});
    return {name:"随队掩护与短促出击",bindings:{
      guard:["first",["select","ally",["or",["eq","$it.key","anvil"],["eq","$it.key","hook"]],["distance","$self","$it"],"asc"]],
      threat:["first",["select","enemy",true,["distance","$guard","$it"],"asc"]],
      cover,state
    },rules:[
      row("失去护卫，独立接敌",{test:["not",["exists","$cover"]],set:{state:null,lock:null}},"ADVANCE"),
      row("结束出击",{test:["and",["eq","$state","出击"],["or",["not",["exists","$mem.lock"]],["ge",["sub","$time","$mem.start"],1.5]]],move:"$cover",set:{state:"撤离",lock:null}}),
      row("追击锁定目标",{test:["eq","$state","出击"],aim:"$mem.lock"},"ADVANCE"),
      row("返回掩护",{test:["eq","$state","撤离"],move:"$cover",set:{state:["if",["lt",["distance","$self","$cover"],35],"掩护","撤离"]}}),
      row("发现近敌，通知队友",{aim:"$threat",test:["and",["le",["distance","$guard","$threat"],240],["le","$self.skill",0]],set:{state:"出击",start:"$time",lock:"$threat"},share:{focus:"$threat"},ttl:1.5},"ADVANCE"),
      row("保持掩护",{aim:"$threat",move:"$cover",face:"$threat",set:{state:"掩护"}})
    ]};
  }
  const guide={
    version:1,
    syntax:"bindings 按声明顺序在每次决策开始求值。表达式是常量、$引用或 [运算名,参数…]。距离米、时间秒、角度弧度。缺失返回 null。属性可用点连接。",
    refs:"$self、$time、$remaining、$zoneRadius（当前安全区半径，收缩前为9999）、$allyWell/$enemyWell（最近己方/敌方引力奇点，含 x/y/active/delay/left/totalLeft/radius）、$自定义绑定、$mem.键、$team.键。$it 仅用于查询。$target 在规则/候选和力场中代表当前敌人，绑定及 aim 求值时为空。",
    fields:fields.join(" "),
    query:'["select","ally|team|enemy|all",筛选,数值排序,"asc|desc"] 返回存活列表，同分按槽位。ally 排除自身，team 包含自身。first/at(从0)/count 取值，列表用作对象时取首项。slot 为队内0–3。旧选择器含偏好回退，严格选敌用 plan.aim。',
    operators:arity,
    geometry:"offset(A,B,前向米,横向米) 以 A 为原点朝 B，横向正值沿 (-dy,dx)。between(A,B,距A米数) 返回 A→B 连线上距 A 指定距离的掩护/拦截点（夹在 AB 线段内）。position 固定坐标，predict(单位,秒)，mid 中点，angle 相对朝向，closing 接近速度，eta(A,B,半径) 按当前径向速度估算进入时间。",
    plan:"规则或效用候选可加 plan。aim 覆盖原 target，缺失或非敌人跳过本行。test 额外条件。move 指向点或单位，空则停步。face 面向点、单位或绝对角度，轮式/履带行驶时优先转向。fire 控制普攻。可在通用移动动作上叠加机体专属 skillAction。敌方技能（标记/抓取/冲盾/相位/滑步/引力）可用 skillTarget 另选敌人，友方链路（LINK_ALLY）可用 skillTarget 指定友机。相位、破阵滑步、磁涡引力奇点可用 skillPoint 指定方向或落点。效用 bonus 为额外数值分。力场 plan.test 门控，point 力源可用 plan.point 动态指定坐标。",
    memory:"命中后 set:{键:表达式} 写本机，share 同格式写本队，ttl 默认3秒，同键后写覆盖，null 清除。各表达式读取写入前的值。引用随单位死亡失效。用 set.state 记录阶段，$self.stateAge 读取当前阶段秒数，也可用 $time 保存计时起点。每局清空。",
    cost:"每个表达式节点常驻1。动态引用1，读队信道6，hazard/hazardLeft 另加24，inGravity/gravityLeft/allyWell/enemyWell 另加12，laser 另加27，普通运算2，clear 射界检查25，select 16 加逐候选实际求值，写本机4/共享12。均为缩放前毫秒。感知、绑定、力场在决策拍采样，底盘、瞄准和执行逐帧运行。"
  };
  return {inspect,session,example,guide};
})();

// One independent decision clock per team. Only completed packets are visible to units.
const CommandAI=(()=>{
  const channels=["aim","move","face","fire","skill"];
  const skillKeys=["skillAction","skillTarget","skillPoint"];
  const skills=["MARK_TARGET","DASH_SLAM","PHASE_DASH","GRAPPLE_HOOK","PLANT_TURRET","UNPLANT_TURRET","CHARGE_RAIL","RELEASE_RAIL","ABORT_CHARGE","BREACH_BOOST","GRAVITY_WELL","LINK_ALLY"];
  function requireValue(ok,message){if(!ok)throw Error("战术中枢 · "+message)}
  function keys(obj,allowed){
    requireValue(obj&&typeof obj==="object"&&!Array.isArray(obj),"需要对象");
    for(const k of Object.keys(obj))requireValue(allowed.includes(k),"未知字段 "+k);
  }
  function local(value){
    requireValue(Array.isArray(value)&&value.every(k=>channels.includes(k)),"local 可选 "+channels.join(" / "));
    return [...new Set(value)];
  }
  function inspect(config){
    keys(config,["name","bindings","rules"]);
    requireValue(typeof config.name==="string"&&config.name.trim()&&config.name.length<=32,"名称需 1–32 字");
    requireValue(Array.isArray(config.rules)&&config.rules.length&&config.rules.length<=16,"需要 1–16 条规则");
    const rows=[];
    for(const rule of config.rules){
      keys(rule,["name","test","set","share","ttl","orders"]);
      requireValue(typeof rule.name==="string"&&rule.name.trim()&&rule.name.length<=32,"规则缺少名称或过长");
      requireValue(Number.isFinite(rule.ttl??1)&&(rule.ttl??1)>0&&(rule.ttl??1)<=60,"有效期需大于 0 且不超过 60 秒");
      rows.push({name:rule.name,plan:{test:rule.test??true,set:rule.set??{},share:rule.share??{}}});
      const orders=rule.orders??[];
      requireValue(Array.isArray(orders)&&orders.length<=4,"每条规则最多配置四个接收槽位");
      const used=new Set();
      for(const order of orders){
        keys(order,["slot","task","aim","move","face","fire",...skillKeys]);
        const slots=order.slot==="all"?[0,1,2,3]:[order.slot];
        for(const slot of slots){
          requireValue(Number.isInteger(slot)&&slot>=0&&slot<4&&!used.has(slot),"槽位需为 all 或不重复的 0–3");
          used.add(slot);
        }
        const {slot,task,...plan}=order;
        if("skillAction" in plan)requireValue(skills.includes(plan.skillAction)||plan.skillAction==="NONE","技能需为专属动作或 NONE");
        rows.push({name:rule.name+" / "+slot,plan:{...plan,set:{task:task??null}}});
      }
    }
    return Tactics.inspect({bindings:config.bindings,rules:rows},true).nodes+12*config.rules.length;
  }
  function validate(config){
    if(config==null)return null;
    inspect(config);
    return Atlas.clone(config);
  }
  function create(config,side){
    if(!config)return null;
    return {side,fw:config,base:inspect(config),mem:Object.create(null),stateSince:0,
      pending:null,current:null,cycles:0,delivered:0,totalMs:0};
  }
  function compute(w,hub){
    const ctx=Tactics.session(w,hub),checks=[],orders={};
    let rule=null;
    for(const candidate of hub.fw.rules){
      const pass=candidate.test===undefined||!!ctx.read(candidate.test);
      checks.push({name:candidate.name,pass});
      if(pass){rule=candidate;break}
    }
    for(const spec of rule?.orders||[]){
      for(const unit of w.units){
        if(unit.side!==hub.side||unit.hp<=0||(spec.slot!=="all"&&spec.slot!==unit.id%4))continue;
        ctx.recipient(unit);
        const order=ctx.apply(spec);
        if(!("fire" in spec))delete order.fire;
        if("aim" in spec)order.aim=ctx.enemy(spec.aim)?.id??null;
        if("task" in spec)order.task=ctx.read(spec.task);
        orders[unit.id%4]=order;
        ctx.cost+=8+2*Object.keys(order).length;
      }
    }
    ctx.recipient(null);
    const signals=Object.create(null);
    for(const [key,expr] of Object.entries(rule?.share||{})){
      signals[key]=ctx.read(expr);
      ctx.cost+=12;
    }
    ctx.apply({set:rule?.set});
    const raw=hub.base+8*checks.length+ctx.cost;
    const ms=Math.round((Atlas.latency.base+Atlas.applyScale(raw))*w.hubScale);
    const due=w.ticks+Math.max(1,Math.ceil(ms/1000/Arena.step));
    hub.cycles++;hub.totalMs+=ms;
    hub.pending={side:hub.side,cycle:hub.cycles,sampled:w.time,due,ms,raw,checks,
      rule:rule?.name??"无命中",bindings:ctx.bindings,memory:{...hub.mem},signals,orders,ttl:rule?.ttl??1};
    w.onCommand?.({event:"sample",t:w.time,...hub.pending});
  }
  function tick(w){
    // Deliver both sides before sampling either side or stepping individual units.
    for(const hub of w.hubs){
      if(!hub?.pending||hub.pending.due>w.ticks)continue;
      const packet={...hub.pending,delivered:w.time,until:w.time+hub.pending.ttl};
      hub.pending=null;hub.current=packet;hub.delivered++;
      for(const [key,value] of Object.entries(packet.signals)){
        if(value==null)delete w.boards[hub.side][key];
        else w.boards[hub.side][key]={value,until:packet.until,writer:"hub"};
      }
      w.onCommand?.({event:"deliver",t:w.time,...packet});
    }
    for(const hub of w.hubs)if(hub&&!hub.pending)compute(w,hub);
  }
  function receive(w,u){
    const packet=w.hubs[u.side]?.current;
    if(!packet)return null;
    const sent=packet.orders[u.id%4];
    if(!sent)return null;
    return {cycle:packet.cycle,rule:packet.rule,sampled:packet.sampled,delivered:packet.delivered,
      until:packet.until,expired:w.time>=packet.until,sent,accepted:[],rejected:{},readCost:6};
  }
  function inbox(receipt){
    if(!receipt||receipt.expired)return {};
    const values={...receipt.sent};
    for(const k of ["aim","skillTarget"])if(values[k]!=null)values[k]={id:values[k]};
    return values;
  }
  function resolve(w,u,receipt,plan){
    const result={};
    if(!receipt||receipt.expired)return result;
    const protectedChannels=new Set([...(u.fw.local||[]),...(plan?.local||[])]);
    const sent=receipt.sent;
    for(const channel of channels){
      const fields=channel==="skill"?skillKeys:[channel];
      if(!fields.some(k=>k in sent))continue;
      if(protectedChannels.has(channel)){receipt.rejected[channel]="本机优先";continue}
      if(channel==="aim"&&!(w.units[sent.aim]?.hp>0)){receipt.rejected.aim="目标失效";continue}
      if(channel==="skill"&&"skillTarget" in sent&&!(w.units[sent.skillTarget]?.hp>0)){
        receipt.rejected.skill="技能目标失效";continue;
      }
      if(channel==="skill"&&sent.skillAction&&sent.skillAction!=="NONE"&&!u.m.actions.includes(sent.skillAction)){
        receipt.rejected.skill="机体不支持";continue;
      }
      for(const k of fields)if(k in sent)result[k]=sent[k];
      receipt.accepted.push(channel);receipt.readCost+=2;
    }
    return result;
  }
  function example(){
    return {name:"全队集火",bindings:{
      focus:["first",["select","enemy",true,"$it.ratio","asc"]]
    },rules:[{name:"集中攻击最低装甲比例目标",test:["exists","$focus"],ttl:1,
      share:{focus:"$focus"},orders:[{slot:"all",task:"集火",aim:"$focus"}]}]};
  }
  function assignmentExample(){
    return {name:"按全队距离分配目标",bindings:{
      matching:["assign",["sub",0,["distance","$self","$it"]]]
    },rules:[{name:"分头接敌",ttl:1,orders:[{slot:"all",aim:["assigned","$matching","$self.slot"]}]}]};
  }
  const guide={
    assignment:'仅中枢绑定可用 ["assign",配对评分]，逐对以 $self 为友机、$it 为敌机求值，非数值排除。每个敌人最多分给一台友机，先最大化分配数，再最大化总分，同分按槽位遍历顺序。["assigned","$matching","$self.slot"] 取结果，无分配时用本机目标。计入逐对求值及每种可行分配 1 点开销。复盘可查评分矩阵和分配。',
    edit:'用 changes:[{side:0,hubJson:完整中枢 JSON 字符串}] 配置，side 为 0/1，传字符串 null 卸载。也可用 hub 对象。编队保存、换边和 variants 自动携带。',
    rules:"bindings、test、set、share 复用单位表达式和独立 $mem。规则顺序短路，命中发送整批新指令，替换上一批。无命中清空指令。共享信号按自身有效期保留，写 null 清除。全局查询用 team/ enemy，$self 只在 orders 中代表接收机。中枢没有 $target。",
    orders:"orders 每项 slot 为队内 0–3 或 all。可发 task、aim、move、face、fire、skillAction、skillTarget、skillPoint。位置按采样时快照，aim 跟踪敌方 ID。skillAction 可用专属动作或 NONE。任务可在本机读取 $command.task，$command.aim 和 $command.skillTarget 为单位引用。ttl 为送达后有效秒数，默认 1，最大 60。",
    priority:"默认接收已发送的通道。单位固件顶层 local 或命中规则/候选 plan.local 可保留 "+channels.join("/")+"，两者取并集。先执行本机选行，再合并指令。过期在下一次本机决策时回退。目标失效、技能不适用时回退本机。底盘与技能物理限制照常生效。",
    cost:"独立串行计算，首次在开局采样。耗时 round((基础24 + 缩放开销) × hubScale)，双方共用倍率，默认1。沙盒 changes 可单独传 {hubScale:0.25至4}。开销含每规则常驻12、表达式节点常驻1、每检查规则8、表达式实际开销、每接收机8+每字段2、每共享写入12。向上对齐物理帧后交付，再开始下一拍。本机收到包读取6、每采纳通道2，$command 引用6，计入本机缩放开销。decisions 传 side 查中枢采样和交付，传 id 查本机采纳记录。"
  };
  return {validate,local,create,tick,receive,inbox,resolve,example,assignmentExample,guide};
})();
