'use strict';
const $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q));
const icons={
 find:'M12 3a9 9 0 1 0 9 9M12 12l7-7M12 7a5 5 0 1 0 5 5M11 12h2',
 key:'M14 13a6 6 0 1 0-4-4l-8 8v5h5v-3h3v-3zM17 7.5h.1',
 rotate:'M6 8c-3 1-5 2.7-5 4.5C1 16 6 18 12 18s11-2 11-5.5C23 10 19 7 12 7M15 4l-3 3 3 3M6 15l2 3-3 2',
 light:'M14 5Q7 5 7 12t7 7q3-7 0-14M3 8h2M2 12h3M3 16h2M18 8h3m-3 4h4m-4 4h3',
 reset:'M3 8a10 10 0 1 1 1 10M3 3v5h5M12 7v5l4 2',
 down:'M5 9l7 7 7-7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6L6 18',
 sync:'M20 10a8 8 0 0 0-14-3L4 10m0-5v5h5M4 14a8 8 0 0 0 14 3l2-3m0 5v-5h-5',
 lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3',
 unlock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7.5 10V7a4.5 4.5 0 0 1 8.9-1M12 14v3',
 fan:'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 11Q4 1 12 2q5 0 .5 8M13 10q10-6 9 2 0 5-8 .5M14 13q6 10-2 9-5 0-.5-8M11 14Q1 20 2 12q0-5 8-.5',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 doors:'M7 10l3-6h8q2 0 2 2v13q0 1-2 1H7q-2 0-2-2v-5zM7 11h13M14 14h3M1 5l3 2-3 2',
 bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
 car:'M2 16v-4l3-2 2-5h10l2 5 3 2v5H2zM5 10h14M4 17v2h3v-2m10 0v2h3v-2M5 13l3 1m11-1-3 1',
 user:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21c0-8 18-8 18 0',
 wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0M12 19v.5',
 spark:'M10 3Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 3ZM19 2v6m3-3h-6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8Q12 12 12 14M12 17v.1'};
