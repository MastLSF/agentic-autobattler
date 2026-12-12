"use strict";
// Headless verification for 3-layer brain: reflex rules + Utility AI + vector steering & chassis anti-spin.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const ctx={console,Math,Date,JSON,Object,Array,Map,Set,Number,String,Boolean,Float64Array,Uint8Array,RegExp,Error,window:{},localStorage:{}};
vm.createContext(ctx);
for(const file of ["tactics.js","data.js","engine.js","harness.js","llm.js"]){
  vm.runInContext(fs.readFileSync(path.join(root,file),"utf8"),ctx,{filename:file});
}
const {Atlas,Arena,Harness,Compiler}=vm.runInContext("({Atlas,Arena,Harness,Compiler})",ctx);

// 1. Backward compatibility: all 5 original mirror matches finish cleanly without NaN.
for(let i=0;i<Atlas.ghosts.length;i++){
  const g=Atlas.ghosts[i];
  const battle={teams:[Atlas.home.map((k,j)=>Arena.config(k,0,j,0)),g[2].map((k,j)=>Arena.config(k,1,j,g[3][j]))],seed:417+i};
  const r=Harness.simulate(battle);
  assert.ok(r.seconds>2&&r.seconds<=Arena.limit,"mirror "+i+" duration valid: "+r.seconds);
  for(const u of r.units){
    assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp)&&Number.isFinite(u.face),"no NaN on mirror "+i);
  }
}

// 2. 3-layer brain squad (spider, breach, car, blade using preset 3) vs all 5 mirrors.
const smartKeys=["spider","breach","car","blade"];
for(let i=0;i<Atlas.ghosts.length;i++){
  const g=Atlas.ghosts[i];
  const home=smartKeys.map((k,j)=>Arena.config(k,0,j,3));
  const away=g[2].map((k,j)=>Arena.config(k,1,j,g[3][j]));
  const battle=Harness.validate({teams:[home,away],seed:417+i});
  const w=Arena.create(battle.teams,battle.seed);
  let carFlips=0,prevCarRev=false,bipedFlips=0,prevBipedDiff=0,seenUtility=false,seenSteer=false;
  while(!w.done){
    Arena.tick(w);
    const car=w.units[2],breach=w.units[1];
    if(car.hp>0){
      if(car.carReverse!==prevCarRev){carFlips++;prevCarRev=car.carReverse}
      assert.ok(Number.isFinite(car.x)&&Number.isFinite(car.y)&&Number.isFinite(car.face),"car finite");
    }
    if(breach.hp>0&&breach.target!=null){
      const d=Math.abs(Math.atan2(Math.sin(breach.face-Arena.ang(breach,w.units[breach.target])),Math.cos(breach.face-Arena.ang(breach,w.units[breach.target]))));
      if(prevBipedDiff<.4&&d>2.1)bipedFlips++;
      prevBipedDiff=d;
    }
    if(w.units.some(u=>u.utilityDebug?.scores?.length))seenUtility=true;
    if(w.units.some(u=>u.steerDebug?.vectors?.length))seenSteer=true;
  }
  assert.ok(seenUtility,"utility AI should execute in mirror "+i);
  assert.ok(seenSteer,"vector steering should execute in mirror "+i);
  assert.ok(carFlips<45,"car gear hysteresis should prevent rapid oscillation (flips="+carFlips+")");
  assert.ok(bipedFlips<12,"biped facing hysteresis should prevent head-spin (flips="+bipedFlips+")");
  assert.ok(w.units[2].travel>250,"wheeled car should keep moving smoothly under vector steering");
}

