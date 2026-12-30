JSON.stringify((()=>{
 const f=document.querySelector('#app'),w=f.contentWindow,d=f.contentDocument;
 const q=s=>d.querySelector(s),qa=s=>Array.from(d.querySelectorAll(s)),db=()=>w.Core.load(),rect=e=>e.getBoundingClientRect();
 const visible=e=>e.getClientRects().length>0&&w.getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')&&(!e.closest('details:not([open])')||e.tagName==='SUMMARY'||e.closest('summary'))&&rect(e).width>0&&rect(e).height>0;
 const name=e=>(e.dataset.action||e.getAttribute('aria-label')||e.name||e.id||e.className||e.tagName)+':'+(e.innerText||'').slice(0,60).replace(/\s+/g,' ');
 const act=(a,id)=>{let el=qa('[data-action="'+a+'"]').find(x=>(!id||x.dataset.id===id)&&visible(x));if(!el)throw Error('Ação ausente: '+a+' '+id);el.click()};
 const click=s=>{const e=q(s);if(!e)throw Error('Elemento ausente '+s);e.click()};
 const close=()=>{if(q('#dialog').open)q('#dialog').close()};
 const go=r=>{close();w.location.hash='#'+r;w.dispatchEvent(new w.Event('hashchange'));return q('#view').children.length};
 const expand=()=>qa('details').forEach(e=>e.open=true);
 const stages=[],failed=[];
 const overlaps=(a,b)=>{const h=Math.min(a.right,b.right)-Math.max(a.left,b.left),v=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);return h>2&&v>2};
 function audit(stage,sheet=false){
   const W=w.innerWidth,H=w.innerHeight,dlg=q('#dialog'),scope=sheet?dlg:q('#main-content'),body=q('#dialog-body'),sr=rect(scope),dr=rect(dlg);
   const issues=[];
   if(d.documentElement.scrollWidth>W+1)issues.push('documento horizontal '+d.documentElement.scrollWidth+' px');
   if(sheet&&!dlg.open)issues.push('diálogo não abriu');
   if(sheet&&(dr.left<-1||dr.right>W+1||dr.top<-1||dr.bottom>H+1))issues.push('diálogo fora da viewport '+JSON.stringify([dr.left,dr.top,dr.right,dr.bottom]));
   const elements=Array.from(scope.querySelectorAll('button,a,input:not([type=hidden]),select,textarea,summary')).filter(visible);
   const area=sheet?dr:sr;
   for(const e of elements){const r=rect(e);
      if(r.left<area.left-1||r.right>area.right+1)issues.push('controle horizontal '+name(e)+' '+[r.left,r.right].map(Math.round).join('/'));
      if(W<800&&!e.disabled){if(r.width<43&&e.tagName!=='INPUT')issues.push('toque estreito '+name(e)+' '+Math.round(r.width));if(r.height<43)issues.push('toque baixo '+name(e)+' '+Math.round(r.height));if(['INPUT','SELECT','TEXTAREA'].includes(e.tagName)&&parseFloat(w.getComputedStyle(e).fontSize)<16)issues.push('fonte de campo <16 '+name(e));}
   }
   for(const e of scope.querySelectorAll('.screen-section,.card,.mini-stat,.list-card,.list-top,.list-meta,.list-value,.home-primary,.home-action-grid,.stock-row,.stock-actions,.cart-controls,.line-item,.form-grid,.form-actions,.sale-product-option,.sale-product-grid,.sale-checkout,.section-head,.filter-body, .toolbar'))if(visible(e)&&e.scrollWidth>e.clientWidth+2)issues.push('conteúdo horizontal '+name(e)+' '+e.scrollWidth+'/'+e.clientWidth);
   for(const e of scope.querySelectorAll('.list-title,.list-sub,.metric-value,.mini-stat strong,.home-main-value strong,.stock-info,.cart-title,.cart-subtotal,.sale-total-line strong,.pill,.notice,.item-summary,.home-action strong'))if(visible(e)){
       const er=rect(e),range=d.createRange();range.selectNodeContents(e);
       const tr=Array.from(range.getClientRects()).filter(x=>x.width>0&&x.height>0);
       if(tr.some(r=>r.left<er.left-2||r.right>er.right+2))issues.push('texto transborda '+name(e))
   }
   // Check non-nested sibling control collision, excluding sticky header/footer overlay from scrolling content.
   for(let i=0;i<elements.length;i++){const a=elements[i];for(let j=i+1;j<elements.length;j++){const b=elements[j];
     if(a.contains(b)||b.contains(a))continue;
     if(a.closest('.dialog-head,.sale-checkout,.form-actions')||b.closest('.dialog-head,.sale-checkout,.form-actions'))continue;
     if(overlaps(rect(a),rect(b)))issues.push('controles sobrepostos '+name(a)+' / '+name(b));
   }}
   if(sheet&&w.getComputedStyle(body).overflowY.match(/auto|scroll/)&&body.scrollHeight>body.clientHeight){
      body.scrollTop=body.scrollHeight; const e=Array.from(body.querySelectorAll('button,a,input,select,textarea,summary')).filter(visible).sort((a,b)=>rect(a).bottom-rect(b).bottom).pop();
      if(e&&rect(e).bottom>rect(body).bottom+2)issues.push('último controle inalcançável '+name(e));
      body.scrollTop=0;
   }
   stages.push({viewport:W+'x'+H,stage,controls:elements.length,issues:[...new Set(issues)].slice(0,30),issueCount:issues.length});
 }
 const sizes=[[320,568],[375,667],[390,844],[430,932],[480,800],[768,1024],[800,800],[1024,768],[1120,800],[1280,800],[1440,900],[640,400],[844,390]];
 const test=(name,fn)=>{try{fn()}catch(e){failed.push({viewport:w.innerWidth+'x'+w.innerHeight,stage:name,error:e.message})}finally{close()}};
 const p=db().products[0],c=db().clients[0],s=db().sales[0],entry=db().entries[0];
 for(const [width,height] of sizes){
   f.style.width=width+'px';f.style.height=height+'px';rect(f);
   for(const route of ['dashboard','clients','stock','sales','finance','settings','more'])test(route,()=>{go(route);expand();audit(route)});
   test('novo cliente',()=>{go('clients');act('new-client');audit('novo cliente',true)});
   test('ficha cliente',()=>{go('clients');act('view-client',c.id);expand();audit('ficha cliente',true)});
   test('editar cliente',()=>{go('clients');act('view-client',c.id);act('edit-client',c.id);audit('editar cliente',true)});
   test('novo produto',()=>{go('stock');act('new-product');audit('novo produto',true)});
   test('novo marca',()=>{go('stock');expand();act('new-brand');audit('nova marca',true)});
   test('novo modelo',()=>{go('stock');expand();act('new-model');audit('novo modelo',true)});
   test('editar modelo',()=>{go('stock');expand();act('edit-model');audit('editar modelo',true)});
   test('nova variante',()=>{go('stock');expand();act('new-variant');audit('nova variante',true)});
   test('produto',()=>{go('stock');expand();act('view-product',p.id);audit('detalhes produto',true)});
   test('editar produto',()=>{go('stock');expand();act('view-product',p.id);act('edit-product',p.id);audit('editar produto',true)});
   test('entrada estoque',()=>{go('stock');expand();act('stock-add',p.id);audit('entrada estoque',true)});
   test('saída estoque',()=>{go('stock');expand();act('stock-subtract',p.id);audit('saída estoque',true)});
   test('detalhe venda',()=>{go('sales');act('view-sale',s.id);audit('detalhe venda',true)});
   test('venda',()=>{go('dashboard');act('new-sale');audit('nova venda vazia',true);act('pick-sale-product');act('pick-sale-product');expand();act('quick-client-sale');let nm=q('[name=newClientName]');if(nm){nm.value='Cliente de teste '+('Z'.repeat(100));nm.dispatchEvent(new w.Event('input',{bubbles:true}))}audit('nova venda com carrinho e formulário',true)});
   test('edição venda',()=>{go('sales');act('view-sale',s.id);act('edit-sale',s.id);expand();audit('edição venda',true)});
   test('novo lançamento',()=>{go('finance');act('new-entry');audit('novo lançamento',true)});
   test('editar lançamento',()=>{go('finance');act('edit-entry',entry.id);audit('editar lançamento',true)});
   test('editar legado',()=>{go('finance');act('edit-legacy','legacy-audit');audit('editar legado',true)});
 }
 return {engine:w.navigator.userAgent, viewportCount:sizes.length,stageCount:stages.length,errors:w.__errors,failures:failed,stages:stages.filter(s=>s.issues.length),allStages:stages.map(s=>[s.viewport,s.stage,s.controls,s.issueCount])};
})())
