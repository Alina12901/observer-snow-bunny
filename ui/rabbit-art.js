(() => {
 const colors={mixed:'#829ed6',bestie:'#d58eae',gossip:'#7bb6a7',analyst:'#9dabe2',editor:'#cd9a9c',detective:'#c5b07a'};
 const ns='http://www.w3.org/2000/svg';
 function rabbit(id='mixed',label=''){
  const scarf=colors[id]||colors.mixed,svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 32 36');svg.setAttribute('class','pixel-rabbit');svg.setAttribute('shape-rendering','crispEdges');
  if(label){svg.setAttribute('role','img');svg.setAttribute('aria-label',label);}else svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<path fill="#35466c" d="M6 1h5v3h2v11h6V4h2V1h5v3h2v14h2v12h-3v5H5v-5H2V18h2V4h2z"/><path fill="#e7effb" d="M7 3h3v3h1v12h10V6h1V3h3v15h3v11h-3v4H7v-4H4V18h3z"/><path fill="#edb5d1" d="M8 6h2v10H8zm14 0h2v10h-2z"/><path fill="#34456d" d="M9 21h2v3H9zm12 0h2v3h-2zm-7 4h4v2h-4z"/><path fill="#e8b7d0" d="M6 25h4v2H6zm16 0h4v2h-4z"/><path fill="'+scarf+'" d="M5 29h22v4H5zm16 3h5v4h-5z"/><path fill="#f5f8ff" d="M10 33h10v2H10z"/>';
  if(id==='analyst')svg.innerHTML+='<path fill="none" stroke="#6f84b2" stroke-width=".8" d="M7 20h6v5H7zm12 0h6v5h-6zm-6 2h6"/>';
  if(id==='bestie')svg.innerHTML+='<path fill="#d58eae" d="M22 13h3v2h3v3h-3v-1h-3z"/>';
  if(id==='gossip')svg.innerHTML+='<path fill="#7bb6a7" d="M3 17h7v2H3z"/>';
  if(id==='detective')svg.innerHTML+='<path fill="#b7a779" d="M13 12h8v2h5v3H11v-3h2z"/>';
  if(id==='editor')svg.innerHTML+='<path fill="#b38eaf" d="M10 13h12v2h4v3H8v-3h2z"/>';
  return svg;
 }
 window.SnowRabbitArt=Object.freeze({rabbit,colors});
})();
