// Isolated requests through the tavern server; native generation is never modified.
export function endpointUrls(value){
 const url=new URL(String(value).trim());
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash)throw new Error('请输入 HTTP(S) 接口地址，密钥单独填写。');
 let path=url.pathname.replace(/\/+$/,'').replace(/\/(chat\/completions|models)$/,'');
 if(!path)path='/v1';url.pathname=path;
 const completion=new URL(url),models=new URL(url);completion.pathname+='/chat/completions';models.pathname+='/models';return {base:url.href,completion:completion.href,models:models.href};
}
const textParts=value=>typeof value==='string'?value:Array.isArray(value)?value.map(p=>typeof p==='string'?p:(!p.thought&&['text','output_text',undefined].includes(p.type)?p.text?.value??p.text??'':'')).join(''):'';
export function completionText(data){
 if(data?.error){const message=String(data.error.message||data.message||'');const hint=/429|Too Many Requests|rate.?limit|quota/i.test(message)?'（限流/额度不足）':/401|403|unauthorized|forbidden/i.test(message)?'（鉴权/权限）':'';throw new Error('接口报告错误'+hint+'，请检查酒馆服务端日志与接口权限。');}
 const choice=data?.choices?.[0],message=choice?.message;
 const text=textParts(message?.content)||textParts(choice?.text)||textParts(data?.content)||textParts(data?.candidates?.[0]?.content?.parts)||textParts(data?.output_text)||textParts(data?.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]));
 if(text.trim()){if(/length|MAX_TOKENS/.test(choice?.finish_reason||data?.candidates?.[0]?.finishReason||data?.stop_reason||''))throw new Error('模型因生成额度耗尽而截断了回复；请在模型设置提高生成上限后手动重试，已有记录不受影响。');return text.trim();}
 if(message?.tool_calls?.length)throw new Error('接口只返回了工具调用，没有聊天正文。插件已声明不使用工具，请检查服务商或工具拦截脚本。');
 const finish=choice?.finish_reason||data?.candidates?.[0]?.finishReason||data?.stop_reason||'';
 const reasoning=Boolean(message?.reasoning_content||message?.reasoning||data?.usage?.completion_tokens_details?.reasoning_tokens);
 throw new Error('接口返回空正文'+(finish?'（结束原因：'+finish+'）':'')+'。'+(reasoning||/length|MAX_TOKENS/.test(finish)?'可能已用尽推理/生成额度，请在模型设置提高生成上限，或换非推理模型。':'请检查模型是否支持聊天补全、内容过滤或服务端日志。')+'不会自动重试。');
}
function decodeResponse(raw){
 try{return JSON.parse(raw);}catch{}
 let content='',reasoning='',finish='',found=false;
 for(const line of raw.split(/\r?\n/)){if(!line.startsWith('data:'))continue;const payload=line.slice(5).trim();if(!payload||payload==='[DONE]')continue;let data;try{data=JSON.parse(payload);}catch{continue;}if(data.error)return data;found=true;const c=data.choices?.[0];content+=textParts(c?.delta?.content??c?.message?.content??c?.text);reasoning+=textParts(c?.delta?.reasoning_content);finish=c?.finish_reason||finish;}
 if(found)return {choices:[{message:{content,reasoning_content:reasoning},finish_reason:finish}]};
 throw new Error('酒馆代理未返回 JSON/SSE。请检查接口地址是否误填为网页地址，以及酒馆服务端日志。');
}
export async function serverRequest(body,{headers,signal,timeoutMs=180000,models=false,onDiagnostic=()=>{}}={}){
 const controller=new AbortController(),abort=()=>controller.abort(signal?.reason);signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const timer=setTimeout(()=>controller.abort(),timeoutMs),started=Date.now();let status=0,finishReason='';
 const report=extra=>onDiagnostic({at:new Date().toISOString(),route:models?'models':'completion',source:body.chat_completion_source,model:body.model||'',maxTokens:body.max_tokens??body.max_completion_tokens,elapsedMs:Date.now()-started,httpStatus:status,finishReason,...extra});
 try{
  const response=await fetch(models?'/api/backends/chat-completions/status':'/api/backends/chat-completions/generate',{method:'POST',headers:headers||{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});status=response.status;
  const raw=await response.text();if(!response.ok)throw new Error('酒馆代理返回 HTTP '+status+'，请检查接口地址、密钥、模型权限与服务端日志。');
  const data=decodeResponse(raw);finishReason=data.choices?.[0]?.finish_reason||data.candidates?.[0]?.finishReason||data.stop_reason||'';if(data?.error)completionText(data);
  if(models){const list=Array.isArray(data.data)?data.data:Array.isArray(data.models)?data.models:Array.isArray(data)?data:[];const ids=[...new Set(list.map(x=>typeof x==='string'?x:x.id||x.name).filter(x=>typeof x==='string'))].sort();if(!ids.length)throw new Error('接口没有返回模型列表，可手动填写模型 ID。');return ids;}
  const answer=completionText(data);report({ok:true,characters:answer.length});return answer;
 }catch(error){report({ok:false,error:error.name==='AbortError'?'aborted':'request_failed'});if(controller.signal.aborted)throw signal?.reason||new Error(signal?.aborted?'请求已停止。':'接口等待超时，状态已释放，不会自动重试。');if(error instanceof TypeError)throw new Error('无法连接酒馆服务端，请检查酒馆是否仍在运行。');throw error;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export function apiFetch(endpoint,key,{messages,model,maxTokens,signal,models=false,headers,timeoutMs,onDiagnostic}={}){
 const body={chat_completion_source:'openai',reverse_proxy:endpointUrls(endpoint).base,proxy_password:key||'',model,messages,max_tokens:maxTokens,temperature:.75,stream:false,tool_choice:'none',type:'quiet'};
 reasoningParameters(body);
 return serverRequest(body,{headers,signal,models,timeoutMs,onDiagnostic});
}
export function mainRequestBody(settings,model,messages,maxTokens){
 if(!model||!settings?.chat_completion_source)throw new Error('酒馆主模型尚未配置，请连接聊天补全模型或设置独立副 API。');
 const body={chat_completion_source:settings.chat_completion_source,model,messages,max_tokens:maxTokens,temperature:Number(settings.temp_openai??.75),stream:false,type:'quiet',tool_choice:'none',include_reasoning:false};
 // Copy connection fields, never native prompt hooks/tools/stopping strings/prefills.
 for(const key of ['reverse_proxy','proxy_password','custom_url','custom_include_body','custom_exclude_body','custom_include_headers','azure_base_url','azure_deployment_name','azure_api_version','vertexai_auth_mode','vertexai_region','vertexai_express_project_id','nanogpt_provider','nanogpt_payg_override','zai_endpoint','siliconflow_endpoint','minimax_endpoint','workers_ai_account_id'])if(settings[key]!==undefined)body[key]=settings[key];
 if(['claude','makersuite','vertexai'].includes(body.chat_completion_source))body.use_sysprompt=true;
 reasoningParameters(body);return body;
}
function reasoningParameters(body){
 if(['openai','azure_openai'].includes(body.chat_completion_source)&&/^(o[134](?:-|$)|gpt-5)/i.test(body.model)){body.max_completion_tokens=body.max_tokens;delete body.max_tokens;delete body.temperature;}
}
