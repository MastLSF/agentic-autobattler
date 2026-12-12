// Bundle with game/data.js and tactics.js to validate the same JSON grammar as the game.
const headers = {
  "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store",
  "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Methods":"GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":"Content-Type, X-Delete-Token", "Access-Control-Max-Age":"600"
};
const reply=(status, data)=>new Response(status===204?null:JSON.stringify(data), {status,headers});
const error=(status,code)=>reply(status,{error:code});
const bytes=new TextEncoder();
const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,"0")).join("");
const digest=async text=>hex(await crypto.subtle.digest("SHA-256",bytes.encode(text)));
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const validId=id=>typeof id==="string"&&/^[a-f0-9]{16}$/.test(id);
const validKey=k=>typeof k==="string"&&/^[a-f0-9]{48}$/.test(k);

async function readBody(req){
  if(!req.body||!/^application\/json(?:;|$)/i.test(req.headers.get("content-type")||""))throw Error();
  const reader=req.body.getReader(), decoder=new TextDecoder("utf-8",{fatal:true});
  let size=0,text="";
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if((size+=value.length)>70000){await reader.cancel();throw Error()}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}
function normalize(c){
  if(c?.schemaVersion!==1||c.protocol!=="aab-demo1"||c.gameVersion!==GAME_VERSION||
     !Array.isArray(c.team)||c.team.length!==4||new Set(c.team.map(u=>u.key)).size!==4)throw Error();
  const team=c.team.map(({key,x,y,fw},i)=>{
    if(!Atlas.keys.includes(key)||!Number.isFinite(x)||x<444||x>916||!Number.isFinite(y)||y<184||y>1616||
       c.team.slice(0,i).some(u=>Math.hypot(x-u.x,y-u.y)<52))throw Error();
    return {key,x,y,fw:Atlas.validate(fw,key)};
  });
  const displayName=String(c.displayName||"").replace(/[\p{C}<>]/gu,"").trim().slice(0,32)||"匿名指挥官";
  const config=JSON.stringify({schemaVersion:1,protocol:"aab-demo1",gameVersion:GAME_VERSION,displayName,team,
    hub:CommandAI.validate(c.hub??null)});
  if(bytes.encode(config).length>65536)throw Error();
  return config;
}
async function allowed(db,req,kind){
  const minute=Math.floor(Date.now()/60000);
  const origin=req.headers.get("cf-connecting-ip")||"shared";
  const bucket=await digest(kind+":"+minute+":"+origin);
  const limit=(kind==="write"?20:120)*(origin==="shared"?10:1);
  const row=await db.prepare("INSERT INTO quotas VALUES (?, ?, 1) ON CONFLICT(bucket) DO UPDATE SET uses=uses+1 WHERE uses<? RETURNING uses")
    .bind(bucket,minute,limit).first();
  if(row?.uses===1)await db.prepare("DELETE FROM quotas WHERE minute<?").bind(minute-1).run();
  return !!row;
}
async function handle(req,db){
  const {pathname:path,searchParams:q}=new URL(req.url);
  if(req.method==="OPTIONS")return reply(204);
  if(req.method==="GET"&&(path==="/"||path==="/health")){
    const row=await db.prepare("SELECT count(*) AS entries FROM teams WHERE version=?").bind(GAME_VERSION).first();
    return reply(200,{ok:true,service:"Agentic Auto-Battler Match Pool",gameVersion:GAME_VERSION,entries:row.entries});
  }
  if(req.method==="GET"&&path==="/api/v1/opponents"){
    if(q.get("gameVersion")!==GAME_VERSION)return error(404,"version");
    if(!await allowed(db,req,"read"))return error(429,"rate");
    const exclude=q.get("exclude")||"";
    // Select only a key before loading the potentially large firmware.
    const row=await db.prepare("SELECT id,config,created FROM teams WHERE id=(SELECT id FROM teams WHERE version=? AND id<>? ORDER BY random() LIMIT 1)")
      .bind(GAME_VERSION,exclude).first();
    return row?reply(200,{id:row.id,config:JSON.parse(row.config),createdAt:row.created}):error(404,"empty");
  }
  if(req.method==="POST"&&path==="/api/v1/entries"){
    if(!await allowed(db,req,"write"))return error(429,"rate");
    let input,config;
    try{input=await readBody(req);config=normalize(input.config)}catch{return error(400,"invalid")}
    const now=new Date().toISOString();
    const id=input.entryId??random(8),token=input.deleteToken??random(24);
    if(!validId(id)||!validKey(token))return error(400,"invalid");
    const proof=await digest(token);
    if(input.entryId!=null){
      const row=await db.prepare("UPDATE teams SET config=?,updated=? WHERE id=? AND proof=? AND version=? RETURNING id")
        .bind(config,now,id,proof,GAME_VERSION).first();
      if(!row)return error(403,"owner");
    }else{
      const row=await db.prepare("INSERT INTO teams(id,version,proof,config,created,updated) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM teams)<5000 RETURNING id")
        .bind(id,GAME_VERSION,proof,config,now,now).first();
      if(!row)return error(503,"full");
    }
    return reply(200,{id,deleteToken:token,updatedAt:now});
  }
  const match=path.match(/^\/api\/v1\/entries\/([a-f0-9]{16})$/);
  if(req.method==="DELETE"&&match){
    const token=req.headers.get("x-delete-token");
    if(!validKey(token))return error(403,"owner");
    if(!await allowed(db,req,"delete"))return error(429,"rate");
    const row=await db.prepare("DELETE FROM teams WHERE id=? AND proof=? RETURNING id").bind(match[1],await digest(token)).first();
    return row?reply(200,{ok:true}):error(403,"owner");
  }
  return error(404,"route");
}
export default {
  async fetch(req,env){
    try{return await handle(req,env.DB)}catch{return error(503,"unavailable")}
  }
};
