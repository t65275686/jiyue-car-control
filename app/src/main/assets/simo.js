(()=>{
 const ui=id=>document.getElementById('simo'+id);
 const answer=ui('Answer'),builder=ui('Builder'),input=ui('Text'),thread=ui('Thread');
const APPVER='0.43.1';
 let catalog=[
 {
  "action": "lock",
  "name": "锁车",
  "kind": "none",
  "timedOff": false
 },
 {
  "action": "unlock",
  "name": "解锁",
  "kind": "none",
  "timedOff": false
 },
 {
  "action": "close_door_lock",
  "name": "关门锁车",
  "kind": "none",
  "timedOff": false
 },
 {
  "action": "ac_on",
  "name": "开启空调",
  "kind": "temp",
  "timedOff": true
 },
 {
  "action": "ac_off",
  "name": "关闭空调",
  "kind": "none",
  "timedOff": false
 },
 {
  "action": "window_control",
  "name": "四窗开度",
  "kind": "window",
  "timedOff": false
 },
 {
  "action": "panic_vehicle",
  "name": "寻车",
  "kind": "find",
  "timedOff": false
 },
 {
  "action": "charge_soc_settings",
  "name": "充电上限",
  "kind": "limit",
  "timedOff": false
 },
 {
  "action": "tailgate_control",
  "name": "后备箱",
  "kind": "switch",
  "timedOff": false
 },
 {
  "action": "charge_lid_gate",
  "name": "充电口",
  "kind": "switch",
  "timedOff": false
 },
 {
  "action": "battery_pack_heat",
  "name": "电池加热",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "super_ac_control",
  "name": "一键备车",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "guardSet",
  "name": "哨兵模式",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "defrost_control",
  "name": "除霜",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "ac_rapid_cooling",
  "name": "极速制冷",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "ac_rapid_heating",
  "name": "极速制热",
  "kind": "switch",
  "timedOff": true
 },
 {
  "action": "steering_wheel_heat",
  "name": "方向盘加热",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "navigation",
  "name": "发送导航",
  "kind": "nav",
  "timedOff": false
 },
 {
  "action": "driver_seat_vent",
  "name": "主驾座椅通风",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "driver_seat_heat",
  "name": "主驾座椅加热",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "passenger_seat_vent",
  "name": "副驾座椅通风",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "passenger_seat_heat",
  "name": "副驾座椅加热",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "rear_left_seat_vent",
  "name": "左后座椅通风",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "rear_left_seat_heat",
  "name": "左后座椅加热",
  "kind": "level",
  "timedOff": true
 },
 {
  "action": "rear_right_seat_vent",
  "name": "右后座椅通风",
  "kind": "level",
  "timedOff": true
 },
  {
   "action": "rear_right_seat_heat",
   "name": "右后座椅加热",
   "kind": "level",
   "timedOff": true
  },
  {"action":"park_in","name":"开始泊入","kind":"none","timedOff":false},
  {"action":"park_pause","name":"暂停泊车","kind":"none","timedOff":false},
  {"action":"park_resume","name":"恢复泊车","kind":"none","timedOff":false},
  {"action":"park_exit","name":"退出泊车","kind":"none","timedOff":false},
  {"action":"park_out_fl","name":"前左泊出","kind":"none","timedOff":false},
  {"action":"park_out_front","name":"直前泊出","kind":"none","timedOff":false},
  {"action":"park_out_fr","name":"前右泊出","kind":"none","timedOff":false},
  {"action":"park_out_lf","name":"左前泊出","kind":"none","timedOff":false},
  {"action":"park_out_rf","name":"右前泊出","kind":"none","timedOff":false},
  {"action":"park_out_rl","name":"后左泊出","kind":"none","timedOff":false},
  {"action":"park_out_rear","name":"直后泊出","kind":"none","timedOff":false},
  {"action":"park_out_rr","name":"后右泊出","kind":"none","timedOff":false}
 ],pending='',voice=localStorage.getItem('simoVoice')!=='off',deadline,active=false,execQueue=[],execText='',askSource='',localTimer=0,lastAsk='',aiReady=false,parkWait=null,parkTimer=0;
 const PARK_ACTIONS={park_in:4,park_pause:11,park_resume:12,park_exit:2,park_out_fl:5,park_out_front:14,park_out_fr:6,park_out_lf:9,park_out_rf:10,park_out_rl:7,park_out_rear:15,park_out_rr:8};
 const parkAction=action=>Object.prototype.hasOwnProperty.call(PARK_ACTIONS,action);
 function clearParkWait(){clearTimeout(parkTimer);parkTimer=0;parkWait=null}
 const normalCube='stock/ic_ai_cube.gif',fastCube='stock/ic_ai_cube_fast.gif';
 const preload=new Image();preload.src=fastCube;
 const speak=name=>phone.simoAudio?.(voice?name:'');
 const button=(title,fn,style='')=>{const node=el('button',title,style);node.type='button';node.onclick=fn;return node};
 function bubble(role,text){
   if(!text)return null;
   const node=el('div',text,'simoMsg '+(role==='user'?'simoMe':'simoAi'));
   thread.append(node);thread.hidden=false;thread.scrollTop=thread.scrollHeight;return node
 }
 function renderHistory(items){
   thread.replaceChildren();
   for(const m of items||[])bubble(m.role==='user'?'user':'assistant',m.text);
   thread.hidden=!thread.children.length;thread.scrollTop=thread.scrollHeight
 }
 function say(message,clip,audio,direct){
   bubble('assistant',message);miniIdle();
   if((audio||direct)&&voice){
     if(phone.simoSpeak){synthUntil=Date.now()+8000;phone.simoSpeak(message,audio||'')}
     else if(audio)phone.simoAudioData?.(audio);
     else if(clip)speak(clip)
   } else if(clip)speak(clip)
 }
 function sound(){ui('Sound').textContent=voice?'声音开':'已静音'}
 sound();
 ui('Sound').onclick=()=>{voice=!voice;localStorage.setItem('simoVoice',voice?'on':'off');sound();speak('simo_hello')};
 const canTalk=()=>{
   if(!phone.simoAsk){
     text('simoLink','请先检查 API 设置');return false
   }
   return true
 };
 const idleTalk=()=>!pending||pending==='list';
 const recordClass=on=>{
   const orb=ui('Orb'),nav=document.querySelector('nav button[data-go="ai"]');
   orb.classList.toggle('recording',!!on);nav?.classList.toggle('recording',!!on);
   const src=on?fastCube:normalCube;
   for(const img of [orb.querySelector('img'),nav?.querySelector('img')]){
     if(img&&img.getAttribute('src')!==src)img.src=src
   }
 };
 let multiCommand=false;
 let floating=false,replyLine='',answered=false,queuedQuestion='';
 const visible=()=>page==='ai'||floating;
 const shell=document.getElementById('ai');
 let miniTimer=0,recognizing=false,synthUntil=0,heldMini=false;
 function miniIdle(){
   clearTimeout(miniTimer);
   if(!floating)return;
   miniTimer=setTimeout(()=>{
     if(!floating)return;
     if(heldMini||recognizing||pending||talking||Date.now()<synthUntil||ui('Orb').classList.contains('recording')){miniIdle();return}
     window.simoDismissMini()
   },2000)
 }
 shell.addEventListener('pointerdown',()=>{heldMini=true;miniIdle()});
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,()=>{heldMini=false;if(floating)miniIdle()});
 let exitMini=0;
 function mini(on){
   clearTimeout(exitMini);exitMini=0;shell.classList.remove('closing');
   floating=on;miniIdle();if(!on){recognizing=false;synthUntil=0;heldMini=false}shell.classList.toggle('mini',on);shell.hidden=!on&&page!=='ai';
   if(on){shell.scrollTop=0;thread.scrollTop=thread.scrollHeight;if(!pending)phase('rest')}
 }
 window.simoDismissMini=()=>{
   if(!floating)return false;
   if(exitMini)return true;
   const finish=()=>{mini(false);window.simoPage('home')};
   if(matchMedia('(prefers-reduced-motion:reduce)').matches)finish();
   else{shell.classList.add('closing');exitMini=setTimeout(finish,165)}
   return true
 };
 ui('Dismiss').onclick=window.simoDismissMini;
 ui('Expand').onclick=()=>go('ai');
 const interrupt=()=>{phone.simoInterrupt?.();talking=false};
 function startVoice(){
   if(!canTalk()||(!idleTalk()&&pending!=='command'))return false;
   interrupt();phase('hear');phone.simoMicStart?.();return true
 }
 const halo=el('span','','crystalHalo');
 halo.setAttribute('aria-hidden','true');
 for(let i=0;i<36;i++){
   const ray=el('b');ray.style.setProperty('--n',i);ray.style.setProperty('--d',(-i*0.109)+'s');halo.append(ray)
 }
 ui('Orb').prepend(halo);
 function hold(node,start,stop){
   if(!node)return;
   let down=false;
   node.addEventListener('pointerdown',e=>{
     if(e.pointerType==='mouse'&&e.button!==0)return;
     down=true;e.preventDefault();
     try{node.setPointerCapture(e.pointerId)}catch(_){}
     start()
   });
   const end=()=>{if(!down)return;down=false;stop()};
   node.addEventListener('pointerup',end);
   node.addEventListener('pointercancel',end);
   node.addEventListener('lostpointercapture',end);
   node.addEventListener('contextmenu',e=>e.preventDefault());
   node.addEventListener('dragstart',e=>e.preventDefault())
 }
 hold(ui('Orb'),()=>{if(!ui('Orb').classList.contains('recording'))startVoice()},()=>phone.simoMicStop?.());
 (()=>{
   const navAi=document.querySelector('nav button[data-go="ai"]');
   if(!navAi)return;
   let press=false,held=false,timer=0,rec=false,suppressClick=false;
   const recStart=()=>{rec=startVoice()};
   const recStop=()=>{if(rec)phone.simoMicStop?.();rec=false};
   navAi.onclick=()=>{if(suppressClick){suppressClick=false;return}go('ai')};
   navAi.addEventListener('pointerdown',e=>{
     if(e.pointerType==='mouse'&&e.button!==0)return;
     press=true;held=false;suppressClick=false;e.preventDefault();
     try{navAi.setPointerCapture(e.pointerId)}catch(_){}
     if(page==='ai'){held=true;recStart()}
     else{
       timer=setTimeout(()=>{
         if(!press)return;
         held=true;if(page==='home'){mini(true);if(!canTalk())return}else go('ai');
         recStart()
       },260)
     }
   });
   navAi.addEventListener('pointerup',()=>{
     if(!press)return;
     press=false;clearTimeout(timer);suppressClick=true;
     if(held)recStop();
     else if(page!=='ai')go('ai')
   });
   const cancel=()=>{
     if(!press)return;
     press=false;clearTimeout(timer);
     if(held)recStop()
   };
   navAi.addEventListener('pointercancel',cancel);
   navAi.addEventListener('lostpointercapture',cancel);
   navAi.addEventListener('contextmenu',e=>e.preventDefault());
   navAi.addEventListener('dragstart',e=>e.preventDefault())
 })();
 let ticket='',serial=0,talking=false;
 function phase(mode){
   miniIdle();
   const title={rest:floating?'继续和我说吧':'今天，想让我做什么？',hear:'我在听',decode:'正在识别',think:'正在思考',speak:'正在回答',act:'正在执行',error:'请再试一次'};
   ui('Orb').dataset.phase=mode;ui('Headline').textContent=title[mode]||title.rest;
   document.querySelector('nav [data-go="ai"]').dataset.phase=mode
 }
  function wait(op){
    if(!op)clearParkWait();
    if(op)ticket=String(++serial);
   phase(op==='ask'?'think':op?'act':'rest');
   pending=op;ui('Form').querySelector('button').disabled=!!op;
   ui('Orb').classList.toggle('listening',!!op&&op!=='list');
   clearTimeout(deadline);
   if(op)deadline=setTimeout(()=>{askSource='';execQueue=[];wait('');phase('error');say(op==='command'?'未收到车控回执，请核对车况':'网络响应超时，请检查连接')},35000)
 }
 function askLocal(utterance){
   if(!phone.simoAsk)return say('请检查手机 AI 配置');
   if(pending&&pending!=='list')return;
   lastAsk=utterance;askSource='local';
   wait('ask');text('simoLink','SIMO 正在思考…');
   clearTimeout(localTimer);
   localTimer=setTimeout(()=>{
     if(askSource!=='local'||pending!=='ask'||!visible())return;
     askSource='';
     wait('');say('手机端 AI 超时，请检查手机网络','','',true)
   },16000);
   try{
     const snapshot={};
     if(read)for(const k of ['bodyTime','lock','pose','angles','battery','climate','charging','sentry','driving','rangeKm','cockpit','tyres','mileageKm','energyPer100km','weather'])snapshot[k]=data[k];
     const context={vehicle:snapshot,trips:tripContext(),stale:snapshotStale,booking:cabin.summary()};
     if(read)for(const k of ['epb','tailGate','doors','lights'])if(data[k])snapshot[k]=data[k];
     if(bleKey&&(!bleKey.vid||bleKey.vid===S.vid))context.key={active:bleKey.hasKey,connected:bleKey.connected,authenticated:bleKey.authed,parkingReady:bleKey.apa?.ready};
     phone.simoAsk(utterance,JSON.stringify(context),ticket)
   }
   catch(e){
     clearTimeout(localTimer);localTimer=0;askSource='';wait('');
     say('手机端 AI 不可用，请检查手机网络','','',true)
   }
 }
 function directEligible(items){
   return items.length>0&&items.every(it=>it&&it.action&&it.at==='now'&&(!it.days||!it.days.length)&&!(Number(it.minutes)>0))
 }
  function shortDone(it,label){
   const a=it.action,v=Number(it.value),n=Number.isFinite(v)?v:0;
   if(a==='lock'||a==='close_door_lock')return '已锁车';
   if(a==='unlock')return '已解锁';
   if(a==='ac_on')return '空调已打开'+(n>=16&&n<=30?' '+n+'℃':'');
   if(a==='ac_off')return '空调已关闭';
   if(a==='window_control')return n>0?'车窗已打开 '+n+'%':'车窗已关闭';
   if(a==='tailgate_control')return n>0?'后备箱已打开':'后备箱已关闭';
   if(a==='charge_lid_gate')return n>0?'充电口已打开':'充电口已关闭';
   if(a==='guardSet')return n>0?'哨兵模式已开启':'哨兵模式已关闭';
   if(a==='panic_vehicle')return n===2?'寻车仅闪灯':n>0?'寻车已开启':'寻车已停止';
   if(a==='super_ac_control')return n>0?'一键备车已开启':'一键备车已关闭';
   if(a==='battery_pack_heat')return n>0?'电池加热已开启':'电池加热已关闭';
   if(a==='defrost_control')return n>0?'除霜已开启':'除霜已关闭';
   if(a==='ac_rapid_cooling')return n>0?'极速制冷已开启':'极速制冷已关闭';
   if(a==='ac_rapid_heating')return n>0?'极速制热已开启':'极速制热已关闭';
   if(a==='charge_soc_settings')return '充电上限已设为 '+n+'%';
   if(a==='steering_wheel_heat'||a.endsWith('_seat_heat')||a.endsWith('_seat_vent'))return label+(n>0?'已开启 '+n+' 档':'已关闭');
   if(a==='navigation')return '导航已发送';
   return label+'已完成';
  }
  function parkNotReady(){
   const a=bleKey?.apa||{};
   if(a.pending)return '泊车指令正在执行';
   if(!bleKey?.connected||!bleKey?.authed)return '请先连接车辆并通过蓝牙钥匙认证';
   return '请等待当前蓝牙操作完成';
  }
  function finishPark(ok,message){
   const w=parkWait;if(!w)return;clearParkWait();
   const it=execQueue[0];if(!it||it.action!==w.action)return;
   if(!ok){
     answered=false;
     execText+=(execText?'。':'')+(message||w.label+'未确认')+(execQueue.length>1?'。其余操作未发送':'');
     execQueue=[];wait('');nextCommand();return
   }
   execText+=(execText?'，':'')+w.label+'已受理';
   execQueue.shift();
   if(execQueue.length)wait('command');
   nextCommand()
  }
  function parkState(state){
   if(!parkWait)return;
   if(pending!=='command'||!execQueue.length||execQueue[0].action!==parkWait.action){clearParkWait();return}
   const a=state?.apa||{},seq=Number(a.seq)||0;
   if(seq<=parkWait.baseSeq)return;
   if(a.pending){
     if(a.code===parkWait.code){parkWait.stage='waiting';text('simoLink',a.message||('正在执行：'+parkWait.label+'…'))}
     else finishPark(false,'请等待当前蓝牙操作完成');
     return
   }
   if(a.code!==parkWait.code)return;
   if(a.result==='ok')finishPark(true,a.message||parkWait.label+'已受理');
   else if(a.result==='failed')finishPark(false,a.message||parkWait.label+'未确认')
  }
   function runCommands(items,line=''){
   const denied=items.map(it=>window.inUseDenied?.(it.action)).find(Boolean);
   if(denied)return say(denied,'','',true);
   if(items.length>8||items.some(it=>{
     const c=catalog.find(x=>x.action===it.action);
     if(!c)return true;
     if(c.kind==='none')return false;
     if(c.kind==='nav')return !it.name||!it.address;
     if(c.kind==='temp')return !Number.isFinite(it.value)||it.value<16||it.value>30;
     if(!Number.isInteger(it.value))return true;
     if(c.kind==='switch')return ![-1,1].includes(it.value);
     return false
   }))return say('操作参数不完整，请重新描述');
    answered=false;replyLine='';execQueue=items.slice();multiCommand=items.length>1;execText='';wait('command');if(voice&&!multiCommand)speak('ack_ok');text('simoLink','正在发送车控指令…');nextCommand()
 }
 function nextCommand(){
   if(!execQueue.length){
     const recording=ui('Orb').classList.contains('recording');wait('');text('simoLink','按住晶体或底部按钮说话');
      if(!answered)say(execText||'已执行。','','',!recording&&!queuedQuestion);
     replyLine='';answered=false;
     if(recording)phase('hear');else if(talking)phase('speak');
     if(queuedQuestion){input.value=queuedQuestion;queuedQuestion='';submit()}
     return
   }
   const item=execQueue[0];
    const c=catalog.find(x=>x.action===item.action)||{name:item.action,kind:'none'};
    const action=item.action;
    if(parkAction(action)){
      if(!phone.bleKeyAction){execQueue.shift();execText+=(execText?'。':'')+(c.name||action)+'：手机端不支持蓝牙钥匙';nextCommand();return}
      const a=bleKey?.apa||{};
      if(a.ready!==true){execQueue=[];wait('');return say(parkNotReady(),'','',true)}
      clearParkWait();
      parkWait={action,code:PARK_ACTIONS[action],label:c.name||action,baseSeq:Number(a.seq)||0,stage:'sent'};
      text('simoLink','正在发送：'+parkWait.label+'…');
      parkTimer=setTimeout(()=>{if(parkWait&&parkWait.stage==='sent'&&Number(bleKey?.apa?.seq||0)===parkWait.baseSeq){const label=parkWait.label;clearParkWait();execQueue=[];wait('');say(label+'未发送，请检查蓝牙钥匙连接','','',true)}},3000);
      answered=false;
      phone.bleKeyAction('apa:'+parkWait.code);
      return
    }
    const denied=window.inUseDenied?.(action);
   if(denied){execQueue=[];wait('');text('simoLink','按住晶体或底部按钮说话');return say((execText?execText+'。':'')+denied,'','',true)}
   let temp=0,value=0;
   if(c.kind==='temp'||action==='ac_on')temp=Number(item.value??currentTemperature());
   else if(['switch','level','find','window','limit'].includes(c.kind))value=Number(item.value??0);
   text('simoLink','正在执行：'+(c.name||action)+'…');
    if(!phone.simoCommand){execQueue.shift();execText+=(c.name||action)+'：手机端不支持直连，请更新 APK';nextCommand();return}
    answered=false;
    phone.simoCommand(action,temp,value,c.name||action,JSON.stringify({name:item.name,address:item.address,lat:item.savedPoint?.lat,lng:item.savedPoint?.lng}),ticket)
 }
 function bookingVoice(plan){
   wait('booking');const id=ticket;
   clearTimeout(deadline);
   text('simoLink','正在核对出行预约…');
   cabin.execute(plan,message=>{
    if(ticket!==id||pending!=='booking')return;
    wait('');text('simoLink','SIMO 已回复');say(message,'','',true)
   },s=>text('simoLink',s))
 }
 function handleAi(answer){
   const op=answer.op;
   if(op==='open'){
     if(['ac','battery','guard','info','tyre','windowSet','find','camera','weather','nav','scenes','trips','key','about','location','park','booking'].includes(answer.panel)){
       go('home');openSheet(answer.panel);return
     }
   }
   if(op==='reply'){text('simoLink','SIMO 已回复');say(answer.text||'','','',true);return}
   if((op==='status'&&answer.field==='location')||(/车.*(?:停|位置|在哪)/.test(lastAsk)&&op==='reply'&&/位置数据|定位数据|车辆位置/.test(answer.text||'')))return speakPlace();
   if(op==='status'){text('simoLink','查询车况');showStatus(answer.field||'all');return}
   if(op==='list')return bookingVoice('list');
   if(op==='cancel'){
     if(!/(取消|删掉|删除|关闭|撤销|取消掉)/.test(lastAsk)||!/(预约|出行|备车)/.test(lastAsk)||/不要|别|不想|不取消|如果|如何|怎么|能否|可以吗|[?？吗]|假如/.test(lastAsk))
       return say('要取消当前预约，请说取消预约出行。','','',true);
     return bookingVoice('cancel')
   }
    if(op==='plan'){
      if(/(不想|别|不要|不用|无需|禁止|假如|如果|怎么|如何|不准|取消|撤销).*(预约|出行|备车)/.test(lastAsk))return say('未修改出行预约。','','',true);
      if(!S.logged||!S.vid)return say('请先登录并选择车辆。','','',true);
      const items=Array.isArray(answer.items)?answer.items:[];
      for(const it of items)if(it?.action==='ac_on'&&(it.value==null||!/(度|℃|°|温度|调到|调至|设为|设置成|空调.{0,3}(?:1[6-9]|2\d|30)(?![:：\d]))/.test(lastAsk)))it.value=currentTemperature();
      if(items.some(it=>it&&parkAction(it.action))){
        const it=items[0];
        if(items.length===1&&parkAction(it.action)&&(!it.at||it.at==='now')&&!(it.days?.length)&&!(Number(it.minutes)>0))
          return runCommands([{...it,at:'now'}],answer.text);
        return say('泊车指令需单独立即执行','','',true)
      }
      if(directEligible(items)){
       if(/预约|定时|明天|后天|每天|每周|工作日|星期|周[一二三四五六日天末]/.test(lastAsk))return say('请明确预约出行的时间。','','',true);
       return runCommands(items.map(({savedPoint,...item})=>item),answer.text)
     }
     const item=items.find(i=>i.action==='ac_on')||items[0];
     const allowed=/^(?:(?:driver|passenger|rear_left|rear_right)_seat_(?:heat|vent)|steering_wheel_heat)$/;
     if(!item||item.at==='now'||items.some(i=>i.at!==item.at||Number(i.minutes)>0||!['ac_on','super_ac_control'].includes(i.action)&&!allowed.test(i.action)))
       return say('预约出行只支持座舱用车时间，不能定时执行其他车控或指定持续时长。','','',true);
     if(/取消|删除|撤销|不要|不想|别帮|假如|如果|怎么|如何|[?？吗]/.test(lastAsk)||!/(预约|出行|备车|空调|制冷|制热|暖车|用车)/.test(lastAsk))
       return say('请明确要预约的出行时间。','','',true);
     let days=[];
     if(/每天|每日|天天/.test(lastAsk))days=[1,2,3,4,5,6,7];
     else if(/工作日/.test(lastAsk))days=[1,2,3,4,5];
     else if(/周末/.test(lastAsk))days=[6,7];
     else if(/(?:周|星期|礼拜)[一二三四五六日天1-7]/.test(lastAsk)){
       days=item.days;
       const named=[...lastAsk.matchAll(/(?:周|星期|礼拜)([一二三四五六日天1-7])/g)].map(m=>Number(m[1])||'一二三四五六日'.indexOf(m[1].replace('天','日'))+1);
       if(!/(至|到|和|、|及|与|还有|周[一二三四五六日天]{2})/.test(lastAsk))days=named;
       if(!Array.isArray(days)||!days.length||!named.every(i=>days.includes(i)))return say('请再说一次预约的星期和时间。','','',true)
     }
     const draft=cabin.fromPlan({...item,days,value:item.value??currentTemperature()});
     if(draft){
      const levels={};
      for(const it of items.filter(i=>allowed.test(i.action))){
       let key=it.action.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());
       if(!/副驾|后排|后座|左后|右后|后左|后右|全车|全部|所有|前排/.test(lastAsk))key=key.replace(/^.*Seat/,'driverSeat');
       const level=Number(it.value??1);
       if(![1,2,3,-1].includes(level))return say('请选择一到三档。','','',true);
       if(key.includes('Seat')){
        const other=key.slice(0,-4)+(key.endsWith('Vent')?'Heat':'Vent');
        if(level>0&&levels[other]>0)return say('同一个座位请选择加热或通风。','','',true);
        if(level>0)levels[other]=-1
       }
       levels[key]=level
      }
      // Some responses collapse a seat request into the single climate action.
      if(!/关闭|不用|不要|取消|别开/.test(lastAsk)){
       const level=n=>Number(n)||Math.max(1,'一二三'.indexOf(n)+1);
       const seat=lastAsk.match(/(主驾|副驾|左后|右后|后左|后右)?(?:座椅|座位)(?:开启|打开)?(加热|通风)([一二三123])?/);
       if(seat&&!Object.keys(levels).some(k=>k.includes('Seat'))&&!/后排|全车|所有|前排/.test(lastAsk)){
        const id=({'副驾':'passenger','左后':'rearLeft','后左':'rearLeft','右后':'rearRight','后右':'rearRight'})[seat[1]]||'driver';
        levels[id+'SeatHeat']=seat[2]==='加热'?level(seat[3]):-1;
        levels[id+'SeatVent']=seat[2]==='通风'?level(seat[3]):-1
       }
       const wheel=lastAsk.match(/方向盘加热([一二三123])?/);
       if(wheel&&!levels.steeringWheelHeat)levels.steeringWheelHeat=level(wheel[1])
      }
      if(Object.keys(levels).length){
       draft.levels=levels;
       draft.ac=items.some(i=>['ac_on','super_ac_control'].includes(i.action))
      }
     }
     if(!draft)return say('单次预约只支持下一个用车时刻，请核对时间和温度。','','',true);
     return bookingVoice(draft)
   }
   say('我没理解这条指令，请换个说法','','',true)
 }
 function showStatus(field){
   if(field==='key'){
     if(!S.logged||!S.vid||!bleKey||(bleKey.vid&&bleKey.vid!==S.vid)||bleKey.hasKey==null)return say('请先同步手机钥匙状态。','','',true);
     return say(!bleKey.hasKey?'手机钥匙未激活':bleKey.authed?'蓝牙钥匙已认证，'+(bleKey.apa?.ready?'泊车已就绪':'泊车尚未就绪'):bleKey.connected?'蓝牙钥匙正在认证':'蓝牙钥匙未连接','','',true)
   }
   if(!read)return say('请先刷新车况');
   const ac=data.climate?.running,g=data.sentry?.enabled,charge=data.battery?.displaySoc;
   const wins=['wfl','wfr','wrl','wrr'].map(k=>data.pose?.[k]);
   const flag=(n,a,b)=>n===true?a:n===false?b:null;
   const rear=Number.isFinite(data.pose?.rear)?data.pose.rear>0:null;
   const w=wins.every(Number.isFinite)?wins.some(n=>n>0):null;
   const lock=data.lock?.text;
   const items={
     battery:[Number.isFinite(charge)?'当前电量 '+num(charge,1,'%'):null,'q_soc_'+String(Math.round(charge)).padStart(3,'0')],
     ac:[flag(ac,'空调已开启','空调已关闭'),ac?'q_ac_on':'q_ac_off'],
     sentry:[flag(g,'哨兵已开启','哨兵已关闭'),g?'q_sentry_on':'q_sentry_off'],
     lock:[['已锁','已解锁'].includes(lock)?'车辆'+lock:null,lock==='已锁'?'q_lock_on':'q_lock_off'],
     window:[flag(w,'有车窗未关闭','车窗全部关闭'),w?'q_win_some_open':'q_win_all_closed'],
     trunk:[flag(rear,'后备箱已打开','后备箱已关闭'),rear?'q_trunk_open':'q_trunk_closed']
   };
   const spoken=s=>say((snapshotStale?'上次记录显示，':'')+(s||'暂时没有这项数据。'),'','',true);
   if(field==='epb')return spoken(data.epb?.text?'电子驻车'+data.epb.text:'');
   if(field==='plug')return spoken(flag(data.charging?.isConnected,'充电枪已连接','充电枪未连接'));
   if(field==='batteryTemp')return spoken(data.charging?.batteryTemperature?'电池温度'+data.charging.batteryTemperature:'车辆暂未上报电池温度');
   if(field==='range'){
     const r=currentRange(data.rangeKm);
     return spoken(r.km==null?'':r.label+'还有'+r.km+'公里。')
   }
   if(field==='climate'){
     const {insideTempC:t,targetTempC:set}=data.climate||{};
     return spoken([Number.isFinite(t)?'车内温度'+num(t,1,'℃'):'',flag(ac,'空调已开启','空调已关闭'),Number.isFinite(set)?'设定温度'+num(set,1,'℃'):''].filter(Boolean).join('，'))
   }
   if(field==='tyres'){
     const pos={fl:'左前',fr:'右前',rl:'左后',rr:'右后'};
     const wheels=(data.tyres||[]).filter(x=>Number.isFinite(x.pressureBar));
     const values=wheels.map(x=>(pos[x.position]||x.name||'轮胎')+Number(x.pressureBar.toFixed(2)));
     const temps=wheels.map(x=>x.temperatureC).filter(Number.isFinite);
     const lo=Math.min(...temps),hi=Math.max(...temps);
     return spoken(values.length?'胎压'+values.join('，')+' bar。'+(temps.length?'胎温'+num(lo,1)+(lo===hi?'':'到'+num(hi,1))+'℃。':''):'')
   }
   const groups={range:['续航',data.rangeKm],energy:['能量',{...data.charging,...data.battery,energyPer100km:data.energyPer100km,mileageKm:data.mileageKm}],tyres:['胎压',data.tyres],climate:['座舱',data.climate],body:['车身',data.pose],seats:['座椅',data.cockpit],driving:['行驶',data.driving],profile:['配置',data.profile]};
   const names={isConnected:'充电枪连接',isCharging:'正在充电',rapidCooling:'极速制冷',rapidHeating:'极速制热',voltage:'电池电压 V',current:'电池电流 A',energyPer100km:'平均电耗',mileageKm:'总里程 km',displaySoc:'电量 %',batteryTemperature:'电池温度',remainMin:'剩余分钟',batteryHeat:'电池加热',seats:'座椅',wheel:'方向盘加热',defrost:'除霜',estimated:'实估 km',cltc:'CLTC km',temperatureC:'温度 ℃',pressureBar:'气压 bar',insideTempC:'车内 ℃',targetTempC:'设定 ℃',running:'运行',speedKmh:'车速 km/h',gear:'挡位',powerW:'功率 W',targetSoc:'上限',mode:'充电状态',lidText:'充电口',exterior:'车漆',interior:'内饰',rear:'后备箱',port:'充电口开度',wfl:'左前窗',wfr:'右前窗',wrl:'左后窗',wrr:'右后窗',fl:'左前',fr:'右前',rl:'左后',rr:'右后',hood:'前盖',ml:'左镜',mr:'右镜',name:'名称',heat:'加热',vent:'通风',voltageV:'电压 V'};
   function details(obj){
    return Object.entries(obj||{}).filter(([k,v])=>v!=null&&!/image|location|token|uid|vin|time|id$|phone|url|address/i.test(k)).map(([k,v])=>{
     if(!names[k]&&!/^[0-9]+$/.test(k)&&!/[一-龥]/.test(k))return '';
     const val=typeof v==='object'?details(v):typeof v==='boolean'?(v?'开启':'关闭'):Number.isFinite(v)?num(v,1):String(v).slice(0,60);
     const [label,unit='']=((names[k]||k)+'').split(' ');
     return val?(/^[0-9]+$/.test(k)?'':label)+val+unit:''
    }).filter(Boolean).join('，')
   }
   if(groups[field]){const [name,value]=groups[field];return say(name+' · '+(details(value)||'未上报'),'','',true)}
   if(field==='all')return say($('brief').textContent+' '+[items.ac[0],items.sentry[0],items.window[0],items.trunk[0]].filter(Boolean).join('，')+'\n'+Object.values(groups).map(([k,v])=>[k,details(v)]).filter(x=>x[1]).map(x=>x.join(' · ')).join('\n'));
   const [label,clip]=items[field]||[$('brief').textContent,''];
   say('最近车况 · '+(label||'暂未上报'),label?clip:'')
 }
  window.simoReceive=(type,r)=>{
    if(type==='bleKeyState'){parkState(r);return}
   if(type==='simoLevel'){halo.style.setProperty('--level',Math.min(1,Math.max(0,Number(r)||0)));return}
   if(type==='simoSpeaking'){talking=r;if(r)synthUntil=0;miniIdle();if(visible()&&!ui('Orb').classList.contains('recording')&&(!pending||pending==='command'))phase(r?'speak':pending?'act':'rest');return}
   if(type==='simoHistory'){
     if(!r||!r.ok)return;
     if(!pending&&!thread.children.length)renderHistory(r.items||[]);
     aiReady=!!r.configured&&!!phone.simoAsk;
     if(page==='ai'&&!pending)text('simoLink',APPVER+' · '+(aiReady?'已连接 DeepSeek · 按住说话':'按住说话，松开发送'));
     return
   }
   if(type==='simoAi'){
     if(askSource!=='local'||r?.ticket!==ticket)return;
     clearTimeout(localTimer);localTimer=0;
     const op=pending;wait('');askSource='';
     if(op!=='ask'||!visible())return;
     if(!r||!r.ok){
       const msg=(r&&r.error)||'手机端 AI 请求失败';
       return say(msg,'','',true)
     }
     handleAi(r.answer||{});return
   }
    if(type==='simoAccepted'){
      const it=execQueue[0];
      if(!multiCommand&&it&&it.action!=='battery_pack_heat'&&!answered&&visible()&&!queuedQuestion&&pending==='command'&&r.ticket===ticket&&(!r.action||it.action===r.action)&&!ui('Orb').classList.contains('recording')){
        const c=catalog.find(x=>x.action===it.action);
        answered=true;say(shortDone(it,(c&&c.name)||'车控'),'','',true);replyLine=''
      }
      return
    }
   if(type==='simoCommandDone'){
     if(!visible()||pending!=='command'||r.ticket!==ticket||execQueue[0]?.action!==r?.action)return;
     const label=(r&&r.label)||'车控';
     const it=execQueue[0];
       if(!r.ok){answered=false;execText+=(execText?'。':'')+label+'未确认'+(r.message?'，'+r.message:'')+(execQueue.length>1?'。其余操作未发送':'');replyLine=''}
       else{
         const phrase=shortDone(it,label);
         execText+=(execText?'，':'')+phrase
     }
     if(execQueue.length)execQueue.shift();
     if(!r.ok)execQueue=[];if(execQueue.length)wait('command');nextCommand();return
   }
   if(type==='simoListening'){
     recognizing=!r;miniIdle();
     if(!r&&!visible())return;
     const was=ui('Orb').classList.contains('listening');
     ui('Orb').classList.toggle('listening',!!r);
     recordClass(!!r);phase(r?'hear':'decode');
     text('simoLink',r?'正在录音，松开结束…':(was?'正在识别语音…':'按住晶体或底部按钮说话'));return
   }
   if(type==='simoVoiceError'){recognizing=false;synthUntil=0;miniIdle();if(!pending)phase('error');recordClass(false);ui('Orb').classList.remove('listening');if(visible())text('simoLink',r||'语音服务不可用');return}
   if(type==='simoSpeech'){
     recognizing=false;miniIdle();
     if(!visible())return;
     if(!r){text('simoLink','没有听清，请再说一次');return say('没有听清，请再说一次。','','',true)}
     if(pending==='command'){queuedQuestion=r.slice(0,500);phase('act');text('simoLink','听到了，等上一条操作返回后继续');return}
     if(pending&&pending!=='list')return;
     text('simoLink','识别到：'+r.slice(0,40));
     input.value=r.slice(0,500);
     submit();
     return
   }
 };
 window.simoClear=()=>{if(floating)window.simoDismissMini();interrupt();wait('');clearParkWait();clearTimeout(localTimer);localTimer=0;askSource='';lastAsk='';recordClass(false);execQueue=[];execText='';input.value='';ui('Jobs').replaceChildren();answer.hidden=true;builder.hidden=true;thread.replaceChildren();thread.hidden=true};
 window.simoPage=k=>{
   if(floating)mini(false);
   if(k!=='ai'){queuedQuestion='';interrupt();phone.simoMicCancel?.()}
   if(k!=='ai'){askSource='';clearTimeout(localTimer);execQueue=[];wait('');if(active){phone.simoMicStop?.();speak('');recordClass(false);answer.hidden=true;builder.hidden=true}active=false;return}
   if(!active){active=true}
   phone.simoHistory?.();
   if(S.logged&&S.vid)cabin.load();
   if(!pending)text('simoLink',APPVER+' · '+(aiReady?'手机 AI 已就绪':'请在「我的」配置 API')+' · 按住说话')
 };

 function speakPlace(){
  if(!S.logged||!S.vid)return say('请先登录并选择车辆。','','',true);
  const vid=S.vid;
  const report=()=>{
   window.removeEventListener('placeReady',report);
   clearTimeout(timeout);if(vid!==S.vid||!S.logged)return;
   const name=window.placeName?.();
   say(name?(snapshotStale?'上次定位在':'车辆在')+name:'暂时没有取得地址名称。','','',true)
  };
  const timeout=setTimeout(report,9000);
  if(window.placeName?.())return report();
  window.addEventListener('placeReady',report);
  if(!read||!data.location)phone.refresh?.();else window.ensurePlace?.()
 }
 function currentTemperature(){
  const x=read?data.climate?.targetTempC:null;return x>=16&&x<=30?Math.round(x*2)/2:22
 }
 function submit(){
   const text=input.value.trim();
   if(!text||(pending&&pending!=='list'))return;
   bubble('user',text);input.value='';
   if(/(?:车|爱车|车辆|车子)(?:现在|目前|刚才|到底|已经|的位置|的)?(?:停放|停靠|停|在|位置|放|具体位置|地址|开到|到|的|是|了|在哪|现在哪){0,6}(?:哪|何处|什么地方|哪里|位置|地址)/.test(text.replace(/[，,。？！!？\s]/g,''))&&!/导航|发到|发送/.test(text))return speakPlace();
   if(/^(请|帮我|麻烦|把|当前的?|我的?|今天的?|明天的?|一下)*(取消|删除|撤销|关闭)(一下|掉|当前的?|我的?)?(出行预约|预约出行|预约备车|预约)(吧|了|掉)?[。！!]*$/.test(text))return bookingVoice('cancel');
   if(/^(查看|查询|看看)(预约出行|出行预约|预约)$/.test(text))return bookingVoice('list');
   if(/^(管理)?预约出行$/.test(text))return openSheet('booking');
   if(/^(查询|查看|看看)?(电子驻车|手刹|驻车制动)(状态|拉了吗|怎么样)?[。？?]?$/.test(text))return showStatus('epb');
   if(/^(查询|查看|看看)?充电枪(状态|插上了吗|连接了吗|插好了吗)?[。？?]?$/.test(text))return showStatus('plug');
   if(/^(查询|查看|帮我|看看|现在|当前|的|动力)*(电池|电芯)(的)?温度(现在|是|多少|几|度|怎么样|呢|啊|[。？?])*$/.test(text))return showStatus('batteryTemp');
   if(/^(查看|查询|看看)?(手机钥匙|蓝牙钥匙|泊车助手)(连接)?状态[。？?]?$/.test(text))return showStatus('key');
   if(/^(查看|打开|管理)?(导航收藏|收藏地点|我的收藏)[。！]?$/.test(text)){go('home');return openSheet('nav')}
   const saved=/^(?:请|帮我)?(?:把收藏的(.+?)发送到车|发送收藏的(.+?)到车|导航到收藏的(.+?))[。！]?$/.exec(text);
   if(saved){
     const points=dashboard.favorites().filter(p=>p.name===(saved[1]||saved[2]||saved[3]).trim());
     if(points.length!==1)return say(points.length?'有同名收藏，请在发送导航中选择。':'没有找到这个收藏地点。','','',true);
     const p=points[0];
     return runCommands([{action:'navigation',at:'now',name:p.name,address:p.address||p.name,savedPoint:p}])
   }
   if(/^(帮我|查看|看看|查询|请问|我的|现在|当前|一下|查一下|告诉我)*(车|车辆|车子|爱车)(现在|停|停在|的位置|的位置是|位置|在|在哪儿|在哪里|在哪|停哪|在哪个位置|哪里|哪儿|呢|吗|[？?。])+$/.test(text))return speakPlace();
   if(!/打开|关闭|调到|设置|设为|定时|预约|明天/.test(text)){
     if(/^(帮我|查查|看看|请问|查询|一下|我|的|现在|当前|车|还有|剩余|实际|实估|这辆|请|问下)*续航(还|有|剩|多少|能跑|几|公里|里程|是|啊|呢|[？?。！])*$/u.test(text))return showStatus('range');
     if(/^(帮我|查查|看看|查询|一下|我|的|现在|当前|请问)*(车内|窗内|座舱|车里|车上)(的)?温度(是|多少|几|度|呢|啊|[？?。！])*$/.test(text))return showStatus('climate');
     if(/^(帮我|查查|看看|查询|一下|我|的|现在|当前|车|请问)*(胎压|胎温|轮胎气压)(监测|是|多少|怎么样|看一下|呢|啊|[？?。！])*$/.test(text))return showStatus('tyres')
   }
   if(/^(打开|查看|看看|进入)?(我的)?旅程[。！]?$/.test(text)){go('home');openSheet('trips');return}
   if(/(今天|今日|本周|这周|这个月|本月|最近|上次|上一次).*(里程|开了|跑了|公里|行驶|旅程|行程|一程)/.test(text)){
     wait('trips');const key=ticket;
     loadTrips(d=>{if(ticket!==key||pending!=='trips')return;wait('');say(tripAnswer(d,text),'','',true)});
     return
   }
   if(/^(查询)?(电量|还有多少电|车锁|空调状态|哨兵状态|车窗状态|后备箱状态|车况)$/.test(text)){
      return showStatus(({'电量':'battery','还有多少电':'battery','车锁':'lock','空调状态':'ac','车窗状态':'window','后备箱状态':'trunk','哨兵状态':'sentry'})[text.replace('查询','')]||'all')
   }
   const field=[['胎压|轮胎','tyres'],['续航','range'],['车内温度|空调温度','climate'],['电压|充电状态','energy'],['车速|挡位','driving'],['车身颜色|内饰颜色','profile']].find(([k])=>new RegExp('^(查询|看看|现在|我的)?('+k+')(是多少|多少|怎么样)?[？?。]?$').test(text));
   if(field)return showStatus(field[1]);
   askLocal(text)
 }
 ui('Form').onsubmit=e=>{e.preventDefault();submit()};
 for(const title of ['查询电量','工作日 7:30 预约出行 23 度','查看预约出行','取消预约出行']){
   ui('Chips').append(button(title,()=>{input.value=title;input.focus()}))
 }
 ui('Reload').onclick=()=>cabin.load();
 ui('Add').onclick=()=>openSheet('booking');
 ui('New').onclick=()=>{
   if(pending==='command')return tip('正在处理任务，请稍后再试');
   ticket=String(++serial);askSource='';clearTimeout(localTimer);wait('');
   queuedQuestion='';lastAsk='';input.value='';replyLine='';interrupt();phone.simoMicCancel?.();
   thread.replaceChildren();thread.hidden=true;answer.hidden=true;builder.hidden=true;
   phone.simoClearHistory?.();text('simoLink','已开始新对话');phase('rest')
 };
})();
