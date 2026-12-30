// Estoque por marca/modelo/sabor e ranking de 30 dias: regras do núcleo. Dados fictícios.
// Uso: node --test estoque-ranking-test.cjs
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('./core.js');
// Congela tudo: se uma operação tentar alterar o banco de origem, em vez de uma cópia, o teste falha.
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);Object.values(x).forEach(freeze);}return x;};
const day=C.today(),ago=n=>C.shift(day,-n);
function store(){
 let d=C.empty();
 for(const [brand,model,flavor,qty] of [['IGNITE','V155','UVA',3],['IGNITE','V55','MENTA',5],['IGNITE','V55','UVA',0],['ELFBAR','TE 30K','MANGA',4]])d=C.addProduct(d,{brand,model,flavor,qty,cost:7000,price:12000,min:1});
 d=C.addClient(d,{name:'Ana',phone:'83981201840'});d=C.addClient(d,{name:'Beto',phone:'83981201841'});
 return freeze(d);
}
const product=(d,flavor,model='V55')=>d.products.find(p=>p.model===model&&p.flavor===flavor);
const sell=(d,client,flavor,qty=1,date=day)=>freeze(C.saveSale(d,{clientId:client===null?null:d.clients.find(c=>c.name===client).id,date,items:[{productId:product(d,flavor).id,qty}]}));
const names=d=>C.catalogTree(d).map(b=>b.brand+': '+b.models.map(m=>m.model+' ('+m.products.map(p=>p.flavor)+')').join('; '));

