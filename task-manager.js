export const TASK_TIMEOUT=180000;
const KINDS=['autoRoastStatus','summaryStatus','chatReplyStatus'];
export class TaskManager{
 constructor(onChange=()=>{}){this.jobs=new Map();this.errors=new Map();this.onChange=onChange;this.serial=0;}
 active(kind,key){return this.jobs.has(kind+':'+key);}
 snapshot(){return Object.fromEntries(KINDS.map(kind=>{const tasks=[...this.jobs.values()].filter(j=>j.kind===kind).map(({id,key,label,status,startedAt})=>({id,key,label,status,startedAt}));return [kind,{status:tasks.some(j=>j.status==='running')?'running':tasks.length?'queued':this.errors.has(kind)?'error':'idle',tasks,error:this.errors.get(kind)||null}];}));}
 notify(){try{this.onChange(this.snapshot());}catch(error){console.error('[Observer] Task status render failed',error);}}
 async run(kind,key,label,work,{timeoutMs=TASK_TIMEOUT}={}){
  if(!KINDS.includes(kind))throw new Error('未知任务类型');
  const address=kind+':'+key;if(this.jobs.has(address))throw new Error(label+'已经在进行，请查看任务状态。');
  const controller=new AbortController(),job={id:++this.serial,kind,key,label,status:'running',startedAt:Date.now(),controller};
  const check=()=>{if(controller.signal.aborted||this.jobs.get(address)!==job)throw controller.signal.reason||new Error('任务状态已重置，已忽略旧结果。');};
  const task={signal:controller.signal,check,mark:status=>{check();if(job.status!==status){job.status=status;this.notify();}}};
  let timer,slowTimer,abortListener;
  this.jobs.set(address,job);this.errors.delete(kind);this.notify();
  try{
   const stopped=new Promise((_,reject)=>{abortListener=()=>reject(controller.signal.reason||new Error('任务已停止。'));controller.signal.addEventListener('abort',abortListener,{once:true});});
   slowTimer=setTimeout(()=>{if(this.jobs.get(address)===job){job.label=label+'（已等40秒，可继续等待或重置）';this.notify();}},40000);
   timer=setTimeout(()=>controller.abort(new Error(label+'超时（'+Math.round(timeoutMs/1000)+'秒），状态已释放，可重试。')),timeoutMs);
   const result=await Promise.race([Promise.resolve().then(()=>work(task)),stopped]);check();return result;
  }catch(error){controller.abort(error);if(this.jobs.get(address)===job)this.errors.set(kind,{label,message:error.message,at:Date.now()});throw error;}
  finally{clearTimeout(timer);clearTimeout(slowTimer);controller.signal.removeEventListener('abort',abortListener);if(this.jobs.get(address)===job)this.jobs.delete(address);this.notify();}
 }
 reset(message='已强行重置状态，旧结果不会写入。'){
  const jobs=[...this.jobs.values()];this.jobs.clear();this.errors.clear();
  for(const job of jobs)job.controller.abort(new Error(message));
  this.notify();
 }
 clearErrors(){this.errors.clear();this.notify();}
}
