JSON.stringify((()=>{
 const f=document.querySelector('#app'),w=f.contentWindow,d=f.contentDocument;
 const q=s=>d.querySelector(s),qa=s=>Array.from(d.querySelectorAll(s)),db=()=>w.Core.load(),rect=e=>e.getBoundingClientRect(),css=e=>w.getComputedStyle(e);
 const vis=e=>!!e&&!e.closest('[hidden]')&&e.getClientRects().length>0&&rect(e).width>0&&rect(e).height>0;
 const ok=(v,msg)=>{if(!v)throw Error(msg)};
 const close=()=>{if(q('#dialog').open)q('#dialog').close()};
 const go=r=>{close();w.location.hash='#'+r;w.dispatchEvent(new w.Event('hashchange'))};
 const act=(a,id)=>{let b=qa('[data-action="'+a+'"]').find(e=>(id===undefined||e.dataset.id===id)&&vis(e));ok(b,'ação '+a+' não disponível');b.click()};
 const set=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}))};
 const p=db().products.find(p=>p.qty===1),client=db().clients[1];
 const stock=()=>db().products.find(x=>x.id===p.id).qty;
 const results=[],errs=[];
 for(const [width,height] of [[320,568],[390,844],[430,932],[640,400],[1280,800]]){
  f.style.width=width+'px';f.style.height=height+'px';rect(f);
  const stage={viewport:width+'x'+height};
  try {
   go('dashboard');stage.sellButtons=qa('[data-action="new-sale"]').filter(vis).length;ok(stage.sellButtons===1,'painel tem '+stage.sellButtons+' ações Nova venda');
   act('new-sale');ok(!vis(q('#sale-order-shortcut')),'atalho vazio aparece');
   set(q('#sale-product-search'),p.flavor);
   act('pick-sale-product',p.id);ok(vis(q('#sale-order-shortcut')),'atalho do pedido sumiu');ok(/1 unidade/.test(q('#sale-order-count').textContent),'contador do pedido não atualizado');
   stage.total=q('#sale-order-total').textContent;
   ok(stage.total===w.Core.money(p.price),'total do pedido diferente do produto');
   act('view-sale-order');ok(d.activeElement===q('#sale-order-title'),'foco não transferido ao pedido');
   const dr=rect(q('#dialog')),orr=rect(q('#sale-order-title'));
   stage.orderY=orr.top;ok(orr.top>=dr.top&&orr.top<dr.bottom,'pedido não chegou à área visível');
   const pre=JSON.stringify(db());act('qty-plus');ok(vis(q('#dialog-alert')),'erro de estoque não aparece dentro do diálogo');
   const ar=rect(q('#dialog-alert'));stage.alertRect=[ar.left,ar.top,ar.width,ar.height];ok(ar.top>=dr.top&&ar.bottom<=dr.bottom,'alerta fora da área do diálogo');ok(/estoque/i.test(q('#dialog-alert').textContent),'erro incorreto');
   ok(JSON.stringify(db())===pre,'estoque/registro alterado sem confirmar');
   q('#sale-client-picker').open=true;set(q('#sale-client-search'),client.name);act('pick-sale-client',client.id);
   act('pick-payment','Pix');q('#sale-form button[type="submit"]').click();
   const after=db(),s=after.sales[after.sales.length-1];ok(s.clientId===client.id&&s.items[0].productId===p.id,'venda não vinculou cliente/item');
   ok(stock()===0,'venda não baixou unidade');
   const st=w.Core.clientStats(after,client.id);ok(st.units30>=1,'CRM não reconheceu compra');
   stage.receipt=q('#dialog-title').textContent;ok(/registrada/i.test(stage.receipt),'recibo ausente');
   close();go('sales');act('view-sale',s.id);act('cancel-sale',s.id);
   ok(stock()===1,'estorno não devolveu unidade');
   ok(db().sales.find(v=>v.id===s.id).status==='cancelled','status cancelada não salvo');
   go('dashboard');const c=qa('.home-row.is-cancelled').find(e=>e.dataset.id===s.id);ok(vis(c)&&c.querySelector('.pill').textContent==='Cancelada','painel sem estado cancelada');
   ok(c.scrollWidth<=c.clientWidth+1,'card cancelado transborda');
   go('stock');qa('details').forEach(x=>x.open=true);const low=qa('.stock-row').find(e=>e.querySelector('[data-action="view-product"]')?.dataset.id===p.id);ok(low?.textContent.includes('Estoque baixo'),'baixo estoque sem selo');
   act('view-product',p.id);ok(q('#dialog').textContent.includes('Estoque baixo'),'detalhes sem selo de estoque baixo');
   stage.pass=true;
  }catch(e){stage.pass=false;stage.error=e.message;errs.push(stage)}finally{close()}
  results.push(stage);
 }
 return {engine:w.navigator.userAgent,viewports:results,errors:errs,pageErrors:w.__errors};
})())
