"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({window:{},console});
for(const f of ["tactics","data","engine","harness","review"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f+".js"),"utf8"),ctx);
const {Atlas,Arena,Harness,Review}=vm.runInContext("({Atlas,Arena,Harness,Review})",ctx);
const home=Atlas.home.map((k,i)=>Arena.config(k,0,i)),seen=new Set();
let base;
for(const [i,g] of Atlas.ghosts.entries()){
  const battle=Harness.validate({teams:[home,g[2].map((k,j)=>Arena.config(k,1,j,g[3][j]))],seed:417+i});
  const result=Harness.simulate(battle),frames=Review.timeline(battle);
  assert.ok(result.seconds>0&&result.seconds<=Arena.limit+.02);
  assert.ok(Math.abs(result.seconds-(frames.length-1)*Arena.step)<.01);
  for(const f of frames)for(const u of f.units){
    assert.ok(Object.values(u).every(v=>typeof v!=="number"||Number.isFinite(v)));
    if(u.action!=="HOLD")seen.add(u.key);
  }
  assert.equal(Review.differences(frames,frames).length,0);
  if(!i)base=frames;
  else {
    const diff=Review.differences(base,frames);
    assert.ok(diff.some(d=>d.kind==="hit"));
    for(const d of diff.filter(d=>["target","action"].includes(d.kind))){
      assert.notEqual(d.left,d.right);
      assert.equal(Review.differences(base,frames,d.id).find(x=>x.kind===d.kind).tick,d.tick);
    }
  }
  console.log(g[0],result.seconds,result.winner);
}
for(const key of ["car","rail","mortar"])assert.ok(seen.has(key),key);
const changed=structuredClone(base.slice(0,5)),same=base.slice(0,5);
changed[1].units[0].ms+=50;
changed[2].units[0].target=6;changed[3].units[0].action="TEST";
changed[4].hits.push({source:0,target:7,blocked:9});
assert.equal(Review.differences(same,changed).map(d=>d.kind+d.tick).join(","),"target2,action3,hit4");
assert.equal(Review.differences(same,changed,7)[0].tick,4);
assert.equal(Review.differences(same,changed,1).length,0);
console.log("Review checks passed");
