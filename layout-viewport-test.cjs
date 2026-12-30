// Teste de unidade da reserva para o teclado, sem navegador: só a conta feita a partir do visualViewport.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Core=require('./core.js');
test('a folha reserva a altura do teclado, ignora sobras antigas e não briga com zoom nem com o computador',()=>{
 const nodes=new Map(),docEvents={},winEvents={},vvEvents={};
 function make(){const props=new Map();return {props,innerHTML:'',textContent:'',open:false,className:'',scrollTop:0,scrollHeight:844,clientHeight:744,isConnected:true,style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k),getPropertyValue:k=>props.get(k)||''},getBoundingClientRect:()=>({top:100,bottom:844,height:744}),querySelector:()=>null,querySelectorAll:()=>[],contains:()=>false,scrollTo(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},focus(){}}}
 const document={body:{setAttribute(){},hasAttribute:()=>false},querySelector:s=>{if(s==='#import-form'||s.startsWith('#sale-form'))return null;if(!nodes.has(s))nodes.set(s,make());return nodes.get(s)},addEventListener:(n,f)=>(docEvents[n]=docEvents[n]||[]).push(f)};
 const viewport={height:844,offsetTop:0,scale:1,addEventListener:(n,f)=>vvEvents[n]=f};
 const window={Core:{...Core,load:()=>Core.empty()},innerWidth:390,innerHeight:844,visualViewport:viewport,addEventListener:(n,f)=>winEvents[n]=f,scrollTo(){}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/ui.js','utf8'),{window,document,location:{hash:'#dashboard',protocol:'http:',hostname:'audit.invalid'},navigator:{onLine:true},console,setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:f=>f(),confirm:()=>true});
 const fire=(n,e)=>docEvents[n].forEach(f=>f(e)),cover=()=>document.querySelector('#dialog-body').props.get('--keyboard'),pan=()=>document.querySelector('#dialog').props.get('--pan');
 fire('click',{target:{closest:s=>s==='button'?{dataset:{action:'new-client'}}:null}});
 assert.equal(document.querySelector('#dialog').open,true);assert.equal(cover(),undefined);
 const field={tagName:'INPUT',type:'text',dataset:{},closest:s=>s==='#dialog'?{}:null};
 fire('focusin',{target:field});
 viewport.height=508;viewport.offsetTop=21;vvEvents.resize();assert.equal(cover(),'336px');assert.equal(pan(),'21px');
 viewport.offsetTop=0;vvEvents.scroll();assert.equal(pan(),undefined);
 viewport.height=460;vvEvents.resize();assert.equal(cover(),'384px','barra de sugestões');
 viewport.scale=1.5;vvEvents.resize();assert.equal(pan(),undefined,'zoom de pinça não move a folha');viewport.scale=1;
 viewport.height=844;viewport.offsetTop=2094;vvEvents.resize();assert.equal(pan(),undefined,'sobra antiga da rolagem não tira a folha da tela');
 window.innerWidth=1280;window.innerHeight=800;viewport.height=400;viewport.offsetTop=30;winEvents.resize();assert.equal(pan(),undefined,'computador não usa a reserva');
});
