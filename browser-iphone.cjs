// Situações de uso no iPhone, em navegador real (Playwright + Chromium em modo celular) e dados fictícios.
// Uso: node --test browser-iphone.cjs   (CHROMIUM_PATH=/caminho se o navegador estiver em outro lugar)
// Chromium não é o Safari: teclado, compartilhamento e aparelho iPhone são simulados aqui.
'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),Core=require('./core.js');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png'};
const {stamp,apply}=require('./versao.cjs'),{createHash}=require('node:crypto');
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
let server,url,browser,release='';
before(async()=>{
 server=http.createServer((q,r)=>{
  const name=new URL(q.url,'http://x').pathname.replace(/^\//,'')||'index.html',file=path.join(__dirname,name);
  if(!/^[\w-]+\.(html|css|js|json|png)$/.test(name)||!fs.existsSync(file)){r.writeHead(404);return r.end();}
  let body=fs.readFileSync(file);
  const titled=x=>Buffer.from(String(x).replace('<title>','<title>['+release+'] '));
  if(name==='index.html'&&release)body=titled(body);
  // A versão nova traz a impressão digital da página nova, como "node versao.cjs" faria.
  if(name==='sw.js'&&release){const {hashes}=stamp();hashes['index.html']=createHash('sha256').update(titled(fs.readFileSync(path.join(__dirname,'index.html')))).digest('hex');body=Buffer.from(apply(String(body),{hashes,release}));}
  r.writeHead(200,{'Content-Type':mime[path.extname(name)],'Cache-Control':'no-store'});r.end(body);
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));url='http://127.0.0.1:'+server.address().port+'/';
 const executablePath=process.env.CHROMIUM_PATH||[chromium.executablePath(),'/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f));
 browser=await chromium.launch({executablePath,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();server?.close();});

const reais=v=>Core.money(v).replace(/\u00a0/g,' ');
function store(){
 let d=Core.empty();
 for(const [model,flavor,qty] of [['X10','MENTA GELADA',5],['X10','UVA',3],['V80','MENTA',9],['V80','LIMÃO',0]])d=Core.addProduct(d,{brand:'AURORA',model,flavor,qty,cost:7000,price:12000,min:2});
 d=Core.addClient(d,{name:'Ana Lima',phone:'(83) 98120-1840'});
 return Core.addClient(d,{name:'Beto Dantas',phone:'(83) 98888-0000'});
}
async function open({data=store(),sw='block',init,context:extra={},accept=true}={}){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'pt-BR',userAgent:IPHONE,serviceWorkers:sw,reducedMotion:'reduce',acceptDownloads:true,...extra});
 const page=await context.newPage(),errors=[],dialogs=[];
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy/i.test(m.text()))errors.push(m.text());});
 page.on('dialog',d=>{dialogs.push(d.message());return page.accept===false?d.dismiss():d.accept();});page.accept=accept;
 if(init)await page.addInitScript(init);
 await page.goto(url);
 if(data){await page.evaluate(d=>localStorage.setItem(Core.KEY,JSON.stringify(d)),data);await page.reload();}
 const db=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Core.KEY)));
 const go=async r=>{await page.evaluate(r=>location.hash=r,r);await page.waitForFunction(r=>document.querySelector('#main-content').dataset.module===r,r);};
 const act=(a,id,scope='')=>page.locator(scope+' [data-action="'+a+'"]'+(id!==undefined?'[data-id="'+id+'"]':'')+':visible').first().click();
 return {page,context,errors,dialogs,db,go,act,sell:()=>page.locator('#nav [data-action=new-sale]').click(),done:async()=>{assert.deepEqual(errors,[]);await context.close();}};
}

