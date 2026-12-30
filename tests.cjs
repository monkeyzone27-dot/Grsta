/* Testes de aceitação do fiscalizador — Node >= 18.
 * Executar: node --test tests.cjs
 * Dados intencionalmente fictícios; nenhum armazenamento real é alterado.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const imported = require('./core.js');
const C = imported.Core || imported.default || imported;
const NOW = '2026-12-28';
const DATE = '2026-12-20';
const OLD = '2026-11-28'; // 30 dias antes de NOW, fora da janela inclusiva de 30 dias.
const BOUNDARY = '2026-11-29';
const copy = x => JSON.parse(JSON.stringify(x));
function product(brand='TST',model='A',flavor='X',qty=10,cost=7000,price=12000) {
  return {brand,model,flavor,qty,cost,price,min:2};
}
function fixture(){
  let db = C.empty();
  db = C.addProduct(db,product());
  db = C.addProduct(db,product('TST','A','Y',5,7000,12000));
  db = C.addClient(db,{name:'Cliente teste',phone:'(83) 99900-1122',createdAt:DATE,notes:'teste'});
  return {db,p:db.products[0].id,p2:db.products[1].id,c:db.clients[0].id};
}
function sale(db,c,p,qty,date=DATE,price=12000,more={}){
  return C.saveSale(db,{clientId:c,date,items:[{productId:p,qty,price}],payment:'Pix',notes:'',...more});
}
const stock=(db,p)=>db.products.find(x=>x.id===p).qty;
const fin=(db)=>C.finance(db,'2026-01-01',NOW);

test('Centralização: venda registra baixa, cliente, receita, custo e lucro sem modificar referência original',()=>{
  const {db,p,c}=fixture(), old=copy(db);
  const next=sale(db,c,p,3);
  assert.deepEqual(db,old);
  assert.equal(stock(next,p),7);
  const s=C.clientStats(next,c,NOW);
  assert.equal(s.active,true); assert.equal(s.lastDate,DATE); assert.equal(s.units30,3); assert.equal(s.visits30,1); assert.equal(s.spent30,36000);
  const f=fin(next); assert.equal(f.revenue,36000); assert.equal(f.cost,21000); assert.equal(f.profit,15000);
  assert.ok(next.movements.some(m=>m.productId===p&&m.delta===-3&&m.saleId===next.sales[0].id));
  assert.doesNotThrow(()=>C.validate(next));
});

test('Multi-itens e rejeição atômica de quantidade insuficiente agregada por variante',()=>{
  const {db,p,p2,c}=fixture();
  const base=copy(db);
  assert.throws(()=>C.saveSale(db,{clientId:c,date:DATE,items:[{productId:p,qty:6},{productId:p,qty:5}],payment:'Pix'}));
  assert.deepEqual(db,base);
  assert.throws(()=>C.saveSale(db,{clientId:c,date:DATE,items:[{productId:p,qty:4},{productId:p2,qty:6}],payment:'Pix'}));
  assert.deepEqual(db,base);
  const next=C.saveSale(db,{clientId:c,date:DATE,items:[{productId:p,qty:2},{productId:p2,qty:3}],payment:'Pix'});
  assert.equal(stock(next,p),8); assert.equal(stock(next,p2),2);
  assert.equal(C.clientStats(next,c,NOW).units30,5);
  assert.equal(fin(next).revenue,60000);
});

test('Edição troca produtos, reverte movimento antigo, recalcula financeiro; cancelamento restaura exatamente',()=>{
  const {db,p,p2,c}=fixture();
  const before=sale(db,c,p,4);
  const id=before.sales[0].id;
  const after=C.saveSale(before,{id,clientId:c,date:DATE,items:[{productId:p2,qty:2,price:11000}],payment:'Cartão'});
  assert.equal(stock(before,p),6);
  assert.equal(stock(after,p),10);
  assert.equal(stock(after,p2),3);
  assert.equal(after.sales.length,1);
  assert.equal(fin(after).revenue,22000);
  assert.equal(C.clientStats(after,c,NOW).units30,2);
  const cancelled=C.cancelSale(after,id);
  assert.equal(stock(cancelled,p),10);
  assert.equal(stock(cancelled,p2),5);
  assert.equal(fin(cancelled).revenue,0);
  assert.equal(C.clientStats(cancelled,c,NOW).units30,0);
  assert.equal(cancelled.sales[0].status,'cancelled');
  const prior=copy(cancelled);
  try { const repeated=C.cancelSale(cancelled,id); assert.equal(stock(repeated,p2),5); } catch(e) { /* rejeição é igualmente segura */ }
  assert.deepEqual(cancelled,prior);
});

