(() => {
  'use strict';
  function create({root,viewport,list,makeCard,allowed,motion}) {
    const media=matchMedia('(prefers-reduced-motion: reduce)'),holds=new Set();
    const SIZE=6,REVEAL=780,DWELL=2000,RESUME=2500,INTERVAL=3000;
    let items=[],arrivals=[],head=0,revealIndex=0,ready=false,moving=false,target=0,steps=0;
    let revealTimer=0,loopTimer=0,settleTimer=0,idleTimer=0,frame=0,started=0;
    const active=()=>!root.hidden&&allowed();
    const auto=()=>active()&&ready&&items.length>=3&&motion()&&!media.matches&&!document.hidden&&!holds.size;
    const metrics=()=>{const first=list.firstElementChild;const h=first?.offsetHeight||54,gap=parseFloat(getComputedStyle(list).rowGap)||7;return {h,gap,stride:h+gap,base:(first?.offsetTop||4)+h*.58};};
    function stopMoving(){clearTimeout(settleTimer);settleTimer=0;if(moving){const top=viewport.scrollTop;moving=false;viewport.scrollTo({top,behavior:'instant'});} }
    function stopLoop(){clearTimeout(loopTimer);loopTimer=0;}
    function paint(){
      frame=0;if(root.hidden)return;const top=viewport.scrollTop,bottom=top+viewport.clientHeight;
      for(const slot of list.children){
        const start=slot.offsetTop,height=slot.offsetHeight,seenTop=Math.max(0,top-start),seenBottom=Math.min(height,bottom-start);
        const visible=Math.max(0,seenBottom-seenTop),card=slot.firstElementChild,edge=visible<height-1;
        card.classList.toggle('edge-peek',edge);card.classList.toggle('is-outside',visible<5);
        if(edge)card.style.setProperty('--peek-y',(seenTop+Math.max(0,(visible-22)/2))+'px');
      }
    }
    function requestPaint(){if(!frame)frame=requestAnimationFrame(paint);}
    function slotFor(comment){const slot=document.createElement('div');slot.className='float-slot';slot.append(makeCard(comment));return slot;}
    function fill(slot,comment){slot.replaceChildren(makeCard(comment));}
    function markLatest(){const cards=[...list.children].map(s=>s.firstElementChild);const matches=cards.filter(c=>c.dataset.commentId===items.at(-1)?.id);const chosen=matches.find(c=>[1,2].includes(cards.indexOf(c)))||matches.find(c=>cards.indexOf(c)<4)||matches[0];for(const card of cards)card.classList.toggle('is-latest',card===chosen);}
    function layout(reset=true){
      if(!active()||!list.children.length)return;const {h,gap}=metrics(),count=list.children.length;
      if(count>=4){viewport.classList.add('sliced');viewport.style.height=(h*2.84+gap*3)+'px';
        if(reset){const first=list.children[ready?0:Math.max(0,count-4)];viewport.scrollTo({top:first.offsetTop+h*.58,behavior:'instant'});}
      }else{viewport.classList.remove('sliced');viewport.style.height=(count*h+Math.max(0,count-1)*gap+8)+'px';if(reset)viewport.scrollTo({top:0,behavior:'instant'});}
      paint();
    }
    function recycle(){const first=list.firstElementChild;list.append(first);head=(head+1)%items.length;fill(first,items[(head+SIZE-1)%items.length]);markLatest();}
    function schedule(delay=INTERVAL){
      stopLoop();if(!auto()){if(ready)root.dataset.phase=holds.size||document.hidden?'paused':'static';return;}
      root.dataset.phase=steps?'cycling':'dwell';loopTimer=setTimeout(step,delay);
    }
    function finish(){
      if(!moving)return;clearTimeout(settleTimer);settleTimer=0;moving=false;
      const {stride}=metrics();recycle();viewport.scrollTo({top:Math.max(0,target-stride),behavior:'instant'});
      steps++;root.dataset.steps=String(steps);paint();schedule(Math.max(0,INTERVAL-(performance.now()-started)));
    }
    function step(){
      loopTimer=0;if(!auto()){schedule();return;}const {base,stride}=metrics();
      // Rebase a manually scrolled ring without rebuilding or growing its DOM.
      let top=viewport.scrollTop;while(top>=base+stride-1){recycle();top-=stride;}
      viewport.scrollTo({top,behavior:'instant'});target=base+stride;moving=true;started=performance.now();root.dataset.phase='cycling';
      viewport.scrollTo({top:target,behavior:'smooth'});
      settleTimer=setTimeout(()=>{if(moving){viewport.scrollTo({top:target,behavior:'instant'});finish();}},650);
    }
    function pause(reason){holds.add(reason);stopLoop();stopMoving();if(ready)root.dataset.phase='paused';root.dataset.paused=[...holds].join(' ');}
    function resume(reason,delay=RESUME){holds.delete(reason);root.dataset.paused=[...holds].join(' ');if(!holds.size&&ready)schedule(delay);}
    function manual(){if(!active())return;pause('manual');clearTimeout(idleTimer);idleTimer=setTimeout(()=>{idleTimer=0;resume('manual',0);},RESUME);}
    function complete(){
      revealTimer=0;if(!active())return;ready=true;
      if(items.length>=3){head=Math.max(0,items.length-4);list.replaceChildren(...Array.from({length:SIZE},(_,i)=>slotFor(items[(head+i)%items.length])));markLatest();}
      layout();schedule(DWELL);
    }
    function reveal(){
      revealTimer=0;if(!active())return;const slot=slotFor(arrivals[revealIndex++]);list.append(slot);
      if(list.children.length>SIZE)list.firstElementChild.remove();markLatest();layout();
      if(revealIndex<arrivals.length)revealTimer=setTimeout(reveal,motion()&&!media.matches?REVEAL:0);else complete();
    }
    function hide(){
      clearTimeout(revealTimer);revealTimer=0;stopLoop();stopMoving();clearTimeout(idleTimer);idleTimer=0;
      if(frame)cancelAnimationFrame(frame);frame=0;ready=false;holds.clear();root.dataset.paused='';root.dataset.phase='hidden';root.hidden=true;
    }
    function start(comments,pool=comments){
      hide();arrivals=comments.slice();items=pool.slice();if(!arrivals.length||!items.length||!allowed())return;head=0;revealIndex=0;steps=0;root.dataset.steps='0';list.replaceChildren();root.hidden=false;root.dataset.phase='arriving';
      if(root.matches(':hover')&&matchMedia('(hover:hover)').matches)holds.add('hover');
      if(root.contains(document.activeElement))holds.add('focus');
      reveal();
    }
    viewport.addEventListener('scroll',requestPaint,{passive:true});
    viewport.addEventListener('scrollend',()=>{if(moving&&Math.abs(viewport.scrollTop-target)<2)finish();});
    root.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pause('hover');});
    root.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')resume('hover');});
    root.addEventListener('wheel',manual,{passive:true});
    root.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')pause('touch');});
    const endTouch=e=>{if(e.pointerType!=='mouse'&&holds.has('touch'))resume('touch');};
    window.addEventListener('pointerup',endTouch,{passive:true});window.addEventListener('pointercancel',endTouch,{passive:true});
    root.addEventListener('focusin',()=>pause('focus'));root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))resume('focus');});
    viewport.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))manual();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('background');else resume('background');});
    const dialogs=[...document.querySelectorAll('dialog')];
    const dialogObserver=new MutationObserver(()=>{if(dialogs.some(d=>d.open))pause('dialog');else resume('dialog');});
    for(const dialog of dialogs)dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
    media.addEventListener('change',()=>{stopMoving();schedule(DWELL);});
    new MutationObserver(()=>{if(root.hidden&&root.dataset.phase!=='hidden')hide();}).observe(root,{attributes:true,attributeFilter:['hidden']});
    return Object.freeze({start,hide,layout:()=>{stopMoving();layout();if(ready)schedule(DWELL);},paint});
  }
  window.ObserverFloatCarousel=Object.freeze({create});
})();