// 3. Decision audit & cost accounting: reflex shortcut skips utility cost; more forces increase memory & eval cost.
const spiderSmart=Atlas.mechs.spider.presets[3];
const spiderBase=Atlas.mechs.spider.presets[0];
assert.ok(Atlas.memory(spiderSmart)>Atlas.memory(spiderBase),"3-layer firmware pays higher static memory tax");
const [loSmart,hiSmart]=Atlas.estimate(spiderSmart);
assert.ok(loSmart<hiSmart,"reflex shortcut should be strictly faster than full utility+steering branch");
const battle0={teams:[smartKeys.map((k,j)=>Arena.config(k,0,j,3)),Atlas.ghosts[0][2].map((k,j)=>Arena.config(k,1,j,Atlas.ghosts[0][3][j]))],seed:417};
const decs=Harness.decisions(battle0,{id:0,from:0,to:2});
assert.ok(decs.some(d=>d.utility?.scores?.length),"decisions() exposes utility score breakdown");
const prompt=Compiler.harness("breach",Atlas.mechs.breach.presets[3],"绕开红圈贴脸");
assert.ok(prompt.includes("VECTOR_MOVE")&&prompt.includes("utility")&&prompt.includes("steering"),"Compiler.harness exposes all 3-layer primitives");

console.log("Brain 3-layer & chassis verification passed");

// Tactical programs must survive the same JSON round trip used by native tools.
const Tactics=vm.runInContext("Tactics",ctx);
const base=Harness.validate({teams:[0,1].map(side=>Atlas.home.map((k,i)=>Arena.config(k,side,i))),seed:417});
const example=Harness.patch(base,[{id:2,fwJson:JSON.stringify(Tactics.example())}]);
assert.equal(JSON.stringify(Harness.validate(example)),JSON.stringify(example));
assert.equal(base.teams[0][2].fw.bindings,undefined);
assert.throws(()=>Harness.patch(base,[{id:2,fw:{...Tactics.example(),bindings:{bad:"$missing.hp"}}}]),/未定义/);
const result=Harness.simulate(example);
assert.ok(result.units[2].stats.stateSeconds["出击"]>0);
assert.ok(result.units[2].stats.stateSeconds["撤离"]>0);
assert.ok(result.units[2].stats.peakMs<=Atlas.estimate(example.teams[0][2].fw)[1]);
const first=Harness.decisions(example,{id:2,to:.2})[0];
assert.equal(first.program.bindings.guard.id,0);
assert.ok(Number.isFinite(first.program.order.move.x));
assert.equal(first.program.memory.state,"掩护");

const world=Arena.create(base.teams,base.seed);
const [writer,reader]=world.units;
const row=(name,plan,action="HOLD")=>({name,action,target:"nearest",conditions:[],plan});
function install(u,rules,options={}){
  u.fw=Atlas.validate({name:"probe",rules,...options},u.key);
}
world.units[7].hp=1;
install(writer,[row("strict",{aim:"$weak",share:{focus:"$target"},ttl:.5,set:{lock:"$target",start:"$time"}})],{
  bindings:{weak:["select","enemy",["lt","$it.ratio",.3],["distance","$self","$it"],"asc"]}
});
install(reader,[row("focus",{aim:"$team.focus"}),row("fallback",{})]);
Arena.decide(world,writer);
Arena.decide(world,reader);
assert.equal(writer.target,7);
assert.equal(reader.target,7);
assert.equal(world.boards[1].focus,undefined);
world.time=.51;
Arena.decide(world,reader);
assert.equal(reader.ruleName,"fallback");
assert.equal(writer.mem.lock.id,7);
world.units[7].hp=0;
assert.equal(Tactics.session(world,writer).read("$mem.lock"),null);

// No force and zero deadzone must neither move east nor poison later decisions.
for(const solver of ["sum","compass"]){
  const u=world.units[2];
  install(u,[row("vector",{},"VECTOR_MOVE")],{steering:{solver,deadzone:0,forces:[
    {name:"off",source:"point",kind:"attract",maxDist:2200,plan:{point:["point",1200,400],test:false}}
  ]}});
  Arena.decide(world,u);
  assert.equal(u.steerX,0);assert.equal(u.steerY,0);
  assert.equal(u.steerDebug.fx,0);
  u.fw.steering.forces[0].plan.test=true;
  Arena.decide(world,u);
  assert.ok(u.steerDebug.fx>0);
}
const scored=Atlas.clone(Atlas.mechs.spider.presets[3]);
scored.rules=[{name:"scored",target:"scored",action:"HOLD",conditions:[]}];
reader.fw=Atlas.validate(scored,"spider");
Arena.decide(world,reader);
assert.equal(Atlas.estimate(reader.fw)[1],reader.ms);

