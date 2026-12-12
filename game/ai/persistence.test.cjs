"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const AIProfiles=require("./profiles.js"),AISessions=require("./sessions.js"),AISkills=require("./skills.js");
function storage(){
  const cells=new Map();
  return {getItem:key=>cells.get(key),setItem:(key,value)=>cells.set(key,value)};
}
test("普通存储只留连接参数，加密存储按用户选择保存密钥",async()=>{
  const plain=storage(),profile={id:"a",name:"Local",provider:"openai",config:{base:"https://example.test",model:"m",key:"stray"},key:"secret"};
  const options={storage:plain,key:"profiles",providers:["openai"]};
  const browser=AIProfiles.create(options);
  await browser.load();await browser.save(profile,{rememberKey:true});
  const restored=AIProfiles.create(options);await restored.load();
  assert.deepEqual(restored.get("a").config,{base:"https://example.test",model:"m"});
  assert.ok(!plain.getItem("profiles").includes("secret"));
  assert.equal(restored.get("a").key,undefined);
  let contents;
  options.vault={available:()=>true,read:()=>contents,write:data=>{contents=data}};
  const desktop=AIProfiles.create(options);await desktop.load();await desktop.save(profile,{rememberKey:true});
  const reopened=AIProfiles.create(options);await reopened.load();
  assert.equal(reopened.get("a").key,"secret");
  await reopened.save(profile);
  assert.ok(!contents.includes("secret"));
  await reopened.remove("a");assert.equal(contents,"[]");
});
test("旧会话、并发追加保存、归档恢复与删除使用同一个 ID",async()=>{
  const id="chats/legacy.json",older=[{role:"user",text:"旧会话",time:"2026-01-01"}];
  const disk=new Map([[id,JSON.stringify(older)]]),metadata=storage();
  const options={metadata,metadataKey:"chat-index",prefix:"chats/",io:{
    list:()=>[...disk.keys()],read:key=>disk.get(key),
    async write(key,data){if(JSON.parse(data).length===1)await new Promise(r=>setTimeout(r,20));disk.set(key,data)},
    remove:key=>disk.delete(key)
  }};
  const sessions=AISessions.create(options);
  assert.equal((await sessions.catalog())[0].title,"旧会话");
  const newer=[...older,{role:"assistant",text:"较新的回复",time:"2026-01-02"}];
  await Promise.all([sessions.save(id,older),sessions.save(id,newer)]);
  assert.deepEqual(await sessions.load(id),newer);
  sessions.patch(id,{title:"已改名",archived:true});
  const reopened=AISessions.create(options);
  assert.equal((await reopened.catalog()).length,0);
  assert.equal((await reopened.catalog({archived:true}))[0].title,"已改名");
  reopened.patch(id,{archived:false});
  assert.equal((await reopened.catalog())[0].id,id);
  await reopened.remove(id);
  assert.equal(disk.size,0);
});
test("一次性初始技能按标记落盘、安全移除且重启不复活",async()=>{
  const disk=new Map([["memory/preferences.md","keep"]]),markers=storage();
  const io={list:()=>[...disk.keys()],read:k=>disk.get(k),write:(k,v)=>disk.set(k,v),remove:k=>disk.delete(k)};
  const opts={io,markerStore:markers,seeds:[{file:"skills/新手引导.md",content:"# 引导\n先介绍工具",markerKey:"seed.v1"}]};
  const skills=AISkills.create(opts);
  assert.deepEqual(await skills.seed(),["skills/新手引导.md"]);
  assert.equal((await skills.active(["skills/新手引导.md"]))[0].content,"# 引导\n先介绍工具");
  await assert.rejects(()=>skills.remove("memory/preferences.md"),/仅允许移除/);
  await assert.rejects(()=>skills.remove("skills/新手引导.md",{allow:()=>false,denyMessage:"无权移除"}),/无权移除/);
  const removed=await skills.remove("skills/新手引导.md",{reason:"用户已了解"});
  assert.deepEqual(removed,{removed:"skills/新手引导.md",reason:"用户已了解"});
  assert.deepEqual(await skills.active(["skills/新手引导.md"]),[]);
  const reopened=AISkills.create(opts);
  assert.deepEqual(await reopened.seed(),[]);
  assert.equal(disk.has("skills/新手引导.md"),false);
  assert.equal(disk.get("memory/preferences.md"),"keep");
});
