"use strict";
// Only explicit player files and the two game canvases enter this module.
const Vision=(()=>{
  function surface(w,h){
    if(!(w>0&&h>0))throw Error("图像尺寸无效");
    const scale=Math.min(1,1920/Math.max(w,h)),canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d");ctx.imageSmoothingQuality="high";
    return {canvas,ctx};
  }
  function pack(canvas,label,frame){
    const url=canvas.toDataURL("image/png");
    return {url:url.length>4200000?canvas.toDataURL("image/jpeg",.93):url,label,width:canvas.width,height:canvas.height,frame};
  }
  async function selected(file){
    if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("请选择 PNG、JPEG 或 WebP 图片");
    const bitmap=await createImageBitmap(file);
    try{
      const {canvas,ctx}=surface(bitmap.width,bitmap.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      return pack(canvas,"玩家附图 · "+file.name);
    }finally{bitmap.close()}
  }
  function battlefield(field,hud,frame,insets){
    const r=field.getBoundingClientRect(),sx=field.width/r.width,sy=field.height/r.height;
    const x=Math.max(0,Math.floor(insets.left*sx)),y=Math.max(0,Math.floor(insets.top*sy));
    const w=field.width-x-Math.floor(insets.right*sx),h=field.height-y-Math.floor(insets.bottom*sy);
    const {canvas,ctx}=surface(w,h);
    for(const layer of [field,hud])ctx.drawImage(layer,x,y,w,h,0,0,canvas.width,canvas.height);
    return pack(canvas,"战场 · "+frame.seconds.toFixed(2)+" s · "+frame.name+" · 槽位 "+frame.selected,frame);
  }
  function describe({label,width,height,frame}){return {label,width,height,frame}}
  return {selected,battlefield,describe};
})();