const controls=Arena.create(base.teams,base.seed);
const tank=controls.units[0],enemy=controls.units[4];
enemy.x=tank.x+120;enemy.y=tank.y;
install(tank,[row("hold fire",{fire:false,face:0,move:["point",tank.x,tank.y+120]})]);
tank.think=0;
const startY=tank.y;
Arena.tick(controls);
assert.ok(tank.y>startY);
assert.equal(tank.stats.shots,0);
assert.ok(tank.stats.readyTicks>0);
install(tank,[row("dash",{skillAction:"DASH_SLAM",skillTarget:"$target",fire:false})]);
tank.think=0;
Arena.tick(controls);
assert.ok(tank.dash);
assert.equal(tank.stats.shots,0);

const matrix=Harness.experiments(base,{mirrors:[0,1],variants:[{}, {changes:[{id:2,fw:Tactics.example()}]}],swapSides:true,bothOrders:true});
assert.equal(matrix.length,16);
assert.equal(matrix[0].battle.seed^matrix[1].battle.seed,1);
assert.equal(matrix[2].battle.teams[1][0].x,Arena.W-base.teams[0][0].x);
for(const trial of matrix)Harness.validate(trial.battle);
const summary=Harness.standings(matrix.map((trial,i)=>({...trial,winner:trial.side,timeout:false,file:String(i)})));
assert.equal(summary.length,4);
assert.ok(summary.every(group=>group.wins===4&&group.losses===0));
console.log("Tactical programs, controls, decision costs and experiment matrix passed");