test('Edição inválida é atômica e mantém venda anterior intacta',()=>{
  let {db,p,p2,c}=fixture(); db=sale(db,c,p,4);
  const prior=copy(db);
  assert.throws(()=>C.saveSale(db,{id:db.sales[0].id,clientId:c,date:DATE,items:[{productId:p2,qty:99}],payment:'Pix'}));
  assert.deepEqual(db,prior);
});

test('Custo histórico e descrição não mudam após atualizar catálogo',()=>{
  let {db,p,c}=fixture(); db=sale(db,c,p,2);
  const old=copy(db.sales[0]);
  db=C.updateProduct(db,p,{...db.products.find(x=>x.id===p),cost:9000,price:15500,flavor:'Z'});
  assert.deepEqual(db.sales[0],old);
  assert.equal(fin(db).cost,14000);
  assert.equal(fin(db).revenue,24000);
});

test('CRM janela de 30 dias: limite, múltiplas visitas, arquivo automático e histórico',()=>{
  let {db,p,c}=fixture();
  db=C.updateClient(db,c,{...db.clients[0],createdAt:'2026-10-01'});
  db=sale(db,c,p,2,OLD);
  let s=C.clientStats(db,c,NOW);
  assert.equal(s.active,false); assert.equal(s.units30,0); assert.equal(s.unitsTotal,2); assert.equal(s.lastDate,OLD);
  assert.equal(C.stats(db,NOW).archived,1);
  db=sale(db,c,p,1,BOUNDARY);
  db=sale(db,c,p,1,NOW);
  s=C.clientStats(db,c,NOW);
  assert.equal(s.active,true); assert.equal(s.units30,2); assert.equal(s.visits30,2); assert.equal(s.unitsTotal,4); assert.equal(s.visitsTotal,3); assert.equal(s.lastDate,NOW); assert.equal(s.firstDate,OLD); assert.equal(s.recurring,true);
  assert.equal(C.stats(db,NOW).archived,0); assert.equal(C.stats(db,NOW).active,1);
});

test('Cadastro sem compra é separado; telefone formatado não duplica',()=>{
  const {db,c}=fixture();
  const s=C.clientStats(db,c,NOW);
  assert.equal(s.active,false); assert.equal(s.units30,0);
  assert.equal(C.stats(db,NOW).neverPurchased,1);
  try {
    const next=C.addClient(db,{name:'Outro nome',phone:'83999001122',createdAt:DATE,notes:''});
    assert.equal(next.clients.length,1);
  } catch(e) { assert.equal(db.clients.length,1); }
});

test('Não aceita venda sem cliente/variante existente, quantidades negativas, preços inválidos e datas inválidas',()=>{
  const {db,p,c}=fixture();
  for(const v of [
    {clientId:'inexistente'}, {items:[{productId:'inexistente',qty:1}]},
    {items:[{productId:p,qty:-1}]},{items:[{productId:p,qty:0}]},
    {items:[{productId:p,qty:1.5}]},{items:[{productId:p,qty:1,price:-5}]},
    {date:'2026-02-31'}, {items:[]},
  ]) {
    assert.throws(()=>sale(db,c,p,1,DATE,12000,v),JSON.stringify(v));
  }
});

test('Ajuste manual tem trilha de auditoria e não permite saldo negativo',()=>{
  const {db,p}=fixture(), old=copy(db);
  assert.throws(()=>C.adjustStock(db,p,-11,'teste',DATE));
  assert.deepEqual(db,old);
  const next=C.adjustStock(db,p,3,'Entrada teste',DATE);
  assert.equal(stock(next,p),13);
  assert.ok(next.movements.some(m=>m.productId===p&&m.delta===3&&m.reason==='Entrada teste'));
});

