export function endpointUrls(value){
 const url=new URL(value.trim());if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash)throw new Error('请输入 HTTP(S) 接口地址，密钥单独填写。');
 const p=url.pathname.replace(/\/+$/,'');const base=p.replace(/\/(chat\/completions|models)$/,'');url.pathname=base.endsWith('/v1')?base:base.includes('/v1/')?base:base+'/v1';
 const completion=new URL(url),models=new URL(url);completion.pathname+='/chat/completions';models.pathname+='/models';return {completion:completion.href,models:models.href};
}
export async function apiFetch(endpoint,key,{messages,model,maxTokens,signal,models=false}={}){
 const urls=endpointUrls(endpoint);const headers={'Content-Type':'application/json'};if(key)headers.Authorization='Bearer '+key;
 const timeout=new AbortController();const timer=setTimeout(()=>timeout.abort(),models?20000:40000);const abort=()=>timeout.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 try{const response=await fetch(models?urls.models:urls.completion,{method:models?'GET':'POST',headers,credentials:'omit',signal:timeout.signal,...(models?{}:{body:JSON.stringify({model,messages,max_tokens:maxTokens,temperature:.75,stream:false})})});
 if(!response.ok)throw new Error('接口返回 HTTP '+response.status+'，请检查地址、密钥和模型权限。');const data=await response.json();if(models){const list=Array.isArray(data.data)?data.data:Array.isArray(data)?data:[];return [...new Set(list.map(x=>typeof x==='string'?x:x.id).filter(x=>typeof x==='string'))].sort();}
 const answer=data.choices?.[0]?.message?.content;if(typeof answer==='string'&&answer.trim())return answer;throw new Error('接口没有返回有效的消息正文。');
 }catch(e){if(e.name==='AbortError')throw new Error(signal?.aborted?'请求已停止。':'接口等待超时，不会自动重试。');if(e instanceof TypeError)throw new Error('无法连接接口。请检查网络、HTTPS/HTTP 混合内容及服务商 CORS 设置。');throw e;}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
