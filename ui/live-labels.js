(() => {
 const $=s=>document.querySelector(s);
 document.title='Observer · 雪兔追更室';
 const update=document.createElement('button');update.id='observer-inline-update';update.className='observer-inline-update';update.type='button';update.hidden=true;$('.app-header').prepend(update);
 const renderUpdate=info=>{if(!info)return;update.hidden=!['available','updated','checking'].includes(info.state);update.textContent=info.text;update.disabled=info.state==='checking';update.classList.toggle('available',info.state==='available');};
 window.addEventListener('observer-update',e=>renderUpdate(e.detail));renderUpdate(parent.ObserverSnowHost.updateInfo);
 update.addEventListener('click',()=>parent.ObserverSnowHost.applyUpdate());
 $('#guide-dialog h2').textContent='在故事外，陪你聊一会儿。';
 $('#private-stream-setting')?.closest('label')?.remove();
 // The streaming demo field is inserted later by app.js; keep its input for compatibility but hide it.
 const observer=new MutationObserver(()=>{const row=$('#private-stream-setting')?.closest('label');if(row){row.hidden=true;observer.disconnect();}});observer.observe(document.body,{subtree:true,childList:true});
 document.addEventListener('snow-theme-change',()=>parent.ObserverSnowHost.updatePrefs({theme:document.documentElement.dataset.snowTheme}));
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))parent.ObserverSnowHost.close();});
 const forehead=document.createElement('div');forehead.className='phone-forehead';forehead.append(SnowBunnyUI.icon('signal'),document.createTextNode('SNOW BUNNY'));
 const earpiece=document.createElement('span');earpiece.className='earpiece';forehead.append(earpiece);const heart=SnowBunnyUI.icon('heart');heart.classList.add('forehead-heart');forehead.append(heart,SnowBunnyUI.icon('battery'),update);document.body.prepend(forehead);
 const header=$('.reader-header'),tools=document.createElement('div');tools.className='phone-tools';
 const status=document.createElement('section');status.id='generation-status';status.className='generation-status';status.hidden=true;status.setAttribute('aria-live','polite');header.after(status);
 const follow=document.createElement('button');follow.id='follow-status';follow.className='follow-status';follow.type='button';follow.dataset.action='enable-auto-follow';status.after(follow);
 const summarize=document.createElement('button');summarize.type='button';summarize.id='refresh-summary';summarize.dataset.action='refresh-summary';summarize.textContent='更新小记';$('#notes-dialog .sheet-footer').prepend(summarize);
 function tool(title,icon,action){const b=document.createElement('button');b.type='button';b.title=title;b.setAttribute('aria-label',title);b.dataset.action=action;b.append(SnowBunnyUI.icon(icon));return b;}
 tools.append(tool('本篇小记','book','notes'),tool('房间、存储与设置','layers','phone-tools'),$('#snow-theme-toggle'));header.append(tools);
 header.querySelector('.companion-avatar').dataset.action='buddy-menu';header.querySelector('.persona-button').dataset.action='buddy-menu';header.querySelector('.companion-avatar').setAttribute('aria-label','切换私聊搭子');
 header.querySelector(':scope>[data-action=settings]')?.setAttribute('hidden','');
 const floor=document.createElement('span');floor.id='phone-floor';floor.className='mini-floor';floor.textContent='未读';$('#companion-name').after(floor);
 const keys=document.createElement('nav');keys.className='phone-keys';keys.setAttribute('aria-label','掌心手机按键');
 const home=document.createElement('button');home.id='phone-home';home.type='button';home.dataset.action='minimize';home.setAttribute('aria-label','Home，收起小手机');const homeIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');homeIcon.setAttribute('viewBox','0 0 24 24');homeIcon.innerHTML='<rect x="6" y="6" width="12" height="12" rx="3"/>';home.append(homeIcon);
 $('#tab-private').textContent='私聊';$('#tab-comments').firstChild.textContent='吐槽 ';keys.append($('#tab-private'),home,$('#tab-comments'));$('#reader-pane').append(keys);
 const comments=$('#comments-view');comments.prepend($('.reader-tags'));comments.prepend($('.comment-filters'));
 const inputWrap=document.createElement('div');inputWrap.className='input-text-wrap';$('#chat-input').before(inputWrap);inputWrap.append($('#chat-input'));$('#chat-input').placeholder='和搭子说点什么...';$('#chat-input').rows=1;
 const rhythm=$('#private-rhythm-template').content.querySelector('.switch-row small');rhythm.textContent='停手 1.2 秒后合并请求，也可以点“立刻发”';
 function dialog(id,title){const d=document.createElement('dialog');d.id=id;d.className='sheet mini-sheet';const head=document.createElement('div');head.className='sheet-heading';const h=document.createElement('h2');h.textContent=title;const x=document.createElement('button');x.className='close-button';x.type='button';x.textContent='×';x.dataset.close='';x.setAttribute('aria-label','关闭'+title);head.append(h,x);const body=document.createElement('div');body.className='sheet-body';d.append(head,body);document.body.append(d);return {d,body};}
 const buddyMenu=dialog('mini-buddies','切换私聊搭子');const list=document.createElement('div');list.className='mini-buddy-list';buddyMenu.body.append(list);const edit=tool('编辑搭子人设','pen','personas');edit.textContent='编辑人设 / 新建搭子';edit.className='text-button';edit.addEventListener('click',()=>buddyMenu.d.close());buddyMenu.body.append(edit);
 const toolbox=dialog('phone-tools-dialog','小手机工具');const grid=document.createElement('div');grid.className='mini-tool-list';
 for(const [title,action] of [['房间与重命名','stories'],['内存与备份','storage'],['追更与用量','settings'],['API 与搭子分配','model-settings'],['重播已有飘泡','replay-floats'],['编辑搭子人设','personas'],['暂停或恢复飘泡','toggle-ambient'],['怎么使用','guide']]){const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.action=action;b.addEventListener('click',()=>toolbox.d.close());grid.append(b);}toolbox.body.append(grid);
 window.MiniPhoneUI=Object.freeze({tools(){toolbox.d.showModal();},buddies(choices,current,onSelect){list.replaceChildren();for(const p of choices){const b=document.createElement('button');b.type='button';b.className='mini-buddy-choice';b.dataset.buddyChoice=p.id;b.setAttribute('aria-pressed',String(p.id===current));const copy=document.createElement('span');const strong=document.createElement('strong');strong.textContent=p.name;const small=document.createElement('small');small.textContent=p.title;copy.append(strong,small);const status=document.createElement('small');status.textContent=p.id===current?'正在聊':'切换';b.append(SnowBunnyUI.sprite(p.id),copy,status);b.addEventListener('click',()=>{onSelect(p.id);buddyMenu.d.close();});list.append(b);}buddyMenu.d.showModal();}});
})();
