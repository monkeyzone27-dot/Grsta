// Independent mobile layout audit. No production records, no external network.
// node layout-audit-mobile.cjs --template   (structural simulated DOM, not geometry)
// node layout-audit-mobile.cjs --browser    (real browser geometry and screenshots)
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), vm=require('node:vm'), http=require('node:http');
const {createRequire}=require('node:module');
const Core=require('./core.js');
const DIR=__dirname, read=f=>fs.readFileSync(path.join(DIR,f),'utf8');
const names={brand:'MARCA QA SEM QUEBRA ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ',model:'MODELO EXTRAORDINARIAMENTE LONGO PARA AUDITORIA',flavor:'VARIANTE EXTENSA COM ESPAÇOS E ABCDEFGHIJKLMNOPQRSTUVWXYZ',client:'Pessoa fictícia com sobrenome muito extenso ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ',notes:'Observações fictícias bastante extensas, sem dados pessoais. '.repeat(6)};
function fixture(C){
 let d=C.empty(),day=C.today();
 d=C.addProduct(d,{brand:names.brand,model:names.model,flavor:names.flavor,qty:99999,cost:123456,price:987654321,min:2});
 d=C.addProduct(d,{brand:names.brand,model:names.model,flavor:'VARIANTE B',qty:1,cost:123456,price:1234567,min:2});
 d=C.addProduct(d,{brand:'MARCA SEM ESTOQUE',model:'MODELO ZERO',flavor:'VARIANTE C',qty:0,cost:20,price:100,min:2});
 d=C.addProduct(d,{brand:'MARCA ARQUIVADA',model:'MODELO ANTIGO',flavor:'VARIANTE D',qty:0,cost:20,price:100,min:2});
 d=C.archiveProduct(d,d.products[3].id);
 d=C.addCatalogBrand(d,'MARCA FICTÍCIA SEM MODELO');
 for(let i=0;i<8;i++)d=C.addClient(d,{name:names.client+' '+i,phone:'83900000'+String(i).padStart(3,'0'),createdAt:i===0?C.shift(day,-45):day,notes:names.notes});
 d=C.saveSale(d,{clientId:d.clients[0].id,date:day,payment:'Pagamento de descrição muito longa ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ',items:[{productId:d.products[0].id,qty:2}],notes:names.notes});
 d=C.saveSale(d,{clientId:d.clients[1].id,date:day,payment:'Pix',items:[{productId:d.products[0].id,qty:1}]});
 d=C.cancelSale(d,d.sales[1].id);
 d=C.saveSale(d,{clientId:d.clients[2].id,date:C.shift(day,-40),payment:'Pix',items:[{productId:d.products[0].id,qty:1}]});
 d=C.saveEntry(d,{type:'expense',date:day,description:names.notes,category:names.model,amount:9876543210});
 d=C.saveLegacyEntry(d,{product:names.flavor,date:day,cost:24,sale:9876543210,add:10,freight:5});
 return d;
}
function templateAudit(){
 // Reuse the committed simulated DOM test harness for real template materialization,
 // without executing its regression tests (those run separately).
 const source=read('ui-v3-test.cjs').split('function assertSale(')[0]
  .replace('let stored=Core.empty(),saves=0;', 'let stored=Core.empty(),saves=0;')
  .replace(/stored=Core\.addProduct\(stored,.*?\);\s*stored=Core\.addProduct\(stored,.*?\);\s*stored=Core\.addClient\(stored,.*?\);/s,'stored=fixture(Core);');
 assert.ok(source.includes('stored=fixture(Core)'), 'Simulated DOM fixture injection changed; audit cannot proceed');
 const context=vm.createContext({require:createRequire(path.join(DIR,'ui-v3-test.cjs')),__dirname:DIR,console,fixture});
 const h=vm.runInContext(source+'\nharness()',context),d=h.data(),p=d.products[0].id,c=d.clients[0].id,s=d.sales[0].id;
 let stages=0;
 function verify(scope,label){
  assert.ok(scope, label+' missing stage');
  const nodes=scope.descendants(),ids=nodes.map(x=>x.id).filter(Boolean);
  assert.equal(new Set(ids).size,ids.length,label+' duplicate DOM id');
  for(const el of nodes.filter(x=>['BUTTON','A','INPUT','SELECT','TEXTAREA','SUMMARY'].includes(x.tagName))){
   if(el.tagName==='INPUT'&&el.type==='hidden')continue;
   if(['BUTTON','A','SUMMARY'].includes(el.tagName)){
    assert.ok(el.textContent.trim()||el.getAttribute('aria-label')||el.getAttribute('title'),label+' nameless control '+el.tagName);
    let parent=el.parent;
    while(parent&&parent!==scope){assert.ok(!['BUTTON','A'].includes(parent.tagName),label+' interactive nested inside '+parent.tagName);parent=parent.parent}
   }
  }
  stages++;
 }
 const v=()=>h.$('#view'),g=()=>h.$('#dialog'),open=(act,id='',scope=v())=>{h.action(act,id,scope);assert.equal(g().open,true,'dialog for '+act);verify(g(),act);},close=()=>h.$('#dialog-close').dispatch('click');
 for(const r of ['dashboard','stock','clients','finance','sales','settings','more']){h.nav(r);verify(v(),'route '+r);}
 h.nav('dashboard');open('new-sale','',h.$('#nav'));
 h.set('#sale-product-search','VARIANTE EXTENSA');h.action('pick-sale-product',p,g());verify(g(),'cart with item');
 h.action('quick-client-sale','',g());h.set('[name=newClientName]',names.client);h.set('[name=newClientPhone]','83999991111');verify(g(),'inline customer');
 h.action('pick-payment','Pix',g());verify(g(),'payment selected');
 h.submit();verify(g(),'receipt');close();
 h.nav('clients');open('new-client');close();open('view-client',c);open('edit-client',c,g());close();
 const product=d.products.find(x=>x.id===p),brandRef='stock/'+encodeURIComponent(product.brand),modelRef=brandRef+'/'+encodeURIComponent(product.model);
 h.nav('stock');open('new-product');close();open('new-brand');close();
 h.nav(brandRef);verify(v(),'route stock brand');open('new-model');close();open('rename-brand');close();
 h.nav(modelRef);verify(v(),'route stock model');
 open('view-product',p);open('rename-flavor',p,g());close();open('view-product',p);open('edit-product',p,g());close();
 open('stock-add',p);close();open('stock-subtract',p);close();
 // Model/variant actions are minted with encoded identifiers; retain whatever the live template uses.
 const modelButton=v().querySelector('[data-action=edit-model]');
 open('edit-model',modelButton.dataset.id);close();
 const variantButton=v().querySelector('[data-action=new-variant]');
 open('new-variant',variantButton.dataset.id);close();
 h.nav('clients');h.$('#view').querySelector('[data-value=ranking]').dispatch('click');verify(v(),'ranking');h.$('#view').querySelector('[data-value=list]').dispatch('click');
 h.nav('sales');open('view-sale',s);open('edit-sale',s,g());close();
 h.nav('finance');open('new-entry');close();open('edit-entry',d.entries[0].id);close();open('edit-legacy',d.legacyEntries[0].id);close();
 console.log('PASS TEMPLATE: '+stages+' route/dialog stages with large values and difficult text; unique IDs, named controls, no nested interactive controls. Geometry is NOT measured.');
}
async function browserAudit(){
 const {chromium}=require('playwright');
 const executable=process.env.CHROMIUM_PATH||[chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(fs.existsSync);
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.replace(/^\//,'')||'index.html';
  if(!['index.html','style.css','ui.js','core.js','vault.js','sw.js','manifest.json','logo-monkey.jpg','icon-180.png','icon-192.png','icon-512.png'].includes(name)){res.writeHead(404);res.end();return;}
  const ext=path.extname(name);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'})[ext]);res.end(fs.readFileSync(path.join(DIR,name)));
 });
 let b,failed=[],count=0;
 const out=process.env.QA_SCREENSHOTS||path.join(DIR,'layout-screenshots');fs.mkdirSync(out,{recursive:true});
 const sizes=[[320,568],[375,667],[390,844],[430,932],[480,854],[667,375],[390,360],[1280,800]];
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{b=await chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox']})}catch(e){console.error('NOT RUN: navegador indisponível; nenhum teste de geometria executado. '+e.message);process.exitCode=2;return;}
  for(const [width,height] of sizes){
   const c=await b.newContext({viewport:{width,height},isMobile:width!==1280,hasTouch:width!==1280,deviceScaleFactor:1,reducedMotion:'reduce'});
   const page=await c.newPage(),tag=width+'x'+height;
   page.setDefaultTimeout(5000);page.on('dialog',d=>d.accept());page.on('pageerror',e=>failed.push(tag+' JS: '+e.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.evaluate(data=>Core.save(data),fixture(Core));await page.reload();await page.waitForSelector('#view > *');
    const d=await page.evaluate(()=>Core.load()),pid=d.products[0].id,cid=d.clients[0].id,sid=d.sales[0].id;
    const stage=async(label,modal=false)=>{
     count++;const selector=modal?'#dialog':'#view';
     await page.waitForTimeout(40);
     // For each on-screen target, use its real DOM rectangle. Scroll targets into
     // view with native scrollIntoView; hit-test center to detect visual obstruction.
     const violations=await page.evaluate(({selector,modal,width})=>{
      const root=document.querySelector(selector),problems=[],vw=document.documentElement.clientWidth,vh=window.innerHeight;
      const nav=document.querySelector('.sidebar'),navRect=nav.getBoundingClientRect();
      const isShown=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')&&(!e.closest('details:not([open])')||e.tagName==='SUMMARY');
      const controls=[...root.querySelectorAll('button,a,input:not([type=hidden]),textarea,select,summary')].filter(e=>isShown(e)&&!e.disabled);
      if(!modal)controls.push(...document.querySelectorAll('#nav a,#nav button,.header-settings'));
      if(document.documentElement.scrollWidth>vw+1)problems.push('overflow documento '+document.documentElement.scrollWidth+' > '+vw);
      if(root.scrollWidth>root.clientWidth+1)problems.push('overflow painel '+root.scrollWidth+' > '+root.clientWidth);
      if(modal){const d=root.getBoundingClientRect(),body=document.querySelector('#dialog-body');if(d.top<-1||d.bottom>vh+1||d.left<-1||d.right>vw+1)problems.push('diálogo fora da viewport');if(body.scrollWidth>body.clientWidth+1)problems.push('overflow corpo do diálogo '+body.scrollWidth+' > '+body.clientWidth);}
      for(const e of controls){
       const text=(e.getAttribute('aria-label')||e.name||e.innerText||e.tagName).trim().slice(0,70);
       if(e.closest('.header-actions'))window.scrollTo(0,0);else if(!e.closest('.sidebar'))e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
       const r=e.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
       // Escondido de propósito, como o botão de Ajustes dentro de Ajustes.
       if(!e.getClientRects().length)continue;
       if(r.left<-1||r.right>vw+1)problems.push(text+' fora da largura '+r.left.toFixed(1)+'..'+r.right.toFixed(1));
       if(width!==1280&&(r.width<43.5||r.height<43.5))problems.push(text+' alvo <44px '+r.width.toFixed(1)+'x'+r.height.toFixed(1));
       if(width!==1280&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)&&parseFloat(getComputedStyle(e).fontSize)<16)problems.push(text+' fonte <16px');
       const hit=x>=0&&x<=vw&&y>=0&&y<=vh?document.elementFromPoint(x,y):null;
       if(!hit||!(hit===e||e.contains(hit)))problems.push(text+' obstruído por '+(hit?.className?.baseVal||hit?.className||hit?.tagName||'fora da área'));
       if(!modal&&width<800&&!e.closest('.sidebar')&&r.bottom>navRect.top+1)problems.push(text+' encoberto pela navegação inferior');
      }
      // Check direct text-bearing siblings, avoiding intentionally clipped nested scroll areas.
      for(const e of root.querySelectorAll('.section-head,.list-top,.qty-buttons,.cart-controls,.sale-total-line,.stock-flat-model>summary,.list-actions,.toolbar,.chart-labels')){
       if(!isShown(e))continue;
       const children=[...e.children].filter(isShown);
       for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){
        const a=children[i].getBoundingClientRect(),b=children[j].getBoundingClientRect();
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)problems.push('sobreposição irmãos em '+e.className);
       }
      }
      return [...new Set(problems)].slice(0,25);
     },{selector,modal,width});
     await page.evaluate(sel=>{document.scrollingElement.scrollTop=0;const e=document.querySelector(sel);e.scrollTop=0;const body=document.querySelector('#dialog-body');if(body)body.scrollTop=0;},selector);
     await page.screenshot({path:path.join(out,tag+'-'+label.replace(/[^a-z0-9_-]/gi,'_')+'.png')});
     if(violations.length)failed.push(tag+' '+label+': '+violations.join('; '));
     else console.log('PASS GEOMETRY '+tag+' '+label);
    };
    const go=async r=>{await page.evaluate(r=>location.hash='#'+r,r);await page.waitForFunction(r=>location.hash==='#'+r,r);await page.waitForTimeout(30);};
    const click=async(a,id,scope='#view')=>{const q=scope+' [data-action="'+a+'"]'+(id?'[data-id="'+id+'"]':'')+':visible';await page.locator(q).first().click();};
    const close=async()=>{if(await page.locator('#dialog').evaluate(d=>d.open))await page.locator('#dialog-close').click()};
    const mod=async(a,id,label,scope='#view')=>{await click(a,id,scope);await page.waitForSelector('#dialog[open]');await stage(label||a,true)};
    for(const r of ['dashboard','stock','clients','sales','finance','settings','more']){await go(r);await page.evaluate(()=>document.querySelectorAll('#view details').forEach(d=>d.open=true));await stage(r);}
    const product=d.products.find(x=>x.id===pid),brandRef='stock/'+encodeURIComponent(product.brand),modelRef=brandRef+'/'+encodeURIComponent(product.model);
    await go('stock');await mod('new-product',null);await close();await mod('new-brand',null);await close();
    await go(brandRef);await stage('stock-brand');await mod('new-model',null);await close();await mod('rename-brand',null);await close();
    await go(modelRef);await stage('stock-model');await mod('stock-add',pid);await close();await mod('stock-subtract',pid);await close();
    await mod('view-product',pid);await mod('edit-product',pid,null,'#dialog');await close();
    await mod('new-variant',null);await close();await mod('edit-model',null);await close();await mod('view-product',pid);await mod('rename-flavor',pid,null,'#dialog');await close();
    await go('stock');await page.locator('#view [data-state=stockSearch]').fill('VARIANTE');await page.keyboard.press('Enter');await stage('stock-search');await page.locator('#view [data-state=stockSearch]').fill('');
    for(const tab of ['history','archived']){await page.locator('#view [data-filter=stockTab][data-value='+tab+']').click();await stage('stock-'+tab);}
    await go('clients');await page.locator('#view [data-value=ranking]').click();await page.evaluate(()=>document.querySelectorAll('#view details').forEach(d=>d.open=true));await stage('ranking');await page.locator('#view [data-value=list]').click();
    await mod('new-client',null);await close();await mod('view-client',cid);await mod('edit-client',cid,null,'#dialog');await close();
    await go('sales');await mod('view-sale',sid);await mod('edit-sale',sid,null,'#dialog');await close();
    await go('finance');await mod('new-entry',null);await close();await mod('edit-entry',d.entries[0].id);await close();await mod('edit-legacy',d.legacyEntries[0].id);await close();
    await page.locator('#view [data-filter=financeMode][data-value=year]').click();await stage('finance-year');
    await page.locator('#nav [data-action=new-sale]').click();await stage('checkout-empty',true);
    await page.locator('#sale-product-search').fill('VARIANTE EXTENSA');await click('pick-sale-product',pid,'#dialog');
    await page.locator('#sale-client-picker').evaluate(d=>d.open=true);await click('quick-client-sale',null,'#dialog');
    await page.locator('[name=newClientName]').fill(names.client+' audit');await page.locator('[name=newClientPhone]').fill('83999991111');
    await page.locator('#dialog details').evaluateAll(els=>els.forEach(d=>d.open=true));await stage('checkout-filled',true);
    await click('pick-payment','Pix','#dialog');await page.locator('#sale-form [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#dialog-title').textContent.includes('registrada'));await stage('receipt',true);
    await close();
   }catch(e){failed.push(tag+' interrupted: '+e.message)}finally{await c.close();}
  }
 }finally{if(b)await b.close();server.close();}
 if(failed.length){console.error('FAIL GEOMETRY ('+failed.length+' violations/stages):\n'+failed.join('\n'));process.exitCode=1;}
 else console.log('PASS BROWSER: '+count+' geometry stages. Chromium simulation, not iPhone hardware or Safari.');
}
(async()=>{if(process.argv.includes('--browser'))await browserAudit();else templateAudit();})().catch(e=>{console.error('FAIL AUDIT:',e.stack);process.exitCode=1});