test('Lançamentos manuais somam ao financeiro sem modificar estoque; edição e exclusão',()=>{
  const {db,p}=fixture();
  let next=C.saveEntry(db,{date:DATE,type:'expense',description:'Custo teste',amount:5000,category:'Operação',notes:''});
  next=C.saveEntry(next,{date:DATE,type:'income',description:'Receita extra',amount:7500,category:'Operação',notes:''});
  assert.equal(fin(next).expenses,5000); assert.equal(fin(next).otherIncome,7500); assert.equal(fin(next).profit,2500);
  const entry=next.entries.find(e=>e.type==='expense');
  next=C.saveEntry(next,{...entry,amount:3000});
  assert.equal(fin(next).profit,4500);
  next=C.deleteEntry(next,entry.id); assert.equal(fin(next).profit,7500);
  assert.equal(stock(next,p),10);
});

test('Importação fiel de estoque com catalog e movimentos; reimportação sem duplicar saldo ou produtos',()=>{
  const source={version:3,exportedAt:DATE+'T00:00:00.000Z',products:[{id:'legacy-p',brand:'TST',model:'A',flavor:'X',qty:7,cost:65.50,min:2}],catalog:{brands:['TST','MARCA VAZIA'],models:[{brand:'TST',model:'A',cost:65.50,min:2},{brand:'TST',model:'B',cost:30,min:1}]},history:[{id:'legacy-h',date:DATE+'T12:00:00.000Z',productId:'legacy-p',brand:'TST',model:'A',flavor:'X',delta:2,from:5,to:7,reason:'Entrada manual'}]};
  const next=C.importData(C.empty(),source,'auto');
  assert.equal(next.products.length,1); assert.equal(next.products[0].qty,7);assert.equal(next.products[0].cost,6550);
  assert.ok(next.catalog.brands.includes('MARCA VAZIA')); assert.ok(next.catalog.models.some(m=>m.model==='B'));
  assert.ok(next.movements.some(m=>m.delta===2));
  const repeat=C.importData(next,source,'auto');
  assert.equal(repeat.products.length,1);assert.equal(repeat.products[0].qty,7);
  assert.equal(repeat.movements.length,next.movements.length);
});

test('Importação de contabilidade mantém lançamentos idênticos genuínos; não cria vendas nem baixa estoque',()=>{
  const {db,p}=fixture();
  const row={product:'TST A',date:DATE,cost:60.5,sale:120,add:5,freight:4};
  const source={version:'v12-editar-apagar-lancamentos',products:[{name:'TST A',cost:60.5,sale:120,add:5}],entries:[row,{...row}]};
  let next=C.importData(db,source,'auto');
  assert.equal(next.legacyEntries.length,2);
  assert.equal(next.sales.length,0); assert.equal(stock(next,p),10);
  const f=fin(next);
  assert.equal(f.revenue,24000);assert.equal(f.cost,13900);assert.equal(f.profit,10100);
  next=C.importData(next,source,'auto');
  assert.equal(next.legacyEntries.length,2);assert.equal(fin(next).revenue,24000);
});

test('Importação de fidelidade preserva campos legados sem inventar vendas e é idempotente',()=>{
  const legacy={id:'leg-c',name:'Cliente antigo',phone:'(83) 98888-4433',startDate:'2026-10-01',purchases:4};
  let next=C.importData(C.empty(),{version:2,clients:[legacy],notifications:{}},'auto');
  assert.equal(next.clients.length,1);assert.equal(next.sales.length,0);
  const c=next.clients[0];
  assert.equal(c.name,legacy.name);
  assert.ok(JSON.stringify(c).includes(legacy.startDate));
  assert.equal(C.stats(next,NOW).units30,0);assert.equal(fin(next).revenue,0);
  next=C.importData(next,[legacy],'auto');
  assert.equal(next.clients.length,1);
});

