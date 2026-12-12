"use strict";
// Local-only unified external access bridge (HTTP JSON + Streamable HTTP MCP).
// Disabled by default; binds strictly to 127.0.0.1 with bearer token and Origin/Host checks.
const http=require("node:http"),crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
const {ipcMain}=require("electron");
const Brand=require("../brand.js");
const TIERS=["readonly","collaborate","full"];
const DEFAULT_PORT=47832;
const MAX_BODY=2*1024*1024;

function randomToken(){return crypto.randomBytes(24).toString("hex")}
function atomicWriteSync(file,text){
  const tmp=file+"."+crypto.randomUUID()+".tmp";
  fs.writeFileSync(tmp,text,{encoding:"utf8",flag:"wx"});
  try{fs.renameSync(tmp,file)}
  catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}
}
function safeEqual(a,b){
  if(typeof a!=="string"||typeof b!=="string")return false;
  const ba=Buffer.from(a,"utf8"),bb=Buffer.from(b,"utf8");
  return ba.length===bb.length&&crypto.timingSafeEqual(ba,bb);
}

module.exports=async function createBridge({profile,workspaceRoot,gameRoot,version,isTest,getWindow}){
  const configFile=path.join(profile,"bridge.json");
  const liveFile=path.join(profile,"bridge-live.json");
  const cliPath=path.join(gameRoot,"external",Brand.cliFile);
  const mcpScriptPath=path.join(gameRoot,"external",Brand.mcpFile);
  const skillPath=path.join(gameRoot,"external","SKILL.md");

  let config={enabled:false,tier:"collaborate",port:isTest?0:DEFAULT_PORT,token:randomToken()};
  try{
    const saved=JSON.parse(fs.readFileSync(configFile,"utf8"));
    if(saved&&typeof saved==="object"){
      if(typeof saved.enabled==="boolean")config.enabled=saved.enabled;
      if(TIERS.includes(saved.tier))config.tier=saved.tier;
      if(!isTest&&Number.isInteger(saved.port)&&saved.port>=0&&saved.port<=65535)config.port=saved.port;
      if(typeof saved.token==="string"&&saved.token.length>=24)config.token=saved.token;
    }
  }catch{}

  let server=null,actualPort=0,lastError="";
  const inflight=new Map();

  function saveConfig(){
    atomicWriteSync(configFile,JSON.stringify(config,null,2));
  }
  function removeLiveFile(){
    try{fs.unlinkSync(liveFile)}catch{}
  }
  function writeLiveFile(){
    if(!server||!actualPort)return;
    const url="http://127.0.0.1:"+actualPort;
    atomicWriteSync(liveFile,JSON.stringify({
      pid:process.pid,name:Brand.id,version,tier:config.tier,
      url,mcpUrl:url+"/mcp",token:config.token,
      workspace:workspaceRoot,gameRoot,cliPath,mcpScriptPath,skillPath,
      startedAt:new Date().toISOString()
    },null,2));
  }
  function status(){
    const running=Boolean(server&&actualPort);
    const url=running?"http://127.0.0.1:"+actualPort:"";
    return {
      enabled:config.enabled,running,tier:config.tier,port:config.port,actualPort,
      url,mcpUrl:url?url+"/mcp":"",token:config.token,liveFile,
      cliPath,mcpScriptPath,skillPath,workspace:workspaceRoot,error:lastError
    };
  }

  ipcMain.on("forge-bridge-reply",(event,msg)=>{
    if(!event.senderFrame?.url.startsWith("forge://arena/"))return;
    const entry=inflight.get(msg?.id);
    if(!entry)return;
    inflight.delete(msg.id);
    clearTimeout(entry.timer);
    if(msg.ok)entry.resolve(msg.result);
    else{
      const err=Error(msg.error||"工具执行失败");
      if(msg.code)err.code=msg.code;
      entry.reject(err);
    }
  });

  function callRenderer(op,payload,timeoutMs=25000){
    const win=getWindow();
    if(!win||win.isDestroyed())return Promise.reject(Object.assign(Error("游戏窗口尚未就绪"),{code:503}));
    const id=crypto.randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{
        inflight.delete(id);
        reject(Object.assign(Error("游戏窗口响应超时"),{code:504}));
      },timeoutMs);
      inflight.set(id,{resolve,reject,timer});
      try{
        win.webContents.send("forge-bridge-request",{id,op,payload});
      }catch(e){
        inflight.delete(id);clearTimeout(timer);reject(e);
      }
    });
  }

  function sendJson(res,code,body){
    const text=JSON.stringify(body);
    res.writeHead(code,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
    res.end(text);
  }

  function readBody(req){
    return new Promise((resolve,reject)=>{
      let size=0;const chunks=[];
      req.on("data",chunk=>{
        size+=chunk.length;
        if(size>MAX_BODY){reject(Object.assign(Error("请求体过大（上限 2 MB）"),{code:413}));req.destroy();return}
        chunks.push(chunk);
      });
      req.on("end",()=>resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error",reject);
    });
  }

  function checkSecurity(req,res){
    if(req.headers.origin){
      sendJson(res,403,{ok:false,error:"禁止浏览器跨域来源访问本地接口"});
      return false;
    }
    const host=String(req.headers.host||"");
    if(host&&!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)){
      sendJson(res,403,{ok:false,error:"Host 头无效，仅允许本机 127.0.0.1 访问"});
      return false;
    }
    const auth=String(req.headers.authorization||"");
    const prefix="Bearer ";
    if(!auth.startsWith(prefix)||!safeEqual(auth.slice(prefix.length).trim(),config.token)){
      sendJson(res,401,{ok:false,error:"缺少或无效的访问令牌（Authorization: Bearer <token>）"});
      return false;
    }
    return true;
  }

  async function handleRpcMessage(msg,source){
    if(!msg||typeof msg!=="object"||msg.jsonrpc!=="2.0"||typeof msg.method!=="string"){
      return {jsonrpc:"2.0",id:msg?.id??null,error:{code:-32600,message:"Invalid JSON-RPC 2.0 Request"}};
    }
    const hasId=Object.hasOwn(msg,"id")&&msg.id!==undefined;
    const {id,method,params={}}=msg;
    if(method==="notifications/initialized"||method==="notifications/cancelled"||!hasId){
      return null;
    }
    try{
      if(method==="initialize"){
        const protocolVersion=typeof params.protocolVersion==="string"?params.protocolVersion:"2025-03-26";
        return {
          jsonrpc:"2.0",id,
          result:{
            protocolVersion,
            capabilities:{tools:{listChanged:false}},
            serverInfo:{name:Brand.id,version},
            instructions:Brand.name+"（"+Brand.zhName+"）本地实时接口。可先调用 state 与 rules 了解当前局面、三层机甲大脑、战术程序与队级战术中枢原语，再查询、仿真或协同修改部署。"
          }
        };
      }
      if(method==="ping")return {jsonrpc:"2.0",id,result:{}};
      if(method==="tools/list"){
        const {tools}=await callRenderer("listTools",{tier:config.tier});
        return {
          jsonrpc:"2.0",id,
          result:{tools:tools.map(t=>({name:t.name,description:t.description,inputSchema:t.parameters}))}
        };
      }
      if(method==="tools/call"){
        const name=params?.name,args=params?.arguments&&typeof params.arguments==="object"?params.arguments:{};
        if(typeof name!=="string"||!name){
          return {jsonrpc:"2.0",id,error:{code:-32602,message:"缺少工具名 params.name"}};
        }
        const timeout=(name==="simulate"||name==="wait")?120000:25000;
        try{
          const result=await callRenderer("callTool",{tool:name,args,tier:config.tier,source},timeout);
          return {
            jsonrpc:"2.0",id,
            result:{
              content:[{type:"text",text:typeof result==="string"?result:JSON.stringify(result,null,2)}],
              isError:false
            }
          };
        }catch(e){
          return {
            jsonrpc:"2.0",id,
            result:{
              content:[{type:"text",text:String(e.message||e)}],
              isError:true
            }
          };
        }
      }
      return {jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found: "+method}};
    }catch(e){
      return {jsonrpc:"2.0",id,error:{code:-32603,message:String(e.message||e)}};
    }
  }

  async function handleRequest(req,res){
    if(!checkSecurity(req,res))return;
    const url=new URL(req.url||"/","http://127.0.0.1");
    const pathname=url.pathname;
    const source=String(req.headers[Brand.clientHeader.toLowerCase()]||req.headers[Brand.legacyClientHeader.toLowerCase()]||"").slice(0,40)||"external";
    try{
      if(req.method==="GET"&&pathname==="/health"){
        const s=status();
        return sendJson(res,200,{ok:true,name:Brand.id,version,tier:s.tier,url:s.url,mcpUrl:s.mcpUrl,workspace:s.workspace,cliPath:s.cliPath,skillPath:s.skillPath});
      }
      if(req.method==="GET"&&pathname==="/tools"){
        const data=await callRenderer("listTools",{tier:config.tier});
        return sendJson(res,200,{ok:true,tier:config.tier,tools:data.tools});
      }
      if(req.method==="POST"&&pathname==="/call"){
        const raw=await readBody(req);
        let body;
        try{body=raw?JSON.parse(raw):{}}catch{return sendJson(res,400,{ok:false,error:"JSON 解析失败"})}
        const tool=body.tool;
        if(typeof tool!=="string"||!tool)return sendJson(res,400,{ok:false,error:"缺少 tool 字段"});
        const args=body.args&&typeof body.args==="object"&&!Array.isArray(body.args)
          ? body.args
          : Object.fromEntries(Object.entries(body).filter(([k])=>k!=="tool"));
        const timeout=(tool==="simulate"||tool==="wait")?120000:25000;
        const result=await callRenderer("callTool",{tool,args,tier:config.tier,source},timeout);
        return sendJson(res,200,{ok:true,tool,tier:config.tier,result});
      }
      if(pathname==="/mcp"){
        if(req.method==="DELETE"){res.writeHead(204);res.end();return}
        if(req.method!=="POST"){
          res.writeHead(405,{"Allow":"POST, DELETE","Content-Type":"application/json; charset=utf-8"});
          res.end(JSON.stringify({error:"Streamable HTTP MCP expects POST"}));
          return;
        }
        const raw=await readBody(req);
        let payload;
        try{payload=JSON.parse(raw)}catch{
          return sendJson(res,400,{jsonrpc:"2.0",id:null,error:{code:-32700,message:"Parse error"}});
        }
        if(Array.isArray(payload)){
          const replies=(await Promise.all(payload.map(m=>handleRpcMessage(m,source==="external"?"mcp":source)))).filter(Boolean);
          if(!replies.length){res.writeHead(202);res.end();return}
          return sendJson(res,200,replies);
        }
        const reply=await handleRpcMessage(payload,source==="external"?"mcp":source);
        if(!reply){res.writeHead(202);res.end();return}
        return sendJson(res,200,reply);
      }
      sendJson(res,404,{ok:false,error:"未知接口 "+pathname});
    }catch(e){
      const code=Number.isInteger(e.code)&&e.code>=400&&e.code<600?e.code:400;
      sendJson(res,code,{ok:false,error:String(e.message||e)});
    }
  }

  function listenOn(srv,port){
    return new Promise((resolve,reject)=>{
      const onErr=err=>{srv.off("listening",onOk);reject(err)};
      const onOk=()=>{srv.off("error",onErr);resolve(srv.address().port)};
      srv.once("error",onErr);
      srv.once("listening",onOk);
      srv.listen(port,"127.0.0.1");
    });
  }

  async function stop(){
    removeLiveFile();
    for(const [id,entry] of inflight.entries()){
      clearTimeout(entry.timer);
      entry.reject(Object.assign(Error("本地接入服务已关闭"),{code:503}));
      inflight.delete(id);
    }
    if(!server){actualPort=0;return}
    const closing=server;server=null;actualPort=0;
    await new Promise(resolve=>{closing.close(()=>resolve())});
  }

  async function start(){
    await stop();
    lastError="";
    const srv=http.createServer((req,res)=>{handleRequest(req,res).catch(e=>sendJson(res,500,{ok:false,error:String(e.message||e)}))});
    try{
      const preferred=isTest?0:config.port;
      try{actualPort=await listenOn(srv,preferred)}
      catch(e){
        if(preferred!==0&&(e.code==="EADDRINUSE"||e.code==="EACCES")){
          actualPort=await listenOn(srv,0);
        }else throw e;
      }
      server=srv;
      writeLiveFile();
    }catch(e){
      lastError=String(e.message||e);
      try{srv.close()}catch{}
      throw e;
    }
  }

  async function configure(patch={}){
    if(patch.tier!==undefined){
      if(!TIERS.includes(patch.tier))throw Error("权限档位需为 readonly / collaborate / full");
      config.tier=patch.tier;
    }
    let portChanged=false;
    if(patch.port!==undefined&&!isTest){
      const p=Number(patch.port);
      if(!Number.isInteger(p)||p<0||p>65535)throw Error("端口需为 0–65535 整数");
      if(p!==config.port){config.port=p;portChanged=true}
    }
    if(patch.enabled!==undefined)config.enabled=Boolean(patch.enabled);
    saveConfig();
    if(config.enabled){
      if(!server||portChanged)await start();
      else writeLiveFile();
    }else{
      lastError="";
      await stop();
    }
    return status();
  }

  async function rotateToken(){
    config.token=randomToken();
    saveConfig();
    if(server)writeLiveFile();
    return status();
  }

  ipcMain.handle("forge-bridge",async(event,op,arg)=>{
    if(!event.senderFrame?.url.startsWith("forge://arena/"))throw Error("来源无效");
    if(op==="status")return status();
    if(op==="configure")return configure(arg||{});
    if(op==="rotateToken")return rotateToken();
    throw Error("未知桥接操作 "+op);
  });

  if(config.enabled){
    try{await start()}
    catch(e){lastError=String(e.message||e)}
  }

  return {status,configure,rotateToken,stop};
};
