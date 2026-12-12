"use strict";
const MatchPool=(()=>{
  const tr=(zh,en)=>I18n.isEn()?en:zh;
  const official=Brand.matchPool,loopback="http://127.0.0.1:8787";
  const storageKey=url=>"aab.match.owner."+url;
  function endpoint(raw){
    const u=new URL(raw);
    if(!["https:","http:"].includes(u.protocol)||u.username||u.password||u.hash||u.search)throw Error();
    return u.href.replace(/\/+$/,"");
  }
  const valid=o=>typeof o?.id==="string"&&/^[0-9a-f]{16}$/.test(o.id)&&
    typeof o.deleteToken==="string"&&/^[0-9a-f]{48}$/.test(o.deleteToken);
  const owner=url=>JSON.parse(localStorage.getItem(storageKey(url))||"null");
  function initial(){
    const saved=localStorage.getItem("aab.match.url");
    let url;
    try{url=endpoint(saved)}catch{url=official}
    // The old client used one global token even after switching hosts.
    // A legacy token is only ever restored to the local self-hosted pool.
    if(url===loopback&&!owner(url)){
      const old={id:localStorage.getItem("aab.match.entry"),deleteToken:localStorage.getItem("aab.match.deleteToken")};
      if(valid(old))localStorage.setItem(storageKey(url),JSON.stringify(old));
    }
    return url===loopback&&!owner(url)&&!localStorage.getItem("aab.match.mode")?official:url;
  }
  async function call(url,path,options={}){
    let res,data;
    try{
      res=await fetch(url+path,{...options,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(14000)});
      data=await res.json();
    }catch{
      throw Error(tr("无法连接匹配池，请检查网络或服务器地址。仍可使用离线分享。","Pool unavailable. Check the connection or server URL. Offline sharing still works."));
    }
    if(res.ok)return data;
    const errors={
      version:tr("当前游戏版本与匹配池不一致。","Game version mismatch."),
      full:tr("匹配池已满，暂时无法新增阵容。","Pool full. New squads cannot be added."),
      invalid:tr("阵容格式、大小或游戏版本不符合要求。","Invalid squad, size or game version.")
    };
    if(res.status===429)throw Error(tr("操作频繁，请稍后再试。","Too many requests. Try again shortly."));
    if(res.status===403)throw Error(tr("管理凭据已失效，请检查所选服务器。","Invalid owner key. Check the selected server."));
    if(Object.hasOwn(errors,data?.error))throw Error(errors[data.error]);
    if(res.status===404&&path.startsWith("/api/v1/opponents"))
      throw Error(tr("暂无其他同版本阵容。可以先发布自己的阵容，或导入好友的 JSON。","No other squad on this version yet. Publish yours or import a friend's JSON."));
    throw Error(tr("匹配池请求失败","Pool request failed")+" · HTTP "+res.status);
  }
  function mount({config,load,ready}){
    const $=id=>document.getElementById(id);
    const start=initial(),mode=$("poolType"),field=$("matchUrl"),name=$("matchName"),status=$("matchStatus");
    const publish=$("publishMatch"),find=$("findMatch"),remove=$("removeMatch");
    const url=()=>mode.value==="official"?official:endpoint(field.value.trim());
    mode.value=start===official?"official":"custom";
    field.value=start===official?localStorage.getItem("aab.match.custom")||loopback:start;
    name.value=localStorage.getItem("aab.match.name")||tr("匿名指挥官","Anonymous");
    function refresh(){
      $("customPool").hidden=mode.value==="official";
      let own;
      try{own=owner(url())}catch{}
      remove.hidden=!valid(own);
      publish.textContent=valid(own)?tr("更新我的阵容","Update My Squad"):tr("发布当前阵容","Publish Current Squad");
      find.disabled=!ready();
      status.textContent=!ready()?tr("请回到部署阶段再载入对手。","Return to deployment to load an opponent."):
        valid(own)?tr("本机已发布 · ","Published on this device · ")+own.id:tr("可直接匹配，无需先发布。","Find an opponent without publishing first.");
    }
    mode.onchange=field.oninput=refresh;
    refresh();
    async function action(kind){
      let base;
      try{base=url()}catch{status.textContent=tr("请填写有效的服务器地址。","Enter a valid server URL.");return}
      const own=owner(base);
      if(kind==="delete"&&!valid(own))return;
      const controls=[publish,find,remove,mode,field,name];
      controls.forEach(el=>el.disabled=true);
      status.textContent=tr("正在连接匹配池…","Connecting to the match pool…");
      let message;
      try{
        localStorage.setItem("aab.match.url",base);
        localStorage.setItem("aab.match.mode",mode.value);
        if(mode.value==="custom")localStorage.setItem("aab.match.custom",base);
        localStorage.setItem("aab.match.name",name.value.trim());
        if(kind==="publish"){
          const data=await call(base,"/api/v1/entries",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({entryId:own?.id,deleteToken:own?.deleteToken,config:config()})});
          if(!valid(data))throw Error(tr("发布回执无效","Invalid publication receipt"));
          localStorage.setItem(storageKey(base),JSON.stringify({id:data.id,deleteToken:data.deleteToken}));
          message=tr("已发布 · ","Published · ")+data.id;
        }else if(kind==="delete"){
          await call(base,"/api/v1/entries/"+own.id,{method:"DELETE",headers:{"X-Delete-Token":own.deleteToken}});
          localStorage.removeItem(storageKey(base));
          if(base===loopback){localStorage.removeItem("aab.match.entry");localStorage.removeItem("aab.match.deleteToken")}
          message=tr("已撤回，其他玩家将无法再匹配到这支队伍。","Withdrawn. This squad will no longer appear in the pool.");
        }else{
          const query=new URLSearchParams({gameVersion:Brand.version});
          if(valid(own))query.set("exclude",own.id);
          const data=await call(base,"/api/v1/opponents?"+query);
          if(!status.isConnected||!$("modal").open||!ready())return;
          const c=data.config;
          if(c?.schemaVersion!==1||c.protocol!=="aab-demo1"||c.gameVersion!==Brand.version||data.id===own?.id)
            throw Error(tr("对手版本或编号无效。","Invalid opponent version or ID."));
          load(c);
        }
      }catch(e){message=e.message}
      finally{
        controls.forEach(el=>el.disabled=false);
        if(status.isConnected){refresh();if(message)status.textContent=message}
      }
    }
    publish.onclick=()=>action("publish");
    find.onclick=()=>action("find");
    remove.onclick=()=>action("delete");
  }
  return {mount};
})();