// Team commands are sampled independently, delivered on a later tick and read on a unit decision.
const CommandAI=vm.runInContext("CommandAI",ctx);
const hub=CommandAI.example();
hub.rules[0].ttl=.025;
hub.rules[0].orders[0]={slot:"all",aim:"$focus",task:"集合",fire:false,move:["position","$self"],skillAction:"NONE"};
const coordinated=Harness.patch(base,[{side:0,hubJson:JSON.stringify(hub)},{hubScale:2}]);
const match=Arena.create(coordinated.teams,coordinated.seed,coordinated.hubs,coordinated.hubScale);
const pending=match.hubs[0].pending;
assert.ok(pending.due>2);
assert.equal(match.boards[0].focus,undefined);
while(match.ticks<pending.due-1)Arena.tick(match);
assert.equal(match.hubs[0].current,null);
Arena.tick(match);
assert.equal(match.hubs[0].current.cycle,1);
assert.equal(match.boards[0].focus.value.id,4);
assert.equal(match.boards[1].focus,undefined);
const receiver=match.units[2];
install(receiver,[row("临时避让",{local:["move"],set:{task:"$command.task",focus:"$command.aim"}})]);
Arena.decide(match,receiver);
assert.equal(receiver.mem.task,"集合");
assert.equal(receiver.mem.focus.id,4);
assert.equal(receiver.target,4);
assert.equal(receiver.order.fire,false);
assert.equal(receiver.skillAction,"NONE");
assert.equal(receiver.order.move,undefined);
assert.equal(receiver.program.command.rejected.move,"本机优先");
assert.ok(receiver.program.command.readCost>6);
match.units[4].hp=0;
Arena.decide(match,receiver);
assert.equal(receiver.program.command.rejected.aim,"目标失效");
while(match.time<match.hubs[0].current.until)Arena.tick(match);
Arena.decide(match,receiver);
assert.equal(receiver.program.command.expired,true);
assert.equal(receiver.order.fire,true);
assert.equal(receiver.mem.task,undefined);
const flipped=Harness.experiments(coordinated,{swapSides:true})[1].battle;
assert.equal(flipped.hubs[0],null);
assert.equal(flipped.hubs[1].name,hub.name);
assert.equal(flipped.hubScale,2);
assert.equal(Harness.experiments(flipped,{mirrors:[0]})[0].battle.hubs[1],null);
assert.ok(Harness.experiments(flipped,{mirrors:[4]})[0].battle.hubs[1]?.name,"mirror 4 (Apex Command) should include CommandAI hub");
assert.equal(Harness.patch(coordinated,[{side:0,hubJson:"null"}]).hubs[0],null);
assert.throws(()=>Harness.patch(base,[{hubScale:0}]),/倍率/);
assert.throws(()=>CommandAI.validate({...hub,rules:[{name:"bad",orders:[{slot:5}]}]}),/槽位/);
const events=Harness.decisions(coordinated,{side:0,to:1});
assert.equal(events[0].event,"sample");
assert.equal(events[1].event,"deliver");
assert.equal(events[1].t,pending.due*Arena.step);
assert.ok(Harness.decisions(coordinated,{id:2,to:1}).some(d=>d.program?.command));
const normal=Harness.decisions({...coordinated,hubScale:1},{side:0,to:0})[0];
assert.equal(pending.ms,normal.ms*2);
const matching=Harness.patch(base,[{side:1,hub:CommandAI.assignmentExample()}]);
const assigned=Harness.decisions(matching,{side:1,to:0})[0];
assert.equal(new Set(Object.values(assigned.orders).map(o=>o.aim)).size,4);
assert.equal(assigned.bindings.matching.count,4);
assert.equal(assigned.bindings.matching.pairs.length,4);
const excluded=CommandAI.assignmentExample();
excluded.bindings.matching=["assign",["if",["eq","$it.slot",0],1,null]];
const partial=Harness.decisions(Harness.patch(base,[{side:0,hub:excluded}]),{side:0,to:0})[0];
assert.equal(partial.bindings.matching.count,1);
assert.equal(partial.orders[0].aim,4);
assert.equal(partial.orders[1].aim,null);
console.log("Team command timing, assignment, arbitration, expiry, isolation and side swaps passed");

// 4. M1 10-mech & 4-chassis verification: tracked mortar minRange, rail overheat, breach boost reset, vortex well, beacon link/decay.
assert.equal(Atlas.keys.length,10,"roster should have 10 mechs");
assert.equal(Atlas.mechs.mortar.frame,"履带");
assert.equal(Atlas.mechs.vortex.frame,"履带");
assert.equal(Atlas.mechs.beacon.frame,"六足");
assert.equal(Atlas.mechs.rail.range,560);
assert.equal(Atlas.mechs.rail.hp,195);
assert.equal(Atlas.mechs.mortar.minRange,220);

// Validate every preset of every mech cleanly.
for(const key of Atlas.keys){
  for(const preset of Atlas.mechs[key].presets){
    Atlas.validate(preset,key);
  }
}

// Mortar minRange blind spot: enemy at 140m cannot be fired upon.
const mTeam=[Arena.config("mortar",0,0,0),Arena.config("vortex",0,1,0),Arena.config("beacon",0,2,0),Arena.config("breach",0,3,0)];
const eTeam=[Arena.config("anvil",1,0,0),Arena.config("blade",1,1,0),Arena.config("rail",1,2,0),Arena.config("spider",1,3,0)];
const mWorld=Arena.create([mTeam,eTeam],417);
const mortarU=mWorld.units[0],bladeE=mWorld.units[5];
mortarU.x=700;mortarU.y=900;bladeE.x=840;bladeE.y=900;
install(mortarU,[row("holdFire",{},"HOLD")]);
mortarU.think=0;mortarU.cd=0;mortarU.gun=0;
for(let k=0;k<30;k++)Arena.tick(mWorld);
assert.equal(mortarU.stats.shots,0,"mortar must not fire inside 220m blind spot");

