'use strict';
// Only synthetic data. Never pass through the production account or vehicle bridge.
window.viewerBooted=true;
(()=>{
 const bridge=window.DemoNative;
 let job=JSON.parse(localStorage.getItem('demoBooking')||'{"useVehicleStatus":10}');
 const car={lock:{text:'已锁'},battery:{displaySoc:82},rangeKm:{selected:'estimated',estimated:373,cltc:450},
  charging:{targetSoc:90,lidText:'已关闭',mode:'未充电'},climate:{running:false,insideTempC:18.4,targetTempC:22},
  cockpit:{wheel:0},pose:{rear:0,port:0},tailGate:{text:'已关闭'},epb:{text:'已驻车'},sentry:{enabled:false},
  driving:{gear:'P',speedKmh:0},tyres:['fl','fr','rl','rr'].map((position,i)=>({position,pressureBar:2.5+i*.01,temperatureC:23+i}))};
 function update(){car.bodyTime=Date.now();receive('summary',JSON.parse(JSON.stringify(car)));refreshIcons()}
 function refresh(){
  let s={};
  try{s=JSON.parse(bridge?.snapshot()||localStorage.getItem('demoCar')||'{}')}catch{}
  car.lock.text=s.lk?'已解锁':'已锁';car.climate.running=!!s.rd;
  car.pose.rear=s.tr?100:0;car.pose.port=s.pt?100:0;
  car.charging.lidText=s.pt?'打开':'关闭';car.tailGate.text=s.tr?'打开':'关闭';update()
 }
 window.refreshDemo=refresh;
 function glyph(key){
  const symbol={central:car.lock.text==='已解锁'?'unlock':'lock',ready:'spark',rear:'car',port:'bolt',find:'find',ac:'fan',guard:'lock',tyre:'reset',battery:'bolt',nav:'find',location:'find',key:'key',park:'car',camera:'grid',info:'help',weather:'spark',windows:'doors',windowSet:'doors',scenes:'grid',trips:'rotate',flash:'light',heat:'bolt'};
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[symbol[key]||'grid']+'"/></svg>'
 }
 window.demoGlyph=glyph;
 function refreshIcons(){
  document.querySelectorAll('#shortcuts button i').forEach(n=>{
   n.classList.add('demoGlyph');n.innerHTML=glyph(n.closest('button').dataset.key)
  })
 }
 document.addEventListener('error',e=>{
  const n=e.target;if(n.tagName!=='IMG')return;
  const p=n.closest('[data-card]');
  if(p&&n.closest('.dashHead')){
   const span=document.createElement('span');span.className='demoGlyph';span.innerHTML=glyph(p.dataset.card);n.replaceWith(span)
  }else n.style.visibility='hidden'
 },true);
 function control(action,n){
  switch(action){
   case 'lock':case 'unlock':car.lock.text=action==='unlock'?'已解锁':'已锁';break;
   case 'ac_on':car.climate.running=true;if(n>=16&&n<=30)car.climate.targetTempC=n;break;
   case 'ac_off':car.climate.running=false;break;
   case 'super_ac_control':car.climate.running=n>0;break;
   case 'tailgate_control':car.pose.rear=n>0?100:0;car.tailGate.text=n>0?'打开':'关闭';break;
   case 'charge_lid_gate':car.pose.port=n>0?100:0;car.charging.lidText=n>0?'打开':'关闭';break;
   case 'steering_wheel_heat':car.cockpit.wheel=n;break;
   case 'defrost_control':car.cockpit.defrost=n>0;break;
   default:return tip('演示版未接入此操作')
  }
  update();tip('已更新演示车况')
 }
 const api={
  ready(){queueMicrotask(()=>{
   receive('state',{vid:'demo',cars:[{id:'demo',model:'07',name:'极越 07 · 演示'}],logged:true,paired:true});
   refresh();bridge?.ready()
  })},
  poll(){},guardSummary(){},refresh,control,comfort:control,widgetSummary(id,state){
   localStorage.setItem('demoCar',state);bridge?.publish(state)
  },
  guardChange(on){car.sentry={enabled:on,work:on?'监控中':'已关闭'};update();api.guardPage()},
  guardPage(){receive('guardPage',{...car.sentry,canChange:true})},
  cabin(vid,ticket,json){
   if(json){
    const p=JSON.parse(json);
    const cmdDetail={acControl:{op:p.ac===false?-1:1,temp:p.temp}};
    for(const [k,level] of Object.entries(p.levels||{}))cmdDetail[k]={level};
    job=p.op===3?{useVehicleStatus:10}:{useVehicleStatus:20,taskDetail:{cmdDetail,formattedUseVehicleTime:p.time,appointWeekday:p.days,cyclesType:p.days==='0000000'?1:4}};
    localStorage.setItem('demoBooking',JSON.stringify(job))
   }
   receive('cabin',{vid,ticket,data:job,notice:json?'仅保存于本机演示环境':''})
  },
  energyTrip(vid,serial){receive('energyTrip',{vid,serial,km:16.5,energy:2.6,avg:15.76})},
  simoAsk(text,context,ticket){receive('simoAi',{ticket,ok:true,answer:{op:'reply',text:'离线演示中，未连接语言模型。'}})}
 };
 window.Phone=new Proxy(api,{get:(o,k)=>o[k]||(()=>{})});
 document.addEventListener('DOMContentLoaded',()=>{
  for(const node of document.querySelectorAll('img'))if(node.complete&&!node.naturalWidth)node.dispatchEvent(new Event('error'))
 });
})();
