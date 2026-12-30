'use strict';
/* Prepara a publicação: grava em sw.js a impressão digital de cada arquivo do app.
   Rode "node versao.cjs" depois de mudar qualquer um deles e publique todos juntos. */
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const sha=x=>createHash('sha256').update(x).digest('hex');
const FILES=['index.html','style.css','core.js','vault.js','ui.js','manifest.json','icon-180.png','icon-192.png','icon-512.png'];
function stamp(dir=__dirname){
 const hashes=Object.fromEntries(FILES.map(f=>[f,sha(fs.readFileSync(path.join(dir,f)))]));
 return {hashes,release:sha(JSON.stringify(hashes)).slice(0,12)};
}
function apply(source,{hashes,release}){
 return source.replace(/const RELEASE="[^"]*";/,'const RELEASE="'+release+'";').replace(/const FILES=\{[^}]*\};/,'const FILES={\n'+Object.entries(hashes).map(([f,x])=>'  "'+f+'":"'+x+'"').join(',\n')+'\n};');
}
module.exports={stamp,apply,FILES};
if(require.main===module){const file=path.join(__dirname,'sw.js'),info=stamp();fs.writeFileSync(file,apply(fs.readFileSync(file,'utf8'),info));console.log('Versão '+info.release+' pronta. Publique sw.js junto com os outros arquivos.');}
