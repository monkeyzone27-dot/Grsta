'use strict';
/* Um teste para cada defeito encontrado na auditoria de 30/12/2026. */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),Core=require('./core.js');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json'};
let server,url,browser;
const serve=name=>{const f=path.join(__dirname,name||'index.html');return /^[\w-]*\.?\w*$/.test(name)&&fs.existsSync(f)&&fs.statSync(f).isFile()?{status:200,contentType:mime[path.extname(f)]||'text/plain',body:fs.readFileSync(f)}:{status:404,body:''};};
before(async()=>{
 server=http.createServer((q,r)=>{const x=serve(new URL(q.url,'http://x').pathname.slice(1));r.writeHead(x.status,{'Content-Type':x.contentType||'text/plain'});r.end(x.body);});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));url='http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||[chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f)),args:['--no-sandbox']});
});
after(async()=>{await browser?.close();server?.close();});
function shop(){let d=Core.empty();for(const f of ['CAJU','LIMÃO','UVA'])d=Core.addProduct(d,{brand:'AURORA',model:'X10',flavor:f,qty:9,cost:7000,price:12000,min:2});for(let i=0;i<6;i++)d=Core.addClient(d,{name:'Cliente '+i,phone:'(83) 98120-100'+i});return d;}
async function open({data=shop(),clock,init,at=url,route}={}){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Fortaleza'}),page=await context.newPage(),errors=[],asked=[];
 page.on('pageerror',e=>errors.push(e.message));const t={page,asked,answer:true};page.on('dialog',d=>{asked.push(d.message());const a=typeof t.answer==='function'?t.answer(d.message()):t.answer;return a?d.accept():d.dismiss();});
 if(route)await route(context);if(init)await page.addInitScript(init);if(clock)await page.clock.install({time:new Date(clock)});
 await page.goto(at);if(data){await page.evaluate(d=>localStorage.setItem(Core.KEY,JSON.stringify(d)),data);await page.reload();}
 return Object.assign(t,{go:async r=>{await page.evaluate(r=>location.hash=r,r);await page.waitForFunction(r=>location.hash==='#'+r,r);},tap:s=>page.locator(s).locator('visible=true').first().tap(),db:()=>page.evaluate(()=>Core.load()),
  opened:()=>page.evaluate(()=>document.querySelector('#dialog').open),alert:()=>page.locator('#dialog-alert').innerText(),done:async()=>{assert.deepEqual(errors,[]);await context.close();}});
}
const startSale=async t=>{await t.tap('#nav [data-action=new-sale]');await t.tap('#dialog [data-action=pick-sale-product]');};

/* Regras */
test('mudar o custo por um sabor não troca o preço nem o mínimo padrão do modelo',()=>{
 let d=shop();const [caju,limao]=d.products;
 d=Core.updateProduct(d,caju.id,{cost:7500,price:15000,min:4});
 assert.deepEqual([d.catalog.models[0].cost,d.catalog.models[0].price,d.catalog.models[0].min],[7500,12000,2]);assert.ok(d.products.every(p=>p.cost===7500));
 d=Core.updateCatalogModel(d,'AURORA','X10',{cost:7500,price:13000,min:5});
 const by=id=>d.products.find(p=>p.id===id);assert.deepEqual([by(caju.id).price,by(caju.id).min],[15000,4],'valor próprio continua');assert.deepEqual([by(limao.id).price,by(limao.id).min],[13000,5],'quem usava o padrão acompanha');
 d=Core.addProduct(d,{brand:'AURORA',model:'X10',flavor:'KIWI',qty:1,cost:8000,price:20000,min:9});assert.deepEqual([d.catalog.models[0].cost,d.catalog.models[0].price,d.catalog.models[0].min],[8000,13000,5]);
});
test('movimento antigo feito depois das 21h fica no dia certo',()=>{
 const p={id:'1',brand:'A',model:'B',flavor:'C',qty:1,cost:'1,00',min:1};
 const d=Core.importData(Core.empty(),{version:3,catalog:{brands:['A'],models:[]},products:[p],history:[{id:'h',date:'2026-05-02T01:30:00.000Z',productId:'1',brand:'A',model:'B',flavor:'C',delta:1,from:0,to:1,reason:'Entrada'}]},'stock');
 assert.equal(d.movements[0].date,'2026-05-01');
});
test('lista de clientes com telefone estragado pelo Excel ou sem nome é recusada com explicação',()=>{
 assert.throws(()=>Core.importData(Core.empty(),'Nome;Telefone\nAna;5,58399E+12','clients'),/Ana.*formate a coluna Telefone como texto/);
 assert.throws(()=>Core.importData(Core.empty(),'Nome;Telefone\nAna;83988887777\n;83988886666','clients'),/linha sem nome.*83988886666/);
});
test('vender mais do que há em estoque diz quanto há',()=>{const d=shop();assert.throws(()=>Core.saveSale(d,{items:[{productId:d.products[0].id,qty:99}]}),/Estoque insuficiente: X10 \/ CAJU\. Há 9 un\./);});

