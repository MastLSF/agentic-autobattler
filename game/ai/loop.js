"use strict";
// Domain-neutral loop. Host owns authorization, validation, persistence and UI.
const AgentLoop={
  async run({session,budget,signal,context,execute,reply,progress,preview}){
    for(let step=1;step<=budget;step++){
      signal.throwIfAborted();progress?.(step,budget);
      const input=await context(session.continuing);
      const turn=await session.next(input,signal,preview);
      signal.throwIfAborted();
      await reply(turn);
      if(!turn.calls)return {done:true,step};
      const results=await execute(turn.calls,signal);
      session.submit(results);
    }
    return {done:false,step:budget};
  }
};
if(typeof module!=="undefined")module.exports=AgentLoop;
