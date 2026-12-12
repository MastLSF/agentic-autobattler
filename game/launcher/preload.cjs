"use strict";
const {contextBridge,ipcRenderer}=require("electron");
const call=(op,...args)=>ipcRenderer.invoke("forge-workspace",op,...args);
const bridge=(op,arg)=>ipcRenderer.invoke("forge-bridge",op,arg);
contextBridge.exposeInMainWorld("forgeDesk",{
  list:()=>call("list"),listMeta:dir=>call("listMeta",dir),read:name=>call("read",name),write:(name,text)=>call("write",name,text),remove:name=>call("remove",name),
  connectionsAvailable:()=>call("connectionsAvailable"),
  loadConnections:()=>call("loadConnections"),saveConnections:text=>call("saveConnections",text),
  trashChat:name=>call("trashChat",name),
  open:()=>call("open"),source:name=>call("source",name),
  bridgeStatus:()=>bridge("status"),
  bridgeConfigure:patch=>bridge("configure",patch),
  bridgeRotateToken:()=>bridge("rotateToken"),
  onBridgeRequest:handler=>{
    const listener=(_,req)=>{
      Promise.resolve().then(()=>handler(req)).then(
        res=>{
          if(res&&res.__bridgeError)ipcRenderer.send("forge-bridge-reply",{id:req.id,ok:false,error:res.error,code:res.code});
          else ipcRenderer.send("forge-bridge-reply",{id:req.id,ok:true,result:res});
        },
        err=>ipcRenderer.send("forge-bridge-reply",{id:req.id,ok:false,error:err?.message||String(err),code:err?.code})
      );
    };
    ipcRenderer.on("forge-bridge-request",listener);
    return ()=>ipcRenderer.removeListener("forge-bridge-request",listener);
  },
  model:async(id,url,headers,body,chunk)=>{
    const channel="forge-stream-"+id,receive=(_,text)=>chunk(text);
    if(chunk)ipcRenderer.on(channel,receive);
    try{return await call("model",id,url,headers,body)}
    finally{if(chunk)ipcRenderer.removeListener(channel,receive)}
  },cancel:id=>call("cancel",id)
});