test('gravação: um emoji não dobra o espaço, e o que se lê é exatamente o que foi gravado',()=>{
 let text='';global.localStorage={setItem:(k,v)=>{text=v;},getItem:()=>text,removeItem(){}};
 const chars=['a','é','"','\\\\','\n','💜','“','—','\u2028','Ā','\u0001','<',"'"],word=n=>Array.from({length:n},(_,i)=>chars[(n*7+i*i*5)%chars.length]).join('');
 try{let d=shop();for(let i=0;i<230;i++){d=Core.addClient(d,{name:'P'+i+' '+word(i%9),phone:'',notes:word(i%17)});}
  for(let i=0;i<9;i++)d=Core.saveSale(d,{clientId:d.clients[i].id,payment:i%3?'Pix':'Outro 💜',notes:word(i+4),items:[{productId:d.products[0].id,qty:1}]});
  for(const x of [Core.empty(),shop(),d]){Core.save(x);assert.doesNotMatch(text,/[^\u0000-\u00ff]/);assert.equal(JSON.stringify(JSON.parse(text)),JSON.stringify(x));assert.deepEqual(Core.load(),JSON.parse(JSON.stringify(x)));}
 }finally{delete global.localStorage;}
});

/* Dia que vira, gestos e toques */
test('venda aberta à noite e confirmada depois da meia-noite vale para o dia novo, e o Caixa acompanha',async()=>{
 const t=await open({clock:'2027-01-31T23:50:00-03:00'}),{page}=t;await t.go('finance');await t.go('dashboard');await t.tap('#nav [data-action=new-sale]');await page.clock.runFor(20*60e3);
 await t.tap('#dialog [data-action=pick-sale-product]');await t.tap('#sale-form [type=submit]');await page.waitForFunction(()=>Core.load().sales.length===1);assert.equal((await t.db()).sales[0].date,'2027-02-01');
 await t.tap('#dialog [data-action=close-dialog]');await t.go('finance');assert.equal(await page.locator('[data-state=financeMonth]').inputValue(),'2027-02');await t.done();
});
test('virada do dia: data escolhida à mão e venda em edição não mudam',async()=>{
 const t=await open({clock:'2027-01-31T23:50:00-03:00'}),{page}=t;await startSale(t);await page.evaluate(()=>{const d=document.querySelector('#sale-form').elements.date;d.closest('details').open=true;d.value='2027-01-30';d.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.clock.runFor(20*60e3);await t.tap('#sale-form [type=submit]');await page.waitForFunction(()=>Core.load().sales.length===1);assert.equal((await t.db()).sales[0].date,'2027-01-30');await t.done();
});
test('gesto de voltar ou avançar no meio de uma edição pergunta antes de descartar; sem mudança, não pergunta',async()=>{
 const t=await open(),{page}=t;await t.go('sales');await startSale(t);await t.tap('#sale-form [type=submit]');await t.tap('#dialog [data-action=close-dialog]');t.asked.length=0;
 await t.tap('[data-action=edit-sale]');await t.tap('#dialog-close');assert.equal(await t.opened(),false);assert.deepEqual(t.asked,[],'nada mudou');
 await t.tap('[data-action=edit-sale]');await t.tap('#dialog [data-action=qty-plus]');t.answer=false;await page.goBack();await page.waitForTimeout(250);
 assert.match(t.asked[0],/Descartar as alterações/);assert.equal(await t.opened(),true);assert.equal(await page.evaluate(()=>location.hash),'#sales');assert.equal(await page.locator('#dialog [name=qty]').inputValue(),'2');
 t.answer=true;await t.tap('#dialog-close');await page.goBack();await page.waitForFunction(()=>location.hash!=='#sales');t.asked.length=0;t.answer=false;
 await t.tap('[data-action=new-client]');await t.tap('#dialog [name=name]');await page.keyboard.type('Rita');await page.goForward();await page.waitForTimeout(250);assert.equal(t.asked.length,1);assert.equal(await page.locator('#dialog [name=name]').inputValue(),'Rita');await t.done();
});
test('segundo toque de um toque duplo em Salvar não abre a tela de trás',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('.client-card');await t.tap('#dialog [data-action=edit-client]');const b=await page.locator('#dialog [type=submit]').boundingBox();
 for(let i=0;i<2;i++)await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(300);assert.equal(await t.opened(),false);
 await page.waitForTimeout(300);await t.tap('.client-card');assert.equal(await t.opened(),true,'o toque seguinte vale');await t.done();
});
test('voltar devolve a posição da lista, e tocar na aba atual sobe ao começo',async()=>{
 let d=shop();for(let i=10;i<80;i++)d=Core.addClient(d,{name:'Pessoa '+i,phone:''});const t=await open({data:d}),{page}=t;
 await t.go('clients');await t.tap('[data-action=show-more]');await page.evaluate(()=>scrollTo(0,3000));await page.waitForTimeout(50);const y=await page.evaluate(()=>scrollY);assert.ok(y>2500);
 await t.go('finance');await page.goBack();await page.waitForFunction(()=>location.hash==='#clients');await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>scrollY),y);
 await t.tap('#nav a[href="#clients"]');assert.equal(await page.evaluate(()=>scrollY),0);await t.done();
});

