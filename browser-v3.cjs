// V3 acceptance: real Playwright Chromium, isolated browser contexts and synthetic data.
// Usage: node browser-v3.cjs; CHROMIUM_PATH=/path/to/chromium node browser-v3.cjs
// A missing browser binary is a NOT RUN, never a PASS. Real iPhone/Safari remains separate.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const DIR=__dirname;
const files={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/ui.js':'ui.js','/core.js':'core.js','/vault.js':'vault.js','/sw.js':'sw.js','/manifest.json':'manifest.json','/logo-monkey.jpg':'logo-monkey.jpg','/icon-180.png':'icon-180.png','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png'};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const file=files[new URL(req.url,'http://localhost').pathname];if(!file){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',mime[path.extname(file)]);fs.createReadStream(path.join(DIR,file)).pipe(res)
});
const sizes=[{width:320,height:568,mobile:true},{width:375,height:667,mobile:true},{width:390,height:844,mobile:true},{width:430,height:932,mobile:true},{width:1280,height:800,mobile:false}];
const actionSelector=(action,id)=>'[data-action="'+action+'"]'+(id?'[data-id="'+id+'"]':'')+':visible';
const previous=process.env.CHROMIUM_PATH||([chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f))||chromium.executablePath());
const launch=()=>chromium.launch({executablePath:previous,headless:true,args:['--no-sandbox']});
let browser;
async function audit(size,url){
 const context=await browser.newContext({viewport:{width:size.width,height:size.height},isMobile:size.mobile,hasTouch:size.mobile,deviceScaleFactor:size.mobile?2:1,acceptDownloads:true,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[],label=size.width+'x'+size.height;
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 const act=async(action,id,scope=page)=>scope.locator(actionSelector(action,id)).first().click();
 const dialog=page.locator('#dialog');
 const db=()=>page.evaluate(()=>Core.load());
 const close=async()=>{if(await dialog.evaluate(d=>d.open))await page.locator('#dialog-close').click()};
 const go=async(route,{legacy=false}={})=>{
   await close();
   const link=page.locator('#nav a[href="#'+route+'"]:visible, #nav button[data-action="navigate"][data-id="'+route+'"]:visible').first();
   const visible=page.locator('a[href="#'+route+'"]:visible,button[data-action="navigate"][data-id="'+route+'"]:visible').first();
   if(await link.count())await link.click();
   else if(await visible.count())await visible.click();
   else if(legacy)await page.evaluate(route=>location.hash='#'+route,route);
   else throw Error(label+' sem acesso visível a '+route);
   await page.waitForFunction(route=>location.hash==='#'+route,route);
   await page.waitForTimeout(30);
 };
 const geometry=async(stage,{sheet=false}={})=>{
  const result=await page.evaluate(({sheet,mobile})=>{
   const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')&&(!e.closest('details:not([open])')||e.tagName==='SUMMARY')&&!e.disabled;
   const width=document.documentElement.clientWidth,height=window.innerHeight;
   let els=[...document.querySelectorAll(sheet?'#dialog button,#dialog a,#dialog summary,#dialog input:not([type=hidden]),#dialog select,#dialog textarea':'#view button,#view a,#view summary,#view input:not([type=hidden]),#view select,#view textarea,#nav button,#nav a,.top-bar button,.top-bar a')].filter(visible);
   const descriptors=els.map(e=>{const r=e.getBoundingClientRect();return {label:(e.getAttribute('aria-label')||e.name||e.innerText||e.id||e.tagName).trim().slice(0,85),w:r.width,h:r.height,left:r.left,right:r.right,font:parseFloat(getComputedStyle(e).fontSize),field:['INPUT','SELECT','TEXTAREA'].includes(e.tagName),scroller:!!e.closest('.chips')}}).filter(e=>e.w>0&&e.h>0);
   const nav=document.querySelector('#nav'),nr=nav.getBoundingClientRect(),dialog=document.querySelector('#dialog'),dr=dialog.getBoundingClientRect();
   return {width,height,docWidth:document.documentElement.scrollWidth,nav:{top:nr.top,bottom:nr.bottom,items:nav.querySelectorAll('a,button').length},out:descriptors.filter(e=>!e.scroller&&(e.left< -1||e.right>width+1)),small:mobile?descriptors.filter(e=>!e.field&&(e.w<43.5||e.h<43.5)):[],smallFields:mobile?descriptors.filter(e=>e.field&&e.font<16):[],sheet:sheet?{l:dr.left,r:dr.right,t:dr.top,b:dr.bottom,overflow:dialog.scrollWidth>dialog.clientWidth+1}:null};
  },{sheet,mobile:size.mobile});
  const tag=label+' '+stage;
  assert.ok(result.docWidth<=result.width+1,tag+' overflow horizontal '+JSON.stringify(result));
  assert.deepEqual(result.out,[],tag+' controles fora da tela');
  assert.deepEqual(result.small,[],tag+' alvos de toque menores que 44×44 CSS px');
  assert.deepEqual(result.smallFields,[],tag+' campo com fonte menor que 16 CSS px');
  if(sheet)assert.ok(!result.sheet.overflow&&result.sheet.l>=-1&&result.sheet.r<=result.width+1&&result.sheet.t>=-1&&result.sheet.b<=result.height+1,tag+' diálogo fora da tela '+JSON.stringify(result.sheet));
  else if(size.mobile){
   assert.equal(result.nav.items,5,tag+' cinco controles na nav inferior');
   assert.ok(result.nav.bottom<=result.height+1&&result.nav.bottom>=result.height-60&&result.nav.top>result.height/2,tag+' nav não está na área inferior '+JSON.stringify(result.nav));
  }
 };
 // Hit-testing do último controle quando a tela chega ao fim da rolagem: não pode ficar por baixo da nav.
 const bottomSafety=async(route)=>{
  if(!size.mobile)return;
  const result=await page.evaluate(()=>{
   const view=document.querySelector('#view'),nav=document.querySelector('#nav');
   for(const sc of [document.scrollingElement,document.querySelector('#main-content'),view].filter(Boolean))sc.scrollTop=sc.scrollHeight;
   const candidates=[...view.querySelectorAll('button,a,input,select,summary')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&(!e.closest('details:not([open])')||e.tagName==='SUMMARY')&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden]')&&!e.disabled});
   const e=candidates.sort((a,b)=>a.getBoundingClientRect().bottom-b.getBoundingClientRect().bottom).at(-1);
   if(!e)return {ok:true};
   const r=e.getBoundingClientRect(),y=r.top+r.height/2,x=r.left+r.width/2,hit=document.elementFromPoint(x,y),top=nav.getBoundingClientRect().top;
   return {ok:r.bottom<=top+1&&y>=0&&(e===hit||e.contains(hit)),control:e.innerText||e.getAttribute('aria-label')||e.name,controlBottom:r.bottom,navTop:top,hit:hit?.tagName};
  });
  assert.equal(result.ok,true,label+' '+route+' último controle não alcançável: '+JSON.stringify(result));
 };
 const search=async(key,q)=>{
  const field=page.locator('#view [data-state="'+key+'"]:visible').first();
  await field.evaluate(e=>e.dataset.auditIdentity='original');await field.focus();await field.pressSequentially(q,{delay:7});
  assert.equal(await field.inputValue(),q,label+' busca '+key);
  assert.equal(await field.evaluate(e=>document.activeElement===e&&e.dataset.auditIdentity==='original'),true,label+' busca perdeu foco/identidade '+key);
  return field;
 };
 const checkStats=async(cid,expected)=>{
  const observed=await page.evaluate(cid=>{const d=Core.load(),c=Core.clientStats(d,cid),f=Core.finance(d,Core.today(),Core.today());return {units:c.units30,visits:c.visits30,spent:c.spent30,lastDate:c.lastDate,revenue:f.revenue,profit:f.profit}},cid);
  for(const [key,value] of Object.entries(expected))assert.equal(observed[key],value,label+' integração '+key);
 };
 try{
  await page.goto(url);await page.waitForSelector('#view > *');
  // Recarregar durante a instalação deixaria esta página sem o service worker até a abertura seguinte.
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.evaluate(()=>{
   let d=Core.empty(),today=Core.today();
   d=Core.addProduct(d,{brand:'MARCA AUDIT DE NOME MUITO LONGO',model:'MODELO AUDIT',flavor:'PRIMEIRA VARIANTE LONGA PARA VERIFICAR QUEBRA',qty:20,cost:7000,price:12000,min:2});
   d=Core.addProduct(d,{brand:'MARCA AUDIT DE NOME MUITO LONGO',model:'MODELO AUDIT',flavor:'SEGUNDA VARIANTE LONGA',qty:15,cost:5000,price:9500,min:2});
   for(let i=0;i<12;i++)d=Core.addClient(d,{name:'Cliente fictício '+i+' com nome completo muito extenso',phone:'83900000'+String(i).padStart(3,'0'),createdAt:today});
   Core.save(d);
  });
  await page.reload();await page.waitForSelector('#view > *');
  console.log('AUDIT '+label+' navegação e venda...');
  for(const r of ['dashboard','stock','clients','finance']){await go(r);await geometry(r);await bottomSafety(r)}
  // Central Vender deve abrir a venda diretamente (não navegar por outra página).
  await close();
  await page.locator('#nav '+actionSelector('new-sale')).click();
  await page.waitForSelector('#sale-form:visible');await geometry('venda inicial',{sheet:true});
  assert.equal(await page.locator('#sale-form [name=productId]:visible').count(),0,'não exibir seletor de SKU duplicado');
  // Selecionar um SKU, adicionar novo cliente inline, e manter o SKU enquanto se busca o segundo.
  const state=await db(),p1=state.products[0].id,p2=state.products[1].id;
  const prod=page.locator('#sale-product-search');
  await prod.fill('PRIMEIRA VARIANTE');await act('pick-sale-product',p1,dialog);
  const row=(pid)=>page.locator('#sale-form .line-item').filter({has:page.locator('[name=productId][value="'+pid+'"]')});
  assert.equal(await row(p1).count(),1,'produto no carrinho');
  const clientPanel=page.locator('#sale-form details.sale-client-picker');
  if(await clientPanel.count()&&!(await clientPanel.evaluate(e=>e.open)))await clientPanel.locator('summary').click();
  await act('quick-client-sale',null,dialog);
  await page.locator('#sale-form [name=newClientName]').fill('Cliente cadastrado inline');
  await page.locator('#sale-form [name=newClientPhone]').fill('83999992222');
  assert.equal(await row(p1).count(),1,'abrir cadastro novo apagou carrinho');
  await prod.fill('SEGUNDA VARIANTE');await act('pick-sale-product',p2,dialog);
  await row(p1).locator('[data-action=qty-plus]').click();assert.equal(await row(p1).locator('[name=qty]').inputValue(),'2');
  await row(p2).locator('[name=qty]').fill('3');
  await act('pick-payment','Pix',dialog);
  await geometry('venda com 2 itens e novo cadastro',{sheet:true});
  // O cadastro inline só pode surgir no armazenamento junto da venda confirmada.
  assert.equal((await db()).clients.length,12,'cliente novo persistido antes da confirmação');
  await page.locator('#sale-form button[type=submit]').click();
  await page.waitForFunction(()=>Core.load().sales.length===1);
  assert.match(await dialog.innerText(),/Estoque, histórico do cliente e caixa atualizados/i);await geometry('comprovante integrado',{sheet:true});
  let after=await db(),sale=after.sales[0],cid=sale.clientId,day=await page.evaluate(()=>Core.today());
  assert.equal(after.clients.length,13);assert.equal(after.clients.find(c=>c.id===cid).name,'Cliente cadastrado inline');
  assert.equal(sale.payment,'Pix');assert.equal(sale.items.length,2);
  assert.equal(sale.items.find(i=>i.productId===p1).qty,2);assert.equal(sale.items.find(i=>i.productId===p2).qty,3);
  assert.equal(after.products.find(p=>p.id===p1).qty,18);assert.equal(after.products.find(p=>p.id===p2).qty,12);
  // O custo é do modelo, não da variante: cadastrar a segunda por 50,00 atualiza as duas (ver README).
  await checkStats(cid,{units:5,visits:1,spent:52500,lastDate:day,revenue:52500,profit:27500});
  // Validar interface financeira e ficha, além dos valores internos do núcleo.
  await close();await go('finance');assert.match(await page.locator('#view').innerText(),/525,00/);
  await go('clients');
  const cs=await search('clientSearch','cadastrado inline');
  assert.match(await page.locator('#client-results').innerText(),/Cliente cadastrado inline/);
  assert.doesNotMatch(await page.locator('#client-results').innerText(),/Cliente fictício/);
  await act('view-client',cid);await geometry('ficha cliente',{sheet:true});
  assert.match(await dialog.innerText(),/Cliente cadastrado inline/);assert.match(await dialog.innerText(),/PRIMEIRA VARIANTE/);
  await close();await cs.fill('');
  // Histórico antigo deve continuar alcançável; verificar acesso real quando possível.
  await go('finance');await go('sales');await geometry('histórico');await bottomSafety('histórico');
  if(!(await page.locator(actionSelector('edit-sale',sale.id)).count()))await act('view-sale',sale.id);
  await act('edit-sale',sale.id);await page.waitForSelector('#sale-form:visible');
  await row(p1).locator('[name=qty]').fill('1');await row(p1).locator('[name=price]').fill('130.00');
  await geometry('edição da venda',{sheet:true});
  await page.locator('#sale-form button[type=submit]').click();
  await page.waitForFunction(id=>Core.load().sales.find(s=>s.id===id).items[0].qty===1,sale.id);
  after=await db();assert.equal(after.sales.length,1);assert.equal(after.products.find(p=>p.id===p1).qty,19);
  assert.equal(after.products.find(p=>p.id===p2).qty,12);
  await checkStats(cid,{units:4,visits:1,spent:41500,lastDate:day,revenue:41500,profit:21500});
  await close();await go('finance');await go('sales');await act('view-sale',sale.id);
  await act('cancel-sale',sale.id,dialog);
  await page.waitForFunction(id=>Core.load().sales.find(s=>s.id===id).status==='cancelled',sale.id);
  after=await db();assert.equal(after.products.find(p=>p.id===p1).qty,20);assert.equal(after.products.find(p=>p.id===p2).qty,15);
  await checkStats(cid,{units:0,visits:0,spent:0, lastDate:null,revenue:0,profit:0});
  // Fluxos complementares e rotas de administração não podem quebrar.
  await close();await go('stock');const ss=await search('stockSearch','PRIMEIRA VARIANTE');
  const adjust=page.locator(actionSelector('stock-add',p1)+','+actionSelector('stock-plus',p1)).first();
  if(!(await adjust.count()))await act('view-product',p1);
  await page.locator(actionSelector('stock-add',p1)+','+actionSelector('stock-plus',p1)).first().click();
  await geometry('entrada estoque',{sheet:true});
  await dialog.locator('[name=qty]').fill('2');await dialog.locator('[name=reason]').fill('Entrada fictícia de auditoria');
  await dialog.locator('button[type=submit]').click();await page.waitForFunction(pid=>Core.load().products.find(p=>p.id===pid).qty===22,p1);
  await close();await ss.fill('');
  await go('settings');await geometry('ajustes');await bottomSafety('ajustes');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:10000});
  await context.setOffline(true);await page.reload();await page.waitForSelector('#view > *');
  await go('clients');assert.match(await page.locator('#view').innerText(),/Cliente cadastrado inline/);
  assert.equal((await db()).products.find(p=>p.id===p1).qty,22);
  assert.deepEqual(errors,[],label+' exceções JS');
  console.log('PASS BROWSER '+label+': navegação, alvos de toque, responsividade, cadastro inline, venda de dois SKUs, CRM/estoque/financeiro, reversão, entrada de estoque e recarga offline.');
 }finally{await context.close()}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try {
  try {browser=await launch()}catch(e){console.error('AUDIT NOT RUN: Chromium indisponível em '+previous+'. '+e.message);process.exitCode=2;return}
  const url='http://127.0.0.1:'+server.address().port+'/';
  const failures=[];
  for(const size of sizes){try{await audit(size,url)}catch(e){failures.push(size.width+'x'+size.height+': '+e.stack);console.error('FAIL BROWSER',failures.at(-1))}}
  if(failures.length)process.exitCode=1;
  else console.log('ALL 5 VIEWPORTS PASS. Chromium mobile emulation is not iPhone hardware or Safari.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