all('[data-i]').forEach(e=>e.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[e.dataset.i]+'"/></svg>');
let S={logged:false,cars:[]},data={},page='home',busy=false,read=false,tipTimer,half=44,panel='',bleKey={};
const phone=window.Phone;
function show(id,b){$(id).hidden=!b}
function text(id,t){$(id).textContent=t}
function el(tag,t,cls){const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e}
function tip(msg){
 clearTimeout(tipTimer);
 const node=$('tip');
 node.getAnimations().forEach(a=>a.cancel());
 text('tip',msg);show('tip',true);
 glide(node,[{opacity:0,marginBottom:'-6px'},{opacity:1,marginBottom:'0px'}],185);
 tipTimer=setTimeout(()=>{
  const a=glide(node,[{opacity:1},{opacity:0}],165);
  if(a)a.onfinish=()=>show('tip',false);else show('tip',false)
 },3135)
}
function go(k){
 if(document.body.classList.contains('arranging'))finishArrange();
 closeSheet();page=k;window.simoPage?.(k);all('main').forEach(e=>e.hidden=e.id!==k);all('nav button').forEach(e=>e.classList.toggle('on',e.dataset.go===k));
 $(k).scrollTop=0;renderEffects();
 glide($(k),[{opacity:.65,transform:'translateY(9px)'},{opacity:1,transform:'none'}],245);
 const tab=document.querySelector('nav button.on i');
 if(tab){
    const seq=String(performance.now());tab.dataset.seq=seq;
    const start=performance.now();
    function advance(now){
      if(tab.dataset.seq!==seq)return;
      let frame=Math.max(0,Math.floor((now-start)/40));
      if(frame>=25||!tab.parentElement.classList.contains('on')){
        tab.style.removeProperty('background');return;
      }
      tab.style.background='url(stock/tab_'+(k==='home'?'car':'mine')+'.png) '+(frame%5*25)+'% '+(Math.floor(frame/5)*25)+'% / 500% 500% no-repeat';
      requestAnimationFrame(advance)
    }
    requestAnimationFrame(advance)
 }
}
function stepBack(){const photo=document.querySelector('.photoViewer[open]');if(photo){photo.close();return true}if(window.simoDismissMini?.())return true;if(document.body.classList.contains('wideWatch')){setWide(false);return true}if(document.body.classList.contains('arranging')){finishArrange();return true}if(document.body.classList.contains('gallery')){$('leave').click();return true}if(panel){exitPanel();return true}if(page!=='home'){go('home');return true}return false}
function num(x,d=0,suffix=''){return x==null||x===''||!Number.isFinite(+x)?'—':Number(x).toFixed(d).replace(/\.0$/,'')+suffix}
function val(x){return x==null||x===''||x==='?'||x==='Unknown'?'—':String(x)}
const inUseNames={lock:'锁车',unlock:'解锁',close_door_lock:'关门锁车',window_control:'车窗',tailgate_control:'后备箱',charge_lid_gate:'充电口',guardSet:'哨兵模式',panic_vehicle:'寻车',super_ac_control:'一键备车'};
const inUseBlocked=new Set(Object.keys(inUseNames));
function vehicleInUse(){
 if(!read||preview)return false;
 const d=data.driving;
 if(!d)return false;
 const ts=Number(d.time);
 if(!Number.isFinite(ts)||ts<=0)return false;
 const age=Date.now()-(ts<1e12?ts*1000:ts);
 if(age<-5000||age>60000)return false;
 return Number(d.speedKmh)>0.5||/^(D|R|M|S|L|[1-9])/i.test(String(d.gear??'').trim());
}
function inUseDenied(action){
 return vehicleInUse()&&inUseBlocked.has(action)?'用车中，'+inUseNames[action]+'不可用':'';
}
window.vehicleInUse=vehicleInUse;
window.inUseDenied=inUseDenied;
function time(x){
 if(!x||!Number.isFinite(+x))return '—';
 const d=new Date(+x<1e12?x*1000:+x),pad=n=>('0'+n).slice(-2);
 return (d.getMonth()+1)+'月'+d.getDate()+'日 '+pad(d.getHours())+':'+pad(d.getMinutes());
}
function columns(id,pairs){
 $(id).textContent='';
 pairs.forEach(([label,value])=>{let d=el('div','');d.append(el('b',value),el('small',label));$(id).append(d)})
}
function lines(root,pairs,append=false){
 if(!append)root.textContent='';pairs.forEach(([key,value])=>{const row=el('div','','line');row.append(el('span',key),el('b',value));root.append(row)})
}
function settings(){
 show('login',true);text('login',S.logged?'重新登录':'登录');text('account',S.logged?'演示车主':'车主账号');
 text('accountTip',S.logged?'离线演示 · 仅使用模拟数据':'请登录极越账号');
 show('garage',S.logged);$('list').textContent='';
 S.cars.forEach((c,i)=>{
    const row=el('button','','line'+(c.id===S.vid?' chosen':''));
    row.append(el('span',c.name+' · '+String(i+1).padStart(2,'0')),el('b',c.id===S.vid?'当前车辆':'选择'));
    row.onclick=()=>{if(!busy){phone.choose(c.id);go('home')}};$('list').append(row)
 });
 if(!S.cars.length)$('list').append(el('small','暂无车辆，请检查账号并刷新'));
}
function render(){
 const car=S.cars.find(c=>c.id===S.vid), batt=data.battery||{}, range=data.rangeKm||{}, lock=val((data.lock||{}).text), temp=(data.climate||{}).targetTempC;
 const t=Number(temp)>=16&&Number(temp)<=30?num(temp,1,'°C'):'—';
 const power=batt.displaySoc!=null?batt.displaySoc:batt.realSoc;
 const displayed=currentRange(range);
 const soc=num(power,0,'%'),km=num(displayed.km);
 text('name',car?car.name:'极越 07');
 const suv=car&&car.model==='01', model=suv?'01':'07';
 if($('stage').dataset.model!==model){
   $('car').classList.toggle('suv',!!suv);
   $('stage').dataset.model=model; text('modelName','极越 '+model);
   window.dispatchEvent(new Event('changevehicle'));
 }
 const pose=read&&car&&data.pose?visualPose():{};
 const names={fl:'左前门',fr:'右前门',rl:'左后门',rr:'右后门',rear:'尾门',hood:'前盖',wfl:'左前窗',wfr:'右前窗',wrl:'左后窗',wrr:'右后窗'};
 const known=k=>Number.isFinite(pose[k])&&pose[k]>=0&&pose[k]<=100;
 const opened=Object.keys(names).filter(k=>known(k)&&pose[k]>0).map(k=>names[k]);
 const count=Object.keys(names).filter(known).length;
 text('bodyHint',read&&data.bodyTime?'状态刷新时间 '+time(data.bodyTime):'等待车况刷新');
 $('bodyHint').hidden=false;
 renderEffects();window.carSnapshot={dc:read&&data.charging?.mode==='直流充电',profile:data.profile||{},pose,angles:Object.fromEntries(Object.entries(data.angles||{}).filter(([k])=>![...movingParts.values()].some(m=>k in m.pose))),vid:S.vid,read:read&&!!car,bodyTime:data.bodyTime,time:time(data.bodyTime),reported:count};
 window.dispatchEvent(new Event('bodyupdate'));
 text('km',km);text('soc',soc);$('bar').style.width=Math.max(0,Math.min(100,+power||0))+'%';
 const inside=data.climate?.insideTempC;
 text('norm',displayed.kind||'续航');
 text('inside',Number.isFinite(inside)&&inside>=-50&&inside<=85?num(inside,1,'°'):'—°');
 text('temp',t==='—'?'调节空调':'设定温度 '+t);
 document.querySelector('.acCard').classList.toggle('running',data.climate?.running===true);
 $('shortcuts').classList.toggle('cooling',data.climate?.running===true);
 $('shortcuts').classList.toggle('unlocked',lock==='已解锁');quickState();
 text('estimated',chargingLabel(data.charging?.mode)||(displayed.km!=null?displayed.kind+' '+km+' km':'续航待更新'));
 const message=!S.logged?'等待车主登录':!car?'请选择车辆':!read?'车况待刷新':lock==='—'?'已读取车况':lock;
 text('status',busy?'正在同步…':(snapshotStale&&read?'车况更新延迟 · ':'')+message+(read&&!busy?'  ·  '+displayed.label:''));
 $('dot').classList.toggle('ok',read&&!busy);
 show('connect',!S.logged||!car);
 text('cta',!S.logged?'登录极越账号':'选择爱车');
 text('hint',!S.logged?'手机直连，点击前往登录':'在「我的」中查看车辆列表');
 columns('security',[['中控锁',lock],['尾门',val((data.tailGate||{}).text)],['充电口',val((data.charging||{}).lidText)],['驻车',val((data.epb||{}).text)]]);
 const tyres=data.tyres||[];
 text('pressure',tyres.length===4&&tyres.every(x=>x.pressureBar>0)?'最低 '+num(Math.min(...tyres.map(x=>x.pressureBar)),2,' bar'):'查看四轮胎压');
 text('stamp',data.bodyTime?'车身数据更新于 '+time(data.bodyTime):read?'车身数据时间未知':'车辆数据将在连接后显示');
 text('brief',!read?'登录并刷新车况后，可在这里查看续航、车锁和轮胎概况。':
  '当前电量 '+soc+'，'+displayed.label+(displayed.km==null?'，暂无读数':' '+km+' km')+'。中控锁状态为「'+lock+'」。'+
  (tyres.length===4&&tyres.every(x=>x.pressureBar>0)?'四轮胎压最低 '+num(Math.min(...tyres.map(x=>x.pressureBar)),2,' bar')+'。':'四轮胎压数据不完整。'));
 dashboard.refresh();

 document.body.classList.toggle('busy',busy);
 ['check','refresh','login'].forEach(k=>$(k).disabled=busy);

}
// 24 ordered frames are decoded from the stock UI animations. This layer has no command bridge.
function animateIcon(el,sprite,duration,repeat=false){
 const src='motion/'+sprite+'.png',marker=String(performance.now());
 el.dataset.run=marker;
 const img=new Image();
 img.onload=()=>{
  if(el.dataset.run!==marker)return;
  const start=performance.now();
  el.style.backgroundImage='url('+src+')';
  el.classList.add('feedback');
  if(repeat){el.hidden=false;$('stage').classList.add('loading')}
  function tick(t){
   if(el.dataset.run!==marker)return;
   const f=Math.floor(24*Math.max(0,t-start)/duration);
   if(f>=24&&!repeat){
    el.style.backgroundImage='';el.style.backgroundPosition='';el.classList.remove('feedback');return;
   }
   el.style.backgroundPosition=(f%6*20)+'% '+(Math.floor((f%24)/6)*100/3)+'%';
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 };
 img.src=src;
}
let snapshotStale=false,visual=null,visualTimer,pendingSheetOpen='';
const movingParts=new Map();
function clearMotion(all=true){
 if(all)movingParts.clear();
 clearTimeout(visualTimer);visual=null;if(panel==='windowSet')document.querySelector('.windowRange')?.sync?.(data.pose);
 for(const e of document.querySelectorAll('#shortcuts .sentMotion'))e.classList.remove('sentMotion')
}
function visualPose(){
 const pose={...data.pose};
 for(const [key,m] of movingParts){
  if(m.vid!==S.vid||Date.now()>m.until){movingParts.delete(key);continue}
  Object.assign(pose,m.pose)
 }
 return pose
}
function reconcile(v){
 for(const [key,m] of movingParts){
  const keys=Object.keys(m.pose),stamp=Number(v.bodyTime);
  const close=keys.every(k=>Number.isFinite(v.pose?.[k])&&Math.abs(v.pose[k]-m.pose[k])<=(key==='windows'?2:0));
  if(stamp>m.stamp&&close){
    if(!m.hit)m.hit=Date.now();
    if(Date.now()-m.hit>=1200){
      movingParts.delete(key);
      if(visual===m)clearMotion(false)
    }
  }else m.hit=0;
 }
}
let heatPending=null;
function markHeat(v){
 const pending={vid:v.vid,on:v.value===1};
 heatPending=pending;quickState();updateBatteryHeat();
 setTimeout(()=>{if(heatPending===pending){heatPending=null;quickState();updateBatteryHeat()}},42000)
}
function previewSent(v){
 if(v.vid!==S.vid||!read)return;
 clearMotion(false);
 const key=({window_control:'windows',charge_lid_gate:'port',tailgate_control:'rear',ac_on:'ac',ac_off:'ac',lock:'central',unlock:'central',close_door_lock:'central',super_ac_control:'ready',panic_vehicle:v.value===1?'find':'flash',guardSet:'guard',battery_pack_heat:'heat'})[v.action];
 if(!key)return;
 if(key==='heat')markHeat(v);
 const pose={};
 if(key==='windows')for(const k of ['wfl','wfr','wrl','wrr'])pose[k]=v.value;
 if(key==='port'||key==='rear')pose[key]=v.value===1?100:0;
 visual={vid:S.vid,key,pose,stamp:data.bodyTime,started:Date.now()};
 if(Object.keys(pose).length){
   visual.until=Date.now()+(key==='rear'?12500:9000);
   movingParts.set(key,visual);
   const captured=visual;
   setTimeout(()=>{if(movingParts.get(key)===captured){movingParts.delete(key);render()}},visual.until-Date.now()+5)
 }
 const btn=document.querySelector('#shortcuts [data-key='+key+']');
 btn?.classList.add('sentMotion');
 visualTimer=setTimeout(()=>{clearMotion(false);render()},key==='rear'?9500:key==='windows'?6200:3500);
 render()
}
function desktopEntry(key){
 if(key==='ENERGY'){
  if(read&&S.logged&&S.vid&&!snapshotStale){go('home');openSheet('battery');return}
  pendingSheetOpen='battery';return
 }
 if(key==='SIMO'||key==='HOME'||key==='SETTINGS'||key==='REFRESH')
   return go(key==='SIMO'?'ai':key==='SETTINGS'?'me':'home');
 const requested=/^(UNLOCK|READY|TRUNK|PORT)([01])$/.exec(key);
 if(requested)key=requested[1];
 const actions={UNLOCK:()=>control(data.lock?.text==='已解锁'?'lock':'unlock'),READY:()=>ask('super_ac_control',data.climate?.running===true?-1:1),
   TRUNK:()=>quickItems.get('rear').click(),PORT:()=>quickItems.get('port').click()};
 if(!Object.hasOwn(actions,key))return;
 if(!read||!S.logged||!S.vid||snapshotStale||busy)return tip('请先登录并刷新车况');
 if(requested){
  if(key==='UNLOCK'&&!['已锁','已上锁','已解锁'].includes(data.lock?.text)||key==='READY'&&typeof data.climate?.running!=='boolean')
    return tip('状态未确认，请刷新车况');
  const state={UNLOCK:data.lock?.text==='已解锁',READY:data.climate?.running===true,TRUNK:data.pose?.rear>0,PORT:data.pose?.port>0};
  if(state[key]===(requested[2]==='1'))return tip('车辆已是目标状态，桌面快捷方式已更新')
 }
 actions[key]()
}
function publishWidget(){
 if(!phone.widgetSummary||!S.logged||!S.vid)return;
 const soc=data.battery?.displaySoc??data.battery?.realSoc,km=currentRange(data.rangeKm).km;
 const model=S.cars.find(c=>c.id===S.vid)?.model==='01'?'01':'07';
 const stamp=data.bodyTime?time(data.bodyTime).slice(-5):'';
 const lk=data.lock?.text==='已解锁'?1:0,rd=data.climate?.running===true?1:0;
 const tr=Number(data.pose?.rear)>0?1:0,pt=Number(data.pose?.port)>0?1:0;
 phone.widgetSummary(S.vid,JSON.stringify({km,soc,stamp,model,lk,rd,tr,pt,lat:data.location?.latitude,lng:data.location?.longitude,est:data.rangeKm?.estimated,cltc:data.rangeKm?.cltc,place:(window.placeName?.()||'').slice(0,30)}))
}
let guardPending=null;
function receive(type,v){
 if(type==='state'&&(!v.logged||v.vid!==S.vid))guardPending=null;
 if(guardPending&&guardPending.vid===S.vid){
   const source=type==='summary'?v?.sentry:type==='guardPage'?v:null;
   if(Date.now()>=guardPending.until||source?.enabled===guardPending.enabled)guardPending=null;
   else if(source)Object.assign(source,{enabled:guardPending.enabled,work:guardPending.work})
 }
 if(type==='spaceThumbnail'&&v.vid===S.vid&&S.logged){
  const slot=document.querySelector('.localParking');
  if(slot){const img=el('img','');img.alt='车位照片';img.src='data:image/jpeg;base64,'+v.jpg;slot.replaceChildren(img)}return
 }
 if(type==='spaceCleared'&&v===S.vid){dashboard.refresh();return}
 if(type==='spaceSaved'&&v===S.vid){dashboard.refresh();window.refreshSpace?.();return}
 if(type==='cabinProgress')return cabin.progress(v);
 if(type==='cabin')return cabin.receive(v);
 if(type==='heatResult'&&v.vid===S.vid){
   heatPending=null;quickState();updateBatteryHeat();
   if(!v.ok)tip('电池加热 · '+v.message);
   else setTimeout(()=>{
     if(S.vid!==v.vid)return;
     const h=data.charging?.batteryHeat;
     if(h==='fault')tip('车辆报告电池加热故障');
     else if(!h||['on','ready'].includes(h)!==(v.value===1))tip('电池加热状态尚未同步，请在能量中心核对')
   },6500);
   return
 }
 if(type==='actionSent'){
   if(v?.vid===S.vid&&v.action==='guardSet'){
    const enabled=v.value===1,work=enabled?'开启中':'关闭中';
    const pending=guardPending={vid:S.vid,enabled,work,until:Date.now()+12000,previous:data.sentry,detail:guardDetail};
    setTimeout(()=>{if(guardPending===pending&&S.vid===pending.vid){
     guardPending=null;data.sentry=pending.previous;guardDetail=pending.detail;render();phone.refresh?.()
    }},12010);
    data.sentry={...data.sentry,enabled,work};guardDetail={...guardDetail,enabled,work,canChange:false};
    render();quickState();dashboard.refresh()
   }
   previewSent(v);return
 }
 if(type==='actionFailed'){if(v===S.vid){if(guardPending){data.sentry=guardPending.previous;guardDetail=guardPending.detail;guardPending=null}clearMotion();render()}return}
 if(type==='energyTrip'){if(v.vid===S.vid&&v.serial===energySerial)showRecent?.(v);return}
 if(type==='tripDetail'){tripDetailReply(v);return}
 if(type==='trips'){tripReply(v);return}
 if(type==='state'&&(v.vid!==S.vid||!v.logged)){
   heatPending=null;clearMotion();clearTimeout(tripRequest?.timer);tripRequest=null;tripCache=null;
   if(panel==='trips'||panel==='camera')closeSheet()
 }
 if(type==='summary'&&v.mobileBlocks){
  try{v={...mobileSummary(v.mobileBlocks,solarWeather),profile:v.profile||{}}}catch(e){snapshotStale=true;render();return}
 }
 if(type==='summary'&&read&&Number(v.bodyTime)>0&&Number(v.bodyTime)<Number(data.bodyTime)){
   for(const k of ['pose','angles','doors','tailGate','bodyTime','lock','tyres'])v[k]=data[k]
 }
 if(type==='summary'&&movingParts.size)reconcile(v);
 if(['simoAccepted','simoLevel','simoSpeaking','simoSpeech','simoListening','simoVoiceError','simoAi','simoHistory','simoCommandDone'].includes(type)){window.simoReceive?.(type,v);return}
 if(window.officialReceive&&officialReceive(type,v))return;
 if(type==='state'&&(v.vid!==S.vid||!v.logged)){cabin.clear();window.simoClear?.()}
 if(type==='snapshotStale')snapshotStale=!!v;
 if(type==='bleKeyState'){bleKey=v||{};quickState();dashboard.refresh();if(panel==='key')renderBleKey();else if(panel==='park'&&window.renderOfficialPark)renderOfficialPark($('content'));window.simoReceive?.('bleKeyState',bleKey);return}
 if(type==='openPanel'){desktopEntry(v);return}
 if(type==='inlineState'){inlineState(v);return}
 if(window.sceneEditorEvent&&sceneEditorEvent(type,v))return;
 if(type==='scenesError'||type==='scenesRead'||type==='scenesPending'){
   if(type==='scenesRead'&&v&&!v.recommended&&(!v.vid||v.vid===S.vid))dashboard.scenes(v);
   if(panel==='scenes'&&(!v?.vid||v.vid===S.vid)&&(type!=='scenesRead'||!!v.recommended===recommended))showSceneList(type==='scenesRead'?v:null,type==='scenesError'?v:null);
   return
 }
 if(type==='vehicleFeedback'){if(v?.vid===S.vid)window.dispatchEvent(new CustomEvent(type,{detail:v}));return}
 if(type==='confirmedAction'){
   const key=v==='close_door_lock'?'lock':v;
   if(['ac_on','ac_off','lock','unlock'].includes(key)){
     const icon=document.querySelector(key.startsWith('ac')?'#shortcuts [data-key=ac] i':'#shortcuts [data-key=central] i');
     if(icon)animateIcon(icon,key,key.startsWith('ac')?450:1320)
   }
 }
 if(type==='busy'){busy=v;if(v){show('warning',false);show('connectionError',false)}}
 if(type==='state'){
   if(v.vid!==S.vid||!v.logged){dashboard.clear();solarCell=null;weatherOpt=false;preview='';read=false;data={};closeSheet()}
   S=v;if(typeof v.weatherEnabled==='boolean')weatherOpt=v.weatherEnabled;if(page==='ai')window.simoPage?.('ai');settings()
 }
 if(type==='summary'){
   snapshotStale=false;
   if(!('profile' in v)&&data.profile)v.profile=data.profile;
   if(panel==='windowSet')document.querySelector('.windowRange')?.sync?.(v.pose);
   if(!('sky' in v)&&data.sky)v.sky=data.sky;
   if(!('weather' in v)&&data.weather&&weatherOpt)v.weather=data.weather;
   if(guardPending&&Date.now()<guardPending.until&&v.sentry&&v.sentry.enabled!==guardPending.enabled)
      Object.assign(v.sentry,{enabled:guardPending.enabled,work:guardPending.work});
   data=v;read=true;chargeDistance();publishWidget();window.ensurePlace?.();if(!panel&&page==='me'&&justPaired)go('home');justPaired=false;
   if(!panel){const pending=pendingSheetOpen;pendingSheetOpen='';if(pending==='battery'){go('home');openSheet('battery')}}}
 if(type==='commandStarted'&&['ac','battery','windowSet'].includes(panel))closeSheet()
 if(type==='problem'){read=false;data={};closeSheet();for(const k of ['warning','connectionError']){text(k,v);show(k,true)}tip(v)}
 if(type==='weatherOpt'){weatherOpt=v;if(!v)delete data.weather}
 if(type==='localWeather'&&weatherOpt)data.weather=v;
 if(type==='guardSummary'){if(v.vid===S.vid)dashboard.guard(v.guard);return}
 if(type==='guardPage'){dashboard.guard(v)}
 if(type==='guardPage'&&panel==='guard'&&!leaving){guardDetail=v;renderEffects();const old=document.querySelector('.guardCard');if(old){old.remove();guardCard($('content'))}}
 if(type==='ownerAccepted'&&panel===(v==='guardSet'?'guard':'nav')){closeSheet();if(v==='guardSet')openSheet('guard')}
 if(type==='notice')tip(v);
 if(type==='summary'&&panel==='location'&&window.officialSummary)officialSummary();
 if(panel==='battery'&&(type==='summary'||type==='busy'))updateBatteryHeat();
 render()
}
function closeSheet(){cabin.leave();if(activeTrip)backTrip();if(panel==='camera'&&!leaving)stopInline();if(window.resetEditor){restoreStage();resetEditor();returnPanel=''}guardDetail=null;renderEffects();show('shade',false);$('content').replaceChildren();panel=''}
const places=[['fl','主驾','driver'],['fr','副驾','passenger'],['rl','左后','rear_left'],['rr','右后','rear_right']];
function ask(action,value){
 if(!read||busy||!S.logged||!S.vid)return tip('请先刷新车辆状态');
 const denied=inUseDenied(action);if(denied)return tip(denied);
 phone.comfort(action,value)
}
function choice(parent,title,fn,cls=''){
 const btn=el('button',title,cls);btn.onclick=fn;parent.append(btn);return btn
}
function stateName(x){
 return x===0?'关闭':x===true?'开启':x===false?'关闭':typeof x==='number'?x+' 档':x||'未上报'
}
function levels(box,action,current){
 const group=el('div','','steps');
 for(const level of [-1,1,2,3]){
   const button=choice(group,level<0?'关闭':level+' 档',()=>ask(action,level));
   button.classList.toggle('chosen',current===(level<0?0:level))
 }
 box.append(group)
}
function zone(box,label,action,value){
 const wrap=el('div','','zone');
 const caption=el('div','', 'zoneLabel');
 caption.append(el('strong',label),el('small',stateName(value)));
 wrap.append(caption);levels(wrap,action,value);box.append(wrap)
}
function cabinControls(body,preset){
 const c=data.cockpit||{},air=data.climate||{};
 const tabs=el('div','','panelTabs'),map=el('div','','cabin comfortMap'),controls=el('div','','controls');
 const model=el('div','','seatArt');
 model.style.backgroundImage='url(stock/bg_'+($('stage').dataset.model==='01'?'mars':'venus')+'_cockpit_environment_black.webp)';
 const wind=el('img','','wind');wind.src='stock/air_wind.webp';wind.alt='';wind.hidden=air.running!==true;
 model.append(wind);
 const ring=el('span','','wheelWarm');ring.hidden=!(c.wheel>0);ring.setAttribute('aria-label','方向盘加热');model.append(ring);
 if($('stage').dataset.model==='07'&&air.running===true){
   const rear=el('div','','rearJet');
   rear.setAttribute('aria-hidden','true');
   for(const angle of [19,12,5,-5,-12,-19]){
     const ray=el('i','');ray.style.transform='rotate('+angle+'deg)';
     ray.style.animationDelay=(-Math.abs(angle)*.11)+'s';rear.append(ray)
   }
   model.append(rear)
 }
 map.append(model);
 let seat='fl';
 const seats=[];
 for(const [key,name] of places){
   const s=c.seats?.[key]||{},front=key[0]==='f';
   const mode=s.heat>0?'heat':s.vent>0?'vent':'',level=s[mode];
   const button=choice(model,'',()=>{seat=key;select(1)},'spot '+key);
   button.setAttribute('aria-label',name+'座椅');seats.push(button);
   if(mode&&[1,2,3].includes(level)){
     const glow=el('i','','halo');glow.style.backgroundImage='url(stock/bg_'+(front?'front':'rear')+'_seat_'+mode+level+(front?'.png':'.webp')+')';button.append(glow)
   }
   const status=mode?(mode==='heat'?'加热':'通风')+' '+level:s.heat===0&&s.vent===0?'关闭':s.heat==='已开启'?'加热中':s.vent==='已开启'?'通风中':'查看';
   const tag=el('span','',mode);tag.append(el('b',name),el('small',status));button.append(tag)
 }
 const airLabel=el('div','','airLabel');
 airLabel.append(el('span','车内 '+num(air.insideTempC,1,'°C')),el('span','空调 '+stateName(air.running)));
 map.append(airLabel);
 const stamp=el('small',c.time?'座舱数据 · '+time(c.time):'座舱时间未上报','panelStamp');
 body.append(tabs,map,controls,stamp);
 const target=preset??air.targetTempC;
 half=target>=16&&target<=30?Math.round(target*2):44;
 function select(i){
   tabs.style.setProperty('--tab',i);
   Array.from(tabs.children).forEach((e,k)=>{e.classList.toggle('activeTab',i===k);e.setAttribute('aria-pressed',String(i===k))});
   seats.forEach((e,j)=>e.classList.toggle('selectedSeat',i===1&&places[j][0]===seat));
   controls.replaceChildren();
   const panel=el('div','','panelIn');controls.append(panel);
   if(i===1){
     const [,n,id]=places.find(x=>x[0]===seat),s=c.seats?.[seat]||{};
     zone(panel,n+'加热',id+'_seat_heat',s.heat);zone(panel,n+'通风',id+'_seat_vent',s.vent);
     panel.append(el('small','点选图中的座位可切换。档位以车辆回报为准。','controlNote'))
   }else if(i===2){
     zone(panel,'方向盘加热','steering_wheel_heat',c.wheel);
     for(const [title,id,v,icon] of [['一键除霜','defrost_control',c.defrost,'icon_defrost_close.png']]){
       const row=el('div','','switchRow'),pic=el('img','');pic.src='stock/'+icon;pic.alt='';
       row.append(pic,el('span',title));
       for(const value of [-1,1])choice(row,value===1?'开启':'关闭',()=>ask(id,value),v===(value===1)?'chosen':'');
       panel.append(row)
     }
     panel.append(el('small','后挡风加热 · '+stateName(c.rearGlass)+'　 PM2.5 · '+num(c.pm25),'controlNote'))
   }else{
     const row=el('div','','tempSelect'),label=el('b','');
     const track=el('input','','degrees');track.type='range';track.min=32;track.max=60;track.step=1;track.setAttribute('aria-label','空调设定温度');
     const minus=choice(row,'−',()=>change(-1));row.append(label);const plus=choice(row,'+',()=>change(1));
     function change(delta){half=Math.min(60,Math.max(32,half+delta));label.textContent=num(half/2,1,' °C');minus.disabled=half===32;plus.disabled=half===60;track.value=half;track.setAttribute('aria-valuetext',label.textContent);map.style.setProperty('--heat',String((half-32)/28));track.style.setProperty('--pct',(half-32)/28*100+'%')}
     track.oninput=()=>{half=Number(track.value);change(0)};change(0);
     panel.append(row,track);
     const bar=el('div','','acActions');
     choice(bar,'关闭空调',()=>control('ac_off'));choice(bar,'开启并设置温度',()=>control('ac_on'),'primary');panel.append(bar);
     const rapid=el('div','','rapidBar');
     for(const [id,label] of [['cooling','极速制冷'],['heating','极速制热']]){
      const col=el('div'),img=el('img');img.src='stock/ic_max_'+id+'.png';img.alt='';
      const run=choice(col,label,()=>ask('ac_rapid_'+id,1));run.prepend(img);
      const stop=choice(col,'停止',()=>ask('ac_rapid_'+id,-1));stop.setAttribute('aria-label','停止'+label);
      rapid.append(col);
      if(id==='cooling'){
       const frost=el('div'),icon=el('img');icon.src='stock/icon_defrost_close.png';icon.alt='';
       const defrost=choice(frost,'除霜',()=>ask('defrost_control',c.defrost?-1:1));
       defrost.prepend(icon);defrost.setAttribute('aria-pressed',String(!!c.defrost));rapid.append(frost)
      }
     }
     panel.append(rapid);zone(panel,'方向盘加热','steering_wheel_heat',c.wheel);
     choice(panel,'预约出行',()=>openSheet('booking'),'bookingLink')
   }
 }
 ;['空调','座椅','更多调节'].forEach((t,i)=>choice(tabs,t,()=>select(i)));
 select(0)
}
function tyrePanel(body){
 // 官方 3.4.0 fragment_poc_vehicle_tyre：俯视车图、四轮标注、外伸温度/压力文字。
 // 手机直连的 wire 只有压力/温度；若官方 getTyreDetail 的文本和告警字段已存在，则原样使用。
 const wrap=el('div','','tyreV3'),map=el('div','','tyreFit'),art=el('div','','tyreCanvas');
 const car=el('img','','tyreCar');car.src='stock/bg_vehicle_remote_controller.webp';car.alt='车辆俯视图';art.append(car);
 for(const [k,title] of [['fl','左前'],['fr','右前'],['rl','左后'],['rr','右后']]){
   const t=data.tyres?.find(x=>x.position===k||(!x.position&&x.name===title))||{};
   // 与官方 PocVehicleTyreFragment.setTyreImgColor 同序：先温度提示，再由压力提示覆盖；
   // 仅 status/alarmlevel 明确给出时才着色，不把普通温度或偏高胎压猜成告警。
   let wheel='gray',arrow='blue',pressureColor='',tempColor='';
   if(Number(t.tyreTemperatureStatus)===1&&Number(t.tyreTemperatureAlarmlevel)===1){wheel='yellow';arrow='yellow';tempColor='warn'}
   if(Number(t.tyrePressureStatus)===2){
     if(Number(t.tyrePressureAlarmlevel)===1){wheel='yellow';arrow='yellow';pressureColor='warn'}
     else if(Number(t.tyrePressureAlarmlevel)===2){wheel='red';arrow='red';pressureColor='danger'}
   }else if(Number(t.tyrePressureStatus)===1&&Number(t.tyrePressureAlarmlevel)===1){wheel='yellow';arrow='yellow';pressureColor='warn'}
   const side=k[1]==='l'?'left':'right',pos=k[0]==='f'?'front':'back';
   const tire=el('img','','tyreWheel '+k+' '+wheel);tire.src='stock/ic_vehicle_tyre_'+wheel+'.webp';tire.alt=title+'轮胎';
   const lead=el('img','','tyreArrow '+k+' '+arrow);lead.src='stock/ic_vehicle_tyre_right_'+pos+'_'+arrow+'.webp';lead.alt='';
   art.append(tire,lead);
   const n=el('div','','tyreInfo '+k),p=el('strong','','tyrePressure '+pressureColor),h=el('small','','tyreTemp '+tempColor);
   p.className=p.className.trim();h.className=h.className.trim();
   p.textContent=t.tyrePressureText||(t.pressureBar==null?'—':num(t.pressureBar,2,' bar'));
   h.textContent=t.tyreTemperatureText||(t.temperatureC==null?'—':num(t.temperatureC,1,' °C'));
   n.title=title;n.append(p,h);art.append(n)
 }
 map.append(art);wrap.append(map,el('small','车身数据 '+time(data.bodyTime),'tyreStamp'));
 body.append(wrap);
 const ts=data.tyres?.filter(t=>t.pressureBar>0)||[];
 const foot=el('div','','tyreFoot');
 if(ts.length===4)lines(foot,[['最低胎压',num(Math.min(...ts.map(t=>t.pressureBar)),2,' bar')],['四轮最大压差',num(Math.max(...ts.map(t=>t.pressureBar))-Math.min(...ts.map(t=>t.pressureBar)),2,' bar')]],true);
 else foot.append(el('p','部分车轮数据尚未上报。'));
 body.append(foot)
}
// Coordinates share the 1000 x 500 orthographic projection in energy_car.cjs.
function chargingLabel(mode){
 return $('stage').dataset.model==='07'&&mode==='交流充电'?'充电中':mode
}
function batteryChassis(art,soc,active){
 const frame=el('div','','packView'),car=el('img','','powerShell');
 car.src='stock/dc_body_07.png';car.alt='极越 07 透明底盘';
 frame.append(car);art.append(frame);
 const known=Number.isFinite(soc)&&soc>=0&&soc<=100;
 if(!known&&!active)return;
 const layer=el('canvas','','packCells');layer.width=1303;layer.height=540;
 layer.setAttribute('aria-label',(active?'直流口能量输入 ':'')+(known?'剩余电量 '+soc+'%':'电量未知'));
 frame.append(layer);
 const ctx=layer.getContext('2d');if(!ctx)return;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const gun=new Image();
 if(active)gun.src='stock/img_charge_detail_connect_07.png';
 // Both layers use the 2172 x 900 artwork coordinates. Measured pack ribs at
 // the top and bottom of the lid define the perspective of the charge boundary.
 const box=new Path2D('M762 400 L1405 398 Q1421 399 1498 420 L1523 518 Q1434 548 1416 549 L751 551 Q742 551 743 543 Z');
 const ribs=[[1501,1528],[1331,1349],[1149,1152],[964,952],[761,741]];
 function cross(f){
  const k=Math.min(3,Math.floor(f*4)),d=f*4-k;
  return ribs[k].map((x,j)=>x+(ribs[k+1][j]-x)*d)
 }
 const feed=new Path2D('M1880 397 C1800 406 1730 472 1511 472');
 // The cable shares the source image transform with the gun. The original
 // socket starts at (507,769), so overlap it inside the grip.
 const plugMap=new DOMMatrix([1.96,0,0,1.96,1880-492*1.96,397-730*1.96]);
 const cable=new Path2D(),collar=new Path2D();
 cable.addPath(new Path2D('M665 932 C550 932 537 850 505 764'),plugMap);
 collar.addPath(new Path2D('M504 761 L512 786'),plugMap);
 function path(line,color,width,blur=0){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.shadowBlur=blur;ctx.shadowColor=color;ctx.stroke(line);ctx.shadowBlur=0
 }
 let last=-Infinity;
 function draw(now,refresh=false){
  if(!layer.isConnected)return;
  if(!refresh&&active&&!still)requestAnimationFrame(t=>draw(t));
  if(!refresh&&now-last<32&&!still)return;
  last=now;
  const t=now/1000;
  ctx.setTransform(layer.width/2172,0,0,layer.height/900,0,0);
  ctx.clearRect(0,0,2172,900);ctx.lineCap='round';
  if(known&&soc>0&&car.naturalWidth){
   const [top,bottom]=cross(soc/100);
   ctx.save();ctx.clip(box);
   ctx.beginPath();ctx.moveTo(top,398);ctx.lineTo(bottom,551);
   ctx.lineTo(1532,551);ctx.lineTo(1532,398);ctx.closePath();ctx.clip();
   ctx.drawImage(car,730,390,810,170,730,390,810,170);
   const g=ctx.createLinearGradient(0,398,0,551);
   const colors=soc<=15&&!active?['#ffda93','#f29b27','#d38524']:['#7bffe4','#00e7c2','#00ab9a'];
   colors.forEach((c,i)=>g.addColorStop(i/2,c));
   ctx.globalCompositeOperation='multiply';ctx.fillStyle=g;ctx.fillRect(740,395,790,165);
   ctx.globalCompositeOperation='source-over';
   if(active&&!still){
    const x=1550-(t%2.2)/2.2*(1550-top+240);
    const sweep=ctx.createLinearGradient(x-40,0,x+198,0);
    sweep.addColorStop(0,'#ffffff00');sweep.addColorStop(.19,'#daffff88');sweep.addColorStop(1,'#baffff00');
    ctx.fillStyle=sweep;ctx.fillRect(740,398,790,155)
   }
   if(soc<100)path(new Path2D('M'+top+' 398 L'+bottom+' 551'),'#efffff',7,4);
   ctx.restore()
  }
  if(!active)return;
  ctx.save();
  path(cable,'#29354a',21);path(cable,'#516680',11);
  path(feed,'#00cba9a8',21,13);
  for(const line of [cable,feed]){
   ctx.setLineDash([46,94]);ctx.lineDashOffset=still?0:-t*235;
   path(line,'#47ffdc',11,8);path(line,'#f6ffff',4);ctx.setLineDash([])
  }
  ctx.restore();
  if(gun.naturalWidth){
   ctx.save();ctx.transform(plugMap.a,0,0,plugMap.d,plugMap.e,plugMap.f);
   ctx.clip(new Path2D('M449 755 L483 712 L522 709 L504 736 L513 775 L503 779 L486 753 Z'));
   ctx.drawImage(gun,441,698,90,90,441,698,90,90);ctx.restore()
  }
  path(collar,'#273344',25);path(collar,'#5c7285',12);path(collar,'#72ffe2',5,3);
  const r=still?37:37+6*Math.sin(t*4);
  ctx.beginPath();ctx.arc(1880,397,r,0,Math.PI*2);ctx.strokeStyle='#5dffde';ctx.lineWidth=6;
  ctx.shadowColor='#00ffbd';ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0
 }
 const refresh=()=>draw(performance.now(),true);
 car.onload=refresh;
 if(active)gun.onload=refresh;
 requestAnimationFrame(draw)
}
function currentRange(r={}){
 const mode=r?.selected,kind=mode==='estimated'?'实估':mode==='cltc'?'CLTC':'';
 const value=kind?r[mode]:null;
 const km=Number.isInteger(value)&&value>=0&&value<=999?value:null;
 return {kind,label:kind==='CLTC'?'CLTC 续航':kind?kind+'续航':'续航模式未确认',km}
}
function updateBatteryHeat(){
 const card=document.querySelector('.batteryHeat');
 if(!card)return;
 const q=data.charging||{},status=q.batteryHeat;
 const running=status==='on'||status==='ready';
 card.classList.toggle('heating',running);
 const value=heatPending?(heatPending.on?'等待开启回报':'等待停止回报'):({on:'加热中',ready:'待加热',off:'已关闭',fault:'加热故障'})[status]||'状态未上报';
 card.querySelector('small').textContent=[String(q.batteryTemperature??'').replace(/^电池温度\s*/,''),value].filter(Boolean).join(' · ');
 for(const btn of card.querySelectorAll('button')){
  const start=btn.dataset.heat==='1';
  btn.hidden=start?running||status==='fault':status==='off';
  btn.disabled=busy||!read||!!heatPending;
 }
}
let energySerial=0,showRecent;
function chargeDistance(){
 const q=data.charging||{},km=data.mileageKm;
 if(!S.logged||!S.vid||!Number.isFinite(km)||km<=0)return;
 const key='chargeBase.'+S.vid;
 try{
  let prev=JSON.parse(localStorage.getItem(key));
  const start=Number(q.start)||0,end=Number(q.end)||0;
  if(q.isCharging||['直流充电','交流充电'].includes(q.mode)){
   localStorage.setItem(key,JSON.stringify({start,km}));return 0
  }
  if(!prev||prev.km>km||start&&prev.start!==start||end&&prev.end&&end!==prev.end)return;
  if(end&&!prev.end&&end>=start)localStorage.setItem(key,JSON.stringify({...prev,end}));
  return km-prev.km
 }catch{}
}
function energyHistory(body){
 const serial=++energySerial,box=el('div','','energyHistory'),recent=el('div'),since=el('div');
 box.append(recent,since);body.append(box);
 function line(row,title,km,kwh,hint){
  row.replaceChildren(el('small',title),el('strong',km==null?hint:num(km,1,' km')+'  ·  '+(kwh==null?'能耗未上报':num(kwh,2,' kWh'))));
  if(km!=null&&hint)row.append(el('small',hint))
 }
 const km=chargeDistance(),avg=data.energyPer100km;
 line(since,'自充电以来',km,avg>0&&km!=null?km*avg/100:null,km==null?'等待记录下次充电':avg>0?'能耗按车辆平均电耗估算':'');
 line(recent,'最近一次行程',null,null,'正在读取…');
 showRecent=v=>{
  if(!box.isConnected)return;
  line(recent,'最近一次行程',v.km,v.energy,v.error||(v.avg!=null?'平均 '+num(v.avg,1,' kWh/100 km'):v.km==null?'暂无行程记录':''))
 };
 const timer=setTimeout(()=>{if(serial===energySerial)showRecent({error:'读取超时'})},16000);
 const render=showRecent;showRecent=v=>{clearTimeout(timer);render(v)};
 if(phone.energyTrip&&S.logged&&S.vid)phone.energyTrip(S.vid,serial);else showRecent({error:'暂无行程记录'})
}
function energyPanel(body){
 const q=data.charging||{},battery=data.battery||{},active=['直流充电','交流充电'].includes(q.mode);
 const art=el('div','','powerArt'+(active?' charging':'')),soc=battery.displaySoc??battery.realSoc;
 const label=el('div','','powerMeter');
 label.append(el('b',num(soc,1,'%')),el('small',chargingLabel(q.mode)||'充电状态未上报'));art.append(label);
 if($('stage').dataset.model==='07')batteryChassis(art,soc,active);
 else art.append(el('div','','legacyPowerArt'));
 const stats=el('div','','energyStats');
 const shown=currentRange(data.rangeKm);
 const charge=el('div','');charge.append(el('small','剩余电量'),el('strong',num(soc,1,'%')));stats.append(charge);
 for(const [title,n] of [[shown.label,num(shown.km,0,' km')],['平均电耗',num(data.energyPer100km,1,' kWh/100 km')]]){
   const x=el('div','');x.append(el('small',title),el('strong',n));stats.append(x)
 }
 if(active)body.append(art);body.append(stats);energyHistory(body);
 if(shown.kind==='实估')body.append(el('small','实估续航由车辆根据历史电耗估算','panelStamp'));
 const heat=el('div','','batteryHeat'),copy=el('div','');
 copy.append(el('strong','电池加热'),el('small',''));
 const symbol=el('i','');
 symbol.setAttribute('aria-hidden','true');
 heat.append(symbol,copy);
 for(const value of [1,-1]){
  const btn=el('button',value===1?'开启':'停止');
  btn.dataset.heat=String(value);
  btn.onclick=()=>ask('battery_pack_heat',value);
  heat.append(btn)
 }
 body.append(heat);updateBatteryHeat();
 const editor=el('div','','limitBox'),caption=el('div','','zoneLabel'),current=el('b',num(q.targetSoc,0,'%'));
 caption.append(el('strong','充电上限'),current);
 const slider=el('input','');slider.type='range';slider.setAttribute('aria-label','充电上限');slider.min=50;slider.max=100;slider.step=1;
 slider.value=q.targetSoc>=50&&q.targetSoc<=100?q.targetSoc:85;
 if(!(q.targetSoc>=50&&q.targetSoc<=100))current.textContent='未上报 · 滑动设置';
 const save=el('button','确认设置','');save.hidden=true;
 const paintLimit=()=>slider.style.setProperty('--limit',(Number(slider.value)-50)*2+'%');
 paintLimit();
 slider.oninput=()=>{paintLimit();save.hidden=Number(slider.value)===q.targetSoc;current.textContent=(save.hidden?'':'拟设 ')+slider.value+'%'};
 save.onclick=()=>ask('charge_soc_settings',Number(slider.value));editor.append(caption,slider,save);body.append(editor);if(!active)body.append(art);
 const rows=[['续航数据时间',time(data.rangeKm?.time)],['充电数据时间',time(q.time)]];
 if(active)rows.push(['充电功率',q.powerW>=100&&q.powerW<=204700?num(q.powerW/1000,1,' kW'):'—'],['预计剩余',num(q.remainMin,0,' 分钟')]);
 rows.push(['电池温度',String(q.batteryTemperature??'').replace(/^电池温度\s*/,'')||'—'],['温度数据时间',time(q.batteryTime)],['最近充电开始',time(q.start)],['最近充电结束',time(q.end)],['电池电压',num(battery.voltageV,1,' V')],['总里程',num(data.mileageKm,1,' km')]);
 lines(body,rows,true)
}
function findPanel(body){
 if(window.openOfficialLocation){openOfficialLocation(body);return}
 const art=el('div','','finder'),pic=el('img','');pic.src=$('car').src;pic.alt='车辆示意图';art.append(pic);body.append(art);
 body.append(el('p','请先核对车辆和周边环境。点击即发送寻车请求。'));
 for(const [s,value] of [['仅闪灯',2],['鸣笛并闪灯',1],['停止寻车',-1]])tool(body,s,()=>ask('panic_vehicle',value))
}

function openSheet(which,preset){
 if(arranged)finishArrange();
 if(panel==='camera')stopInline();
 if(window.restoreStage){restoreStage();resetEditor()}

 document.querySelector('.sheet').scrollTop=0;
 $('shade').dataset.panel=which;
 $('content').scrollTop=0;
 if(!['booking','about','key','park','guard','nav','weather','scenes','camera','trips'].includes(which)&&!read){if(!S.logged||!S.vid)go('me');tip('请先登录并刷新车况');return}
 panel=which;
 const tags={booking:'DEPART',ready:'READY',windowSet:'WINDOW',guard:'SENTRY',weather:'WEATHER',scenes:'SCENE',camera:'CAMERA',trips:'TRIP',ac:'CLIMATE',battery:'ENERGY',info:'STATUS',tyre:'TPMS',about:'ABOUT'};
 $('sheetTitle').dataset.tag=tags[which]?'/'+tags[which]:'';
 text('sheetTitle',({booking:'预约出行',ready:'一键备车',windowSet:'车窗控制',key:'钥匙管理',guard:'哨兵模式',park:'泊车助手',nav:'发送导航',weather:'天气与特效',scenes:'场景助手',camera:'远程看车',trips:'我的旅程',find:'车辆位置',ac:'舒适座舱',battery:'能量中心',info:'车辆状态',tyre:'胎压监测',about:'极越车控',location:'车辆位置'})[which]);
 const body=$('content');body.textContent='';
 const b=data.battery||{},km=data.rangeKm||{};
 if(which==='info')lines(body,[['车身数据时间',time(data.bodyTime)],['出厂车漆',data.profile?.exterior||'未上报'],['车模配色',data.profile?.customPaint?'车机自定义':'车辆配置'],['车辆配置 · 内饰',data.profile?.interior||'未上报'],['总里程',num(data.mileageKm,1,' km')],['中控锁',val((data.lock||{}).text)],
 ...(data.doors||[]).map(d=>[d.name,val(d.text)]),['尾门',val((data.tailGate||{}).text)],['充电口',val((data.charging||{}).lidText)],['电子驻车',val((data.epb||{}).text)]]);
 if(which==='info'&&data.pose){
   const p=data.pose;
   const side=(key,zero,full)=>p[key]===0?zero:p[key]===100?full:'未上报';
   lines(body,[['前盖',side('hood','关闭','打开')],['左后视镜',side('ml','展开','折叠')],['右后视镜',side('mr','展开','折叠')],
     ...['fl','fr','rl','rr'].map((k,i)=>[['左前窗','右前窗','左后窗','右后窗'][i],Number.isFinite(p['w'+k])?'开度 '+p['w'+k]+'%':'未上报'])],true)
 }

 if(which==='battery')energyPanel(body);
 if(which==='tyre')tyrePanel(body);
 if(which==='find')findPanel(body);
 if(which==='windowSet'){
  const wrap=el('div','','windowRange'),row=el('div'),out=el('strong'),slide=el('input'),presets=el('div','','windowPresets');
  const title=el('span','四窗开度'),rail=el('label','','windowRail');
  row.append(title,out);rail.append(slide);
  slide.type='range';slide.min=0;slide.max=100;slide.step=1;slide.setAttribute('aria-label','四窗开度');
  let dragging=false;
  const draw=()=>{out.textContent=slide.value+'%';rail.style.setProperty('--amount',slide.value+'%')};
  wrap.sync=pose=>{
   if(dragging)return;
   if(movingParts.has('windows')){slide.value=movingParts.get('windows').pose.wfl;draw();title.textContent='目标开度 · 待更新';return}
   const a=['wfl','wfr','wrl','wrr'].map(k=>pose?.[k]);
   const complete=a.every(n=>Number.isFinite(n)&&n>=0&&n<=100);
   const max=complete?Math.round(Math.max(...a)):0;
   title.textContent=complete&&Math.min(...a)!==Math.max(...a)?'最大开度':'四窗开度';
   slide.value=max;draw();rail.classList.toggle('unknown',!complete);
   if(!complete)out.textContent='未上报';
  };
  wrap.sync(data.pose);
  slide.onpointerdown=()=>{dragging=true};
  slide.oninput=()=>{dragging=true;title.textContent='调节开度';rail.classList.remove('unknown');draw()};
  slide.onchange=()=>{dragging=false;draw();ask('window_control',Number(slide.value))};
  slide.onpointerup=()=>setTimeout(()=>{if(dragging){dragging=false;wrap.sync(data.pose)}},80);
  slide.onpointercancel=slide.onblur=()=>{dragging=false;wrap.sync(data.pose)};
  for(const [label,level] of [['全关',0],['通风 15%',15],['半开',50],['全开',100]])choice(presets,label,()=>ask('window_control',level));
  wrap.append(row,rail,presets,el('small','松手即调节四窗，请先确认周围无人和障碍物'));body.append(wrap)
 }
 if(which==='about')body.append(el('p','版本 0.43.1 · 手机直连版'),el('p','车况和场景由手机直接读取。蓝牙钥匙为实验性本地直连，需在车旁使用；预约出行直连官方。车型图片仅供示意。快捷车控点击即发送，请先检查车辆和周围环境。','muted'));
 if(which==='ac'){cabinControls(body,preset);if(preset==='seats')body.querySelector('.panelTabs button:nth-child(2)')?.click()}
 feature(which,body,preset);show('shade',true);document.querySelector('.sheet').scrollTop=0;$('content').scrollTop=0;enterPanel(which)
}
function control(key){
 if(busy){tip('请等待本次操作完成');return}
 if(!read){tip('请先刷新车况');if(!S.logged||!S.vid)go('me');return}
 const denied=inUseDenied(key);if(denied){tip(denied);return}
 closeSheet();phone.control(key,half)
}
let justPaired=false;
all('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));
all('[data-open]').forEach(e=>e.onclick=()=>openSheet(e.dataset.open));
all('[data-action]').forEach(e=>e.onclick=()=>control(e.dataset.action));
initShortcuts();
$('modelConfig').onclick=()=>phone.apiSettings();
$('login').onclick=()=>{justPaired=true;phone.login()};
$('close').onclick=exitPanel;
$('shade').onclick=e=>{if(e.target===$('shade'))exitPanel()};
$('refresh').onclick=$('check').onclick=()=>{if(!S.logged)go('me');else phone.refresh()};
let guardDetail=null,weatherOpt=false,preview='',previewTimer,fxTimer,fxKey='';
function sentryText(){
 const s=data.sentry||{};
 return s.work==='监控中'||s.work==='启动失败'?s.work:s.enabled===false?'已关闭':s.enabled?'已开启 · '+(s.work||'状态未知'):'未上报'
}
function tool(body,title,fn){
 const btn=el('button',title,'toolBtn');btn.onclick=fn;body.append(btn);return btn
}
function previewFx(k){
 closeSheet();clearTimeout(previewTimer);preview=k;renderEffects();
 if(k)previewTimer=setTimeout(()=>previewFx(''),12000)
}
let recommended=false;
function readSection(value){
 recommended=value;showSceneList();
 if(value)phone.recommendScenes();else phone.readScenes()
}
function showSceneList(result,error){
 const body=$('content');body.replaceChildren();
 const head=el('div','','sceneHead');
 for(const [title,flag] of [['推荐',true],['我的',false]]){
   const tab=el('button',title,flag===recommended?'tabActive':'');
   tab.disabled=!result&&!error;
   tab.onclick=()=>readSection(flag);head.append(tab)
 }
 const refresh=el('button','刷新','refreshScenes');refresh.disabled=!result&&!error;
 refresh.onclick=()=>readSection(recommended);head.append(refresh);body.append(head);sceneFooter(body);
 if(!result){
   body.append(el('p',error||'正在同步车机场景…','panelStamp'));
   return
 }
 body.append(el('div',(recommended?'推荐场景 · 仅供查看':'我的场景')+'  '+result.items.length+' 条   ·   '+time(result.time),'sceneStamp'));
 if(!result.items.length)body.append(el('p',recommended?'暂无推荐场景':'当前车辆暂无个人场景。'));
 for(const item of result.items){
   const card=el('details','','sceneRule'),row=el('summary','');
   const label=recommended?'推荐':!item.compatible?'不兼容':item.adjustable?(item.auto?'自动开启':'自动关闭'):'手动';
   const title=el('div','','ruleTop');title.append(el('b',item.name),el('span',label,item.auto&&item.adjustable?'enabled':''));
   const flow=el('div','','ruleFlow');
   const steps=item.steps,actions=steps.filter(x=>x.kind==='动作'),conditions=steps.filter(x=>x.kind!=='动作');
   const caption=conditions.length?conditions[0].name+(conditions.length>1?' 等'+conditions.length+'项':''):'手动触发';
   flow.append(el('span',caption),el('span','→','ruleArrow'),el('span',actions.length?actions[0].name+(actions.length>1?' 等'+actions.length+'项':''):'查看详情'));
   row.append(title,flow);card.append(row);
   if(recommended&&item.intro)card.append(el('p',item.intro,'ruleIntro'));
   for(const step of steps){
     const line=el('div','','sceneStep');
     line.append(el('small',step.kind),el('span',[step.name,step.desc].filter(Boolean).join(' · ')));
     card.append(line)
   }
   if(item.confirm)card.append(el('small','执行时需要确认','panelStamp'));
   if(!recommended&&item.adjustable){
     const toggle=tool(card,item.auto?'关闭自动联动':'开启自动联动',()=>phone.sceneAuto(result.vid,item.revision,item.name,!item.auto));
     toggle.classList.add('ruleToggle');toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(item.auto))
   }
   body.append(card)
 }
}
function cameraPanel(body,inspectSide){
 const screen=el('div','','rtcScreen'),center=el('div','','rtcCenter');
 const allowed=read&&data.profile?.remoteWatch===true;
 const direct=S.hasDirect===true;
 const ready=S.logged&&allowed&&direct;
 const reason=!S.logged?'请先登录':!read?'请先刷新车况':!allowed?'当前车辆未确认远程看车权限':'请重新登录极越账号';
  const centerRetry=el('button','重新连接','toolBtn rtcRetry');centerRetry.hidden=true;
  center.append(el('strong',ready?'正在连接车辆':'实车视频暂不可用'),el('span',ready?('等待车辆画面'):reason),centerRetry);
 
 const frame=el('img','','liveImage');frame.hidden=true;frame.alt='远程画面';
 const bar=el('div','','liveBar');bar.hidden=true;
 bar.append(el('span',''),actionBtn('结束',stopInline,'liveEnd'));
 const full=actionBtn('全屏',()=>setWide(!document.body.classList.contains('wideWatch')),'watchWide');
 screen.append(frame,center,bar,full);body.append(screen);
 const tabbar=el('div','','rtcTabs'),outer=el('button','车外'),inner=el('button','车内');
 tabbar.append(outer,inner);
 const state=el('div','','rtcState'),wheel=el('div','','rtcWheel'),controls=[];
 function choose(side,title,auto=false){
    if(ready&&(!wheel.dataset.side||wheel.dataset.side!==side||!screen.classList.contains('receiving'))){
    if(screen.classList.contains('receiving')&&(wheel.dataset.side==='inner'||side==='inner'))stopInline();
    center.querySelector('strong').textContent='正在切换视角';
    center.querySelector('span').textContent=title;
    phone.watchCamera(S.vid,side)
   }
   const inside=side==='inner';wheel.classList.toggle('inside',inside);
   outer.setAttribute('aria-pressed',String(!inside));inner.setAttribute('aria-pressed',String(inside));
   wheel.dataset.side=side;
   state.textContent=(ready?'所选视角':'视角预览')+'  ·  '+title;
   for(const b of controls){b.hidden=inside;b.setAttribute('aria-pressed',String(b.dataset.dir===side))}
 }
 for(const [side,title] of [['front','车前侧'],['left','车左侧'],['right','车右侧'],['back','车后侧']]){
   const btn=el('button','','rtcDir');btn.dataset.dir=side;btn.setAttribute('aria-label',title);
   const pic=el('img','');pic.src='stock/ic_'+side+'_camera.webp';pic.alt='';
   btn.style.setProperty('--beam','url(stock/bg_'+side+'_camera_focused.webp)');
   btn.append(pic);btn.onclick=()=>choose(side,title);wheel.append(btn);controls.push(btn)
 }
  centerRetry.onclick=()=>{
    if(panel!=='camera'||leaving||!ready)return;
    stopInline();phone.watchCamera(S.vid,wheel.dataset.side)
  };
  outer.onclick=()=>choose('front','车前侧');inner.onclick=()=>choose('inner','车内');if(inspectSide==='inner'||inspectSide==='insideView')inner.onclick();else outer.onclick();
 const foot=el('div','','rtcFoot');
 foot.append(el('small',ready?'轻点切换视角，退出页面结束查看':'实车画面需要当前车辆的远程看车权限。'));
 if(ready)foot.append(actionBtn('画面未切换？重新连接',()=>{
   if(panel!=='camera'||leaving)return;
   stopInline();phone.watchCamera(S.vid,wheel.dataset.side)
 },'retryView'));
 body.append(tabbar,state,wheel);
 body.append(foot);
}
function feature(which,body,preset){
 if(which==='booking')return cabin.open(body,preset);
 if(window.officialFeature&&officialFeature(which,body,preset))return;
 if(which==='key'){
   renderBleKey(body);
   if(S.logged&&S.vid)phone.bleKeyAction('refresh');
   return
 }

 if(which==='nav'){
   const direct=el('div','','navForm');
   function field(label,limit,decimal=false){
     const wrap=el('label',label),input=el('input','');
     input.maxLength=limit;input.autocomplete='off';input.setAttribute('aria-label',label);
     if(decimal)input.inputMode='decimal';
     wrap.append(input);direct.append(wrap);return input
   }
   if(read){
     const name=field('地点名称',80),address=field('详细地址',200);
     const lat=field('纬度（可选）',20,true),lng=field('经度（可选）',20,true);
     body.append(direct,el('p','实验性直发 · 由手机直接提交。请在车机核对目的地，坐标系仍待实测。'));
     tool(body,'确认目的地',()=>{
       const place=name.value.trim(),addr=address.value.trim(),x=lat.value.trim(),y=lng.value.trim();
       if(!place)return tip('请填写地点名称');
       if(!addr&&!x&&!y)return tip('请填写详细地址或完整坐标');
       if((x||y)&&(!x||!y||!(Math.abs(+x)<=90&&Math.abs(+y)<=180)||(!+x&&!+y)))return tip('请核对纬度和经度');
       phone.destination(place,addr,x,y)
     })
   }else body.append(el('p','登录并刷新车况后可使用手机直发。'));
   const map=el('button','在百度地图搜索','toolBtn');map.type='button';
   const query=read?direct.querySelector('input'):field('地点名称',80);
   if(!read)body.append(direct);
   map.onclick=()=>{if(!query.value.trim())return tip('请先填写地点名称');phone.mapSearch(query.value.trim())};
   body.append(map,el('p','点搜索只向百度地图提交地点名称。选中地点后可从地图分享给极越车控，再确认发送。'));
   const fallback=el('details','');fallback.open=!read;fallback.append(el('summary','通过极越官方 App 发送'));
   fallback.append(el('p','从地图分享至「极越车控 · 发送导航」，或粘贴地点分享文本。'));
   const input=el('textarea','');input.rows=3;input.maxLength=2048;input.placeholder='粘贴地点分享链接';input.setAttribute('aria-label','地点分享文本');fallback.append(input);
   tool(fallback,'前往极越确认发送',()=>{if(!input.value.trim())return tip('请先粘贴地点分享文本');phone.navigation(input.value.trim())});
   body.append(fallback)
 }
 if(which==='guard'){
   guardCard(body);
   if(!guardDetail&&read&&phone.guardPage)phone.guardPage()
 }
 if(which==='battery')tool(body,'预览充电效果',()=>previewFx('charge'));
 if(which==='camera')cameraPanel(body,preset);
 if(which==='scenes'){
   if(!S.logged||!S.vid){body.append(el('p','登录并选择车辆后，可查看车机联动。'));return}
   readSection(preset==='recommended')
 }
 if(which==='trips')tripsPanel(body);
 if(which==='weather'){
   body.append(el('p',data.sky?.image?'已同步极越官方天气背景。':'当前使用内置的极越官方背景。'));
   body.append(el('p','晴天和雨雪联动为可选项。开启后，手机会把车辆上报位置的经纬度四舍五入至 0.1°，发送给 Open-Meteo 查询当地天气。每 15 分钟更新，开关按车辆保存。日出日落由手机本地计算。'));
   if(read)tool(body,weatherOpt?'关闭天气联动':'同意并开启天气联动',()=>{closeSheet();phone.weather(!weatherOpt)});
   if(weatherOpt)body.append(el('p',data.weather?'Open-Meteo · '+time(data.weather.time):'暂未取得天气'));
   tool(body,'预览行驶',()=>previewFx('drive'));tool(body,'预览晴天',()=>previewFx('sun'));
   tool(body,'预览下雪',()=>previewFx('snow'));tool(body,'预览下雨',()=>previewFx('rain'));
   for(const kind of ['grey','cloud','fog','mix'])tool(body,'预览'+skyLabel(kind),()=>previewFx(kind));
   tool(body,'预览充电',()=>previewFx('charge'));
   if(preview)tool(body,'退出预览',()=>previewFx(''))
 }
}
function renderBleKey(body){
 if(panel==='park'&&window.renderOfficialPark){renderOfficialPark(body);return}
 if(window.renderOfficialKey){renderOfficialKey(body);return}
 if(!body)body=$('content');
 const raw=bleKey||{},k=(raw.vid===S.vid||!raw.vid)?raw:{};
 const car=S.logged&&S.cars?S.cars.find(c=>c.id===S.vid):null,allowed=car?.digitalKeyAllowed;
  const st=k.hasKey?(k.valid===false?'本机钥匙无效':k.authed?'已认证 · 已连接':k.isActive?'已开通 · 本机已保存':'已下发 · 待连接'):(raw.vid===S.vid?'本机未配置':'待读取');
 const conn=k.authed?'已认证 · 自动连接':k.connected?'已连接，等待认证':k.scanning?'正在扫描车辆蓝牙…':k.connecting?'正在连接车辆…':'未连接';
 body.replaceChildren();
 lines(body,[['当前车辆',car?.name||'尚未选择'],['蓝牙钥匙',st],['蓝牙连接',conn],['车辆蓝牙名',k.bluetoothName||'—'],
  ['手机蓝牙',k.bluetoothOn===true?'已开启':k.bluetoothOn===false?'未开启 / 不可用':'待读取'],['账号数字钥匙权限',allowed===true?'已授权':allowed===false?'未授权':'待确认']]);
 if(k.message)body.append(el('p',k.message));
 body.append(el('p','蓝牙钥匙是近距离本地认证，只在本人车辆旁使用。首次开通会为本账号创建蓝牙钥匙，可能影响官方 App 中已有的蓝牙钥匙。','muted'));
 if(!S.logged||!S.vid){body.append(el('p','请先登录并选择车辆。'));return}
 if(!k.hasKey){
   if(allowed!==false)tool(body,'开通 / 激活蓝牙钥匙',()=>phone.bleKeyAction('activate'));
 }else if(k.paused||k.permission===false){
   tool(body,k.paused?'恢复自动连接':'允许附近设备权限',()=>phone.bleKeyAction('connect'));
 }else{
   body.append(el('p','已开启自动连接。靠近解锁由车辆设置和钥匙认证决定。','muted'));
   tool(body,'暂停自动连接',()=>phone.bleKeyAction('disconnect'));
 }
 tool(body,'刷新云端钥匙',()=>phone.bleKeyAction('refresh'));
 if(k.hasKey)tool(body,'清除本机蓝牙钥匙',()=>phone.bleKeyAction('forget'));
 if(S.officialInstalled)tool(body,'打开极越官方应用',()=>phone.openOfficialApp());
 if(k.hasKey)renderApa(body,k);
}
const APA_DIRS=[['前左泊出',5],['直前泊出',14],['前右泊出',6],['左前泊出',9],['右前泊出',10],['后左泊出',7],['直后泊出',15],['后右泊出',8]];
function renderApa(body,k){
 const wrap=el('div','','parkPanel'),a=k.apa||{},ready=a.ready===true;
 wrap.append(el('h3','遥控泊车（蓝牙钥匙）'));
 let status=a.pending?(a.message||('正在发送'+(a.label||'泊车指令')+'…')):a.message||(ready?'蓝牙钥匙已认证，可发送泊车指令':k.authed?'请等待当前蓝牙操作完成':'请先连接车辆并通过蓝牙钥匙认证');
 const st=el('p',status,'parkStatus');
 if(a.result==='ok')st.classList.add('ok');else if(a.result==='failed')st.classList.add('fail');
 wrap.append(st,el('p','仅在本人车辆旁、确认车门已关闭且周围无人无障碍后使用。遥控泊车可能移动车辆，请全程观察车辆并随时准备暂停或退出。','muted'));
 const pick=(label,code)=>{const b=el('button',label,'parkBtn');b.type='button';b.disabled=!ready;b.onclick=()=>{if(!ready){tip('请等待蓝牙钥匙连接并认证');return}phone.bleKeyAction('apa:'+code)};return b};
 const inGrid=el('div','','parkGrid');for(const [label,code] of [['开始泊入',4],['暂停泊车',11],['恢复泊车',12],['退出泊车',2]])inGrid.append(pick(label,code));
 wrap.append(el('h4','泊入控制'),inGrid);
 const outGrid=el('div','','parkGrid');for(const [label,code] of APA_DIRS)outGrid.append(pick(label,code));
 wrap.append(el('h4','泊出方向'),outGrid);
 wrap.append(el('p','当前只显示蓝牙指令的受理/失败回执，不读取车端泊车进度；请以实车状态为准。','muted'));
 if(!ready&&!a.pending)wrap.append(el('p','按钮会在蓝牙钥匙连接并通过车辆认证后启用。','muted'));
 body.append(wrap)
}
let displayedSky=null;
function renderEffects(){
 const next=preview==='sun'?null:data.sky||null;
 const night=preview!=='sun'&&(typeof next?.dark==='boolean'?next.dark:nightAt(new Date(),solarCell));
 $('home').classList.toggle('nightSky',night);
 if(next!==displayedSky){
   displayedSky=next;
   const home=$('home');

   if(next?.image&&/^[A-Za-z0-9+/=]+$/.test(next.image))home.style.backgroundImage='url(data:image/webp;base64,'+next.image+')';
   else home.style.removeProperty('background-image')
 }
 const guard=preview?preview==='guard':(guardDetail?.work||data.sentry?.work)==='监控中',charge=preview?preview==='charge':['交流充电','直流充电'].includes(data.charging?.mode);
 const rawSky=preview||(weatherOpt?data.weather?.kind:'');
 const sky=night&&rawSky==='sun'?'clear':rawSky;
 const level=preview?2:data.weather?.level||1;
 $('home').dataset.sky=sky||'';
 $('stage').style.setProperty('--density',level/3);

 const drive=data.driving,stamp=Number(drive?.time),age=Date.now()-(stamp<1e12?stamp*1000:stamp);
 const running=preview?preview==='drive':read&&drive?.speedKmh>0&&drive.gear!=='P'&&age>=-5000&&age<15000&&!charge&&!guard;
 const active=running&&page==='home'&&!document.hidden;
 $('home').classList.toggle('sunlit',sky==='sun'&&(preview==='sun'||!$('home').classList.contains('nightSky')));
 if(active!==window.driveActive){
  window.driveActive=active;
  window.dispatchEvent(new Event('drivemode'))
 }
 clearTimeout(window.driveExpiry);
 if(active&&!preview)window.driveExpiry=setTimeout(renderEffects,15010-age);
 text('guardStatus',read?sentryText():'未同步');text('watchHint',S.hasDirect?'手机直连':'需视频授权');
 text('weatherStatus',weatherOpt?(sky?skyLabel(sky,level):'已开启'):'未开启');
 const showPlug=preview==='charge';
 if(window.previewPlug!==showPlug){window.previewPlug=showPlug;window.dispatchEvent(new Event('plugpreview'))}
 text('fxState','');show('fxState',false);
 const key=[guard,charge,sky,night,level,page,document.hidden].join('|');
 if(fxKey===key)return;
 fxKey=key;cancelAnimationFrame(fxTimer);
 const rain=sky==='rain'||sky==='mix',snow=sky==='snow'||sky==='mix',c=$('precip'),ctx=c.getContext('2d');
 show('flurry',snow);show('precip',rain||snow);show('flow',charge);show('aura',guard);
 $('stage').classList.toggle('watch',guard);
 if(page!=='home'||document.hidden||!(rain||snow||charge||guard))return;
 const particles=Array.from({length:Math.round((snow?29:46)*level)},()=>[Math.random(),Math.random(),.4+Math.random()*.6]);
 let last=-100;
 function tick(t){
   fxTimer=requestAnimationFrame(tick);if(t-last<42)return;last=t;
   for(const [id,d] of [['flow',2625],['aura',3000]]){
     if($(id).hidden)continue;
     const i=Math.floor(t%d/d*36);$(id).style.backgroundPosition=(i%6)*20+'% '+Math.floor(i/6)*20+'%';
   }
   if(snow){
     const i=Math.floor(t%4000/125);
     $('flurry').style.backgroundPosition=(i%8)*100/7+'% '+Math.floor(i/8)*100/3+'%'
   }
   if(!rain&&!snow)return;
   const w=c.clientWidth,h=c.clientHeight;
   if(!w||!h)return;
   if(c.width!==2*w||c.height!==2*h){c.width=2*w;c.height=2*h;ctx.scale(2,2)}
   ctx.clearRect(0,0,w,h);
   for(const [u,v,r] of particles){
     const drop=rain&&(!snow||v<.55);
     const y=(v*h+t*r*(drop?.29+level*.08:.026+level*.009))%h,x=(u*w+(drop?-y*.18:14*Math.sin(t*.001+v*9))+w)%w;
     ctx.beginPath();
     if(drop){ctx.strokeStyle=night?'rgba(187,215,255,.56)':'rgba(68,120,182,.58)';ctx.lineWidth=r;ctx.moveTo(x,y);ctx.lineTo(x-2*r,y+(8+level*3)*r);ctx.stroke()}
     else{ctx.fillStyle='rgba(255,255,255,.93)';ctx.arc(x,y,r*(1.4+level*.42),0,Math.PI*2);ctx.fill()}
   }
 }
 fxTimer=requestAnimationFrame(tick)
}
function pollVehicle(){
 if(!document.hidden&&page==='home'&&!busy&&read&&S.logged&&S.vid&&['','battery','windowSet','ready','ac','guard','info','tyre'].includes(panel)&&!preview&&!$('stage').classList.contains('demo'))phone.poll?.()
}
// Native gate enforces one in-flight request and at least one second between starts.
setInterval(pollVehicle,250);
document.addEventListener('visibilitychange',()=>{renderEffects();if(!document.hidden)pollVehicle()});

// Sunrise/sunset from solar elevation, calculated on device. No network request.
let solarCell=null;
function nightAt(now,cell){
 if(!cell)return now.getHours()<6||now.getHours()>=18;
 const rad=Math.PI/180,days=now.getTime()/86400000-10957.5;
 const m=(357.5291+.98560028*days)*rad;
 const lon=m+rad*(282.9372+1.9148*Math.sin(m)+.02*Math.sin(2*m)+.0003*Math.sin(3*m));
 const dec=Math.asin(Math.sin(lon)*Math.sin(23.4397*rad));
 const ra=Math.atan2(Math.sin(lon)*Math.cos(23.4397*rad),Math.cos(lon));
 const hour=(280.16+360.9856235*days+cell[1])*rad-ra,lat=cell[0]*rad;
 return Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour)<Math.sin(-.833*rad)
}
function solarWeather(lat,lon){
 if(!lat||!lon||Math.abs(lat)>90||Math.abs(lon)>180)return;
 solarCell=[lat,lon];
 if(weatherOpt)phone.weatherCell?.(S.vid,lat,lon)
}
function skyLabel(kind,level){
 const intensity=['','小','中','大'][level]||'';
 return ({sun:'晴天',clear:'晴夜',cloud:'多云',grey:'阴天',fog:'雾',mix:'雨夹雪',rain:intensity+'雨',snow:intensity+'雪',none:'无降水'})[kind]||'暂不可用'
}
setInterval(()=>{if(!document.hidden&&page==='home')renderEffects()},60000);

