"use strict";

// Persist visible messages by stable ID. Keep titles and archive flags in a separate index.
const AISessions={
  create({io,metadata,metadataKey,prefix,serialize=JSON.stringify}){
    const summaries=new Map();
    let index={},writes=Promise.resolve();
    try{index=JSON.parse(metadata.getItem(metadataKey))||{}}catch{}
    function patch(id,changes){
      const next={...index};
      if(changes)next[id]={...index[id],...changes};
      else delete next[id];
      metadata.setItem(metadataKey,JSON.stringify(next));
      index=next;
    }
    function remember(id,messages){
      const compact=(value,length)=>typeof value==="string"?value.replace(/\s+/g," ").trim().slice(0,length):"";
      const first=messages.find(m=>m?.role==="user"&&m.text);
      const last=messages.findLast(m=>["user","assistant"].includes(m?.role)&&m.text);
      const item={id,title:compact(first?.text,56),preview:compact(last?.text,100),updated:messages.at(-1)?.time||""};
      summaries.set(id,item);
      return item;
    }
    const title=(id,fallback="")=>index[id]?.title||summaries.get(id)?.title||fallback;
    async function load(id){
      await writes;
      const data=JSON.parse(await io.read(id));
      if(!Array.isArray(data))throw Error("会话格式错误");
      remember(id,data);
      return data;
    }
    return {
      load,patch,remember,title,
      save(id,messages){
        const snapshot=serialize(messages);
        remember(id,messages);
        const write=writes.then(()=>io.write(id,snapshot));
        writes=write.catch(()=>{});
        return write;
      },
      async catalog({archived=false}={}){
        await writes;
        const ids=(await io.list()).filter(id=>id.startsWith(prefix)&&id.endsWith(".json")&&!!index[id]?.archived===archived);
        const items=await Promise.all(ids.map(async id=>{
          if(summaries.has(id))return summaries.get(id);
          try{await load(id);return summaries.get(id)}
          catch{return {id,title:id.slice(prefix.length),preview:"",updated:"",unreadable:true}}
        }));
        return items.map(item=>({...item,title:title(item.id,item.title)}))
          .sort((a,b)=>b.updated.localeCompare(a.updated)||b.id.localeCompare(a.id));
      },
      async remove(id){
        await writes;
        await io.remove(id);
        summaries.delete(id);
        patch(id,null);
      }
    };
  }
};
if(typeof module!=="undefined")module.exports=AISessions;