test('"Ver pedido" rola só a lista: título e botão de confirmar ficam no lugar, também deitado',async()=>{
 const t=await open(),{page}=t;await page.setViewportSize({width:844,height:390});await startSale(t);const top=()=>page.evaluate(()=>['.dialog-head','.sale-checkout'].map(s=>Math.round(document.querySelector('#dialog '+s).getBoundingClientRect().top))),first=await top();
 await t.tap('[data-action=view-sale-order]');await page.waitForTimeout(80);assert.deepEqual(await top(),first);assert.ok(await page.evaluate(()=>{const r=document.querySelector('#sale-order-title').getBoundingClientRect();return r.top>40&&r.bottom<300;}));await t.done();
});

/* Preços e valores */
test('produto sem preço: aparece assim em Vender e a venda por R$ 0,00 só passa com confirmação',async()=>{
 const t=await open({data:Core.updateCatalogModel(shop(),'AURORA','X10',{cost:7000,price:0,min:2})}),{page}=t;await startSale(t);assert.match(await page.locator('#sale-product-results').innerText(),/Sem preço/);
 t.answer=false;await t.tap('#sale-form [type=submit]');await page.waitForTimeout(100);assert.match(t.asked[0],/CAJU está com preço R\$ 0,00/);assert.equal((await t.db()).sales.length,0);
 t.answer=true;await t.tap('#sale-form [type=submit]');await page.waitForFunction(()=>Core.load().sales.length===1);await t.done();
});
test('pedido recuperado com o preço apagado volta com o preço do produto, e avisa se a quantidade diminuiu',async()=>{
 const t=await open(),{page}=t;await startSale(t);await page.locator('#dialog [name=qty]').fill('5');await page.locator('#dialog [name=price]').fill('');
 await page.evaluate(()=>{const d=Core.load();localStorage.setItem(Core.KEY,JSON.stringify(Core.adjustStock(d,d.products[0].id,-6,'Perda')));});await page.reload();await t.tap('[data-action=resume-sale]');
 assert.equal(await page.locator('#dialog [name=price]').inputValue(),'120,00');assert.match(await page.locator('.draft-notice').innerText(),/CAJU: 3 em vez de 5/);await t.done();
});
test('lançamento de R$ 0,00 é recusado e prejuízo não aparece em verde',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.tap('[data-action=new-entry]');await page.locator('#dialog [name=description]').fill('Aluguel');await t.tap('#dialog [type=submit]');assert.match(await t.alert(),/Informe o valor/);assert.equal((await t.db()).entries.length,0);
 await page.locator('#dialog [name=amount]').fill('50');await t.tap('#dialog [type=submit]');await page.waitForFunction(()=>Core.load().entries.length===1);
 assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.mini-stat')].find(e=>/^Lucro/.test(e.textContent)).dataset.tone),'danger');await t.done();
});
test('movimentos do produto: o mais novo primeiro',async()=>{
 let d=shop();const id=d.products[0].id;for(let i=0;i<15;i++){d=Core.adjustStock(d,id,1,'Reposição '+i);d.movements.at(-1).recordedAt=new Date(Date.now()+i*1000).toISOString();}
 const t=await open({data:d});await t.go('stock/AURORA/X10');await t.tap('[data-action=view-product]');assert.match(await t.page.locator('#dialog .list-card').first().innerText(),/Reposição 14[\s\S]*saldo 24/);await t.done();
});
test('telefone com 0 na frente é acertado, e número estrangeiro não vira brasileiro',async()=>{
 const t=await open(),{page}=t;await t.go('clients');for(const [name,typed] of [['Zero','083981201999'],['Fora','+1 415 555 0100']]){await t.tap('[data-action=new-client]');await page.locator('#dialog [name=name]').fill(name);await page.locator('#dialog [name=phone]').fill(typed);await t.tap('#dialog [type=submit]');await page.waitForFunction(n=>Core.load().clients.some(c=>c.name===n),name);}
 assert.equal((await t.db()).clients.find(c=>c.name==='Zero').phone,'(83) 98120-1999');await page.locator('[data-state=clientSearch]').fill('fora');await t.tap('.client-card');assert.equal(await page.locator('#dialog a[href*="wa.me"]').getAttribute('href'),'https://wa.me/14155550100');await t.done();
});

