/* Unified inventory, sales and CRM domain. Currency = integer centavos.
   No UI dependencies. All mutations validate a fresh snapshot before returning. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Core=api;})(globalThis,function(){
'use strict';
const KEY='monkey-central-db-v1';
const copy=x=>JSON.parse(JSON.stringify(x));
const uid=()=>globalThis.crypto?.randomUUID?.()||('id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2));
const fail=m=>{throw new Error(m)};
const txt=x=>String(x??'').trim().replace(/\s+/g,' ');
const upper=x=>txt(x).toUpperCase();
// Poucos nomes e datas se repetem milhares de vezes: o resultado fica guardado em vez de ser refeito.
const remember=(fn,limit)=>{let seen=new Map();return x=>{if(typeof x!=='string')return fn(x);let v=seen.get(x);if(v===undefined){v=fn(x);if(seen.size>=limit)seen=new Map();seen.set(x,v)}return v}};
const norm=remember(x=>upper(x).normalize('NFD').replace(/[\u0300-\u036f]/g,''),5000);
const phoneKey=x=>{let v=String(x??'').replace(/\D/g,'');if(v.length>=12&&v.startsWith('55'))v=v.slice(2);return v};
const sku=p=>JSON.stringify([norm(p.brand),norm(p.model),norm(p.flavor)]);
const mk=(b,m)=>JSON.stringify([norm(b),norm(m)]);
// Criar um formatador é lento, sobretudo no Safari; usar o mesmo é imediato.
const DAY=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}),BRL=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
function dayOf(at){const parts=DAY.formatToParts(at);const f=t=>parts.find(p=>p.type===t).value;return f('year')+'-'+f('month')+'-'+f('day');}
const today=()=>dayOf(new Date());
const dateOK=remember(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d,5000);
function date(d){if(!dateOK(d))fail('Data inválida.');return d}
function shift(d,n){date(d);return new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10)}
function int(x,label='Valor',min=0){if(typeof x!=='number'||!Number.isSafeInteger(x)||x<min||Math.abs(x)>1e12)fail(label+(/^(Quantidade|Movimentação|Compras)/.test(label)?' inválida.':' inválido.'));return x}
function cents(x){let s=String(x??'').trim().replace(/R\$\s*/g,'').replace(/\s/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(s))fail('Valor monetário inválido: '+s);return int(Math.round(Number(s)*100),'Valor monetário')}
function money(x){return BRL.format(x/100)}
function req(x,label){let s=txt(x);if(!s)fail('Informe '+label+'.');return s}
function filled(x,label){if(!/\S/.test(x??''))fail('Informe '+label+'.')}
function empty(){return {schema:1,products:[],catalog:{brands:[],models:[]},clients:[],sales:[],entries:[],movements:[],imports:[],legacyEntries:[],financeCatalog:[]}}
function get(arr,id,label){let x=arr.find(v=>v.id===id);if(!x)fail(label+(label==='Venda'?' não encontrada.':' não encontrado.'));return x}
function list(x,l){if(!Array.isArray(x))fail('Lista inválida: '+l);return x}
function unique(arr,key,label){let seen=new Set();for(const x of arr){let k=key(x);if(!k||seen.has(k))fail('Duplicidade ou chave inválida: '+label);seen.add(k)}return seen}
// Confere o banco inteiro em uma passada. Marcas, modelos, clientes e produtos são achados por índice.
function validate(d){
 if(!d||d.schema!==1)fail('Versão de backup incompatível.');
 for(const k of ['products','clients','sales','entries','movements','imports','legacyEntries','financeCatalog'])list(d[k],k);
 if(!d.catalog)fail('Catálogo inválido.');
 list(d.catalog.brands,'marcas');list(d.catalog.models,'modelos');if(d.catalog.hiddenBrands!==undefined)list(d.catalog.hiddenBrands,'marcas apagadas');
 const brands=unique(d.catalog.brands,b=>norm(b),'marca');unique(d.catalog.models,m=>mk(m.brand,m.model),'modelo');
 const models=new Map();
 for(const m of d.catalog.models){filled(m.brand,'marca');filled(m.model,'modelo');int(m.cost,'Custo');int(m.min,'Mínimo');int(m.price??0,'Preço');if(!brands.has(norm(m.brand)))fail('Marca do modelo ausente.');models.set(mk(m.brand,m.model),m)}
 const ids={};for(const k of ['products','clients','sales','entries','movements','legacyEntries'])ids[k]=unique(d[k],x=>typeof x.id==='string'&&x.id,k);
 unique(d.products,sku,'produto');
 for(const p of d.products){filled(p.brand,'marca');filled(p.model,'modelo');filled(p.flavor,'variante');int(p.qty,'Quantidade');int(p.cost,'Custo');int(p.price,'Preço');int(p.min,'Mínimo');if(p.archived&&p.qty!==0)fail('Produto arquivado com estoque.');const m=models.get(mk(p.brand,p.model));if(!m)fail('Modelo do produto ausente.');if(m.cost!==p.cost)fail('Custo divergente no modelo.')}
 const phones=new Set();
 for(const c of d.clients){filled(c.name,'nome');if(c.createdAt!==null)date(c.createdAt);const ph=phoneKey(c.phone);if(ph){if(phones.has(ph))fail('Telefone duplicado.');phones.add(ph)}list(c.legacyDates,'datas legadas').forEach(date);if(c.legacy!==undefined)list(c.legacy,'cartões legados').forEach(x=>{if(x.startDate!=null)date(x.startDate);int(x.purchases,'Compras legadas')})}
 for(const s of d.sales){date(s.date);if(!['active','cancelled'].includes(s.status))fail('Estado da venda inválido.');if(s.clientId!==null&&!ids.clients.has(s.clientId))fail('Cliente não encontrado.');int(s.add??0,'Adicional');int(s.freight??0,'Frete');if(!list(s.items,'itens da venda').length)fail('Venda sem itens.');for(const i of s.items){if(!ids.products.has(i.productId))fail('Produto da venda não encontrado.');filled(i.brand,'marca');filled(i.model,'modelo');filled(i.flavor,'variante');int(i.qty,'Quantidade',1);int(i.price,'Preço');int(i.cost,'Custo');int(i.price*i.qty,'Total');int(i.cost*i.qty,'Custo total')}}
 for(const e of d.entries){date(e.date);if(!['income','expense'].includes(e.type))fail('Tipo de lançamento inválido.');filled(e.description,'descrição');int(e.amount,'Valor')}
 for(const e of d.legacyEntries){date(e.date);filled(e.product,'produto');for(const k of ['cost','sale','add','freight'])int(e[k],k,-1e12)}
 for(const m of d.movements){date(m.date);int(m.delta,'Movimentação',-1e12);if(typeof m.productId!=='string')fail('Produto da movimentação inválido.');filled(m.reason,'motivo');if(m.from!==undefined){int(m.from,'Saldo anterior');int(m.to,'Saldo final');if(m.to-m.from!==m.delta)fail('Movimentação incoerente.')}}
 for(const p of d.financeCatalog){filled(p.name,'nome do produto antigo');for(const k of ['cost','sale','add'])int(p[k],k,-1e12)}unique(d.financeCatalog,p=>norm(p.name),'produto financeiro legado');
 if(d.ranking!==undefined){date(d.ranking?.start);if(d.ranking.previousStart!==undefined&&date(d.ranking.previousStart)>=d.ranking.start)fail('Ciclo do ranking inválido.')}
 return true;
}
function load(){const s=localStorage.getItem(KEY);if(s===null)return empty();try{const d=JSON.parse(s);validate(d);checked.add(d);return d}catch(e){fail('Dados locais inválidos. Preserve o backup antes de restaurar: '+e.message)}}
// Um só emoji ou aspa curva faria o Safari contar 2 bytes por letra do banco inteiro. Aqui eles viram \uXXXX, que o JSON lê igual.
// O texto é montado em partes: refazer só onde há esses caracteres evita que o banco todo passe por eles.
const WIDE=/[^\u0000-\u00ff]/;
const narrow=x=>{const s=JSON.stringify(x);return WIDE.test(s)?s.split('').map(c=>c>'\u00ff'?'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'):c).join(''):s};
const rows=a=>{const out=[];for(let i=0;i<a.length;i+=100){const part=a.slice(i,i+100),s=JSON.stringify(part);out.push(WIDE.test(s)?part.map(narrow).join(','):s.slice(1,-1))}return '['+out.join(',')+']'};
const pack=d=>'{'+Object.keys(d).filter(k=>d[k]!==undefined).map(k=>narrow(k)+':'+(Array.isArray(d[k])?rows(d[k]):narrow(d[k]))).join(',')+'}';
function save(d){validate(d);localStorage.setItem(KEY,pack(d));return d}
// Cópia de trabalho: tudo o que uma operação pode alterar é duplicado; vendas e movimentos antigos,
// que nunca são alterados no lugar, continuam os mesmos objetos. Copiar o banco inteiro travava a tela.
function clone(d){const each=a=>a.map(x=>({...x}));return {...d,products:each(d.products),catalog:{...d.catalog,brands:d.catalog.brands.slice(),models:each(d.catalog.models)},clients:d.clients.map(c=>({...c,legacyDates:c.legacyDates.slice(),...(c.legacy?{legacy:c.legacy.slice()}:{})})),sales:d.sales.slice(),entries:each(d.entries),movements:d.movements.slice(),imports:d.imports.slice(),legacyEntries:each(d.legacyEntries),financeCatalog:d.financeCatalog.slice()}}
const checked=new WeakSet();
function change(d,fn){if(!checked.has(d))validate(d);let n=clone(d);fn(n);validate(n);checked.add(n);return n}
function ensureBrand(d,b){if(!d.catalog.brands.some(x=>norm(x)===norm(b)))d.catalog.brands.push(b)}
function model(d,b,m){return d.catalog.models.find(x=>mk(x.brand,x.model)===mk(b,m))}
function setModel(d,data){let b=upper(req(data.brand,'marca')),m=upper(req(data.model,'modelo'));ensureBrand(d,b);let x=model(d,b,m);const meta={brand:b,model:m,cost:int(data.cost??x?.cost??0,'Custo'),min:int(data.min??x?.min??1,'Mínimo'),price:int(data.price??x?.price??0,'Preço')};reveal(d,b,x);if(x)Object.assign(x,meta);else d.catalog.models.push(meta);for(const p of d.products)if(mk(p.brand,p.model)===mk(b,m)){p.cost=meta.cost}return meta}
function addCatalogBrand(d,b){return change(d,n=>{b=upper(req(b,'marca'));if(n.catalog.brands.some(x=>norm(x)===norm(b))){if(!hiddenBrand(n,b))fail('Marca já cadastrada.');reveal(n,b)}else ensureBrand(n,b)})}
// Preço e mínimo novos valem para os sabores que usavam o padrão anterior; quem tinha valor próprio continua com ele.
function putModel(n,p){const old=model(n,p.brand,p.model),before=old&&{price:old.price??0,min:old.min};const meta=setModel(n,p);if(before)for(const v of n.products)if(mk(v.brand,v.model)===mk(meta.brand,meta.model)){if(p.price!==undefined&&v.price===before.price)v.price=meta.price;if(p.min!==undefined&&v.min===before.min)v.min=meta.min}}
function upsertCatalogModel(d,p){return change(d,n=>putModel(n,p))}
/* Marca, modelo e sabor: renomear e apagar.
   Vendas e movimentos guardam o nome da época e não são reescritos.
   Um sabor que já foi vendido não pode sumir do banco, porque a venda aponta para ele: ele vai para os
   arquivados. O modelo e a marca que sobram só com arquivados ficam escondidos (models[].archived e
   catalog.hiddenBrands, campos opcionais que a versão anterior ignora) e voltam ao serem usados de novo. */
