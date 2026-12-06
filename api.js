// Isolated requests through the tavern server; native generation is never modified.
export function endpointUrls(value){
 const url=new URL(String(value).trim());
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash)throw new Error('请输入 HTTP(S) 接口地址，密钥单独填写。');
 let path=url.pathname.replace(/\/+$/,'').replace(/\/(chat\/completions|models)$/,'');
 if(!path)path='/v1';url.pathname=path;
 const completion=new URL(url),models=new URL(url);completion.pathname+='/chat/completions';models.pathname+='/models';return {base:url.href,completion:completion.href,models:models.href};
}
const textParts=value=>typeof value==='string'?value:Array.isArray(value)?value.map(p=>typeof p==='string'?p:(!p.thought&&['text','output_text',undefined].includes(p.type)?p.text?.value??p.text??'':'')).join(''):'';
function requestError(message,code='provider_error'){const error=new Error(message);error.code=code;return error;}
export function safeErrorDetail(value,body={}){
 let text=String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
 const secrets=[body.proxy_password];
 for(const match of String(body.custom_include_headers||'').matchAll(/(?:Bearer\s+|["']?(?:authorization|x-api-key|api-key)["']?\s*:\s*["']?)([^"'\r\n,}]+)/ig))secrets.push(match[1]);
 for(const secret of secrets.filter(x=>typeof x==='string'&&x))text=text.split(secret).join('[已隐藏密钥]');
 for(const m of body.messages||[]){const content=textParts(m.content);if(content.length>=4)text=text.split(content).join('[已隐藏请求正文]');}
 // Providers can echo the submitted body; never display that reflected data.
 text=text.replace(/(?:"?(?:messages|prompt|content|input)"?\s*[:=])[^]*$/i,'[已隐藏回显请求]');
 return text.replace(/Bearer\s+[A-Za-z0-9_./+=:-]+/ig,'Bearer [已隐藏]').replace(/\bsk-[A-Za-z0-9_-]+/g,'[已隐藏密钥]').replace(/https?:\/\/[^\s"']+/g,'[接口地址]').slice(0,420);
}
function providerError(data,body={}){
 const detail=safeErrorDetail(typeof data.error==='string'?data.error:data.error?.message||data.message||data.detail||'',body),code=safeErrorDetail(data.error?.code||data.error?.type||data.code||'',body);
 const combined=code+' '+detail;
 const hint=/429|Too Many Requests|rate.?limit|quota|余额|额度/i.test(combined)?'接口限流或额度不足':/401|403|unauthorized|forbidden|authentication|api.?key/i.test(combined)?'接口鉴权或模型权限被拒绝':/model[_ -]?not[_ -]?found|unknown.?model|no.*channel/i.test(combined)?'该模型不存在或当前没有可用渠道':/400|invalid|unsupported|bad request|not supported|parameter/i.test(combined)?'接口拒绝了请求参数':/404|not found|not exist|model.*unavailable/i.test(combined)?'接口找不到模型或请求地址':/503|502|upstream|overload|unavailable/i.test(combined)?'模型上游暂时不可用':'模型接口返回错误';
 return requestError(hint+'。'+(code?'错误码：'+code+'。':'')+(detail?'接口原话：'+detail:'酒馆没有转回具体原因，可在模型设置使用流式接收以保留上游错误。'),'provider_error');
}
export function completionText(data){
 if(data?.error)throw providerError(data);
 const choice=data?.choices?.[0],message=choice?.message;
 const text=textParts(message?.content)||textParts(choice?.text)||textParts(data?.content)||textParts(data?.candidates?.[0]?.content?.parts)||textParts(data?.output_text)||textParts(data?.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]));
 if(text.trim()){if(/length|MAX_TOKENS/.test(choice?.finish_reason||data?.candidates?.[0]?.finishReason||data?.stop_reason||''))throw new Error('模型因生成额度耗尽而截断了回复；请在模型设置提高生成上限后手动重试，已有记录不受影响。');return text.trim();}
 if(message?.tool_calls?.length)throw new Error('接口只返回了工具调用，没有聊天正文。插件已声明不使用工具，请检查服务商或工具拦截脚本。');
 const finish=choice?.finish_reason||data?.candidates?.[0]?.finishReason||data?.stop_reason||'';
 const reasoning=Boolean(message?.reasoning_content||message?.reasoning||data?.usage?.completion_tokens_details?.reasoning_tokens);
 throw new Error('接口返回空正文'+(finish?'（结束原因：'+finish+'）':'')+'。'+(reasoning||/length|MAX_TOKENS/.test(finish)?'可能已用尽推理/生成额度，请在模型设置提高生成上限，或换非推理模型。':'请检查模型是否支持聊天补全、内容过滤或服务端日志。')+'不会自动重试。');
}
export function decodeResponse(raw){
 try{return JSON.parse(raw);}catch{}
 let content='',reasoning='',finish='',found=false,tools=[];
 for(const line of raw.split(/\r?\n/)){if(!line.startsWith('data:'))continue;const payload=line.slice(5).trim();if(!payload||payload==='[DONE]')continue;let data;try{data=JSON.parse(payload);}catch{continue;}if(data.error)return data;found=true;const c=data.choices?.[0];content+=textParts(c?.delta?.content??c?.message?.content??c?.text)||textParts(data.candidates?.[0]?.content?.parts)||textParts(data.delta?.text)||textParts(data.delta?.message?.content?.text);reasoning+=textParts(c?.delta?.reasoning_content??c?.delta?.reasoning);tools.push(...(c?.delta?.tool_calls||[]));finish=c?.finish_reason||data.candidates?.[0]?.finishReason||data.delta?.stop_reason||finish;}
 if(found)return {choices:[{message:{content,reasoning_content:reasoning,tool_calls:tools},finish_reason:finish}]};
 throw new Error('酒馆代理未返回 JSON/SSE。请检查接口地址是否误填为网页地址，以及酒馆服务端日志。');
}
export async function serverRequest(body,{headers,signal,timeoutMs=180000,models=false,onDiagnostic=()=>{}}={}){
 const controller=new AbortController(),abort=()=>controller.abort(signal?.reason);signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const timer=setTimeout(()=>controller.abort(),timeoutMs),started=Date.now();let status=0,finishReason='';
 const report=extra=>onDiagnostic({at:new Date().toISOString(),route:models?'models':'completion',source:body.chat_completion_source,model:body.model||'',maxTokens:body.max_tokens??body.max_completion_tokens,elapsedMs:Date.now()-started,httpStatus:status,finishReason,...extra});
 try{
  const response=await fetch(models?'/api/backends/chat-completions/status':'/api/backends/chat-completions/generate',{method:'POST',headers:headers||{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});status=response.status;
  const raw=await response.text();let data;try{data=decodeResponse(raw);}catch(error){if(response.ok)throw error;}
  if(!response.ok){const detail=data?.error?providerError(data,body).message:safeErrorDetail(data?.message||raw,body);throw requestError('模型请求被拒绝（HTTP '+status+'）。'+(detail||response.statusText||'酒馆服务端没有返回原因。'),'http_error');}
  finishReason=data.choices?.[0]?.finish_reason||data.candidates?.[0]?.finishReason||data.stop_reason||'';if(data?.error)throw providerError(data,body);
  if(models){const list=Array.isArray(data.data)?data.data:Array.isArray(data.models)?data.models:Array.isArray(data)?data:[];const ids=[...new Set(list.map(x=>typeof x==='string'?x:x.id||x.name).filter(x=>typeof x==='string'))].sort();if(!ids.length)throw new Error('接口没有返回模型列表，可手动填写模型 ID。');return ids;}
  const answer=completionText(data);report({ok:true,characters:answer.length});return answer;
 }catch(error){const message=controller.signal.aborted?(signal?.reason?.message||(signal?.aborted?'请求已停止。':'接口等待超时，状态已释放，不会自动重试。')):error instanceof TypeError?'无法连接酒馆服务端，请检查酒馆是否仍在运行。':safeErrorDetail(error.message,body);report({ok:false,error:message,code:controller.signal.aborted?'aborted':error.code||'invalid_response'});throw requestError(message,error.code);}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export function apiFetch(endpoint,key,{messages,model,maxTokens,signal,models=false,headers,timeoutMs,onDiagnostic,stream=true}={}){
 const body={chat_completion_source:'openai',reverse_proxy:endpointUrls(endpoint).base,proxy_password:key||'',model,messages,max_tokens:maxTokens,stream,tool_choice:'none',type:'quiet'};
 reasoningParameters(body);
 return serverRequest(body,{headers,signal,models,timeoutMs,onDiagnostic});
}
export async function nativeRequestBody(settings,model,messages,maxTokens,createParameters){
 if(typeof createParameters!=='function')return mainRequestBody(settings,model,messages,maxTokens);
 const isolated=structuredClone(settings);Object.assign(isolated,{openai_max_tokens:maxTokens,stream_openai:false,function_calling:false,n:1,bias_preset_selected:''});
 const built=await createParameters(isolated,model,'quiet',structuredClone(messages));const body=built.generate_data;
 if(!body||body.model!==model)throw new Error('当前酒馆无法建立独立的模型请求。');
 // Native provider-specific reasoning/sampling/connection parameters are kept.
 // These fields affect only the plugin's request and never native chat state.
 body.stream=Boolean(settings.stream_openai);body.tool_choice='none';delete body.tools;delete body.stop;delete body.logit_bias;delete body.logprobs;delete body.top_logprobs;delete body.n;
 return body;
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