test('Importação geral round-trip não duplica e restaura histórico',()=>{
  let {db,p,c}=fixture(); db=sale(db,c,p,1);
  const backup=copy(db);
  const restored=C.importData(C.empty(),backup,'auto');
  assert.equal(restored.sales.length,1);assert.equal(restored.clients.length,1);
  assert.equal(stock(restored,p),9);assert.equal(fin(restored).revenue,12000);
  assert.doesNotThrow(()=>C.validate(restored));
});
test('Financeiro: adicional e frete somados uma vez; período inclusivo',()=>{
  let {db,p,c}=fixture();
  db=sale(db,c,p,2,DATE,12000,{add:500,freight:1100});
  const f=C.finance(db,DATE,DATE);
  assert.equal(f.revenue,24000);
  assert.equal(f.cost,15600);
  assert.equal(f.profit,8400);
  assert.equal(C.finance(db,NOW,NOW).revenue,0);
});
test('CRM distingue clientes novos de antigos e ignora datas posteriores à referência',()=>{
  let {db,p,c}=fixture();
  assert.equal(C.stats(db,NOW).newClients,1);
  db=sale(db,c,p,1,DATE);
  const stats=C.clientStats(db,c,'2026-12-19');
  assert.equal(stats.units30,0);
  assert.equal(stats.active,false);
  assert.equal(C.stats(db,'2026-12-19').newClients,0);
});
test('Arquivar variante preserva referência da venda e impede novas vendas; cancelamento ainda restaura estoque',()=>{
  let {db,p,c}=fixture();
  assert.throws(()=>C.archiveProduct(db,p)); // saldo não pode desaparecer por arquivamento
  db=sale(db,c,p,10);
  db=C.archiveProduct(db,p);
  assert.ok(db.products.find(x=>x.id===p).archived);
  assert.throws(()=>sale(db,c,p,1));
  assert.equal(fin(db).revenue,120000);
  db=C.cancelSale(db,db.sales[0].id);
  assert.equal(stock(db,p),10);
  assert.equal(db.products.find(x=>x.id===p).archived,false);
});
test('Importação de estoque conflitante deve preservar o saldo que já sofreu movimentações',()=>{
  let {db,p,c}=fixture(); db=sale(db,c,p,2);
  const old=copy(db);
  const backup={version:3,products:[{id:'outra-origem',brand:'TST',model:'A',flavor:'X',qty:10,cost:70,min:2}],catalog:{brands:['TST'],models:[{brand:'TST',model:'A',cost:70,min:2}]},history:[]};
  assert.throws(()=>C.importData(db,backup,'auto'));
  assert.deepEqual(db,old);
});