/* Cópias, importação e dados estranhos */
const copied=page=>page.evaluate(async()=>{for(let i=0;i<40;i++){if((await Vault.list()).length)return true;await new Promise(r=>setTimeout(r,50));}return false;});
test('dados sumiram do aparelho: o Início oferece a cópia automática, e ela volta inteira',async()=>{
 const t=await open(),{page}=t;await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.ok(await copied(page));const before=await t.db();
 await page.evaluate(()=>localStorage.clear());await page.reload();await page.locator('.banner [data-action=restore-copy]').waitFor();assert.match(await page.locator('.banner').innerText(),/6 clientes, 3 produtos/);
 // Cadastrar algo antes de restaurar não pode apagar a cópia boa do dia.
 await t.tap('.dashboard-shortcuts [data-action=new-client]');await page.locator('#dialog [name=name]').fill('Novo');await t.tap('#dialog [type=submit]');await page.waitForFunction(()=>Core.load().clients.length===1);await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 await page.waitForFunction(async()=>(await Vault.list()).length===2);await t.go('settings');await page.locator('#vault-list article',{hasText:'6 clientes'}).locator('button').tap();await page.waitForFunction(()=>Core.load().clients.length===6);assert.deepEqual(await t.db(),before);await t.done();
});
test('experimentar várias cópias seguidas não perde o estado de antes',async()=>{
 const t=await open(),{page}=t;await page.evaluate(async()=>{let d=Core.empty();for(let i=0;i<6;i++){d=Core.addClient(d,{name:'Velho '+i,phone:''});await Vault.daily(JSON.stringify(d),'2026-01-0'+(i+1),{clients:i+1,products:0,sales:0});}});const before=JSON.stringify(await t.db());
 await t.go('settings');for(let i=1;i<=6;i++){await page.locator('#vault-list article',{hasText:new RegExp('Cópia diária: '+i+' cliente')}).locator('button').tap();await page.waitForFunction(n=>Core.load().clients.length===n,i);await page.waitForTimeout(80);}
 assert.ok(await page.evaluate(async raw=>{for(const x of await Vault.list())if(await Vault.read(x.id)===raw)return true;return false;},before));await t.done();
});
test('apagar marca sem conseguir guardar a cópia pergunta de novo e não promete desfazer',async()=>{
 const t=await open({init:()=>Object.defineProperty(window,'indexedDB',{value:undefined})}),{page}=t;await t.go('stock/AURORA');t.answer=m=>!/Apagar mesmo assim/.test(m);await t.tap('[data-action=delete-brand]');await page.waitForTimeout(150);assert.match(t.asked.at(-1),/Não foi possível guardar a cópia/);assert.equal((await t.db()).products.length,3);
 t.answer=true;await t.tap('[data-action=delete-brand]');await page.waitForFunction(()=>!Core.load().products.length);assert.doesNotMatch(await page.locator('#toast').innerText(),/desfazer/);await t.done();
});
test('planilha do Windows mantém os acentos, e arquivo vazio é avisado',async()=>{
 const t=await open(),{page}=t;await t.go('settings');await page.locator('#import-form [name=file]').setInputFiles({name:'v.csv',mimeType:'text/csv',buffer:Buffer.from('')});await page.evaluate(()=>document.querySelector('#import-form').requestSubmit());await page.waitForFunction(()=>/vazio/.test(document.querySelector('#toast').textContent));
 await page.locator('#import-form [name=file]').setInputFiles({name:'c.csv',mimeType:'text/csv',buffer:Buffer.from('Nome;Telefone\r\nJosé Conceição;83977776666','latin1')});await page.evaluate(()=>document.querySelector('#import-form').requestSubmit());await page.waitForFunction(()=>Core.load().clients.some(c=>c.name==='José Conceição'));await t.done();
});
test('backup com texto malicioso no saldo ou pagamento numérico não quebra nenhuma tela',async()=>{
 let d=shop();d=Core.saveSale(d,{items:[{productId:d.products[0].id,qty:1}]});d.sales[0].payment=5;const m=d.movements.find(m=>m.productId===d.products[0].id);delete m.from;m.to='<b id=mal>1</b>';
 const t=await open({data:d});assert.match(await t.page.locator('.home-recent').innerText(),/, 5/);await t.go('stock/AURORA/X10');await t.tap('[data-action=view-product]');assert.equal(await t.page.locator('#mal').count(),0);await t.done();
});
test('dois toques em Salvar backup abrem um menu só, e cancelar não conta como backup feito',async()=>{
 const t=await open({init:()=>{Object.defineProperty(navigator,'userAgent',{value:'iPhone'});window.shares=0;navigator.canShare=()=>true;navigator.share=()=>{window.shares++;return new Promise((_,no)=>window.cancelShare=()=>no(Object.assign(new Error('x'),{name:'AbortError'})));};}}),{page}=t;
 await t.go('settings');await t.tap('#view [data-action=export]');await t.tap('#view [data-action=export]');assert.equal(await page.evaluate(()=>window.shares),1);await page.evaluate(()=>window.cancelShare());await page.waitForTimeout(80);assert.match(await page.locator('#view').innerText(),/Nenhum backup salvo/);await t.done();
});

