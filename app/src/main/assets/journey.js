'use strict';
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function glide(node,frames,ms=340,delay=0){
 if(reduceMotion()||!node.animate)return;
 return node.animate(frames,{duration:ms,delay,fill:'backwards',easing:'cubic-bezier(.2,.75,.24,1)'})
}
let draft=null,library=null,stepEditing=null,saving=false;
function actionBtn(t,cb,cls='inkBtn'){
 const btn=el('button',t,cls);btn.onclick=cb;return btn
}
function sceneFooter(body){
 const foot=el('div','','sceneFoot');
 foot.append(actionBtn('创建新场景',()=>{
  draft={name:'',speech:false,input:[],output:[]};library=null;saving=false;
  sceneEditor();phone.sceneCatalog()
 }));body.append(foot)
}
function sceneEditorEvent(type,v){
 if(!['sceneCatalog','sceneCatalogError','sceneCreated','sceneCreateError','creatingScene'].includes(type))return false;
 if(panel!=='scenes'||v?.vid!==S.vid||!draft)return true;
 if(type==='sceneCatalog')library=v.groups;
 if(type==='sceneCatalogError')library=false;
 if(type==='creatingScene')saving=true;
 if(type==='sceneCreateError'){saving=false;tip('未确认保存，请返回我的场景刷新核对，勿重复提交')}
 if(type==='sceneCreated'){
  resetEditor();recommended=false;showSceneList(v);tip('已在云端列表核对新场景，自动联动已关闭');return true
 }
 if(type==='sceneCatalog'||type==='sceneCatalogError'){
  if(stepEditing)chooseStep(stepEditing.side,stepEditing.index);
 }else sceneEditor(false);
 return true
}
function resetEditor(){
 draft=null;stepEditing=null;library=null;saving=false;$('editorPage')?.remove();$('pickPage')?.remove()
}
function sceneBack(){
 if(!draft)return false;
 if(saving){tip('正在核对保存结果');return true}
 if(stepEditing){stepEditing=null;leavePage($('pickPage'));return true}
 if($('discard')){$('discard').remove();return true}
 if(draft.name||draft.input.length||draft.output.length){
  const box=el('div','','sceneFoot');box.id='discard';box.style.background='#f4f3f9';
  box.append(actionBtn('继续编辑',()=>box.remove(),'paleBtn'),actionBtn('放弃修改',()=>{resetEditor()}));$('editorPage').append(box);return true
 }
 const page=$('editorPage');draft=null;library=null;leavePage(page);return true
}
function leavePage(n){
 if(!n)return;n.id='';n.style.pointerEvents='none';
 const anim=glide(n,[{transform:'none'},{transform:'translateX(100%)'}],235);
 if(anim)anim.onfinish=()=>n.remove();else n.remove()
}
function subPage(id,title,animate){
 let node=$(id);
 if(!node){node=el('section','','subPage');node.id=id;$('shade').append(node)}
 node.replaceChildren();const bar=el('div',title,'subBar');
 bar.append(actionBtn('‹',sceneBack,'subBack'));node.append(bar);
 if(animate)glide(node,[{transform:'translateX(100%)'},{transform:'none'}]);
 return node
}
function sceneEditor(animate=true){
 const node=subPage('editorPage','创建场景',animate),form=el('div','','sceneForm');
 const name=el('input','','sceneName');name.placeholder='请输入场景名称';name.maxLength=12;name.value=draft.name;
 const save=actionBtn(saving?'正在保存…':'保存',()=>{
  const clean=side=>draft[side].map(({id,value,times})=>({id,value,times}));
  phone.createScene(S.vid,JSON.stringify({name:draft.name,input:clean('input'),output:clean('output'),speech:draft.speech}))
 });
 function valid(){save.disabled=saving||!/^[一-龥a-zA-Z0-9]{3,12}$/.test(draft.name)||!draft.output.length}
 name.oninput=()=>{draft.name=name.value.trim();valid()};valid();form.append(name);
 for(const side of ['input','output']){
  const input=side==='input',caption=input?'条件':'操作';
  form.append(el('strong',input?'如果':'就依次运行 *'),el('small',input?'满足全部条件后可开启自动联动。不添加条件时，可在车端手动执行。':'以下操作'));
  const grid=el('div','','stepGrid');
  draft[side].forEach((s,i)=>{
   const card=el('div','','stepCard'),edit=actionBtn(s.name,()=>chooseStep(side,i),'stepEdit');
   edit.append(el('small',s.desc));card.append(edit,actionBtn('×',()=>{draft[side].splice(i,1);sceneEditor(false)},'removeStep'));
   grid.append(card)
  });
  if(draft[side].length<30)grid.append(actionBtn('添加'+caption,()=>chooseStep(side,-1),'stepAdd'));
  form.append(grid)
 }
 form.append(el('strong','更多设置'));
 const row=el('label','通过 SIMO 语音触发执行','speechRow'),check=el('input','');check.type='checkbox';check.checked=draft.speech;
 check.onchange=()=>draft.speech=check.checked;row.append(check);form.append(row,el('small','名称限 3 至 12 个汉字、字母或数字。保存后默认关闭自动联动。'));
 const foot=el('div','','sceneFoot');foot.append(save);node.append(form,foot);form.inert=saving
}
function chooseStep(side,index){
 const fresh=!stepEditing;stepEditing={side,index};
 const node=subPage('pickPage',side==='input'?'添加条件':'添加操作',fresh);
 if(!library){
  node.append(el('p',library===false?'读取失败，请检查网络和极越登录状态':'正在读取车辆支持的选项…','panelStamp'));
  if(library===false)node.append(actionBtn('重新读取',()=>{library=null;chooseStep(side,index);phone.sceneCatalog()}));return
 }
 const groups=library.filter(g=>g.side===side),old=draft[side][index];
 const cols=el('div','','pickCols'),rail=el('div','','pickRail'),list=el('div','','pickList'),foot=el('div','','sceneFoot');
 node.append(cols,foot);cols.append(rail,list);
 let selection;
 const done=actionBtn('确定',()=>{
  if(!selection)return;
  const {item,select,clocks}=selection,times=clocks.map(e=>e.value);
  if(times.some(t=>!t)||new Set(times).size!==times.length)return tip('请选择有效时间');
  const step={id:item.id,name:item.name,value:select.value,times,desc:[select.selectedOptions[0].textContent,...times].join(' · ')};
  if(index<0)draft[side].push(step);else draft[side][index]=step;
  sceneBack();sceneEditor(false)
 });
 foot.append(done);
 function group(g,i){
  selection=null;done.disabled=true;list.replaceChildren();list.scrollTop=0;
  Array.from(rail.children).forEach((btn,n)=>btn.classList.toggle('active',i===n));
  const extra=el('div','','stepOptions');
  for(const item of g.items){
   const btn=actionBtn(item.name,()=>{
    list.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===btn));
    const select=el('select','');for(const [k,v] of item.choices)select.add(new Option(v,k));
    if(old?.id===item.id)select.value=old.value;
    extra.replaceChildren(select);btn.after(extra);
    const clocks=[];
    for(let n=0;n<({stamp:1,period:2}[item.kind]||0);n++){
     const clock=el('input','');clock.type='time';clock.value=old?.times?.[n]||(n?'18:00':'08:00');extra.append(clock);clocks.push(clock)
    }
    if(item.tips)extra.append(el('small',item.tips));
    selection={item,select,clocks};done.disabled=false;extra.scrollIntoView({block:'nearest'})
   },'pickItem');
   btn.disabled=draft[side].some((s,k)=>s.id===item.id&&k!==index);list.append(btn);
   if(old?.id===item.id)btn.click()
  }
 }
 groups.forEach((g,i)=>rail.append(actionBtn(g.name,()=>group(g,i),'pickCategory')));
 const start=Math.max(0,groups.findIndex(g=>g.items.some(t=>t.id===old?.id)));
 if(groups.length)rail.children[start].click();else done.disabled=true
}