test('Editar venda antiga após custo atual mudar não reescreve custo da venda preservada',()=>{
  let {db,p,c}=fixture(); db=sale(db,c,p,1);
  const id=db.sales[0].id;
  db=C.updateProduct(db,p,{cost:9000,price:15000});
  db=sale(db,c,p,2,DATE,12500,{id});
  assert.equal(db.sales[0].items[0].cost,7000);
  assert.equal(fin(db).cost,14000); assert.equal(fin(db).revenue,25000);
  assert.ok(db.sales[0].revisions.length>0);
});
test('Custo do modelo é compartilhado entre variantes, sem alteração nas vendas antigas',()=>{
  let {db,p,p2,c}=fixture(); db=sale(db,c,p2,1);
  db=C.upsertCatalogModel(db,{brand:'TST',model:'A',cost:9000,price:15000,min:2});
  assert.equal(db.products.find(x=>x.id===p).cost,9000);
  assert.equal(db.products.find(x=>x.id===p2).cost,9000);
  assert.equal(fin(db).cost,7000);
});
test('Importação geral malformada ou com identificador duplicado é rejeitada sem substituir estado original',()=>{
  const {db}=fixture(), original=copy(db);
  const invalid=copy(db);
  invalid.products.push(copy(invalid.products[0]));
  assert.throws(()=>C.importData(db,invalid,'full'));
  assert.throws(()=>C.importData(db,'{inválido','auto'));
  assert.deepEqual(db,original);
});
test('Persistência local round-trip e proteção contra estado antigo corrompido',()=>{
  const store=new Map();
  global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  try{
    assert.deepEqual(C.load(),C.empty());
    let {db,p,c}=fixture(); db=sale(db,c,p,2);
    C.save(db);
    assert.deepEqual(C.load(),db);
    store.set(C.KEY,'{corrompido');
    assert.throws(()=>C.load());
    assert.equal(store.get(C.KEY),'{corrompido');
  }finally{delete global.localStorage}
});
test('CSV original da fidelidade: BOM, vírgulas e aspas escapadas; sem vendas fabricadas',()=>{
  const raw='\ufeff"Nome","Telefone","Data primeira compra","PODs","Status","Vencimento"\r\n"Cliente, ""Teste""","(83) 99999-1111","2026-10-01","3","Em andamento","2026-12-15"';
  let db=C.importData(C.empty(),raw,'auto');
  assert.equal(db.clients.length,1);
  assert.equal(db.clients[0].name,'Cliente, "Teste"');
  assert.equal(db.clients[0].legacy[0].purchases,3);
  assert.equal(db.clients[0].createdAt,null);
  assert.equal(db.sales.length,0);
  db=C.importData(db,raw,'auto');
  assert.equal(db.clients.length,1);
});
test('Migração sincroniza preço legado apenas por correspondência exata marca/modelo e mantém custo/estoque/preços já definidos',()=>{
  let db=C.addProduct(C.empty(),product('TST','A','X',7,7000,0));
  db=C.addProduct(db,product('TST','B','Y',8,6000,15500));
  db=C.addProduct(db,product('OUTRO','A','Z',5,5500,0));
  db=C.importData(db,{version:'v12-editar-apagar-lancamentos',products:[{name:'TST A',cost:33,sale:130,add:1},{name:'TST B',cost:32,sale:95,add:1}],entries:[]},'auto');
  const a=db.products.find(p=>p.brand==='TST'&&p.model==='A'),b=db.products.find(p=>p.model==='B'),other=db.products.find(p=>p.brand==='OUTRO');
  assert.equal(a.price,13000);assert.equal(a.cost,7000);assert.equal(a.qty,7);
  assert.equal(b.price,15500);assert.equal(b.cost,6000);assert.equal(b.qty,8);
  assert.equal(other.price,0);
});
test('Homônimos legados sem telefone com IDs diferentes não devem ser mesclados',()=>{
  const source={clients:[{id:'p1',name:'Cliente',phone:'',startDate:OLD,purchases:1},{id:'p2',name:'Cliente',phone:'',startDate:OLD,purchases:1}]};
  let db=C.importData(C.empty(),source,'auto');
  assert.equal(db.clients.length,2);
  db=C.importData(db,source,'auto');
  assert.equal(db.clients.length,2);
  db=C.updateClient(db,db.clients[0].id,{notes:'Identidade preservada'});
  assert.equal(db.clients[0].notes,'Identidade preservada');
});
/* Lightweight DOM shim: verifies initial rendering and delegated handlers independently
   of a browser binary. It is not a viewport/PWA/offline browser test. */