/* Servidor opcional */
test('no GitHub Pages não há sincronização, e a chave nunca sai do aparelho',async()=>{
 const seen=[];const t=await open({data:null,at:'https://loja.github.io/app/',route:c=>c.route('https://loja.github.io/**',r=>{const u=new URL(r.request().url());seen.push(u.pathname);return r.fulfill(serve(u.pathname.replace('/app/','')));})});
 await t.go('settings');assert.equal(await t.page.locator('#sync-token').count(),0);assert.ok(!seen.some(x=>x.includes('/api/')));await t.done();
});
test('depois de reabrir o app, dá para enviar as novidades sem ter de baixar por cima delas',async()=>{
 let state={revision:0,data:null};const t=await open({route:c=>c.route('**/api/state',async r=>{if(r.request().method()==='PUT'){const b=r.request().postDataJSON();if(b.revision!==state.revision)return r.fulfill({status:409,json:{}});state={revision:state.revision+1,data:b.data};return r.fulfill({json:{revision:state.revision}});}return r.fulfill({json:state});})}),{page}=t;
 const act=async(a,text)=>{await page.locator('#sync-token').fill('chave');await t.tap('[data-action='+a+']');await page.waitForFunction(x=>new RegExp(x).test(document.querySelector('#sync-msg').textContent),text);};
 await t.go('settings');await act('sync-get','Servidor vazio');await t.tap('[data-action=sync-put]');await page.waitForFunction(()=>/Cópia enviada/.test(document.querySelector('#sync-msg').textContent));
 await page.evaluate(()=>Core.save(Core.addClient(Core.load(),{name:'Dia 2',phone:''})));await page.reload();t.asked.length=0;await act('sync-get','seu último envio');assert.deepEqual(t.asked,[]);await t.tap('[data-action=sync-put]');await page.waitForFunction(()=>/Cópia enviada/.test(document.querySelector('#sync-msg').textContent));
 assert.equal(state.revision,2);assert.ok(state.data.clients.some(c=>c.name==='Dia 2'));
 // Outro aparelho enviou: aí sim é preciso escolher.
 state={revision:3,data:Core.addClient(state.data,{name:'Outro aparelho',phone:''})};t.answer=false;await act('sync-get','cancelado');assert.match(t.asked.at(-1),/dados diferentes/);await t.done();
});