const inBrand=(p,b)=>norm(p.brand)===norm(b);
const inModel=(p,b,m)=>mk(p.brand,p.model)===mk(b,m);
function reveal(n,b,meta){if(meta)delete meta.archived;const left=(n.catalog.hiddenBrands||[]).filter(x=>norm(x)!==norm(b));if(left.length)n.catalog.hiddenBrands=left;else delete n.catalog.hiddenBrands}
const hiddenBrand=(d,b)=>(d.catalog.hiddenBrands||[]).some(x=>norm(x)===norm(b))&&!d.products.some(p=>!p.archived&&inBrand(p,b));
const byName=new Intl.Collator('pt-BR',{numeric:true}).compare;
/** O que a tela de estoque mostra: marcas, modelos e sabores disponíveis, em ordem natural (V55 antes de V155). */
function catalogTree(d){
 const active=new Map();for(const p of d.products)if(!p.archived){const k=mk(p.brand,p.model);if(!active.has(k))active.set(k,[]);active.get(k).push(p)}
 const tree=new Map(d.catalog.brands.map(b=>[norm(b),{brand:b,models:[]}]));
 for(const m of d.catalog.models){const products=active.get(mk(m.brand,m.model))||[];if(m.archived&&!products.length)continue;tree.get(norm(m.brand)).models.push({brand:tree.get(norm(m.brand)).brand,model:m.model,cost:m.cost,price:m.price??0,min:m.min,products:products.sort((a,b)=>byName(a.flavor,b.flavor))})}
 return [...tree.values()].filter(b=>b.models.length||!hiddenBrand(d,b.brand)).map(b=>({...b,models:b.models.sort((x,y)=>byName(x.model,y.model))})).sort((x,y)=>byName(x.brand,y.brand));
}
function renameBrand(d,from,to){return change(d,n=>{
 to=upper(req(to,'marca'));const at=n.catalog.brands.findIndex(b=>norm(b)===norm(from));if(at<0)fail('Marca não encontrada.');
 if(norm(to)!==norm(from)&&n.catalog.brands.some(b=>norm(b)===norm(to)))fail(hiddenBrand(n,to)?'Já existe uma marca '+to+' nos arquivados. Use outro nome.':'A marca '+to+' já existe.');
 const models=n.catalog.models.filter(m=>inBrand(m,from)),products=n.products.filter(p=>inBrand(p,from));
 reveal(n,from);n.catalog.brands[at]=to;for(const x of [...models,...products])x.brand=to;
})}
/** Altera nome, custo, preço e mínimo de um modelo em uma única operação. */
function updateCatalogModel(d,brand,name,data){return change(d,n=>{
 const meta=model(n,brand,name);if(!meta)fail('Modelo não encontrado.');const to=upper(req(data.model??meta.model,'modelo'));
 if(mk(brand,to)!==mk(brand,name)&&model(n,brand,to))fail(model(n,brand,to).archived?'Já existe um modelo '+to+' nos arquivados. Use outro nome.':'O modelo '+to+' já existe nesta marca.');
 const products=n.products.filter(p=>inModel(p,brand,name));meta.model=to;for(const p of products)p.model=to;
 putModel(n,{...data,brand:meta.brand,model:to});
})}
const targets=(d,{id,brand,model:name})=>id!==undefined?p=>p.id===id:name!==undefined?p=>inModel(p,brand,name):p=>inBrand(p,brand);
const soldIds=d=>{const ids=new Set();for(const s of d.sales)for(const i of s.items)ids.add(i.productId);return ids};
/** Antes de apagar: quantos sabores e unidades saem, e quantos sabores vão para os arquivados. */
function removalImpact(d,target){const sold=soldIds(d),ps=d.products.filter(targets(d,target)).filter(p=>!p.archived);return {flavors:ps.length,units:total(ps,p=>p.qty),kept:ps.filter(p=>sold.has(p.id)).length}}
function dropProducts(n,target){
 const sold=soldIds(n),hit=targets(n,target);
 for(const p of n.products)if(hit(p)){movement(n,p,-p.qty,'Retirado do estoque ao apagar',today());p.archived=true}
 n.products=n.products.filter(p=>!hit(p)||sold.has(p.id));
}
function dropModels(n,hit){
 n.catalog.models=n.catalog.models.filter(m=>{if(!hit(m))return true;if(!n.products.some(p=>inModel(p,m.brand,m.model)))return false;m.archived=true;return true});
}
function deleteProduct(d,id){return change(d,n=>{get(n.products,id,'Produto');dropProducts(n,{id})})}
function deleteModel(d,brand,name){return change(d,n=>{if(!model(n,brand,name))fail('Modelo não encontrado.');dropProducts(n,{brand,model:name});dropModels(n,m=>inModel(m,brand,name))})}
function deleteBrand(d,brand){return change(d,n=>{
 if(!n.catalog.brands.some(b=>norm(b)===norm(brand)))fail('Marca não encontrada.');
 dropProducts(n,{brand});dropModels(n,m=>inBrand(m,brand));
 if(n.catalog.models.some(m=>inBrand(m,brand)))n.catalog.hiddenBrands=[...(n.catalog.hiddenBrands||[]).filter(b=>norm(b)!==norm(brand)),brand];
 else{n.catalog.brands=n.catalog.brands.filter(b=>norm(b)!==norm(brand));reveal(n,brand)}
})}
function movement(d,p,delta,reason,dt,saleId){int(delta,'Movimentação',-1e12);if(!delta)return;const from=p.qty,to=from+delta;if(to<0)fail('Estoque insuficiente: '+p.model+' / '+p.flavor+'. Há '+from+' un.');int(to,'Saldo de estoque');if(p.archived&&to>0)p.archived=false;p.qty=to;d.movements.push({id:uid(),date:date(dt),recordedAt:new Date().toISOString(),productId:p.id,brand:p.brand,model:p.model,flavor:p.flavor,delta,from,to,reason:req(reason,'motivo'),...(saleId?{saleId}: {})})}
function makeProduct(d,data){let brand=upper(req(data.brand,'marca')),mo=upper(req(data.model,'modelo')),flavor=upper(req(data.flavor,'variante'));let meta=model(d,brand,mo);if(!meta)meta=setModel(d,{brand,model:mo,cost:data.cost,min:data.min,price:data.price});else if(data.cost!==undefined&&data.cost!==meta.cost)meta=setModel(d,{brand,model:mo,cost:data.cost});else reveal(d,brand,meta);const fields={brand,model:mo,flavor,qty:0,cost:meta.cost,min:int(data.min??meta.min,'Mínimo'),price:int(data.price??meta.price,'Preço'),archived:false};
 // Um sabor arquivado com o mesmo nome volta com o próprio histórico, em vez de bloquear o cadastro.
 let p=d.products.find(x=>sku(x)===sku(fields));if(p&&!p.archived)fail('Este sabor já existe neste modelo.');if(p)Object.assign(p,fields);else d.products.push(p={id:uid(),...fields});movement(d,p,int(data.qty??0,'Quantidade inicial'),'Saldo inicial',today());return p}
