#!/usr/bin/env node
"use strict";
// Zero-dependency CLI adapter for Agentic Auto-Battler's local external bridge.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),http=require("node:http");
let Brand={id:"agentic-autobattler",name:"Agentic Auto-Battler",zhName:"可编程战术自走棋",dataDir:"AgenticAutoBattler",legacyDataDir:"ForgeArena",cliFile:"aab-cli.cjs",clientHeader:"X-AAB-Client"};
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
    return {url:envUrl.replace(/\/+$/,""),token:envToken};
  }
  const file=defaultLiveFile();
  let raw;
  try{raw=fs.readFileSync(file,"utf8")}
  catch{throw Error("未发现运行中的 "+Brand.name+" 外部接入服务（"+file+" 不存在）。请先启动游戏，并在「战术助手 → 连接」中开启「外部 Agent 接入」。")}
  const info=JSON.parse(raw);
  if(!info?.url||!info?.token)throw Error("接入信息文件损坏："+file);
  return info;
}

function request(info,method,pathname,body){
  const target=new URL(pathname,info.url);
  if(!["127.0.0.1","localhost"].includes(target.hostname))throw Error("仅允许连接本机地址");
  const payload=body===undefined?null:Buffer.from(JSON.stringify(body),"utf8");
  return new Promise((resolve,reject)=>{
    const req=http.request({
      hostname:target.hostname,port:target.port,path:target.pathname+target.search,method,
      headers:{
        Authorization:"Bearer "+info.token,
        [Brand.clientHeader]:"cli",
        ...(payload?{"Content-Type":"application/json; charset=utf-8","Content-Length":payload.length}:{})
      }
    },res=>{
      const chunks=[];
      res.on("data",c=>chunks.push(c));
      res.on("end",()=>{
        const text=Buffer.concat(chunks).toString("utf8");
        let parsed=text;
        try{parsed=JSON.parse(text)}catch{}
        if(res.statusCode>=200&&res.statusCode<300)resolve(parsed);
        else reject(Error((parsed?.error||text||("HTTP "+res.statusCode))+" (HTTP "+res.statusCode+")"));
      });
    });
    req.on("error",e=>reject(Error("无法连接本地游戏服务（"+info.url+"）："+e.message+"。请确认游戏仍在运行。")));
    if(payload)req.write(payload);
    req.end();
  });
}

function readJsonArg(arg){
  if(arg===undefined)return {};
  if(arg==="-")return JSON.parse(fs.readFileSync(0,"utf8"));
  if(arg.startsWith("@"))return JSON.parse(fs.readFileSync(arg.slice(1),"utf8"));
  return JSON.parse(arg);
}

const HELP=`${Brand.name}（${Brand.zhName}）外部 CLI

用法:
  node ${Brand.cliFile} status                           查看连接状态、权限档位与工作区路径
  node ${Brand.cliFile} tools                            列出当前权限下可用工具
  node ${Brand.cliFile} call <tool> [json|@file|-]       调用任意开放工具（支持行内 JSON、@文件 或标准输入 -）

快捷命令:
  state                                               查看当前模式、阶段与双方编队概览
  unit <0-7>                                          查看指定槽位完整配置与实时数据
  rules                                               查询动作、感知、三层大脑、战术程序与中枢原语
  mech <key>                                          查看机种百科与预设
  source <engine.js|data.js|tactics.js> [find] [line] 查询真实引擎源码
  mirrors                                             列出五支原始镜像队
  files [query]                                       列出工作区文件
  read <file>                                         读取工作区文件
  search <query> [folder]                             搜索工作区内容
  report [file]                                       读取最新或指定战报
  decisions <0-7|side:0|side:1> [file] [from] [to]    查单机决策或队级中枢采样/送达
  sim [json|@file|-]                                  运行单局或批量 simulate 实验
  edit <json|@file|->                                 修改部署（支持 {"changes":[...]} 或直接传 [...]）
  control <action>                                    操控对局（需完整操控权限）
`;

async function main(){
  const [cmd,...rest]=process.argv.slice(2);
  if(!cmd||cmd==="help"||cmd==="-h"||cmd==="--help"){process.stdout.write(HELP);return}
  const info=discover();
  let out;
  if(cmd==="status"){
    out=await request(info,"GET","/health");
  }else if(cmd==="tools"){
    out=await request(info,"GET","/tools");
  }else if(cmd==="call"){
    const [tool,arg]=rest;
    if(!tool)throw Error("请指定工具名，例如：call state");
    const res=await request(info,"POST","/call",{tool,args:readJsonArg(arg)});
    out=res.result;
  }else if(cmd==="state"||cmd==="rules"||cmd==="mirrors"){
    out=(await request(info,"POST","/call",{tool:cmd,args:{}})).result;
  }else if(cmd==="unit"){
    out=(await request(info,"POST","/call",{tool:"unit",args:{id:Number(rest[0])}})).result;
  }else if(cmd==="mech"){
    out=(await request(info,"POST","/call",{tool:"mech",args:{key:rest[0]}})).result;
  }else if(cmd==="source"){
    const [file,find,line,count]=rest;
    const args={file,...(find?{find}:{}),...(line?{line:Number(line)}:{}),...(count?{count:Number(count)}:{})};
    out=(await request(info,"POST","/call",{tool:"source",args})).result;
  }else if(cmd==="files"){
    out=(await request(info,"POST","/call",{tool:"files",args:rest[0]?{query:rest[0]}:{}})).result;
  }else if(cmd==="read"){
    out=(await request(info,"POST","/call",{tool:"read",args:{file:rest[0]}})).result;
  }else if(cmd==="search"){
    out=(await request(info,"POST","/call",{tool:"search",args:{query:rest[0],...(rest[1]?{folder:rest[1]}:{})}})).result;
  }else if(cmd==="report"){
    out=(await request(info,"POST","/call",{tool:"report",args:rest[0]?{file:rest[0]}:{}})).result;
  }else if(cmd==="decisions"){
    const [target,file,from,to]=rest;
    if(!target)throw Error("用法：decisions <0-7|side:0|side:1> [file] [from] [to]");
    const args={...(file?{file}:{}),...(from!==undefined?{from:Number(from)}:{}),...(to!==undefined?{to:Number(to)}:{})};
    if(target.startsWith("side:"))args.side=Number(target.slice(5));
    else args.id=Number(target);
    out=(await request(info,"POST","/call",{tool:"decisions",args})).result;
  }else if(cmd==="sim"||cmd==="simulate"){
    out=(await request(info,"POST","/call",{tool:"simulate",args:readJsonArg(rest[0])})).result;
  }else if(cmd==="edit"){
    const parsed=readJsonArg(rest[0]);
    const args=Array.isArray(parsed)?{changes:parsed}:parsed;
    out=(await request(info,"POST","/call",{tool:"edit",args})).result;
  }else if(cmd==="control"){
    out=(await request(info,"POST","/call",{tool:"control",args:{action:rest[0]}})).result;
  }else{
    throw Error("未知命令 "+cmd+"（运行 help 查看用法，或使用 call "+cmd+"）");
  }
  process.stdout.write((typeof out==="string"?out:JSON.stringify(out,null,2))+"\n");
}

main().catch(err=>{
  process.stderr.write("错误："+(err?.message||String(err))+"\n");
  process.exit(1);
});