/* Achados da fiscalização das próprias correções */
test('Compartilhar que nunca responde não deixa Salvar backup mudo',async()=>{
 const t=await open({clock:Date.now(),init:()=>{Object.defineProperty(navigator,'userAgent',{value:'iPhone'});window.shares=0;navigator.canShare=()=>true;navigator.share=()=>{window.shares++;return window.shares===1?new Promise(()=>{}):Promise.resolve();};}}),{page}=t;
 await t.go('settings');await t.tap('#view [data-action=export]');await page.clock.runFor(4500);await t.tap('#view [data-action=export]');assert.equal(await page.evaluate(()=>window.shares),2);await page.waitForFunction(()=>/hoje/.test(document.querySelector('#view').textContent));await t.done();
});
test('sair de uma lista pela aba Estoque também guarda a posição dela',async()=>{
 let d=shop();for(let i=10;i<80;i++)d=Core.addClient(d,{name:'Pessoa '+i,phone:''});const t=await open({data:d}),{page}=t;await t.go('clients');await page.evaluate(()=>scrollTo(0,900));await page.waitForTimeout(50);await t.tap('#nav a[href="#stock"]');await page.waitForFunction(()=>location.hash==='#stock');await page.goBack();await page.waitForFunction(()=>location.hash==='#clients');await page.waitForTimeout(60);assert.equal(await page.evaluate(()=>scrollY),900);await t.done();
});
test('lançamento antigo de R$ 0,00 ainda pode ser corrigido, e 0800 não perde o zero',async()=>{
 let d=Core.saveEntry(shop(),{type:'expense',date:Core.today(),description:'Velho',amount:0});d=Core.addClient(d,{name:'Central',phone:''});const t=await open({data:d}),{page}=t;await t.go('finance');await t.tap('[data-action=edit-entry]');await page.locator('#dialog [name=description]').fill('Corrigido');await t.tap('#dialog [type=submit]');await page.waitForFunction(()=>Core.load().entries[0].description.endsWith('Corrigido'));
 await t.go('clients');await page.locator('[data-state=clientSearch]').fill('central');await t.tap('.client-card');await t.tap('#dialog [data-action=edit-client]');await page.locator('#dialog [name=phone]').fill('0800 729 0722');await t.tap('#dialog [type=submit]');await page.waitForFunction(()=>Core.load().clients.some(c=>c.phone.replace(/\D/g,'')==='08007290722'));await t.done();
});
test('loja só com marcas e modelos também ganha cópia antes de apagar',async()=>{
 const t=await open({data:Core.addCatalogBrand(Core.empty(),'Aurora')}),{page}=t;await t.go('stock/AURORA');await t.tap('[data-action=delete-brand]');await page.waitForFunction(()=>!Core.load().catalog.brands.length);assert.ok(await page.evaluate(async()=>(await Vault.list()).some(x=>x.kind==='checkpoint')));await t.done();
});
test('cópia lenta ao apagar marca: se a pessoa foi para outra tela, nada é apagado nem fechado',async()=>{
 const t=await open({init:()=>{addEventListener('DOMContentLoaded',()=>{const real=Vault.list;Vault.list=()=>new Promise(r=>setTimeout(()=>r(real()),700));});}}),{page}=t;await t.go('stock/AURORA');await t.tap('[data-action=delete-brand]');await t.go('clients');await t.tap('[data-action=new-client]');await page.waitForTimeout(1100);
 assert.equal(await t.opened(),true);assert.equal(await page.evaluate(()=>location.hash),'#clients');assert.equal((await t.db()).products.length,3);await t.done();
});
test('pedido mexido depois da meia-noite e recuperado vale para hoje',async()=>{
 const t=await open({clock:'2027-01-31T23:50:00-03:00'}),{page}=t;await startSale(t);await page.clock.runFor(20*60e3);await t.tap('#dialog [data-action=qty-plus]');await page.reload();await t.tap('[data-action=resume-sale]');assert.equal(await page.locator('#sale-form [name=date]').inputValue(),'2027-02-01');await t.done();
});
test('dados mudados em outra aba nunca são gravados por cima, e banco incoerente não é gravado',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.tap('[data-action=new-client]');await page.locator('#dialog [name=name]').fill('Desta aba');await page.evaluate(()=>localStorage.setItem(Core.KEY,JSON.stringify(Core.addClient(Core.load(),{name:'Da outra aba',phone:''}))));
 await t.tap('#dialog [type=submit]');assert.match(await t.alert(),/mudaram em outra aba/);assert.ok((await t.db()).clients.some(c=>c.name==='Da outra aba'));
 assert.equal(await page.evaluate(()=>{const d=Core.load();d.products[0].qty=-1;try{Core.save(d);return 'gravou';}catch{return Core.load().products[0].qty;}}),9);await t.done();
});
test('apagar o mês do Caixa não tira o campo de uso, e ele volta ao período mostrado',async()=>{
 const t=await open(),{page}=t;await t.go('finance');const f=page.locator('[data-state=financeMonth]'),was=await f.inputValue();await f.focus();await page.evaluate(()=>{const e=document.activeElement;e.value='';e.dispatchEvent(new Event('change',{bubbles:true}));});assert.equal(await page.evaluate(()=>document.activeElement.dataset.state),'financeMonth');await page.evaluate(()=>document.activeElement.blur());assert.equal(await f.inputValue(),was);await t.done();
});
