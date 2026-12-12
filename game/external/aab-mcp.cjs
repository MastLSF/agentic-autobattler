#!/usr/bin/env node
"use strict";
// Zero-dependency stdio MCP adapter forwarding JSON-RPC 2.0 to Agentic Auto-Battler's local bridge.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),http=require("node:http");
let Brand={id:"agentic-autobattler",name:"Agentic Auto-Battler",zhName:"可编程战术自走棋",dataDir:"AgenticAutoBattler",legacyDataDir:"ForgeArena",clientHeader:"X-AAB-Client"};
try{Brand=require("../brand.js")}catch{}

function livePathFor(dirName){
  if(process.platform==="win32"){
    const appData=process.env.APPDATA||path.join(os.homedir(),"AppData","Roaming");
    return path.join(appData,dirName,"bridge-live.json");
  }
  if(process.platform==="darwin"){
    return path.join(os.homedir(),"Library","Application Support",dirName,"bridge-live.json");
  }
  return path.join(process.env.XDG_CONFIG_HOME||path.join(os.homedir(),".config"),dirName,"bridge-live.json");
}

function defaultLiveFile(){
  if(process.env.AAB_BRIDGE_FILE)return process.env.AAB_BRIDGE_FILE;
  if(process.env.FORGE_BRIDGE_FILE)return process.env.FORGE_BRIDGE_FILE;
  const primary=livePathFor(Brand.dataDir);
  if(fs.existsSync(primary)||!Brand.legacyDataDir)return primary;
  const legacy=livePathFor(Brand.legacyDataDir);
  return fs.existsSync(legacy)?legacy:primary;
}

function discover(){
  const envUrl=process.env.AAB_BRIDGE_URL||process.env.FORGE_BRIDGE_URL;
  const envToken=process.env.AAB_BRIDGE_TOKEN||process.env.FORGE_BRIDGE_TOKEN;
  if(envUrl&&envToken){
    const url=envUrl.replace(/\/+$/,"");
    return {mcpUrl:url.endsWith("/mcp")?url:url+"/mcp",token:envToken};
  }
  const file=defaultLiveFile();
  let raw;
  try{raw=fs.readFileSync(file,"utf8")}
  catch{return null}
  try{
    const info=JSON.parse(raw);
    return info?.mcpUrl&&info?.token?info:null;
  }catch{return null}
}

function forward(info,msg){
  const target=new URL(info.mcpUrl);
  if(!["127.0.0.1","localhost"].includes(target.hostname))return Promise.reject(Error("仅允许连接本机地址"));
  const payload=Buffer.from(JSON.stringify(msg),"utf8");
  return new Promise((resolve,reject)=>{
    const req=http.request({
      hostname:target.hostname,port:target.port,path:target.pathname+target.search,method:"POST",
      headers:{
        Authorization:"Bearer "+info.token,
        [Brand.clientHeader]:"mcp-stdio",
        "Content-Type":"application/json; charset=utf-8",
        "Content-Length":payload.length
      }
    },res=>{
      const chunks=[];
      res.on("data",c=>chunks.push(c));
      res.on("end",()=>{
        if(res.statusCode===202||res.statusCode===204){resolve(null);return}
        const text=Buffer.concat(chunks).toString("utf8");
        try{
          const parsed=JSON.parse(text);
          if(res.statusCode>=200&&res.statusCode<300)resolve(parsed);
          else reject(Error(parsed?.error?.message||parsed?.error||("HTTP "+res.statusCode)));
        }catch{
          reject(Error(text||("HTTP "+res.statusCode)));
        }
      });
    });
    req.on("error",e=>reject(e));
    req.write(payload);
    req.end();
  });
}

function send(obj){
  if(obj!=null)process.stdout.write(JSON.stringify(obj)+"\n");
}

async function handle(msg){
  if(!msg||typeof msg!=="object")return;
  const hasId=Object.hasOwn(msg,"id")&&msg.id!==undefined;
  const info=discover();
  if(!info){
    if(!hasId)return;
    if(msg.method==="initialize"){
      send({
        jsonrpc:"2.0",id:msg.id,
        result:{
          protocolVersion:typeof msg.params?.protocolVersion==="string"?msg.params.protocolVersion:"2025-03-26",
          capabilities:{tools:{listChanged:false}},
          serverInfo:{name:Brand.id,version:"offline"},
          instructions:"当前未检测到运行中的 "+Brand.name+" 本地接入服务。请先启动桌面客户端并在「战术助手 → 连接」开启「外部 Agent 接入」，随后即可直接调用工具。"
        }
      });
      return;
    }
    if(msg.method==="ping"){send({jsonrpc:"2.0",id:msg.id,result:{}});return}
    const hint="未检测到运行中的 "+Brand.name+" 外部接入服务，请先启动客户端并在「战术助手 → 连接」中开启「外部 Agent 接入」。";
    if(msg.method==="tools/call"){
      send({jsonrpc:"2.0",id:msg.id,result:{content:[{type:"text",text:hint}],isError:true}});
      return;
    }
    send({jsonrpc:"2.0",id:msg.id,error:{code:-32000,message:hint}});
    return;
  }
  try{
    const reply=await forward(info,msg);
    if(hasId&&reply)send(reply);
  }catch(e){
    if(!hasId)return;
    if(msg.method==="initialize"){
      send({
        jsonrpc:"2.0",id:msg.id,
        result:{
          protocolVersion:typeof msg.params?.protocolVersion==="string"?msg.params.protocolVersion:"2025-03-26",
          capabilities:{tools:{listChanged:false}},
          serverInfo:{name:Brand.id,version:"unreachable"},
          instructions:"本地接入服务暂不可达："+String(e.message||e)
        }
      });
      return;
    }
    send({jsonrpc:"2.0",id:msg.id,error:{code:-32000,message:"本地游戏桥接调用失败："+String(e.message||e)}});
  }
}

let buffer="",chain=Promise.resolve();
process.stdin.setEncoding("utf8");
process.stdin.on("data",chunk=>{
  buffer+=chunk;
  for(;;){
    const nl=buffer.indexOf("\n");
    if(nl<0)break;
    const line=buffer.slice(0,nl).trim();
    buffer=buffer.slice(nl+1);
    if(!line)continue;
    let msg;
    try{msg=JSON.parse(line)}catch{
      send({jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}});
      continue;
    }
    chain=chain.then(()=>handle(msg),()=>handle(msg));
  }
});
process.stdin.on("end",()=>{chain.finally(()=>process.exit(0))});
