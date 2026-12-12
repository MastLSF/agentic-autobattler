"use strict";
const fs=require("node:fs/promises"),path=require("node:path");
const {ipcMain,shell,net,safeStorage}=require("electron");
const folders=["memory","skills","plans","firmware","reports","experiments","chats","teams"];
module.exports=async function workspace(root,game){
  const OnboardingSkill=require(path.join(game,"onboarding-skill.js"));
  await Promise.all(folders.map(d=>fs.mkdir(path.join(root,d),{recursive:true})));
  root=await fs.realpath(root);
  const pending=new Map();
  const connections=path.join(path.dirname(root),"connections.enc");
  async function atomicWrite(file,content){
    const temp=file+"."+require("node:crypto").randomUUID()+".tmp";
    await fs.writeFile(temp,content,{flag:"wx"});
    try{await fs.rename(temp,file)}
    catch(e){await fs.unlink(temp).catch(()=>{});throw e}
  }
  function file(name){
    const [dir,base,...rest]=String(name).split("/");
    if(!folders.includes(dir)||rest.length||!base||!/^[-_ .\p{L}\p{N}]+\.(md|json)$/u.test(base)||base.startsWith("."))throw Error("文件名无效");
    return path.join(root,dir,base);
  }
  async function check(p){
    if((await fs.realpath(path.dirname(p))).toLowerCase()!==path.dirname(p).toLowerCase())throw Error("目录链接不可用");
    try{if(!(await fs.lstat(p)).isFile())throw Error("需要普通文件")}catch(e){if(e.code!=="ENOENT")throw e}
  }
  const seedMarker=path.join(root,OnboardingSkill.marker);
  try{await fs.access(seedMarker)}catch(e){
    if(e.code==="ENOENT"){
      const target=file(OnboardingSkill.file);
      try{await fs.access(target)}catch(err){if(err.code==="ENOENT")await atomicWrite(target,OnboardingSkill.content)}
      await atomicWrite(seedMarker,new Date().toISOString()+"\n");
    }
  }
  ipcMain.handle("forge-workspace",async(event,op,a,b,c,d)=>{
    if(!event.senderFrame?.url.startsWith("forge://arena/"))throw Error("来源无效");
    if(op==="connectionsAvailable")return safeStorage.isAsyncEncryptionAvailable();
    if(op==="loadConnections"){
      try{
        const encrypted=await fs.readFile(connections);
        const {result}=await safeStorage.decryptStringAsync(encrypted);
        return result;
      }catch(e){
        if(e.code==="ENOENT")return "[]";
        throw Error("本机无法解密已保存的 API 配置");
      }
    }
    if(op==="saveConnections"){
      if(typeof a!=="string"||Buffer.byteLength(a)>512000)throw Error("API 配置过大");
      if(!await safeStorage.isAsyncEncryptionAvailable())throw Error("系统加密暂不可用");
      await atomicWrite(connections,await safeStorage.encryptStringAsync(a));
      return true;
    }
    if(op==="trashChat"){
      if(typeof a!=="string"||!a.startsWith("chats/")||!a.endsWith(".json"))throw Error("只能移除会话");
      const p=file(a);await check(p);await shell.trashItem(p);return true;
    }
    if(op==="open")return shell.openPath(root);
    if(op==="list"){
      const names=[];
      for(const dir of folders)for(const item of await fs.readdir(path.join(root,dir),{withFileTypes:true})){
        if(item.isFile()&&/\.(md|json)$/.test(item.name))names.push(dir+"/"+item.name);
      }
      return names.sort();
    }
    if(op==="listMeta"){
      const targetFolders=typeof a==="string"&&folders.includes(a)?[a]:folders;
      const entries=[];
      await Promise.all(targetFolders.map(async dir=>{
        const list=await fs.readdir(path.join(root,dir),{withFileTypes:true});
        await Promise.all(list.map(async item=>{
          if(!item.isFile()||!/\.(md|json)$/.test(item.name))return;
          const full=path.join(root,dir,item.name);
          let mtimeMs=0;
          try{mtimeMs=(await fs.stat(full)).mtimeMs}catch{}
          entries.push({name:dir+"/"+item.name,mtimeMs});
        }));
      }));
      entries.sort((x,y)=>y.mtimeMs-x.mtimeMs||y.name.localeCompare(x.name));
      return entries;
    }
    if(op==="source"&&["engine.js","data.js","tactics.js"].includes(a))return fs.readFile(path.join(game,a),"utf8");
    if(op==="read"||op==="write"){
      const p=file(a);await check(p);
      if(op==="read")return fs.readFile(p,"utf8");
      if(typeof b!=="string")throw Error("需要文本");
      await atomicWrite(p,b);return true;
    }
    if(op==="remove"){
      if(typeof a!=="string"||!/^skills\/[-_ .\p{L}\p{N}]+\.md$/u.test(a))throw Error("仅允许移除 skills/*.md 技能文件");
      const p=file(a);await check(p);
      try{await fs.unlink(p)}catch(e){if(e.code==="ENOENT")throw Error("文件不存在");throw e}
      return true;
    }
    if(op==="cancel"){pending.get(a)?.abort();return}
    if(op==="model"){
      const url=new URL(b);
      if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)))throw Error("仅允许 HTTPS 或本地 HTTP");
      const controller=new AbortController();pending.set(a,controller);
      try{
        const response=await net.fetch(url.href,{method:"POST",headers:c,body:d,redirect:"error",credentials:"omit",signal:controller.signal});
        if(response.ok&&response.body&&response.headers.get("content-type")?.includes("text/event-stream")){
          let text="";
          for await(const part of response.body.pipeThrough(new TextDecoderStream())){
            text+=part;event.sender.send("forge-stream-"+a,part);
          }
          return {status:response.status,text};
        }
        return {status:response.status,text:await response.text()};
      }finally{pending.delete(a)}
    }
    throw Error("未知操作");
  });
};