// Rail full-charge hold overheat: holding at 100% > 1.2s forces reset & 1.0s cooldown.
const rTeam0=[Arena.config("anvil",0,0,0),Arena.config("blade",0,1,0),Arena.config("rail",0,2,0),Arena.config("spider",0,3,0)];
const rTeam1=[Arena.config("mortar",1,0,0),Arena.config("vortex",1,1,0),Arena.config("beacon",1,2,0),Arena.config("breach",1,3,0)];
const rWorld=Arena.create([rTeam0,rTeam1],417);
const railU=rWorld.units[2],targetM=rWorld.units[4];
for(const u of rWorld.units){if(u!==railU&&u!==targetM)u.hp=0}
railU.x=600;railU.y=900;targetM.x=1050;targetM.y=900;railU.face=0;railU.gun=0;
install(railU,[row("chargeOnly",{},"CHARGE_RAIL")]);
install(targetM,[row("stand",{},"HOLD")]);
railU.think=0;railU.cd=0;targetM.think=0;
for(let k=0;k<115;k++)Arena.tick(rWorld);
assert.ok(railU.charging&&railU.charge>=.99,"rail should reach full charge");
for(let k=0;k<85;k++)Arena.tick(rWorld);
assert.equal(railU.charging,false,"rail must overheat after holding > 1.2s");
assert.ok(railU.cd>0,"rail overheat must impose cooldown");

// Breach boost resets weapon cooldown on completion, enabling immediate follow-up volley.
const bWorld=Arena.create([mTeam,eTeam],417);
const breachU=bWorld.units[3],anvilE=bWorld.units[4];
for(const u of bWorld.units){if(u!==breachU&&u!==anvilE)u.hp=0}
breachU.x=700;breachU.y=900;anvilE.x=880;anvilE.y=900;breachU.face=0;breachU.gun=0;breachU.cd=.85;breachU.skill=0;
install(breachU,[row("boost",{},"BREACH_BOOST")]);
install(anvilE,[row("stand",{},"HOLD")]);
breachU.think=0;anvilE.think=0;
for(let k=0;k<22;k++)Arena.tick(bWorld);
assert.ok(breachU.stats.skills>=1,"breach should trigger BREACH_BOOST");
assert.ok(breachU.stats.shots>=6,"breach boost completion should reset cd and fire immediate 6-pellet volley within 0.37s");

// Vortex gravity well pulls & slows enemies; Beacon links ally, stacks buff, decays on break.
const gBattle=Harness.validate({teams:[
  [Arena.config("vortex",0,0,2),Arena.config("beacon",0,1,1),Arena.config("mortar",0,2,0),Arena.config("breach",0,3,3)],
  [Arena.config("anvil",1,0,0),Arena.config("spider",1,1,3),Arena.config("rail",1,2,2),Arena.config("car",1,3,3)]
],seed:417});
const gw=Arena.create(gBattle.teams,gBattle.seed);
let seenWell=false,seenSlow=false,seenLink=false,maxBuff=0;
while(!gw.done){
  Arena.tick(gw);
  if(gw.wells.length)seenWell=true;
  if(gw.units.some(u=>u.slow>0))seenSlow=true;
  if(gw.units[1].linkTarget!=null)seenLink=true;
  for(const u of gw.units)if(u.buff>maxBuff)maxBuff=u.buff;
}
assert.ok(seenWell,"vortex should spawn GRAVITY_WELL");
assert.ok(seenSlow,"vortex well should apply slow");
assert.ok(seenLink,"beacon should establish LINK_ALLY");
assert.ok(maxBuff>=1,"beacon link should stack buff on linked ally");
console.log("M1 10-mech, 4-chassis, blind-spot, overheat, boost, gravity well and beacon link passed (maxBuff="+maxBuff.toFixed(2)+")");

