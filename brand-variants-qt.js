JSON.stringify((()=>{
 const f=document.querySelector('#app'),w=f.contentWindow,d=f.contentDocument,q=s=>d.querySelector(s),qa=s=>[...d.querySelectorAll(s)],rect=e=>e.getBoundingClientRect(),css=e=>w.getComputedStyle(e);
 const states=[],failures=[];
 const route=path=>{w.location.hash='#'+path;w.dispatchEvent(new w.Event('hashchange'));};
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[800,800],[1280,800]]){
 f.style.width=width+'px'; f.style.height=height+'px'; rect(f); route('stock');
 qa('details').forEach(e=>e.open=true);
 let rows=qa('.stock-rows').find(x=>x.children.length>=4); if(!rows){failures.push({width,error:'Grupo sem variantes suficientes'});continue}
 let cards=[...rows.children].map(e=>{let r=rect(e),c=css(e);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right,bg:c.backgroundColor,border:c.borderTopWidth+' '+c.borderTopColor,radius:c.borderRadius,overflow:e.scrollWidth-e.clientWidth,controls:[...e.querySelectorAll('button')].map(b=>({label:b.textContent,rect:[rect(b).width,rect(b).height],overflow:b.scrollWidth-b.clientWidth}))}});
 let gaps=cards.slice(1).map((c,i)=>Math.round(c.top-cards[i].bottom));if(gaps.some(g=>g<5))failures.push({width,error:'Gap entre variantes insuficiente',gaps});if(cards.some(c=>c.radius==='0px'||parseFloat(c.border)===0||c.overflow>2))failures.push({width,error:'Cartão sem borda/raio ou com overflow'});
 if(width<800&&cards.some(c=>c.controls.some(b=>b.rect[0]<43||b.rect[1]<43||b.overflow>2)))failures.push({width,error:'Controle de toque pequeno ou texto cortado'});
 const mark=q(width>=800?'.brand-mark':'.mobile-mark'),img=mark.querySelector('img');if(!img)failures.push({width,error:'Logo ausente'});
 states.push({width,height,count:cards.length,gaps,cards,logo:img?{mark:[rect(mark).width,rect(mark).height],image:[rect(img).width,rect(img).height],src:img.getAttribute('src').slice(0,40),complete:img.complete,natural:[img.naturalWidth,img.naturalHeight],fit:css(img).objectFit}:null,scrollWidth:d.documentElement.scrollWidth});
 }
 return {states,failures,errors:w.__errors};
})())
