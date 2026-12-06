(() => {
  'use strict';
  const button=document.querySelector('#floating-reader'),stream=document.querySelector('#float-stream');
  const key='observer.snow.launcher-position';let saved=null,drag=null,suppressClick=false,frame=0;
  try{const p=JSON.parse(localStorage.getItem(key));if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))saved={x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};}catch{}
  function limits(){const v=window.visualViewport;const left=(v?.offsetLeft||0)+12,top=(v?.offsetTop||0)+12;const width=v?.width||innerWidth,height=v?.height||innerHeight;const tabs=document.querySelector('.mobile-tabs');const rect=tabs?.getBoundingClientRect();const bottom=rect&&getComputedStyle(tabs).display!=='none'?Math.min(top+height-24,rect.top-12):top+height-24;return {left,top,right:Math.max(left,left+width-24-button.offsetWidth),bottom:Math.max(top,bottom-button.offsetHeight)};}
  function anchor(){if(stream.hidden)return;const box=limits(),r=button.getBoundingClientRect(),width=Math.min(214,(window.visualViewport?.width||innerWidth)-24);stream.style.width=width+'px';stream.style.right='auto';stream.style.bottom='auto';const h=stream.getBoundingClientRect().height;stream.style.left=Math.max(box.left,Math.min(r.left+r.width-width+6,box.right+button.offsetWidth-width+6))+'px';const above=r.top-h-6,below=r.bottom+10;const down=above<box.top&&below+h<box.bottom+button.offsetHeight;stream.dataset.anchor=down?'below':'above';stream.style.top=Math.max(box.top,Math.min(down?below:above,box.bottom+button.offsetHeight-h))+'px';}
  function place(x,y){const box=limits();x=Math.max(box.left,Math.min(box.right,x));y=Math.max(box.top,Math.min(box.bottom,y));button.style.left=x+'px';button.style.top=y+'px';button.style.right='auto';button.style.bottom='auto';anchor();return {x,y,box};}
  function restore(){const b=limits();place(saved?b.left+saved.x*(b.right-b.left):b.right,saved?b.top+saved.y*(b.bottom-b.top):b.bottom-14);}
  function remember(p){saved={x:(p.x-p.box.left)/Math.max(1,p.box.right-p.box.left),y:(p.y-p.box.top)/Math.max(1,p.box.bottom-p.box.top)};try{localStorage.setItem(key,JSON.stringify(saved));}catch{}}
  function resize(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!drag)restore();else anchor();});}
  button.addEventListener('pointerdown',event=>{if(!event.isPrimary||event.button!==0)return;suppressClick=false;const r=button.getBoundingClientRect();drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:r.left,y:r.top,moved:false};button.setPointerCapture(event.pointerId);});
  button.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;if(!drag.moved&&Math.hypot(dx,dy)<6)return;drag.moved=true;button.classList.add('dragging');place(drag.x+dx,drag.y+dy);});
  function release(event){if(!drag||event.pointerId!==drag.id)return;const moved=drag.moved;drag=null;button.classList.remove('dragging');if(moved){suppressClick=true;const r=button.getBoundingClientRect();remember(place(r.left,r.top));}if(button.hasPointerCapture(event.pointerId))button.releasePointerCapture(event.pointerId);}
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
  button.addEventListener('click',event=>{if(!suppressClick||event.detail===0)return;suppressClick=false;event.preventDefault();event.stopImmediatePropagation();},true);
  button.addEventListener('contextmenu',event=>event.preventDefault());
  button.addEventListener('keydown',event=>{const shifts={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};if(event.key==='Home'){event.preventDefault();saved=null;try{localStorage.removeItem(key);}catch{}restore();return;}if(!shifts[event.key])return;event.preventDefault();const r=button.getBoundingClientRect(),[dx,dy]=shifts[event.key];remember(place(r.left+dx,r.top+dy));});
  window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);
  new MutationObserver(resize).observe(button,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(anchor).observe(stream,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(anchor).observe(stream);restore();
})();
