"use strict";

// Host supplies ordinary storage and, if available, an OS-backed encrypted store.
const AIProfiles={
  fields:["base","model","effort","thinkingBudget","thinkingMode","thoughts","stream","toolMode"],
  create({storage,key,vault,providers,fields=AIProfiles.fields}){
    let profiles=[],encrypted=false;
    const config=input=>Object.fromEntries(fields.filter(field=>input?.[field]!==undefined).map(field=>[field,input[field]]));
    function normalize(profile,allowKey){
      return {
        id:profile.id,name:profile.name,provider:profile.provider,config:config(profile.config),
        budget:profile.budget,...(allowKey&&profile.key?{key:profile.key}:{})
      };
    }
    async function commit(next){
      const data=JSON.stringify(next);
      if(encrypted)await vault.write(data);
      else storage.setItem(key,data);
      profiles=next;
    }
    return {
      async load(){
        encrypted=await vault?.available()||false;
        const raw=encrypted?await vault.read():storage.getItem(key);
        const data=JSON.parse(raw||"[]");
        if(!Array.isArray(data))throw Error("API 配置格式错误");
        profiles=data.filter(p=>p?.id&&p.name&&providers.includes(p.provider)&&p.config)
          .map(p=>normalize(p,encrypted));
      },
      get encrypted(){return encrypted},
      list:()=>profiles.map(p=>({id:p.id,name:p.name})),
      get:id=>profiles.find(p=>p.id===id),
      named:name=>profiles.find(p=>p.name===name),
      async save(profile,{rememberKey=false}={}){
        const clean=normalize(profile,encrypted&&rememberKey);
        await commit([...profiles.filter(p=>p.id!==clean.id),clean]);
        return clean;
      },
      async remove(id){await commit(profiles.filter(p=>p.id!==id))}
    };
  }
};
if(typeof module!=="undefined")module.exports=AIProfiles;
