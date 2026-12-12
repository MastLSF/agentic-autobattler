"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
const M=require("./model.js"),Loop=require("./loop.js");
const tool={name:"read",description:"read object",parameters:{type:"object",properties:{}}};
const config={model:"demo",effort:"high",thoughts:true};
function session(provider,replies,check,extra={}){
  let index=0;
  return M.session({...config,provider,...extra},{system:"role",compat:"text mode",tools:[tool],transport:async(c,b)=>{
    check(b,index);const r=replies[index++];if(r instanceof Error)throw r;return r;
  }});
}
const chat=message=>({choices:[{message}]});
test("DeepSeek effort and tool continuation preserve IDs and provider fields",async()=>{
  const msg={role:"assistant",reasoning_content:"visible",tool_calls:[{id:"a",type:"function",function:{name:"read",arguments:"{}"}}]};
  const s=session("openai",[chat(msg),chat({content:"**done**"})],(b,i)=>{
    assert.equal(b.reasoning_effort,"max");assert.equal(b.thinking.type,"enabled");
    if(i){assert.equal(b.messages.at(-2).reasoning_content,"visible");assert.equal(b.messages.at(-1).tool_call_id,"a")}
  },{effort:"max",thinkingMode:"enabled"});
  const first=await s.next("hello");assert.equal(first.meta.thought,"visible");s.submit([{result:1}]);
  assert.equal((await s.next("{}")).answer,"**done**");
});
test("Responses carries encrypted state without displaying it",async()=>{
  const s=session("responses",[{output:[{type:"reasoning",encrypted_content:"opaque",summary:[{text:"summary"}]},{type:"function_call",name:"read",arguments:"{}",call_id:"abc"}]},
    {output:[{type:"message",content:[{type:"output_text",text:"ok"}]}]}],(b,i)=>{
    assert.equal(b.reasoning.summary,"auto");assert.equal(b.store,false);assert.equal(b.tools[0].strict,false);
    if(i){assert.equal(b.input[1].encrypted_content,"opaque");assert.equal(b.input.at(-1).call_id,"abc")}
  });
  const r=await s.next("hello");assert.equal(r.meta.thought,"summary");assert.ok(!JSON.stringify(r).includes("opaque"));
  s.submit([{result:1}]);assert.equal((await s.next("{}")).answer,"ok");
});
test("Gemini keeps signed parts, separates budget and level",async()=>{
  const s=session("gemini",[{candidates:[{content:{parts:[{thought:true,text:"summary"},{thoughtSignature:"opaque",functionCall:{name:"read",args:{},id:"g"}}]}}]},
    {candidates:[{content:{parts:[{text:"done"}]}}]}],(b,i)=>{
    assert.deepEqual(b.generationConfig.thinkingConfig,{thinkingBudget:1024,includeThoughts:true});
    if(i){assert.equal(b.contents[1].parts[1].thoughtSignature,"opaque");assert.equal(b.contents[2].parts[0].functionResponse.id,"g")}
  },{effort:"budget",thinkingBudget:1024});
  assert.equal((await s.next("hello")).meta.thought,"summary");s.submit([{result:1}]);await s.next("{}");
});
test("text fallback only on unsupported tools and ordinary prose needs no JSON",async()=>{
  const s=session("openai",[Object.assign(Error("tools not supported"),{status:400}),chat({content:"第一行\n第二行"})],(b,i)=>{if(i)assert.ok(!b.tools)});
  const r=await s.next("hi");assert.ok(r.meta.fallback);assert.equal(r.answer,"第一行\n第二行");
  const auth=session("openai",[Object.assign(Error("tools not supported"),{status:401})],()=>{});
  await assert.rejects(auth.next("hi"),/not supported/);
  assert.equal(M.envelope('{"answer":"一\n二"}').answer,"一\n二");
});
test("fragmented SSE joins tool arguments, ignores incomplete operations",()=>{
  const events=M.events("openai"),part=(args,name)=>({choices:[{delta:{tool_calls:[{index:0,id:"x",function:{name,arguments:args}}]}}]});
  for(const c of [part('{"id":',"read"),part("2}","")].map(x=>"data: "+JSON.stringify(x)+"\r\n\r\n").join("")+"data: [DONE]\r\n\r\n")events.push(c);
  assert.deepEqual(M.decode("openai",events.finish()).raw[0].args,{id:2});
  const incomplete=M.events("openai");incomplete.push("data: "+JSON.stringify(part("{","edit"))+"\n\n");assert.throws(()=>incomplete.finish());
});
test("loop respects stop and budget",async()=>{
  const ctrl=new AbortController(),opts={session:{next:()=>({calls:[{}]}),submit(){}},budget:1,signal:ctrl.signal,context:()=>"",reply:()=>{},execute:()=>[]};
  assert.equal((await Loop.run(opts)).done,false);ctrl.abort();await assert.rejects(Loop.run(opts),{name:"AbortError"});
});
