'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test'),{createRequire}=require('node:module');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
test('Every route, key metric and workflow gets a semantic palette without writing data',()=>{
 const source=read('ui-v3-test.cjs').split('function assertSale(')[0];
 const h=vm.runInNewContext(source+'\nharness()',{require:createRequire(path.join(__dirname,'ui-v3-test.cjs')),__dirname,console});
 const initial=h.data();
 for(const route of ['dashboard','stock','clients','finance','sales','settings','more']){
  h.nav(route);assert.equal(h.$('#main-content').getAttribute('data-module'),route);
 }
 h.nav('dashboard');
 for(const s of ['.dashboard-shortcuts','.dashboard-recent','.mini-stat[data-tone=success]','.mini-stat[data-tone=clients]','.mini-stat[data-tone=stock]'])assert.ok(h.$(s),s);
 h.nav('stock');for(const tone of ['stock','warning','danger'])assert.ok(h.$('.mini-stat[data-tone='+tone+']'),tone);
 h.action('new-product');assert.equal(h.$('#dialog').getAttribute('data-module'),'stock');
 h.nav('clients');h.action('new-client');assert.equal(h.$('#dialog').getAttribute('data-module'),'clients');
 h.nav('finance');h.action('new-entry');assert.equal(h.$('#dialog').getAttribute('data-module'),'finance');
 h.nav('dashboard');h.action('new-sale','',h.$('#nav'));assert.equal(h.$('#dialog').getAttribute('data-module'),'sales');
 assert.equal(JSON.stringify(h.data()),JSON.stringify(initial));
 assert.equal(h.saves,0);
});