// 5. v0.3.4.1-demo verification: blade backstab CD refund, mortar 1.15s dual-ring falloff + EVADE biped turn,
// rail <50% tracking vs >=50% lock, beacon 12 dmg & +5.5%/+1.5% buff, Tactics new primitives, and 55s shrink zone.
assert.equal(Atlas.mortarBlast.delay,1.15);
assert.equal(Atlas.mortarBlast.innerRadius,24);
assert.equal(Atlas.mortarBlast.radius,70);
assert.equal(Arena.mortarDamage(20,14),36,"edgeDist=6 <= 24 should deal full 36");
assert.ok(Math.abs(Arena.mortarDamage(61,14)-18)<1e-6,"edgeDist=47 mid-ring should deal half 18");
assert.equal(Arena.mortarDamage(85,14),0,"edgeDist=71 >= 70 should deal 0");
assert.equal(Arena.zoneRadius(54.9),Infinity,"shrink zone inactive before 55s");
assert.equal(Arena.zoneRadius(55),1200,"shrink zone starts at 1200m");
assert.equal(Arena.zoneRadius(80),220,"shrink zone floors at 220m");

// Blade backstab reduces PHASE_DASH CD by 0.9s; frontal hit does not.
const blWorld=Arena.create([rTeam0,rTeam1],417);
const bladeU=blWorld.units[1],victimU=blWorld.units[4];
for(const u of blWorld.units){if(u!==bladeU&&u!==victimU)u.hp=0}
bladeU.x=700;bladeU.y=900;victimU.x=735;victimU.y=900;
bladeU.face=0;bladeU.gun=0;victimU.face=0; // victim faces away -> backstab!
bladeU.skill=4.0;bladeU.cd=0;bladeU.think=0;victimU.think=99;
install(bladeU,[row("slash",{},"HOLD")]);
install(victimU,[row("stand",{},"HOLD")]);
Arena.tick(blWorld);
assert.ok(bladeU.stats.hits>=1,"blade should land backstab hit");
assert.ok(bladeU.skill<=3.15,"blade backstab should refund 0.9s from PHASE_DASH CD");
const cdAfterBack=bladeU.skill;
victimU.face=Math.PI; // now victim faces blade -> frontal hit, no refund
bladeU.cd=0;bladeU.think=0;
Arena.tick(blWorld);
assert.ok(bladeU.skill>=cdAfterBack-0.05,"frontal hit must not refund PHASE_DASH CD");

// EVADE turns biped toward escape direction at full speed.
const evWorld=Arena.create([rTeam0,rTeam1],417);
const evU=evWorld.units[0],evFoe=evWorld.units[4];
for(const u of evWorld.units){if(u!==evU&&u!==evFoe)u.hp=0}
evU.x=700;evU.y=900;evFoe.x=1100;evFoe.y=900;evU.face=0;evU.think=0;evFoe.think=99;
evWorld.shells.push({x:700,y:890,ox:1100,oy:900,side:1,owner:4,left:1.15,totalDelay:1.15,innerRadius:24,radius:70,dmg:36});
install(evU,[row("evade",{},"EVADE")]);
install(evFoe,[row("stand",{},"HOLD")]);
for(let k=0;k<25;k++)Arena.tick(evWorld);
assert.ok(evU.face>0.4,"EVADE should rotate biped hull toward south escape vector");

// Rail <50% charge tracks noticeably faster than >=50% charge.
const rtWorld=Arena.create([rTeam0,rTeam1],417);
const rtU=rtWorld.units[2],rtFoe=rtWorld.units[4];
for(const u of rtWorld.units){if(u!==rtU&&u!==rtFoe)u.hp=0}
rtU.x=600;rtU.y=900;rtFoe.x=950;rtFoe.y=1150;rtU.face=0;rtU.gun=0;rtU.charging=true;rtU.charge=0.2;rtU.think=99;rtFoe.think=99;rtU.target=rtFoe.id;
Arena.tick(rtWorld);
const deltaLow=Math.abs(rtU.face);
rtU.face=0;rtU.gun=0;rtU.charge=0.7;
Arena.tick(rtWorld);
const deltaHigh=Math.abs(rtU.face);
assert.ok(deltaLow>deltaHigh*15,"rail tracking below 50% charge should be much faster than above 50%");

