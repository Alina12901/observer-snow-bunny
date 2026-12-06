(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  const paths={
    bunny:'<path d="M7.5 10C5 6 5 2 7 2s3 5 3 7m4 0s1-7 3-7 2 4-.5 8M5 12c-2 1-3 4-2 6s4 4 9 4 8-2 9-4 0-5-2-6c-3-4-11-4-14 0Z"/><path d="M8 15h.01M16 15h.01m-5 2 1 1 1-1m-4 1c1 2 2 2 3 0 1 2 2 2 3 0"/>',
    heart:'<path d="M12 20 3.5 12C-2 6 6 0 12 6c6-6 14 0 8.5 6Z"/>',
    star:'<path d="m12 3 2.6 5.9 6.4.7-4.7 4.4 1.3 6.3-5.6-3.2-5.6 3.2L7.7 14 3 9.6l6.4-.7Z"/>',
    snow:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M20 14l-4 1 1 4M4 14l4 1-1 4M20 10l-4-1 1-4"/>',
    moon:'<path d="M20 14.5A9 9 0 0 1 9.5 4a9 9 0 1 0 10.5 10.5Z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
    battery:'<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4M5 10v4m4-4v4m4-4v4"/>',
    signal:'<path d="M4 17v3m5-7v7m5-12v12m5-17v17"/>',
    book:'<path d="M12 5C8 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-6-1-10 1Zm0 0v15"/>',
    layers:'<path d="m12 3 10 5-10 5L2 8Zm-9 10 9 5 9-5M3 18l9 5 9-5"/>',
    pen:'<path d="m4 16 12-12 4 4L8 20l-5 1Zm10-10 4 4M5 16l3 3"/>',
    refresh:'<path d="M20 7a9 9 0 1 0 1 8M20 3v5h-5"/>',
    up:'<path d="m6 11 6-6 6 6M12 5v15"/>',
    arrow:'<path d="M4 12h16m-5-5 5 5-5 5"/>',
    check:'<path d="m5 12 4 4L19 6"/>'
  };
  const defs=document.querySelector('.icon-defs defs');
  for(const name of ['bunny','signal','mail','heart','battery'])for(const use of document.querySelectorAll('use[href="#i-'+name+'"]'))use.setAttribute('href','#snow-'+name);
  for(const [name,content] of Object.entries(paths)){const symbol=document.createElementNS(NS,'symbol');symbol.id='snow-'+name;symbol.setAttribute('viewBox','0 0 24 24');symbol.innerHTML=content;defs.append(symbol);}
  function icon(name,cls='snow-icon'){const svg=document.createElementNS(NS,'svg');svg.setAttribute('class',cls);svg.setAttribute('aria-hidden','true');const use=document.createElementNS(NS,'use');use.setAttribute('href','#snow-'+name);svg.append(use);return svg;}
  const assetUrls={'bunny-reading':'assets/bunny-reading.png','bunny-avatar':'assets/bunny-avatar.png','bunny-letter':'assets/bunny-letter.png','bunny-sleep':'assets/bunny-sleep.png','launcher-head':'assets/launcher-head.png'};
  function image(name,alt='',cls=''){const el=document.createElement('img');el.src=assetUrls[name];el.alt=alt;el.className=cls;el.draggable=false;el.decoding='async';return el;}
  const outfits={mixed:{name:'抱书星星兔',detail:'抱着书，也接得住你的脑洞'},gossip:{name:'吃瓜毛线帽兔',detail:'瓜先抱好，嘴硬现场不迟到'},analyst:{name:'圆眼镜分析兔',detail:'夹板和眼镜，先把证据理清'},bestie:{name:'蝴蝶结爱心兔',detail:'糖和刀都陪你一起接住'},editor:{name:'贝雷帽红笔兔',detail:'带着笔记本，陪你打磨戏眼'},detective:{name:'侦探放大镜兔',detail:'道具、时间和伏笔，都先插个眼'}};
  const readerOutfits={cp:'bestie',detail:'detective',roast:'gossip',eager:'mixed'};
  function variant(id){return Object.hasOwn(outfits,id)?id:'mixed';}
  function sprite(id='mixed',alt=''){const key=variant(id);const el=document.createElement('span');el.className='buddy-sprite sprite-'+key;el.dataset.buddy=key;el.append(SnowRabbitArt.rabbit(key,alt));return el;}
  let activePersona='';
  function setPersona(id,name){const key=variant(id);const host=document.querySelector('.companion-avatar');if(!host)return;host.setAttribute('title',outfits[key].name);if(activePersona===key){host.querySelector('.buddy-sprite')?.setAttribute('aria-label',(name||'搭子')+' · '+outfits[key].name);return;}activePersona=key;host.querySelector('img,.buddy-sprite')?.remove();host.prepend(sprite(key,(name||'搭子')+' · '+outfits[key].name));}
  function setPersonaPreview(id){const note=document.querySelector('#persona-base-note');if(!note)return;let box=document.querySelector('#buddy-outfit-preview');if(!box){box=document.createElement('div');box.id='buddy-outfit-preview';box.className='buddy-outfit-preview';note.before(box);}const key=variant(id);const copy=document.createElement('span');const title=document.createElement('strong');title.textContent=outfits[key].name;const detail=document.createElement('small');detail.textContent=id===key?outfits[key].detail:'自定义搭子沿用抱书兔形象';copy.append(title,detail);box.replaceChildren(sprite(key),copy);}
  const themeButton=document.createElement('button');themeButton.type='button';themeButton.id='snow-theme-toggle';themeButton.className='theme-switch';themeButton.setAttribute('aria-label','切换深夜雪兔和冰蓝原味主题');
  const themeText=document.createElement('span');themeText.id='snow-theme-label';themeButton.append(icon('moon'),themeText);document.querySelector('.header-controls').prepend(themeButton);
  function applyTheme(value,persist=true){const theme=value==='day'?'day':'night';document.documentElement.dataset.snowTheme=theme;themeText.textContent=theme==='night'?'深夜雪兔':'冰蓝原味';themeButton.setAttribute('aria-pressed',String(theme==='day'));themeButton.querySelector('use').setAttribute('href',theme==='night'?'#snow-moon':'#snow-sun');document.querySelector('meta[name=theme-color]').content=theme==='night'?'#181D29':'#E9F2FB';if(persist)try{localStorage.setItem('observer.snow.theme',theme);}catch{};document.dispatchEvent(new Event('snow-theme-change'));}
  let saved=parent.ObserverSnowHost?.prefs().theme||'night';applyTheme(saved,false);themeButton.addEventListener('click',()=>applyTheme(document.documentElement.dataset.snowTheme==='night'?'day':'night'));
  const cover=document.querySelector('.chapter-cover');cover.querySelector('.window-art').remove();cover.append(image('bunny-reading','蓝围巾小兔坐在云上读书','cover-bunny'));
  const caption=document.createElement('div');caption.className='cover-window-caption';caption.append(icon('mail'),document.createTextNode(' A LETTER AFTER MIDNIGHT '),icon('star'));cover.prepend(caption);
  document.querySelector('.chapter-copy .eyebrow').textContent='ONE MORE CHAPTER, WITH YOU';
  document.querySelector('.story-end .end-flower').replaceChildren(icon('snow'));
  const floatButton=document.querySelector('#floating-reader');floatButton.querySelector('svg').replaceWith(image('launcher-head','','floating-bunny'));
  floatButton.querySelector(':scope>span').classList.add('visually-hidden');floatButton.title='点开吐槽 · 拖动换位置';
  function avatar(name,id='mixed'){const key=variant(id);const el=document.createElement('span');el.className='snow-avatar avatar-'+key;el.append(sprite(key,name+' · '+outfits[key].name));return el;}
  const avatarRoots=new WeakSet();
  const avatarViews=new WeakMap();
  function viewportAvatar(root){
    const view=avatarViews.get(root);if(!view)return;const entries=view.entries,bounds=root.getBoundingClientRect(),top=bounds.top+2;
    let first=null,offset='';
    if(root.clientHeight){let low=0,high=entries.length;while(low<high){const mid=(low+high)>>>1;if(entries[mid].getBoundingClientRect().bottom<=top+8)low=mid+1;else high=mid;}const candidate=entries[low];if(candidate){const rect=candidate.getBoundingClientRect();if(rect.top<bounds.bottom-8&&(candidate.classList.contains('continued')||rect.top<top)){first=candidate;offset=Math.max(0,Math.min(rect.height-24,top-rect.top))+'px';}}}
    if(view.active!==first){if(view.active){view.active.classList.remove('viewport-avatar');view.active.style.removeProperty('--viewport-avatar-top');}if(first)first.classList.add('viewport-avatar');view.active=first;view.offset='';}
    if(first&&view.offset!==offset){first.style.setProperty('--viewport-avatar-top',offset);view.offset=offset;}
  }
  function groupMessages(root,messages){
    const entries=[...root.querySelectorAll('.message')];const byId=new Map(messages.map(m=>[m.id,m]));
    const view=avatarViews.get(root)||{active:null,offset:''};view.entries=entries.filter(el=>el.classList.contains('assistant'));avatarViews.set(root,view);
    entries.forEach((el,i)=>{const msg=byId.get(el.dataset.message);if(!msg)return;const previous=byId.get(entries[i-1]?.dataset.message),next=byId.get(entries[i+1]?.dataset.message);const same=(a,b)=>a&&b&&a.role===b.role&&a.role!=='notice'&&(a.name||'')===(b.name||'')&&(!a.replyGroup||!b.replyGroup||a.replyGroup===b.replyGroup);
      const start=!same(previous,msg)||Boolean(msg.label);const end=!same(msg,next)||Boolean(next?.label);el.classList.toggle('group-start',start);el.classList.toggle('group-end',end);el.classList.toggle('continued',!start);
    });
    if(!avatarRoots.has(root)){avatarRoots.add(root);let frame=0;const update=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;viewportAvatar(root);});};root.addEventListener('scroll',update,{passive:true});new ResizeObserver(update).observe(root);}
    viewportAvatar(root);
  }
  const replacements=[['.update-orbit','snow'],['.chat-intro>span','moon'],['.brand-mark','bunny'],['.note-icon','book'],['.end-flower','snow'],['.model-entry-icon','layers'],['.small-leaf','snow']];
  function nodes(root,selector){return [...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll(selector)];}
  function decorate(root=document){
    for(const [selector,name] of replacements){for(const el of nodes(root,selector)){if(el.dataset.snowDecorated)continue;el.replaceChildren(icon(name));el.dataset.snowDecorated='yes';}}
    for(const el of nodes(root,'.persona-symbol')){if(el.dataset.snowDecorated)continue;const id=el.closest('[data-persona]')?.dataset.persona;el.replaceChildren(sprite(id));el.dataset.snowDecorated='yes';}
    for(const el of nodes(root,'.reader-avatar')){if(el.dataset.snowDecorated)continue;const card=el.closest('.comment-card');const type=Object.keys(readerOutfits).find(id=>card?.classList.contains('reader-'+id));el.replaceChildren(sprite(readerOutfits[type]));el.dataset.snowDecorated='yes';}
    for(const el of nodes(root,'.route-card-title>span')){if(el.dataset.snowDecorated)continue;const key=el.closest('[data-route-key]')?.dataset.routeKey||'';const [kind,id]=key.split(':');el.replaceChildren(sprite(kind==='reader'?readerOutfits[id]:id));el.dataset.snowDecorated='yes';}
    for(const el of nodes(root,'.sheet-heading')){if(el.dataset.snowDecorated)continue;const ornaments=document.createElement('span');ornaments.className='sheet-pixel-ornaments';ornaments.setAttribute('aria-hidden','true');ornaments.append(icon('mail'),icon('heart'),icon('battery'));el.prepend(ornaments);el.dataset.snowDecorated='yes';}
    const symbolMap={'✦':'star','✳':'snow','♡':'heart','♥':'heart','◇':'snow','⌁':'star','▤':'layers','✎':'pen','↳':'arrow','↻':'refresh','＋':'star','↗':'arrow','✓':'check','＋':'star'};
    for(const el of nodes(root,'button')){const node=el.firstChild;if(!node||node.nodeType!==Node.TEXT_NODE)continue;const match=node.textContent.trimStart()[0];if(symbolMap[match]){node.textContent=node.textContent.replace(match,'').trimStart();el.prepend(icon(symbolMap[match]));el.classList.add('has-snow-icon');}}
  }
  const pendingRoots=new Set();let pendingFrame=0;
  const observer=new MutationObserver(records=>{for(const rec of records)for(const node of rec.addedNodes){const root=node.nodeType===1?node:node.parentElement;if(!root||!root.isConnected||root.closest?.('svg'))continue;pendingRoots.add(root);}if(pendingFrame||!pendingRoots.size)return;pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;const roots=[...pendingRoots];pendingRoots.clear();for(const root of roots)if(root.isConnected&&!roots.some(other=>other!==root&&other.contains(root)))decorate(root);});});observer.observe(document.body,{childList:true,subtree:true});decorate();
  window.SnowBunnyUI=Object.freeze({icon,image,avatar,sprite,setPersona,setPersonaPreview,groupMessages,applyTheme,decorate});
})();
