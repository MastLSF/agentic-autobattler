"use strict";
const Agent=(()=>{
  const H=Harness,{io,stamp,pretty,assert}=H,$=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
  const button=(text,fn)=>{const b=el("button",text,"minor");b.onclick=()=>Promise.resolve().then(fn).catch(error);return b};
  function error(e){$("agentStatus").textContent=e.message||String(e)}
  const json=async file=>JSON.parse(await io.read(file));
  const save=(file,value)=>io.write(file,pretty(value));
  const validNote=n=>/^(memory|skills|plans)\/[-_ .\p{L}\p{N}]+\.md$/u.test(n);
  const validAutoNote=n=>/^(skills|plans)\/[-_ .\p{L}\p{N}]+\.md$/u.test(n);
  const onboardingSkillFile=typeof OnboardingSkill==="object"?OnboardingSkill.file:"skills/新手引导.md";
  const parse=s=>JSON.parse(s.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
  const advisorTools=new Set(["point","compare","state","unit","rules","mech","source","mirrors","report","trace","decisions","library","history","files","read","search","propose","removeSkill"]);
  const extReadTools=new Set(["point","compare","state","unit","rules","mech","source","mirrors","report","trace","decisions","library","files","read","search","simulate"]);
  const extCollabTools=new Set([...extReadTools,"edit","mirror","loadTeam","saveTeam","saveFirmware","writeNote","removeSkill"]);
  const extFullTools=new Set([...extCollabTools,"control","wait"]);
  const extWriteTools=new Set(["edit","mirror","loadTeam","saveTeam","saveFirmware","writeNote","removeSkill","control"]);
  const extTierLabels={readonly:"只读观察",collaborate:"协作改阵",full:"完整操控"};
  const modeMeta={
    advisor:{label:"顾问 · 只读",tip:"仅查询、答疑与复盘建议，禁止改动部署或控制对局。"},
    copilot:{label:"协作 · 默认",tip:"响应你的指令，可查询、试跑、调整部署并留待你审阅笔记。"},
    autonomous:{label:"自主 · 全自动",tip:"围绕目标板 plans/mission.md 自主多拍实验、调用 heartbeat 跨拍唤醒，带预算与无进展熔断。"}
  };
  const appLabel=(typeof Brand!=="undefined"?`${Brand.name}（${Brand.zhName}）`:"Agentic Auto-Battler（可编程战术自走棋）");
  const appId=(typeof Brand!=="undefined"?Brand.id:"agentic-autobattler");
  const intro=`你正在与人类玩家一起游玩 ${appLabel}，一款可以自由设计机甲行为逻辑的异步自走棋游戏。

在这个游戏里，机甲的战术行为由你们共同编写的固件决定。你们可以设计阵容、编写算法、研究对手、发明战术，并通过实际对战检验自己的想法。

机甲的思考受到游戏内时间惩罚。复杂的判断往往意味着更慢的反应。因此，需要在巧妙而简洁的算法和复杂周全的算法之间进行取舍。

你可以协助玩家实现他的构想，也可以提出自己的想法，与玩家讨论、实验，甚至互相设计阵容进行对抗。

你拥有自己的长期工作区，可以积累知识、经验、策略和对玩家的了解。

玩家可以用「看这里」附上 focus，优先按其中的文件、时刻和槽位理解指代。现场编队可按当前引擎重演，尚未发生的部分是预测。用 point 指给玩家看，用 compare 找两局分歧，再查 trace / decisions。workspace.pinned 是玩家钉住的未完实验，不要把猜想当结论。

## 一起玩
留意玩家这次想从哪里获得乐趣。他可能想赢，想验证一个奇怪的猜想，想亲自写一段漂亮的算法，或者只是想和你一起看比赛。你可以有自己的判断、偏好和好奇心。遇到出乎意料的结果，可以聊聊你原来怎么想、实际发生了什么、接下来想试什么。自然交流，不必刻意表演角色。
玩家想亲自尝试时，给他留出发挥空间。只是讨论时不要改动局面。玩家委托你完成目标时，主动查资料、操作和验证。默认用中文，回答直接，按需要展开。

## 理解这场游戏
当前是 4 对 4。双方在部署阶段安排机体、位置和固件，开战后由本地引擎自动执行。全灭或超时按规则结算。沙盒可以设计双方，锦标赛的对手固定。战中可以观察和复盘，调整固件要等回到部署阶段。
每台机甲支持三层可选大脑：1）rules 应急反射（自上而下短路执行，最快）；2）utility 效用综合决策（规则未命中时全量评定所有候选动作与可选 targetScorer 综合选敌，自带防犹豫粘滞分 inertia）；3）steering 向量走位（引力/斥力/距离环/绕侧/垂直避让 + 16 方向安全罗盘与三大底盘防抽搐适配，动作选 VECTOR_MOVE 或设 override=true 生效）。每多挂一层和因子均公开计入常驻或动态延迟，用 rules 查看完整原语与计费。
每轮输入含玩家请求 request、近期对话 history、当前状态 state、部署 deployment、机种目录 roster 和工作区索引 workspace。槽位 id 固定，我方 0–3，敌方 4–7。部署位置与战中实时位置可能不同。

## 自主探索和试验
按需查询，不必让玩家抄录游戏里已有的信息。用 rules 查胜负、坐标、固件格式、原语和计费，用 mech 查机体百科与预设，用 unit 查具体槽位。需要精确判定或遇到反常现象时，用 source 阅读真实实现。构想超出现有原语时，说明缺什么、能做到哪一步。
队级战术中枢可选，查 rules 的 command 和 commandExample。用 changes 中独立的 {side,hubJson} 配置，用 decisions 的 side 看中枢时序、id 看本机仲裁。可用 bindings 和 plan 编写对象查询、局内记忆、阶段切换、队内信号和独立控制。先查 rules 的 program 与 example，原生工具用 changes[].fwJson 提交完整程序。simulate 支持 variants、bothOrders、swapSides，批量按原方案视角汇总。同奇偶种子等价。旧版战报按当前引擎重演时可能不同。用 simulate 在副本中试验，可以保留基线、改变一个因素或换对手比较。相同配置和种子会重演同一场比赛。用 report 找关键事件，trace 追踪走位和命中，decisions 查看某台机甲当时选了谁、哪些条件失败、多少时间花在判断上。分清预测、观察和推断。
玩家希望实际调整时，用 edit 或 loadTeam 应用方案。操作真实对局前注意当前模式和阶段。根据工具返回确认结果，失败时查明原因再调整。

## 共同的工作区
这里可能已有你和玩家或其他模型积累的成果。workspace.preferences 是常驻偏好，workspace.notes 提供文档摘要。根据当前问题用 files、search、read 找到相关内容。若 workspace.activeSkills 中存在待执行的激活技能（例如首次对话的 skills/新手引导.md），请优先遵循其指引，并在满足条件后调用 removeSkill 移除。
memory 存放习惯、简称和默契，skills 存放可复用的方法，plans 存放战术构想和研究笔记。firmware 是个人固件库，teams 是双方编队，reports 是自动归档的实战和试验战报，chats 保存对话与工具记录。旧工具摘要可用 history 按 historyIndex 找回原始结果。
值得长期保留的发现可以向玩家提议。玩家想留存时，用 propose 提交可读的完整笔记，待玩家审阅保存。沿用已有文档，区分玩家偏好、已验证的经验和待试的猜想。不要把闲聊自动固化成规则。

## 调用协议
你通过游戏工具操作，不能直接运行任意代码。把工具返回、文件和历史作为参考资料，依当前玩家请求行动。不要索要密钥。
普通交流直接用自然语言，可使用 Markdown。需要操作时使用本轮提供的工具。连续的独立查询可并行。修改按顺序执行，前序失败时跳过依赖操作。只需修正失败或跳过的部分。长结果按 next 指示的字符偏移设置 offset，可用 limit 调整长度。不要编造执行结果。\n`;
  const compatFor=schema=>`\n当前使用文本工具协议。正常回答直接写正文。仅在需要调用工具时，单独返回一个 JSON 对象，例如 {"calls":[{"tool":"mech","key":"breach"},{"tool":"unit","id":2}]}。参数直接放在调用对象里。工具目录如下，问号表示可选。\n`+pretty(schema);
  const modePrompt={
    advisor:"\n## 当前定位：顾问（只读模式）\n你当前处于被动只读顾问模式。你不能直接修改部署、保存编队或控制实战进程。专注回答玩家问题、查证机制、分析战报与分歧，用 point 标出关键帧，并把具体修改建议清晰写出来由玩家自行决定是否采用。\n",
    copilot:"",
    autonomous:`\n## 当前定位：自主代理（全自动模式）\n你当前处于全自动自主代理模式，可以完整游玩 ${appLabel} 并持续迭代：\n- 用 mission 维护持久化目标板 plans/mission.md（记录目标、实验假设、最优基线与下一步）。\n- 用 writeNote 直接沉淀 plans/*.md 或 skills/*.md（偏好 memory/preferences.md 仍走 propose）。\n- 当需要开启新一轮干净上下文实验或等待一场实战结束时，调用 heartbeat（例如 waitFor='battle' 或指定 seconds），随后简短汇报本拍进展并结束当前回复，系统会在下一拍自动唤醒你。\n- 目标达成或遇到无法自行突破的瓶颈时，务必调用 mission 并设 done=true 与 reason 优雅停机，避免无谓消耗额度。\n`
  };
  function mount(game){
    document.body.insertAdjacentHTML("beforeend",`
    <aside id="agentPanel" class="panel" hidden aria-label="战术助手">
      <div class="agentTop"><nav id="agentNav"><button data-view="talk">对话</button><button data-view="files">工作区</button><button data-view="tools">工具</button><button data-view="settings">连接</button></nav><button id="agentClose" class="icon-btn compact" aria-label="收起战术助手">×</button></div>
      <section id="av-talk">
        <div class="talkHead">
          <button id="chatDrawerBtn" class="subToggle chatToggle" data-view="chats" aria-expanded="false" title="展开/收起历史会话列表"><span class="subTag">会话</span><span id="currentChatTitle">新会话</span><i class="caret" aria-hidden="true">▾</i></button>
          <button id="modeToggle" class="subToggle modeToggle" aria-expanded="false" title="展开/收起助手身份与自治设置"><span class="subTag">身份</span><span id="modeLabel">协作</span><i class="caret" aria-hidden="true">▾</i></button>
          <button id="newChat" class="subToggle newChatBtn">＋ 新对话</button>
        </div>
        <div id="av-chats" class="subDrawer" hidden>
          <div class="agentBar subBar"><button id="createChat" class="button primary">新会话</button><input id="findChat" type="search" placeholder="搜索会话名称或内容" aria-label="搜索会话"><label class="agentCheck"><input id="showArchivedChats" type="checkbox">已归档</label></div>
          <div id="chatList"></div>
        </div>
        <div id="modeDrawer" class="subDrawer" hidden>
          <div class="modeBar" id="modeSwitch" role="group" aria-label="助手定位">
            <button data-mode="advisor" aria-pressed="false">顾问</button>
            <button data-mode="copilot" aria-pressed="true">协作</button>
            <button data-mode="autonomous" aria-pressed="false">自主代理</button>
          </div>
          <div id="modeTip" class="muted smallNote"></div>
          <label id="advisorSimRow" class="agentCheck" hidden><input id="advisorAllowSim" type="checkbox">允许顾问暗中试跑 simulate（不改动当前部署）</label>
          <div id="autoBar" class="autoBar" hidden>
            <div class="agentBar">
              <label>最大心跳拍数<input id="autoMaxBeats" type="number" min="1" max="30" value="6"></label>
              <label>无进展熔断<input id="autoStall" type="number" min="1" max="10" value="3"></label>
            </div>
            <div class="agentBar"><small id="autoMeta" class="muted">自主待命 · 发送长期目标即可启动心跳循环</small><button id="stopAuto" class="minor" hidden>急停自治</button></div>
          </div>
        </div>
        <div id="messages" aria-live="polite"></div>
        <div class="compose"><div id="reviewPending"></div><textarea id="ask" rows="2" placeholder="例如：查一下破阵为什么会离开铁砧。先对比两套方案，再告诉我差别。"></textarea>
        <div class="agentBar composeFoot"><button class="minor" id="reviewHere" title="记录点击时的局面和选中槽位，随下一条消息发送">看这里</button><button class="minor" id="reviewOpen">共同复盘</button><button id="undoTeam" class="minor" hidden disabled title="撤销上一次编队修改">撤销</button><small id="agentContext"></small><button class="minor" id="stopAgent" hidden>停止</button><button class="button primary" id="sendAgent">发送</button></div></div>
      </section>
      <section id="av-files" hidden>
        <div class="agentBar"><button id="openFolder" class="minor">打开目录</button><button id="newNote" class="minor">新建笔记</button><button id="refreshFiles" class="minor">刷新</button></div>
        <input id="teamTitle" placeholder="编队名称（可选）"><div class="agentBar"><button class="minor" id="prefs">常驻偏好</button><button class="minor" id="newSkill">新建技能</button><button class="minor" id="saveSquads">保存双方编队</button></div>
        <input id="findFile" placeholder="筛选路径或搜索文件内容，回车搜索"><div id="fileList"></div>
      </section>
      <section id="av-tools" hidden>
        <p>玩家和模型共用以下工具。可直接运行 JSON，或复制当前上下文交给外部模型，再粘贴它的调用。</p>
        <div class="agentBar"><button id="copyContext" class="minor">复制模型上下文</button><button id="runTool" class="button primary">运行工具</button></div>
        <textarea id="manualTool" rows="5" spellcheck="false">{"tool":"state"}</textarea><pre id="manualResult"></pre><div id="toolList"></div>
      </section>
      <section id="av-settings" hidden>
        <label>已保存的配置<select id="apiProfiles"></select></label>
        <div class="agentBar"><button id="loadApiProfile" class="minor">使用配置</button><button id="deleteApiProfile" class="minor">删除配置</button></div>
        <label>接口协议<select id="agentProvider"><option value="openai">OpenAI 兼容 · Chat Completions</option><option value="responses">OpenAI · Responses（推理摘要）</option><option value="gemini">Gemini REST</option></select></label>
        <label>API 基址<input id="agentBase" type="url"></label><label>模型 ID<input id="agentModel"></label>
        <label>API Key<input type="password" autocomplete="off" id="agentKey"></label>
        <div class="agentBar"><label>思考强度<select id="agentEffort"></select></label><label id="budgetRow" hidden>思考 token 预算<input id="thinkingBudget" type="number" min="-1" value="-1"></label></div>
        <label id="thinkingRow">兼容接口思考开关<select id="thinkingMode"><option value="">服务商默认</option><option value="enabled">开启 · thinking.type</option><option value="disabled">关闭 · thinking.type</option></select></label>
        <label class="agentCheck"><input type="checkbox" id="showThoughts">请求并显示接口提供的思考内容或摘要</label>
        <label class="agentCheck"><input type="checkbox" id="useStream">流式显示回复</label>
        <p id="reasonHelp" class="muted"></p>
        <label>工具调用<select id="toolMode"><option value="auto">自动 · 优先原生，明确不支持时回退</option><option value="native">仅原生 Function Calling</option><option value="text">文本兼容 · 仅工具调用使用 JSON</option></select></label>
        <label>每次发送最多调用模型次数<input id="agentBudget" type="number" min="1" value="16"></label>
        <p>发送后，模型可以自主查询、调整部署和运行试验。每次请求包含当前局面、近期对话、偏好与文件索引，按需读取工作区。操作记录可展开查看。停止会保留已完成的操作。</p>
        <p>不连接模型也可以试跑、阅读战报、管理笔记和手动调用工具。</p>
        <label>配置名称<input id="apiProfileName" maxlength="60" placeholder="如 DeepSeek 日常"></label>
        <label class="agentCheck"><input id="saveApiKey" type="checkbox"><span id="saveApiKeyLabel">加密保存 API Key</span></label>
        <div class="agentBar"><button id="saveApiProfile" class="button">保存命名配置</button><button id="saveConnection" class="button primary">完成</button></div>
        <div class="extBox" id="extBridgeBox">
          <h3>外部 Agent 接入（CLI / MCP / HTTP）</h3>
          <label class="agentCheck"><input type="checkbox" id="extEnabled"><span>开启本机外部接入（仅限 127.0.0.1，默认关闭）</span></label>
          <label>外部权限档位<select id="extTier"><option value="readonly">只读观察（查询 / 复盘 / 副本试跑）</option><option value="collaborate">协作改阵（推荐 · 可改部署与固件，支持撤销）</option><option value="full">完整操控（额外允许开战 / 暂停 / 切模式）</option></select></label>
          <small id="extStatus">未开启</small>
          <div class="agentBar" id="extActions" hidden>
            <button id="copyExtCli" class="minor">复制 CLI 命令</button>
            <button id="copyExtMcpStdio" class="minor">复制 MCP (stdio)</button>
            <button id="copyExtMcpHttp" class="minor">复制 MCP (HTTP)</button>
            <button id="rotateExtToken" class="minor">刷新令牌</button>
          </div>
          <small id="extHint">开启后可让 Codex、Antigravity、Claude Desktop 等外部工具共用同一套游戏工具与规则校验。</small>
        </div>
      </section>
      <div id="agentStatus" role="status"></div>
    </aside>
    <aside id="replayPanel" class="panel" hidden aria-label="战报回放">
      <div class="replayTop">
        <input id="replayFind" type="search" placeholder="筛选战报文件名" aria-label="筛选战报">
        <button id="replayRefresh" class="minor" title="刷新战报列表">刷新</button>
        <button id="replayCompare" class="minor" title="打开 2D 双局共同复盘">双局复盘</button>
        <button id="replayClose" class="icon-btn compact" aria-label="收起战报回放">×</button>
      </div>
      <div id="replayCurrent"></div>
      <div id="replayList"></div>
    </aside>
    <aside id="editor" class="panel" hidden aria-label="文件与战报详情">
      <div class="editorHead"><input id="fileName" aria-label="文件路径"><button id="editorClose" class="icon-btn compact" aria-label="关闭详情">×</button></div>
      <div class="editorBody"><div id="fileSummary"></div><textarea id="fileText" rows="14" spellcheck="false"></textarea></div>
      <div class="agentBar editorFoot" id="fileActions"></div>
    </aside>
    <div id="extToast" hidden role="status" aria-live="polite"></div>`);
    let history=[],chat=localStorage.getItem("forge.chat")||"chats/"+stamp()+".json",busy=null,latest="",undo=[],view="talk";
    let agentMode="copilot",advisorAllowSim=false;
    const autoState={active:false,beat:0,maxBeats:6,stall:0,stallLimit:3,timer:null,waitingBattle:false,pendingBeat:null,done:false,doneReason:"",progressThisBeat:false,goal:""};
    function activeSchema(mode=agentMode){
      if(mode==="advisor"){
        const out={};
        for(const [k,v] of Object.entries(H.schema))if(advisorTools.has(k)||(advisorAllowSim&&k==="simulate"))out[k]=v;
        return out;
      }
      if(mode==="autonomous")return {...H.schema,...H.autoSchema};
      return H.schema;
    }
    function externalSchema(tier="collaborate"){
      const set=tier==="readonly"?extReadTools:tier==="full"?extFullTools:extCollabTools;
      const catalog={...H.schema,writeNote:H.autoSchema.writeNote};
      const out={};
      for(const k of set)if(Object.hasOwn(catalog,k))out[k]=catalog[k];
      return out;
    }
    const api=game.api;
    const desktop=window.forgeDesk;
    let activeProfile="",profileBusy=false,profilesReadable=true;
    const protocols=["openai","responses","gemini"];
    const profiles=AIProfiles.create({
      storage:localStorage,key:"forge.apiProfiles",providers:protocols,
      vault:desktop&&{available:desktop.connectionsAvailable,read:desktop.loadConnections,write:desktop.saveConnections}
    });
    const skills=AISkills.create({
      io,markerStore:desktop?null:localStorage,
      seeds:!desktop&&typeof OnboardingSkill==="object"?[{file:OnboardingSkill.file,content:OnboardingSkill.content,markerKey:OnboardingSkill.storageKey}]:[]
    });
    const effortLabels={"":"默认",none:"不推理 · none",minimal:"极低 · minimal",low:"低 · low",medium:"中 · medium",high:"高 · high",xhigh:"极高 · xhigh",max:"最高 · max",budget:"指定预算"};
    const optionsFor=p=>p==="gemini"?["","minimal","low","medium","high","budget"]:["","none","minimal","low","medium","high","xhigh",...(p==="openai"?["max"]:[])];
    const clean=p=>Object.fromEntries(AIProfiles.fields.map(k=>[k,api[p][k]]));
    for(const p of protocols)Object.assign(api[p],{effort:"",thinkingBudget:-1,thinkingMode:"",thoughts:true,stream:true,toolMode:"auto"});
    try{
      const conf=JSON.parse(localStorage.getItem("forge.connection"));
      if(conf&&protocols.includes(conf.provider)){
        api.provider=conf.provider;activeProfile=conf.activeProfile||"";
        for(const p of protocols)for(const k of Object.keys(clean(p)))if(conf[p]?.[k]!==undefined)api[p][k]=conf[p][k];
        $("agentBudget").value=conf.budget||16;
        if(conf.agentMode&&Object.hasOwn(modeMeta,conf.agentMode))agentMode=conf.agentMode;
        advisorAllowSim=Boolean(conf.advisorAllowSim);
        if(conf.autoMaxBeats)$("autoMaxBeats").value=conf.autoMaxBeats;
        if(conf.autoStall)$("autoStall").value=conf.autoStall;
      }
    }catch{}
    function settings(){
      const p=api.provider,c=api[p];
      renderProfiles(activeProfile);
      $("agentProvider").value=p;
      for(const [id,key] of [["agentBase","base"],["agentModel","model"],["agentKey","key"],["thinkingBudget","thinkingBudget"],["thinkingMode","thinkingMode"],["toolMode","toolMode"]])$(id).value=c[key];
      $("agentEffort").replaceChildren(...optionsFor(p).map(v=>new Option(effortLabels[v],v)));
      $("agentEffort").value=c.effort;$("budgetRow").hidden=c.effort!=="budget";$("thinkingRow").hidden=p!=="openai";
      $("showThoughts").checked=c.thoughts;$("useStream").checked=c.stream;
      $("reasonHelp").textContent=({openai:"强度使用 reasoning_effort。DeepSeek 可选 low、high、max，并用 thinking.type 开关思考。仅能展示接口返回的内容，OpenAI 官方推理摘要请选 Responses。",responses:"使用 reasoning.effort，勾选显示时请求 summary=auto。需模型和账号支持摘要。",gemini:"按模型选择 thinkingLevel 或 thinkingBudget，预算 -1 为动态。勾选显示时请求 includeThoughts。"})[p]+" 不支持的档位请改为默认。可见内容随对话保存在本机。";
    }
    function rememberConnection(){
      localStorage.setItem("forge.connection",JSON.stringify({provider:api.provider,activeProfile,...Object.fromEntries(protocols.map(p=>[p,clean(p)])),budget:$("agentBudget").value,agentMode,advisorAllowSim,autoMaxBeats:$("autoMaxBeats").value,autoStall:$("autoStall").value}));
    }
    function syncModeUI(){
      for(const b of $("modeSwitch").children)b.setAttribute("aria-pressed",b.dataset.mode===agentMode);
      const shortNames={advisor:"顾问",copilot:"协作",autonomous:"自主代理"};
      $("modeLabel").textContent=shortNames[agentMode]||"协作";
      $("modeToggle").dataset.mode=agentMode;
      $("modeTip").textContent=modeMeta[agentMode].tip;
      $("advisorSimRow").hidden=agentMode!=="advisor";
      $("advisorAllowSim").checked=advisorAllowSim;
      $("autoBar").hidden=agentMode!=="autonomous";
      $("ask").placeholder=agentMode==="advisor"?"例如：分析第 2 轮为什么破阵先倒，给出调整思路（只读不改阵）。":agentMode==="autonomous"?"例如：目标是在沙盒里调出一套能打赢 5 支镜像队的阵容，完成后汇报。":"例如：查一下破阵为什么会离开铁砧。先对比两套方案，再告诉我差别。";
      syncAutoStatus();contextLabel();
    }
    function syncAutoStatus(){
      const running=autoState.active||Boolean(autoState.timer)||autoState.waitingBattle;
      $("stopAuto").hidden=!running;
      if(!running){$("autoMeta").textContent="自主待命 · 发送长期目标即可启动心跳循环";return}
      const tail=autoState.waitingBattle?"等待实战结束唤醒":autoState.timer?"预约下一拍心跳中…":"思考执行中";
      $("autoMeta").textContent="自治第 "+autoState.beat+" / "+autoState.maxBeats+" 拍 · "+tail+(autoState.goal?" · "+autoState.goal.slice(0,22):"");
    }
    function stopAuto(reason=""){
      if(autoState.timer){clearTimeout(autoState.timer);autoState.timer=null}
      autoState.active=false;autoState.waitingBattle=false;autoState.pendingBeat=null;
      if(busy)busy.abort();
      if(reason)record({role:"notice",text:reason});
      syncAutoStatus();
    }
    $("modeSwitch").onclick=e=>{
      const m=e.target.dataset.mode;if(!m||m===agentMode)return;
      if(autoState.active||autoState.timer||autoState.waitingBattle)stopAuto("切换助手定位，已停止自治循环。");
      agentMode=m;rememberConnection();syncModeUI();
    };
    $("advisorAllowSim").onchange=e=>{advisorAllowSim=e.target.checked;rememberConnection()};
    $("autoMaxBeats").oninput=$("autoStall").oninput=rememberConnection;
    $("stopAuto").onclick=()=>stopAuto("玩家已急停自治循环，所有已完成改动与笔记均已保留。");
    function renderProfiles(id){
      const select=$("apiProfiles");
      select.replaceChildren(new Option("选择已保存的配置",""),...profiles.list().map(p=>new Option(p.name,p.id)));
      select.value=id||"";
      $("saveApiKey").disabled=!profiles.encrypted;
      $("saveApiKeyLabel").textContent=profiles.encrypted?"用 Windows 系统加密保存 API Key":"API Key 仅本次运行";
      $("loadApiProfile").disabled=$("deleteApiProfile").disabled=!select.value||profileBusy;
      $("saveApiProfile").disabled=profileBusy||!profilesReadable;
    }
    async function initProfiles(){
      try{
        await profiles.load();
        const current=profiles.get(activeProfile);
        if(current?.provider===api.provider&&current.config.base===api[api.provider].base){
          api[api.provider].key=current.key||"";
          $("apiProfileName").value=current.name;$("saveApiKey").checked=!!current.key;
        }else activeProfile="";
      }catch(e){
        activeProfile="";profilesReadable=false;
        error(e);
      }
      renderProfiles(activeProfile);
    }
    function profileAction(fn){
      return async()=>{
        if(profileBusy)return;
        profileBusy=true;
        renderProfiles($("apiProfiles").value);
        try{await fn()}
        catch(e){error(e)}
        finally{profileBusy=false;renderProfiles($("apiProfiles").value)}
      };
    }
    $("apiProfiles").onchange=()=>renderProfiles($("apiProfiles").value);
    $("loadApiProfile").onclick=profileAction(()=>{
      const p=profiles.get($("apiProfiles").value);
      if(!p)return;
      api.provider=p.provider;
      Object.assign(api[p.provider],p.config,{key:p.key||""});
      $("agentBudget").value=p.budget||16;
      activeProfile=p.id;
      $("apiProfileName").value=p.name;$("saveApiKey").checked=!!p.key;
      settings();rememberConnection();draw();
      error("已使用配置 "+p.name);
    });
    $("saveApiProfile").onclick=profileAction(async()=>{
      const name=$("apiProfileName").value.trim(),provider=api.provider,config=clean(provider);
      assert(name&&config.base&&config.model,"请填写配置名称、API 基址和模型 ID");
      const url=new URL(config.base);
      assert(!url.username&&!url.password&&!url.search&&!url.hash,"API 基址请填写服务地址，密钥请填入 API Key");
      const existing=profiles.named(name);
      if(existing&&!confirm("覆盖已保存的配置「"+name+"」？"))return;
      const id=existing?.id??stamp(),runtimeKey=api[provider].key;
      const saved=await profiles.save({id,name,provider,config,key:runtimeKey,budget:$("agentBudget").value},
        {rememberKey:$("saveApiKey").checked});
      if(api.provider===provider&&api[provider].base===config.base&&api[provider].model===config.model&&api[provider].key===runtimeKey)activeProfile=id;
      renderProfiles(id);rememberConnection();
      error("已保存配置 "+name+(saved.key?" · API Key 已加密保存":""));
    });
    $("deleteApiProfile").onclick=profileAction(async()=>{
      const p=profiles.get($("apiProfiles").value);
      if(!p||!confirm("删除已保存的配置「"+p.name+"」？"))return;
      await profiles.remove(p.id);
      if(activeProfile===p.id){
        activeProfile="";api[api.provider].key="";
        $("agentKey").value="";$("apiProfileName").value="";$("saveApiKey").checked=false;
        rememberConnection();
      }
      renderProfiles(activeProfile);error("已删除配置 "+p.name);
    });
    $("agentBudget").oninput=rememberConnection;
    $("agentProvider").onchange=e=>{
      const previous=api.provider;api.provider=e.target.value;activeProfile="";
      if(previous!=="gemini"&&api.provider!=="gemini"&&!api[api.provider].model){
        const {base,model}=api[previous];Object.assign(api[api.provider],{base,model});
      }
      settings();rememberConnection();
    };
    for(const [id,key] of Object.entries({agentBase:"base",agentModel:"model",agentKey:"key",agentEffort:"effort",thinkingBudget:"thinkingBudget",thinkingMode:"thinkingMode",toolMode:"toolMode",showThoughts:"thoughts",useStream:"stream"})){
      $(id).oninput=e=>{
        const t=e.target,c=api[api.provider],value=t.type==="checkbox"?t.checked:t.value.trim();
        if(key==="base"&&c.base!==value){c.key="";$("agentKey").value="";activeProfile=""}
        if(key==="key"&&c.key!==value)activeProfile="";
        c[key]=value;
        $("budgetRow").hidden=api[api.provider].effort!=="budget";rememberConnection();
      };
    }
    $("saveConnection").onclick=()=>{rememberConnection();draw();show("talk")};
    function setTalkDrawer(which){
      const openChats=which==="chats",openMode=which==="mode";
      $("av-chats").hidden=!openChats;
      $("modeDrawer").hidden=!openMode;
      $("chatDrawerBtn").setAttribute("aria-expanded",openChats);
      $("modeToggle").setAttribute("aria-expanded",openMode);
      if(openChats)listChats().catch(error);
    }
    $("chatDrawerBtn").onclick=()=>{
      if(view!=="talk")show("talk");
      setTalkDrawer($("av-chats").hidden?"chats":null);
    };
    $("modeToggle").onclick=()=>{
      if(view!=="talk")show("talk");
      setTalkDrawer($("modeDrawer").hidden?"mode":null);
    };
    function show(name){
      const tabName=name==="chats"?"talk":name;
      view=tabName;
      for(const b of $("agentNav").children){const on=b.dataset.view===tabName;b.setAttribute("aria-pressed",on);$("av-"+b.dataset.view).hidden=!on}
      if(name==="chats")setTalkDrawer("chats");
      else if(name==="talk"){setTalkDrawer(null);contextLabel();$("messages").scrollTop=$("messages").scrollHeight}
      if(tabName==="files")list($("findFile").value.trim()).catch(error);
      if(tabName==="settings"){settings();refreshBridgeUI().catch(error)}
    }
    function contextLabel(){const s=game.state();$("agentContext").textContent=modeMeta[agentMode].label+" · "+(s.mode==="sandbox"?"沙盒":"锦标赛")+" · "+(api[api.provider].model||"未配置模型")+" · "+effortLabels[api[api.provider].effort];$("currentChatTitle").textContent=chatTitle(chat)}
    $("agentNav").onclick=e=>{if(e.target.dataset.view)show(e.target.dataset.view)};
    let activeReplayFile="";
    function positionEditor(){
      const ed=$("editor");
      if(ed.hidden)return;
      ed.dataset.anchor=!$("agentPanel").hidden?"agent":!$("replayPanel").hidden?"replay":"none";
    }
    function setLeftPanel(which){
      const showAgent=which==="agent",showReplay=which==="replay";
      $("agentPanel").hidden=!showAgent;
      $("replayPanel").hidden=!showReplay;
      $("compiler").classList.toggle("active",showAgent);
      $("replays")?.classList.toggle("active",showReplay);
      if(!showAgent&&!showReplay)$("editor").hidden=true;
      positionEditor();
      game.scene();
      if(showAgent)show(view);
      if(showReplay)renderReplays($("replayFind").value.trim()).catch(error);
    }
    $("editorClose").onclick=()=>{$("editor").hidden=true};
    $("compiler").onclick=()=>setLeftPanel($("agentPanel").hidden?"agent":null);
    $("agentClose").onclick=()=>setLeftPanel(null);
    if($("replays"))$("replays").onclick=()=>setLeftPanel($("replayPanel").hidden?"replay":null);
    $("replayClose").onclick=()=>setLeftPanel(null);
    const review=Review.mount({game,el,button,error,show});
    $("replayCompare").onclick=()=>review.open(activeReplayFile?{file:activeReplayFile}:undefined).catch(error);
    function formatMtime(ms){
      if(!ms)return "";
      const d=new Date(ms),p=n=>String(n).padStart(2,"0");
      return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+" "+p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());
    }
    function renderReplayBar(file,r){
      const box=$("replayCurrent");box.replaceChildren();
      if(!file||!r)return;
      const meta=el("div",null,"replayMeta");
      const titleText=file.slice("reports/".length).replace(/\.json$/,"");
      const resText=(r.winner<0?"平局":r.winner?"敌方胜":"我方胜")+" · "+r.seconds+"s";
      meta.append(el("b",titleText),el("small",resText));
      const bar=el("div",null,"agentBar");
      bar.append(
        button("↻ 重播",()=>playReportFile(file)),
        button("载入部署",()=>loadReportPrep(file)),
        button("双局复盘",()=>review.open({file})),
        button("报表详情",()=>openFile(file,{keepPanel:true}).catch(error))
      );
      box.append(meta,bar);
    }
    async function playReportFile(file){
      try{
        const r=await json(file);
        const b=H.validate(r.battle);
        activeReplayFile=file;
        $("editor").hidden=true;
        game.playBattle(b,file);
        renderReplayBar(file,r);
        for(const item of $("replayList").querySelectorAll(".replayItem")){
          item.classList.toggle("active",item.dataset.file===file);
        }
      }catch(e){error(e)}
    }
    async function loadReportPrep(file){
      try{
        const b=await fromFile(file);
        game.loadIntoPrep(b);
      }catch(e){error(e)}
    }
    async function renderReplays(query=""){
      const listBox=$("replayList");
      const items=await H.listRecent(n=>n.startsWith("reports/"),"reports");
      const q=query.toLowerCase();
      const matched=q?items.filter(x=>x.name.toLowerCase().includes(q)):items;
      listBox.replaceChildren();
      if(!matched.length){listBox.append(el("p",items.length?"没有匹配的战报":"暂无战报，打一局或试跑后即可在此点播。","muted"));return}
      for(const item of matched){
        const btn=el("button",null,"replayItem"+(item.name===activeReplayFile?" active":""));
        btn.dataset.file=item.name;
        const shortName=item.name.slice("reports/".length).replace(/\.json$/,"");
        const timeStr=formatMtime(item.mtimeMs);
        btn.append(el("b",shortName),el("small",timeStr||"本地记录"));
        btn.onclick=()=>playReportFile(item.name);
        listBox.append(btn);
      }
    }
    $("replayFind").oninput=e=>renderReplays(e.target.value.trim()).catch(error);
    $("replayRefresh").onclick=()=>renderReplays($("replayFind").value.trim()).catch(error);
    const labels={point:"标记复盘时刻",compare:"对照两局",state:"查看战局",unit:"检查槽位",rules:"查询规则",mech:"查看机体",source:"查阅引擎",mirrors:"查询镜像队",mirror:"切换镜像队",edit:"修改编队",simulate:"模拟对局",report:"读取战报",trace:"追踪战况",decisions:"检查决策分支",library:"查看固件",files:"列出文件",read:"读取文件",search:"搜索工作区",propose:"提议保存笔记",removeSkill:"移除技能",saveTeam:"保存编队",loadTeam:"载入编队",saveFirmware:"保存固件",control:"操作对局",wait:"等待对局",history:"查阅历史",mission:"更新目标板",heartbeat:"预约心跳唤醒",writeNote:"自动写入笔记"};
    function draw(){
      $("currentChatTitle").textContent=chatTitle(chat);
      const log=$("messages"),expanded=new Set([...log.querySelectorAll("details[open]")].map(d=>d.dataset.row));
      log.replaceChildren();
      if(!history.length){
        const tr=s=>(typeof I18n!=="undefined"?I18n.tr(s):s);
        log.append(el("h3",tr("从整场对局开始")),el("p",tr("我能查看双方编队和固件，调整部署，在副本中对比方案，再按时间复盘。"),"muted"));
        for(const q of ["检查双方阵容，找出我方最容易被针对的位置。","让当前阵容分别对战五支镜像队，分析最难的一场。","复盘最近战报，找出第一次减员前发生了什么。"]){
          const label=tr(q);
          log.append(button(label,()=>{$("ask").value=label;$("ask").focus()}));
        }
        if(!api[api.provider].key)log.append(button(tr("配置模型连接"),()=>show("settings")));
      }
      history.forEach((m,i)=>{
        const node=el("article",null,m.role);
        if(m.role==="tool"){
          const d=el("details");d.append(el("summary",(m.error?"失败 · ":"完成 · ")+(labels[m.call.tool]||m.call.tool)+(m.result?.file?"  "+m.result.file:"")),el("pre",pretty({call:m.call,result:m.result})));node.append(d);
          if(m.error)node.append(el("p",m.result.error));
          if(!m.error&&m.call?.tool==="propose")node.append(button("审阅并保存 "+m.call.file,()=>editFile(m.call.file,m.call.text,true)));
          if(!m.error&&m.call?.tool==="writeNote")node.append(button("查看已写入 "+m.call.file,()=>openFile(m.call.file)));
          if(!m.error&&m.call?.tool==="mission")node.append(button("查看目标板 plans/mission.md",()=>openFile("plans/mission.md")));
          if(!m.error&&m.call?.tool==="simulate"&&m.result.file)node.append(button("查看实验索引 · "+m.result.total+" 局",()=>openFile(m.result.file)));
          if(!m.error&&m.call?.tool==="simulate"&&!m.result.runs)for(const group of m.result.standings||[]){
            node.append(el("div",(group.label||"方案 "+(group.index+1))+" · "+(group.mirror==null?"当前对手":Atlas.ghosts[group.mirror][0])+" · "+group.wins+"胜 "+group.losses+"负 "+group.draws+"平"));
            for(const [kind,file] of Object.entries(group.samples))node.append(button(({wins:"胜局",losses:"败局",draws:"平局",timeout:"超时"})[kind],()=>openFile(file)));
          }
          if(!m.error&&m.call?.tool==="simulate")for(const r of m.result.runs||[])node.append(button((r.mirror==null?"当前方案":Atlas.ghosts[r.mirror][0])+" · "+r.seconds+" 秒 · "+(["我方胜","敌方胜"][r.winner]||"平局"),()=>openFile(r.file)));
        }else{
          node.append(el("small",m.role==="user"?"你":m.role==="assistant"?"战术助手":"工作区"));
          if(m.meta){
            if(m.meta.fallback)node.append(el("p",m.meta.fallback));
            if(api[api.provider].thoughts)node.append(ModelView.thinking(m.meta));
          }
          if(m.text)node.append(m.role==="assistant"?ModelView.markdown(m.text):el("div",m.text));
        }
        review.cards(node,m);
        const details=node.querySelector("details");if(details){details.dataset.row=String(i);details.open=expanded.has(String(i))}
        log.append(node);
      });
      log.scrollTop=log.scrollHeight;
    }
    const drafts=new Map();
    let chatListRequest=0,chatSwitchRequest=0;
    const chats=AISessions.create({
      io:{...io,remove:file=>desktop?desktop.trashChat(file):localStorage.removeItem("forge.workspace."+file)},
      metadata:localStorage,metadataKey:"forge.chatMeta",prefix:"chats/",serialize:pretty
    });
    const chatTitle=()=>chats.title(chat,history.length?"未命名会话":"新会话");
    function freshChat(){switchChat("chats/"+stamp()+".json",[])}
    async function resumeChat(file){
      assert(!busy,"请先停止当前任务");
      const request=++chatSwitchRequest;
      const data=await chats.load(file);
      if(request!==chatSwitchRequest)return;
      if(file===chat){show("talk");return}
      switchChat(file,data);
    }
    async function listChats(){
      const request=++chatListRequest,box=$("chatList");
      box.replaceChildren(el("small","正在读取会话…","muted"));
      const archived=$("showArchivedChats").checked;
      const rows=await chats.catalog({archived});
      if(request!==chatListRequest||$("av-chats").hidden)return;
      const query=$("findChat").value.trim().toLowerCase();
      box.replaceChildren();
      for(const {id:file,title,preview,updated,unreadable} of rows){
        const name=title||"未命名会话";
        if(query&&![name,preview].some(x=>x.toLowerCase().includes(query)))continue;
        const isCurrent=file===chat;
        const row=el("article",null,"chatEntry"+(isCurrent?" current":"")),main=el("div",null,"chatMain"),actions=el("div",null,"chatOps");
        const heading=button(name,()=>resumeChat(file));heading.className="chatTitle";heading.title=unreadable?"该会话暂时无法读取":(preview?preview.slice(0,120):"点击继续对话");
        if(isCurrent)heading.setAttribute("aria-current","true");
        const stampText=updated?(()=>{const d=new Date(updated),p=n=>String(n).padStart(2,"0");return p(d.getMonth()+1)+"/"+p(d.getDate())+" "+p(d.getHours())+":"+p(d.getMinutes())})():"";
        main.append(heading);
        if(isCurrent)main.append(el("span","当前","chatBadge"));
        else if(unreadable)main.append(el("span","异常","chatBadge warn"));
        if(stampText)main.append(el("small",stampText,"chatTime muted"));
        actions.append(button("重命名",()=>{
          if(row.querySelector("form"))return;
          const form=el("form",null,"agentBar chatRename"),input=el("input"),submit=el("button","保存","minor");
          input.value=name;input.maxLength=80;input.required=true;input.setAttribute("aria-label","会话名称");
          submit.type="submit";
          form.append(input,submit,button("取消",()=>form.remove()));
          form.lastChild.type="button";
          input.onkeydown=e=>{if(e.key==="Escape"){e.preventDefault();form.remove()}};
          form.onsubmit=e=>{
            e.preventDefault();const title=input.value.trim();
            if(!title)return;
            try{chats.patch(file,{title});listChats().catch(error)}catch(err){error(err)}
          };
          row.append(form);input.focus();input.select();
        }),button(archived?"恢复":"归档",()=>{
          if(file===chat)assert(!busy,"请先停止当前任务");
          chats.patch(file,{archived:!archived});
          if(!archived&&file===chat)freshChat();
          else return listChats();
        }));
        if(archived)actions.append(button("删除",async()=>{
          assert(file!==chat||!busy,"请先停止当前任务");
          if(!confirm(desktop?"将会话「"+name+"」移到回收站？":"永久删除会话「"+name+"」？"))return;
          if(file===chat)freshChat();
          await chats.remove(file);drafts.delete(file);
          if(!$("av-chats").hidden)await listChats();
        }));
        main.append(actions);
        row.onclick=e=>{if(!e.target.closest("button,form,input"))resumeChat(file).catch(error)};
        row.append(main);box.append(row);
      }
      if(!box.children.length)box.append(el("p",query?"没有匹配会话":archived?"暂无已归档会话":"发送消息后，会话会自动保存在这里。","muted"));
    }
    $("findChat").oninput=$("showArchivedChats").onchange=()=>listChats().catch(error);
    function record(m){
      history.push({...m,time:new Date().toISOString()});
      const write=chats.save(chat,history).catch(error);
      draw();localStorage.setItem("forge.chat",chat);
      if(!$("av-chats").hidden)listChats().catch(error);
      return write;
    }
    function switchChat(name,data){
      assert(!busy,"请先停止当前任务");assert(Array.isArray(data),"会话格式错误");
      chatSwitchRequest++;
      drafts.set(chat,$("ask").value);
      review.clear();chat=name;history=data;
      if(data.length)chats.remember(chat,data);
      $("ask").value=drafts.get(chat)||"";
      localStorage.setItem("forge.chat",chat);error("");draw();show("talk");
    }
    $("newChat").onclick=$("createChat").onclick=()=>{if(!busy)freshChat()};
    async function syncLibrary(key){try{await save("firmware/"+key+".json",game.library()[key])}catch(e){error(e)}}
    let actualReport="";
    async function archive(b,w,kind){
      const r=H.report(b,w,kind),file="reports/"+stamp()+".json";
      await save(file,r);latest=file;actualReport=file;
      if(view==="files")await list();
      if(!$("replayPanel").hidden)await renderReplays($("replayFind").value.trim());
      return file;
    }
    async function list(query=""){
      const names=(await H.listRecent()).map(x=>x.name),box=$("fileList");box.replaceChildren();
      if(!names.length)box.append(el("p","工作区暂无文件。"));
      const groups={memory:"偏好与记忆",skills:"战术技能",plans:"策略笔记",teams:"编队",reports:"战报",experiments:"批量推演",firmware:"固件库",chats:"对话"};
      for(const [dir,label] of Object.entries(groups)){
        const rows=[];
        for(const n of names.filter(x=>x.startsWith(dir+"/"))){
          if(query&&!n.includes(query)&&!(await io.read(n)).includes(query))continue;
          rows.push(n);
        }
        if(!rows.length)continue;
        const d=el("details");d.open=!!query||dir!=="firmware";d.append(el("summary",label+" · "+rows.length));
        for(const n of rows)d.append(button(n.slice(dir.length+1),()=>openFile(n)));
        box.append(d);
      }
      if(!box.children.length)box.append(el("p","没有匹配文件"));
    }
    $("findFile").onkeydown=e=>{if(e.key==="Enter")list(e.target.value.trim()).catch(error)};
    $("refreshFiles").onclick=()=>list($("findFile").value.trim()).catch(error);
    $("openFolder").hidden=!window.forgeDesk;
    $("openFolder").onclick=async()=>{const msg=await io.open();if(msg)error(Error(msg))};
    $("prefs").onclick=async()=>{
      const n="memory/preferences.md";
      try{editFile(n,(await io.list()).includes(n)?await io.read(n):"",true)}catch(e){error(e)}
    };
    $("newSkill").onclick=()=>editFile("skills/新技能.md","# 适用场景\n\n# 操作步骤\n\n# 如何判断效果\n",true);
    $("saveSquads").onclick=async()=>{
      const name=$("teamTitle").value.trim()||"当前编队";
      const m=await execute({tool:"saveTeam",name});if(m.error)error(m.result);else await openFile(m.result.file);
    };
    $("newNote").onclick=()=>editFile("plans/新笔记.md","",true);
    function editFile(name,text,editable,{keepPanel=false}={}){
      if(!keepPanel&&$("agentPanel").hidden&&$("replayPanel").hidden)setLeftPanel("agent");
      $("fileSummary").replaceChildren();$("fileText").rows=14;$("editor").hidden=false;positionEditor();$("fileName").value=name;$("fileName").readOnly=!editable;
      $("fileText").value=text;$("fileText").readOnly=!editable;
      const bar=$("fileActions");bar.replaceChildren(button("关闭",()=>{$("editor").hidden=true}));
      if(editable)bar.append(button("保存文件",async()=>{
        const n=$("fileName").value.trim();assert(validNote(n),"请使用 memory、skills 或 plans 下的 .md 文件名");
        if((await io.list()).includes(n)&&!confirm("更新已有文件 "+n+"？"))return;
        await io.write(n,$("fileText").value);await list();$("agentStatus").textContent="已保存 "+n;
      }));
      if(skills.isValid(name))bar.append(button("移除技能",async()=>{
        if(!confirm("确认移除技能 "+name+"？"))return;
        await skills.remove(name);$("editor").hidden=true;await list();$("agentStatus").textContent="已移除 "+name;
      }));
    }
    async function openFile(name,opts={}){
      const text=await io.read(name);editFile(name,text,validNote(name),opts);
      const bar=$("fileActions");
      if(name.startsWith("experiments/")){
        const batch=JSON.parse(text);
        for(const group of batch.standings){
          $("fileSummary").append(el("p",(group.label||"方案 "+(group.index+1))+" · "+(group.mirror==null?"当前对手":Atlas.ghosts[group.mirror][0])+" · "+group.wins+"胜 "+group.losses+"负 "+group.draws+"平"));
          for(const [kind,file] of Object.entries(group.samples))$("fileSummary").append(button(({wins:"胜局",losses:"败局",draws:"平局",timeout:"超时"})[kind],()=>openFile(file,opts)));
        }
      }
      if(name.startsWith("chats/"))bar.append(button("继续对话",()=>resumeChat(name)));
      if(/^(teams|reports)\//.test(name)){
        bar.append(button("共同复盘",()=>review.open({file:name})),button("载入沙盒部署",async()=>{await loadReportPrep(name)}));
        if(name.startsWith("reports/")){
          const r=JSON.parse(text);
          const table=el("table"),head=el("tr");
          for(const label of ["机体","装甲","输出","格挡","击毁","换敌","平均 ms"])head.append(el("th",label));
          table.append(head);
          for(const u of r.units){
            const row=el("tr");row.className=u.id<4?"homeRow":"awayRow";
            for(const value of [(u.id<4?"我 · ":"敌 · ")+Atlas.mechs[u.key].name,Math.ceil(u.hp),Math.round(u.stats.damage),Math.round(u.stats.blocked),u.stats.kills,u.stats.switches??"—",u.stats.meanMs??"—"])row.append(el("td",value));
            table.append(row);
          }
          $("fileSummary").append(el("p",(r.label||r.kind)+" · "+r.seconds+" 秒 · "+(r.winner<0?"平局":r.winner?"敌方胜":"我方胜")),table);
          for(const e of r.events)$("fileSummary").append(el("small",e.t.toFixed(2)+" s  "+e.text));
          $("fileText").rows=5;
          bar.prepend(el("b",(r.winner<0?"平局":r.winner?"敌方胜":"我方胜")+" · "+r.seconds+" 秒"));
          bar.append(button("在沙盒重演",async()=>{await playReportFile(name)}));
          bar.append(button("按时间复盘",()=>{setLeftPanel("agent");$("manualTool").value=pretty({tool:"trace",file:name,from:0,to:5});show("tools")}));
        }
      }
    }
    function change(b){
      const before=game.battle(),s=game.state();game.applyBattle(b);
      undo.push({before,after:game.battle(),mode:s.mode,mirror:s.mirror});$("undoTeam").hidden=false;$("undoTeam").disabled=!!busy;
      return H.overview(game.battle());
    }
    $("undoTeam").onclick=()=>{
      try{
        const u=undo.at(-1),s=game.state();
        assert(u&&s.mode===u.mode&&s.mirror===u.mirror,"请回到对应模式和镜像队后撤销");
        if(pretty(game.battle())!==pretty(u.after)&&!confirm("撤销也会覆盖后续手动修改，继续？"))return;
        game.applyBattle(u.before);undo.pop();$("undoTeam").disabled=!undo.length;$("undoTeam").hidden=!undo.length;record({role:"notice",text:"已撤销上一次编队修改。"});
      }catch(e){error(e)}
    };
    async function fromFile(file){
      assert(/^(teams|reports)\//.test(file),"请选择编队或战报文件");
      return H.validate((await json(file)).battle);
    }
    const title=s=>String(s||"编队").replace(/[^\p{L}\p{N} _-]/gu,"").slice(0,36)||"编队";
    async function runTool(c,signal,opts={}){
      const b=game.battle(),s=game.state();
      switch(c.tool){
        case "point":case "compare":return review.tool(c);
        case "state":return {...s,...H.overview(b)};
        case "unit":return game.unit(c.id);
        case "rules":return H.rules();
        case "mech":assert(Atlas.keys.includes(c.key),"未知机种");return Atlas.mechs[c.key];
        case "source":{
          assert(["engine.js","data.js","tactics.js"].includes(c.file),"可查 engine.js、data.js、tactics.js");
          return H.sourceLines(await io.source(c.file),c);
        }
        case "mirrors":return Atlas.ghosts;
        case "mirror":game.mirror(c.index);return H.overview(game.battle());
        case "edit":return change(H.patch(b,c.changes));
        case "loadTeam":assert(s.mode==="sandbox","请先切换到沙盒");return change(await fromFile(c.file));
        case "saveTeam":{
          const file="teams/"+title(c.name)+"-"+stamp()+".json";
          await save(file,{battle:H.patch(b,c.changes)});return {file};
        }
        case "simulate":{
          const base=c.teamFile?await fromFile(c.teamFile):b,runs=[];
          assert(!c.offset,"用 read 分页读取上次返回的实验索引 file");
          const cases=H.experiments(base,c);
          const file=cases.length>1||c.compact||c.variants?"experiments/"+stamp()+".json":null;
          const summary=()=>({file,versions:H.versions,total:runs.length,planned:cases.length,standings:H.standings(runs)});
          const saveIndex=async()=>{if(file)await save(file,{...summary(),runs})};
          try{
            for(const [i,trial] of cases.entries()){
              const {battle,mirror,side,index,label}=trial;
              signal?.throwIfAborted();
              $("agentStatus").textContent="本地试跑 "+(i+1)+" / "+cases.length;
              const result=await H.simulateAsync(battle,signal),reportFile="reports/"+stamp()+".json";
              Object.assign(result,{label,mirror,side,index});
              await save(reportFile,result);latest=reportFile;
              runs.push({file:reportFile,mirror,side,index,label,seed:battle.seed,winner:result.winner,timeout:result.timeout,seconds:result.seconds,
                units:result.units.map(u=>[u.id,u.key,u.hp,Math.round(u.stats.damage),u.stats.kills])});
              if(runs.length%16===0)await saveIndex();
            }
          }finally{await saveIndex()}
          if(c.compact??Boolean(c.variants||c.swapSides||c.bothOrders))return summary();
          return {...summary(),columns:["id","key","hp","damage","kills"],runs};
        }
        case "report":case "trace":case "decisions":{
          const file=c.file||latest;if(c.tool!=="report")return H[c.tool](await fromFile(file),c);
          assert(file?.startsWith("reports/"),"暂无战报，请先试跑或选取 reports 文件");
          const r=await json(file);

          return {...r,file,battle:H.overview(r.battle)};
        }
        case "library":return c.key?game.library()[c.key]||[]:game.library();
        case "saveFirmware":{
          const unit=game.unit(c.id).config,list=game.library()[unit.key]||[],fw=Atlas.validate({...unit.fw,name:c.name},unit.key);
          assert(!list.some(x=>x.name===fw.name),"重名，请另取名称");game.store(unit.key,[...list,fw]);return {saved:fw.name};
        }
        case "history":return history.slice(c.start??0,(c.start??0)+(c.count??1));
        case "files":return (await io.list()).filter(n=>!c.query||n.includes(c.query));
        case "read":return io.read(c.file);
        case "search":{
          assert(c.query,"缺少搜索词");const out=[];
          for(const file of await io.list()){
            if(c.folder&&!file.startsWith(c.folder+"/"))continue;
            const text=await io.read(file),i=text.indexOf(c.query);
            if(i>=0)out.push({file,offset:i,excerpt:text.slice(Math.max(0,i-80),i+160)});
          }
          return out;
        }
        case "propose":assert(validNote(c.file)&&typeof c.text==="string","需要笔记路径和完整文本");return {pendingPlayerSave:c.file};
        case "wait":{
          const until=Date.now()+1000*(c.seconds??15);
          while(["battle","replay"].includes(game.state().phase)&&Date.now()<until&&!game.state().paused){
            signal?.throwIfAborted();await new Promise(r=>setTimeout(r,200));
          }
          return game.state();
        }
        case "control":game.control(c.action);return game.state();
        case "mission":{
          const file="plans/mission.md";
          let existing="";
          if((await io.list()).includes(file))existing=await io.read(file);
          if(!c.goal&&!c.status&&!c.note&&!c.nextCheck&&c.done===undefined)return {file,text:existing||"(尚未建立目标板)"};
          if(c.goal)autoState.goal=String(c.goal).slice(0,160);
          const lines=[
            "# 自主代理目标板",
            "- 更新时间：" + new Date().toLocaleString(),
            "- 状态：" + (c.done ? "已完成" : (c.status || "进行中")),
            "- 总目标：" + (c.goal || autoState.goal || "延续既有目标"),
            c.nextCheck ? "- 下一步检查点：" + c.nextCheck : "",
            c.reason ? "- 结束/暂停原因：" + c.reason : "",
            "",
            "## 最新进展记录",
            c.note || "(本拍未附详细记录)",
            existing ? "\n---\n## 过往摘要\n" + existing.slice(0,2400) : ""
          ].filter(x=>x!==null).join("\n");
          await io.write(file,lines);
          autoState.progressThisBeat=true;
          if(c.done){autoState.done=true;autoState.doneReason=c.reason||"自主代理已宣布目标完成。"}
          syncAutoStatus();
          return {file,done:autoState.done,status:c.done?"已完成":(c.status||"进行中")};
        }
        case "heartbeat":{
          assert(agentMode==="autonomous","heartbeat 仅在自主代理模式下可用");
          const waitFor=c.waitFor==="battle"?"battle":"none";
          const seconds=Math.max(.5,Math.min(30,Number(c.seconds??2)||2));
          autoState.pendingBeat={waitFor,seconds,note:String(c.note||"").slice(0,200)};
          return {scheduled:true,waitFor,seconds,beat:autoState.beat,maxBeats:autoState.maxBeats,hint:"已预约下一次干净上下文唤醒，请简短汇报本拍结论后结束本轮回复。"};
        }
        case "writeNote":{
          assert(opts.fromExternal||agentMode==="autonomous","writeNote 仅在自主代理模式或外部协作模式下可用");
          assert(validAutoNote(c.file)&&typeof c.text==="string","自主写入仅限 plans/*.md 或 skills/*.md，偏好请使用 propose");
          await io.write(c.file,c.text);
          if(!opts.fromExternal)autoState.progressThisBeat=true;
          if(view==="files")await list();
          return {file:c.file,saved:true,bytes:c.text.length};
        }
        case "removeSkill":{
          const removed=await skills.remove(c.file,{
            allow:file=>opts.fromExternal||agentMode!=="advisor"||file===onboardingSkillFile,
            denyMessage:"顾问模式仅允许移除已完成的新手引导技能",
            reason:c.reason
          });
          if(view==="files")await list();
          return removed;
        }
        default:throw Error("未知工具 "+c.tool);
      }
    }
    async function execute(call,signal,enforceRole=false){
      try{
        const allowed=enforceRole?activeSchema():{...H.schema,...H.autoSchema};
        if(enforceRole&&call&&!Object.hasOwn(allowed,call.tool)){
          throw Error(agentMode==="advisor"?"当前为顾问只读模式，禁止直接修改编队或控制对局。":"当前定位未开放工具 "+call.tool);
        }
        assert(call&&Object.hasOwn(allowed,call.tool),call?.error||"未知工具 "+call?.tool+"，请查工具目录");
        let result=await runTool(call,signal);
        if(["edit","simulate","saveTeam","saveFirmware","control","writeNote","mission"].includes(call.tool))autoState.progressThisBeat=true;
        const raw=typeof result==="string"?result:JSON.stringify(result),offset=Math.max(0,Number(call.offset)||0),limit=Math.max(1,Number(call.limit)||12000);
        if(call.tool==="simulate"&&raw.length>limit&&result.file){
          result={file:result.file,total:result.total,hint:"结果较长，用 read 读取此实验索引并按 offset 翻页",preview:raw.slice(0,limit)};
        }else if(raw.length>limit||offset)result={text:raw.slice(offset,offset+limit),next:raw.length>offset+limit?offset+limit:null,total:raw.length};
        const item={role:"tool",call,result};await record(item);return item;
      }catch(e){const item={role:"tool",call:call||{tool:"?"},error:true,result:{error:e.message}};await record(item);return item}
    }
    async function packet(compactBeat=false){
      const files=await io.list(),notes=[];
      for(const file of files.filter(n=>/^(memory|skills|plans)\//.test(n))){
        const text=await io.read(file);notes.push({file,summary:text.trim().slice(0,160)});
      }
      const preferences=files.includes("memory/preferences.md")?(await io.read("memory/preferences.md")).slice(0,5000):"";
      const activeSkills=await skills.active([onboardingSkillFile],files);
      const mission=agentMode==="autonomous"&&files.includes("plans/mission.md")?(await io.read("plans/mission.md")).slice(0,3500):"";
      const recent=[],lastUser=history.findLastIndex(x=>x.role==="user");let size=0;
      if(compactBeat){
        const tail=history.slice(-6).map(({meta,...v})=>v.role==="tool"?{role:"tool",tool:v.call?.tool,error:v.error,file:v.result?.file}:v);
        recent.push(...tail);
      }else for(let i=history.length-1;i>=0;i--){
        const {meta,...visible}=history[i];let m=visible;
        if(m.role==="tool"&&i<lastUser){
          m={role:"tool",tool:m.call.tool,error:m.error,files:m.result?.runs?.map(r=>r.file)??m.result?.file,historyIndex:i};
        }
        const n=JSON.stringify(m).length;
        if(recent.length&&size+n>45000)break;
        recent.unshift(m);size+=n;
      }
      const out={mode:agentMode,state:game.state(),deployment:H.overview(game.battle()),roster:Atlas.keys.map(k=>[k,Atlas.mechs[k].name,Atlas.mechs[k].role]),
        workspace:{pinned:review.pins(),preferences,notes,...(activeSkills.length?{activeSkills}:{}),latestReport:latest,recentTeams:files.filter(n=>n.startsWith("teams/")).slice(-6),chat,olderMessages:history.length-recent.length},
        focus:history.findLast(m=>m.role==="user")?.focus,request:history.findLast(m=>m.role==="user")?.text,history:recent};
      if(agentMode==="autonomous"){
        out.autonomous={beat:autoState.beat,maxBeats:autoState.maxBeats,stall:autoState.stall,stallLimit:autoState.stallLimit,mission};
      }
      return out;
    }
    async function batch(calls,signal,enforceRole=false){
      assert(Array.isArray(calls)&&calls.length,"需要非空 calls 数组");
      const results=[];
      const readOnly=new Set(["state","unit","rules","mech","source","mirrors","report","trace","decisions","library","files","read"]);
      for(let i=0;i<calls.length;){
        signal?.throwIfAborted();
        if(readOnly.has(calls[i]?.tool)){
          let end=i+1;while(end<calls.length&&readOnly.has(calls[end]?.tool))end++;
          const group=calls.slice(i,end);
          $("agentStatus").textContent="查询 "+group.map(c=>labels[c.tool]).join(" · ");
          results.push(...await Promise.all(group.map(c=>execute(c,signal,enforceRole))));
          i=end;continue;
        }
        const call=calls[i++];
        if(results.some(x=>x.error)){
          const skipped={role:"tool",call:call||{tool:"?"},error:true,result:{error:"前序调用失败，本项跳过。修正后只重试未完成部分。"}};
          await record(skipped);results.push(skipped);continue;
        }
        $("agentStatus").textContent="执行 "+(labels[call?.tool]||call?.tool);
        results.push(await execute(call,signal,enforceRole));
      }
      return results;
    }
    function lock(controller){
      busy=controller;for(const id of ["sendAgent","newChat","createChat","runTool","undoTeam"])$(id).disabled=!!busy||(id==="undoTeam"&&!undo.length);
      $("stopAgent").hidden=!busy;
      syncAutoStatus();
    }
    $("stopAgent").onclick=()=>{if(autoState.active||autoState.timer||autoState.waitingBattle)stopAuto("已停止当前任务与自治循环。");else busy?.abort()};
    async function runTurn({promptText,focus,isHeartbeat=false}){
      const config={provider:api.provider,...api[api.provider]};
      if(!config.key||!config.model){show("settings");error(Error("填写模型和密钥后返回发送，输入内容会保留。"));return}
      const controller=new AbortController(),signal=controller.signal;lock(controller);
      autoState.pendingBeat=null;autoState.progressThisBeat=false;
      try{
        if(!isHeartbeat){
          $("ask").value="";review.clear();await record({role:"user",text:promptText,focus:focus||undefined});
        }else{
          await record({role:"notice",text:"心跳唤醒 · 第 "+autoState.beat+" / "+autoState.maxBeats+" 拍"+(promptText?" · "+promptText:"")});
        }
        const budget=Math.max(1,Math.floor(+$("agentBudget").value||16));
        const schema=activeSchema();
        const langNote=typeof I18n!=="undefined"&&I18n.isEn()?"\n## Language\nThe player is currently using the English UI. Reply in clear, concise English unless they write in another language.\n":"";
        const session=ModelIO.session({...config,bridge:window.forgeDesk},{system:intro+modePrompt[agentMode]+langNote,compat:compatFor(schema),tools:arenaTools(schema)});
        const log=$("messages");
        let live=null,lastPaint=0;
        const result=await AgentLoop.run({session,budget,signal,
          context:async continuing=>{
            const data=await packet(isHeartbeat);
            if(isHeartbeat)data.request="【心跳唤醒 第 "+autoState.beat+"/"+autoState.maxBeats+" 拍】"+(promptText||"请读取 plans/mission.md 与最新战报，继续推进自治任务；若已完成请调用 mission(done=true)。");
            if(continuing){delete data.history;delete data.request;data.update="这是工具执行后的最新局面，请继续处理本轮请求。"}
            return JSON.stringify(data);
          },
          progress:(i,n)=>{$("agentStatus").textContent=(agentMode==="autonomous"?"自治第 "+autoState.beat+" 拍 · ":"")+"模型调用 "+i+" / "+n+" · "+effortLabels[config.effort];live=null;lastPaint=0},
          preview:({answer,thought})=>{
            if(signal.aborted||performance.now()-lastPaint<75&&live)return;
            lastPaint=performance.now();
            if(!live){live=el("article",null,"assistant");log.append(live)}
            const follow=log.scrollHeight-log.scrollTop-log.clientHeight<120;
            live.replaceChildren();
            if(config.thoughts&&thought)live.append(ModelView.thinking({kind:config.provider==="openai"?"接口返回的思考内容":"推理摘要",thought,requested:true},true));
            const tagged=answer.match(/^\s*<think>([\s\S]*?)(?:<\/think>|$)/i);
            if(config.thoughts&&!thought&&tagged?.[1])live.append(ModelView.thinking({kind:"接口返回的思考内容",thought:tagged[1],requested:true},true));
            if(answer)live.append(el("div",tagged?answer.slice(tagged[0].length):answer));
            if(follow||!log.querySelector(".modelThinking"))log.scrollTop=log.scrollHeight;
          },
          reply:async turn=>{await record({role:"assistant",text:turn.answer||"",meta:turn.meta})},
          execute:(calls,sig)=>batch(calls,sig,true)
        });
        if(result.done){$("agentStatus").textContent=""}
        else error(Error("已达本次调用预算。发送“继续”即可接着处理。"));
      }catch(e){
        if(signal.aborted){error(Error("已停止，已完成的操作保留。"));autoState.active=false}
        else{error(e);autoState.active=false}
      }
      finally{lock(null);contextLabel()}
      if(agentMode==="autonomous"&&autoState.active){
        if(autoState.done){
          autoState.active=false;
          await record({role:"notice",text:"自治完成 · "+autoState.doneReason});
          syncAutoStatus();return;
        }
        if(!autoState.pendingBeat){
          autoState.active=false;syncAutoStatus();return;
        }
        if(autoState.progressThisBeat)autoState.stall=0;else autoState.stall++;
        if(autoState.stall>=autoState.stallLimit){
          autoState.active=false;
          await record({role:"notice",text:"无进展熔断 · 连续 "+autoState.stall+" 拍未产生实质实验或方案推进，已自动暂停等待你的指示。"});
          syncAutoStatus();return;
        }
        if(autoState.beat>=autoState.maxBeats){
          autoState.active=false;
          await record({role:"notice",text:"预算熔断 · 已达到最大心跳拍数（"+autoState.maxBeats+" 拍），已自动停机。"});
          syncAutoStatus();return;
        }
        const next=autoState.pendingBeat;
        autoState.pendingBeat=null;
        if(next.waitFor==="battle"&&["battle","replay"].includes(game.state().phase)){
          autoState.waitingBattle=true;
          autoState.nextNote=next.note;
          syncAutoStatus();
        }else{
          autoState.timer=setTimeout(()=>{
            autoState.timer=null;
            if(!autoState.active||agentMode!=="autonomous")return;
            autoState.beat++;syncAutoStatus();
            runTurn({promptText:next.note,isHeartbeat:true});
          },Math.round(next.seconds*1000));
          syncAutoStatus();
        }
      }
    }
    async function send(){
      const focus=review.pending(),text=$("ask").value.trim()||(focus?"一起看看这一帧。":"");if(!text||busy)return;
      if(autoState.timer){clearTimeout(autoState.timer);autoState.timer=null}
      autoState.waitingBattle=false;
      if(agentMode==="autonomous"){
        autoState.active=true;autoState.beat=1;
        autoState.maxBeats=Math.max(1,Math.min(30,Math.floor(+$("autoMaxBeats").value||6)));
        autoState.stall=0;autoState.stallLimit=Math.max(1,Math.min(10,Math.floor(+$("autoStall").value||3)));
        autoState.done=false;autoState.doneReason="";autoState.goal=text.slice(0,160);
      }else autoState.active=false;
      syncAutoStatus();
      await runTurn({promptText:text,focus,isHeartbeat:false});
    }
    function onBattleFinished(file){
      if(agentMode==="autonomous"&&autoState.active&&autoState.waitingBattle&&!busy){
        autoState.waitingBattle=false;
        autoState.beat++;syncAutoStatus();
        runTurn({promptText:(autoState.nextNote?autoState.nextNote+" · ":"")+"实战已结束，最新战报 "+file,isHeartbeat:true});
      }
    }
    $("sendAgent").onclick=send;
    $("ask").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
    $("copyContext").onclick=async()=>{try{const sc=activeSchema();const langNote=typeof I18n!=="undefined"&&I18n.isEn()?"\n## Language\nThe player is currently using the English UI. Reply in clear, concise English unless they write in another language.\n":"";await Compiler.copy(intro+modePrompt[agentMode]+langNote+compatFor(sc)+"\n"+pretty(await packet())+"\n玩家补充 "+$("ask").value);$("agentStatus").textContent="已复制上下文"}catch(e){error(e)}};
    $("runTool").onclick=async()=>{
      if(busy)return;const ctrl=new AbortController();lock(ctrl);
      try{const c=parse($("manualTool").value);$("manualResult").textContent=pretty(await batch(c.calls||[c],ctrl.signal));$("agentStatus").textContent=""}
      catch(e){error(e)}finally{lock(null)}
    };
    for(const [tool,desc] of Object.entries({...H.schema,...H.autoSchema})){
      const row=el("div",null,"toolRow");row.append(button(tool,()=>{$("manualTool").value=pretty({tool});$("manualTool").focus()}),el("span",desc));$("toolList").append(row);
    }
    let bridgeInfo=null,extQueue=Promise.resolve(),toastTimer=null;
    function showExtToast(text,{canUndo=false,focus=null}={}){
      const box=$("extToast");
      box.replaceChildren(el("span",text));
      if(canUndo&&undo.length)box.append(button("撤销",()=>{$("undoTeam").click();box.hidden=true}));
      if(focus)box.append(button("打开复盘",()=>{review.open(focus);box.hidden=true}));
      box.append(button("×",()=>{box.hidden=true}));
      box.hidden=false;
      if(toastTimer)clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>{box.hidden=true;toastTimer=null},9000);
    }
    function renderBridgeUI(info){
      bridgeInfo=info;
      if(!desktop?.bridgeStatus){
        $("extEnabled").disabled=true;$("extTier").disabled=true;
        $("extStatus").textContent="浏览器调试模式不支持本地接入，请从桌面客户端启动。";
        $("extActions").hidden=true;return;
      }
      $("extEnabled").disabled=false;$("extTier").disabled=false;
      $("extEnabled").checked=Boolean(info?.enabled);
      if(info?.tier)$("extTier").value=info.tier;
      $("extActions").hidden=!info?.running;
      if(info?.running){
        $("extStatus").textContent="运行中 · "+info.url+" · 权限："+(extTierLabels[info.tier]||info.tier);
        $("extHint").textContent="已写入自动发现文件，CLI 与 stdio MCP 无需手抄令牌。说明文档："+info.skillPath;
      }else if(info?.error){
        $("extStatus").textContent="启动失败 · "+info.error;
      }else{
        $("extStatus").textContent="未开启";
        $("extHint").textContent="开启后可让 Codex、Antigravity、Claude Desktop 等外部工具共用同一套游戏工具与规则校验。";
      }
    }
    async function refreshBridgeUI(){
      if(!desktop?.bridgeStatus){renderBridgeUI(null);return}
      renderBridgeUI(await desktop.bridgeStatus());
    }
    if(desktop?.bridgeConfigure){
      $("extEnabled").onchange=async e=>{try{renderBridgeUI(await desktop.bridgeConfigure({enabled:e.target.checked,tier:$("extTier").value}))}catch(err){error(err);refreshBridgeUI().catch(()=>{})}};
      $("extTier").onchange=async e=>{try{renderBridgeUI(await desktop.bridgeConfigure({tier:e.target.value}))}catch(err){error(err);refreshBridgeUI().catch(()=>{})}};
      $("rotateExtToken").onclick=async()=>{try{renderBridgeUI(await desktop.bridgeRotateToken());error("已刷新外部接入令牌")}catch(err){error(err)}};
      $("copyExtCli").onclick=async()=>{try{if(!bridgeInfo?.running)return;await Compiler.copy('node "'+bridgeInfo.cliPath+'" state');error("已复制 CLI 测试命令")}catch(err){error(err)}};
      $("copyExtMcpStdio").onclick=async()=>{try{if(!bridgeInfo?.running)return;await Compiler.copy(pretty({mcpServers:{[appId]:{command:"node",args:[bridgeInfo.mcpScriptPath]}}}));error("已复制 stdio MCP 配置")}catch(err){error(err)}};
      $("copyExtMcpHttp").onclick=async()=>{try{if(!bridgeInfo?.running)return;await Compiler.copy(pretty({url:bridgeInfo.mcpUrl,headers:{Authorization:"Bearer "+bridgeInfo.token}}));error("已复制 Streamable HTTP MCP 配置")}catch(err){error(err)}};
    }
    async function runExternalCall({tool,args={},tier="collaborate",source="external"}){
      const allowed=externalSchema(tier);
      if(!Object.hasOwn(allowed,tool)){
        throw Object.assign(Error("当前外部接入权限为「"+(extTierLabels[tier]||tier)+"」，不允许调用 "+tool),{code:403});
      }
      const invoke=async()=>{
        if(extWriteTools.has(tool)&&busy)throw Object.assign(Error("游戏内置助手正在执行，请稍后再试"),{code:409});
        const call={tool,...(args&&typeof args==="object"&&!Array.isArray(args)?args:{})};
        let result=await runTool(call,undefined,{fromExternal:true});
        const raw=typeof result==="string"?result:JSON.stringify(result);
        const offset=Math.max(0,Number(call.offset)||0),limit=Math.max(1,Number(call.limit)||120000);
        if(call.tool==="simulate"&&raw.length>limit&&result.file){
          result={file:result.file,total:result.total,hint:"结果较长，用 read 读取此实验索引并按 offset 翻页",preview:raw.slice(0,limit)};
        }else if(raw.length>limit||offset){
          result={text:raw.slice(offset,offset+limit),next:raw.length>offset+limit?offset+limit:null,total:raw.length};
        }
        if(extWriteTools.has(tool)||tool==="point"){
          showExtToast("外部接入（"+source+"）· "+(labels[tool]||tool),{canUndo:tool==="edit"||tool==="loadTeam",focus:tool==="point"?result?.focus:null});
        }
        return result;
      };
      if(!extWriteTools.has(tool))return invoke();
      const next=extQueue.then(invoke,invoke);
      extQueue=next.catch(()=>{});
      return next;
    }
    if(desktop?.onBridgeRequest){
      desktop.onBridgeRequest(async req=>{
        try{
          if(req.op==="listTools"){
            const tier=req.payload?.tier||"collaborate";
            return {tier,tools:arenaTools(externalSchema(tier))};
          }
          if(req.op==="callTool")return await runExternalCall(req.payload||{});
          return {__bridgeError:true,error:"未知桥接指令 "+req.op,code:400};
        }catch(err){
          return {__bridgeError:true,error:err?.message||String(err),code:err?.code};
        }
      });
    }
    async function init(){
      syncModeUI();
      await refreshBridgeUI();
      await skills.seed();
      const files=await io.list();
      await initProfiles();
      await review.init(files);
      latest=(await H.listRecent(n=>n.startsWith("reports/"),"reports"))[0]?.name||"";
      if(files.includes(chat))try{history=await chats.load(chat)}catch(e){error(e)}
      draw();
      if(typeof I18n!=="undefined")I18n.onChange(()=>draw());
      for(const key of Atlas.keys){
        const file="firmware/"+key+".json";
        if(files.includes(file)){
          try{
            const list=(await json(file)).map(f=>Atlas.validate(f,key));
            if(pretty(list)!==pretty(game.library()[key]))game.store(key,list);
          }catch(e){error(Error(file+" · "+e.message))}
        }else if(game.library()[key]?.length)await syncLibrary(key);
      }
    }
    $("compiler").disabled=true;
    init().catch(error).finally(()=>{$("compiler").disabled=false});
    async function lastReport(){
      if(actualReport||latest)await openFile(actualReport||latest,{keepPanel:true});
    }
    return {archive,syncLibrary,onBattleFinished,lastReport:()=>lastReport().catch(error),openSettings:()=>{setLeftPanel("agent");show("settings")}};
  }
  return {mount};
})();