// Trip samples use only fresh, monotonic odometer readings. Never interpolate an offline gap.
let tripRequest=null,tripSerial=0,tripCache=null;
function tripReply(v){
 const r=tripRequest;
 if(!r||r.serial!==v.serial)return;
 clearTimeout(r.timer);tripRequest=null;
 const d=v.result||{error:v.error};
 tripCache=d.error?null:{vid:r.id,at:Date.now(),d};
 dashboard.refresh();for(const done of r.callbacks)done(d,r.serial)
}
function loadTrips(done){
 if(!S.logged||!S.vid||!phone.readTrips)return done({error:'请先在手机登录并选择车辆'});
 if(tripRequest){tripRequest.callbacks.push(done);return}
 const serial=++tripSerial;
 tripRequest={serial,id:S.vid,callbacks:[done],timer:setTimeout(()=>tripReply({serial,error:'极越旅程响应超时，请重试'}),27000)};
 phone.readTrips(S.vid,serial)
}
function tripContext(){
 if(!tripCache||tripCache.vid!==S.vid||Date.now()-tripCache.at>60000)return {};
 const {totalDriveMileage,totalAutoDriveMileage,recentDate,recentDriveMileage,recent}=tripCache.d;
 return {来源:'极越我的旅程',totalDriveMileage,totalAutoDriveMileage,recentDate,recentDriveMileage,最近一程:recent?.[0]}
}
function tripTime(t){
 if(!t)return '—';
 if(/^\d{10,13}$/.test(t))return time(t).slice(-5);
 return String(t).match(/\d{1,2}:\d{2}/)?.[0]||'—'
}
function tripDuration(row){
 return row?.drivingTimeData!=null?String(row.drivingTimeData)+(row.drivingTimeUnit||''):''
}
function tripAnswer(d,q){
 if(d.error)return d.error;
 if(/最近|上次|上一次/.test(q)){
   const x=d.recent?.[0];
   if(!x)return '极越暂未返回最近一程的记录。';
   return [d.recentDate,tripTime(x.time),'行驶了'+num(x.driveMileage,2,'公里'),tripDuration(x)].filter(Boolean).join('，')+'。'
 }
 const unit=/周/.test(q)?'Week':/月/.test(q)?'Month':'Day',x=d[unit]?.slice(-1)[0];
 if(!x||x.totalMileage==null)return '极越暂未返回这段时间的里程。';
 return '极越里程图中'+(x.timeDesc||'最新一期')+'记录了'+num(x.totalMileage,2,'公里。')
}
function tripsPanel(body){
 const host=el('div','','trips');body.append(host);
 const refresh=()=>{
   host.replaceChildren(el('p','正在同步极越旅程…','panelStamp'));
   loadTrips((d,list)=>{
     if(!host.isConnected||panel!=='trips'||leaving)return;
     host.replaceChildren();
     if(d.error)host.append(el('p',d.error,'panelStamp'));
     else renderTrips(host,d,list);
     host.append(actionBtn('重新同步',refresh,'toolBtn'))
   })
 };
 refresh()
}
function renderTrips(host,d,list){
 const hero=el('div','','tripHero');
 hero.append(el('strong',num(d.totalDriveMileage,1,' km')),el('small','行驶总里程'),el('b',num(d.totalAutoDriveMileage,1,' km')),el('small','智驾总里程'));
 if(d.daysTogether!=null)hero.append(el('small','相伴 '+d.daysTogether+' 天'));
 const img=el('img','');img.src='07.webp';img.alt='极越 07';hero.append(img);
 const chart=el('section',''),recent=el('section','');host.append(hero,chart,recent,el('p','数据来自极越 · 我的旅程','panelStamp'));
 function draw(unit){
   const nav=el('div','','tripTabs');nav.append(el('b','里程数据'));
   const units={日:'Day',周:'Week',月:'Month'};
   for(const name of Object.keys(units))nav.append(actionBtn(name,()=>draw(name),name===unit?'chosen':''));
   chart.replaceChildren(nav);
   const bins=d[units[unit]]||[];
   if(!bins.length){chart.append(el('p','暂无里程数据'));return}
   const max=Math.max(.1,...bins.map(x=>+x.totalMileage||0)),bars=el('div','','tripBars'),caption=el('p','');
   bins.forEach((x,i)=>{
     const btn=el('button',''),bar=el('i',''),label=x.timeDesc||String(x.timeKey||'—');
     bar.style.height=((+x.totalMileage||0)/max*78)+'px';btn.append(bar,el('small',label));bars.append(btn);
     btn.onclick=()=>{for(const b of bars.children)b.classList.toggle('chosen',b===btn);caption.textContent=label+' · '+num(x.totalMileage,1,' km')+(x.autoDriveMileage!=null?' · 智驾 '+num(x.autoDriveMileage,1,' km'):'')};
     if(i===bins.length-1)btn.click()
   });
   chart.append(bars,caption);bars.scrollLeft=bars.scrollWidth
 }
 draw('日');recent.append(el('b','最近旅程'));
 if(d.recentDate)recent.append(el('p',d.recentDate+' '+(d.recentDateSuffix||'')));
 if(d.recentDriveMileage!=null)recent.append(el('p',[num(d.recentDriveMileage,1,' km'),d.recentDrivingTimeData!=null?d.recentDrivingTimeData+(d.recentDrivingTimeUnit||''):'',d.recentTravelFrequency!=null?d.recentTravelFrequency+' 次':''].filter(Boolean).join('   ·   ')));
 const rows=d.recent||[];
 if(!rows.length)recent.append(el('p','极越暂未返回最近行程','panelStamp'));
 for(const [index,x] of rows.entries()){
   const line=actionBtn('',()=>openTrip(host,x,index,list),'tripRow');
   line.append(el('small',tripTime(x.time)),el('b',num(x.driveMileage,2,' km')),el('span',tripDuration(x)),el('span','›'));recent.append(line)
 }
}

