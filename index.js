import {apiFetch,serverRequest,nativeRequestBody} from './api.js';
import {TaskManager} from './task-manager.js';
import {openCredentialStore} from './credential-store.js';
import './ui/float-carousel.js';
import './ui/rabbit-art.js';
const BASE=new URL('.',import.meta.url),context=()=>window.SillyTavern?.getContext?.(),CURRENT_VERSION='0.5.6';
const REPOSITORY='https://github.com/Alina12901/observer-snow-bunny';
const MIRROR_REPOSITORY='https://gh-proxy.org/https://github.com/Alina12901/observer-snow-bunny.git';
const UPDATE_SOURCES=[
 'https://raw.githubusercontent.com/Alina12901/observer-snow-bunny/main/version.json',
 'https://gh-proxy.org/https://raw.githubusercontent.com/Alina12901/observer-snow-bunny/main/version.json',
 'https://cdn.jsdelivr.net/gh/Alina12901/observer-snow-bunny@main/version.json'
];
const hash=text=>{let n=2166136261;for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0).toString(36);};
async function init(){
 if(document.getElementById('observer-snow-host'))return;const ctx=context();if(!ctx?.eventSource)return;
 const {getCurrentUserHandle}=await import('/scripts/user.js');const user=getCurrentUserHandle();const prefs=ctx.extensionSettings.observer||={enabled:true,floatBubbles:true,mode:'manual',theme:'night'};
 const host=document.createElement('div');host.id='observer-snow-host';host.dataset.theme=prefs.theme||'night';const root=host.attachShadow({mode:'open'});
 root.innerHTML='<link rel="stylesheet" href="'+new URL('host.css',BASE).href+'"><div class="snow-theme"><button class="floating-reader" id="floating-reader" type="button" aria-label="打开雪兔追更室"><img alt="" draggable="false" src="'+new URL('ui/assets/launcher-head.png',BASE).href+'"><b hidden></b></button><section class="float-stream" id="float-stream" hidden><div class="float-toolbar"><button data-action="replay" title="重播，不请求模型" aria-label="重播飘泡">↻</button><button data-action="hide" aria-label="收起飘泡" title="收起">×</button></div><div id="float-viewport" class="float-viewport" tabindex="0" aria-label="可上下滚动的短弹幕"><div id="float-list" class="float-list"></div></div></section><section class="drawer" hidden><iframe title="Observer 雪兔追更室"></iframe></section></div>';document.body.append(host);
 const $=s=>root.querySelector(s),drawer=$('.drawer'),frame=$('iframe'),launcher=$('#floating-reader'),stream=$('#float-stream');
 const backdrop=document.createElement('button');backdrop.className='phone-backdrop';backdrop.hidden=true;backdrop.setAttribute('aria-label','收起小手机');drawer.before(backdrop);backdrop.addEventListener('click',close);drawer.classList.add('mini-phone');
 launcher.querySelector('img').replaceWith(window.SnowRabbitArt.rabbit('mixed','围巾雪兔'));
 $('.float-toolbar [data-action=replay]').innerHTML='<svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/></svg>';$('.float-toolbar [data-action=hide]').innerHTML='<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';
 let receiver=null,view={},epoch=0,raf=0,drag=null,moved=false,lastBinding='',lastRendered=new Map(),renderTimer=0;const keys=new Map(),transports=new Set(),completedCandidates=new Set();
 let credentialStore=null;try{credentialStore=await openCredentialStore(user);for(const [id,value] of await credentialStore.load())keys.set(id,value);}catch(error){console.warn('[Observer] Credential storage unavailable');}
 const nativeState=await import('/script.js');const {getChatCompletionModel,createGenerationParameters}=await import('/scripts/openai.js');
 const nativeBusy=()=>Boolean(nativeState.is_send_press||context().streamingProcessor&&!context().streamingProcessor.isFinished&&!context().streamingProcessor.isStopped);
 const requestOptions=()=>({headers:context().getRequestHeaders(),timeoutMs:Math.max(40000,Math.min(300000,Number(prefs.requestTimeoutMs)||180000))});
 const diagnostics=[];const onDiagnostic=item=>{diagnostics.push(item);if(diagnostics.length>12)diagnostics.shift();};
 const tasks=new TaskManager(status=>receiver?.(snapshot(),'tasks',status));
 const identity=()=>{const c=context(),char=c.groupId!=null?'group:'+c.groupId:c.characters?.[c.characterId]?.avatar||'',chat=String(c.getCurrentChatId?.()||c.chatId||'');return char&&chat?JSON.stringify([user,char,chat]):'';};
 function snapshot(){const c=context(),binding=identity(),name=c.groupId!=null?(c.groups||[]).find(g=>String(g.id)===String(c.groupId))?.name:c.characters?.[c.characterId]?.name;return {binding,roomId:binding?'room-'+hash(binding):'',user,characterId:c.groupId!=null?'group:'+c.groupId:c.characters?.[c.characterId]?.avatar||'',chatId:String(c.getCurrentChatId?.()||c.chatId||''),character:name||c.name2||'当前角色',title:name||c.name2||'当前聊天',busy:nativeBusy(),messages:(c.chat||[]).map((m,i)=>({floor:i,text:String(m.mes||''),who:m.name||(m.is_user?c.name1:c.name2)||'角色',user:Boolean(m.is_user),system:Boolean(m.is_system),swipe:m.swipe_id||0})).filter(m=>!m.system&&m.text.trim())};}
 function publish(kind='sync',detail=null){const snap=snapshot();if(snap.binding!==lastBinding){lastBinding=snap.binding;epoch++;clearTimeout(renderTimer);renderTimer=0;completedCandidates.clear();tasks.reset('聊天已切换，旧任务已停止。');for(const controller of transports)controller.abort(new Error('聊天已切换。'));player.hide();lastRendered=new Map(snap.messages.map(m=>[m.floor,hash(m.text+':'+m.swipe)]));}receiver?.(structuredClone(snap),kind,detail);}
 function prefUpdate(next){Object.assign(prefs,next);context().extensionSettings.observer=prefs;context().saveSettingsDebounced();host.dataset.theme=prefs.theme||'night';sync();}
 function sync(){launcher.hidden=prefs.enabled===false||!identity()||!drawer.hidden;const unread=Number(view.unread)||0,count=unread||Number(view.total)||0,badge=launcher.querySelector('b'),label=count>99?'99+':String(count);if(badge.hidden!==!count)badge.hidden=!count;if(badge.textContent!==label)badge.textContent=label;badge.classList.toggle('unread',unread>0);if(view.buddyId&&launcher.dataset.buddy!==view.buddyId){launcher.dataset.buddy=view.buddyId;launcher.querySelector('svg').replaceWith(window.SnowRabbitArt.rabbit(view.buddyId,'围巾雪兔'));}if(prefs.enabled===false||prefs.floatBubbles===false||!drawer.hidden)player.hide();document.querySelectorAll('.observer-floor-button').forEach(b=>{const hidden=prefs.enabled===false,text='✧ 本楼吐槽 ('+(view.counts?.[b.dataset.observerFloor]||0)+')';if(b.hidden!==hidden)b.hidden=hidden;if(b.textContent!==text)b.textContent=text;});}
 function open(action='comments',detail={}){drawer.hidden=false;backdrop.hidden=false;player.hide();sync();receiver?.(snapshot(),'open',{action,...detail});}
 function close(){drawer.hidden=true;backdrop.hidden=true;sync();receiver?.(snapshot(),'close',null);}
 const compact=()=>drawer.classList.toggle('compact');
 const player=window.ObserverFloatCarousel.create({root:stream,viewport:$('#float-viewport'),list:$('#float-list'),allowed:()=>prefs.enabled!==false&&prefs.floatBubbles!==false&&drawer.hidden&&Boolean(identity()),motion:()=>view.animation!==false,makeCard:comment=>{const b=document.createElement('button');b.type='button';b.className='float-card';b.dataset.commentId=comment.id;const text=document.createElement('span');text.className='float-card-text';const dot=document.createElement('i');dot.className='float-reader-dot';const name=document.createElement('b');name.textContent=comment.author+'：';const plain=String(comment.text).split(String.fromCharCode(10)).join(' ');text.append(dot,name,document.createTextNode(Array.from(plain).slice(0,30).join('')));b.append(text);b.title='查看第 '+comment.floor+' 楼完整吐槽';b.addEventListener('click',()=>open('floor',{floor:comment.floor,commentId:comment.id}));return b;}});
 function limits(){const v=visualViewport,w=v?.width||innerWidth,h=v?.height||innerHeight,left=v?.offsetLeft||0,top=v?.offsetTop||0,l=left+12,t=top+14,bottom=top+h,bar=document.querySelector('#send_form')?.getBoundingClientRect();const clear=bar&&bar.height>0&&bar.top<bottom&&bar.bottom>top?bar.top-8:bottom;const floor=Math.max(t+58,Math.min(bottom-76,clear));return {l,t,r:l+w-82,b:Math.max(t,floor-58),floor};}
 function position(x,y,persist=false){const b=limits();x=Math.max(b.l,Math.min(b.r,x));y=Math.max(b.t,Math.min(b.b,y));launcher.style.left=x+'px';launcher.style.top=y+'px';if(persist){prefs.position={x:(x-b.l)/Math.max(1,b.r-b.l),y:(y-b.t)/Math.max(1,b.b-b.t)};context().saveSettingsDebounced();}anchor();}
 function restore(){const b=limits(),v=visualViewport;host.style.setProperty('--visible-height',(v?.height||innerHeight)+'px');host.style.setProperty('--visible-top',(v?.offsetTop||0)+'px');position(prefs.position?b.l+prefs.position.x*(b.r-b.l):b.r,prefs.position?b.t+prefs.position.y*(b.b-b.t):b.b);}
 function anchor(){if(stream.hidden)return;const b=limits(),r=launcher.getBoundingClientRect(),width=Math.min(214,(visualViewport?.width||innerWidth)-16);stream.style.width=width+'px';stream.style.left=Math.max(b.l,Math.min(r.right-width+6,b.r+58-width))+'px';const h=stream.offsetHeight,below=r.top-h-6<b.t;stream.dataset.anchor=below?'below':'above';stream.style.top=Math.max(b.t,Math.min(below?r.bottom+8:r.top-h-6,b.floor-h))+'px';}
 launcher.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;const r=launcher.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:r.left,t:r.top};moved=false;launcher.setPointerCapture(e.pointerId);});
 launcher.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6&&!moved)return;moved=true;position(drag.l+e.clientX-drag.x,drag.t+e.clientY-drag.y);});
 for(const type of ['pointerup','pointercancel'])launcher.addEventListener(type,e=>{if(!drag)return;drag=null;if(moved){const r=launcher.getBoundingClientRect();position(r.left,r.top,true);}if(launcher.hasPointerCapture(e.pointerId))launcher.releasePointerCapture(e.pointerId);});launcher.addEventListener('click',e=>{if(moved){moved=false;e.preventDefault();return;}open();});
 root.addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(action==='hide')player.hide();if(action==='replay')api.showFloats(view.lastBatch||[],view.lastPool||[]);});
 new ResizeObserver(anchor).observe(stream);new MutationObserver(anchor).observe(stream,{attributes:true,attributeFilter:['hidden']});window.addEventListener('resize',restore);visualViewport?.addEventListener('resize',restore);
 let dockFrame=0;const composer=document.querySelector('#send_form');if(composer)new ResizeObserver(()=>{if(!dockFrame)dockFrame=requestAnimationFrame(()=>{dockFrame=0;if(!drag)restore();});}).observe(composer);
 const pendingMounts=new Set();let scanMounts=false;
 function mounts(candidates){
  if(!candidates)scanMounts=true;else for(const mes of candidates)pendingMounts.add(mes);
  if(raf)return;raf=requestAnimationFrame(()=>{
   raf=0;const nodes=scanMounts?document.querySelectorAll('#chat .mes[mesid]'):[...pendingMounts];scanMounts=false;pendingMounts.clear();if(prefs.enabled===false)return;
   for(const mes of nodes){
    if(!mes.isConnected||mes.querySelector('.observer-floor-button'))continue;
    const floor=Number(mes.getAttribute('mesid')),m=context().chat?.[floor];if(!Number.isInteger(floor)||!m||m.is_system||m.is_user)continue;
    const b=document.createElement('button');b.type='button';b.className='observer-floor-button';b.dataset.observerFloor=String(floor);b.textContent='✧ 本楼吐槽 ('+(view.counts?.[floor]||0)+')';b.addEventListener('click',()=>open('floor',{floor}));(mes.querySelector('.mes_block')||mes).append(b);
   }
  });
 }
 function observeChatMutations(records){
  const added=new Set();
  for(const record of records)for(const node of record.addedNodes){
   if(node.nodeType!==1)continue;
   if(node.matches('.mes[mesid]'))added.add(node);
   for(const mes of node.querySelectorAll('.mes[mesid]'))added.add(mes);
   if(node.matches('.mes_block')){const mes=node.closest('.mes[mesid]');if(mes)added.add(mes);}
  }
  if(added.size)mounts(added);
 }
 async function request({route,system,prompt,maxTokens,binding,signal,taskKind='chatReplyStatus',taskKey,taskLabel='正在回复...',taskContext}){
  if(!signal)return tasks.run(taskKind,taskKey||'direct-'+Date.now()+'-'+Math.random(),taskLabel,task=>request({route,system,prompt,maxTokens,binding,signal:task.signal,taskContext:task}),requestOptions());
  const check=()=>{if(signal.aborted)throw signal.reason||new Error('请求已停止。');taskContext?.check();if(binding!==identity()||prefs.enabled===false)throw new Error('当前聊天已切换或追更已关闭。');};
  check();const generation=epoch,controller=new AbortController();const abort=()=>controller.abort(signal.reason||new Error('请求已停止。'));signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();transports.add(controller);
  try{
   const messages=[{role:'system',content:system},{role:'user',content:prompt}],options={...requestOptions(),signal:controller.signal,onDiagnostic};
   // Visible reply length is constrained in the prompt. The model's token cap
   // also covers reasoning/JSON and must not be confused with that length.
   const cap=Math.max(1024,Math.min(32768,Number(prefs.modelRequestTokens)||4096));
   taskContext?.mark('running');let text;
   if(route.group==='global'){
    const c=context();if(c.mainApi!=='openai')throw new Error('跟随主模型目前需要酒馆“聊天补全”连接；当前为文本补全，请为雪兔设置独立副 API。');
    const settings=structuredClone(c.chatCompletionSettings),model=getChatCompletionModel(settings);
    text=await serverRequest(await nativeRequestBody(settings,model,messages,cap,createGenerationParameters),options);
   }else{
    const p=route.profile;if(!p)throw new Error('副 API 连接不存在。');
    text=await apiFetch(p.endpoint,keys.get(p.id)||'',{messages,model:route.model,maxTokens:cap,stream:p.stream!==false,...options});
   }
   check();if(generation!==epoch)throw new Error('任务已重置，忽略旧回复。');return text;
  }finally{signal.removeEventListener('abort',abort);transports.delete(controller);}
 }

 const api={user,prefs:()=>structuredClone(prefs),snapshot,subscribe(fn){receiver=fn;publish();return()=>{receiver=null;};},close,open,toggleCompact:compact,updatePrefs:prefUpdate,updateView(next){view={...view,...next};sync();mounts();},showFloats(batch,pool=batch){view.lastBatch=batch;view.lastPool=pool;player.start(batch,pool);anchor();},hideFloats:()=>player.hide(),setKey(id,value){if(value)keys.set(id,value);else keys.delete(id);},getKey:id=>keys.get(id)||'',models:(profile,key)=>apiFetch(profile.endpoint,key,{models:true,...requestOptions(),timeoutMs:20000}),request,floor(floor){document.querySelector('#chat .mes[mesid="'+Number(floor)+'"]')?.scrollIntoView({block:'center',behavior:'smooth'});},abort(){epoch++;tasks.reset();for(const controller of transports)controller.abort(new Error("请求已停止。"));}};window.ObserverSnowHost=api;frame.src=new URL("ui/index.html",BASE).href;
 api.isOpen=()=>!drawer.hidden;
 api.saveKeys=async entries=>{if(!credentialStore)throw new Error('密钥未能保存到本地，请检查浏览器站点存储。');await credentialStore.save(entries);keys.clear();for(const [id,value] of entries)if(value)keys.set(id,value);};
 api.runTask=(kind,key,label,work)=>tasks.run(kind,key,label,work,requestOptions());api.diagnostics=()=>structuredClone(diagnostics);api.connection=()=>{const c=context();return {mainApi:c.mainApi,source:c.chatCompletionSettings?.chat_completion_source,model:c.mainApi==='openai'?getChatCompletionModel(c.chatCompletionSettings):''};};api.taskActive=(kind,key)=>tasks.active(kind,key);api.taskStatuses=()=>tasks.snapshot();
 api.clearErrors=()=>tasks.clearErrors();api.resetTasks=()=>{api.abort();publish('sync');return tasks.snapshot();};
 api.testConnection=({profile,key,global=false})=>tasks.run('chatReplyStatus','connection-test','正在测试模型连接...',async task=>{const options={...requestOptions(),signal:task.signal,onDiagnostic},messages=[{role:'user',content:'只回复两个字：收到。不要解释。'}],cap=Number(prefs.modelRequestTokens)||4096;if(global){const c=context();if(c.mainApi!=='openai')throw new Error('当前不是聊天补全连接，请设置独立副 API。');return serverRequest(await nativeRequestBody(structuredClone(c.chatCompletionSettings),getChatCompletionModel(c.chatCompletionSettings),messages,cap,createGenerationParameters),options);}return apiFetch(profile.endpoint,key,{model:profile.model,messages,maxTokens:cap,stream:profile.stream!==false,...options});},requestOptions());
 const types=ctx.eventTypes||ctx.event_types,on=(name,fn)=>{if(name)ctx.eventSource.on(name,fn);};
 function queueCompleted(id,type){
  if(type==='first_message'||type==='quiet')return;
  const floor=Number(id),m=context().chat?.[floor];if(!Number.isInteger(floor)||!m||m.is_user||m.is_system||!String(m.mes||'').trim())return;
  completedCandidates.add(floor);clearTimeout(renderTimer);const binding=identity();
  renderTimer=setTimeout(()=>{renderTimer=0;if(binding!==identity())return;if(nativeBusy()){queueCompleted([...completedCandidates].at(-1));return;}publish('generation-settled');const floors=[...completedCandidates].sort((a,b)=>a-b);completedCandidates.clear();for(const floor of floors){const m=context().chat?.[floor];if(!m||m.is_user||m.is_system||!String(m.mes||'').trim())continue;const fingerprint=hash(String(m.mes)+':'+(m.swipe_id||0));if(lastRendered.get(floor)===fingerprint)continue;lastRendered.set(floor,fingerprint);publish('rendered',{floor,fingerprint});}},220);
 }
 on(types.CHAT_CHANGED,()=>{publish('chat');mounts();});on(types.GENERATION_STARTED,(type,options,dryRun)=>{if(!dryRun&&type!=='quiet'){clearTimeout(renderTimer);publish('generation-start');}});
 on(types.GENERATION_ENDED,()=>{publish('generation-end');const last=snapshot().messages.filter(m=>!m.user).at(-1);if(last)queueCompleted(last.floor);});
 on(types.GENERATION_STOPPED,()=>{publish('generation-stop');if(completedCandidates.size)queueCompleted([...completedCandidates].at(-1));});
 on(types.CHARACTER_MESSAGE_RENDERED,(id,type)=>{mounts();queueCompleted(id,type);});on(types.MESSAGE_RECEIVED,queueCompleted);
 for(const name of [types.MESSAGE_EDITED,types.MESSAGE_DELETED,types.MESSAGE_SWIPED,types.MESSAGE_SENT,types.MORE_MESSAGES_LOADED])on(name,()=>{publish('sync');mounts();});const chat=document.querySelector('#chat');if(chat)new MutationObserver(observeChatMutations).observe(chat,{childList:true,subtree:true});
 const setting=document.createElement('div');setting.id='observer-extension-setting';setting.className='extension_container';setting.innerHTML='<div class="inline-drawer"><div class="inline-drawer-toggle inline-drawer-header"><b>Observer · 雪兔追更室 '+CURRENT_VERSION+'</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div><div class="inline-drawer-content"><label class="checkbox_label"><input type="checkbox" data-master><span>启用雪兔追更室</span></label><small>默认手动追更；飘泡重播不请求模型。</small><div class="observer-update-line"><button type="button" class="observer-update-status" data-update-status>正在检查更新…</button><span class="observer-update-spinner" data-update-spinner>○</span></div><div class="observer-setting-buttons"><button type="button" class="menu_button" data-open>打开追更室</button><button type="button" class="menu_button" data-settings>模型与追更设置</button><button type="button" class="menu_button" data-update>检查更新</button><button type="button" class="menu_button" data-mirror>复制国内镜像安装链接</button></div></div></div>';
 const applyButton=document.createElement('button');applyButton.type='button';applyButton.className='menu_button';applyButton.textContent='一键更新';applyButton.dataset.applyUpdate='';applyButton.hidden=true;setting.querySelector('.observer-setting-buttons').append(applyButton);applyButton.addEventListener('click',()=>updateExtension());
 const updateBadge=document.createElement('button');updateBadge.type='button';updateBadge.className='observer-update-badge';updateBadge.hidden=true;setting.querySelector('.inline-drawer-header').append(updateBadge);updateBadge.addEventListener('click',e=>{e.stopPropagation();updateExtension();});
 const updateStatus=setting.querySelector('[data-update-status]'),updateSpinner=setting.querySelector('[data-update-spinner]');let remoteRelease=null,updateState='checking';
 let checkPromise=null,updating=false,checkFailures=0;
 const semver=value=>String(value||'0').replace(/^v/,'').split('.').map(x=>Number.parseInt(x,10)||0);
 const newer=(remote,local)=>{const a=semver(remote),b=semver(local);for(let i=0;i<3;i++){if((a[i]||0)>(b[i]||0))return true;if((a[i]||0)<(b[i]||0))return false;}return false;};
 function updateText(text,state='idle'){updateState=state;updateStatus.textContent=text;updateStatus.className='observer-update-status'+(state==='available'?' update-available':state==='updated'?' updated':state==='error'?' error':'');updateSpinner.hidden=state!=='checking';applyButton.hidden=!['available','updated'].includes(state);applyButton.textContent=state==='updated'?'刷新生效':'一键更新';updateBadge.hidden=!['available','updated'].includes(state);updateBadge.textContent=state==='updated'?'更新完成 · 刷新':'有新版 v'+remoteRelease?.version+' · 可更新';api.updateInfo={text,state};try{frame.contentWindow?.dispatchEvent(new frame.contentWindow.CustomEvent('observer-update',{detail:{text,state}}));}catch{}}
 async function checkUpdate(manual=false){if(updating)return;if(checkPromise)return checkPromise;checkPromise=(async()=>{updateText('正在检查更新…','checking');let lastError;for(const url of UPDATE_SOURCES){try{const response=await fetch(url+(url.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();if(!/^\d+\.\d+\.\d+$/.test(data.version))throw new Error('版本文件无效');remoteRelease=data;checkFailures=0;if(newer(data.version,CURRENT_VERSION))updateText('发现 v'+data.version+'，点这里更新','available');else updateText('已是最新版本 v'+CURRENT_VERSION,'idle');prefs.lastUpdateCheck=Date.now();context().saveSettingsDebounced();return data;}catch(error){lastError=error;}}checkFailures++;if(remoteRelease&&newer(remoteRelease.version,CURRENT_VERSION))updateText('发现 v'+remoteRelease.version+'，点这里更新','available');else updateText('暂时无法检查更新，点此重试','error');if(manual)console.warn('[Observer] Update check failed',lastError);return null;})();try{return await checkPromise;}finally{checkPromise=null;}}
 async function updateExtension(){if(updating)return;if(updateState==='updated')return location.reload();if(updateState!=='available'){await checkUpdate(true);if(updateState!=='available')return;}if(transports.size||nativeBusy()){updateText('请等当前生成结束，再点检查更新','error');return;}updating=true;updateText('正在通过安装源更新…','checking');const folder=decodeURIComponent(new URL('.',import.meta.url).pathname.split('/').filter(Boolean).at(-1));try{const {extensionTypes}=await import('/scripts/extensions.js');const global=extensionTypes?.['third-party/'+folder]==='global';const body=JSON.stringify({extensionName:folder,global});const versionResponse=await fetch('/api/extensions/version',{method:'POST',headers:context().getRequestHeaders(),body});if(!versionResponse.ok)throw new Error('无法读取仓库状态');const versionInfo=await versionResponse.json();if(!versionInfo.currentCommitHash){updateText('当前为压缩包安装，请用仓库链接重装','error');return;}const response=await fetch('/api/extensions/update',{method:'POST',headers:context().getRequestHeaders(),body});if(!response.ok)throw new Error('更新失败');await response.json();updateText('代码已拉取完成，点此刷新页面','updated');}catch(error){console.error('[Observer] Update failed',error);updateText('更新失败；可复制国内镜像安装链接','error');}finally{updating=false;}}
 async function copyMirror(){const button=setting.querySelector('[data-mirror]');try{await navigator.clipboard.writeText(MIRROR_REPOSITORY);button.textContent='镜像链接已复制';setTimeout(()=>{button.textContent='复制国内镜像安装链接';},2500);}catch{button.textContent='点击查看国内镜像地址';const link=document.createElement('a');link.href=MIRROR_REPOSITORY;link.textContent=MIRROR_REPOSITORY;link.target='_blank';link.rel='noopener noreferrer';setting.querySelector('.observer-setting-buttons').append(link);}}
 api.checkUpdate=()=>checkUpdate(true);api.applyUpdate=updateExtension;api.updateInfo={text:'正在检查更新…',state:'checking'};
 setting.querySelector('[data-master]').checked=prefs.enabled!==false;setting.querySelector('[data-master]').addEventListener('change',e=>{prefUpdate({enabled:e.target.checked});publish('preferences');if(!prefs.enabled){api.abort();close();}});setting.querySelector('[data-open]').addEventListener('click',()=>open());setting.querySelector('[data-settings]').addEventListener('click',()=>open('settings'));setting.querySelector('[data-update]').addEventListener('click',()=>checkUpdate(true));setting.querySelector('[data-update-status]').addEventListener('click',updateExtension);setting.querySelector('[data-mirror]').addEventListener('click',copyMirror);document.querySelector('#extensions_settings')?.append(setting);publish();sync();restore();mounts();setTimeout(()=>checkUpdate(false),1800);setInterval(()=>checkUpdate(false),6*60*60*1000);
}
if(context()?.eventSource)init().catch(e=>console.error('[Observer]',e.message));else document.addEventListener('DOMContentLoaded',()=>init().catch(e=>console.error('[Observer]',e.message)),{once:true});
