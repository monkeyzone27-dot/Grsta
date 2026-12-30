// Sales feedback/scroll and top-layer modal alert, independent of real customer data.
JSON.stringify((()=>{
 const frame=document.querySelector('#app'),w=frame.contentWindow,d=frame.contentDocument;
 const q=s=>d.querySelector(s),rect=e=>e.getBoundingClientRect(),out=[],failures=[];
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390],[1280,800]]){
  try{
   if(q('#dialog').open)q('#dialog').close();
   frame.style.width=width+'px';frame.style.height=height+'px';rect(frame);
   w.location.hash='#dashboard';w.dispatchEvent(new w.Event('hashchange'));
   if(d.querySelectorAll('[data-action="new-sale"]').length!==1)throw Error('Ação Vender redundante no painel');
   const hero=rect(q('.home-primary')),summary=rect(q('.home-primary .home-sales-summary'));
   if(summary.width<hero.width-80)throw Error('Resumo do painel não ocupa a largura disponível');
   q('#nav [data-action="new-sale"]').click();
   const form=q('#sale-form'),bar=q('#sale-order-shortcut'),alert=q('#dialog-alert'),body=q('#dialog-body');
   if(!bar.hidden)throw Error('Resumo não deveria aparecer vazio');
   const p=w.Core.load().products.find(p=>p.qty===1);
   const search=q('#sale-product-search');search.value=p.flavor;search.dispatchEvent(new w.Event('input',{bubbles:true}));
   q('.sale-product-option[data-id="'+p.id+'"]').click();
   if(bar.hidden||!q('#sale-order-count').textContent.includes('1 unidade'))throw Error('Resumo ausente após inserir item');
   let b=rect(bar),bc=rect(bar.querySelector('button'));
   if(bar.scrollWidth>bar.clientWidth+2||bc.width<43||bc.height<43)throw Error('Resumo / controle sem espaço');
   if(rect(bar).top>=rect(q('#sale-product-results')).top)throw Error('Resumo deveria anteceder os resultados');
   bar.querySelector('button').click();let h=rect(q('#sale-order-title')),br=rect(body);
   if(h.top<br.top-3||h.bottom>br.bottom+3)throw Error('Atalho para pedido não deixou título visível');
   const beforeScroll=body.scrollTop;
   q('#sale-lines [data-action="qty-plus"]').click();
   if(alert.hidden||!alert.textContent.includes('Estoque disponível'))throw Error('Alerta não visível');
   let a=rect(alert),head=rect(q('.dialog-head')),dialog=rect(q('#dialog')),newbody=rect(body);
   if(a.left<dialog.left||a.right>dialog.right||a.top<head.bottom-1||a.bottom>newbody.top+1)throw Error('Alerta sobreposto ao corpo/cabeçalho');
   if(newbody.height<50)throw Error('Corpo inacessível ao mostrar alerta');
   if(alert.scrollHeight>alert.clientHeight+2)throw Error('Texto do alerta curto deveria estar inteiramente visível');
   if(q('.form-error').hidden===false)throw Error('Alerta duplicado no formulário');
   if(q('#toast').className)throw Error('Toast oculto atrás do diálogo');
   q('#sale-lines [data-action="qty-minus"]').click();
   if(!alert.hidden||!bar.hidden)throw Error('Erro/resumo persistem após corrigir');
   if(d.documentElement.scrollWidth>w.innerWidth+1)throw Error('Overflow horizontal');
   out.push({width,height,barWidth:b.width,button:[bc.width,bc.height],cartScroll:beforeScroll,alertHeight:a.height,bodyHeight:newbody.height});
  }catch(error){failures.push({width,height,error:error.message});}
 }
 if(q('#dialog').open)q('#dialog').close();
 return {engine:w.navigator.userAgent,states:out,failures,errors:w.__errors};
})())
