"use strict";
const {app, BrowserWindow, Menu, protocol, net, session, dialog} = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const {pathToFileURL} = require("node:url");
const Brand = require("../brand.js");
const test = process.argv.includes("--self-test");
const root = path.resolve(__dirname, "..");
const origin = "forge://arena";
const assets = new Set(["index.html","styles.css","brand.js","i18n.js","onboarding-skill.js","tactics.js","data.js","engine.js","render.js","llm.js","harness.js","agent.js","vision.js","review.js","agent.css","app.js","match.js","vendor/three.min.js","vendor/markdown-it.umd.min.js","ai/model.js","ai/loop.js","ai/profiles.js","ai/sessions.js","ai/skills.js","ai/view.js","ai/view.css","tools.js"]);
const profile = test ? fs.mkdtempSync(path.join(app.getPath("temp"), Brand.shortId + "-test-"))
                     : path.join(app.getPath("appData"), Brand.dataDir);
fs.mkdirSync(profile, {recursive:true});
if (!test && Brand.legacyDataDir && Brand.legacyDataDir !== Brand.dataDir) {
  const legacy = path.join(app.getPath("appData"), Brand.legacyDataDir);
  if (fs.existsSync(legacy)) {
    const newWs = path.join(profile, "Workspace"), oldWs = path.join(legacy, "Workspace");
    if (!fs.existsSync(newWs) && fs.existsSync(oldWs)) {
      try { fs.cpSync(oldWs, newWs, {recursive:true, force:false}); } catch {}
    }
    const newBridge = path.join(profile, "bridge.json"), oldBridge = path.join(legacy, "bridge.json");
    if (!fs.existsSync(newBridge) && fs.existsSync(oldBridge)) {
      try { fs.copyFileSync(oldBridge, newBridge); } catch {}
    }
  }
}
app.setPath("userData", profile);
app.setPath("sessionData", profile);
app.setAppUserModelId(Brand.appUserModelId);
protocol.registerSchemesAsPrivileged([{scheme:"forge", privileges:{
  standard:true, secure:true, supportFetchAPI:true, corsEnabled:true
}}]);
let win,bridge;
function fail(error) {
  bridge?.stop?.().catch(()=>{});
  if (!test) dialog.showErrorBox(Brand.name + " 启动失败", String(error));
  else console.error(error);
  app.exit(1);
}
async function start() {
  const workspaceRoot = path.join(profile,"Workspace");
  await require("./workspace.cjs")(workspaceRoot,root);
  bridge = await require("./bridge.cjs")({profile,workspaceRoot,gameRoot:root,version:app.getVersion(),isTest:test,getWindow:()=>win});
  Menu.setApplicationMenu(null);
  protocol.handle("forge", request => {
    const url = new URL(request.url), file = url.pathname.slice(1);
    if (url.host !== "arena" || !assets.has(file)) return new Response(null,{status:404});
    return net.fetch(pathToFileURL(path.join(root,file)).href);
  });
  win = new BrowserWindow({
    title:Brand.name+" v"+app.getVersion(), width:1440, height:900, useContentSize:true,
    show:false, backgroundColor:"#252b26",
    webPreferences:{offscreen:test,preload:path.join(__dirname,"preload.cjs"),sandbox:true, contextIsolation:true, nodeIntegration:false, backgroundThrottling:!test}
  });
  const page = win.webContents;
  page.setWindowOpenHandler(() => ({action:"deny"}));
  page.on("will-navigate", e => e.preventDefault());
  page.on("before-input-event", (e,k) => {
    if (k.type !== "keyDown" || k.isAutoRepeat) return;
    if (k.key === "F5" || (k.control && k.key.toLowerCase()==="r")) page.reloadIgnoringCache();
    else if (k.key === "F11") win.setFullScreen(!win.isFullScreen());
    else if (k.key === "F12") page.toggleDevTools();
    else return;
    e.preventDefault();
  });
  const errors = [];
  if (test) {
    page.on("console-message", event => {if(event.level==="error") errors.push(event.message)});
    session.defaultSession.webRequest.onErrorOccurred(d => errors.push(d.error+" "+d.url));
    setTimeout(()=>fail("Desktop test timed out"),(process.argv.includes("--agent-test")?60000:30000)).unref();
  }
  await page.loadURL(origin+"/index.html"+(test?"?selfTest=1":""));
  if (!test) {win.maximize();win.show();return}
  await page.executeJavaScript(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))`);
  const ok = await page.executeJavaScript(`(()=>{
    const c=document.querySelector("#field"), gl=c.getContext("webgl2")||c.getContext("webgl");
    const r=c.getBoundingClientRect(), doc=document.documentElement;
    localStorage.setItem("probe","ok");
    const saved=localStorage.getItem("probe")==="ok";
    localStorage.removeItem("probe");
    const sandbox=document.querySelector("#sandbox"), tournament=document.querySelector("#tournament");
    if(!sandbox.classList.contains("active") || document.querySelectorAll("[data-tab]").length!==2) return false;
    tournament.click();
    if(!tournament.classList.contains("active")) return false;
    sandbox.click();
    return sandbox.classList.contains("active") && saved && !!gl && !gl.isContextLost() && typeof Paint==="object" &&
      doc.scrollWidth<=innerWidth && doc.scrollHeight<=innerHeight &&
      Math.abs(c.width/c.height-r.width/r.height)<.01 && document.querySelector("#launch").textContent.includes("开始交战");
  })()`);
  if (await page.executeJavaScript("document.title")!==win.getTitle() || !win.getTitle().endsWith(" v"+app.getVersion())) throw Error("Desktop version mismatch");
  const codexOK=await page.executeJavaScript(`(()=>{
    const modal=document.querySelector("#modal"),body=document.querySelector("#dialogBody");
    document.querySelector("#codex").click();
    const entries=[...body.querySelectorAll(".codex-entry")];
    if(!modal.open||entries.length!==10||body.scrollHeight>body.clientHeight||body.scrollWidth>body.clientWidth)return false;
    for(const entry of entries){
      entry.click();
      const article=body.querySelector("#codexDossier"),mech=Atlas.mechs[entry.dataset.mech];
      if(!article.querySelector(".codex-hero p")?.textContent.includes(mech.dossier.positioning))return false;
      if(article.querySelectorAll(".codex-stat-icon").length!==4||article.querySelectorAll("details").length!==3||article.querySelector("details[open]"))return false;
    }
    const [stats,actions,presets]=body.querySelectorAll("details");
    [stats,actions,presets].forEach(section=>section.querySelector("summary").click());
    if(![stats,actions,presets].every(section=>section.open)||!stats.textContent.includes("碰撞半径")||!presets.textContent.includes("出厂默认"))return false;
    entries[0].click();
    if(body.querySelectorAll("details[open]").length!==3||!body.querySelector("details").textContent.includes("护盾上限"))return false;
    modal.close();
    document.querySelector("#workshopCodex").click();
    const workshop=modal.open&&body.querySelector(".codex-entry[aria-pressed=true]")?.dataset.mech==="anvil";
    modal.close();
    return workshop;
  })()`);
  if(!codexOK)throw Error("Unit Codex overview and details check failed");
  const langRes=await page.executeJavaScript(`(()=>{
    const btn=document.querySelector("#langToggle"),launch=document.querySelector("#launch"),modal=document.querySelector("#modal"),body=document.querySelector("#dialogBody"),doc=document.documentElement;
    if(!btn)return "no-btn";
    btn.click();
    const enOk=doc.lang==="en"&&launch.textContent.includes("Start Battle")&&document.querySelector("#sandbox").textContent.includes("Sandbox")&&doc.scrollWidth<=innerWidth&&doc.scrollHeight<=innerHeight;
    if(!enOk)return JSON.stringify({step:"enOk",lang:doc.lang,launch:launch.textContent,sandbox:document.querySelector("#sandbox").textContent,sw:doc.scrollWidth,iw:innerWidth,sh:doc.scrollHeight,ih:innerHeight});
    document.querySelector("#codex").click();
    const enCodex=modal.open&&body.querySelectorAll(".codex-entry").length===10&&body.scrollHeight<=body.clientHeight&&body.scrollWidth<=body.clientWidth;
    const diag=enCodex?true:JSON.stringify({step:"enCodex",open:modal.open,n:body.querySelectorAll(".codex-entry").length,sh:body.scrollHeight,ch:body.clientHeight,sw:body.scrollWidth,cw:body.clientWidth});
    modal.close();
    return diag;
  })()`);
  if(langRes!==true)throw Error("Bilingual EN toggle verification failed: "+langRes);
  if(process.env.FORGE_TEST_EN_IMAGE){
    await new Promise(resolve=>setTimeout(resolve,250));
    fs.writeFileSync(process.env.FORGE_TEST_EN_IMAGE,(await page.capturePage()).toPNG());
  }
  const zhBackOK=await page.executeJavaScript(`(()=>{
    document.querySelector("#langToggle").click();
    return document.documentElement.lang==="zh-CN"&&document.querySelector("#launch").textContent.includes("开始交战")&&document.querySelector("#sandbox").textContent.includes("沙盒演练");
  })()`);
  if(!zhBackOK)throw Error("Bilingual ZH restore verification failed");
  const programOK=await page.executeJavaScript(`(()=>{
    const modal=document.querySelector("#modal");
    const open=()=>document.querySelector('[data-do="program"]').click();
    open();
    const original=document.querySelector("#programCode").value;
    const input=value=>{
      const code=document.querySelector("#programCode");
      code.value=value;code.dispatchEvent(new Event("input"));
    };
    input("{");
    if(!document.querySelector("#applyProgram").disabled)return false;
    document.querySelector("#programExample").click();
    const info=document.querySelector("#programPreview");
    if(!info.textContent.includes("耗时毫秒")||modal.scrollWidth>modal.clientWidth)return false;
    document.querySelector("#applyProgram").click();
    if(modal.open||!document.querySelector(".plan-lines"))return false;
    open();
    if(!document.querySelector("#programCode").value.includes("bindings"))return false;
    input(original);document.querySelector("#applyProgram").click();
    return !modal.open;
  })()`);
  if(!programOK)throw Error("Tactics editor validation, preview or round-trip failed");
  const hubOK=await page.executeJavaScript(`(()=>{try{
    const q=s=>document.querySelector(s),open=()=>q('[data-do="hub"]').click();
    const saved=()=>JSON.parse(localStorage.getItem("forge.sandbox.v1"));
    open();
    q("#hubAssign").click();
    if(!q("#hubPreview").textContent.includes("matching")||!q("#hubOrders").textContent.includes("锁定"))throw Error("Missing assignment preview");
    q("#hubExample").click();
    if(!q("#hubStatus").textContent.includes("送达"))throw Error(q("#hubStatus").textContent);
    if(q("#modal").scrollWidth>q("#modal").clientWidth)throw Error("Hub overflow");
    q('[data-unit="2"][data-channel="move"]').click();
    q("#hubApply").click();
    if(!saved().hub||saved().squad[2].fw.local?.[0]!=="move")throw Error("Hub save failed "+q("#hubStatus").textContent+" "+JSON.stringify(saved().squad[2].fw.local));
    open();
    q('[data-unit="2"][data-channel="move"]').click();
    q("#hubOff").click();
    q("#hubApply").click();
    if(saved().hub||saved().squad[2].fw.local)throw Error("Hub clear failed "+q("#hubStatus").textContent);
    return true;
  }catch(error){return error.message}})()`);
  if(hubOK!==true)throw Error("Team command editor: "+hubOK);
  await require("./pool-test.cjs")(page,process.argv.includes("--pool-live"));
  if (process.argv.includes("--agent-test")) await require("./agent-test.cjs")(page);
  if (process.env.FORGE_TEST_IMAGE) {
    await page.executeJavaScript('document.querySelector("#zoomIn").click();document.querySelector("#zoomIn").click();true');
    await new Promise(resolve=>setTimeout(resolve,1200));
  }
  const frame = await page.capturePage();
  const started = await page.executeJavaScript('document.querySelector("#launch").click();document.querySelector("#phase").textContent.includes("交战")');
  if (!started) throw Error("Sandbox battle did not start");
  if(process.argv.includes("--agent-test"))await require("./agent-test.cjs").checkReport(page);
  if (process.env.FORGE_TEST_IMAGE) fs.writeFileSync(process.env.FORGE_TEST_IMAGE,frame.toPNG());
  if (!ok || frame.isEmpty() || errors.length) throw Error("Desktop check: "+ok+" "+errors.join(", "));
  await bridge?.stop?.();
  app.exit(0);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance",()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
  app.on("before-quit",()=>{bridge?.stop?.().catch(()=>{})});
  app.on("window-all-closed",()=>app.quit());
  app.whenReady().then(start).catch(fail);
}