function uiHarness(initial,{corrupt=false}={}){
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  let stored=copy(initial),writes=0;
  const elements=new Map(),docEvents={},winEvents={};
  const element=()=>({innerHTML:'',textContent:'',className:'',open:false,style:{},
    querySelector(){return null},querySelectorAll(){return []},addEventListener(){},
    showModal(){this.open=true},close(){this.open=false},focus(){},setSelectionRange(){}});
  const formEvents={},fakeForm={isConnected:true,data:{},querySelector(){return element()},addEventListener(n,f){formEvents[n]=f}};
  class FakeFormData {constructor(f){this.data=f.data}get(k){return this.data[k]??null}}
  const document={querySelector(s){if(s==='#import-form')return null;if(!elements.has(s)){
      const e=element();
      if(s==='#dialog')e.querySelector=q=>q==='form'&&document.querySelector('#dialog-body').innerHTML.includes('<form')?fakeForm:null;
      elements.set(s,e);
    }return elements.get(s)},
    addEventListener(n,f){docEvents[n]=f}};
  const Core={...C,load(){if(corrupt)throw Error('conteúdo local corrompido');return copy(stored)},
    save(next){writes++;stored=copy(next);return next}};
  const location={hash:'#dashboard',protocol:'http:',hostname:'test.invalid'},
    window={Core,addEventListener(n,f){winEvents[n]=f},scrollTo(){}};
  const context=vm.createContext({window,document,location,navigator:{onLine:true},console,
    FormData:FakeFormData,confirm:()=>true,setTimeout:()=>1,clearTimeout:()=>{},encodeURIComponent,decodeURIComponent});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'ui.js'),'utf8'),context,{filename:'ui.js'});
  function go(page){location.hash='#'+page;winEvents.hashchange();return document.querySelector('#view').innerHTML}
  function action(a,id=''){const button={dataset:{action:a,id}};docEvents.click({target:{closest:()=>button}})}
  function filter(k,v){const button={dataset:{filter:k,value:v}};docEvents.click({target:{closest:()=>button}})}
  function submit(data){fakeForm.data=data;assert.ok(formEvents.submit);formEvents.submit({preventDefault(){}})}
  return {go,action,filter,submit,html:()=>document.querySelector('#view').innerHTML,
    dialog:()=>document.querySelector('#dialog-body').innerHTML,state:()=>stored,writes:()=>writes,
    toast:()=>document.querySelector('#toast').textContent};
}
test('Templates UI renderizam seis áreas, modal de cliente e filtros sem interpolar HTML de dados não confiáveis',()=>{
  let db=C.addProduct(C.empty(),{...product(),flavor:'<img src=x onerror=evil()>'});
  db=C.addClient(db,{name:'Cliente <script>evil()</script>',phone:'83990001122',createdAt:DATE,notes:'<img src=x onerror=evil()>'});
  db=sale(db,db.clients[0].id,db.products[0].id,2,DATE);
  db.movements.push({id:'legacy-m',date:DATE,productId:'<img src=x onerror=evil()>',delta:1,reason:'<script>evil()</script>'});
  C.validate(db);
  const u=uiHarness(db);
  const expected={dashboard:'Últimas vendas',sales:'Histórico de vendas',stock:'Seus produtos',clients:'Carteira de clientes',finance:'Resultado financeiro',settings:'Importar dados'};
  for(const [page,label] of Object.entries(expected)){
    const html=u.go(page);assert.ok(html.includes(label),page);
    assert.doesNotMatch(html,/<(?:img|script)\b/i,page);
  }
  u.go('stock'); u.filter('stockTab','history');
  assert.match(u.html(),/&lt;img/i);
  assert.doesNotMatch(u.html(),/<(?:img|script)\b/i);
  u.go('clients');u.action('view-client',db.clients[0].id);
  assert.match(u.dialog(),/Histórico completo de vendas/);
  assert.doesNotMatch(u.dialog(),/<(?:img|script)\b/i);
  assert.match(u.go('__proto__'),/Últimas vendas/);
});
test('Delegação de clique na UI cancela venda, devolve estoque e atualiza armazenamento; erro local bloqueia sobrescrita',()=>{
  let {db,p,c}=fixture();db=sale(db,c,p,2);
  const u=uiHarness(db);
  u.go('sales');u.action('cancel-sale',db.sales[0].id);
  assert.equal(u.state().sales[0].status,'cancelled');
  assert.equal(stock(u.state(),p),10);assert.equal(u.writes(),1);
  u.action('view-sale',db.sales[0].id);
  assert.match(u.dialog(),/Venda estornada: valores originais abaixo não compõem o caixa/);
  for(const label of ['Receita original','Custo original','Lucro original'])assert.match(u.dialog(),new RegExp(label));

  const payload={name:'Novo cliente teste',phone:'83988887777',createdAt:DATE,notes:''};
  u.action('new-client');u.submit(payload);
  assert.equal(u.state().clients.length,2);assert.equal(u.writes(),2);
  const v=uiHarness(db,{corrupt:true});
  assert.match(v.go('dashboard'),/Não foi possível ler os dados deste aparelho/);
  v.action('new-client');v.submit(payload);
  assert.match(v.toast(),/Dados locais inválidos/);
  assert.equal(v.writes(),0);
});
test('PWA: manifest válido, assets locais presentes e PNGs com dimensões anunciadas',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json'),'utf8'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.scope,'./');
  for(const icon of manifest.icons){
    const b=fs.readFileSync(path.join(__dirname,icon.src));
    assert.equal(b.subarray(1,4).toString(),'PNG');
    assert.equal(icon.sizes,b.readUInt32BE(16)+'x'+b.readUInt32BE(20));
  }
  const sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');
  const assets=Object.keys(JSON.parse(sw.match(/const FILES=(\{[^}]*\});/)[1]));assert.equal(assets.length,9);
  for(const asset of assets)assert.ok(fs.existsSync(path.join(__dirname,asset)),'PWA: '+asset);
  assert.match(sw,/\/api\//);
  assert.match(sw,/startsWith\(PREFIX\)/);
  assert.match(sw,/encodeURIComponent\(self.registration.scope\)/);
});
test('CSV de contatos Nome/Número aceita separador ;, BOM e aspas sem fabricar histórico nem novos clientes',()=>{
  const src='\ufeffsep=;\r\nNome;Número\r\n"Ana; Loja";"+55 (83) 99999-1111"\r\nBruno;83988887777';
  let db=C.importData(C.empty(),src,'auto');
  assert.equal(db.clients.length,2);
  assert.equal(db.clients[0].name,'Ana; Loja');
  assert.equal(db.clients[0].phone,'+55 (83) 99999-1111');
  assert.equal(db.clients[0].createdAt,null);
  assert.deepEqual(db.clients[0].legacy,[]);
  assert.deepEqual(db.clients[0].legacyDates,[]);
  assert.equal(db.sales.length,0);
  assert.equal(C.stats(db).newClients,0);
  db=C.importData(db,'nome,telefone\n"Ana; Loja",83999991111\nBruno,83988887777','clients');
  assert.equal(db.clients.length,2);
  assert.throws(()=>C.importData(db,'Nome;Celular\nOutro nome;83999991111','clients'),/Mesmo telefone/);
  assert.equal(db.clients.length,2);
});
test('CSV de fidelidade em ponto e vírgula mantém os dados históricos disponíveis e não inventa vendas',()=>{
  const src='Nome;Telefone;Data primeira compra;PODs\n"João, Silva";83987654321;2026-10-01;3';
  const db=C.importData(C.empty(),src,'auto');
  assert.equal(db.clients[0].name,'João, Silva');
  assert.deepEqual(db.clients[0].legacyDates,['2026-10-01']);
  assert.equal(db.clients[0].legacy[0].purchases,3);
  assert.equal(db.sales.length,0);
});
test('Mapa CRM agrupado equivale à ficha individual para compras passadas, canceladas, avulsas e sem compra',()=>{
  let {db,p,c}=fixture();
  db=C.addClient(db,{name:'Cliente sem compras',phone:'83977776666',createdAt:OLD});
  const other=db.clients[1].id;
  db=sale(db,c,p,1,OLD);
  db=sale(db,c,p,1,DATE);
  db=sale(db,c,p,2,DATE);
  db=C.cancelSale(db,db.sales.at(-1).id);
  db=sale(db,null,p,1,DATE);
  const map=C.clientStatsMap(db,NOW);
  assert.equal(map.size,2);
  for(const client of db.clients)assert.deepEqual(map.get(client.id),C.clientStats(db,client.id,NOW));
  assert.equal(map.get(c).visitsTotal,2);
  assert.equal(map.get(c).units30,1);
  assert.equal(map.get(other).lastDate,null);
  assert.equal(C.stats(db,NOW).active,1);
  assert.equal(C.stats(db,NOW).neverPurchased,1);
});
