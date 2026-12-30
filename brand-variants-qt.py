# Geometry fallback: actual QtWebEngine 5.15.2 / Chromium 83 via Slicer.
# No screenshots, no Safari equivalence; older engine lacks flex gap, :has, dvh.
import qt, slicer, os, pathlib, html, json, tempfile
root=pathlib.Path(os.environ["LAYOUT_PROJECT"])
output=pathlib.Path(os.environ.get("LAYOUT_OUTPUT","/tmp/layout-qt-results.json"))
fixture=r"""
Object.hasOwn=Object.hasOwn||((o,k)=>Object.prototype.hasOwnProperty.call(o,k));
Array.prototype.at=Array.prototype.at||function(i){return this[i<0?this.length+i:i]};
const _data={};
Object.defineProperty(window,'localStorage',{value:{getItem:k=>_data[k]??null,setItem:(k,v)=>_data[k]=String(v),removeItem:k=>delete _data[k]}});
window.__errors=[];window.onerror=(msg)=>{window.__errors.push(String(msg))}; window.confirm=()=>true;
"""
seed=r"""
let seed=Core.empty(),t=Core.today();
for(let i=0;i<6;i++){
 seed=Core.addProduct(seed,{brand:'MARCA EXEMPLO EXTENSA SEM ESPAÇO '+i,model:'MODELO-DE-PRODUTO-'+('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(3)),flavor:'Variante longa para testar encaixe e legibilidade '+i,qty:i===5?0:(i===4?1:100000),cost:500000,price:900000,min:2});
 seed=Core.addClient(seed,{name:'CLIENTE FICTÍCIO MUITO LONGO '+('ABCDEFGHIJKLMNOPQRSTUVW'.repeat(4))+' '+i,phone:'83900000'+String(i).padStart(3,'0'),notes:'Observação extensa '+('TESTESEMESPACOS'.repeat(18)),createdAt:t});
}
for(let i=0;i<4;i++)seed=Core.addProduct(seed,{brand:seed.products[0].brand,model:seed.products[0].model,flavor:'Variação adicional com identificação completa '+i,qty:i===0?0:i===1?1:100,min:2,price:180,cost:110});
seed=Core.saveSale(seed,{clientId:seed.clients[0].id,items:[{productId:seed.products[0].id,qty:5000},{productId:seed.products[1].id,qty:3000}],date:t,payment:'Pix',notes:'Teste ' + 'Descrição'.repeat(40),add:10000000,freight:1200000});
seed=Core.saveEntry(seed,{description:'Despesa '+('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(4)),category:'Categoria extensa',date:t,type:'expense',amount:9000000000,notes:'Observação longa'});
seed.legacyEntries.push({id:'legacy-audit',product:'Produto legado '+('A'.repeat(150)),date:t,cost:50000000000,sale:90000000000,add:100000,freight:120000});Core.save(seed);
"""
index=(root/'index.html').read_text()
import base64
index=index.replace('src="./logo-monkey.jpg"','src="data:image/jpeg;base64,'+base64.b64encode((root/'logo-monkey.jpg').read_bytes()).decode()+'"')
index=index.replace('<link rel="stylesheet" href="./style.css">', '<style>'+(root/'style.css').read_text()+'</style>')
index=index.replace('<script src="./core.js" defer></script>','<script>'+fixture+'</script><script>'+(root/'core.js').read_text().replace('target.legacy??=[];', 'if(target.legacy==null)target.legacy=[];')+'</script><script>'+seed+'</script>')
index=index.replace('<script src="./ui.js" defer></script>','')
index=index.replace('</body>','<script>'+(root/'ui.js').read_text()+'</script></body>')
outer=pathlib.Path(tempfile.mkdtemp(prefix='monkey-qt-'))/'wrapper.html'
outer.write_text('<!doctype html><meta charset="utf-8"><iframe id="app" style="border:0;width:1280px;height:800px;display:block" srcdoc="'+html.escape(index,quote=True)+'"></iframe>')
v=slicer.qSlicerWebWidget()
v.resize(1000,600)
v.url=outer.as_uri()
def answer(js,result):
  print('QA_GEOMETRY',str(result)[:1200],flush=True)
  output.write_text(result)
  slicer.util.exit()
v.connect("evalResult(QString,QString)",answer)
js=pathlib.Path(os.environ["LAYOUT_JS"]).read_text()
qt.QTimer.singleShot(2000,lambda:v.evalJS(js))
qt.QTimer.singleShot(35000,lambda:slicer.util.exit())
