JSON.stringify((()=>{
 const frame=document.getElementById('app'),w=frame.contentWindow,d=w.document;
 const rect=e=>e.getBoundingClientRect(),q=s=>d.querySelector(s);
 const failures=[],states=[];
 const result=()=>{
   const data=w.Core.load();
   if(data.entries.length<2){let n=w.Core.saveEntry(data,{date:w.Core.today(),type:'income',description:'Receita adicional teste longo',category:'Teste',amount:123456789});w.Core.save(n);w.dispatchEvent(new w.StorageEvent('storage',{key:w.Core.KEY}));}
 };
 result();
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[667,375],[1280,800]]){
  frame.style.width=width+'px';frame.style.height=height+'px';d.documentElement.offsetHeight;
  for(const [route,parent,selector] of [['clients','#client-results','.client-card'],['finance','#finance-results','.finance-card']]){
   try{
    w.location.hash='#'+route;w.dispatchEvent(new w.HashChangeEvent('hashchange'));d.documentElement.offsetHeight;
    const list=q(parent+' > .screen-list'),cards=[...list.querySelectorAll(selector)];
    if(cards.length<2)throw Error('Fixture requer pelo menos dois cartões');
    const gaps=cards.slice(1).map((c,i)=>Math.round(rect(c).top-rect(cards[i]).bottom));
    const styles=cards.map(c=>w.getComputedStyle(c));
    if(gaps.some(g=>g<9))throw Error('Espaçamento insuficiente: '+gaps.join(','));
    if(styles.some(s=>parseFloat(s.borderTopWidth)<1||parseFloat(s.borderBottomWidth)<1||parseFloat(s.borderRadius)<10||s.backgroundColor==='rgba(0, 0, 0, 0)'))throw Error('Cartão sem contorno, fundo ou raio');
    if(cards.some(c=>c.scrollWidth>c.clientWidth+2||rect(c).right>width+1||rect(c).left<0))throw Error('Overflow de cartão');
    if(d.documentElement.scrollWidth>width+2)throw Error('Overflow de página');
    for(const c of cards)for(const b of c.querySelectorAll('button'))if(rect(b).height<43)throw Error('Alvo de toque pequeno');
    states.push({width,height,route,count:cards.length,gaps,border:styles[0].borderTopWidth,radius:styles[0].borderRadius,background:styles[0].backgroundColor});
   }catch(e){failures.push({width,height,route,error:e.message});}
  }
 }
 return {engine:w.navigator.userAgent,states,failures,errors:w.__errors};
})())
