// Mobile-first acceptance audit: run node mobile-audit.cjs --static or --browser.
// Browser mode requires Playwright and an installed WebKit (preferred iPhone engine)
// or Chromium (fallback). No customer data or network service used.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const DIR=__dirname;
const read=n=>fs.readFileSync(path.join(DIR,n),'utf8');
const devices=[
  {width:320,height:568,label:'iPhone SE (compact)'},
  {width:375,height:667,label:'iPhone SE / 8'},
  {width:390,height:844,label:'iPhone 13/14'},
  {width:430,height:932,label:'iPhone 15 Plus/Pro Max'}
];
const routes=['dashboard','sales','stock','clients','more','finance','settings'];
function staticAudit(){
 const index=read('index.html'), css=read('style.css'), ui=read('ui.js'), manifest=JSON.parse(read('manifest.json'));
 assert.match(index,/<meta[^>]+name=["']viewport["'][^>]+content=["'][^"']*width=device-width[^"']*viewport-fit=cover/i,'Viewport e safe area iOS');
 assert.equal(manifest.display,'standalone','PWA em modo standalone');
 assert.match(css,/env\(safe-area-inset-bottom/i,'Reserva inferior para indicador inicial do iPhone');
 assert.match(css,/position\s*:\s*fixed\b/i,'Navegação/elemento fixo declarado (geometria deve ser confirmada pelo navegador)');
 assert.match(css,/\b44px\b/i,'Alvo de toque 44px declarado (não prova tamanho efetivo)');
 assert.match(css,/\b16px\b/i,'Texto de controle 16px declarado (não prova tamanho efetivo)');
 for(const id of ['nav','view','dialog','dialog-close','dialog-title','dialog-body','toast']) assert.match(index,new RegExp('id=["\']'+id+'["\']'),'Identificador essencial '+id);
 assert.match(ui,/["']more["']/,'Rota Mais');
 for(const act of ['new-sale','new-client','new-product','view-client','edit-sale','cancel-sale','stock-plus'])assert.ok(ui.includes('"'+act+'"')||ui.includes("'"+act+"'"),'Ação preservada '+act);
 console.log('PASS STATIC: viewport, modo standalone, declaração de safe area, dimensões CSS, IDs, ações e rota Mais. Não mede layout real.');
}
function templateAudit(){
 const vm=require('node:vm'), C=require('./core.js');
 let data=C.empty(), day=C.today();
 data=C.addProduct(data,{brand:'MARCA AUDIT',model:'MODELO AUDIT',flavor:'A',qty:20,cost:7000,price:12000,min:2});
 data=C.addClient(data,{name:'Ana QA',phone:'83990001234',createdAt:day});
 data=C.addClient(data,{name:'Beto QA',phone:'83990004321',createdAt:day});
 data=C.saveSale(data,{clientId:data.clients[0].id,date:day,items:[{productId:data.products[0].id,qty:2}],payment:'Pix'});
 const map=new Map(),docEvents={},winEvents={},make=()=>({innerHTML:'',textContent:'',className:'',open:false,style:{},querySelector(){return null},querySelectorAll(){return []},addEventListener(){},showModal(){this.open=true},close(){this.open=false},focus(){},setSelectionRange(){}});
 const document={querySelector(s){if(s==='#import-form')return null;if(!map.has(s))map.set(s,make());return map.get(s)},addEventListener(n,f){docEvents[n]=f}};
 const location={hash:'#dashboard',protocol:'http:',hostname:'test.invalid'}, Core={...C,load:()=>JSON.parse(JSON.stringify(data)),save:d=>{data=d;return d}}, window={Core,addEventListener(n,f){winEvents[n]=f},scrollTo(){}};
 vm.runInContext(read('ui.js'),vm.createContext({window,document,location,navigator:{onLine:true},console,confirm:()=>true,setTimeout:()=>1,clearTimeout:()=>{},encodeURIComponent,decodeURIComponent}),{filename:'ui.js'});
 const html=()=>document.querySelector('#view').innerHTML, nav=()=>document.querySelector('#nav').innerHTML;
 const go=(name)=>{location.hash='#'+name;winEvents.hashchange();return html()};
 const click=(a,id)=>docEvents.click({target:{closest:()=>({dataset:{action:a,id}})}});
 assert.deepEqual([...nav().matchAll(/href="#([^"]+)"/g)].map(x=>x[1]),['dashboard','stock','clients','finance'],'quatro destinos e ação central');
 assert.match(nav(),/class="nav-sale" data-action="new-sale"/,'Ação central Vender');
 const expected={dashboard:'Hoje',sales:'Histórico de vendas',stock:'Seus produtos',clients:'Carteira de clientes',more:'Mais recursos',finance:'Resultado financeiro',settings:'Importar dados'};
 for(const [route,label] of Object.entries(expected)){assert.ok(go(route).includes(label),'Tela '+route);assert.equal((nav().match(/aria-current="page"/g)||[]).length,['settings','more'].includes(route)?0:1,'seleção atual '+route)}
 for(const route of ['sales','stock','clients','finance']){const contents=go(route);assert.ok(!/<table[ >]/.test(contents),'Tabela desktop não é layout principal '+route)}
 let contents=go('more');for(const dest of ['finance','settings','sales']){assert.ok(contents.includes('data-id="'+dest+'"'),'Menu legado contém '+dest);click('navigate',dest);assert.equal(location.hash,dest,'evento navegar '+dest);go(dest);contents=go('more')}
 assert.match(go('dashboard'),/data-id="sales"/);assert.match(go('finance'),/data-id="sales"/);
 const original=go('clients');
 docEvents.input({target:{type:'search',dataset:{state:'clientSearch'},value:'Ana QA'}});
 assert.match(document.querySelector('#client-results').innerHTML,/Ana QA/);
 assert.doesNotMatch(document.querySelector('#client-results').innerHTML,/Beto QA/);
 assert.equal(html(),original,'pesquisa não recria tela inteira e perde o teclado');
 click('view-client',data.clients[0].id);
 assert.match(document.querySelector('#dialog-body').innerHTML,/Histórico completo de vendas/);
 console.log('PASS TEMPLATE: sete áreas, quatro destinos e Venda direta, histórico e ajustes, listas nativas sem tabelas, busca CRM atualiza apenas resultados, ficha cliente. DOM simulado; sem geometria.');
}

try{staticAudit();templateAudit();if(process.argv[2]==='--browser'){const r=require('node:child_process').spawnSync(process.execPath,[path.join(DIR,'browser-v3.cjs')],{stdio:'inherit',env:process.env});process.exitCode=r.status??1;}}catch(e){console.error('AUDIT NOT PASSED:',e.message);process.exitCode=1;}