let returnPanel='',flight=0;
function guardCard(body){
 const g=guardDetail,card=el('div','','guardCard');
 const status=g?.enabled===true?(g.work==='监控中'?'哨兵监控中':'哨兵已开启'):g?.enabled===false?'哨兵已关闭':sentryText();
 card.append(el('strong',status),el('small',g?.work||(read?'状态时间  '+time(data.sentry?.time):'请先刷新当前车辆车况')));
 if(g?.wait>0)card.append(el('small','请等待 '+g.wait+' 秒再试'));
  if(read&&g?.canChange&&typeof g.enabled==='boolean')card.append(actionBtn(g.enabled?'关闭哨兵':'开启哨兵',()=>{const denied=inUseDenied('guardSet');if(denied)return tip(denied);phone.guardChange(!g.enabled)}));
 else if(read)card.append(actionBtn('读取哨兵详情',()=>phone.guardPage()));
 card.append(actionBtn('查看车辆实况  ›',()=>{returnPanel='guard';openSheet('camera')},'watchLink'));
 const counts=el('div','','guardCounts');
 for(const [title,n] of [['哨兵事件',g?.events],['预警',g?.alerts],['报警',g?.alarms]]){
  const col=el('div',title);col.append(el('b',n??'—'));counts.append(col)
 }
 card.append(counts);
 if(g&&read)card.append(actionBtn('刷新详情',()=>phone.guardPage(),'watchLink'));
 body.append(card);$('shade').classList.toggle('watching',g?.enabled===true||g?.work==='监控中'||(!g&&(data.sentry?.enabled===true||data.sentry?.work==='监控中')))
}
let leaving=false;
function restoreStage(){
 const stage=$('stage'),slot=$('stageSlot'),sheet=document.querySelector('.sheet');
 flight++;leaving=false;
 for(const node of [sheet,stage,$('shade'),$('content')])node.getAnimations().forEach(a=>a.cancel());
 sheet.style.pointerEvents='';sheet.classList.remove('guardLeaving');
 if(!slot)return;
 stage.style.removeProperty('opacity');slot.replaceWith(stage);stage.style.removeProperty('--end');
 stage.classList.remove('flying');stage.style.removeProperty('--top');stage.style.removeProperty('--height');
 window.driveCamera?.('home')
}
function move(node,frames,ms,delay=0){
 if(reduceMotion()||!node?.animate)return;
 return node.animate(frames,{duration:ms,delay,fill:'both',easing:'cubic-bezier(.34,0,.18,1)'})
}
function enterPanel(which){
 const sheet=document.querySelector('.sheet'),body=$('content');
 sheet.querySelector('.sectionTitle').style.visibility='';
 const n=++flight;
 if(!['battery','guard','ac'].includes(which)){
  const compact=['about','windowSet','ready','weather'].includes(which);
  glide(sheet,[{opacity:.25,transform:compact?'translateY(40px)':'translateX(14%)'},{opacity:1,transform:'none'}],315);
  glide(body,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],295,55);return
 }
 const stage=$('stage'),slot=el('div',''),box=stage.getBoundingClientRect();
 const hero=el('div','','driveView');body.prepend(hero);
 slot.id='stageSlot';slot.style.height=box.height+'px';stage.before(slot);hero.append(stage);
 const dest=stage.getBoundingClientRect();
 const diff=box.top+box.height/2-dest.top-dest.height/2;
 const start=box.bottom>0&&box.top<innerHeight?diff:0;
 const ac=which==='ac',guard=which==='guard';
 const seat=ac?body.querySelector('.seatArt')?.getBoundingClientRect():null;
 const cabinY=seat?seat.top+seat.height/2-dest.top-dest.height/2:0;
 // The 07 artwork's near wheel centres sit 6.7% of the stage width above the 3D pose.
 const finish=guard?'translateX(29%) scale(1.13)':ac?'translateY('+cabinY+'px)':'translate(-.1%,'+(-dest.width*.067)+'px)';
 stage.style.setProperty('--end',finish);
 const art=which==='battery'?body.querySelector('.powerArt'):null;
 if(art){
  hero.append(art);
  art.classList.add('xray');
  const img=art.querySelector('.powerShell');
  if(img)img.onerror=()=>{if(n===flight){stage.getAnimations().forEach(a=>a.cancel());art.remove()}}
 }
 const initial='translateY('+start+'px)';
 const startLeft=(box.left+box.width/2)-(dest.left+dest.width/2);
 if(ac){
  // Follow the source rectangle before approaching the cabin from above.
  const lift=Math.min(48,box.width*.105);
  const scale=Math.min(2.1,Math.max(1.5,(seat?.width||260)/dest.width*2.55));
  window.driveCamera?.(which,870,0,scale);
  move(stage,[{maskSize:'100% 180%'},{maskSize:'100% 90%'}],325,300);
  move(stage,[
   {transform:'translate('+startLeft+'px,'+start+'px)'},
   {transform:'translate('+(-lift)+'px,'+((start+cabinY)/2-18)+'px)',offset:.42},
   {transform:finish}
  ],880);
 }else{
  window.driveCamera?.(which);
  if(art)move(stage,[{transform:initial},{transform:finish}],570);
  else if(guard)move(stage,[{transform:initial},{transform:'translateX(23%) scale(1.09)',offset:.65},{transform:finish}],850);else glide(stage,[{transform:initial},{transform:finish}],640)
 }
 if(art||ac){
  const target=art||body.querySelector('.comfortMap');
  const wait=ac?555:485,ms=ac?325:270;
  if(reduceMotion()){stage.style.opacity='0'}
  else{
   move(stage,[{opacity:1},{opacity:0}],ms,wait);
   move(target,ac?[{opacity:0,transform:'scale(.84)'},{opacity:1,transform:'none'}]:[{opacity:0},{opacity:1}],ms,wait);
  }
 }
 const parts=Array.from(body.children).filter(x=>x!==hero&&!x.classList.contains('comfortMap'));
 for(const p of parts.slice(0,7))glide(p,[{opacity:0,transform:ac?'translateY(95px)':'translateX(60px)'},{opacity:1,transform:'none'}],365,ac?490:85);
}
function exitPanel(){
 if(leaving)return;
 if(panel==='nav'&&$('content').querySelector('.destinationView')){
  $('content').querySelector('.destinationView .navBack').click();return
 }
 if(panel==='trips'&&backTrip()||sceneBack())return;
 if(panel==='camera')stopInline();

 if(panel==='camera'&&returnPanel){returnPanel='';openSheet('guard');return}
 const sheet=document.querySelector('.sheet'),was=panel,stage=$('stage'),slot=$('stageSlot');
 if(!was||reduceMotion())return closeSheet();
 const n=++flight;
 leaving=true;sheet.style.pointerEvents='none';
 function finish(){if(n===flight)closeSheet()}
 if(!slot){
  const anim=move(sheet,[{transform:getComputedStyle(sheet).transform,opacity:getComputedStyle(sheet).opacity},{transform:['about','windowSet','ready','weather'].includes(was)?'translateY(42px)':'translateX(14%)',opacity:0}],225);
  if(anim)anim.onfinish=finish;else finish();return
 }
 const from=stage.getBoundingClientRect(),to=slot.getBoundingClientRect();
 const alpha=getComputedStyle(stage).opacity;
 if(was==='guard')sheet.classList.add('guardLeaving');
 if(was==='battery'){
  for(const el of sheet.querySelectorAll('.sectionTitle,#content > :not(.driveView),.powerMeter')){
   el.getAnimations().forEach(a=>a.cancel());
   el.style.visibility='hidden'
  }
 }
 const ac=was==='ac',time=ac?630:500,lead=Number(alpha)<.5?(ac?190:145):0;
 const center=from.top+from.height/2;
 const flightHeight=ac||was==='battery'?stage.clientHeight:to.height;
 const dy=Math.max(-innerHeight*.6,Math.min(innerHeight*.6,to.top+to.height/2-center));
 const dx=from.left+from.width/2-innerWidth/2;
 stage.getAnimations().forEach(a=>a.cancel());
 stage.classList.add('flying');
 stage.style.setProperty('--top',(center-flightHeight/2)+'px');
 stage.style.setProperty('--height',flightHeight+'px');
 document.body.append(stage);
 const target=sheet.querySelector('.xray,.comfortMap');
 if(target)move(target,[{opacity:getComputedStyle(target).opacity},{opacity:0}],was==='battery'?155:215);
 move(stage,[{opacity:alpha},{opacity:1}],was==='battery'?175:190);
 const travel=move(stage,[{transform:'translateX('+dx+'px) scale('+(from.width/to.width)+')'},{transform:'translateY('+dy+'px)'}],time,lead);
 const away=to.bottom<0||to.top>innerHeight;
 if(away)move(stage,[{opacity:1},{opacity:0}],180,lead+time-180);
 window.driveCamera?.('home',time,lead);
 move($('shade'),[{opacity:1},{opacity:0}],time*.88,lead+time*.1);
 if(travel)travel.onfinish=finish;else finish()
}

