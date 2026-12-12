"use strict";
// Only invoked inside --self-test, which always has a new isolated user profile.
module.exports=async function checkPool(page,live){
  const result=await page.executeJavaScript(`(async()=>{
    const $=id=>document.getElementById(id),key="aab.match.owner."+Brand.matchPool;
    const assert=(ok,message)=>{if(!ok)throw Error(message+" / "+($("matchStatus")?.textContent||""))};
    const enter=()=>{if(!$("modal").open)$("matchPool").click()};
    const close=()=>{$("modal").close()};
    const act=async id=>{
      assert(!$(id).disabled&&!$(id).hidden,"unavailable "+id);
      await $(id).onclick();
    };
    $("langToggle").click();
    enter();
    assert($("poolType").selectedOptions[0].textContent==="Official pool","missing translation");
    assert($("dialogBody").scrollWidth<=$("dialogBody").clientWidth+1,"English overflow");
    close();$("langToggle").click();
    enter();
    assert($("poolType").value==="official"&&$("customPool").hidden,"not official");
    assert($("removeMatch").hidden,"unexpected owner");
    assert($("dialogBody").scrollWidth<=$("dialogBody").clientWidth+1,"pool overflow");
    $("poolType").value="custom";$("poolType").onchange();
    assert(!$("customPool").hidden,"custom server hidden");
    $("poolType").value="official";$("poolType").onchange();
    if(!${Boolean(live)})return "local"
    let first,second;
    try{
      $("matchName").value="Desktop QA A";
      await act("publishMatch");
      first=localStorage.getItem(key);
      assert(first&&!$("removeMatch").hidden,"A publication");
      $("matchName").value="Desktop QA A2";
      await act("publishMatch");
      assert(localStorage.getItem(key)===first,"update changed ownership");
      $("poolType").value="custom";$("poolType").onchange();
      assert($("removeMatch").hidden,"cross-host owner");
      close();localStorage.removeItem(key);enter();
      $("matchName").value="Desktop QA B";
      await act("publishMatch");
      second=localStorage.getItem(key);
      assert(second&&second!==first,"B publication");
      await act("findMatch");
      assert(!$("modal").open,"opponent not loaded");
      const b=JSON.parse(localStorage.getItem("forge.sandbox.v1"));
      assert(b.opponents[b.ghost].label.includes("Desktop QA A2"),"expected opponent A2");
      return "live";
    }finally{
      for(const own of [second,first]){
        if(!own)continue;
        close();localStorage.setItem(key,own);enter();
        await act("removeMatch");assert(!localStorage.getItem(key),"withdrawal");
      }
      close();
    }
  })()`);
  if(!live){
    if(process.env.AAB_POOL_IMAGE){
      await new Promise(resolve=>setTimeout(resolve,350));
      require("node:fs").writeFileSync(process.env.AAB_POOL_IMAGE,(await page.capturePage()).toPNG());
    }
    await page.executeJavaScript('document.querySelector("#modal").close()');
  }
  console.log("Match pool UI passed:",result);
};
