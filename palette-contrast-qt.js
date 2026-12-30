// Approximate WCAG 2.2 contrast audit of actual computed styles in QtWebEngine.
// Not a formal WCAG/assistive technology/Safari certification.
JSON.stringify((()=>{
 const f=document.querySelector('#app'),w=f.contentWindow,d=f.contentDocument;
 const q=s=>d.querySelector(s),qa=s=>Array.from(d.querySelectorAll(s)),db=()=>w.Core.load(),rect=e=>e.getBoundingClientRect(),css=e=>w.getComputedStyle(e);
 const shown=e=>e&&e.getClientRects().length&&css(e).visibility!=='hidden'&&css(e).display!=='none'&&!e.closest('[hidden]')&&(!e.closest('details:not([open])')||e.tagName==='SUMMARY'||e.closest('summary'))&&rect(e).width>0&&rect(e).height>0;
 const rgb=s=>{const m=String(s).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s\/]+([\d.]+))?\s*\)/);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null};
 const rgbKey=x=>x.map((v,i)=>i<3?Math.round(v):Math.round(v*1000)/1000).join(',');
 const blend=(a,b)=>{const alpha=a[3]+b[3]*(1-a[3]);return alpha?[(a[0]*a[3]+b[0]*b[3]*(1-a[3]))/alpha,(a[1]*a[3]+b[1]*b[3]*(1-a[3]))/alpha,(a[2]*a[3]+b[2]*b[3]*(1-a[3]))/alpha,alpha]:[0,0,0,0]};
 const unique=x=>Array.from(new Map(x.map(c=>[rgbKey(c),c])).values());
 const lum=x=>{let p=x.slice(0,3).map(v=>{v=v/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return p[0]*.2126+p[1]*.7152+p[2]*.0722};
 const contrast=(a,b)=>{let x=lum(blend(a,b)),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 const label=e=>{let id=e.id?'#'+e.id:'',cl=typeof e.className==='string'&&e.className?'.'+e.className.trim().replace(/\s+/g,'.'):'';return e.tagName.toLowerCase()+id+cl};
 const failures=new Map(),pairs=new Map(),warnings=new Map(),stages=[],errors=[];
 let comparisons=0,nonTextComparisons=0;
 const put=(map,key,obj)=>{if(!map.has(key))map.set(key,{...obj,count:0});map.get(key).count++};
 const fail=(stage,element,purpose,fg,bg,ratio,threshold)=>{const obj={stage,element:label(element),purpose,fg:rgbKey(fg),bg:rgbKey(bg),ratio:+ratio.toFixed(2),threshold};put(failures,[obj.element,purpose,obj.fg,obj.bg,threshold].join('|'),obj)};
 function audit(stage,modal=false,scopeOverride=null){
  const scope=scopeOverride||(modal?q('#dialog'):q('.shell')),cache=new WeakMap();
  function backgrounds(e){
   if(!e)return [[255,255,255,1]];
   if(cache.has(e))return cache.get(e);
   const cs=css(e),below=backgrounds(e.parentElement),base=rgb(cs.backgroundColor)||[0,0,0,0];
   let result=unique(below.map(b=>blend(base,b)));
   // Use all explicit gradient color stops as conservative possible backdrops.
   const image=String(cs.backgroundImage),stops=image.indexOf('gradient(')>=0?Array.from(image.matchAll(/rgba?\([^)]*\)/g)).map(x=>rgb(x[0])).filter(Boolean):[];
   if(stops.length)result=unique(result.flatMap(b=>stops.map(v=>blend(v,b))));
   cache.set(e,result);return result;
  }
  const report=(e,cs,purpose,threshold,textColor=cs.color,background=backgrounds(e))=>{
    const col=rgb(textColor);if(!col)return;
    const alpha=Number(cs.opacity);if(Number.isFinite(alpha)&&alpha>=0&&alpha<1)col[3]*=alpha;
    for(const bg of background){
      let r=contrast(col,bg);comparisons++;
      const k=[purpose,rgbKey(col),rgbKey(bg),threshold].join('|');
      put(pairs,k,{purpose,fg:rgbKey(col),bg:rgbKey(bg),ratio:+r.toFixed(2),threshold});
      if(r+1e-5<threshold)fail(stage,e,purpose,col,bg,r,threshold);
    }
  };
  function threshold(cs){const s=parseFloat(cs.fontSize),b=+cs.fontWeight>=700||cs.fontWeight==='bold';return s>=24||(b&&s>=18.66)?3:4.5}
  const es=Array.from(scope.querySelectorAll('*')).filter(shown).filter(e=>!e.closest('button:disabled,input:disabled,select:disabled,textarea:disabled,[aria-disabled=true]'));
  let n=0;
  for(const e of es){
   const cs=css(e),tag=e.tagName;
   if(Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())&&!['STYLE','SCRIPT','OPTION','DATALIST','TEXTAREA'].includes(tag)){
      report(e,cs,'texto',threshold(cs));n++;
   }
   if(['INPUT','SELECT','TEXTAREA'].includes(tag)&&e.type!=='hidden'&&e.type!=='file'){
    report(e,cs,'campo',4.5);n++;
    if(e.placeholder&&!e.value){
      const ps=w.getComputedStyle(e,'::placeholder');
      if(ps&&ps.color)report(e,ps,'placeholder',4.5,ps.color,backgrounds(e));
    }
   }
   // Pseudo-element textual content (e.g. chevrons, subtotal labels).
   // Status dots or decorative empty-content marks are ignored.
   if(['SUMMARY','SPAN','P','DIV','BUTTON','A'].includes(tag)){
    for(const which of ['::before','::after']){
      const ps=w.getComputedStyle(e,which),ct=ps&&ps.content;
      if(ct&&ct!=='none'&&ct!=='normal'&&ct!=='""'&&ct!=="''"&&ct.trim()!==''){
        const sym=/^[\s"'›‹←→×+−✓]*$/.test(ct);
        report(e,ps,sym?'ícone textual':'texto gerado',sym?3:threshold(ps),ps.color,backgrounds(e));
      }
    }
   }
   if(tag==='svg'||tag==='SVG'){
    const stroke=rgb(cs.stroke),fill=rgb(cs.fill);
    // SVG icons are assessed as non-text. Ignore decorative chart shapes.
    const col=stroke&&stroke[3]>0?stroke:fill;
    if(col&&col[3]>0&&(e.closest('button,a,summary')||e.classList.contains('icon')))report(e,cs,'ícone',3,'rgba('+col.join(',')+')',backgrounds(e));
   }
   if(['INPUT','SELECT','TEXTAREA'].includes(tag)&&e.type!=='hidden'&&e.type!=='checkbox'&&e.type!=='radio'){
     const edge=rgb(cs.borderTopColor),inner=backgrounds(e),outer=backgrounds(e.parentElement);
     if(edge&&parseFloat(cs.borderTopWidth)>0){
      for(const bg of outer){
       const r=Math.max(contrast(edge,bg),...inner.map(v=>contrast(v,bg)));
       nonTextComparisons++;
       if(r<3){const obj={stage,element:label(e),border:rgbKey(edge),bg:rgbKey(bg),ratio:+r.toFixed(2),threshold:3};put(warnings,[obj.element,obj.border,obj.bg].join('|'),obj)}
      }
     }
   }
  }
  stages.push({size:w.innerWidth+'x'+w.innerHeight,stage,visibleNodes:es.length,textElements:n});
 }
 const close=()=>{if(q('#dialog').open)q('#dialog').close()};
 const go=r=>{close();w.location.hash='#'+r;w.dispatchEvent(new w.Event('hashchange'))};
 const expand=()=>qa('details').forEach(e=>e.open=true);
 const click=(a,id)=>{const b=qa('[data-action="'+a+'"]').find(e=>(!id||e.dataset.id===id)&&shown(e));if(!b)throw Error('ação ausente '+a);b.click()};
 const test=(name,fn)=>{try{fn()}catch(e){errors.push({size:w.innerWidth+'x'+w.innerHeight,stage:name,error:e.message})}finally{close()}};
 const p=db().products[0],c=db().clients[0],s=db().sales[0],entry=db().entries[0];
 for(const [width,height] of [[320,568],[390,844],[430,932],[1280,800]]){
   f.style.width=width+'px';f.style.height=height+'px';rect(f);
   for(const route of ['dashboard','stock','clients','finance','sales','settings','more'])test(route,()=>{go(route);expand();audit(route)});
   test('novo cliente',()=>{go('clients');click('new-client');audit('novo cliente',true);const err=q('#dialog .form-error');if(err){err.hidden=false;err.textContent='Mensagem de validação fictícia';audit('mensagem de erro formulário',true)}});
   test('ficha cliente',()=>{go('clients');click('view-client',c.id);expand();audit('ficha cliente',true)});
   test('editar cliente',()=>{go('clients');click('view-client',c.id);click('edit-client',c.id);audit('editar cliente',true)});
   test('novo produto',()=>{go('stock');click('new-product');audit('novo produto',true)});
   test('nova marca',()=>{go('stock');expand();click('new-brand');audit('nova marca',true)});
   test('novo modelo',()=>{go('stock');expand();click('new-model');audit('novo modelo',true)});
   test('editar modelo',()=>{go('stock');expand();click('edit-model');audit('editar modelo',true)});
   test('nova variante',()=>{go('stock');expand();click('new-variant');audit('nova variante',true)});
   test('detalhes produto',()=>{go('stock');expand();click('view-product',p.id);audit('detalhes produto',true)});
   test('editar produto',()=>{go('stock');expand();click('view-product',p.id);click('edit-product',p.id);audit('editar produto',true)});
   test('entrada',()=>{go('stock');expand();click('stock-add',p.id);audit('entrada estoque',true)});
   test('saída',()=>{go('stock');expand();click('stock-subtract',p.id);audit('saída estoque',true)});
   test('detalhe venda',()=>{go('sales');click('view-sale',s.id);audit('detalhe venda',true)});
   test('venda',()=>{go('dashboard');click('new-sale');audit('venda vazia',true);click('pick-sale-product');expand();click('quick-client-sale');click('pick-payment','Pix');audit('venda preenchida',true)});
   test('edição venda',()=>{go('sales');click('view-sale',s.id);click('edit-sale',s.id);expand();audit('edição venda',true)});
   test('novo lançamento',()=>{go('finance');click('new-entry');audit('novo lançamento',true)});
   test('editar lançamento',()=>{go('finance');click('edit-entry',entry.id);audit('editar lançamento',true)});
   test('editar legado',()=>{go('finance');click('edit-legacy','legacy-audit');audit('editar legado',true)});
   test('toast',()=>{go('dashboard');const t=q('#toast');t.style.transition='none';t.textContent='Mensagem de teste';t.className='show';audit('toast de sucesso',false,d.body);t.className='show error';audit('toast de erro',false,d.body);t.textContent='';t.className='';t.style.removeProperty('transition')});
 }
 return {engine:w.navigator.userAgent,stages:stages.length,comparisons,nonTextComparisons,textContrastBelowThreshold:[...failures.values()].sort((a,b)=>a.ratio-b.ratio),fieldBoundaryAdvisories:[...warnings.values()].sort((a,b)=>a.ratio-b.ratio),uniquePairs:[...pairs.values()].sort((a,b)=>a.ratio-b.ratio),errors,allStages:stages};
})())