// Tactics new primitives: between, hazardLeft, $allyWell, $zoneRadius, outsideZone, allyGuardLine.
const primFw=Atlas.validate({
  name:"原语校验",
  bindings:{
    foe:["first",["select","enemy",true,["distance","$self","$it"],"asc"]],
    guardPt:["between","$self","$foe",60],
    wellReady:["and",["exists","$allyWell"],["le","$allyWell.delay",0.5]],
    z:["lt","$zoneRadius",1500]
  },
  rules:[{name:"读原语",target:"nearest",action:"VECTOR_MOVE",lead:0.5,conditions:[{type:"outsideZone",value:0}],plan:{test:["ge","$self.hazardLeft",0],move:"$guardPt"}}],
  steering:{solver:"compass",facing:"auto",override:false,deadzone:0.15,smooth:0.3,forces:[
    {name:"挡枪位",source:"allyGuardLine",mode:"single",kind:"attract",weight:2,minDist:0,maxDist:900,curve:"linear",dir:"auto",veto:false,when:[]},
    {name:"奇点同步",source:"allyWell",mode:"single",kind:"attract",weight:1.5,minDist:0,maxDist:900,curve:"linear",dir:"auto",veto:false,when:[]}
  ]}
},"anvil");
assert.ok(primFw.steering.forces.length===2,"new steering sources validated");
const pWorld=Arena.create([mTeam,eTeam],417);
pWorld.wells.push({id:999,x:950,y:900,ox:700,oy:900,side:0,owner:1,delay:0.2,left:1.6,radius:135,active:false,dmg:14});
pWorld.shells.push({x:700,y:900,ox:1300,oy:900,side:1,owner:4,left:0.9,totalDelay:1.15,innerRadius:24,radius:70,dmg:36});
pWorld.units[0].x=700;pWorld.units[0].y=900;pWorld.units[4].x=1000;pWorld.units[4].y=900;
const sess=Tactics.session(pWorld,pWorld.units[0]);
sess.target(pWorld.units[4]);
assert.ok(Math.abs(sess.read("$self.hazardLeft")-0.9)<1e-6,"hazardLeft should expose remaining shell time");
assert.equal(sess.read("$allyWell.x"),950,"$allyWell should expose friendly well coords");
assert.ok(Math.abs(sess.read("$allyWell.totalLeft")-1.8)<1e-6,"$allyWell.totalLeft should sum delay + left");
const midPt=sess.read(["between","$self","$target",60]);
assert.ok(midPt&&Math.abs(midPt.x-760)<1e-4&&Math.abs(midPt.y-900)<1e-4,"between(A,B,60) should sit 60m from A toward B");

// Shrink zone deals damage outside safe ring after 55s.
const zWorld=Arena.create([rTeam0,rTeam1],417);
const zU=zWorld.units[0],zFoe=zWorld.units[4];
for(const u of zWorld.units){if(u!==zU&&u!==zFoe)u.hp=0}
zU.x=100;zU.y=100;zFoe.x=1100;zFoe.y=900;zU.think=99;zFoe.think=99;
zWorld.ticks=Math.round(65/Arena.step);zWorld.time=65;
const hpBeforeZone=zU.hp,foeBeforeZone=zFoe.hp;
for(let k=0;k<60;k++)Arena.tick(zWorld);
assert.ok(zU.hp<hpBeforeZone-10,"unit outside shrink zone should take zone damage");
assert.equal(zFoe.hp,foeBeforeZone,"unit inside center safe zone should take no zone damage");
console.log("v0.3.4.1 mechanics (blade backstab CD, mortar falloff, EVADE turn, rail tracking, Tactics primitives, shrink zone) passed");
