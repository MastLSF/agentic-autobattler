// Node 24. Default uses real SQLite in memory. --live runs a temporary two-player test.
const {readFileSync:read}=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const Brand=require("../game/brand.js");
const live=process.argv.includes("--live");
async function local(){
  const db=new (require("node:sqlite").DatabaseSync)(":memory:");
  db.exec(read(__dirname+"/official/0001_pool.sql","utf8"));
  const DB={prepare(sql){return {bind(...args){return {
    first:()=>db.prepare(sql).get(...args),run:()=>db.prepare(sql).run(...args)
  }}}}};
  const source=require("../scripts/build-pool.cjs");
  const worker=(await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"))).default;
  return (url,options)=>worker.fetch(new Request(url,options),{DB});
}
async function test(){
  const request=live?fetch:await local(),base=live?Brand.matchPool:"https://test.local";
  const ctx=vm.createContext({window:{}});
  for(const name of ["tactics","data","engine","harness"])vm.runInContext(read(__dirname+"/../game/"+name+".js","utf8"),ctx);
  const {Atlas,Arena,CommandAI,Harness}=vm.runInContext("({Atlas,Arena,CommandAI,Harness})",ctx);
  const config={gameVersion:Brand.version,schemaVersion:1,protocol:"aab-demo1",displayName:"AAB test A",
    team:Atlas.home.map((k,i)=>Arena.config(k,0,i)),hub:CommandAI.example()};
  const entries="/api/v1/entries", find="/api/v1/opponents?gameVersion="+Brand.version,owned=[];
  async function call(path,options={},status=200){
    const r=await request(base+path,{...options,headers:{Origin:"forge://arena",...options.headers},signal:AbortSignal.timeout(15000),redirect:"error"});
    assert.equal(r.status,status,path+" returned "+r.status);
    assert.ok(["*","forge://arena"].includes(r.headers.get("access-control-allow-origin")));
    return r.status===204?null:r.json();
  }
  const publish=(config,owner={},status)=>call(entries,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({config,entryId:owner.id,deleteToken:owner.deleteToken})},status);
  const remove=(a,status)=>call(entries+"/"+a.id,{method:"DELETE",headers:{"X-Delete-Token":a.deleteToken}},status);
  try{
    const initial=await call("/health");
    assert.equal(initial.gameVersion,Brand.version);
    await call(entries,{method:"OPTIONS",headers:{"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}},204);
    await call("/api/v1/opponents?gameVersion=other",{},404);
    await publish({...config,team:config.team.slice(1)},{},400);
    const broken=structuredClone(config);broken.team[0].fw={};await publish(broken,{},400);
    const a=await publish(config);owned.push(a);
    if(!initial.entries)await call(find+"&exclude="+a.id,{},404);
    const b=await publish({...config,displayName:"AAB test B",hub:null});owned.push(b);
    assert.notEqual(a.id,b.id);
    await remove({...a,deleteToken:b.deleteToken},403);
    await publish(config,{id:a.id,deleteToken:b.deleteToken},403);
    const updated=await publish({...config,displayName:"AAB test A2"},a);
    assert.equal(updated.id,a.id);
    for(const [owner,other] of [[a,b],[b,a]]){
      const found=await call(find+"&exclude="+owner.id);
      assert.notEqual(found.id,owner.id);
      if(!initial.entries)assert.equal(found.id,other.id);
      assert.equal(found.deleteToken,undefined);assert.equal(found.proof,undefined);
      if(found.id===a.id)assert.equal(found.config.displayName,"AAB test A2");
      const enemy=found.config.team.map(u=>({...u,x:Arena.W-u.x}));
      Harness.validate({teams:[config.team,enemy],hubs:[null,found.config.hub],seed:417});
    }
  }finally{
    for(const owner of owned)await remove(owner);
  }
  console.log(live?"Public HTTPS":"Local SQLite","two-player exchange, validation, ownership and removal passed. Entries:",(await call("/health")).entries);
}
test().catch(e=>{console.error(e.message,e.cause?.code||"");process.exitCode=1});
