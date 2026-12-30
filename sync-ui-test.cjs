/* UI-sync regression tests; deterministic DOM and network mocked. No live server/network. */
'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('./core.js');
const source=fs.readFileSync(process.env.MONKEY_UI_UNDER_TEST||path.join(__dirname,'ui.js'),'utf8');
function harness({raw=JSON.stringify(C.empty()),fetcher,confirm=()=>true}={}){
 let stateRaw=raw,writes=0,requests=[],backups=[];
 const store={getItem(){return stateRaw}};
 const Core={...C,load(){const d=JSON.parse(stateRaw);C.validate(d);return d;},save(d){C.validate(d);stateRaw=JSON.stringify(d);writes++;return d}};
 const elements=new Map(),handlers={};
 const el=()=>({innerHTML:'',textContent:'',value:'',className:'',open:false,style:{},addEventListener(){},querySelector(){return null},close(){this.open=false},click(){},remove(){},focus(){}});
 const document={body:{append(){}},querySelector(sel){if(sel==='#import-form')return null;if(!elements.has(sel))elements.set(sel,el());return elements.get(sel)},addEventListener(name,f){handlers[name]=f},createElement(){return el()}};
 document.querySelector('#sync-token').value='test-secret';
 const window={Core,addEventListener(){},scrollTo(){}};
 const context=vm.createContext({window,document,location:{hash:'#settings',protocol:'https:',hostname:'test.invalid'},navigator:{onLine:true},console,confirm,localStorage:store,Blob,URL:{createObjectURL(blob){backups.push(blob);return 'blob:test'},revokeObjectURL(){}},setTimeout:()=>1,clearTimeout:()=>{},fetch:(url,opts)=>{requests.push({url,opts});return fetcher(url,opts)}});
 vm.runInContext(source.replace(/\}\)\(\);\s*$/,'globalThis.__test={sync,persist};})();'),context);
 return {...context.__test,requests,backups,writes:()=>writes,raw:()=>stateRaw,setRaw(v){stateRaw=v},toast:()=>document.querySelector('#toast').textContent,html:()=>document.querySelector('#view').innerHTML,setToken(v){const e=document.querySelector('#sync-token');e.value=v;e.id='sync-token';handlers.input({target:e})}};
}
const response=(revision,data)=>({ok:true,status:200,json:async()=>({revision,data})});
const remote=C.addClient(C.empty(),{name:'Cliente remoto',phone:'83999999999'});
const local=C.addClient(C.empty(),{name:'Cliente local',phone:'83999999998'});
test('Sincronização recupera cópia local corrompida apenas após backup do conteúdo inválido; bloqueia envio inválido',async()=>{
 const u=harness({raw:'corrompido',fetcher:async()=>response(7,remote)});
 await u.sync('put');assert.equal(u.requests.length,0);assert.match(u.toast(),/inválidos/);
 await u.sync('get');assert.equal(u.writes(),1);assert.deepEqual(JSON.parse(u.raw()),remote);
 assert.equal(await u.backups[0].text(),'corrompido');assert.match(u.html(),/Revisão 7/);
});
test('Servidor vazio não concede revisão de envio quando local corrompido e nunca sobrescreve local',async()=>{
 const u=harness({raw:'corrompido',fetcher:async()=>response(0,null)});
 await u.sync('get');assert.equal(u.writes(),0);assert.equal(u.raw(),'corrompido');assert.match(u.html(),/Não conectado/);
 await u.sync('put');assert.equal(u.requests.length,1);assert.equal(u.writes(),0);
});
test('Consulta em andamento ignora segundo toque e preserva edição local feita durante a espera',async()=>{
 let release;const u=harness({fetcher:()=>new Promise(r=>release=r)});
 const pending=u.sync('get');
 await u.sync('get');assert.equal(u.requests.length,1);
 u.persist(local,'Alteração local');release(response(1,remote));
 await pending;assert.equal(u.writes(),1);assert.deepEqual(JSON.parse(u.raw()),local);assert.match(u.toast(),/mudaram durante/);
});
test('Mudança da chave durante consulta não aceita resposta da sessão anterior',async()=>{
 let release;const u=harness({fetcher:()=>new Promise(r=>release=r)});
 const pending=u.sync('get');u.setToken('outra-chave');release(response(1,remote));
 await pending;assert.equal(u.writes(),0);assert.match(u.toast(),/chave foi alterada/);
});
test('Restaurar snapshot integral invalida revisão antiga e exige nova verificação',async()=>{
 const u=harness({fetcher:async()=>response(1,local),raw:JSON.stringify(local)});
 await u.sync('get');assert.match(u.html(),/Revisão 1/);
 u.persist(remote,'Restaurado',true);assert.match(u.html(),/Não conectado/);
 await u.sync('put');assert.equal(u.requests.length,1);assert.match(u.toast(),/Verifique o servidor/);
});

test('Recuperação de base corrompida não substitui alteração feita por outra aba enquanto espera pelo servidor',async()=>{
 let release;const u=harness({raw:'corrompido',fetcher:()=>new Promise(r=>release=r)});
 const pending=u.sync('get');u.setRaw(JSON.stringify(local));release(response(3,remote));
 await pending;assert.equal(u.writes(),0);assert.equal(u.backups.length,0);assert.deepEqual(JSON.parse(u.raw()),local);assert.match(u.toast(),/mudaram durante/);
});
