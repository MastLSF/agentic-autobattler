"use strict";
// Run with electron.exe game/launcher --self-test --agent-test.
// Scripted local providers exercise the actual renderer, transport and disk workspace.
const assert=require("node:assert/strict"),http=require("node:http");
module.exports=async function testAgent(page){
  const failures=[];let turn=0,gemini=false,advisorSeen=false,autoBeats=0;
  const server=http.createServer(async(req,res)=>{
    try{
      let text="";req.setEncoding("utf8");for await(const part of req)text+=part;
      const body=JSON.parse(text),g=/generateContent/i.test(req.url);
      if(req.url.endsWith("/responses")){
        assert.equal(body.reasoning.effort,"high");
        assert.equal(body.reasoning.summary,"auto");
        assert.equal(body.tools.length,26);
        assert.equal(body.store,false);
        res.setHeader("Content-Type","text/event-stream");
        const summary="根据返回的对局统计比较了两队";
        res.write("data: "+JSON.stringify({type:"response.reasoning_summary_text.delta",delta:summary})+"\n\n");
        const output=[{type:"reasoning",summary:[{type:"summary_text",text:summary}]},
          {type:"message",content:[{type:"output_text",text:"这是**「实验台」**的测试。\n\n- 独立查询\n- 对比方案"}]}];
        res.end("data: "+JSON.stringify({type:"response.completed",response:{status:"completed",output,usage:{output_tokens_details:{reasoning_tokens:23}}}})+"\n\n");
        return;
      }
      const initial=JSON.parse(g?body.contents[0].parts[0].text:body.messages[1].content);
      const outputs=g?[]:body.messages.filter(m=>m.role==="tool").map(m=>JSON.parse(m.content));
      const state={...initial,...outputs.at(-1)?.snapshot,history:[...initial.history,...outputs]};
      assert.equal(state.deployment.units.length,8);
      const toolList=g?body.tools[0].functionDeclarations:body.tools;
      if(state.mode==="advisor"){
        assert.equal(toolList.length,18);
        assert.ok(!toolList.some(t=>(t.function?.name||t.name)==="edit"));
        advisorSeen=true;
        res.setHeader("Content-Type","text/event-stream");
        res.write("data: "+JSON.stringify({choices:[{delta:{content:"顾问只读分析：建议将破阵改为势场绕盾突击。"},finish_reason:"stop"}]})+"\n\n");
        res.write("data: [DONE]\n\n");res.end();return;
      }
      if(state.mode==="autonomous"){
        assert.equal(toolList.length,29);
        assert.ok(toolList.some(t=>(t.function?.name||t.name)==="heartbeat"));
        const result=tool=>state.history.findLast(m=>m.call?.tool===tool)?.result;
        let reply;
        if(state.autonomous.beat===1){
          if(!result("heartbeat"))reply={calls:[{tool:"mission",goal:"验证自动心跳",status:"第1拍运行中",note:"已建立目标板"},{tool:"writeNote",file:"plans/auto-log.md",text:"# 自动研究记录\n第 1 拍完成"},{tool:"heartbeat",seconds:.5,waitFor:"none",note:"进入第2拍收尾"}]};
          else{autoBeats=1;reply={answer:"第 1 拍已预约下一次心跳。"}}
        }else{
          assert.equal(state.autonomous.beat,2);
          assert.ok(state.autonomous.mission.includes("验证自动心跳"));
          if(!result("mission")?.done)reply={calls:[{tool:"mission",done:true,reason:"两拍自治闭环验证完成"}]};
          else{autoBeats=2;reply={answer:"自治两拍完成并优雅停机。"}}
        }
        res.setHeader("Content-Type","text/event-stream");
        const tool_calls=reply.calls?.map(({tool,...args},index)=>({index,id:"auto_"+state.autonomous.beat+"_"+index,type:"function",function:{name:tool,arguments:JSON.stringify(args)}}));
        res.write("data: "+JSON.stringify({choices:[{delta:tool_calls?{tool_calls}:{content:reply.answer},finish_reason:tool_calls?"tool_calls":"stop"}]})+"\n\n");
        res.write("data: [DONE]\n\n");res.end();return;
      }
      assert.equal(toolList.length,26);
      if(g){assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,"HIGH");assert.ok(body.generationConfig.thinkingConfig.includeThoughts)}
      else assert.equal(body.reasoning_effort,"high");
      assert.ok(!text.includes("mock-secret"));
      assert.equal(g?req.headers["x-goog-api-key"]:req.headers.authorization,g?"mock-secret":"Bearer mock-secret");
      const result=tool=>state.history.findLast(m=>m.call?.tool===tool)?.result;
      let reply;
      if(g){
        assert.equal(state.focus.tick,91);assert.equal(state.workspace.pinned[0].note,"待验证");assert.equal(state.deployment.units[4].key,"mortar");assert.equal(state.workspace.preferences,"优先复盘首个减员");
        assert.ok(state.history.some(m=>m.text==="本地对比完成"));gemini=true;reply={answer:"已恢复上下文"};
      }else switch(turn++){
        case 0:
          assert.equal(state.workspace.activeSkills?.[0]?.file,"skills/新手引导.md");
          assert.ok(state.workspace.activeSkills?.[0]?.content.includes("removeSkill"));
          reply={calls:[{tool:"rules"},{tool:"mech",key:"breach"},{tool:"source",file:"engine.js",find:"超时"},{tool:"unit",id:2}]};break;
        case 1:
          assert.ok(result("source").includes("w.time>=limit"));assert.equal(result("unit").config.key,"breach");
          reply={calls:[{tool:"edit",changes:[{id:2,x:820,preset:2},{id:4,key:"mortar"}]},{tool:"saveTeam",name:"双侧测试"},{tool:"simulate",mirrors:[0,1,2,3,4]}]};break;
        case 2:{
          assert.equal(result("simulate").runs.length,5);assert.equal(state.deployment.units[4].key,"mortar");
          const file=result("simulate").runs[0].file;
          reply={calls:[{tool:"compare",file,other:result("simulate").runs[1].file},{tool:"point",file,seconds:1.5,id:2,note:"从这里看"},{tool:"report",file},{tool:"decisions",file,id:2,from:1,to:1.5},{tool:"trace",file,from:2,to:5,ids:[2]},{tool:"propose",file:"memory/preferences.md",text:"优先复盘首个减员"},{tool:"removeSkill",file:"skills/新手引导.md",reason:"玩家已了解"}]};break;
        }
        case 3:assert.equal(result("point").focus.tick,90);assert.ok(result("compare").first.length);assert.ok(result("decisions")[0].branches.length);assert.ok(result("trace").frames.length);assert.equal(result("report").units.length,8);assert.equal(result("removeSkill").removed,"skills/新手引导.md");reply={answer:"本地对比完成"};break;
        default:throw Error("Unexpected model request");
      }
      res.setHeader("Content-Type","text/event-stream");
      const send=v=>res.write("data: "+JSON.stringify(v)+"\n\n");
      if(g){
        send({candidates:[{content:{parts:[{thought:true,text:"这是接口摘要"}]}}]});
        send({candidates:[{content:{parts:[{text:"**已恢复上下文**\n\n- 第一项\n- 第二项"}]},finishReason:"STOP"}],usageMetadata:{thoughtsTokenCount:17}});
      }else{
        const tool_calls=reply.calls?.map(({tool,...args},index)=>({index,id:"call_"+turn+"_"+index,type:"function",function:{name:tool,arguments:JSON.stringify(args)}}));
        send({choices:[{delta:{reasoning_content:"接口提供的测试说明"}}]});
        send({choices:[{delta:tool_calls?{tool_calls}:{content:reply.answer},finish_reason:tool_calls?"tool_calls":"stop"}]});
        res.write("data: [DONE]\n\n");
      }
      res.end();
    }catch(e){console.error(e.message);failures.push(e);res.writeHead(500);res.end("{}")}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const base="http://127.0.0.1:"+server.address().port;
  const js=src=>page.executeJavaScript(src);
  async function until(expr){
    for(let i=0;i<140;i++){
      if(failures.length)throw failures[0];
      if(await js(expr))return;
      await new Promise(r=>setTimeout(r,60));
    }
    throw Error(expr+" "+await js('document.querySelector("#agentStatus")?.textContent+" "+document.querySelector("#messages")?.textContent.slice(-600)'));
  }
  async function send(provider){
    await until('document.querySelector("#compiler") && !document.querySelector("#compiler").disabled');
    await js(`(()=>{
      const q=id=>document.getElementById(id);
      if(q("agentPanel").hidden)q("compiler").click();
      document.querySelector('[data-view="settings"]').click();
      for(const [id,value] of Object.entries({agentProvider:"${provider}",agentBase:"${base}",agentModel:"test",agentKey:"mock-secret",agentEffort:"high"})){
        q(id).value=value;q(id).dispatchEvent(new Event(id==="agentProvider"?"change":"input"));
      }
      q("saveConnection").click();q("ask").value="比较双方配置并复盘";q("sendAgent").click();
    })()`);
  }
  try{
    await send("openai");await until('document.querySelector("#messages").textContent.includes("本地对比完成")');
    assert.equal(await js('forgeDesk.list().then(a=>a.includes("skills/新手引导.md"))'),false);
    assert.equal(await js('forgeDesk.list().then(a=>a.includes("memory/preferences.md"))'),false);
    await js('Array.from(document.querySelectorAll("#messages button")).find(b=>b.textContent.includes("审阅")).click()');
    await until('!!document.querySelector("#fileActions button:nth-child(2)")');
    await js('document.querySelector("#fileActions button:nth-child(2)").click()');
    await until('document.querySelector("#agentStatus").textContent.includes("已保存")');
    await js('document.querySelector("#undoTeam").click()');
    assert.equal(await js('JSON.parse(localStorage.getItem("forge.sandbox.v1")).opponents[0].squad[0].key'),await js('Atlas.ghosts[0][2][0]'));
    await js(`(async()=>{const file=(await forgeDesk.list()).find(n=>n.startsWith("teams/双侧测试"));document.querySelector("#manualTool").value=JSON.stringify({tool:"loadTeam",file});document.querySelector("#runTool").click()})()`);
    await until('!document.querySelector("#runTool").disabled && document.querySelector("#manualResult").textContent.includes("mortar")');
    await js('Array.from(document.querySelectorAll("#messages button")).find(b=>b.textContent.includes("双局")).click()');
    await until('document.querySelectorAll("#rvMaps canvas").length===2');
    assert.ok(await js('document.querySelector("#rvDiff button") && document.querySelector("#review").scrollWidth<=document.querySelector("#review").clientWidth'));
    await js('rvTime.value=0;rvTime.dispatchEvent(new Event("input"));rvPlay.click()');
    await until('Number(rvTime.value)>1');
    assert.ok(await js('rvMaps.querySelector("canvas").clientWidth>150 && rvStage.getBoundingClientRect().height>100'));
    await js('rvTime.value=90;rvTime.dispatchEvent(new Event("input"));Array.from(rvSteps.children).find(b=>b.textContent==="下一帧").click();rvNote.value="待验证";rvPin.click()');
    await until('document.querySelector("#rvPins").textContent.includes("待验证")');
    await js('rvClose.click()');
    const original=await js('localStorage.getItem("forge.chat")');
    await js(`(()=>{
      document.querySelector('[data-view="settings"]').click();
      document.querySelector("#apiProfileName").value="测试连接";
      document.querySelector("#saveApiKey").checked=true;
      document.querySelector("#saveApiProfile").click();
    })()`);
    await until('document.querySelector("#agentStatus").textContent.includes("API Key 已加密保存")');
    const encrypted=require("node:fs").readFileSync(require("node:path").join(require("electron").app.getPath("userData"),"connections.enc"));
    assert.ok(!encrypted.includes(Buffer.from("mock-secret")));
    await new Promise(resolve=>{page.once("did-finish-load",resolve);page.reload()});
    await until('!document.querySelector("#compiler").disabled');
    assert.equal(await js('forgeDesk.list().then(a=>a.includes("skills/新手引导.md"))'),false);
    await js(`compiler.click();document.querySelector('[data-view="settings"]').click()`);
    assert.equal(await js('agentKey.value'),"mock-secret");
    assert.equal(await js('apiProfiles.selectedOptions[0].text'),"测试连接");
    await js('agentBase.value="https://example.invalid";agentBase.dispatchEvent(new Event("input"))');
    assert.equal(await js('agentKey.value'),"");
    await js('loadApiProfile.click()');
    await until('agentKey.value==="mock-secret" && agentBase.value.startsWith("http://127.0.0.1:")');
    await js('saveConnection.click();reviewHere.click()');
    await until('document.querySelector("#reviewPending").textContent.includes("号槽")');
    await js('reviewOpen.click()');
    await until('document.querySelector("#review").open && document.querySelectorAll("#rvMaps canvas").length===1');
    await js('rvPins.querySelector("button").click()');
    await until('document.querySelectorAll("#rvMaps canvas").length===2 && rvTime.value==="91"');
    await js('rvAttach.click()');
    await send("gemini");await until('document.querySelector("#messages").textContent.includes("已恢复上下文") && !document.querySelector("#sendAgent").disabled');
    assert.ok(gemini);assert.equal(turn,4);
    assert.equal(await js('document.querySelector("#messages strong").textContent'),"已恢复上下文");
    assert.ok(await js('document.querySelector("#messages").textContent.includes("这是接口摘要")'));
    assert.equal(await js('document.querySelectorAll("#messages li").length'),2);
    await send("responses");await until('document.querySelector("#messages").textContent.includes("根据返回的对局统计") && !document.querySelector("#sendAgent").disabled');
    assert.equal(await js('Array.from(document.querySelectorAll("#messages strong")).at(-1).textContent'),"「实验台」");
    await js('Array.from(document.querySelectorAll("#messages .modelThinking")).at(-1).open=true');
    assert.equal(await js('Object.values(localStorage).join("").includes("mock-secret")'),false);
    await js(`document.querySelector('[data-view="chats"]').click()`);
    await until('document.querySelectorAll("#chatList .chatEntry").length===1');
    await js(`Array.from(document.querySelectorAll("#chatList button")).find(b=>b.textContent==="重命名").click()`);
    await until('!!document.querySelector(".chatRename")');
    await js('document.querySelector(".chatRename input").value="复盘留档";document.querySelector(".chatRename").requestSubmit()');
    await until('document.querySelector("#chatList .chatTitle")?.textContent==="复盘留档"');
    await js('findChat.value="missing";findChat.dispatchEvent(new Event("input"))');
    await until('document.querySelector("#chatList").textContent.includes("没有匹配")');
    await js('findChat.value="留档";findChat.dispatchEvent(new Event("input"))');
    await until('!!document.querySelector("#chatList .chatTitle")');
    await js('Array.from(document.querySelectorAll("#chatList button")).find(b=>b.textContent==="归档").click()');
    await until('!document.querySelector("#av-talk").hidden && document.querySelector("#currentChatTitle").textContent==="新会话"');
    assert.notEqual(await js('localStorage.getItem("forge.chat")'),original);
    await js(`document.querySelector('[data-view="chats"]').click();showArchivedChats.click()`);
    await until('document.querySelector("#chatList .chatTitle")?.textContent==="复盘留档"');
    await js('Array.from(document.querySelectorAll("#chatList button")).find(b=>b.textContent==="恢复").click()');
    await until('document.querySelector("#chatList").textContent.includes("没有匹配")');
    await js('showArchivedChats.click()');
    await until('document.querySelector("#chatList .chatTitle")?.textContent==="复盘留档"');
    await js('document.querySelector("#chatList .chatTitle").click()');
    await until('!document.querySelector("#av-talk").hidden && document.querySelector("#messages").textContent.includes("本地对比完成")');
    assert.equal(await js('localStorage.getItem("forge.chat")'),original);
    // Test 3-mode assistant: advisor (17 read-only tools) and autonomous (28 tools + heartbeat multi-beat wakeup + mission done).
    await js(`document.querySelector('#modeSwitch [data-mode="advisor"]').click()`);
    await send("openai");
    await until('document.querySelector("#messages").textContent.includes("顾问只读分析") && !document.querySelector("#sendAgent").disabled');
    assert.ok(advisorSeen);
    await js(`document.querySelector('#modeSwitch [data-mode="autonomous"]').click()`);
    await send("openai");
    await until('document.querySelector("#messages").textContent.includes("两拍自治闭环验证完成") && !document.querySelector("#sendAgent").disabled');
    assert.equal(autoBeats,2);
    assert.equal(await js('forgeDesk.list().then(a=>a.includes("plans/mission.md")&&a.includes("plans/auto-log.md"))'),true);
    await js(`document.querySelector('#modeSwitch [data-mode="copilot"]').click()`);
    await js(`(()=>{
      manualResult.textContent="";
      manualTool.value=JSON.stringify({tool:"simulate",bothOrders:true,swapSides:true,
        variants:[{label:"基线"},{label:"中枢集火",changes:[{side:0,hubJson:JSON.stringify(CommandAI.example())}]},
          {label:"联合分配",changes:[{side:0,hubJson:JSON.stringify(CommandAI.assignmentExample())}]}]});
      runTool.click();
    })()`);
    await until('!runTool.disabled && manualResult.textContent.includes("standings")');
    const checked=await js(`(async()=>{
      const result=JSON.parse(manualResult.textContent)[0].result;
      const index=JSON.parse(await forgeDesk.read(result.file));
      if(index.runs.length!==12||result.standings.length!==3)return false;
      for(const group of result.standings){
        const rows=index.runs.filter(r=>r.index===group.index);
        if(rows.length!==4||rows.filter(r=>r.winner===r.side).length!==group.wins)return false;
        for(const row of rows){
          const report=JSON.parse(await forgeDesk.read(row.file));
          if(report.winner!==row.winner||report.side!==row.side||report.primitives!==1)return false;
          if(row.index>0){
            if(!report.battle.hubs[row.side]||!report.command[row.side]?.delivered)return false;
            const events=Harness.decisions(report.battle,{side:row.side,to:.5});
            if(!events.some(e=>e.event==="deliver"))return false;
          }
        }
      }
      return result.standings.map(g=>[g.label,g.wins,g.losses,g.draws]);
    })()`);
    assert.ok(checked);
    console.log("Agent integration and 12-game batch passed",checked);

    // Test unified external access bridge: security, permission tiers, live edit+undo, HTTP MCP, CLI and stdio MCP.
    const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process");
    const initBridge=await js('forgeDesk.bridgeStatus()');
    assert.equal(initBridge.enabled,false);assert.equal(initBridge.running,false);
    await js(`document.querySelector('[data-view="settings"]').click();extEnabled.click()`);
    await until('document.querySelector("#extStatus").textContent.includes("运行中")');
    const live=await js('forgeDesk.bridgeStatus()');
    assert.equal(live.running,true);assert.ok(live.url.startsWith("http://127.0.0.1:"));
    assert.equal(fs.existsSync(live.liveFile),true);
    const reqJson=(pathname,{method="GET",headers={},body}={})=>new Promise((resolve,reject)=>{
      const u=new URL(pathname,live.url),data=body===undefined?null:Buffer.from(JSON.stringify(body),"utf8");
      const r=http.request({hostname:u.hostname,port:u.port,path:u.pathname,method,headers:{...(data?{"Content-Type":"application/json","Content-Length":data.length}:{}),...headers}},res=>{
        const chunks=[];res.on("data",c=>chunks.push(c));
        res.on("end",()=>{const t=Buffer.concat(chunks).toString("utf8");let j=t;try{j=JSON.parse(t)}catch{}resolve({status:res.statusCode,body:j})});
      });
      r.on("error",reject);if(data)r.write(data);r.end();
    });
    const auth={Authorization:"Bearer "+live.token};
    assert.equal((await reqJson("/health")).status,401);
    assert.equal((await reqJson("/health",{headers:{Authorization:"Bearer wrong"}})).status,401);
    assert.equal((await reqJson("/health",{headers:{...auth,Origin:"https://evil.example"}})).status,403);
    assert.equal((await reqJson("/health",{headers:auth})).body.ok,true);
    // Readonly tier blocks edit, permits state.
    await js('extTier.value="readonly";extTier.dispatchEvent(new Event("change"))');
    await until('document.querySelector("#extStatus").textContent.includes("只读观察")');
    assert.equal((await reqJson("/call",{method:"POST",headers:auth,body:{tool:"state"}})).body.result.units.length,8);
    assert.equal((await reqJson("/call",{method:"POST",headers:auth,body:{tool:"edit",args:{changes:[{id:2,x:840}]}}})).status,403);
    // Collaborate tier allows live edit -> HUD toast + shared Undo, still blocks control.
    await js('extTier.value="collaborate";extTier.dispatchEvent(new Event("change"))');
    await until('document.querySelector("#extStatus").textContent.includes("协作改阵")');
    const beforeX=await js('JSON.parse(localStorage.getItem("forge.sandbox.v1")).squad[2].x');
    const Brand=require("../brand.js");
    const editRes=await reqJson("/call",{method:"POST",headers:{...auth,[Brand.clientHeader]:"test-cli"},body:{tool:"edit",args:{changes:[{id:2,x:845}]}}});
    assert.equal(editRes.status,200);assert.equal(editRes.body.result.units[2].x,845);
    await until('!document.querySelector("#extToast").hidden && document.querySelector("#extToast").textContent.includes("撤销")');
    await js('Array.from(document.querySelectorAll("#extToast button")).find(b=>b.textContent==="撤销").click()');
    assert.equal(await js('JSON.parse(localStorage.getItem("forge.sandbox.v1")).squad[2].x'),beforeX);
    assert.equal((await reqJson("/call",{method:"POST",headers:auth,body:{tool:"control",args:{action:"start"}}})).status,403);
    // Streamable HTTP MCP endpoint.
    const mcpInit=await reqJson("/mcp",{method:"POST",headers:auth,body:{jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26"}}});
    assert.equal(mcpInit.body.result.serverInfo.name,Brand.id);
    const mcpTools=await reqJson("/mcp",{method:"POST",headers:auth,body:{jsonrpc:"2.0",id:2,method:"tools/list"}});
    const toolNames=mcpTools.body.result.tools.map(t=>t.name);
    assert.ok(toolNames.includes("edit")&&toolNames.includes("state")&&!toolNames.includes("control"));
    const mcpCall=await reqJson("/mcp",{method:"POST",headers:auth,body:{jsonrpc:"2.0",id:3,method:"tools/call",params:{name:"source",arguments:{file:"tactics.js",find:"中枢"}}}});
    assert.equal(mcpCall.body.result.isError,false);assert.ok(mcpCall.body.result.content[0].text.includes("CommandAI"));
    // Real subprocess checks for external CLI and stdio MCP adapter using auto-discovery file.
    const nodeEnv={...process.env,ELECTRON_RUN_AS_NODE:"1",AAB_BRIDGE_FILE:live.liveFile};
    const runSub=(args,input)=>new Promise((resolve,reject)=>{
      const child=cp.spawn(process.execPath,args,{env:nodeEnv,stdio:["pipe","pipe","pipe"]});
      let out="",err="";
      child.stdout.setEncoding("utf8");child.stderr.setEncoding("utf8");
      child.stdout.on("data",d=>out+=d);child.stderr.on("data",d=>err+=d);
      child.on("error",reject);
      child.on("close",code=>code===0?resolve(out):reject(Error("Subprocess exit "+code+": "+err)));
      if(input!==undefined)child.stdin.write(input);
      child.stdin.end();
    });
    const cliStatus=await runSub([live.cliPath,"status"]);
    assert.equal(JSON.parse(cliStatus).ok,true);
    const cliState=await runSub([live.cliPath,"state"]);
    assert.equal(JSON.parse(cliState).units.length,8);
    const mcpInput=[
      JSON.stringify({jsonrpc:"2.0",id:10,method:"initialize",params:{protocolVersion:"2025-03-26"}}),
      JSON.stringify({jsonrpc:"2.0",id:11,method:"tools/list"}),
      JSON.stringify({jsonrpc:"2.0",id:12,method:"tools/call",params:{name:"state",arguments:{}}})
    ].join("\n")+"\n";
    const mcpOut=(await runSub([live.mcpScriptPath],mcpInput)).trim().split(/\r?\n/).map(l=>JSON.parse(l));
    assert.equal(mcpOut.length,3);
    assert.equal(mcpOut[0].result.serverInfo.name,Brand.id);
    assert.ok(mcpOut[1].result.tools.some(t=>t.name==="state"));
    assert.equal(mcpOut[2].result.isError,false);
    assert.equal(JSON.parse(mcpOut[2].result.content[0].text).units.length,8);
    // Disable bridge cleanly and verify discovery file removal.
    await js('extEnabled.click()');
    await until('document.querySelector("#extStatus").textContent==="未开启"');
    assert.equal(fs.existsSync(live.liveFile),false);
    // Dedicated replay drawer: time-sorted list, seamless switch during playback/result, fast finish without duplicating reports.
    const reportCountBefore=await js('forgeDesk.list().then(a=>a.filter(n=>n.startsWith("reports/")).length)');
    await js('document.querySelector("#replays").click()');
    await until('!document.querySelector("#replayPanel").hidden && document.querySelector("#agentPanel").hidden && document.querySelectorAll("#replayList .replayItem").length>=2');
    await js('document.querySelectorAll("#replayList .replayItem")[0].click()');
    await until('document.querySelector("#phase").textContent.includes("战斗回放") && !document.querySelector("#fastFinish").hidden && document.querySelector("#report").hidden');
    await js('document.querySelectorAll("#replayList .replayItem")[1].click()');
    await until('document.querySelector("#phase").textContent.includes("战斗回放") && document.querySelectorAll("#replayList .replayItem")[1].classList.contains("active")');
    await js('document.querySelector("#fastFinish").click()');
    await until('document.querySelector("#phase").textContent.includes("战斗结束") && !document.querySelector("#report").hidden');
    await js('document.querySelectorAll("#replayList .replayItem")[0].click()');
    await until('document.querySelector("#phase").textContent.includes("战斗回放") && document.querySelector("#report").hidden');
    await js('document.querySelector("#launch").click()');
    await until('document.querySelector("#phase").textContent.includes("部署阶段")');
    await js('document.querySelector("#replayClose").click()');
    assert.equal(await js('forgeDesk.list().then(a=>a.filter(n=>n.startsWith("reports/")).length)'),reportCountBefore);
    // Welcome playtest guide modal: manual open, content/layout, dismiss flag, quick jump to API settings.
    const guideOK=await js(`(()=>{
      const modal=document.querySelector("#modal"),body=document.querySelector("#dialogBody");
      document.querySelector("#guide").click();
      if(!modal.open||!body.textContent.includes("手动编程")||!body.textContent.includes("外部"))return false;
      if(modal.scrollWidth>modal.clientWidth)return false;
      const hide=document.querySelector("#guideHide");hide.checked=true;hide.dispatchEvent(new Event("change"));
      if(localStorage.getItem("aab.guide.dismissed")!=="1")return false;
      document.querySelector("#guideApi").click();
      return !modal.open&&!document.querySelector("#agentPanel").hidden&&!document.querySelector("#av-settings").hidden;
    })()`);
    assert.equal(guideOK,true);
    await js('document.querySelector("#agentClose").click()');
    console.log("External bridge, onboarding skill lifecycle, guide modal and replay drawer checks passed");
  }finally{server.close()}
};

module.exports.checkReport=async function(page){
    await page.executeJavaScript(`new Promise((resolve,reject)=>{
      const tick=Arena.tick;
      Arena.tick=(world,dt)=>{
        Arena.tick=tick;
        while(!world.done)tick(world,dt);
        const poll=setInterval(async()=>{
          if(!(await forgeDesk.list()).some(n=>n.startsWith("reports/")))return;
          if(!document.querySelector('[data-do="details"]'))return;
          if((await forgeDesk.list()).filter(n=>n.startsWith("reports/")).length<6)return;
          clearInterval(poll);
          document.querySelector('[data-do="details"]').click();
          setTimeout(()=>document.querySelectorAll("#fileSummary tr").length===9?resolve(true):reject(Error("Report view missing")),350);
        },80);
      };
    })`);
};
