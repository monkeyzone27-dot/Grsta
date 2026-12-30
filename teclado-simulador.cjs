// Simulador do teclado do iPhone para o Chromium em modo celular. Usado por teclado-test.cjs.
// Imita o que o Safari faz e o Chromium não: o teclado cobre a página sem mudar a altura dela; ao
// tocar em um campo, o Safari empurra a tela inteira para centralizá-lo; e a página só é avisada no fim da animação.
// Não é um iPhone: velocidade real, barra de sugestões e o desenho do cursor só aparecem no aparelho.
'use strict';
function install({keyboard=336,ms=250,hardware=false}={}){
 const H=()=>window.innerHeight,vv=new EventTarget();let height=null,offset=0;
 Object.defineProperties(vv,{height:{configurable:true,get:()=>height??H()},offsetTop:{get:()=>offset},offsetLeft:{get:()=>0},pageTop:{get:()=>offset+scrollY},scale:{value:1,writable:true},width:{get:()=>innerWidth}});
 Object.defineProperty(window,'visualViewport',{value:vv});
 const types=el=>!!el&&!el.readOnly&&!el.disabled&&(el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&!/^(date|month|file|checkbox|radio|hidden|button|submit)$/.test(el.type));
 const sim=window.sim={now:0,open:false,frames:[],recording:false,size:keyboard,keyboards:0,pans:0,vv};
 let run=0;
 const ease=t=>1-Math.pow(1-t,3);
 function animate(to,panTo,done){
  const id=++run,from=sim.now,panFrom=offset,start=performance.now();
  (function frame(){
   if(id!==run)return;
   const t=Math.min(1,(performance.now()-start)/ms),k=ease(t);
   sim.now=from+(to-from)*k;const next=Math.round(panFrom+(panTo-panFrom)*k);
   if(next!==offset){offset=next;vv.dispatchEvent(new Event('scroll'));}
   if(t<1)requestAnimationFrame(frame);else done();
  })();
 }
 // No iPhone, o foco vindo do toque centraliza o campo mesmo que ele já esteja à vista. Só preventScroll evita.
 let quiet=false;const focus=HTMLElement.prototype.focus;
 HTMLElement.prototype.focus=function(o){const was=quiet;quiet=Boolean(o?.preventScroll);try{return focus.call(this,o);}finally{quiet=was;}};
 function reveal(el,kb){
  if(quiet)return offset;
  const r=el.getBoundingClientRect(),to=Math.max(0,Math.min(kb,Math.round((r.top+r.bottom)/2-(H()-kb)/2)));
  if(to!==offset)sim.pans++;return to;
 }
 document.addEventListener('focusin',e=>{
  if(!types(e.target)||hardware)return;
  const el=e.target;if(!sim.open){sim.open=true;sim.keyboards++;}
  const pan=reveal(el,sim.size);animate(sim.size,pan,()=>{height=H()-sim.size;vv.dispatchEvent(new Event('resize'));});
 },true);
 const lower=()=>{if(sim.open&&!types(document.activeElement)){sim.open=false;animate(0,0,()=>{height=null;vv.dispatchEvent(new Event('resize'));});}};
 document.addEventListener('focusout',()=>setTimeout(lower,0),true);
 // Um campo removido da página também baixa o teclado, sem avisar com focusout.
 (function watch(){
  lower();
  if(sim.recording){
   const d=document.querySelector('#dialog'),el=document.activeElement,room=H()-sim.now,f={t:performance.now(),kb:sim.now,offset};
   if(d?.open){const r=d.getBoundingClientRect(),head=d.querySelector('.dialog-head').getBoundingClientRect();f.head=head.top-offset;f.gap=Math.max(0,Math.round(room-(r.bottom-offset)))+Math.max(0,Math.round(r.top-offset));f.dialog=Math.round(r.height);const s=d.querySelector('.sale-scroll')||d.querySelector('#dialog-body');f.scroll=s.scrollTop;const foot=d.querySelector('.sale-checkout');f.foot=foot?Math.round(foot.getBoundingClientRect().top):null;}
   if(types(el)){const r=el.getBoundingClientRect();f.y=r.top-offset;f.bottom=r.bottom-offset;f.hidden=f.y<-1||f.bottom>room+1;}
   sim.frames.push(f);
  }
  requestAnimationFrame(watch);
 })();
 sim.record=()=>{sim.frames=[];sim.pans=0;sim.recording=true;};
 sim.report=()=>{
  sim.recording=false;const fs=sim.frames,out={frames:fs.length,pans:sim.pans,gap:0,headOff:0,resizes:0,jumps:0,hiddenAtEnd:!!fs.at(-1)?.hidden,maxFrame:0};
  fs.forEach((f,i)=>{const p=fs[i-1];out.gap=Math.max(out.gap,f.gap||0);if(f.head<-1)out.headOff++;if(!p)return;out.maxFrame=Math.max(out.maxFrame,Math.round(f.t-p.t));if(p.dialog!==undefined&&f.dialog!==undefined&&p.dialog!==f.dialog)out.resizes++;if(p.y!==undefined&&f.y!==undefined&&Math.abs(f.y-p.y)>24)out.jumps++;});
  return out;
 };
}
module.exports={install};