let activeTrip=null;
function backTrip(){
 if(!activeTrip)return false;
 const {host,view,scroll,timer}=activeTrip;clearTimeout(timer);activeTrip=null;
 view.remove();host.hidden=false;text('sheetTitle','我的旅程');
 document.querySelector('.sheet').scrollTop=scroll;
 return true
}
function openTrip(host,row,index,list){
 const sheet=document.querySelector('.sheet'),view=el('div','','trips tripDetail');
 const serial=++tripSerial;
 activeTrip={host,view,serial,scroll:sheet.scrollTop};
 host.hidden=true;host.after(view);sheet.scrollTop=0;text('sheetTitle','旅程详情');
 view.append(el('p','正在读取本次行程…'));
 activeTrip.timer=setTimeout(()=>tripDetailReply({serial,error:'旅程详情加载超时'}),15000);
 activeTrip.row=row;
 phone.tripDetail(S.vid,serial,list,index)
}
function tripDetailReply(v){
 if(!activeTrip||activeTrip.serial!==v.serial||panel!=='trips'||leaving)return;
 const {view,row,timer}=activeTrip;clearTimeout(timer);
 const d=v.result||{error:v.error};view.replaceChildren();
 if(d.error){view.append(el('p',d.error),actionBtn('返回旅程',backTrip,'toolBtn'));return}
 const heading=el('div','','tripHero');
 const start=/^\d{10,13}$/.test(d.startDate)?time(d.startDate):[d.startDate,tripTime(row.time)].filter(Boolean).join('  ');
 heading.append(el('small',start),el('strong',num(d.driveMileage??row.driveMileage,1,' km')),el('small','行驶时长 '+(d.drivingTime||tripDuration(row)||'—')));
 view.append(heading);
 function block(title,items){
   const part=el('section',''),grid=el('div','','tripMetrics');part.append(el('b',title),grid);
   for(const [key,name,unit=''] of items){
     const val=d[key];if(val==null||val==='')continue;
     const cell=el('div','');
     cell.append(el('small',name),el('strong',String(val)+(unit&&!String(val).endsWith(unit)?unit:'')));grid.append(cell)
   }
   if(grid.childElementCount)view.append(part);return part
 }
 const energy=block('能耗数据',[['energyConsumption','总能耗',' kWh'],['averageEnergy','平均能耗',' kWh/100km'],['recycleEnergy','能量回收','%']]);
 const dist=[['驱动系统','Drive','#754af3'],['空调系统','Climate','#4b9cff'],['电池温控','TemControl','#32c9bb'],['其他','Other','#b5bfd8']];
 const bar=el('div','','tripDistribution');
 for(const [label,id,color] of dist){
   const pct=parseFloat(d['cec'+id+'AecPercent']);if(!(pct>=0&&pct<=100))continue;
   const segment=el('i','');segment.style.background=color;segment.style.width=pct+'%';bar.append(segment);
   const line=el('div','','tripRow'),dot=el('i','');dot.style.background=color;
   line.append(dot,el('span',label),el('b',num(pct,1,'%')));energy.append(line)
 }
 if(bar.children.length)energy.querySelector('.tripMetrics').after(bar);
 if(!energy.isConnected)view.append(el('p','本次行程暂无能耗数据。'));
 block('智驾数据',[['autoDriveMileage','智驾里程',' km'],['autoDrivingTime','智驾时长'],['autoDrivingPercent','智驾占比','%'],['ppaMileage','领航辅助',' km'],['ppaDrivingTime','领航辅助时长'],['apMileage','车道保持',' km'],['apDrivingTime','车道保持时长']]);
 block('座舱数据',[['simoNum','SIMO 互动',' 次'],['mapControlNum','导航控制',' 次'],['mediaControlNum','多媒体控制',' 次'],['carControlNum','车辆控制',' 次'],['carOutsideSimoNum','车外语音',' 次'],['feedbackNum','问题反馈',' 次']])
}

function fitSky(){
 const home=$('home'),pad=home.querySelector('.pad');
 if(!home.clientWidth||!pad)return;
 const edge=pad.getBoundingClientRect().top-home.getBoundingClientRect().top+home.scrollTop;
 home.style.setProperty('--sky-height',Math.round(edge+124)+'px')
}
const skySize=new ResizeObserver(fitSky);
for(const id of ['home','shortcuts','studio'])skySize.observe($(id));
dashboard.init();settings();render();phone.ready();
setTimeout(()=>{if(!window.viewerBooted){text('loadText','车模仍在加载…');}},8000);
