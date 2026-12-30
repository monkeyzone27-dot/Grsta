// Real ui.js event callbacks, minimal DOM emulation (not a real browser).
// Tests form serialization and atomic save/reversal against actual Core.
// No external packages/data. Run: node --test ui-v3-test.cjs
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const Core=require('./core.js');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const decode=s=>String(s).replace(/&(amp|lt|gt|quot|#39);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"', '#39':"'"}[key]));
const voids=new Set(['input','meta','link','br','hr','img','source','area','col','embed','param','wbr']);
class Node{
 constructor(tag,attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.children=[];this.parent=null;this.listeners={};this._text='';this._value=undefined;this.style={};this.scrollTop=0;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this.open='open'in attrs;this.hidden='hidden'in attrs;this.disabled='disabled'in attrs;this.required='required'in attrs;}
 get id(){return this.attrs.id||''}
 get name(){return this.attrs.name||''}
 get type(){return this.attrs.type||''}
 get className(){return this.attrs.class||''}
 set className(v){this.attrs.class=String(v)}
 get value(){if(this._value!==undefined)return this._value;if(this.tagName==='TEXTAREA')return this.textContent;if(this.tagName==='SELECT'){const opts=this.querySelectorAll('option');return (opts.find(e=>'selected' in e.attrs)||opts[0])?.value||''}return this.attrs.value||''}
 set value(v){this._value=String(v)}
 get elements(){return new Proxy({}, {get:(_,k)=>this.querySelector('[name="'+String(k)+'"]')})}
 get isConnected(){let p=this;while(p){if(p.tagName==='DOCUMENT')return true;p=p.parent}return false}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
 set textContent(s){this.clear();this._text=String(s)}
 get innerHTML(){return this._html||''}
 set innerHTML(html){this.clear();this._html=String(html);parse(html,this)}
 clear(){for(const child of this.children)child.parent=null;this.children=[];this._text='';this._html=''}
 append(node){if(node.parent)node.remove();node.parent=this;this.children.push(node)}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}}
 descendants(){return this.children.flatMap(c=>[c,...c.descendants()])}
 querySelectorAll(selector){return this.descendants().filter(e=>matchesChain(e,selector))}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
 closest(selector){for(let p=this;p;p=p.parent)if(matchesChain(p,selector))return p;return null}
 getAttribute(k){return this.attrs[k]??null}
 setAttribute(k,v){this.attrs[k]=String(v)}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f)}
 dispatch(n,event={}){const e={target:this,preventDefault(){this.defaultPrevented=true},...event};for(let p=this;p;p=p.parent)for(const f of p.listeners[n]||[])f(e);return e}
 showModal(){this.open=true}
 close(){this.open=false}
 setCustomValidity(msg){this.validationMessage=msg}
 focus(){this.focused=true}
 blur(){this.focused=false}
 scrollIntoView(){}
 setSelectionRange(){}
}
function parse(html,root){
 const stack=[root];
 for(const tok of String(html).match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+/g)||[]){
  const parent=stack.at(-1);
  if(tok.startsWith('<!--')||tok.startsWith('<!'))continue;
  if(tok.startsWith('</')){const t=tok.slice(2).split(/[\s>]/)[0].toUpperCase();for(let i=stack.length-1;i>0;i--)if(stack[i].tagName===t){stack.length=i;break}continue}
  if(tok.startsWith('<')){
   const m=tok.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/);if(!m)continue;
   const attrs={};for(const a of m[2].matchAll(/([^=\s"'<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g))attrs[a[1]]=decode(a[2]??a[3]??a[4]??'');
   const node=new Node(m[1],attrs);parent.append(node);if(!voids.has(m[1].toLowerCase())&&!tok.endsWith('/>'))stack.push(node);
  }else parent._text+=decode(tok);
 }
}
function matches(e,selector){
 if(!selector||e.tagName==='DOCUMENT')return false;
 const tag=selector.match(/^[a-zA-Z][\w-]*/);if(tag&&e.tagName!==tag[0].toUpperCase())return false;
 for(const m of selector.matchAll(/#([\w-]+)/g))if(e.id!==m[1])return false;
 for(const m of selector.matchAll(/\.([\w-]+)/g))if(!e.className.split(/\s+/).includes(m[1]))return false;
 for(const m of selector.matchAll(/\[([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g)){const v=m[2]??m[3]??m[4];if(!(m[1]in e.attrs)||(v!==undefined&&e.attrs[m[1]]!==v))return false}
 return true;
}
function matchesChain(e,selector){
 const parts=selector.split(/\s+(?![^\[]*\])/).filter(Boolean);if(!matches(e,parts.pop()))return false;
 let p=e.parent;
 while(parts.length){const s=parts.pop();while(p&&!matches(p,s))p=p.parent;if(!p)return false;p=p.parent}
 return true;
}
class SimulatedFormData{
 constructor(form){assert.ok(form?.tagName==='FORM','FormData recebe o formulário real montado pelo UI');this.entries=new Map();for(const e of form.descendants())if(['INPUT','TEXTAREA','SELECT'].includes(e.tagName)&&e.name&&!e.disabled&&(!['checkbox','radio'].includes(e.type)||'checked'in e.attrs))if(!this.entries.has(e.name))this.entries.set(e.name,e.value)}
 get(k){return this.entries.get(k)??null}
}
function harness(){
 const doc=new Node('document');parse(read('index.html'),doc);
 doc.createElement=tag=>new Node(tag);
 doc.body=doc.querySelector('body');
 const location={hash:'#dashboard',protocol:'http:',hostname:'test.invalid'},windowListeners={};
 let stored=Core.empty(),saves=0;
 stored=Core.addProduct(stored,{brand:'Marca teste',model:'Modelo A',flavor:'Variante A',qty:5,cost:7000,price:12000,min:1});
 stored=Core.addProduct(stored,{brand:'Marca teste',model:'Modelo B',flavor:'Variante B',qty:8,cost:5000,price:9500,min:1});
 stored=Core.addClient(stored,{name:'Cliente existente',phone:'83990001000',createdAt:Core.today()});
 const C={...Core,load:()=>JSON.parse(JSON.stringify(stored)),save:d=>{stored=JSON.parse(JSON.stringify(d));saves++;return d}};
 const window={Core:C,addEventListener(n,fn){windowListeners[n]=fn},scrollTo(){}};
 const context=vm.createContext({window,document:doc,location,navigator:{onLine:true},console,confirm:()=>true,setTimeout:()=>1,clearTimeout:()=>{},FormData:SimulatedFormData,encodeURIComponent,decodeURIComponent});
 vm.runInContext(read('ui.js'),context,{filename:'ui.js'});
 const $=s=>doc.querySelector(s), action=(name,id='',scope=doc)=>{
  const e=scope.querySelector('[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));assert.ok(e,'Ação gerada pelo UI não encontrada: '+name+' '+id);e.dispatch('click');return e;
 };
 const set=(selector,value)=>{const e=$(selector);assert.ok(e,'Campo não encontrado: '+selector);e.value=value;e.dispatch('input');return e};
 const form=()=>$('#sale-form');
 const row=pid=>form()?.querySelectorAll('.line-item').find(r=>r.querySelector('[name=productId]').value===pid);
 const rowSet=(pid,name,value)=>{const e=row(pid)?.querySelector('[name='+name+']');assert.ok(e,'Campo de item ausente');e.value=value;e.dispatch('input');return e};
 const submit=(f=form())=>{assert.ok(f,'Form ausente');assert.ok(f.listeners.submit?.length,'Callback de submit não anexado');f.dispatch('submit')};
 const data=()=>C.load();
 const toast=()=>$('#toast').textContent;
 return {$,action,set,row,rowSet,submit,form,data,toast,get saves(){return saves},nav:route=>{location.hash='#'+route;windowListeners.hashchange();}};
}
function assertSale(h,p1,p2,cid,qty1,qty2,price1){
 const d=h.data(),s=d.sales[0];
 assert.equal(d.sales.length,1);assert.equal(s.clientId,cid);
 assert.equal(d.products.find(p=>p.id===p1).qty,5-qty1);assert.equal(d.products.find(p=>p.id===p2).qty,8-qty2);
 assert.equal(s.items.find(i=>i.productId===p1).qty,qty1);assert.equal(s.items.find(i=>i.productId===p2).qty,qty2);
 assert.equal(s.items.find(i=>i.productId===p1).price,price1);assert.equal(s.payment,'Pix');
 const c=Core.clientStats(d,cid),f=Core.finance(d,Core.today(),Core.today()),revenue=qty1*price1+qty2*9500;
 assert.equal(c.units30,qty1+qty2);assert.equal(c.spent30,revenue);assert.equal(c.lastDate,Core.today());
 assert.equal(f.revenue,revenue);assert.equal(f.profit,revenue-qty1*7000-qty2*5000);
 return s.id;
}
test('UI V3: carrinho + novo cliente inline, falha de estoque atômica, venda, edição e cancelamento',()=>{
 const h=harness(),before=h.data(),p1=before.products[0].id,p2=before.products[1].id;
 // Central sale action opens the actual form registered by ui.js.
 h.action('new-sale','',h.$('#nav'));
 assert.ok(h.form());assert.equal(h.form().querySelectorAll('.line-item').length,0);
 h.set('#sale-product-search','Variante A');h.action('pick-sale-product',p1,h.form());
 h.action('pick-sale-product',p1,h.form());
 assert.equal(h.row(p1).querySelector('[name=qty]').value,'2');
 assert.equal(h.form().querySelectorAll('.line-item').length,1,'repetir produto deve incrementar, não duplicar linha de mesmo preço');
 h.action('quick-client-sale','',h.form());
 h.set('[name=newClientName]','Novo contato inline');h.set('[name=newClientPhone]','83990002000');
 assert.equal(h.form().querySelectorAll('.line-item').length,1,'cadastro inline perdeu carrinho');
 h.set('#sale-product-search','Variante B');h.action('pick-sale-product',p2,h.form());
 h.rowSet(p2,'qty',3);h.action('pick-payment','Pix',h.form());
 // Simulate bypassing browser constraint validation to prove Core/UI transaction is atomic.
 h.rowSet(p1,'qty',99);h.submit();
 assert.equal(h.saves,0,'não persistir cliente antes da venda válida');
 assert.deepEqual(h.data(),before,'venda inválida não pode alterar clientes/estoque/financeiro');
 assert.match(h.toast(),/estoque|saldo|quantidade/i);
 h.rowSet(p1,'qty',2);
 // Duplicate phone should not create new client or partially change stock.
 h.set('[name=newClientPhone]','83990001000');h.submit();
 assert.equal(h.saves,0);assert.deepEqual(h.data(),before);
 assert.match(h.toast(),/cliente|cadastrado/i);
 h.set('[name=newClientPhone]','83990002000');h.submit();
 const after=h.data(),cid=after.clients.find(c=>c.name==='Novo contato inline')?.id;
 assert.ok(cid);assert.equal(after.clients.length,before.clients.length+1);assert.equal(h.saves,1);
 const sid=assertSale(h,p1,p2,cid,2,3,12000);
 assert.match(h.$('#dialog-body').textContent,/Estoque, histórico do cliente e caixa atualizados/);
 h.action('view-sale',sid,h.$('#dialog'));
 h.action('edit-sale',sid,h.$('#dialog'));h.rowSet(p1,'qty',1);h.rowSet(p1,'price','130.00');h.submit();
 assert.equal(h.saves,2);assert.equal(h.data().clients.length,before.clients.length+1);
 assertSale(h,p1,p2,cid,1,3,13000);
 h.action('view-sale',sid,h.$('#dialog'));h.action('cancel-sale',sid,h.$('#dialog'));
 const d=h.data();assert.equal(h.saves,3);assert.equal(d.sales[0].status,'cancelled');assert.equal(d.products[0].qty,5);assert.equal(d.products[1].qty,8);
 assert.equal(Core.clientStats(d,cid).units30,0);assert.equal(Core.clientStats(d,cid).lastDate,null);assert.equal(Core.finance(d,Core.today(),Core.today()).revenue,0);
});
test('UI V3: venda avulsa, cancelamento de formulário, seleção de cliente cadastrado e edição sem duplicar',()=>{
 const h=harness(),before=h.data(),p1=before.products[0].id,cid=before.clients[0].id;
 h.action('new-sale','',h.$('#nav'));
 h.set('#sale-product-search','Variante A');h.action('pick-sale-product',p1,h.form());
 h.action('quick-client-sale','',h.form());h.set('[name=newClientName]','Cliente que desistiu');
 h.$('#dialog-close').dispatch('click');assert.equal(h.saves,0);assert.deepEqual(h.data(),before);
 h.action('new-sale','',h.$('#nav'));h.set('#sale-product-search','Variante A');h.action('pick-sale-product',p1,h.form());
 assert.equal(h.form().elements.clientId.value,'__walkin__');
 h.set('#sale-client-search','Cliente existente');h.action('pick-sale-client',cid,h.form());
 assert.equal(h.form().elements.clientId.value,cid);
 h.action('walkin-sale','',h.form());assert.equal(h.form().elements.clientId.value,'__walkin__');
 const stale=h.form();h.submit();const d=h.data();
 assert.equal(h.saves,1);assert.equal(d.sales.length,1);assert.equal(d.sales[0].clientId,null);assert.equal(d.clients.length,1);
 // A queued/replayed stale form event must not generate a duplicate sale.
 h.submit(stale);assert.equal(h.saves,1,'submissão repetida de formulário encerrado não deve persistir');assert.deepEqual(h.data(),d);
});
test('UI V3: atalhos da ficha e do estoque preenchem a venda sem registrar nada até confirmação',()=>{
 const h=harness(),before=h.data(),cid=before.clients[0].id,pid=before.products[0].id;
 h.nav('clients');h.action('view-client',cid,h.$('#view'));
 h.action('new-sale',cid,h.$('#dialog'));
 assert.equal(h.form().elements.clientId.value,cid);assert.equal(h.form().querySelectorAll('.line-item').length,0);
 h.$('#dialog-close').dispatch('click');
 h.nav('stock');h.nav('stock/MARCA%20TESTE/MODELO%20A');h.action('view-product',pid,h.$('#view'));h.action('sell-product',pid,h.$('#dialog'));
 assert.equal(h.row(pid).querySelector('[name=qty]').value,'1');
 assert.equal(h.row(pid).querySelector('[name=price]').value,'120,00','valor no formato brasileiro');
 assert.equal(h.form().elements.clientId.value,'__walkin__');
 h.$('#dialog-close').dispatch('click');
 assert.equal(h.saves,0);assert.deepEqual(h.data(),before);
});

test('Layout: resumo do pedido acompanha quantidade e preço sem confirmar a venda',()=>{
 const h=harness(),p=h.data().products[0];
 h.action('new-sale','',h.$('#nav'));assert.equal(h.$('#sale-order-shortcut').hidden,true);
 h.action('pick-sale-product',p.id,h.form());assert.equal(h.$('#sale-order-shortcut').hidden,false);
 assert.match(h.$('#sale-order-count').textContent,/1 unidade$/);assert.match(h.$('#sale-order-total').textContent,/120,00/);
 h.action('pick-sale-product',p.id,h.form());assert.match(h.$('#sale-order-count').textContent,/2 unidades$/);assert.match(h.$('#sale-order-total').textContent,/240,00/);
 h.rowSet(p.id,'price','100.00');assert.match(h.$('#sale-order-total').textContent,/200,00/);
 h.action('view-sale-order','',h.form());assert.equal(h.$('#sale-order-title').focused,true);assert.equal(h.saves,0);
 h.action('remove-line','',h.row(p.id));assert.equal(h.$('#sale-order-shortcut').hidden,true);assert.equal(h.saves,0);
});

test('Layout: erro de estoque fica visível dentro da camada do diálogo e limpa ao corrigir',()=>{
 const h=harness(),p=h.data().products[0];
 h.action('new-sale','',h.$('#nav'));h.action('pick-sale-product',p.id,h.form());h.rowSet(p.id,'qty',5);
 h.action('qty-plus','',h.row(p.id));const alert=h.$('#dialog-alert');
 assert.equal(alert.hidden,false);assert.match(alert.textContent,/Estoque disponível: 5 un/);
 assert.equal(h.$('#toast').className,'','nenhum toast invisível atrás do modal');
 assert.equal(h.$('#sale-form .form-error').hidden,true,'não duplicar aviso');
 assert.equal(h.saves,0);
 h.action('qty-minus','',h.row(p.id));assert.equal(alert.hidden,true);
 h.rowSet(p.id,'qty',99);h.submit();assert.equal(alert.hidden,false);assert.match(alert.textContent,/estoque|saldo|quantidade/i);
 assert.equal(h.saves,0);h.rowSet(p.id,'qty',4);assert.equal(alert.hidden,true);
 h.$('#dialog-close').dispatch('click');assert.equal(alert.hidden,true);
});

test('Layout: painel mantém métricas e possui somente a ação Vender da navegação',()=>{
 const h=harness();h.nav('dashboard');
 assert.equal(h.$('#view').querySelectorAll('[data-action="new-sale"]').length,0);
 assert.equal(h.$('#nav').querySelectorAll('[data-action="new-sale"]').length,1);
 assert.match(h.$('.home-primary').textContent,/Receita de vendas/);
 assert.match(h.$('.home-primary').textContent,/Unidades/);
});
