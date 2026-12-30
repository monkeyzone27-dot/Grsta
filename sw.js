// Cada versão é guardada inteira. A nova só entra quando a pessoa toca em "Atualizar agora" ou fecha todas as
// janelas: o app instalado no iPhone pode ficar semanas aberto. Nunca é ativada sozinha.
// RELEASE e FILES são gravados por "node versao.cjs". Cada arquivo baixado é conferido: se a publicação estiver
// pela metade, ou a rede entregar um arquivo velho, a versão atual continua e a nova é tentada mais tarde.
const RELEASE="188818d04e6d";
const FILES={
  "index.html":"4b315f4d515a400ec39e18532fd19f8c8146992f777158b242872cd227af2ebe",
  "style.css":"49cf33d7ae963ca74c06e2b4a82090b28eaf8d6c6757f7cc6959dfd60f4bc5b4",
  "core.js":"d0aa38e9cfdcbcc07484059f609cbf22ab5c048119e8c9b0f108337aeb0a72c1",
  "vault.js":"76af2ee39025816c8370e854a3abfa60beed66e00ab97d07280abfd1425a1457",
  "ui.js":"24a3ac4e58e75426c0e29613f1e49a0e0cee1dfbd2306f611df115f36d403e24",
  "manifest.json":"0f69ef273682421312f07a776226a71ba04e3446a98532965ac0a94c621f41a4",
  "icon-180.png":"34d03e12580814937c45faade20791f365447dc2628746411dd0003376689715",
  "icon-192.png":"85ac54bf7f71af8ee34bcecd48f32cb7ee0fb690386a788feef83c3e7274eb03",
  "icon-512.png":"00b58c6fa806b3a1b48bfe9cd063299913def1c3c6f4f0608bd5229364a50eb9"
};
const PREFIX="monkey-gestao-"+encodeURIComponent(self.registration.scope)+"-";
const CACHE=PREFIX+RELEASE;
const at=file=>new URL("./"+file,self.registration.scope);
const assetURLs=["",...Object.keys(FILES)].map(at);
const hex=buffer=>[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,"0")).join("");
async function download(file){
  const response=await fetch(new Request(at(file).href,{cache:"reload"}));
  if(!response.ok)throw Error("Arquivo ausente na publicação: "+file);
  const body=await response.arrayBuffer();
  if(hex(await crypto.subtle.digest("SHA-256",body))!==FILES[file||"index.html"])throw Error("Publicação incompleta: "+(file||"index.html"));
  return [at(file).href,new Response(body,{headers:{"Content-Type":response.headers.get("Content-Type")||"application/octet-stream"}})];
}
self.addEventListener("install",event=>{
  // Só abre o cache depois que tudo chegou e confere.
  event.waitUntil(Promise.all(["",...Object.keys(FILES)].map(download)).then(async all=>{
    const cache=await caches.open(CACHE);await Promise.all(all.map(([url,response])=>cache.put(url,response)));
  }));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",event=>{
  if(event.data==="SKIP_WAITING")self.skipWaiting();
});
// Safari refuses a navigation answered with a redirected response, which happens
// when the host rewrites /index.html to /. A clean copy has no redirect flag.
const clean=response=>response.redirected?new Response(response.body,{status:response.status,headers:response.headers}):response;
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.includes("/api/"))return;
  const asset=assetURLs.find(a=>a.pathname===url.pathname);
  if(!asset)return;
  // Match the canonical asset, even with a query string. All files belong to
  // the same release; never consult network for already precached files.
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const stored=await cache.match(asset.href);
    if(stored)return clean(stored);
    const response=await fetch(request);
    if(response.ok&&response.type==="basic")await cache.put(asset.href,response.clone());
    return response;
  }));
});