function setWide(enable){
 document.body.classList.toggle('wideWatch',enable);
 const btn=document.querySelector('.watchWide');
 if(btn)btn.textContent=enable?'退出全屏':'全屏';
 phone.videoLandscape?.(enable)
}
function inlineState(v){
 const box=document.querySelector('.rtcScreen');
 if(!box||panel!=='camera'||leaving){
  if(v.state!=='ended')phone.stopInlineVideo?.();
  return
 }
 const end=v.state==='ended',bar=box.querySelector('.liveBar'),pic=box.querySelector('.liveImage');
 box.videoStatus?.(v.state);if(/失败|未确认/.test(v.text||''))box.abortScan?.();
 bar.hidden=end;bar.firstChild.textContent=v.text;
 const center=box.querySelector('.rtcCenter');
 const retry=center.querySelector('.rtcRetry');
 if(retry)retry.hidden=!end||!v.retry;
 clearTimeout(box.firstFrameTimer);
 center.hidden=!end&&v.state!=='waiting';
 if(v.state==='waiting'){
  center.querySelector('strong').textContent='正在连接车辆';
  center.querySelector('span').textContent=v.text||'等待首帧';
  box.firstFrameTimer=setTimeout(()=>{
    if(box.isConnected&&pic.hidden&&box.classList.contains('receiving'))center.querySelector('span').textContent='车辆响应较慢，仍在等待画面'
  },9000)
 }
 box.classList.toggle('receiving',!end);
 if(end){phone.simoInterrupt?.();if(document.body.classList.contains('wideWatch'))setWide(false);box.querySelector('.rtcCenter strong').textContent=v.retry?'暂时无法连接':'远程看车';pic.hidden=true;pic.removeAttribute('src');box.querySelector('.rtcCenter span').textContent=v.text}
}
function inlineFrame(jpeg){
 const box=document.querySelector('.rtcScreen.receiving');
 if(!box||panel!=='camera'||leaving)return;
 clearTimeout(box.firstFrameTimer);box.querySelector('.rtcCenter').hidden=true;
 const pic=box.querySelector('.liveImage');pic.src='data:image/jpeg;base64,'+jpeg;pic.hidden=false;pic.dataset.time=Date.now();
 
}
function stopInline(){
 if(document.body.classList.contains('wideWatch'))setWide(false);
 inlineState({state:'ended',text:'查看已结束'});phone.stopInlineVideo?.()
}
const quickKey='jy07.quick.v2';
let quickItems,quickDefault,quickLayout;
let readyReceipt=null;
window.addEventListener('vehicleFeedback',({detail:d})=>{
 if(d.vid!==S.vid)return;
 if(d.action==='super_ac_control'){
  readyReceipt=d.value===1?{vid:d.vid,started:Date.now(),seenRunning:false}:null;
 }else if(d.action==='ac_off')readyReceipt=null;
 quickState()
});
function quickButton(key,label,asset,run){
 const btn=actionBtn('',run,'extraQuick'),ico=el('i',''),txt=el('span',label);
 btn.append(ico,txt);btn.dataset.key=key;

 quickItems.set(key,btn);
 setQuick(key,label,asset)
}
function setQuick(key,label,asset){
 const btn=quickItems.get(key);
 if(!btn)return;
 const file=asset.includes('.')?asset:'ic_poc_vehicle_control_'+asset+'.webp';
 btn.classList.toggle('iconActive',file.endsWith('_open.webp'));
 btn.dataset.stock='url(stock/'+file+')';btn.style.setProperty('--stock',btn.dataset.stock);
 btn.querySelector('span').textContent=label
}
function quickState(){
 if(!quickItems)return;
 const locked=data.lock?.text,unlocked=read&&locked==='已解锁';
 const heating=['on','ready'].includes(data.charging?.batteryHeat);
 setQuick('heat',heatPending?'等待回报':heating?'停止加热':'电池加热','ui_heat.svg');
 quickItems.get('heat').classList.toggle('iconActive',heating);
 quickItems.get('heat').setAttribute('aria-pressed',String(heating));
 const lockBtn=quickItems.get('central');
 lockBtn.dataset.action=unlocked?'lock':'unlock';
 setQuick('central',!read||!['已锁','已解锁'].includes(locked)?'车锁':unlocked?'锁车':'解锁',unlocked?'lock_open':'lock_close');
 if(readyReceipt){
  if(!read||!S.logged||readyReceipt.vid!==S.vid||Date.now()-readyReceipt.started>1800000)readyReceipt=null;
  else if(data.climate?.running===true)readyReceipt.seenRunning=true;
  else if(data.climate?.running===false&&(readyReceipt.seenRunning||Date.now()-readyReceipt.started>30000))readyReceipt=null;
 }
 const prepared=read&&(data.climate?.readyActive??!!readyReceipt);
 setQuick('ready',prepared?'关闭备车':'一键备车',prepared?'car_open':'car');
 const rear=read&&data.pose?.rear>0,port=read&&data.pose?.port>0;
 setQuick('rear',rear?'关后备箱':'后备箱',rear?'trunk_open':'trunk_close');
 setQuick('port',port?'关充电口':'充电口',port?'charging_cover_open':'charging_cover_close');
 const guarding=read&&(data.sentry?.enabled===true||data.sentry?.work==='监控中');
 setQuick('guard','哨兵',dashboard.stateIcon('guard'));
 if(quickItems.has('key')){
  setQuick('key','钥匙管理',dashboard.stateIcon('key'));
  quickItems.get('key').classList.toggle('keyOnline',dashboard.keyOnline())
 }
 quickItems.get('guard').classList.toggle('guardOn',guarding);
 quickItems.get('guard').setAttribute('aria-pressed',String(guarding));
 setQuick('ac','空调',read&&data.climate?.running?'air_conditioner_open':'air_conditioner_close');
 setQuick('windows','车窗',read&&['wfl','wfr','wrl','wrr'].some(k=>data.pose?.[k]>0)?'window_open':'window_close')
}
function bodyToggle(key,action){
 if(!read||!S.logged||!S.vid)return tip('请先刷新当前车辆');
 if(key==='port'&&['直流充电','交流充电'].includes(data.charging?.mode))return tip('充电中，请先拔枪再操作充电口');
 const state=data.pose?.[key];
 if(!Number.isFinite(state)||state<0||state>100)return tip('当前开合状态未知，请刷新车况');
 ask(action,state===0?1:-1)
}
function initShortcuts(){
 const row=$('shortcuts');
 quickItems=new Map();
 quickButton('central','车锁','lock_close',()=>{
  const state=data.lock?.text;
  if(!read||!['已解锁','已锁'].includes(state))return tip('车锁状态未知，请刷新车况');
  control(state==='已锁'?'unlock':'lock')
 });
 quickButton('ready','一键备车','car',()=>ask('super_ac_control',(data.climate?.readyActive??!!readyReceipt)?-1:1));
 quickButton('rear','后备箱','trunk_close',()=>bodyToggle('rear','tailgate_control'));
 quickButton('find','寻车','horn',()=>ask('panic_vehicle',1));
 quickButton('port','充电口','charging_cover_close',()=>bodyToggle('port','charge_lid_gate'));
 quickButton('flash','闪灯','light',()=>ask('panic_vehicle',2));
 quickButton('windows','车窗','window_close',()=>openSheet('windowSet'));
 quickButton('guard','哨兵','ic_vehicle_owner_menu_sentinel_mode.webp',()=>{
  if(!read||busy||typeof data.sentry?.enabled!=='boolean')return tip('请先刷新哨兵状态');
  const denied=inUseDenied('guardSet');if(denied)return tip(denied);
  phone.guardChange(!data.sentry.enabled)
 });
 quickButton('ac','空调','air_conditioner_close',()=>{
  const climate=data.climate;
  if(!read||busy||typeof climate?.running!=='boolean')return tip('请先刷新空调状态');
  const temp=climate.targetTempC;
  phone.control(climate.running?'ac_off':'ac_on',temp>=16&&temp<=30?Math.round(temp*2):44)
 });
 quickButton('heat','电池加热','ui_heat.svg',()=>{
   if(heatPending)return;
   const h=data.charging?.batteryHeat;
   if(h==='fault')return tip('电池加热故障');
   ask('battery_pack_heat',['on','ready'].includes(h)?-1:1)
 });
 quickDefault=Array.from(quickItems.keys());dashboard.addQuick();
 quickState();
 try{quickLayout=dashboard.quick()??JSON.parse(localStorage.getItem(quickKey))}catch{}
 if(!Array.isArray(quickLayout))quickLayout=quickDefault.slice();
 if(!dashboard.quick()&&!localStorage.getItem('heatMigrated')){if(!quickLayout.includes('heat'))quickLayout.push('heat');localStorage.setItem(quickKey,JSON.stringify(quickLayout));localStorage.setItem('heatMigrated','1')}
 quickLayout=[...new Set(quickLayout.filter(k=>quickItems.has(k)))];
 drawShortcuts();
 const edit=actionBtn('添加快捷操作',()=>beginArrange(),'emptyShortcuts');
 edit.id='emptyShortcuts';row.after(edit);edit.hidden=!!quickLayout.length;
 let timer,sx,sy,held=false;
 const cancel=()=>clearTimeout(timer);
 row.addEventListener('pointerdown',e=>{
  cancel();held=false;sx=e.clientX;sy=e.clientY;
  if(!e.isPrimary||e.button!==0||arranged)return;
  timer=setTimeout(()=>{if(!panel&&!document.hidden){held=true;beginArrange()}},480)
 });
 row.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-sx,e.clientY-sy)>9)cancel()});
 for(const event of ['pointerup','pointercancel','pointerleave'])row.addEventListener(event,cancel);
 row.addEventListener('contextmenu',e=>e.preventDefault());
 row.addEventListener('click',e=>{
  if(held||arranged){held=false;e.preventDefault();e.stopImmediatePropagation()}
 },true)
}
function shiftTiles(parent,change,skip){
 const tiles=[...parent.children],old=tiles.map(n=>n.getBoundingClientRect());
 tiles.forEach(n=>n._shift?.cancel());change();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 tiles.forEach((n,i)=>{
  if(n===skip)return;
  const a=old[i],b=n.getBoundingClientRect();
  if(!b.width||!b.height||a.x===b.x&&a.y===b.y&&a.width===b.width&&a.height===b.height)return;
  n._shift=n.animate([{transformOrigin:'0 0',transform:'translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px) scale('+a.width/b.width+','+a.height/b.height+')'},{transformOrigin:'0 0',transform:'none'}],{duration:235,easing:'cubic-bezier(.22,.75,.24,1)'})
 })
}
let arranged=null;
function drawShortcuts(){
 const row=$('shortcuts');row.replaceChildren(...quickLayout.map(k=>quickItems.get(k)));
 row.hidden=!quickLayout.length;row.classList.toggle('wrapQuick',quickLayout.length>5);
 if($('emptyShortcuts'))$('emptyShortcuts').hidden=!!quickLayout.length
}
function finishArrange(save=true){
 if(!arranged)return;
 if(save){
  try{dashboard.save(arranged)}catch{return tip('未能保存首页布局')}
  quickLayout=arranged.slice()
 }
 arranged=null;document.body.classList.remove('arranging');
 dashboard.close();drawShortcuts();glide($('shortcuts'),[{opacity:.6,transform:'scale(.97)'},{opacity:1,transform:'none'}],220)
}
function beginArrange(tab="quick", selected){
 if(arranged)return;
 arranged=quickLayout.slice();
 document.body.classList.add('arranging');
 const row=$('shortcuts'),tray=el('section','','quickTray'),bar=el('div','','arrangeBar'),more=el('div','','addGrid');
 tray.id='quickTray';
 bar.append(actionBtn('取消',()=>finishArrange(false),'arrangeCancel'),el('strong','编辑首页'),actionBtn('完成',()=>finishArrange(),'arrangeDone'));
 tray.append(el('small','添加快捷操作'),more,actionBtn('恢复默认',()=>{arranged=quickDefault.slice();paint()},'resetQuick'));
 dashboard.edit(tab,selected,row,tray,bar);row.hidden=false;$('emptyShortcuts').hidden=true;
 const place=()=>new Map(Array.from(document.querySelectorAll('[data-quick]'),e=>[e.dataset.quick,e.getBoundingClientRect()]));
 function paint(){
  const before=place();
  row.replaceChildren();more.replaceChildren();
  if(!arranged.length)row.append(el('small','下方轻点图标添加','noQuick'));
  for(const key of [...arranged,...Array.from(quickItems.keys()).filter(k=>!arranged.includes(k))]){
   const used=arranged.includes(key),original=quickItems.get(key),btn=original.cloneNode(true);
   delete btn.dataset.action;delete btn.dataset.open;btn.removeAttribute('onclick');btn.disabled=false;
   btn.dataset.quick=key;btn.className='quickTile';
   const ico=btn.querySelector('i');ico.classList.remove('feedback');ico.style.removeProperty('background-image');
   if(original.dataset.stock){ico.style.setProperty('--stock',original.dataset.stock);ico.replaceChildren()}
   btn.setAttribute('aria-label',(used?'移除':'添加')+original.textContent);
   btn.append(el('b',used?'−':'+'));
   if(used){
    btn.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return;
     const x=e.clientX,y=e.clientY;
     btn.setPointerCapture(e.pointerId);
     const before=arranged.slice(),slots=[...row.children].map(n=>n.getBoundingClientRect()),origin=btn.getBoundingClientRect();
     let moved=false,over=null;
     btn.onpointermove=v=>{
      const dx=v.clientX-x,dy=v.clientY-y;
      if(!moved&&Math.hypot(dx,dy)<9)return;
      moved=true;btn.classList.add('dragQuick');
      const dest=slots.findIndex(r=>v.clientX>=r.left&&v.clientX<=r.right&&v.clientY>=r.top&&v.clientY<=r.bottom);
      if(dest>=0&&dest!==arranged.indexOf(key))shiftTiles(row,()=>{
       arranged.splice(dest,0,arranged.splice(arranged.indexOf(key),1)[0]);
       for(const n of row.children)n.style.order=arranged.indexOf(n.dataset.quick)
      },btn);
      btn.style.transform='';const now=btn.getBoundingClientRect();
      btn.style.transform='translate('+(origin.x-now.x+dx)+'px,'+(origin.y-now.y+dy)+'px) scale(1.1)';
     };
     const end=v=>{
      btn.onpointermove=btn.onpointerup=btn.onpointercancel=null;
      btn.style.transform='';btn.classList.remove('dragQuick');over?.classList.remove('overQuick');
      if(!arranged)return;
      if(moved){if(v.type==='pointercancel')arranged=before;paint()
      }else if(!moved&&e.target.tagName==='B'){
       arranged.splice(arranged.indexOf(key),1);paint()
      }
     };
     btn.onpointerup=btn.onpointercancel=end
    };
    btn.onkeydown=e=>{if(e.key==='Enter'||e.key==='Delete'){arranged.splice(arranged.indexOf(key),1);paint()}};
    row.append(btn)
   }else{
    btn.onclick=()=>{if(arranged&&!arranged.includes(key)){arranged.push(key);paint()}};more.append(btn)
   }
   const old=before.get(key);
   if(old){
    const rect=btn.getBoundingClientRect();
    glide(btn,[{transform:'translate('+(old.left-rect.left)+'px,'+(old.top-rect.top)+'px) scale(.92)'},{transform:'none'}],270)
   }
  }
 }
 paint();glide(tray,[{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],280)
}
