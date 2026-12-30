const {stamp,apply}=require("./versao.cjs");
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
function harness(broken={}){
 const handlers={},entries=new Map(),calls={requests:[],add:[],fetch:[],deleted:[],claimed:0};const scope="https://example.test/monkey/";const prefix="monkey-gestao-"+encodeURIComponent(scope)+"-";
 const cache={match:async url=>entries.get(url),async put(url,r){entries.set(url,r)}};
 const ctx={URL,Request,Response,Uint8Array,crypto:require("node:crypto").webcrypto,fetch:async r=>{calls.fetch.push({url:r.url,cache:r.cache});const name=new URL(r.url).pathname.split("/").pop()||"index.html";if(name===broken.missing)return new Response("",{status:404});return new Response(name===broken.old?"versão velha":fs.readFileSync(__dirname+"/"+name))},caches:{open:async()=>cache,keys:async()=>[prefix+"old",prefix+stamp().release,"monkey-gestao-old","monkey-gestao-"+encodeURIComponent("https://example.test/outra/")+"-old","another-app"],delete:async key=>calls.deleted.push(key)},self:{registration:{scope},location:{origin:"https://example.test"},clients:{claim:async()=>calls.claimed++},addEventListener:(key,fn)=>handlers[key]=fn}};
 vm.runInNewContext(fs.readFileSync(__dirname+"/sw.js","utf8"),ctx);
 const fire=(type,request)=>{let result;handlers[type]({request,waitUntil:p=>result=p,respondWith:p=>result=p});return result};
 return {calls,entries,fire,scope,prefix};
}
test("PWA downloads fresh versioned shell and waits for clean activation",async()=>{
 const h=harness();await h.fire("install");assert.equal(h.entries.size,10);assert.equal(h.calls.fetch.length,10);assert.ok(h.calls.fetch.every(r=>r.cache==="reload"));await h.fire("activate");assert.deepEqual(h.calls.deleted,[h.prefix+"old"]);assert.equal(h.calls.claimed,1);
});
test("PWA uses whole cached shell offline and never intercepts API, POST, foreign or unrelated paths",async()=>{
 const h=harness();await h.fire("install");
 const before=h.calls.fetch.length,served=await h.fire("fetch",{method:"GET",url:h.scope+"ui.js?version=2"});assert.equal(await served.text(),fs.readFileSync(__dirname+"/ui.js","utf8"));assert.equal(h.calls.fetch.length,before);
 for(const request of [{method:"GET",url:"https://example.test/api/state"},{method:"POST",url:h.scope},{method:"GET",url:"https://evil.test/monkey/ui.js"},{method:"GET",url:"https://example.test/unrelated"}])assert.equal(h.fire("fetch",request),undefined);
});
test("sw.js foi preparado para os arquivos desta versão (rode: node versao.cjs)",()=>{
 const sw=fs.readFileSync(__dirname+"/sw.js","utf8");assert.equal(sw,apply(sw,stamp()));
});
test("publicação pela metade não entra: a versão atual continua e a nova é tentada depois",async()=>{
 for(const broken of [{old:"core.js"},{old:"index.html"},{missing:"vault.js"}]){const h=harness(broken);await assert.rejects(h.fire("install"));assert.equal(h.entries.size,0);}
});
