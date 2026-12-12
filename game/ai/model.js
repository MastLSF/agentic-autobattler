"use strict";
// Product-independent wire adapter. A session lives for one user turn.
// Provider continuations stay in memory. Only display fields enter the host log.
const ModelIO=(()=>{
  const textOf=x=>typeof x==="string"?x:Array.isArray(x)?x.map(textOf).join(""):x?.text??x?.summary??"";
  const json=s=>{try{return JSON.parse(s)}catch{return null}};
  function endpoint(c){
    if(!c.key?.trim()||!c.model?.trim())throw Error("请填写 API Key 和模型 ID");
    const url=new URL(c.base.trim());
    if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)))throw Error("请使用 HTTPS 或本地 HTTP");
    const g=c.provider==="gemini",headers={"Content-Type":"application/json"};
    if(g)headers["x-goog-api-key"]=c.key.trim();else headers.Authorization="Bearer "+c.key.trim();
    url.pathname=url.pathname.replace(/\/+$/,"")+(g?"/models/"+encodeURIComponent(c.model.trim())+(c.stream?":streamGenerateContent":":generateContent"):c.provider==="responses"?"/responses":"/chat/completions");
    if(g&&c.stream)url.searchParams.set("alt","sse");
    return {url:url.href,headers};
  }
  async function post(c,body,signal,onChunk){
    const {url,headers}=endpoint(c),payload=JSON.stringify(body);
    signal?.throwIfAborted();
    let status,text;
    if(c.bridge){
      const id=crypto.randomUUID(),stop=()=>c.bridge.cancel(id);
      signal?.addEventListener("abort",stop);
      try{
        // Parse the final complete stream separately so IPC delivery order never loses a tool argument.
        ({status,text}=await c.bridge.model(id,url,headers,payload,onChunk?.live));
        if(onChunk&&!json(text))onChunk(text);
      }
      finally{signal?.removeEventListener("abort",stop)}
    }else{
      const r=await fetch(url,{method:"POST",headers,body:payload,signal,redirect:"error"});
      status=r.status;
      if(onChunk&&r.ok&&r.body){
        const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();text="";
        for(;;){const {done,value}=await reader.read();if(done)break;text+=value;onChunk(value)}
      }else text=await r.text();
    }
    signal?.throwIfAborted();
    const data=json(text);
    if(status<200||status>=300||data?.error){
      const message=String(data?.error?.message||data?.message||text.slice(0,400)||"请求失败").replaceAll(c.key,"[密钥]");
      throw Object.assign(Error("HTTP "+status+" · "+message),{status});
    }
    return data;
  }
  // Buffer incomplete SSE records, including split UTF-8 (decoded by transport) and CRLF.
  function events(provider,preview){
    let buffer="",answer="",thought="",complete=null,failure="",usage,finished=false;
    const calls=[],parts=[];
    function consume(s){
      const raw=s.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");
      if(raw==="[DONE]"){finished=true;return}
      const v=json(raw);if(!v)return;
      if(v.error)failure=v.error.message||"流式请求失败";
      if(provider==="gemini"){
        for(const p of v.candidates?.[0]?.content?.parts||[]){parts.push(p);if(p.thought)thought+=p.text||"";else answer+=p.text||""}
        if(v.candidates?.[0]?.finishReason)finished=true;
        usage=v.usageMetadata||usage;
      }else if(provider==="responses"){
        if(v.type==="response.output_text.delta")answer+=v.delta;
        if(v.type==="response.reasoning_summary_text.delta")thought+=v.delta;
        if(v.type==="response.completed")complete=v.response;
        if(["response.failed","response.incomplete","error"].includes(v.type))failure=v.response?.error?.message||v.message||"响应未完成";
      }else{
        const choice=v.choices?.[0],d=choice?.delta||{};
        answer+=textOf(d.content);thought+=textOf(d.reasoning_content||d.reasoning);
        if(choice?.finish_reason)finished=true;
        if(choice?.finish_reason==="length")failure="输出被截断，请提高服务端输出上限";
        usage=v.usage||usage;
        for(const part of d.tool_calls||[]){
          const t=calls[part.index??0]??={type:"function",id:"",function:{name:"",arguments:""}};
          if(part.id)t.id=part.id;
          t.function.name+=part.function?.name||"";t.function.arguments+=part.function?.arguments||"";
        }
      }
      preview?.({answer,thought});
    }
    return {push(chunk){buffer+=chunk;const blocks=buffer.split(/\r?\n\r?\n/);buffer=blocks.pop();for(const s of blocks)consume(s)},
      finish(){
        consume(buffer);if(failure)throw Error(failure);
        if(complete)return complete;
        if(!finished||provider==="responses")throw Error("未收到完整的流式回复，可关闭流式输出重试");
        if(provider==="gemini")return {candidates:[{content:{role:"model",parts}}],usageMetadata:usage};
        const message={role:"assistant",content:answer||null};
        if(thought)message.reasoning_content=thought;
        if(calls.length)message.tool_calls=calls;
        return {choices:[{message}],usage};
      }};
  }
  function request(c,system,turns,tools){
    const effort=c.effort||"",show=c.thoughts!==false;
    if(c.provider==="gemini"){
      const thinkingConfig={};
      if(show)thinkingConfig.includeThoughts=true;
      if(effort==="budget"){
        const n=Number(c.thinkingBudget);
        if(!Number.isInteger(n)||n< -1)throw Error("Gemini 思考预算需为 -1 或非负整数");
        thinkingConfig.thinkingBudget=n;
      }else if(effort)thinkingConfig.thinkingLevel=effort.toUpperCase();
      return {contents:turns,...(system?{systemInstruction:{parts:[{text:system}]}}:{}),
        ...(Object.keys(thinkingConfig).length?{generationConfig:{thinkingConfig}}:{}),
        ...(tools.length?{tools:[{functionDeclarations:tools}]}:{})};
    }
    const body={model:c.model.trim(),...(c.stream?{stream:true}:{})};
    if(c.provider==="responses"){
      Object.assign(body,{store:false,instructions:system,input:turns,include:["reasoning.encrypted_content"]});
      if(effort||show)body.reasoning={...(effort?{effort}:{}),...(show?{summary:"auto"}:{})};
      if(tools.length)body.tools=tools.map(t=>({type:"function",...t,strict:false}));
    }else{
      body.messages=system?[{role:"system",content:system},...turns]:turns;
      if(effort)body.reasoning_effort=effort;
      if(c.thinkingMode)body.thinking={type:c.thinkingMode};
      if(tools.length)body.tools=tools.map(t=>({type:"function",function:t}));
    }
    return body;
  }
  function argumentsOf(value){
    if(value==null||value==="")return {args:{}};
    if(typeof value==="object")return {args:value};
    try{return {args:JSON.parse(value)}}catch(e){return {error:e.message}}
  }
  function decode(provider,data){
    let answer="",thought="",tokens,raw=[],carry=[],kind="推理摘要";
    if(provider==="gemini"){
      const cand=data.candidates?.[0],content=cand?.content;
      if(!content||cand.finishReason==="MAX_TOKENS")throw Error("Gemini 回复不完整 · "+(cand?.finishReason||data.promptFeedback?.blockReason||"无内容"));
      carry=[{role:"model",parts:content.parts}];
      for(const p of content.parts){
        if(p.functionCall)raw.push({args:{},...p.functionCall});
        if(p.thought)thought+=p.text||"";else answer+=p.text||"";
      }
      tokens=data.usageMetadata?.thoughtsTokenCount;
    }else if(provider==="responses"){
      if(data.status==="incomplete")throw Error("回复不完整 · "+data.incomplete_details?.reason);
      carry=data.output||[];
      for(const p of carry){
        if(p.type==="reasoning")thought+=textOf(p.summary);
        if(p.type==="message")answer+=textOf(p.content);
        if(p.type==="function_call")raw.push({id:p.call_id,name:p.name,...argumentsOf(p.arguments)});
      }
      tokens=data.usage?.output_tokens_details?.reasoning_tokens;
    }else{
      const choice=data.choices?.[0],m=choice?.message;
      if(!m||choice.finish_reason==="length")throw Error("聊天回复为空或被截断");
      answer=textOf(m.content)||m.refusal||"";
      thought=textOf(m.reasoning_content||m.reasoning||m.reasoning_summary);
      kind=m.reasoning_summary?"推理摘要":"接口返回的思考内容";
      if(!thought&&Array.isArray(m.reasoning_details))thought=m.reasoning_details.filter(x=>x.type!=="reasoning.encrypted").map(textOf).join("\n");
      answer=answer.replace(/^\s*<think>([\s\S]*?)<\/think>\s*/i,(_,t)=>{thought=thought||t;return ""});
      tokens=data.usage?.completion_tokens_details?.reasoning_tokens;
      carry=[m];raw=(m.tool_calls||[]).map(t=>({id:t.id,name:t.function?.name,...argumentsOf(t.function?.arguments)}));
    }
    return {answer,thought,kind,tokens,raw,carry};
  }
  function results(provider,raw,items){
    const output=i=>items[i]??{error:true,result:{error:"前序调用失败，本项未执行"}};
    if(provider==="gemini")return [{role:"user",parts:raw.map((t,i)=>({functionResponse:{name:t.name,...(t.id?{id:t.id}:{}),response:output(i)}}))}];
    return raw.map((t,i)=>provider==="responses"?{type:"function_call_output",call_id:t.id,output:JSON.stringify(output(i))}:
      {role:"tool",tool_call_id:t.id,content:JSON.stringify(output(i))});
  }
  // Only interpret a complete envelope in explicit text-tool mode. Plain prose and code examples are inert.
  function envelope(text){
    const obj=json(text.trim().replace(/^```json\s*/i,"").replace(/\s*```$/,""));
    if(Array.isArray(obj?.calls)&&obj.calls.length)return {calls:obj.calls};
    if(typeof obj?.answer==="string")return {answer:obj.answer};
    if(/^\s*\{\s*"answer"\s*:\s*"/.test(text))return {answer:text.replace(/^\s*\{\s*"answer"\s*:\s*"/,"").replace(/"\s*\}\s*$/,"").replace(/\\n/g,"\n").replace(/\\"/g,'"')};
    return {answer:text};
  }
  function visualParts(provider,images){
    return images.flatMap(({url,label},i)=>{
      const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url);
      if(!match)throw Error("图片格式无效，请使用 PNG、JPEG 或 WebP");
      const text=label||"图片 "+(i+1);
      if(provider==="gemini")return [{text},{inlineData:{mimeType:match[1],data:match[2]}}];
      if(provider==="responses")return [{type:"input_text",text},{type:"input_image",image_url:url}];
      return [{type:"text",text},{type:"image_url",image_url:{url}}];
    });
  }
  function session(config,{system="",compat="",tools=[],transport=post}={}){
    const c={...config},g=c.provider==="gemini";
    let native=tools.length>0&&c.toolMode!=="text",turns=[],pending=[],fallback="",pictures=[];
    async function next(input,signal,preview){
      if(pending.length)throw Error("需要先回填工具结果");
      const fresh=typeof input==="string"?[]:input.images||[];
      input=typeof input==="string"?input:input.text;
      if(fresh.length&&c.vision==="off")throw Error("当前连接设为纯文本，请移除图片或切换到支持视觉的模型");
      pictures.push(...fresh);
      const extra=visualParts(c.provider,native&&turns.length?fresh:pictures);
      const user=g?{role:"user",parts:[{text:input},...extra]}:{role:"user",content:extra.length?[{type:c.provider==="responses"?"input_text":"text",text:input},...extra]:input};
      if(!native||!turns.length)turns=[user];
      else{
        // Keep the native call/result adjacency, including provider signatures.
        const last=turns.at(-1),snapshot=json(input)??input;
        if(g){
          last.parts.at(-1).functionResponse.response={...last.parts.at(-1).functionResponse.response,snapshot};
          last.parts.push(...extra);
        }
        else{
          const key=c.provider==="responses"?"output":"content";
          last[key]=JSON.stringify({...json(last[key]),snapshot});
          if(extra.length)turns.push({role:"user",content:extra});
        }
      }
      let data;
      for(;;){
        const stream=c.stream?events(c.provider,c.bridge?null:preview):null;
        if(stream&&c.bridge)stream.push.live=preview?events(c.provider,preview).push:undefined;
        const body=request(c,system+(!native&&tools.length?compat:""),turns,native?tools:[]);
        try{data=await transport(c,body,signal,stream?.push)??stream?.finish();break}
        catch(e){
          if(pictures.length&&([400,413,415,422].includes(e.status)||/image|vision|multimodal|图片|视觉/i.test(e.message))&&!/unsupported.*tools|tools.*not supported/i.test(e.message)){
            throw Error("接口拒绝了含图片的请求。请确认渠道和模型支持视觉、检查图片大小，或移除图片并在连接中选择纯文本。未自动改发纯文本。"+e.message.replace(/data:image\/[^ ]+/g,"[图片]"));
          }
          if(!native||turns.length!==1||c.toolMode==="native"||![400,404,422].includes(e.status)||!/(tools?|function.call)/i.test(e.message)||!/(unsupported|not support|not available|unknown parameter|unrecognized|不支持)/i.test(e.message))throw e;
          native=false;fallback="接口不支持原生工具，本轮已切到文本兼容模式。";
        }
      }
      if(!data)throw Error("接口未返回有效 JSON，请检查协议和流式设置");
      const r=decode(c.provider,data);
      const meta={kind:r.kind,thought:c.thoughts===false?"":r.thought,tokens:r.tokens,provider:c.provider,effort:c.effort||"default",requested:c.thoughts!==false,mode:native?"native":"text",fallback};
      fallback="";
      if(native&&r.raw.length){
        turns.push(...r.carry);pending=r.raw;
        return {meta,answer:r.answer,calls:r.raw.map(t=>t.args&&typeof t.args==="object"&&!Array.isArray(t.args)?{...t.args,tool:t.name}:{tool:"invalid",error:String(t.name)+" 参数错误 · "+(t.error||"需要 JSON 对象")})};
      }
      const legacy=tools.length?envelope(r.answer):null;
      const reply=legacy&&(!native||!legacy.calls)?legacy:{answer:r.answer};
      if(!reply.answer?.trim()&&!reply.calls)throw Error("模型未返回正文或工具调用，请检查接口和输出预算");
      return {...reply,meta};
    }
    return {next,get continuing(){return native&&turns.length>1},submit(items){
      if(pending.length)turns.push(...results(c.provider,pending,items));
      pending=[];
    }};
  }
  return {session,request,decode,events,envelope};
})();
if(typeof module!=="undefined")module.exports=ModelIO;
