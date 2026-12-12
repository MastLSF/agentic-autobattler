"use strict";
// Same declarations feed all native model protocols. Execution still validates against the live game.
function arenaTools(descriptions){
  const s={type:"string"},i={type:"integer"},n={type:"number"},b={type:"boolean"};
  const array=items=>({type:"array",items}),obj=(properties,required=[])=>({type:"object",properties,...(required.length?{required}:{})});
  const conditions=array(obj({type:s,value:n},["type"]));
  const rules=array(obj({name:s,target:s,action:s,lead:n,conditions},["name","target","action","conditions"]));
  const factors=array(obj({factor:s,weight:n,curve:s,min:n,max:n},["factor"]));
  const utility=obj({inertia:n,targetScorer:factors,actions:array(obj({name:s,action:s,target:s,lead:n,base:n,conditions,factors},["name","action","target","factors"]))},["actions"]);
  const forces=array(obj({name:s,source:s,mode:s,kind:s,weight:n,minDist:n,maxDist:n,curve:s,dir:s,veto:b,point:array(n),when:conditions},["name","source","kind"]));
  const steering=obj({solver:s,facing:s,override:b,deadzone:n,smooth:n,forces},["forces"]);
  const fw=obj({name:s,rules,utility,steering},["name","rules"]);
  const changes=array(obj({id:i,key:s,x:n,y:n,preset:i,fw,fwJson:s,side:i,hubJson:s,hubScale:n}));
  const args={
    point:[{file:s,other:s,seconds:n,id:i,note:s},"file","seconds","id"],compare:[{file:s,other:s,id:i,note:s},"file","other"],viewBattle:[],state:[],unit:[{id:i},"id"],rules:[],mech:[{key:s},"key"],source:[{file:s,find:s,line:i,count:i},"file"],
    mirrors:[],mirror:[{index:i},"index"],edit:[{changes},"changes"],
    simulate:[{changes,teamFile:s,mirrors:array(i),seed:i,label:s,variants:array(obj({label:s,changes})),swapSides:b,bothOrders:b,compact:b}],report:[{file:s}],
    trace:[{file:s,from:n,to:n,every:n,ids:array(i),events:b}],decisions:[{file:s,id:i,side:i,from:n,to:n}],
    wait:[{seconds:n}],library:[{key:s}],history:[{start:i,count:i}],files:[{query:s}],read:[{file:s},"file"],
    search:[{query:s,folder:s},"query"],propose:[{file:s,text:s},"file","text"],removeSkill:[{file:s,reason:s},"file"],saveTeam:[{name:s,changes},"name"],
    loadTeam:[{file:s},"file"],saveFirmware:[{id:i,name:s},"id","name"],control:[{action:{type:"string",enum:["start","pause","resume","replay","return","next","sandbox","tournament"]}},"action"],
    mission:[{goal:s,status:s,note:s,nextCheck:s,done:b,reason:s}],
    heartbeat:[{seconds:n,waitFor:{type:"string",enum:["none","battle"]},note:s}],
    writeNote:[{file:s,text:s},"file","text"]
  };
  return Object.entries(descriptions).map(([name,description])=>{
    const [fields={},...required]=args[name];
    return {name,description,parameters:obj({...fields,offset:i,limit:i},required)};
  });
}