test('teclado: "Buscar" fecha o teclado e nunca confirma a venda',async()=>{
 const t=await open(),{page}=t;await t.sell();await t.act('pick-sale-product',undefined,'#dialog');
 await page.locator('#sale-product-search').fill('uva');await page.keyboard.press('Enter');
 assert.equal((await t.db()).sales.length,0);assert.equal(await page.evaluate(()=>document.activeElement.id==='sale-product-search'),false);
 await page.locator('#sale-form [name=price]').first().focus();await page.keyboard.press('Enter');
 assert.equal((await t.db()).sales.length,0);
 await page.locator('#sale-form [type=submit]').click();await page.waitForFunction(()=>Core.load().sales.length===1);
 await t.done();
});
test('busca: palavras em qualquer ordem, sem acento, e telefone só com números',async()=>{
 const t=await open(),{page}=t;await t.sell();
 const count=async q=>{await page.locator('#sale-product-search').fill(q);return page.locator('.sale-product-option').count();};
 assert.equal(await count('x10 menta'),1);assert.equal(await count('menta aurora'),2);assert.equal(await count('limao'),0,'zerado não aparece para venda');assert.equal(await count('zzz'),0);
 await page.locator('#dialog-close').click();await t.go('clients');
 for(const q of ['83981201840','98120-1840','lima ana']){await page.locator('[data-state=clientSearch]').fill(q);assert.equal(await page.locator('.client-card').count(),1,q);}
 await t.done();
});
test('valores: vírgula, ponto de milhar, formatação ao sair e recusa de texto inválido',async()=>{
 const t=await open(),{page}=t;await t.go('finance');await t.act('new-entry');
 const amount=page.locator('[name=amount]');assert.equal(await amount.getAttribute('inputmode'),'decimal');
 await page.locator('#dialog [name=description]').fill('Aluguel');
 await amount.fill('abc');await page.locator('#dialog [type=submit]').click();assert.equal((await t.db()).entries.length,0);
 await amount.fill('1.234,5');await page.locator('#dialog [name=description]').focus();
 await amount.fill('1.234,56');await page.locator('#dialog [name=description]').focus();assert.equal(await amount.inputValue(),'1234,56');
 await page.locator('#dialog [type=submit]').click();await page.waitForFunction(()=>Core.load().entries.length===1);
 assert.equal((await t.db()).entries[0].amount,123456);
 // Escolher um modelo existente preenche os valores e desfaz o aviso de um valor digitado errado.
 await t.go('stock');await t.act('new-product');await page.locator('#dialog [name=cost]').fill('abc');await page.locator('#dialog [name=brand]').fill('aurora');await page.locator('#dialog [name=model]').fill('x10');await page.locator('#dialog [name=flavor]').fill('manga');
 assert.equal(await page.locator('#dialog [name=cost]').inputValue(),'70,00');await page.locator('#dialog [type=submit]').click();await page.waitForFunction(()=>Core.load().products.length===5);
 await t.done();
});
test('pedido em andamento sobrevive ao descarte do app, ao gesto de voltar e a uma falha de gravação',async()=>{
 const t=await open(),{page}=t,[p1]=(await t.db()).products;
 await t.go('stock');await t.sell();await t.act('pick-sale-product',p1.id,'#dialog');await t.act('pick-sale-product',p1.id,'#dialog');await t.act('pick-payment','Pix','#dialog');
 await page.locator('#sale-client-picker > summary').click();await page.locator('#sale-client-results button').first().click();
 const client=await page.locator('#sale-form [name=clientId]').inputValue();
 await page.goBack();await page.waitForFunction(()=>!document.querySelector('#dialog').open);
 await page.reload();await t.go('dashboard');assert.match(await page.locator('.banner').innerText(),/2 unidades, R\$\s240,00/);
 await t.act('resume-sale');
 assert.equal(await page.locator('.line-item [name=qty]').inputValue(),'2');assert.equal(await page.locator('#sale-form [name=payment]').inputValue(),'Pix');assert.equal(await page.locator('#sale-form [name=clientId]').inputValue(),client);
 // Sem espaço: mensagem clara, nada gravado, pedido intacto.
 await page.evaluate(()=>{const real=Storage.prototype.setItem;window.restore=()=>Storage.prototype.setItem=real;Storage.prototype.setItem=function(k,v){if(k===Core.KEY)throw new DOMException('quota','QuotaExceededError');return real.call(this,k,v)};});
 await page.locator('#sale-form [type=submit]').click();assert.match(await page.locator('#dialog-alert').innerText(),/Sem espaço para gravar/);
 assert.equal((await t.db()).sales.length,0);assert.equal(await page.locator('.line-item').count(),1);
 await page.evaluate(()=>restore());await page.locator('#sale-form [type=submit]').click();await page.waitForFunction(()=>Core.load().sales.length===1);
 const d=await t.db();assert.equal(d.products[0].qty,3);assert.equal(d.sales[0].clientId,client);
 assert.equal(await page.evaluate(()=>localStorage.getItem('monkey-sale-draft-v1')),null,'rascunho limpo após registrar');
 await t.done();
});
test('rascunho respeita o estoque atual, expira e nunca entra no banco nem no backup',async()=>{
 const t=await open(),{page}=t,d=await t.db(),p=d.products[0].id;
 const draft=(qty,at)=>page.evaluate(([p,qty,at])=>localStorage.setItem('monkey-sale-draft-v1',JSON.stringify({at,day:Core.today(),date:Core.today(),items:[{productId:p,qty,price:12000}],mode:'walkin',clientId:'__walkin__',payment:'',add:0,freight:0,notes:''})),[p,qty,at]);
 await draft(50,Date.now());await page.reload();await t.sell();assert.equal(await page.locator('.line-item [name=qty]').inputValue(),'5','limitado às 5 unidades em estoque');
 assert.equal((await t.db()).products[0].qty,5);
 page.accept=false;await page.locator('#dialog-close').click();assert.equal(await page.locator('.line-item').count(),1,'recusar o descarte mantém o pedido');
 page.accept=true;await page.locator('#dialog-close').click();await page.waitForFunction(()=>!document.querySelector('#dialog').open);
 await t.sell();assert.equal(await page.locator('.line-item').count(),0);await page.locator('#dialog-close').click();
 await draft(1,Date.now()-25*36e5);await page.reload();await t.sell();assert.equal(await page.locator('.line-item').count(),0,'mais de 24 horas');
 assert.deepEqual(await t.db(),d);await t.done();
});
test('fechar formulário preenchido pergunta antes; intacto fecha direto',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await t.act('new-client');await page.locator('#dialog-close').click();assert.equal(t.dialogs.length,0);
 await t.act('new-client');await page.locator('[name=name]').fill('Carla');page.accept=false;await page.locator('#dialog-close').click();assert.equal(t.dialogs.length,1);assert.equal(await page.locator('[name=name]').inputValue(),'Carla');
 await page.locator('[name=phone]').fill('83977776666');await page.locator('[name=name]').focus();assert.equal(await page.locator('[name=phone]').inputValue(),'(83) 97777-6666');
 await page.locator('#dialog [type=submit]').click();await page.waitForFunction(()=>Core.load().clients.length===3);await t.done();
});
test('backup no iPhone usa o menu Compartilhar; cancelar não conta como backup',async()=>{
 const t=await open({init:()=>{window.shared=[];window.cancel=false;Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async data=>{if(window.cancel)throw new DOMException('cancelado','AbortError');for(const f of data.files||[])window.shared.push({name:f.name,text:await f.text()});if(data.text)window.shared.push({text:data.text});}});}}),{page}=t;
 await t.go('settings');await page.evaluate(()=>window.cancel=true);await t.act('export');await page.waitForFunction(()=>/não salvo/.test(document.querySelector('#toast').textContent));
 assert.equal(await page.evaluate(()=>localStorage.getItem('monkey-central-prefs-v1')),null);
 await page.evaluate(()=>window.cancel=false);await t.act('export');await page.waitForFunction(()=>window.shared.length===1);
 const [file]=await page.evaluate(()=>window.shared);assert.match(file.name,/^monkey-gestao-backup-\d{4}-\d\d-\d\d\.json$/);assert.deepEqual(JSON.parse(file.text),await t.db());
 assert.match(await page.locator('#view').innerText(),/Último backup hoje/);
 // Comprovante: o cliente não pode ver custo nem lucro.
 await t.sell();await t.act('pick-sale-product',undefined,'#dialog');await page.locator('#sale-form [type=submit]').click();await t.act('share-receipt');await page.waitForFunction(()=>window.shared.length===2);
 const text=await page.evaluate(()=>window.shared[1].text);assert.match(text,/Total: R\$\s120,00/);assert.doesNotMatch(text,/custo|lucro|70,00|50,00/i);await t.done();
});
test('cópias automáticas: diária, antes de importar e restauração reversível',async()=>{
 const t=await open(),{page}=t,start=await t.db();
 const vault=()=>page.evaluate(()=>Vault.list());
 // A cópia diária espera uma pausa no uso; ao sair do app ela é feita na hora.
 assert.equal((await vault()).length,0);await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 for(let i=0;i<40&&!(await vault()).length;i++)await page.waitForTimeout(50);assert.equal((await vault())[0].kind,'daily');
 await t.go('settings');const other=Core.addClient(Core.empty(),{name:'Só no backup',phone:''});
 const load=async(data,name='b.json')=>{await page.locator('#import-form [name=file]').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});await page.locator('#import-form [type=submit]').click();};
 await load(other);await page.waitForFunction(()=>Core.load().clients[0]?.name==='Só no backup');
 assert.match(t.dialogs[0],/1 cliente, 0 produtos.*2 clientes, 4 produtos/s);
 const copy=(await vault()).find(x=>x.kind==='checkpoint');assert.equal(copy.reason,'Antes de restaurar um backup');
 await t.act('restore-copy',copy.id);await page.waitForFunction(()=>Core.load().clients.length===2);assert.deepEqual(await t.db(),start);
 assert.equal((await vault()).filter(x=>x.kind==='checkpoint').length,2,'o estado substituído também foi guardado');
 // Lista de contatos duas vezes: a segunda avisa que nada mudou.
 await load('Nome;Telefone\nDora;83966665555','c.csv');await page.waitForFunction(()=>Core.load().clients.length===3);
 const once=await t.db();await load('Nome;Telefone\nDora;83966665555','c.csv');await page.waitForFunction(()=>/já tinha sido importado/.test(document.querySelector('#toast').textContent));assert.deepEqual(await t.db(),once);
 // Limite de cópias.
 await page.evaluate(async()=>{for(let i=1;i<=9;i++)await Vault.daily('{}','2026-01-0'+i,null);for(let i=0;i<6;i++)await Vault.checkpoint('{}','teste',null);});
 const all=await vault();assert.equal(all.filter(x=>x.kind==='daily').length,7);assert.equal(all.filter(x=>x.kind==='checkpoint').length,4);await t.done();
});
test('armazenamento apagado com o app aberto: a próxima gravação recupera tudo',async()=>{
 const t=await open(),{page}=t;await t.go('clients');await page.evaluate(()=>localStorage.removeItem(Core.KEY));
 await t.act('new-client');await page.locator('[name=name]').fill('Carla');await page.locator('#dialog [type=submit]').click();
 await page.waitForFunction(()=>localStorage.getItem(Core.KEY));const d=await t.db();assert.equal(d.clients.length,3);assert.equal(d.products.length,4);await t.done();
});
test('virada do dia com o app aberto atualiza "Hoje" ao voltar',async()=>{
 const t=await open({data:null}),{page}=t;await page.clock.install({time:new Date('2026-03-31T23:30:00-03:00')});await page.reload();
 assert.match(await page.locator('.home-primary').innerText(),/31 de março/);
 await page.clock.setFixedTime(new Date('2026-04-01T08:00:00-03:00'));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 assert.match(await page.locator('.home-primary').innerText(),/1 de abril/);await t.go('finance');assert.equal(await page.locator('[data-state=financeMonth]').inputValue(),'2026-04');await t.done();
});
test('atualização do app só entra quando a pessoa pede e preserva os dados',async()=>{
 release='';const t=await open({sw:'allow'}),{page}=t;const before=await t.db();
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));assert.equal(await page.locator('[data-action=apply-update]').count(),0,'primeira instalação não é atualização');
 release='iphone-teste-2';await page.evaluate(async()=>{(await navigator.serviceWorker.getRegistration()).update();});
 await page.locator('[data-action=apply-update]').waitFor();assert.doesNotMatch(await page.title(),/teste-2/);
 await t.act('apply-update');await page.waitForFunction(()=>/teste-2/.test(document.title));assert.deepEqual(await t.db(),before);
 await t.context.setOffline(true);await page.reload();await page.waitForSelector('.home-primary');release='';await t.done();
});
test('teclado aberto: a folha não muda de tamanho, o campo focado fica visível e tudo volta depois',async()=>{
 const t=await open({init:()=>{const v=new EventTarget();Object.assign(v,{height:844,offsetTop:0,scale:1,width:390});Object.defineProperty(window,'visualViewport',{value:v});window.keyboard=h=>{v.height=844-h;v.dispatchEvent(new Event('resize'));return new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));};}}),{page}=t;
 await t.sell();await t.act('pick-sale-product',undefined,'#dialog');await page.locator('#sale-form details').last().locator('summary').click();await page.locator('[name=notes]').focus();
 const sizes=()=>page.evaluate(()=>['#dialog','.sale-scroll','.sale-checkout'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.top,r.height];})),before=await sizes();
 await page.evaluate(()=>keyboard(336));
 const box=await page.locator('[name=notes]').boundingBox();assert.ok(box.y>=0&&box.y+box.height<=508,'campo acima do teclado: '+JSON.stringify(box));assert.deepEqual(await sizes(),before);
 await page.evaluate(()=>document.activeElement.blur());await page.evaluate(()=>keyboard(0));assert.deepEqual(await sizes(),before);
 assert.equal(await page.evaluate(()=>document.querySelector('.sale-scroll').style.getPropertyValue('--keyboard')),'');await t.done();
});
test('estoque em níveis: marca, modelo e sabor; adicionar, renomear, apagar e voltar',async()=>{
 const t=await open(),{page}=t,title=()=>page.locator('#page-title').innerText(),titled=x=>page.waitForFunction(x=>document.querySelector('#page-title').textContent===x,x),fill=(n,v)=>page.locator('#dialog [name='+n+']').fill(v),save=()=>page.locator('#dialog .form-actions [type=submit]').click(),closed=()=>page.waitForFunction(()=>!document.querySelector('#dialog').open);
 await t.go('stock');assert.deepEqual(await page.locator('.stock-group .list-title').allInnerTexts(),['AURORA']);assert.equal(await page.locator('.stock-row').count(),0,'só marcas na entrada');
 await t.act('new-brand');await fill('brand','boreal');await save();await closed();assert.deepEqual(await page.locator('.stock-group .list-title').allInnerTexts(),['AURORA','BOREAL']);
 await page.locator('.stock-group',{hasText:'BOREAL'}).click();await titled('BOREAL');
 await t.act('new-model');await fill('model','B1');await fill('cost','50');await fill('price','90');await save();await closed();
 await page.locator('.stock-group',{hasText:'B1'}).click();await titled('B1');
 // Vários sabores seguidos, sem fechar a tela.
 await t.act('new-variant');for(const [f,q] of [['uva','2'],['menta','3']]){await fill('flavor',f);await fill('qty',q);await page.locator('#dialog [name=again]').click();await page.waitForFunction(f=>document.querySelector('#flavor-status').textContent.startsWith(f.toUpperCase()),f);assert.equal(await page.locator('#dialog [name=flavor]').inputValue(),'');}
 await fill('flavor','MENTA');await save();assert.match(await page.locator('#dialog-alert').innerText(),/já existe neste modelo/);await fill('flavor','limão');await save();await closed();
 assert.deepEqual(await page.locator('.stock-row .list-title').allInnerTexts(),['MENTA','UVA','LIMÃO'],'zerados por último');
 let d=await t.db();const mint=d.products.find(p=>p.model==='B1'&&p.flavor==='MENTA');assert.deepEqual([mint.cost,mint.price,mint.qty],[5000,9000,3]);
 await t.act('view-product',mint.id,'#view');await t.act('rename-flavor',mint.id,'#dialog');await fill('name','menta polar');await save();await closed();assert.equal((await t.db()).products.find(p=>p.id===mint.id).flavor,'MENTA POLAR');
 await t.act('edit-model');await fill('model','B1  max');await save();await closed();assert.equal(await title(),'B1 MAX');assert.match(page.url(),/B1%20MAX$/);
 // Voltar pelo botão e pelo gesto (histórico do navegador).
 await page.locator('#page-back').click();await titled('BOREAL');await page.goBack();await titled('Estoque');await page.goForward();await titled('BOREAL');
 await t.act('rename-brand');await fill('name','aurora');await save();assert.match(await page.locator('#dialog-alert').innerText(),/já existe/);await fill('name','austral');await save();await closed();assert.equal(await title(),'AUSTRAL');
 page.accept=false;await t.act('delete-brand');assert.match(t.dialogs.at(-1),/3 sabores[\s\S]*5 unidades/);assert.equal((await t.db()).products.length,7,'recusar não apaga');
 page.accept=true;await t.act('delete-brand');await titled('Estoque');d=await t.db();assert.deepEqual(d.catalog.brands,['AURORA']);assert.equal(d.products.length,4);
 await page.waitForFunction(async()=>(await Vault.list()).some(x=>/apagar a marca AUSTRAL/.test(x.reason)));
 // Voltar com uma ficha aberta fecha a ficha, pergunta se há algo digitado e não sai da tela.
 await page.evaluate(()=>location.hash='stock/AURORA/X10');await titled('X10');await t.act('new-variant');await fill('flavor','coco');page.accept=false;await page.goBack();await page.waitForTimeout(150);
 assert.equal(await title(),'X10');assert.equal(await page.locator('#dialog [name=flavor]').inputValue(),'coco');page.accept=true;await page.goBack();await closed();assert.equal(await title(),'X10');await page.goBack();await titled('Estoque');
 // Endereço de uma marca apagada cai na lista de marcas.
 await page.evaluate(()=>location.hash='stock/AUSTRAL');await page.waitForTimeout(50);assert.equal(await title(),'Estoque');
 // A busca encontra também uma marca ainda sem sabores.
 await t.act('new-brand');await fill('brand','vazia');await save();await closed();await page.locator('[data-state=stockSearch]').fill('vaz');assert.deepEqual(await page.locator('.stock-group .list-title').allInnerTexts(),['VAZIA']);
 // A busca atravessa os níveis.
 await page.locator('[data-state=stockSearch]').fill('v80 menta');assert.equal(await page.locator('.stock-row').count(),1);await page.locator('#stock-results [data-action=navigate]').click();await titled('V80');
 // Tocar na aba volta para a lista de marcas, sem a busca antiga.
 await page.locator('#nav a[href="#stock"]').click();await titled('Estoque');assert.equal(await page.locator('[data-state=stockSearch]').inputValue(),'');assert.equal(await page.locator('.stock-row').count(),0);await t.done();
});
test('seta de voltar: volta para onde a pessoa estava, como o gesto do iPhone',async()=>{
 const t=await open(),{page}=t,at=r=>page.waitForFunction(r=>location.hash===r,r);
 const tab=async r=>{await page.locator('#nav a[href="'+r+'"]').click();await at(r);};
 await tab('#finance');await page.locator('#view [data-action=navigate][data-id=sales]').click();await at('#sales');await tab('#dashboard');await page.locator('.dashboard-shortcuts [data-id=sales]').click();await at('#sales');
 await page.locator('#page-back').click();await at('#dashboard');
 await page.goBack();await page.locator('#page-back').click();await at('#finance');
 // Depois de recarregar, o caminho anterior não é conhecido, mas a seta continua certa.
 await tab('#stock');await page.locator('.stock-group').first().click();await page.locator('.stock-group').first().click();await page.waitForFunction(()=>location.hash.split('/').length===3);await page.reload();await page.locator('#page-back').click();await page.waitForFunction(()=>location.hash.split('/').length===2);await page.locator('#page-back').click();await at('#stock');await t.done();
});
test('sabor vendido e apagado vai para Arquivados e pode voltar',async()=>{
 let d=store();d=Core.saveSale(d,{items:[{productId:d.products[0].id,qty:1}]});const id=d.products[0].id,t=await open({data:d}),{page}=t;
 await t.go('stock');await page.evaluate(()=>location.hash='stock/AURORA/X10');await t.act('view-product',id,'#view');await t.act('delete-product',id,'#dialog');
 assert.match(t.dialogs[0],/4 unidades[\s\S]*Arquivados/);await page.waitForFunction(id=>Core.load().products.find(p=>p.id===id).archived,id);assert.equal((await t.db()).sales.length,1);
 await page.locator('#nav a[href="#stock"]').click();await page.locator('[data-value=archived]').click();await t.act('restore-product',id,'#view');await page.waitForFunction(id=>!Core.load().products.find(p=>p.id===id).archived,id);await t.done();
});
test('ranking: ordena, troca o critério, zera na virada do ciclo e mostra o ciclo anterior',async()=>{
 let d=store();const [ana,beto]=d.clients,p=d.products[0],start='2026-03-01';
 for(const [c,qty,price,date] of [[ana,1,30000,start],[beto,2,12000,'2026-03-05'],[beto,1,1000,'2026-03-06']])d.sales.push({id:'v'+d.sales.length,clientId:c.id,date,items:[{productId:p.id,brand:p.brand,model:p.model,flavor:p.flavor,qty,price,cost:7000}],status:'active',payment:'Pix',notes:'',add:0,freight:0,createdAt:date+'T12:00:00Z',updatedAt:''});
 for(const c of d.clients)c.createdAt=start;for(const m of d.movements)m.date=start;
 const t=await open({data:null}),{page}=t;await page.clock.setFixedTime(new Date('2026-03-30T12:00:00-03:00'));await page.evaluate(d=>localStorage.setItem(Core.KEY,JSON.stringify(d)),d);await page.reload();
 const rows=()=>page.locator('#rank-results .rank-row .list-title').allInnerTexts();
 await t.go('clients');await page.locator('[data-value=ranking]').click();assert.deepEqual(await rows(),['Ana Lima','Beto Dantas']);assert.match(await page.locator('.rank-cycle').innerText(),/Dia 30 de 30[\s\S]*Zera amanhã/);
 await page.locator('[data-value=units]').click();assert.deepEqual(await rows(),['Beto Dantas','Ana Lima']);
 await page.clock.setFixedTime(new Date('2026-03-31T08:00:00-03:00'));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 assert.deepEqual(await rows(),[]);assert.match(await page.locator('#view').innerText(),/31\/03 a 29\/04[\s\S]*Ninguém comprou/);
 await page.locator('.filter-panel summary').click();assert.deepEqual(await page.locator('.filter-panel .rank-row .list-title').allInnerTexts(),['Beto Dantas','Ana Lima']);assert.equal((await t.db()).sales.length,3);await t.done();
});
test('fluidez: confirmar uma venda lê o banco no máximo duas vezes e não recria formatadores',async()=>{
 const t=await open({init:()=>{window.count={read:0,format:0};const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='monkey-central-db-v1')count.read++;return get.call(this,k);};for(const k of ['DateTimeFormat','NumberFormat'])Intl[k]=new Proxy(Intl[k],{construct(T,a){count.format++;return new T(...a);}});for(const P of [Date,Number])for(const k of ['toLocaleString','toLocaleDateString'])if(P.prototype[k]){const f=P.prototype[k];P.prototype[k]=function(...a){count.format++;return f.apply(this,a);};}}}),{page}=t;
 await t.sell();await t.act('pick-sale-product',undefined,'#dialog');
 const used=await page.evaluate(()=>{count.read=count.format=0;document.querySelector('#sale-form').requestSubmit();return {...count};});
 assert.equal((await t.db()).sales.length,1);assert.ok(used.read<=2,'leituras: '+used.read);assert.ok(used.format<=2,'formatadores: '+used.format);await t.done();
});
test('listas longas: 30 por vez, todas alcançáveis, totais corretos',async()=>{
 let d=store();const day=Core.today();
 for(let i=0;i<95;i++){const p=d.products[2],date=Core.shift(day,-(i%40));d.sales.push({id:'s'+i,clientId:i%2?d.clients[0].id:null,date,items:[{productId:p.id,brand:p.brand,model:p.model,flavor:p.flavor,qty:1,price:12000,cost:7000}],status:i%19?'active':'cancelled',payment:['Pix','Dinheiro',''][i%3],notes:'',add:0,freight:0,createdAt:'2026-01-01T00:00:'+String(i%60).padStart(2,'0')+'Z',updatedAt:''});}
 const t=await open({data:d}),{page}=t;await t.go('sales');const active=d.sales.filter(s=>s.status==='active').length;
 assert.equal(await page.locator('.sale-card').count(),30);assert.equal((await page.locator('.metric-value').first().innerText()).replace(/\u00a0/g,' '),reais(active*12000));
 while(await page.locator('[data-action=show-more]').count())await page.locator('[data-action=show-more]').click();assert.equal(await page.locator('.sale-card').count(),95);
 assert.equal(await page.locator('.day-head').count(),40);
 // Caixa por dia: formas de pagamento somam a receita calculada pelo núcleo.
 await t.go('finance');await page.locator('[data-value=day]').click();const total=Core.finance(d,day,day).revenue;
 const rows=(await page.locator('.payment-row .list-value').allInnerTexts()).map(x=>Number(x.replace(/\D/g,'')));assert.equal(rows.reduce((a,b)=>a+b,0),total);
 await page.locator('[data-action=finance-step][data-id="-1"]').click();assert.equal(await page.locator('[data-state=financeDay]').inputValue(),Core.shift(day,-1));await t.done();
});
test('valores de até milhões aparecem inteiros, sem quebrar no meio do número',async()=>{
 let d=Core.empty();const day=Core.today();d=Core.addProduct(d,{brand:'A',model:'B',flavor:'C',qty:900,cost:812345,price:1299540,min:1});d=Core.addClient(d,{name:'Ana',phone:''});
 for(const qty of [1,10,100]){const x=Core.saveSale(Core.saveEntry(d,{type:'expense',date:day,description:'x',amount:123456*qty}),{clientId:d.clients[0].id,items:[{productId:d.products[0].id,qty}]});
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[667,375],[844,390],[800,800],[1024,768],[1280,800]]){const t=await open({data:x,context:{viewport:{width,height}}}),{page}=t;
   const broken=()=>page.evaluate(()=>[...document.querySelectorAll('.metric-value,.mini-stat strong,.home-main-value strong,.list-value')].filter(e=>e.getClientRects().length&&e.textContent.includes('R$')).filter(e=>{const r=document.createRange();r.selectNodeContents(e);return new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size>1}).map(e=>e.className+' '+e.textContent));
   for(const r of ['dashboard','stock','clients','sales','finance']){await t.go(r);assert.deepEqual(await broken(),[],width+' '+r);}
   await t.go('clients');await t.act('view-client',undefined,'#view');assert.deepEqual(await broken(),[],width+' ficha');await t.done();}}
});
test('segurança: nomes maliciosos viram texto e nenhuma tela viola a política de conteúdo',async()=>{
 const evil='"><img src=x onerror="window.pwned=1"><script>window.pwned=1</script>\'';let d=Core.empty();const day=Core.today();
 d=Core.addProduct(d,{brand:'B'+evil,model:'M'+evil,flavor:'F'+evil,qty:9,cost:1,price:2,min:1});d=Core.addClient(d,{name:evil,phone:evil,notes:evil});
 d=Core.saveSale(d,{clientId:d.clients[0].id,date:day,payment:evil,notes:evil,items:[{productId:d.products[0].id,qty:1}]});
 d=Core.saveEntry(d,{type:'expense',date:day,description:evil,category:evil,amount:1,notes:evil});d=Core.saveLegacyEntry(d,{product:evil,date:day,cost:1,sale:1,add:1,freight:1});
 d.sales[0].id='s'+evil;for(const m of d.movements){m.reason=evil;m.saleId='s'+evil;}Core.validate(d);
 const t=await open({data:d}),{page}=t,close=()=>page.evaluate(()=>document.querySelector('#dialog').close());
 for(const r of ['dashboard','stock','clients','sales','finance','settings','more']){await t.go(r);await page.evaluate(()=>document.querySelectorAll('details').forEach(x=>x.open=true));}
 await t.go('stock');await page.locator('.stock-group').click();await page.locator('#view [data-action=rename-brand]').waitFor();await t.act('rename-brand',undefined,'#view');await close();
 await page.locator('.stock-group').click();await page.locator('#view [data-action=new-variant]').waitFor();for(const a of ['view-product','stock-add','edit-model','new-variant','delete-model']){await t.act(a,undefined,'#view');if(a!=='delete-model')await close();}
 await page.waitForFunction(()=>Core.load().catalog.models[0]?.archived);assert.equal((await t.db()).catalog.models.length,1,'vendido: o modelo fica guardado');
 await t.go('stock');await page.locator('[data-value=history]').click();await page.locator('[data-value=archived]').click();await t.go('clients');await page.locator('[data-value=ranking]').click();await page.locator('.rank-row').waitFor();await page.locator('[data-value=list]').click();await t.go('clients');await t.act('view-client',undefined,'#view');await t.act('edit-client',undefined,'#dialog');await close();
 await t.go('sales');await t.act('view-sale',undefined,'#view');await t.act('edit-sale',undefined,'#dialog');await page.evaluate(()=>document.querySelector('#dialog').close());
 await t.go('finance');for(const a of ['edit-entry','edit-legacy']){await t.act(a,undefined,'#view');await close();}
 assert.equal(await page.evaluate(()=>window.pwned),undefined);assert.equal(await page.locator('img[src=x]').count(),0);await t.done();
});
