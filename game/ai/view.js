"use strict";
const ModelView=(()=>{
  const md=markdownit({html:false,breaks:true,linkify:false}).disable(["image"]);
  // Chinese prose frequently places punctuation inside bold spans without spaces.
  md.inline.ruler.before("emphasis","cjk_strong",(state,silent)=>{
    if(state.src.slice(state.pos,state.pos+2)!=="**")return false;
    const match=/^\*\*([^*\n]+?)\*\*(?!\*)/u.exec(state.src.slice(state.pos,state.posMax));
    if(!match||!/[\p{Script=Han}]/u.test(match[1]))return false;
    if(!silent){
      state.push("strong_open","strong",1);
      const inner=[];
      state.md.inline.parse(match[1],state.md,state.env,inner);
      for(const token of inner)Object.assign(state.push(token.type,token.tag,token.nesting),token);
      state.push("strong_close","strong",-1);
    }
    state.pos+=match[0].length;
    return true;
  });
  // Local desktop clients must not navigate away or fetch remote content from a reply.
  md.renderer.rules.link_open=()=>"<span class='md-link'>";
  md.renderer.rules.link_close=(tokens,idx)=>{
    let j=idx-1;while(j>=0&&tokens[j].type!=="link_open")j--;
    return "</span> ("+md.utils.escapeHtml(tokens[j]?.attrGet("href")||"")+")";
  };
  function markdown(text){
    const node=document.createElement("div");node.className="modelMarkdown";
    node.innerHTML=md.render(String(text||""));return node;
  }
  function thinking(meta,open=false){
    const d=document.createElement("details"),s=document.createElement("summary");
    d.className="modelThinking";d.open=open;
    const parts=[meta.thought?meta.kind:meta.requested?"本次未返回可展示的思考内容":"思考显示已关闭"];
    if(meta.effort)parts.push(meta.effort==="default"?"默认强度":"请求 "+meta.effort);
    if(meta.tokens!=null)parts.push(meta.tokens+" 推理 tokens");
    s.textContent=parts.join(" · ");d.append(s);
    if(meta.thought)d.append(markdown(meta.thought));
    else d.append(document.createTextNode("可见内容取决于模型和接口。工具调用另行列出。"));
    return d;
  }
  return {markdown,thinking};
})();