test('árvore do estoque agrupa sabores em modelos e modelos em marcas, em ordem natural',()=>{
 assert.deepEqual(names(store()),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 (MENTA,UVA); V155 (UVA)']);
 assert.deepEqual(names(C.addCatalogBrand(store(),'nova')),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 (MENTA,UVA); V155 (UVA)','NOVA: ']);
});
test('renomear marca leva modelos e sabores, sem mexer em saldo, vendas ou movimentos',()=>{
 const d=sell(store(),'Ana','MENTA',2),n=freeze(C.renameBrand(d,'ignite','Ignite Pro'));
 assert.deepEqual(names(n),['ELFBAR: TE 30K (MANGA)','IGNITE PRO: V55 (MENTA,UVA); V155 (UVA)']);
 assert.deepEqual(n.sales,d.sales);assert.deepEqual(n.movements,d.movements);assert.equal(product(n,'MENTA').qty,3);
 assert.equal(product(n,'MENTA').id,product(d,'MENTA').id);
 // A venda antiga ainda pode ser cancelada e devolve ao mesmo sabor.
 assert.equal(product(C.cancelSale(n,n.sales[0].id),'MENTA').qty,5);
 assert.throws(()=>C.renameBrand(d,'IGNITE','elfbar'),/já existe/);assert.throws(()=>C.renameBrand(d,'IGNITE','  '),/Informe/);assert.throws(()=>C.renameBrand(d,'NADA','X'),/não encontrada/);
 assert.equal(C.renameBrand(d,'IGNITE','ÍGNITE').catalog.brands[0],'ÍGNITE','corrigir acento do próprio nome é permitido');
});
test('editar modelo troca nome, custo e preço de uma vez; preço próprio de um sabor é mantido',()=>{
 let d=store();
 d=freeze(C.updateProduct(d,product(d,'UVA').id,{price:15000}));
 const n=C.updateCatalogModel(d,'IGNITE','V55',{model:'V55 slim',cost:8000,price:13000,min:2});
 assert.equal(product(n,'MENTA','V55 SLIM').price,13000);assert.equal(product(n,'UVA','V55 SLIM').price,15000);assert.equal(product(n,'UVA','V55 SLIM').cost,8000);
 assert.equal(n.catalog.models.length,3);assert.throws(()=>C.updateCatalogModel(d,'IGNITE','V55',{model:'V155'}),/já existe/);
});
test('apagar sabor sem vendas remove; com vendas arquiva, zera o saldo e preserva a venda',()=>{
 const d=sell(store(),'Ana','MENTA',2);
 assert.deepEqual(C.removalImpact(d,{id:product(d,'MENTA').id}),{flavors:1,units:3,kept:1});
 const free=C.deleteProduct(d,product(d,'UVA').id);assert.equal(product(free,'UVA'),undefined);
 const n=freeze(C.deleteProduct(d,product(d,'MENTA').id));
 assert.equal(product(n,'MENTA').archived,true);assert.equal(product(n,'MENTA').qty,0);assert.deepEqual(n.sales,d.sales);
 assert.deepEqual(C.finance(n,ago(1),day),C.finance(d,ago(1),day),'apagar não altera o caixa');
 assert.equal(n.movements.at(-1).delta,-3);assert.equal(n.movements.at(-1).to,0);
 // Cadastrar o mesmo sabor de novo reaproveita o registro e o histórico.
 const back=C.addProduct(n,{brand:'IGNITE',model:'V55',flavor:'menta',qty:7,price:14000});
 assert.equal(product(back,'MENTA').id,product(d,'MENTA').id);assert.equal(product(back,'MENTA').qty,7);assert.equal(product(back,'MENTA').price,14000);assert.equal(back.products.length,d.products.length);
 assert.throws(()=>C.addProduct(back,{brand:'IGNITE',model:'V55',flavor:'MENTA'}),/já existe neste modelo/);
});
test('apagar marca: some da tela, guarda só o que tem venda e volta ao cancelar, reativar ou recadastrar',()=>{
 const d=sell(store(),'Ana','MENTA',2),n=freeze(C.deleteBrand(d,'IGNITE'));
 assert.deepEqual(names(n),['ELFBAR: TE 30K (MANGA)']);assert.equal(n.products.length,2);assert.deepEqual(n.catalog.models.map(m=>m.model),['V55','TE 30K']);
 assert.deepEqual(names(C.cancelSale(n,n.sales[0].id)),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 (MENTA)'],'devolução traz o sabor de volta');
 assert.deepEqual(names(C.updateProduct(n,product(n,'MENTA').id,{archived:false})),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 (MENTA)']);
 assert.deepEqual(names(C.addCatalogBrand(n,'ignite')),['ELFBAR: TE 30K (MANGA)','IGNITE: ']);
 const again=C.upsertCatalogModel(n,{brand:'IGNITE',model:'V55',cost:1,price:2,min:1});assert.deepEqual(names(again),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 ()']);assert.equal(again.catalog.hiddenBrands,undefined);
 assert.throws(()=>C.renameBrand(n,'ELFBAR','IGNITE'),/arquivados/);
 const clean=C.deleteBrand(d,'ELFBAR');assert.ok(!clean.catalog.brands.includes('ELFBAR'));assert.ok(!clean.catalog.models.some(m=>m.brand==='ELFBAR'));
 assert.deepEqual(names(C.deleteModel(d,'IGNITE','V155')),['ELFBAR: TE 30K (MANGA)','IGNITE: V55 (MENTA,UVA)']);
});
test('ranking soma só vendas confirmadas do ciclo, com cliente, e ordena por valor, unidades ou compras',()=>{
 let d=store();d=sell(d,'Ana','MENTA',2,ago(3));d=sell(d,'Beto','MENTA',1,ago(2));d=sell(d,'Beto','MENTA',1,ago(1));d=sell(d,null,'MENTA',1);
 const c=C.rankingCycle(d);assert.deepEqual([c.start,c.day,c.daysLeft,c.previous],[ago(3),4,27,null]);assert.equal(c.end,C.shift(ago(3),29));
 assert.deepEqual(C.ranking(d,c).map(r=>[r.name,r.spent,r.units,r.visits]),[['Ana',24000,2,1],['Beto',24000,2,2]].sort((a,b)=>b[3]-a[3]));
 assert.equal(C.ranking(d,c,'visits')[0].name,'Beto');
 const cancelled=C.cancelSale(d,d.sales[0].id);assert.deepEqual(C.ranking(cancelled,C.rankingCycle(cancelled)).map(r=>r.name),['Beto']);
});
test('ranking zera sozinho no 31º dia e guarda o ciclo anterior',()=>{
 const d=sell(store(),'Ana','MENTA',1,ago(40)),at=n=>C.rankingCycle(d,C.shift(ago(40),n));
 assert.equal(at(0).day,1);assert.equal(at(0).daysLeft,30);assert.equal(at(29).day,30);assert.equal(at(29).daysLeft,1);assert.equal(C.ranking(d,at(29)).length,1);
 const next=at(30);assert.equal(next.day,1);assert.equal(next.start,ago(10));assert.equal(next.start,at(29).resetsOn);assert.deepEqual(C.ranking(d,next),[]);
 assert.deepEqual(C.ranking(d,next.previous).map(r=>r.name),['Ana']);assert.equal(at(60).previous.start,ago(10));
});
test('zerar à mão recomeça hoje, mantém o resultado parcial e continua de 30 em 30 dias',()=>{
 const d=sell(sell(store(),'Ana','MENTA',1,ago(12)),'Beto','MENTA',1),n=C.restartRanking(d),c=C.rankingCycle(n);
 assert.equal(c.start,day);assert.deepEqual(C.ranking(n,c).map(r=>r.name),['Beto']);assert.deepEqual(c.previous,{start:ago(12),end:ago(1)});assert.deepEqual(C.ranking(n,c.previous).map(r=>r.name),['Ana']);
 assert.throws(()=>C.restartRanking(n),/já começou/);assert.equal(C.rankingCycle(n,C.shift(day,30)).start,C.shift(day,30));
 assert.deepEqual(n.sales,d.sales);assert.deepEqual(C.importData(C.empty(),JSON.parse(JSON.stringify(n)),'full'),n,'vai e volta no backup');
 assert.throws(()=>C.validate({...n,ranking:{start:'ontem'}}));
});
test('venda lançada depois com data antiga não muda as datas do ciclo e aparece no período anterior',()=>{
 let d=sell(store(),'Ana','MENTA',1,ago(10));assert.deepEqual(d.ranking,{start:ago(10)});
 const n=sell(d,'Beto','MENTA',1,ago(35)),c=C.rankingCycle(n);assert.equal(c.start,ago(10));assert.deepEqual(C.ranking(n,c).map(r=>r.name),['Ana']);assert.deepEqual(C.ranking(n,c.previous).map(r=>r.name),['Beto']);
 // Banco da versão anterior, com vendas e sem data gravada: vale a venda mais antiga, e ela passa a ficar gravada.
 const old=JSON.parse(JSON.stringify(d));delete old.ranking;assert.equal(C.rankingCycle(old).start,ago(10));assert.equal(sell(freeze(old),'Beto','MENTA',1,ago(35)).ranking.start,ago(10));
});
test('relógio adiantado ao zerar não trava o ranking depois de corrigido',()=>{
 const d=sell(store(),'Ana','MENTA',1,ago(3)),ahead=freeze({...d,ranking:{start:C.shift(day,120),previousStart:ago(3)}}),c=C.rankingCycle(ahead);
 assert.equal(c.start,ago(3));assert.equal(c.day,4);assert.equal(C.ranking(ahead,c).length,1);assert.equal(C.rankingCycle(C.restartRanking(ahead)).start,day);
 assert.equal(C.rankingCycle(freeze({...d,ranking:{start:C.shift(day,120)}})).start,ago(3));
});
test('nome de marca apagada fica livre depois que a marca é renomeada',()=>{
 let d=C.deleteBrand(sell(store(),'Ana','MENTA',1),'IGNITE');d=C.updateProduct(d,product(d,'MENTA').id,{archived:false});d=C.renameBrand(d,'IGNITE','OUTRA');
 assert.deepEqual(names(C.addCatalogBrand(d,'IGNITE')),['ELFBAR: TE 30K (MANGA)','IGNITE: ','OUTRA: V55 (MENTA)']);
});
test('nenhuma operação altera o banco de origem',()=>{
 const legacyStock={version:3,products:[{id:'x',brand:'IGNITE',model:'V55',flavor:'KIWI',qty:2,cost:70,min:1}],catalog:{brands:['IGNITE'],models:[]},history:[]};
 let d=sell(store(),'Ana','MENTA',1);d=freeze(C.saveEntry(d,{type:'expense',date:day,description:'x',amount:1}));d=freeze(C.saveLegacyEntry(d,{product:'x',date:day}));d=freeze(C.importData(d,[{id:'c1',name:'Caio',phone:'83999990000',startDate:day,purchases:1}],'clients'));
 const p=product(d,'MENTA').id,before=JSON.stringify(d);
 for(const fn of [()=>C.adjustStock(d,p,1,'x'),()=>C.updateProduct(d,p,{flavor:'NOVO',cost:1,price:2,qty:9}),()=>C.archiveProduct(d,product(d,'UVA').id),()=>C.updateClient(d,d.clients[0].id,{name:'Z'}),()=>C.saveSale(d,{id:d.sales[0].id,items:[{productId:p,qty:2}]}),()=>C.cancelSale(d,d.sales[0].id),()=>C.saveEntry(d,{id:d.entries[0].id,amount:5}),()=>C.deleteEntry(d,d.entries[0].id),()=>C.saveLegacyEntry(d,{id:d.legacyEntries[0].id,sale:5}),()=>C.deleteLegacyEntry(d,d.legacyEntries[0].id),()=>C.upsertCatalogModel(d,{brand:'IGNITE',model:'V55',cost:9,price:9}),()=>C.renameBrand(d,'IGNITE','Q'),()=>C.updateCatalogModel(d,'IGNITE','V55',{model:'Q',price:1}),()=>C.deleteProduct(d,p),()=>C.deleteModel(d,'IGNITE','V55'),()=>C.deleteBrand(d,'IGNITE'),()=>C.restartRanking(freeze({...d,ranking:{start:ago(5)}})),()=>C.importData(d,legacyStock,'stock'),()=>C.importData(d,[{id:'c2',name:'Caio',phone:'83999990000',startDate:ago(9),purchases:2}],'clients')]){const n=fn();assert.ok(C.validate(n));assert.equal(JSON.stringify(d),before);}
});
