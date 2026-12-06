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
})();