function addProduct(d,p){return change(d,n=>makeProduct(n,p))}
function updateProduct(d,id,data){return change(d,n=>{
 const p=get(n.products,id,'Produto');let b=upper(req(data.brand??p.brand,'marca')),m=upper(req(data.model??p.model,'modelo')),f=upper(req(data.flavor??p.flavor,'variante'));const candidate={brand:b,model:m,flavor:f};const same=n.products.find(x=>x.id!==id&&sku(x)===sku(candidate));if(same)fail(same.archived?'Já existe '+f+' nos arquivados. Reative-o ou use outro nome.':'Este sabor já existe neste modelo.');
 const moved=mk(b,m)!==mk(p.brand,p.model);let meta=model(n,b,m);
 // O custo vale para o modelo todo. Preço e mínimo de um sabor são dele: não viram o padrão dos outros.
 if(!meta)meta=setModel(n,{brand:b,model:m,cost:data.cost??(moved?undefined:p.cost),min:data.min,price:data.price});
 else if(data.cost!==undefined&&data.cost!==meta.cost)meta=setModel(n,{brand:b,model:m,cost:data.cost});
 Object.assign(p,candidate,{cost:meta.cost,min:int(data.min??p.min,'Mínimo'),price:int(data.price??p.price,'Preço')});if(data.qty!==undefined)movement(n,p,int(data.qty,'Quantidade')-p.qty,'Ajuste por edição',today());if(data.archived===false)p.archived=false;
})}
function archiveProduct(d,id){return change(d,n=>{const p=get(n.products,id,'Produto');if(p.qty)fail('Zere o estoque antes de arquivar.');p.archived=true})}
function adjustStock(d,id,delta,reason,dt=today()){return change(d,n=>movement(n,get(n.products,id,'Produto'),int(delta,'Movimentação',-1e12),req(reason,'motivo'),dt))}
function clientMatch(d,name,ph,except){return d.clients.find(c=>c.id!==except&&(ph&&phoneKey(c.phone)===ph||!ph&&!phoneKey(c.phone)&&norm(c.name)===norm(name)))}
function addClient(d,data){return change(d,n=>{let name=req(data.name,'nome'),phone=txt(data.phone);if(clientMatch(n,name,phoneKey(phone)))fail('Cliente semelhante já cadastrado. Confira telefone e nome.');n.clients.push({id:uid(),name,phone,createdAt:date(data.createdAt??today()),notes:String(data.notes??''),legacyDates:[],legacy:[]})})}
function updateClient(d,id,data){return change(d,n=>{const c=get(n.clients,id,'Cliente'),name=req(data.name??c.name,'nome'),phone=txt(data.phone??c.phone);if((norm(name)!==norm(c.name)||phoneKey(phone)!==phoneKey(c.phone))&&clientMatch(n,name,phoneKey(phone),id))fail('Cliente semelhante já cadastrado.');Object.assign(c,{name,phone,notes:String(data.notes??c.notes),createdAt:data.createdAt===undefined?c.createdAt:data.createdAt===null?null:date(data.createdAt)})})}
function saveSale(d,data){return change(d,n=>{
 const prev=data.id?get(n.sales,data.id,'Venda'):null;if(prev&&prev.status!=='active')fail('Venda cancelada não pode ser editada.');
 const dt=date(data.date??prev?.date??today());if(dt>today())fail('Não é possível registrar venda futura.');
 if(!n.ranking)n.ranking={start:oldestSale(n,n.sales.length?today():dt)};
 const clientId=data.clientId===undefined?(prev?.clientId??null):data.clientId||null;if(clientId)get(n.clients,clientId,'Cliente');
 const input=list(data.items,'itens');if(!input.length)fail('Adicione ao menos um item.');
 const id=prev?.id||uid();const oldItems=prev?.items||[];
 // Restore old quantities only in the transaction clone. Failed edits never alter original.
 const previouslyArchived=new Set(n.products.filter(p=>p.archived).map(p=>p.id));
 if(prev)for(const i of oldItems)movement(n,get(n.products,i.productId,'Produto'),i.qty,'Estorno para edição',today(),id);
 const items=[];const consumedOld=new Set();
 for(const i of input){
   const p=get(n.products,i.productId,'Produto'),q=int(i.qty,'Quantidade',1);
   const ix=oldItems.findIndex((x,j)=>x.productId===p.id&&!consumedOld.has(j)&&x.price===(i.price??x.price));
   const old=ix>=0?oldItems[ix]:null;if(old)consumedOld.add(ix);
   const fallbackOld=old||oldItems.find(x=>x.productId===p.id);
   if(previouslyArchived.has(p.id)&&!fallbackOld||p.archived)fail('Produto arquivado: '+p.model);
   const price=int(i.price??fallbackOld?.price??p.price,'Preço');const cost=int(fallbackOld?.cost??p.cost,'Custo');
   const snapshot=fallbackOld||p;
   items.push({productId:p.id,brand:snapshot.brand,model:snapshot.model,flavor:snapshot.flavor,qty:q,price,cost});
   movement(n,p,-q,prev?'Venda editada':'Venda registrada',today(),id);
 }
 // Preserve prior archived status if balance stayed zero. A returned item becomes available.
 for(const p of n.products)if(previouslyArchived.has(p.id)&&p.qty===0)p.archived=true;
 const sale={id,clientId,date:dt,items,status:'active',payment:txt(data.payment??prev?.payment),notes:String(data.notes??prev?.notes??''),add:int(data.add??prev?.add??0,'Adicional'),freight:int(data.freight??prev?.freight??0,'Frete'),createdAt:prev?.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(prev){sale.revisions=[...(prev.revisions||[]),{date:prev.date,clientId:prev.clientId,items:prev.items,payment:prev.payment,notes:prev.notes,add:prev.add??0,freight:prev.freight??0,changedAt:new Date().toISOString()}];n.sales[n.sales.indexOf(prev)]=sale}else n.sales.push(sale);
})}
function cancelSale(d,id){return change(d,n=>{const at=n.sales.findIndex(x=>x.id===id);if(at<0)fail('Venda não encontrada.');const s=n.sales[at]={...n.sales[at]};if(s.status==='cancelled')fail('Venda já cancelada.');for(const i of s.items)movement(n,get(n.products,i.productId,'Produto'),i.qty,'Venda cancelada',today(),s.id);s.status='cancelled';s.cancelledAt=new Date().toISOString()})}
function saveEntry(d,data){return change(d,n=>{let prev=data.id?get(n.entries,data.id,'Lançamento'):null;let e={id:prev?.id||uid(),date:date(data.date??prev?.date??today()),type:data.type??prev?.type,description:req(data.description??prev?.description,'descrição'),category:txt(data.category??prev?.category),amount:int(data.amount??prev?.amount,'Valor'),notes:String(data.notes??prev?.notes??'')};if(prev)Object.assign(prev,e);else n.entries.push(e)})}
function deleteEntry(d,id){return change(d,n=>{get(n.entries,id,'Lançamento');n.entries=n.entries.filter(x=>x.id!==id)})}
function saveLegacyEntry(d,data){return change(d,n=>{let prev=data.id?get(n.legacyEntries,data.id,'Lançamento antigo'):null;const e={id:prev?.id||uid(),product:upper(req(data.product??prev?.product,'produto')),date:date(data.date??prev?.date??today())};for(const k of ['cost','sale','add','freight'])e[k]=int(data[k]??prev?.[k]??0,k,-1e12);if(prev)Object.assign(prev,e);else n.legacyEntries.push(e)})}
function deleteLegacyEntry(d,id){return change(d,n=>{get(n.legacyEntries,id,'Lançamento antigo');n.legacyEntries=n.legacyEntries.filter(x=>x.id!==id)})}
const total=(arr,fn)=>arr.reduce((a,x)=>a+fn(x),0);
const saleUnits=s=>total(s.items,i=>i.qty);
const saleRevenue=s=>total(s.items,i=>i.qty*i.price);
const saleCost=s=>total(s.items,i=>i.qty*i.cost)+(s.add??0)+(s.freight??0);
const order=(a,b)=>a<b?-1:a>b?1:0;
function clientStatsFrom(c,sales,asOf,start){
 sales.sort((a,b)=>order(b.date,a.date)||order(String(b.createdAt??''),String(a.createdAt??'')));
 const recent=sales.filter(s=>s.date>=start);let map=new Map();
 for(const s of recent)for(const i of s.items){const key=JSON.stringify([i.productId,i.brand,i.model,i.flavor]);let v=map.get(key);if(!v){v={productId:i.productId,brand:i.brand,model:i.model,flavor:i.flavor,qty:0,spent:0};map.set(key,v)}v.qty+=i.qty;v.spent+=i.qty*i.price}
 const lastDate=sales[0]?.date??null,firstDate=sales.at(-1)?.date??null,daysSince=lastDate?Math.round((Date.parse(asOf)-Date.parse(lastDate))/864e5):null;
 return {lastDate,firstDate,daysSince,active:recent.length>0,isNew:!!(c.createdAt&&c.createdAt>=start&&c.createdAt<=asOf),recurring:recent.length>0&&sales.length>=2,units30:total(recent,saleUnits),visits30:recent.length,spent30:total(recent,saleRevenue),unitsTotal:total(sales,saleUnits),spentTotal:total(sales,saleRevenue),visitsTotal:sales.length,sales,items30:[...map.values()],legacyDates:c.legacyDates,legacy:c.legacy||[]}
}
function clientStats(d,id,asOf=today()){
 const c=get(d.clients,id,'Cliente'),start=shift(asOf,-29);
 return clientStatsFrom(c,d.sales.filter(s=>s.clientId===id&&s.status==='active'&&s.date<=asOf),asOf,start);
}
// Group confirmed sales once for lists and dashboards; the detailed profile uses the same calculation.
function clientStatsMap(d,asOf=today()){
 const start=shift(asOf,-29),grouped=new Map(d.clients.map(c=>[c.id,[]]));
 for(const s of d.sales)if(s.status==='active'&&s.date<=asOf&&grouped.has(s.clientId))grouped.get(s.clientId).push(s);
 return new Map(d.clients.map(c=>[c.id,clientStatsFrom(c,grouped.get(c.id),asOf,start)]));
}
function stats(d,asOf=today(),byClient=clientStatsMap(d,asOf)){const start=shift(asOf,-29),cs=[...byClient.values()],ss=d.sales.filter(s=>s.status==='active'&&s.date>=start&&s.date<=asOf);return {active:cs.filter(c=>c.active).length,newClients:cs.filter(c=>c.isNew).length,recurring:cs.filter(c=>c.recurring).length,archived:cs.filter(c=>c.lastDate&&!c.active).length,neverPurchased:cs.filter(c=>!c.lastDate).length,units30:total(ss,saleUnits),visits30:ss.length,spent30:total(ss,saleRevenue),customersTotal:d.clients.length,start,end:asOf}}
function finance(d,start='0000-01-01',end=today()){date(start);date(end);if(start>end)fail('Período inválido.');let range=x=>x.date>=start&&x.date<=end;const sales=d.sales.filter(s=>s.status==='active'&&range(s)),entries=d.entries.filter(range),legacyEntries=d.legacyEntries.filter(range);const revenue=total(sales,saleRevenue)+total(legacyEntries,e=>e.sale),cost=total(sales,saleCost)+total(legacyEntries,e=>e.cost+e.add+e.freight),expenses=total(entries.filter(e=>e.type==='expense'),e=>e.amount),otherIncome=total(entries.filter(e=>e.type==='income'),e=>e.amount);return {revenue,cost,expenses,otherIncome,profit:revenue+otherIncome-cost-expenses,sales,entries,legacyEntries}}
/* Ranking de clientes: ciclos fixos de 30 dias que recomeçam do zero sozinhos.
   O começo fica gravado em d.ranking (campo opcional) na primeira venda registrada, para que lançar depois
   uma venda com data antiga não mude as datas do ciclo. Recomeçar à mão grava a data do dia. */
const CYCLE=30;
const oldestSale=(d,limit)=>d.sales.reduce((a,s)=>s.date<a?s.date:a,limit);
function rankingCycle(d,asOf=today()){
 // Uma data futura só acontece se o relógio do aparelho esteve errado: ela é ignorada.
 const saved=[d.ranking?.start,d.ranking?.previousStart].find(x=>x&&x<=asOf),first=saved??oldestSale(d,asOf),turns=Math.floor((Date.parse(asOf)-Date.parse(first))/864e5/CYCLE);
 const start=shift(first,turns*CYCLE),end=shift(start,CYCLE-1),month=shift(start,-CYCLE);
 // Antes do primeiro ciclo não há ciclo marcado: valem os 30 dias anteriores, se houve venda neles.
 const before=turns?month:first===d.ranking?.start&&d.ranking.previousStart?d.ranking.previousStart:d.sales.some(s=>s.date<start&&s.date>=month)?month:null;
 return {start,end,resetsOn:shift(end,1),day:Math.round((Date.parse(asOf)-Date.parse(start))/864e5)+1,daysLeft:Math.round((Date.parse(end)-Date.parse(asOf))/864e5)+1,length:CYCLE,previous:before?{start:before,end:shift(start,-1)}:null};
}
/** Clientes com compra confirmada no período, do maior para o menor. by: spent (valor), units ou visits. */
function ranking(d,{start,end},by='spent'){
 const rows=new Map(d.clients.map(c=>[c.id,{id:c.id,name:c.name,spent:0,units:0,visits:0,last:''}]));
 for(const s of d.sales){if(s.status!=='active'||s.date<start||s.date>end)continue;const r=rows.get(s.clientId);if(!r)continue;r.spent+=saleRevenue(s);r.units+=saleUnits(s);r.visits++;if(s.date>r.last)r.last=s.date}
 return [...rows.values()].filter(r=>r.visits).sort((a,b)=>b[by]-a[by]||b.spent-a.spent||b.units-a.units||b.visits-a.visits||byName(a.name,b.name));
}
function restartRanking(d,start=today()){return change(d,n=>{const now=rankingCycle(n,start);if(now.start===start&&!(n.ranking?.start>start))fail('O ranking já começou do zero hoje.');n.ranking={start,...(now.start<start?{previousStart:now.start}:{})}})}
function stable(x){if(Array.isArray(x))return '['+x.map(stable).join(',')+']';if(x!==null&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';return JSON.stringify(x)}
function fingerprint(x){const s=stable(x);let a=2166136261,b=0x9e3779b9;for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)+'-'+s.length}
function oldMoney(v){let s=String(v??0).trim();if(s.startsWith('-'))return -cents(s.slice(1));return cents(s||'0')}
function oldQty(v){if(v===undefined||v===null||v==='')return 0;return int(Number(v),'Quantidade')}
function importStock(n,raw){
 const ps=list(raw.products,'produtos legados');
 const catalog=raw.catalog??{brands:[],models:[]};
 const sourceMap=new Map(),sourceSkus=new Set();
 for(const b of list(catalog.brands,'marcas antigas'))ensureBrand(n,upper(req(b,'marca')));
 // Establish model metadata without overwriting current records.
 for(const m of list(catalog.models,'modelos antigos')){const b=upper(req(m.brand,'marca')),mo=upper(req(m.model,'modelo'));if(!model(n,b,mo))setModel(n,{brand:b,model:mo,cost:oldMoney(m.cost),min:oldQty(m.min??1)})}
 for(const p of ps){
   const b=upper(req(p.brand,'marca')),m=upper(req(p.model,'modelo')),f=upper(req(p.flavor,'variante'));
   ensureBrand(n,b);if(m==='NOVO MODELO'&&f==='NOVO SABOR')continue;
   let meta=model(n,b,m);if(!meta)meta=setModel(n,{brand:b,model:m,cost:oldMoney(p.cost),min:oldQty(p.min??1)});
   if(f==='NOVO SABOR')continue;
   const q=oldQty(p.qty),x={brand:b,model:m,flavor:f},key=sku(x);if(sourceSkus.has(key))fail('Backup de estoque contém variantes duplicadas: '+m+' / '+f);sourceSkus.add(key);
   let target=n.products.find(v=>sku(v)===key);
   if(target){if(target.qty!==q)fail('Estoque já existente diverge do backup: '+m+' / '+f+'. Não foi sobrescrito.')}
   else{target={id:uid(),...x,qty:q,cost:meta.cost,min:oldQty(p.min??meta.min),price:meta.price??0,archived:false};n.products.push(target)}
   if(p.id!=null){if(sourceMap.has(String(p.id)))fail('ID duplicado no backup de estoque.');sourceMap.set(String(p.id),target.id)}
 }
 // Historical movements are informational; never apply deltas again to snapshot quantities.
 for(const h of list(raw.history??[],'histórico antigo')){
   // Horário universal: depois das 21h daqui já é o dia seguinte lá.
   const when=String(h.date??''),dt=/T.*Z$/.test(when)&&!isNaN(Date.parse(when))?dayOf(new Date(when)):when.slice(0,10);date(dt);
   const sourceId=String(h.productId??'');let pid=sourceMap.get(sourceId)||n.products.find(p=>sku(p)===sku(h))?.id||'legacy-stock-'+fingerprint([sourceId,h.brand,h.model,h.flavor]);
   let delta=int(Number(h.delta),'Movimentação antiga',-1e12);let id='old-mov-'+fingerprint([h.id??null,h.date,sourceId,h.brand,h.model,h.flavor,h.delta,h.from,h.to,h.reason]);
   if(n.movements.some(m=>m.id===id))continue;
   const obj={id,date:dt,recordedAt:String(h.date),productId:pid,brand:upper(h.brand),model:upper(h.model),flavor:upper(h.flavor),delta,reason:txt(h.reason)||'Movimentação antiga',legacy:true};
   if(h.from!==undefined&&h.to!==undefined){obj.from=oldQty(h.from);obj.to=oldQty(h.to)}
   n.movements.push(obj)
 }
}
function importFinance(n,raw){
 for(const p of list(raw.products??[],'catálogo contábil antigo')){let item={name:upper(req(p.name,'produto')),cost:oldMoney(p.cost),sale:oldMoney(p.sale),add:oldMoney(p.add)};if(!n.financeCatalog.some(x=>norm(x.name)===norm(item.name)))n.financeCatalog.push(item)}
 const counts=new Map();
 for(const e of list(raw.entries,'lançamentos antigos')){
  const item={product:upper(req(e.product,'produto')),date:date(e.date),cost:oldMoney(e.cost),sale:oldMoney(e.sale),add:oldMoney(e.add),freight:oldMoney(e.freight)};
  const sig=fingerprint(item),i=(counts.get(sig)||0)+1;counts.set(sig,i);let id='old-fin-'+sig+'-'+i;if(!n.legacyEntries.some(x=>x.id===id))n.legacyEntries.push({id,...item});
 }
}
function importClients(n,raw){
 for(const c of list(Array.isArray(raw)?raw:raw.clients,'clientes antigos')){
   const name=req(c.name,'nome'),phone=txt(c.phone),ph=phoneKey(phone),startDate=c.startDate?date(c.startDate):null,purchases=oldQty(c.purchases??0);
   // A contact-only list provides no evidence of purchase dates or loyalty cards.
   if(c.id==null&&c.startDate===undefined&&c.purchases===undefined){
     const target=clientMatch(n,name,ph);
     if(target){if(ph&&norm(target.name)!==norm(name))fail('Mesmo telefone com nomes diferentes: '+name+'. Confira o backup.');}
     else n.clients.push({id:uid(),name,phone,createdAt:null,notes:'',legacyDates:[],legacy:[]});
     continue;
   }
   const legacyId=String(c.id??'legacy-client-'+fingerprint([name,ph,startDate,purchases]));const row={id:legacyId,startDate,purchases};
   let target=n.clients.find(v=>(v.legacy||[]).some(x=>x.id===legacyId));
   if(!target){
     // A known legacy ID identifies a record; two homonyms without phones may be different people.
     target=ph?clientMatch(n,name,ph):n.clients.find(v=>!phoneKey(v.phone)&&norm(v.name)===norm(name)&&(!(v.legacy||[]).length||c.id==null));
   }
   if(target){
     if(ph&&phoneKey(target.phone)&&ph!==phoneKey(target.phone))fail('Cliente legado com telefone conflitante: '+name);
     if(ph&&norm(target.name)!==norm(name))fail('Mesmo telefone com nomes diferentes: '+name+'. Confira o backup.');
     if(!ph&&norm(target.name)!==norm(name))fail('Identificador do cliente antigo conflitante.');
     target.legacy??=[];const existing=target.legacy.find(x=>x.id===legacyId&&x.startDate===startDate&&x.purchases===purchases);if(!existing)target.legacy.push(row);
     if(startDate&&!target.legacyDates.includes(startDate))target.legacyDates.push(startDate);
   }else n.clients.push({id:uid(),name,phone,createdAt:null,notes:'',legacyDates:startDate?[startDate]:[],legacy:[row]})
 }
}
// Legacy fidelity's CSV export: quoted fields, UTF-8 BOM and embedded commas/newlines.
function applyKnownPrices(n){
 // Exact name matches only. Keep existing stock cost and nonzero user-set sale prices.
 for(const m of n.catalog.models){
   const match=n.financeCatalog.filter(p=>norm(p.name)===norm(m.brand+' '+m.model));
   if(match.length!==1||match[0].sale<=0)continue;
   if(!m.price)m.price=match[0].sale;
   for(const p of n.products)if(mk(p.brand,p.model)===mk(m.brand,m.model)&&!p.price)p.price=m.price;
 }
}
function parseLegacyCSV(input){
 let s=String(input).replace(/^\uFEFF/,''),rows=[],row=[],cell='',quoted=false;
 const excel=s.match(/^sep=([,;])\r?\n/i);
 let separator=excel?excel[1]:null;
 if(excel)s=s.slice(excel[0].length);
 // Prefer the delimiter of the first nonempty header; quoted content is not a delimiter.
 if(!separator){
   const header=s.split(/\r\n|[\r\n]/).find(line=>line.trim())||'';
   let inside=false,commas=0,semicolons=0;
   for(let i=0;i<header.length;i++){const c=header[i];if(c==='"'){if(inside&&header[i+1]==='"')i++;else inside=!inside;}else if(!inside){if(c===',')commas++;if(c===';')semicolons++;}}
   separator=semicolons>commas?';':',';
 }
 for(let i=0;i<s.length;i++){let c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
 else if(c==='"'&&cell==='')quoted=true;else if(c===separator){row.push(cell);cell=''}else if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);if(row.some(x=>txt(x)))rows.push(row);row=[];cell=''}else cell+=c}
 if(quoted)fail('CSV contém aspas não fechadas.');row.push(cell);if(row.some(x=>txt(x)))rows.push(row);
 if(!rows.length)fail('CSV vazio.');
 const headers=rows.shift().map(norm);
 const name=headers.findIndex(x=>['NOME','NOME DO CLIENTE','CLIENTE'].includes(x));
 const phone=headers.findIndex(x=>['TELEFONE','NUMERO','NUMERO DE TELEFONE','CELULAR','WHATSAPP','CONTATO','FONE'].includes(x));
 const dt=headers.indexOf('DATA PRIMEIRA COMPRA'),qty=headers.indexOf('PODS');
 if(name<0||phone<0)fail('CSV precisa ter as colunas Nome e Telefone (ou Número).');
 // O Excel troca telefones longos por 5,58E+12 e perde os números.
 const broken=rows.find(r=>/^\s*\d(?:[.,]\d+)?E\+?\d+\s*$/i.test(r[phone]??''));if(broken)fail('O telefone de '+txt(broken[name])+' veio como '+txt(broken[phone])+'. No Excel, formate a coluna Telefone como texto e exporte de novo.');
 const unnamed=rows.find(r=>!txt(r[name]));if(unnamed)fail('Há uma linha sem nome no arquivo'+(txt(unnamed[phone])?' (telefone '+txt(unnamed[phone])+')':'')+'. Preencha o nome ou apague a linha. Nada foi importado.');
 return rows.map(r=>({name:r[name],phone:r[phone],...(dt>=0?{startDate:r[dt]||null}:{}),...(qty>=0?{purchases:r[qty]||0}:{})}));
}
function kindOf(raw){if(raw?.schema===1)return 'full';if(Array.isArray(raw)||Array.isArray(raw?.clients))return 'clients';if(Array.isArray(raw?.entries))return 'finance';if(Array.isArray(raw?.products)&&(raw.version===3||raw.catalog||raw.products.some(p=>'brand'in p)))return 'stock';fail('Formato desconhecido. Selecione o tipo de backup adequado.')}
function importData(d,raw,kind='auto'){
 if(typeof raw==='string'){try{raw=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{if(kind==='auto'||kind==='clients'){raw=parseLegacyCSV(raw);kind='clients'}else fail('JSON inválido.')}}
 if(!raw||typeof raw!=='object')fail('Backup inválido.');if(kind==='auto')kind=kindOf(raw);
 if(kind==='full'){validate(raw);return copy(raw)}
 return change(d,n=>{
  if(!['stock','finance','clients'].includes(kind))fail('Tipo de backup desconhecido.');
  // Idempotent exact file; row-level dedup for overlapping older exports.
  const hash=fingerprint(raw);if(n.imports.some(i=>i.kind===kind&&i.hash===hash))return;
  if(kind==='stock')importStock(n,raw);if(kind==='finance')importFinance(n,raw);if(kind==='clients')importClients(n,raw);if(kind==='stock'||kind==='finance')applyKnownPrices(n);
  n.imports.push({kind,hash,at:new Date().toISOString()});
 })
}
return {KEY,fingerprint,empty,load,save,validate,money,cents,legacyCents:oldMoney,today,shift,addProduct,updateProduct,archiveProduct,adjustStock,addCatalogBrand,upsertCatalogModel,catalogTree,renameBrand,updateCatalogModel,removalImpact,deleteProduct,deleteModel,deleteBrand,rankingCycle,ranking,restartRanking,addClient,updateClient,saveSale,cancelSale,saveEntry,deleteEntry,saveLegacyEntry,deleteLegacyEntry,stats,clientStats,clientStatsMap,finance,importData,parseLegacyCSV,saleUnits,saleRevenue,saleCost};
});
