// Subida e descida do teclado, quadro a quadro, em todos os cadastros, com o simulador de teclado-simulador.cjs.
// Uso: node --test teclado-test.cjs   (CHROMIUM_PATH=/caminho se o navegador estiver em outro lugar)
'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),Core=require('./core.js'),{install}=require('./teclado-simulador.cjs');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png'};
let server,url,browser;
before(async()=>{
 server=http.createServer((q,r)=>{const name=new URL(q.url,'http://x').pathname.slice(1)||'index.html',file=path.join(__dirname,name);if(!/^[\w-]+\.(html|css|js|json|png)$/.test(name)||!fs.existsSync(file)){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':mime[path.extname(name)]});r.end(fs.readFileSync(file));});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));url='http://127.0.0.1:'+server.address().port+'/';
 const executablePath=process.env.CHROMIUM_PATH||[chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f));
 browser=await chromium.launch({executablePath,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();server?.close();});
function store(){
 let d=Core.empty();
 for(const model of ['X10','V80'])for(const flavor of ['MENTA','UVA','LIMÃO','MANGA','MORANGO','COCO','PERA','KIWI'])d=Core.addProduct(d,{brand:'AURORA',model,flavor,qty:9,cost:7000,price:12000,min:2});
 for(let i=0;i<40;i++)d=Core.addClient(d,{name:'Cliente '+String(i).padStart(2,'0'),phone:'(83) 98120-'+(1000+i)});
 return Core.saveSale(d,{clientId:d.clients[0].id,date:Core.today(),payment:'Pix',items:[{productId:d.products[0].id,qty:1}]});
}
async function open({size=[390,844],keyboard=336,hardware=false}={}){
 const context=await browser.newContext({viewport:{width:size[0],height:size[1]},isMobile:true,hasTouch:true,locale:'pt-BR',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
 page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.on('console',m=>{if(m.type()==='error'&&/Security Policy/i.test(m.text()))errors.push(m.text());});
 await page.addInitScript(install,{keyboard,hardware});await page.goto(url);await page.evaluate(d=>localStorage.setItem(Core.KEY,JSON.stringify(d)),store());await page.reload();
 const tap=s=>page.locator(s+':visible').first().tap(),go=async r=>{await page.evaluate(r=>location.hash=r,r);await page.waitForTimeout(60);};
 const record=()=>page.evaluate(()=>sim.record()),report=async(ms=550)=>{await page.waitForTimeout(ms);return page.evaluate(()=>sim.report());};
 const shut=async()=>{await page.evaluate(()=>{const d=document.querySelector('#dialog');if(d.open)document.querySelector('#dialog-close').click();});await page.waitForTimeout(320);};
 const reserve=()=>page.evaluate(()=>[...document.querySelectorAll('#dialog-body,.sale-scroll')].map(e=>e.style.getPropertyValue('--keyboard')).join(''));
 return {page,tap,go,record,report,shut,reserve,done:async()=>{assert.deepEqual(errors,[]);await context.close();}};
}
const FORMS=[['dashboard','#nav [data-action=new-sale]','venda'],['stock','[data-action=new-product]','produto'],['stock','[data-action=new-brand]','marca'],['stock/AURORA','[data-action=new-model]','modelo'],['stock/AURORA/X10','[data-action=new-variant]','sabor'],['stock/AURORA/X10','[data-action=edit-model]','editar modelo'],['stock/AURORA/X10','[data-action=stock-add]','ajuste'],['clients','[data-action=new-client]','cliente'],['finance','[data-action=new-entry]','lançamento']];
const TYPED='#dialog input:not([type=hidden]):not([type=date]):not([type=file]):not([type=checkbox]):not([readonly]), #dialog textarea';
// iPhone SE, 12 mini, 14, 15 Pro Max e deitado, com a altura aproximada do teclado de cada um.
for(const [label,size,keyboard] of [['320x568',[320,568],253],['375x667',[375,667],304],['390x844',[390,844],336],['430x932',[430,932],346],['844x390 deitado',[844,390],209]])
test('todos os campos em '+label+': sem empurrão, sem pulo, sem buraco e nunca escondidos',async()=>{
 const t=await open({size,keyboard}),{page}=t,bad=[];let count=0;
 for(const [route,button,name] of FORMS){
  await t.go(route);await t.tap(button);await page.waitForTimeout(260);
  if(name==='venda'){await t.tap('#dialog [data-action=pick-sale-product]');await page.evaluate(()=>document.querySelectorAll('#sale-form details').forEach(d=>d.open=true));await t.tap('[data-action=quick-client-sale]');await page.waitForTimeout(400);await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(400);}
  const total=await page.locator(TYPED).count();
  for(let i=0;i<total;i++){
   const el=page.locator(TYPED).nth(i);if(!await el.isVisible())continue;count++;
   const where=name+'/'+await el.evaluate(e=>e.name||e.id);
   await el.scrollIntoViewIfNeeded();await t.record();await el.tap();const up=await t.report();
   if(up.pans||up.headOff||up.jumps||up.resizes||up.hiddenAtEnd)bad.push([where,'sobe',JSON.stringify(up)]);
   await t.record();await page.evaluate(()=>document.activeElement.blur());const down=await t.report();
   if(down.gap||down.resizes||down.headOff)bad.push([where,'desce',JSON.stringify(down)]);
   if(await t.reserve())bad.push([where,'reserva não saiu']);
  }
  await t.shut();
 }
 assert.ok(count>=30,'campos conferidos: '+count);assert.deepEqual(bad,[]);await t.done();
});
test('trocar de campo não fecha o teclado, e a tecla "próximo" percorre o cadastro',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('[data-action=new-client]');
 const at=()=>page.evaluate(()=>document.activeElement.name),hint=()=>page.evaluate(()=>document.activeElement.enterKeyHint);
 await t.tap('#dialog [name=name]');await page.keyboard.type('Zeca');assert.equal(await hint(),'next');
 await page.keyboard.press('Enter');assert.equal(await at(),'phone');assert.equal(await page.evaluate(()=>Core.load().clients.length),40,'não salva pela metade');
 await page.waitForTimeout(400);await t.tap('#dialog textarea');await page.waitForTimeout(400);await t.tap('#dialog [name=name]');await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>sim.keyboards),1,'o teclado subiu uma vez só');
 await page.locator('#dialog [type=submit]').tap();await page.waitForFunction(()=>Core.load().clients.length===41);await t.done();
});
test('setas acima do teclado, toque no rótulo e toque de novo no mesmo campo não empurram a tela',async()=>{
 const t=await open(),{page}=t;await t.go('stock');await t.tap('[data-action=new-product]');await t.tap('#dialog [name=brand]');await page.waitForTimeout(400);await t.record();
 // As setas mudam o foco pelo navegador, sem passar pelo app: Tab faz o mesmo.
 for(const name of ['model','flavor','qty','cost','price','min']){await page.keyboard.press('Tab');await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.activeElement.name),name);}
 let r=await t.report(50);assert.equal(r.pans+r.headOff,0);assert.equal(r.hiddenAtEnd,false);
 await page.evaluate(()=>{sim.open=false;sim.vv.dispatchEvent(new Event('resize'));});await t.record();await t.tap('#dialog [name=min]');r=await t.report();assert.equal(r.pans,0);assert.equal(r.hiddenAtEnd,false);
 await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(500);await t.record();
 await page.locator('#dialog label',{has:page.locator('[name=price]')}).tap({position:{x:8,y:6}});r=await t.report();assert.equal(await page.evaluate(()=>document.activeElement.name),'price');assert.equal(r.pans,0);await t.done();
});
test('tocar em um campo preenchido continua do fim; "próximo" vai até o último campo antes de salvar',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('.client-card');await page.waitForTimeout(100);await t.tap('#dialog [data-action=edit-client]');await t.tap('#dialog [name=name]');await page.keyboard.type(' Silva');
 assert.match(await page.locator('#dialog [name=name]').inputValue(),/^Cliente \d\d Silva$/);await t.shut();
 await t.go('stock');await t.tap('[data-action=new-product]');await t.tap('#dialog [name=brand]');
 for(const v of ['Aurora','X10','Caju']){await page.keyboard.type(v);await page.keyboard.press('Enter');}
 for(const name of ['cost','price','min']){await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.name),name);assert.equal(await page.evaluate(()=>Core.load().products.some(p=>p.flavor==='CAJU')),false);}
 await page.keyboard.press('Enter');await page.waitForFunction(()=>Core.load().products.some(p=>p.flavor==='CAJU'));await t.done();
});
test('a barra de baixo volta mesmo quando o navegador não avisa que o campo saiu',async()=>{
 const t=await open(),{page}=t;await t.go('clients');
 const free=()=>page.evaluate(()=>!document.body.hasAttribute('data-typing')&&!document.querySelector('#main-content').style.minHeight);
 await page.evaluate(()=>{for(const n of ['focusout','blur'])window.addEventListener(n,e=>{if(window.mute)e.stopImmediatePropagation();},true);});
 await t.tap('[data-state=clientSearch]');await page.waitForTimeout(400);assert.equal(await free(),false);
 await page.evaluate(()=>{window.mute=true;});await t.go('dashboard');assert.equal(await free(),true);
 // Voltar do Android: o teclado desce e o foco fica.
 await page.evaluate(()=>{window.mute=false;});await t.go('clients');await t.tap('[data-state=clientSearch]');await page.waitForTimeout(400);
 await page.evaluate(()=>{Object.defineProperty(sim.vv,'height',{get:()=>innerHeight,configurable:true});sim.vv.dispatchEvent(new Event('resize'));});await page.waitForTimeout(100);assert.equal(await free(),true);await t.done();
});
test('com o teclado aberto, o primeiro toque em um botão já vale',async()=>{
 const t=await open(),{page}=t;await t.tap('#nav [data-action=new-sale]');await t.tap('#dialog [data-action=pick-sale-product]');
 await t.tap('#sale-product-search');await page.keyboard.type('uva');await page.waitForTimeout(400);
 await t.tap('#dialog [data-action=pick-sale-product]');assert.equal(await page.locator('.line-item').count(),2);
 await page.waitForTimeout(500);await t.tap('#sale-form [name=qty]');await page.waitForTimeout(400);
 await t.tap('[data-action=qty-plus]');assert.equal(await page.locator('#sale-form [name=qty]').first().inputValue(),'2');
 await page.waitForTimeout(600);await page.locator('#sale-form [type=submit]').tap();await page.waitForSelector('.sale-receipt');
 assert.equal(await t.reserve(),'');await t.done();
});
test('depois que o teclado sobe, a rolagem é de quem usa: a ficha não volta sozinha para o campo',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-action=new-entry]');await t.tap('#dialog [name=description]');await page.waitForTimeout(400);await t.tap('#dialog [name=amount]');await page.waitForTimeout(400);
 const box=page.locator('#dialog-body');await box.evaluate(e=>e.scrollTo(0,e.scrollHeight));const y=await box.evaluate(e=>e.scrollTop);assert.ok(y>60,'há o que rolar: '+y);
 for(let i=0;i<8;i++){await page.waitForTimeout(200);assert.equal(await box.evaluate(e=>e.scrollTop),y);}await t.done();
});
test('ajuste de estoque: o primeiro toque no motivo vale logo depois de digitar a quantidade',async()=>{
 const t=await open(),{page}=t;await t.go('stock/AURORA/X10');await t.tap('[data-action=stock-add]');await t.tap('#stock-form [name=qty]');await page.keyboard.type('3');await page.waitForTimeout(400);
 await t.tap('[data-action=pick-reason]');assert.equal(await page.locator('#stock-form [name=reason]').inputValue(),'Reposição');assert.equal(await page.locator('[data-action=pick-reason]').first().getAttribute('aria-pressed'),'true');
 await page.locator('#stock-form [name=operation]').selectOption('-1');assert.match(await page.locator('#reason-options').innerText(),/Perda/);await t.done();
});
test('salvar com o teclado aberto e teclado físico não deixam sobra',async()=>{
 const t=await open(),{page}=t;await t.go('stock');await t.tap('[data-action=new-brand]');await t.tap('#dialog [name=brand]');await page.keyboard.type('Nova');await page.waitForTimeout(400);
 await page.keyboard.press('Enter');await page.waitForFunction(()=>!document.querySelector('#dialog').open);await page.waitForTimeout(500);
 await t.tap('[data-action=new-brand]');await page.waitForTimeout(300);assert.equal(await t.reserve(),'');await t.done();
 const f=await open({hardware:true});await f.go('clients');await f.tap('[data-action=new-client]');await f.tap('#dialog textarea');await f.page.waitForTimeout(3200);assert.equal(await f.reserve(),'','sem teclado na tela, a reserva sai');await f.done();
});
test('busca da página: a tela não pula a cada letra e a barra de baixo sai da frente',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await page.evaluate(()=>scrollTo(0,120));
 await t.tap('[data-state=clientSearch]');await page.waitForTimeout(400);const y=await page.evaluate(()=>scrollY);
 for(const c of 'cliente 07'){await page.keyboard.type(c);assert.equal(await page.evaluate(()=>scrollY),y,'rolagem parada em '+c);}
 assert.equal(await page.locator('.client-card').count(),1);assert.equal(await page.locator('#nav').isVisible(),false);
 await page.keyboard.press('Enter');await page.waitForTimeout(400);assert.equal(await page.locator('#nav').isVisible(),true);assert.equal(await page.evaluate(()=>document.querySelector('#main-content').style.minHeight),'');await t.done();
});
test('escolher data atualiza a tela sem recriar o campo; o ano não engole o toque seguinte',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-filter=financeMode][data-value=month]');
 const month=page.locator('[data-state=financeMonth]');await month.focus();await month.evaluate(e=>window.kept=e);
 for(const m of ['2026-03','2025-03']){await month.evaluate((e,m)=>{e.value=m;e.dispatchEvent(new Event('change',{bubbles:true}));},m);assert.equal(await page.evaluate(()=>window.kept.isConnected&&document.activeElement===window.kept),true,m);}
 // O atributo inicial do campo mantido fica o antigo; o valor na tela é o novo.
 const shown=()=>page.evaluate(()=>[document.querySelector('[data-state=financeMonth]').value,document.querySelector('#view').innerHTML.replace(/(type="month" value=")[^"]*/,'$1')]);
 const kept=await shown();assert.equal(kept[0],'2025-03');await page.evaluate(()=>{document.activeElement.blur();document.querySelector('#view').innerHTML='';});await t.go('clients');await t.go('finance');
 assert.deepEqual(await shown(),kept,'a tela atualizada é igual à refeita do zero');
 await t.tap('[data-filter=financeMode][data-value=year]');await t.tap('[data-state=financeYear]');await page.locator('[data-state=financeYear]').fill('2025');await t.tap('[data-action=new-entry]');
 assert.equal(await page.evaluate(()=>document.querySelector('#dialog').open),true);await t.done();
});
test('digitar em um campo de número troca o valor inteiro, no toque e na tecla "próximo"',async()=>{
 const t=await open(),{page}=t;await t.go('stock');await t.tap('[data-action=new-product]');await t.tap('#dialog [name=brand]');
 for(const v of ['Aurora','X10','Caju']){await page.keyboard.type(v);await page.keyboard.press('Enter');}
 await page.waitForTimeout(400);await t.tap('#dialog [name=min]');await page.waitForTimeout(60);await page.keyboard.type('5');assert.equal(await page.locator('#dialog [name=min]').inputValue(),'5');
 await t.tap('#dialog [name=price]');await page.keyboard.press('Enter');await page.waitForTimeout(60);await page.keyboard.type('7');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>Core.load().products.some(p=>p.flavor==='CAJU'));assert.equal(await page.evaluate(()=>Core.load().products.find(p=>p.flavor==='CAJU').min),7);await t.done();
});
test('tocar no meio de um nome põe o cursor ali, sem empurrar a tela',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('.client-card');await page.waitForTimeout(100);await t.tap('#dialog [data-action=edit-client]');await t.record();
 await page.locator('#dialog [name=name]').tap({position:{x:45,y:24}});const r=await t.report();assert.equal(r.pans,0);
 const at=await page.evaluate(()=>[document.activeElement.selectionStart,document.activeElement.value.length]);assert.ok(at[0]>0&&at[0]<at[1],'cursor em '+at);await t.done();
});
test('passar para a data com o teclado aberto não tira o campo do lugar',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-action=new-entry]');await t.tap('#dialog textarea');await page.waitForTimeout(500);
 const date=page.locator('#dialog input[type=date]').first(),y=()=>date.evaluate(e=>Math.round(e.getBoundingClientRect().top));await date.scrollIntoViewIfNeeded();
 const before=await y();await date.tap();for(let i=0;i<8;i++){await page.waitForTimeout(80);assert.equal(await y(),before);}
 await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(500);assert.equal(await t.reserve(),'');await t.done();
});
test('salvar faltando algo: a folha vai até o campo sem a tela saltar e o aviso aparece',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-action=new-entry]');await t.record();await page.locator('#dialog [type=submit]').tap();
 let r=await t.report();assert.equal(r.pans+r.headOff,0);assert.equal(r.hiddenAtEnd,false);assert.equal(await page.locator('#dialog-alert').isVisible(),true);assert.equal(await page.evaluate(()=>document.activeElement.matches(':invalid')),true);await t.shut();
 await t.tap('#nav [data-action=new-sale]');await t.tap('#dialog [data-action=pick-sale-product]');await page.locator('#sale-form [name=qty]').fill('99');await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(500);
 await t.record();await page.locator('#sale-form [type=submit]').tap();r=await t.report();assert.equal(r.pans+r.headOff,0);assert.equal(await page.evaluate(()=>Core.load().sales.length),1);await t.done();
});
test('data obrigatória vazia fica à vista e é apontada',async()=>{
 const t=await open({size:[375,667],keyboard:304}),{page}=t;await t.go('stock/AURORA/X10');await t.tap('[data-action=stock-add]');await t.tap('[data-action=pick-reason]');
 await page.evaluate(()=>{const d=document.querySelector('#stock-form [name=date]');d.value='';document.querySelector('#dialog-body').scrollTop=9999;});await page.locator('#stock-form [type=submit]').tap();await page.waitForTimeout(400);
 const box=await page.locator('#stock-form [name=date]').boundingBox();assert.ok(box.y>50&&box.y+box.height<667,JSON.stringify(box));assert.equal(await page.locator('#dialog-alert').isVisible(),true);await t.done();
});
test('aviso de erro com o teclado aberto não empurra o campo para trás dele',async()=>{
 const t=await open({size:[375,667],keyboard:304}),{page}=t;await t.go('stock');await t.tap('[data-action=new-product]');await t.tap('#dialog [name=brand]');
 for(const v of ['Aurora','X10','Uva','1','70','120']){await page.keyboard.type(v);await page.keyboard.press('Enter');}
 await page.waitForTimeout(500);await page.keyboard.press('Enter');await page.waitForTimeout(400);assert.match(await page.locator('#dialog-alert').innerText(),/já existe/);
 const box=await page.locator('#dialog [name=min]').boundingBox();assert.ok(box.y+box.height<=667-304+1,JSON.stringify(box));
 const y=box.y;await page.keyboard.type('3');await page.waitForTimeout(100);assert.ok(Math.abs((await page.locator('#dialog [name=min]').boundingBox()).y-y)<=60);await t.done();
});
test('"Salvar e adicionar outro" confirma o sabor acima do teclado',async()=>{
 for(const [size,keyboard] of [[[375,667],304],[[390,844],336]]){
  const t=await open({size,keyboard}),{page}=t;await t.go('stock/AURORA/X10');await t.tap('[data-action=new-variant]');await t.tap('#dialog [name=flavor]');await page.keyboard.type('Caju');await page.waitForTimeout(400);
  await page.locator('#dialog [name=again]').tap();await page.waitForTimeout(600);const box=await page.locator('#flavor-status').boundingBox();assert.match(await page.locator('#flavor-status').innerText(),/CAJU/);assert.ok(box.y>0&&box.y+box.height<=size[1]-keyboard,JSON.stringify(box));await t.done();
 }
});
test('buscas das telas: o resultado aparece acima do teclado e o primeiro toque nele abre o certo',async()=>{
 for(const [route,field,text,row,shown] of [['clients','clientSearch','cliente 07','.client-card',/Cliente 07/],['sales','saleSearch','cliente 00','#sale-results .list-card',/Cliente 00/],['stock','stockSearch','uva','#stock-results .stock-info',/UVA/]]){
  const t=await open(),{page}=t;await t.go(route);await t.tap('[data-state='+field+']');await page.waitForTimeout(450);await page.keyboard.type(text);await page.waitForTimeout(100);
  const box=await page.locator(row).first().boundingBox(),room=await page.evaluate(()=>innerHeight-sim.now+sim.vv.offsetTop);assert.ok(box.y+Math.min(box.height,60)<=room,route+' '+JSON.stringify(box)+' '+room);
  await page.locator(route==='sales'?'#sale-results [data-action=view-sale]':row).first().tap();await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.querySelector('#dialog').open),true,route);assert.match(await page.locator('#dialog').innerText(),shown);await t.done();
 }
});
test('subida informada em etapas: o campo não escorrega',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('[data-action=new-client]');
 await page.evaluate(()=>{const steps=[120,200,280,336];document.addEventListener('focusin',()=>steps.forEach((k,i)=>setTimeout(()=>{Object.defineProperty(sim.vv,'height',{get:()=>innerHeight-k,configurable:true});sim.vv.dispatchEvent(new Event('resize'));},40+i*50)),{once:true});});
 await t.record();await t.tap('#dialog textarea');const r=await t.report(900);assert.equal(r.hiddenAtEnd,false);assert.equal(r.jumps,0);await t.done();
});
test('campo ainda em foco com o teclado baixo: tocar nele de novo conta como toque nele',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-action=new-entry]');await t.tap('#dialog [name=notes]');await page.waitForTimeout(400);
 await page.evaluate(()=>{Object.defineProperty(sim.vv,'height',{get:()=>innerHeight,configurable:true});sim.vv.dispatchEvent(new Event('resize'));});await page.waitForTimeout(3000);assert.equal(await t.reserve(),'','sem teclado, sem sobra');
 await page.evaluate(()=>document.addEventListener('click',e=>window.hit=e.target.name,true));await t.tap('#dialog [name=notes]');await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.hit),'notes');assert.notEqual(await t.reserve(),'','o espaço é reservado de novo');await t.done();
});
test('trocar para o teclado de números, mais baixo, não mexe nos botões da ficha',async()=>{
 const t=await open(),{page}=t;await t.go('stock/AURORA/X10');await t.tap('[data-action=new-variant]');await t.tap('#dialog [name=flavor]');await page.keyboard.type('Caju');await page.waitForTimeout(400);
 await page.evaluate(()=>{sim.size=291;});await t.tap('#dialog [name=price]');await page.waitForTimeout(60);await page.evaluate(()=>{const b=document.querySelector('#dialog-body');b.scrollTop=b.scrollHeight;});
 const y=()=>page.evaluate(()=>Math.round(document.querySelector('#dialog [name=again]').getBoundingClientRect().top)),first=await y();
 for(let i=0;i<20;i++){await page.waitForTimeout(50);assert.equal(await y(),first);}
 await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(600);assert.equal(await t.reserve(),'');await t.done();
});
