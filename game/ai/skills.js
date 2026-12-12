"use strict";

// Manage workspace skill markdown files: path validation, one-time initial seeding, active content loading, and scoped removal.
const AISkills={
  isValid(file,prefix="skills/"){
    if(typeof file!=="string"||!file.startsWith(prefix))return false;
    const base=file.slice(prefix.length);
    return !!base&&!base.startsWith(".")&&/^[-_ .\p{L}\p{N}]+\.md$/u.test(base);
  },
  create({io,prefix="skills/",markerStore=null,seeds=[],maxChars=4000}){
    const valid=file=>AISkills.isValid(file,prefix);
    async function seed(){
      const created=[];
      if(!seeds.length)return created;
      const existing=new Set(await io.list());
      for(const item of seeds){
        if(!item||!valid(item.file)||typeof item.content!=="string")continue;
        const key=item.markerKey;
        let seeded=false;
        if(markerStore&&key){try{seeded=markerStore.getItem(key)==="1"}catch{}}
        if(seeded)continue;
        if(!existing.has(item.file)){
          await io.write(item.file,item.content);
          existing.add(item.file);
          created.push(item.file);
        }
        if(markerStore&&key){try{markerStore.setItem(key,"1")}catch{}}
      }
      return created;
    }
    async function active(targetFiles,files){
      const list=files??await io.list();
      const set=new Set(list),out=[];
      for(const file of targetFiles||[]){
        if(!valid(file)||!set.has(file))continue;
        const content=(await io.read(file)).slice(0,maxChars);
        if(content)out.push({file,content});
      }
      return out;
    }
    async function remove(file,{allow,denyMessage="当前权限不允许移除该技能",reason=""}={}){
      if(!valid(file))throw Error("仅允许移除 "+prefix+"*.md 技能文件");
      if(typeof allow==="function"&&!allow(file))throw Error(denyMessage);
      const list=await io.list();
      if(!list.includes(file))throw Error("技能文件不存在："+file);
      await io.remove(file);
      return {removed:file,reason:String(reason||"").slice(0,200)};
    }
    return {
      isValid:valid,
      seed,
      active,
      remove,
      async list(){return (await io.list()).filter(valid)}
    };
  }
};
if(typeof module!=="undefined")module.exports=AISkills;
