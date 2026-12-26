// 首页布局只保存功能名和尺寸，正文始终来自当前车辆的快照。
const dashboard=(()=>{
 const storage='jy.home.layout.v1', sizes=['11','21','12','22'];
 const catalog={
  ac:['车内温度','ui_power.svg','12'],guard:['哨兵模式','ui_guard.svg'],battery:['能量中心','ui_energy.svg'],
  nav:['发送导航','ic_vehicle_owner_menu_location.webp'],location:['车辆位置','ui_location.svg'],
  key:['钥匙管理','ui_phone.svg'],park:['泊车助手','ui_park.svg'],
  tyre:['胎压监测','ui_tyre.svg'],trips:['我的旅程','ui_trip.svg'],
  scenes:['场景助手','ui_layers.svg'],find:['寻车','ic_poc_vehicle_control_horn.webp'],
  camera:['远程看车','ui_camera.svg'],weather:['天气效果','ui_weather.svg'],
  windowSet:['车窗控制','ic_poc_vehicle_control_window_close.webp'],info:['车辆状态','ic_poc_vehicle_operation_menu_vehicle_state.webp','22']
 };
 const keys=Object.keys(catalog),defaults=()=>keys.filter(id=>id!=="windowSet").map(id=>({id,size:catalog[id][2]||'11'}));
 const nodes=new Map();
 let events={},guardAt=0;
 let remembered,stored,layout,draft,selected,dialog,sceneList,ready=false;
 try{stored=JSON.parse(localStorage.getItem(storage))}catch{}
 function valid(list){
  if(!Array.isArray(list))return defaults();
  const used=new Set(),out=[];
  for(const c of list){
   if(!keys.includes(c?.id)||used.has(c.id))continue;
   used.add(c.id);out.push({id:c.id,size:sizes.includes(c.size)?c.size:'11'})
  }
  return list.length&&!out.length?defaults():out
 }
 function metrics(){
  const d=read&&S.logged?data:{},q=d.charging||{},c=d.climate||{},r=currentRange(d.rangeKm||{});
  const key=S.logged&&S.vid&&bleKey&&(!bleKey.vid||bleKey.vid===S.vid)?bleKey:{};
  const status=key.bluetoothOn===false?'蓝牙关闭':key.paused?'已暂停':key.authed?'已认证':key.connected?'已连接':key.hasKey?'未连接':key.hasKey===false?'未激活':'未同步';
  const yn=(x,y='已开启',n='已关闭')=>x===true?y:x===false?n:'—';
  const textOf=id=>$(id).textContent,car=S.cars.find(x=>x.id===S.vid)?.name;
  const lock=d.lock?.text,epb=d.epb?.text,stamp=time(d.bodyTime),loc=d.location;
  const position=loc&&Number.isFinite(loc.latitude)&&Number.isFinite(loc.longitude)&&(loc.latitude||loc.longitude);
  const t=tripCache?.vid===S.vid&&S.logged?tripCache.d:{};
  const p=['fl','fr','rl','rr'].map((k,i)=>{
   const name=['左前','右前','左后','右后'][i],wheel=d.tyres?.find(w=>w.position===k||(!w.position&&w.name===name));
   return [name,wheel?.pressureBar>0?num(wheel.pressureBar,2,' bar'):'—']
  });
  const scenes=sceneList?.items;
  let sent;
  if(S.logged&&S.vid)try{
   const latest=JSON.parse(localStorage.getItem('jiyue.official.navHistory.v1'))?.[0];
   if(latest?.time)sent=time(latest.time)
  }catch{}
  const windows=['wfl','wfr','wrl','wrr'].map((k,i)=>{
   const x=d.pose?.[k];return [p[i][0],Number.isFinite(x)&&x>=0&&x<=100?(x===0?'已关':num(x,0,'%')):'—']
  });
  const open=windows.filter(w=>w[1].endsWith('%')).length;
  const mode=d.driving?.gear,km=num(r.km,0,' km'),soc=num(d.battery?.displaySoc??d.battery?.realSoc,0,'%');
  const air=yn(c.running,'运行中'),temp=c.targetTempC>=16&&c.targetTempC<=30?num(c.targetTempC,1,'°C'):'—';
  const link=yn(key.bluetoothOn),connect=yn(key.connected,'已连接','未连接');
  const sky=d.weather?.kind,weather=weatherOpt?(sky?skyLabel(sky,d.weather.level||1):'等待天气'):'未开启';
  const range=[r.label,km],park=['驻车',epb],clock=['更新',stamp],name=['车辆',car];
  // 每项依次提供摘要、横向副信息、纵向及完整面板数据。
  return {
   ac:[textOf('inside'),['设定温度',temp],['空调',air],['备车',yn(c.readyActive)],['车辆电量',soc]],
   guard:[textOf('guardStatus'),['中控锁',lock],park,['电量',soc],clock],
   battery:[soc,range,['电池温度',q.batteryTemperature],['充电',q.mode],['充电上限',num(q.targetSoc,0,'%')],['充电口',q.lidText]],
   nav:[favorites().length?favorites().length+' 个收藏':'搜索目的地',['上次发送',sent?.slice(-5)],name,range,['电量',soc]],
   location:[position?(window.placeName?.()||window.placeStatus?.()||'正在获取地址'):'位置待更新',park,['中控锁',lock],['车速',num(d.driving?.speedKmh,0,' km/h')],['定位时间',time(loc?.time)]],
   key:[status,['手机蓝牙',link],['车辆连接',connect],['自动连接',key.paused===true?'已暂停':key.hasKey?yn(key.enable):'—'],name],
   park:[key.apa?.pending?'等待回执':key.apa?.ready?'已就绪':key.authed?'暂不可用':'等待连接',['蓝牙钥匙',status],park,['挡位',mode],['车辆连接',connect]],
   tyre:[textOf('pressure'),...p],
   windowSet:[open?open+' 扇开启':windows.every(w=>w[1]==='已关')?'全部关闭':'开度未同步',...windows],
   trips:[(t.totalDriveMileage??d.mileageKm)!=null?num(t.totalDriveMileage??d.mileageKm,1,' km'):'里程与记录',['智驾里程',num(t.totalAutoDriveMileage,1,' km')],['近期里程',num(t.recentDriveMileage,1,' km')],['相伴天数',num(t.daysTogether,0,' 天')],name],
   scenes:[scenes?scenes.length+' 个场景':'车机联动',['自动开启',scenes?scenes.filter(x=>x.adjustable&&x.auto).length+' 个':'—'],['我的场景',scenes?.[0]?.name],['最近读取',time(sceneList?.time)],name],
   find:['鸣笛闪灯',['中控锁',lock],park,['车辆位置',position?'已获取':'未同步'],clock],
   camera:[textOf('watchHint'),['远程看车',yn(d.profile?.remoteWatch,'已授权','不可用')],['哨兵',textOf('guardStatus')],park,['车辆电量',soc]],
   weather:[weather,['天气效果',yn(weatherOpt)],['昼夜',$('home').classList.contains('nightSky')?'夜间':'白天'],['车内温度',textOf('inside')],['天气更新',time(d.weather?.time)]],
   info:[lock||'未同步',['尾门',d.tailGate?.text],['充电口',q.lidText],park,['挡位',mode]]
  }
 }
 let spaceNumber='',spaceAt=0,spaceVid='',hasPicture=false;
 const currentKey=()=>S.logged&&S.vid&&bleKey&&(!bleKey.vid||bleKey.vid===S.vid)?bleKey:{};
 const keyOnline=()=>{const k=currentKey();return !!(k.authed||k.connected)&&!k.paused&&k.bluetoothOn!==false};
 function stateIcon(id){
  if(id==='key')return keyOnline()?'ic_dk_bluetooth_connect.webp':'ui_phone.svg';
  const s=read?data.sentry:null;
  return 'ui_sentry'+(s?.work==='监控中'?'_running':s?.work==='启动失败'||typeof s?.enabled!=='boolean'?'_disable':s.enabled?'_active':'')+'.svg'
 }
 const favoriteKey=()=>'jy.favorites.'+S.vid;
 function favorites(){
  if(S.logged&&S.vid)try{return JSON.parse(localStorage.getItem(favoriteKey())||'[]').filter(p=>p?.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lng))}catch{}
  return []
 }
 const same=(p,q)=>p.lat===q.lat&&p.lng===q.lng&&p.name===q.name;
 const isFavorite=p=>favorites().some(q=>same(p,q));
 function favorite(p){
  if(!S.logged||!S.vid)return tip('请先选择车辆');
  const list=favorites().filter(q=>!same(p,q));
  if(!isFavorite(p))list.unshift({name:p.name,address:p.address,poiUid:p.poiUid,lat:p.lat,lng:p.lng});
  saveFavorites(list)
 }
 function saveFavorites(list){
  try{localStorage.setItem(favoriteKey(),JSON.stringify(list));refresh()}catch{tip('未能保存收藏点')}
 }
 const quick=id=>quickItems.get(id)?.click();
 function previewMap(box,loc){
  if(!loc||!read||!S.logged||!Number.isFinite(loc.latitude)||!Number.isFinite(loc.longitude)||(!loc.latitude&&!loc.longitude))return;
  const vid=S.vid;
  function load(){
   if(!box.isConnected||vid!==S.vid||!S.logged||!read)return;
   window.tileLocation?.(box,loc);
   if(spaceVid!==vid||Date.now()-spaceAt>120000){
    spaceVid=vid;spaceAt=Date.now();phone.officialParkingPhoto?.()
   }
  }
  if(window.IntersectionObserver){
   const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){observer.disconnect();load()}});
   observer.observe(box);box.cleanup=()=>observer.disconnect()
  }else requestAnimationFrame(load)
 }
 function park(code){
  const k=currentKey();
  if(!k.authed||k.apa?.ready!==true||k.apa.pending)return tip('请等待车辆蓝牙认证和泊车就绪');
  phone.bleKeyAction('apa:'+code)
 }
 function widgets(root,{id,size},details){
  const big=size==='22',wide=size==='21',short=size==='12';
  const row=el('span','','cardActions');
  const add=(label,fn,cls='')=>choice(row,label,fn,cls);
  const open=(name,preset)=>()=>openSheet(name,preset);
  const act=(a,v)=>()=>ask(a,v);
  const summary=el('span','','cardSummary');
  const note=s=>{summary.textContent=s};
  const first=details[0];
  if(!wide&&first)note(first[0]+'  '+(first[1]??'—'));
  if(id==='ac'){
   if(big){
    const wrap=el('label','','cardTemp'),slider=el('input'),out=el('b');
    slider.type='range';slider.min=16;slider.max=30;slider.step=.5;
    const old=read?data.climate?.targetTempC:null;
    slider.value=old>=16&&old<=30?old:22;
    const update=()=>{out.textContent=slider.value+'°C';slider.style.setProperty('--p',(slider.value-16)/14*100+'%')};
    slider.oninput=update;slider.onblur=()=>setTimeout(refresh,0);update();wrap.append(el('span','设定温度'),slider,out);
    slider.onchange=()=>{
     if(!read||busy||!S.logged||!S.vid)return tip('请先刷新当前车辆');
     phone.control('ac_on',Math.round(slider.value*2))
    };
    summary.replaceChildren(wrap);
    add('极速制冷',act('ac_rapid_cooling',1));add('极速制热',act('ac_rapid_heating',1));add('预约',open('booking'))
   }else add('调温',open('ac'));
   add('备车',()=>quick('ready'),'tint')
  }else if(id==='nav'){
   if(big){
    const search=el('input');search.type='search';search.enterKeyHint='search';search.placeholder='输入目的地，发送到车';search.maxLength=120;search.setAttribute('aria-label','搜索目的地');
    const submit=()=>openSheet('nav',search.value.trim());
    search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit()}};
    summary.replaceChildren(search,actionBtn('搜索',submit,'navGo'));
    row.classList.add('favorites');
    for(const p of favorites())add(p.name,open('nav',p));
    add('＋ 收藏地点',open('nav'),'tint')
   }else{
    const p=favorites()[0];if(short)note(p?'已收藏 '+favorites().length+' 个地点':'收藏常用目的地');
    add(p?p.name:'搜索地点',open('nav',p))
   }
  }else if(id==='location'){
   if(big){
    const map=el('span','','miniMap');root.prepend(map);previewMap(map,data.location);
    note('车位号  '+(spaceNumber||'未识别'));
    add('拍车位',()=>phone.spacePhoto('take'),'tint');
    if(hasPicture)add('看照片',()=>phone.spacePhoto('show'))
   }
   add('找车',open('location'));add('鸣笛',act('panic_vehicle',1))
  }else if(id==='park'){
   const k=currentKey(),a=k.apa||{};
   if(big){
    note(a.pending||a.result?a.message||'请观察车辆状态':'在车旁确认周围安全，全程观察，随时暂停');
    for(const [label,code] of [['开始泊入',4],['暂停',11],['退出',2]]){
     const button=add(label,()=>park(code),code===4?'ink':'');
     button.disabled=!k.authed||!a.ready||!!a.pending
    }
   }else add('泊车控制',open('park'))
  }else if(id==='key'){
   if(!wide)note(currentKey().paused?'自动连接已暂停':currentKey().enable?'自动连接已开启':keyOnline()?'蓝牙已连接':'蓝牙未连接');
   if(!wide){
    const k=currentKey(),on=k.hasKey&&k.enable!==false;
    const sw=choice(summary,'',()=>phone.bleKeyAction(on?'disable':'enable'),'cardKeySwitch');
    sw.disabled=!k.hasKey||!S.logged||!S.vid;
    sw.setAttribute('role','switch');sw.setAttribute('aria-label','手机蓝牙钥匙');sw.setAttribute('aria-checked',String(!!on))
   }
   add('手机钥匙',open('key'));if(big){add('NFC 卡片',open('key','nfc'));add('UWB 钥匙',open('key','uwb'))}
  }else if(id==='guard'){
   if(big){
    note('事件 '+(events.events??'—')+'     预警 '+(events.alerts??'—')+'     报警 '+(events.alarms??'—'));
    add('远程看车',open('camera'));add('设置',open('guard'))}
   add(data.sentry?.enabled?'关闭哨兵':'开启哨兵',()=>quick('guard'),'tint').disabled=!read||typeof data.sentry?.enabled!=='boolean'
  }else if(id==='find'){
   if(!wide)note('鸣笛会同时闪灯');
   add('鸣笛',act('panic_vehicle',1));add('闪灯',act('panic_vehicle',2));if(big)add('停止寻车',act('panic_vehicle',-1))
  }else if(id==='battery'){
   if(big){note(details.slice(0,3).map(([k,v])=>k+' '+(v||'—')).join(' · '));add('充电口',()=>quick('port'));add('充电上限',open('battery'))}
   add(['on','ready'].includes(data.charging?.batteryHeat)?'停止加热':'电池加热',()=>quick('heat'))
  }else if(id==='windowSet'){
   if(!wide)note(big?details.map(([k,v])=>k+v).join('  '):'请确认周围安全');
   if(big){
    const slider=el('input'),out=el('b');slider.type='range';slider.min=0;slider.max=100;slider.step=1;
    const positions=['wfl','wfr','wrl','wrr'].map(k=>data.pose?.[k]);
    const common=positions.every(x=>Number.isFinite(x)&&x===positions[0]);
    slider.value=common?positions[0]:0;slider.setAttribute('aria-label','车窗开度');
    const update=()=>{out.textContent=slider.value+'%';slider.style.setProperty('--p',slider.value+'%')};
    update();if(!common)out.textContent='—';
    slider.oninput=update;slider.onchange=()=>ask('window_control',Number(slider.value));
    summary.classList.add('cardTemp');summary.replaceChildren(el('span','车窗开度'),slider,out)
   }
   add('全关',act('window_control',0));add('通风',act('window_control',15));if(big){add('半开',act('window_control',50));add('调节',open(id))}
  }else if(id==='camera'){
   if(!wide)note(details[0][1]+' · 选择实时视角');
   add('车外',open('camera'));add('车内',open('camera','insideView'));if(big)add('哨兵模式',open('guard'))
  }else if(id==='weather'){
   if(!wide)note('预览天气效果');
   if(big){add('晴天',()=>previewFx('sun'));add('雨天',()=>previewFx('rain'));add('雪天',()=>previewFx('snow'))}
   add('天气设置',open('weather'))
  }else if(id==='scenes'){
   add('我的',open('scenes'));add('推荐',open('scenes','recommended'));if(big)add('创建场景',()=>{openSheet('scenes');$('content').querySelector('.sceneFoot button')?.click()})
  }else if(id==='trips'){
   if(big)note(details.slice(0,2).map(([k,v])=>k+' '+(v||'—')).join(' · '));
   add('旅程记录',open('trips'));if(big)add('同步里程',()=>loadTrips(()=>dashboard.refresh()))
  }else if(id==='info'){
   if(big){note(details.slice(0,3).map(([k,v])=>k+' '+(v||'—')).join(' · '));add('车窗',open('windowSet'));add('胎压',open('tyre'))}
   add('刷新车况',()=>$('refresh').click())
  }else if(id==='tyre'){
   if(big){
    summary.replaceChildren();summary.classList.add('wheelMetrics');
    details.forEach(([k,v],i)=>{
     const t=data.tyres?.find(x=>x.position===['fl','fr','rl','rr'][i]||x.name===k)?.temperatureC;
     summary.append(el('span',k+' '+String(v).replace(' bar','')+' bar  '+(Number.isFinite(t)?num(t,0,'℃'):'—')))
    })
   }else if(!wide)note(details.map(([k,v])=>k+' '+String(v).replace(' bar','')).join('  '));
   add('查看四轮',open('tyre'));if(big)add('刷新胎压',()=>$('refresh').click())
  }
  if(!wide)root.append(summary);
  root.append(row)
 }
 function face({id,size},values,live=true){
  const [title,src]=catalog[id], [summary,...details]=values[id];
  const root=el('span','','dashFace'),head=el('span','','dashHead'),labels=el('span','','dashLabels');
  const icon=el('span','','demoGlyph');icon.innerHTML=window.demoGlyph(id);
  const main=el('span',summary||'—','dashValue');
  if(id==='ac'&&size==='12'){
   labels.append(main,el('span',title,'dashTitle'));head.append(labels,icon)
  }else{
   labels.append(el('span',title,'dashTitle'),main);head.append(icon,labels)
  }
  if(id==='ac'){
   const power=choice(head,'',()=>quick('ac'),'cardPower');
   power.append(icon);power.setAttribute('aria-label',data.climate?.running?'关闭空调':'开启空调');
   power.setAttribute('aria-pressed',String(data.climate?.running===true));
   if(size!=='12')head.prepend(power);
   if(size==='11'||size==='21'){
    const target=details[0]?.[1];if(target&&target!=='—')main.textContent+=' · 设定 '+target
   }
  }
  root.append(head);
  if(live){
   const enter=choice(root,'',()=>openSheet(id),'cardOpen');enter.setAttribute('aria-label',title)
  }
  if(size!=='11')widgets(root,{id,size},details);
  if(!live){
   root.inert=true;
   root.setAttribute('aria-hidden','true');
   for(const child of root.querySelectorAll('input,button'))child.tabIndex=-1
  }
  return root
 }
 function place(btn,c){
  btn.dataset.size=c.size;btn.dataset.card=c.id;
  btn.style.gridArea='auto / auto / span '+c.size[1]+' / span '+c.size[0]
 }
 function refresh(){
  if(!ready)return;
  const values=metrics();
  if(read&&S.logged&&S.vid&&layout.some(c=>c.id==='guard'&&c.size==='22')&&Date.now()-guardAt>60000){
   guardAt=Date.now();phone.guardSummary?.()
  }
  if(layout.some(c=>c.id==='location'&&c.size==='22'))hasPicture=!!(S.logged&&phone.hasSpacePhoto?.());
  for(const c of layout){
   const btn=nodes.get(c.id),k=currentKey(),l=data.location;
   const extra=({ac:data.climate?.running,guard:[data.sentry?.work,data.sentry?.enabled,events],tyre:data.tyres,key:[k.enable,k.hasKey,k.paused],park:[k.authed,k.apa?.message,k.apa?.pending,k.apa?.ready],
     nav:favorites(),battery:data.charging?.batteryHeat,location:[spaceNumber,hasPicture,l?.latitude,l?.longitude,l?.heading]})[c.id];
   const shown=c.id==='location'||c.id==='nav'?values[c.id][0]:c.id==='guard'?values.guard.slice(0,2):values[c.id];
   const signature=JSON.stringify([c.size,S.vid,S.logged,shown,extra]);
   if(btn.lastFace===signature)continue;
   const input=btn.querySelector('input');
   if(input&&input===document.activeElement&&btn.ownerVid===S.vid&&S.logged&&btn.lastSize===c.size)continue;
   btn.lastFace=signature;btn.lastSize=c.size;
   const query=c.id==='nav'&&S.logged&&btn.ownerVid===S.vid?input?.value:'';
   btn.ownerVid=S.vid;
   btn.querySelector('.miniMap')?.cleanup?.();
   btn.querySelector('.dashFace')?.remove();btn.append(face(c,values,true));
   if(query&&btn.querySelector('input'))btn.querySelector('input').value=query
  }
 }
 function apply(){
  for(const btn of nodes.values())btn.hidden=true;
  layout.forEach((c,i)=>{
   const btn=nodes.get(c.id);btn.hidden=false;btn.style.order=i;place(btn,c)
  });
  $('dashboard').hidden=!layout.length;
  refresh()
 }
 function init(){
  layout=valid(stored?.cards);
  const grid=$('dashboard');
  for(const id of keys){
   const original=grid.querySelector('[data-open="'+id+'"]');
   const btn=el('div','','dashContainer '+original.className);
   btn.dataset.open=id;original.replaceWith(btn);btn.append(...original.childNodes);
   const source=el('span','','dashSource');source.hidden=true;
   source.append(...btn.childNodes);btn.append(source);
   btn.classList.add('dashTile');nodes.set(id,btn)
  }
  $('editHome').onclick=()=>beginArrange('cards');
  let timer,x,y,held=false;
  const cancel=()=>clearTimeout(timer);
  grid.oncontextmenu=e=>e.preventDefault();
  grid.onpointerdown=e=>{
   cancel();held=false;if(e.target.closest('.cardActions,.cardSummary'))return;
   const btn=e.target.closest('.dashTile');if(!btn||!e.isPrimary||e.button!==0)return;
   x=e.clientX;y=e.clientY;
   timer=setTimeout(()=>{if(!panel&&!document.hidden&&!arranged){held=true;beginArrange('cards',btn.dataset.card)}},480)
  };
  grid.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>9)cancel()};
  grid.onpointerup=grid.onpointercancel=grid.onpointerleave=cancel;
  grid.addEventListener('click',e=>{if(held||arranged){e.preventDefault();e.stopImmediatePropagation();held=false}},true);
  ready=true;apply()
 }
 function edit(tab,id,row,tray,bar){
  remembered={...stored?.sizes};draft=valid(layout);selected=id||draft[0]?.id;
  dialog=el('dialog','','homeEditor');dialog.setAttribute('aria-label','编辑首页');
  dialog.oncancel=e=>{e.preventDefault();finishArrange(false)};
  const tabs=el('div','','boardTabs'),quick=el('div','','quickEditor'),cards=el('div','','cardEditor'),
   grid=el('div','','boardGrid editGrid'),library=el('div','','dashLibrary');
  const quickTab=actionBtn('快捷图标',()=>switchTab('quick'),'editorTab'),cardTab=actionBtn('功能卡片',()=>switchTab('cards'),'editorTab');
  tabs.append(quickTab,cardTab);
  quick.append(el('p','拖动图标排序，点减号移除','boardHint'),row,tray);
  const pane=el('div','','boardScroll');
  pane.append(el('p','长按排序，拖动右下角调整大小','boardHint'),grid,library,
   actionBtn('恢复默认卡片',()=>{draft=defaults();selected=draft[0].id;paint(true)},'boardReset'));
  cards.append(pane);dialog.append(bar,tabs,quick,cards);document.body.append(dialog);
  dialog.showModal();
  function switchTab(which){
   quick.hidden=which!=='quick';cards.hidden=which!=='cards';
   cardTab.setAttribute('aria-pressed',String(!cards.hidden));quickTab.setAttribute('aria-pressed',String(!quick.hidden));
   if(!cards.hidden)paint(true)
  }
  function focusCard(){
   grid.querySelector('[data-card="'+selected+'"]')?.scrollIntoView({block:'nearest'})
  }
  function select(id){
   selected=id;
   for(const btn of grid.children)btn.setAttribute('aria-pressed',String(btn.dataset.card===id));
  }
  function drag(btn,c){
   btn.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const x=e.clientX,y=e.clientY,initial=pane.scrollTop,down=performance.now();
    const before=draft.slice(),origin=btn.getBoundingClientRect();
    let lastX=x,lastY=y,target=null,moving=false,scrolling=false,frame,px=x,py=y;
    btn.setPointerCapture(e.pointerId);
    function track(){
     const rect=pane.getBoundingClientRect();
     if(py<rect.top+42)pane.scrollTop-=6;
     if(py>rect.bottom-42)pane.scrollTop+=6;
     if(Math.hypot(px-lastX,py-lastY)>10){
      const next=document.elementFromPoint(px,py)?.closest('.editGrid .dashTile');
      if(next&&next!==btn&&next!==target&&grid.contains(next)){
       lastX=px;lastY=py;target=next;
       const to=draft.findIndex(t=>t.id===next.dataset.card);
       shiftTiles(grid,()=>{
        draft.splice(to,0,draft.splice(draft.indexOf(c),1)[0]);pack();
        for(const n of grid.children)n.style.order=draft.findIndex(t=>t.id===n.dataset.card)
       },btn)
      }else if(!next)target=null
     }
     btn.style.transform='';const now=btn.getBoundingClientRect();
     btn.style.transform='translate('+(origin.x-now.x+px-x)+'px,'+(origin.y-now.y+py-y)+'px) scale(1.03)';
     frame=requestAnimationFrame(track)
    }
    btn.onpointermove=v=>{
     px=v.clientX;py=v.clientY;
     if(moving||Math.hypot(px-x,py-y)<8)return;
     if(scrolling||(e.pointerType==='touch'&&performance.now()-down<240)){
      scrolling=true;pane.scrollTop=initial+y-py;return
     }
     moving=true;select(c.id);btn.classList.add('draggingCard');track()
    };
    const end=v=>{
     cancelAnimationFrame(frame);btn.onpointermove=btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=null;
     target?.classList.remove('dropTarget');btn.style.transform='';
     const under=document.elementFromPoint(v.clientX,v.clientY)?.closest('.editGrid .dashTile');
     btn.classList.remove('draggingCard');
     if(scrolling||moving){btn.onclick=null;setTimeout(()=>{btn.onclick=()=>select(c.id)},0)}
     if(moving){if(v.type!=='pointerup')draft=before;paint(false)}
    };
    btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=end
   }
  }
  // 与 CSS dense 放置策略一致，前移、后移及拖放均按屏幕阅读顺序处理。
  function slots(list){
   const occupied=[],slot=new Map();
   for(const c of list){
    const wide=c.size[0]==='2',tall=c.size[1]==='2';
    let i=0;
    while(occupied[i]||(wide&&(i%2||occupied[i+1]))||
          (tall&&(occupied[i+2]||(wide&&occupied[i+3]))))i++;
    occupied[i]=true;if(wide)occupied[i+1]=true;
    if(tall){occupied[i+2]=true;if(wide)occupied[i+3]=true}
    slot.set(c,i)
   }
   return slot
  }
  function pack(){
   const slot=slots(draft);
   draft.sort((a,b)=>slot.get(a)-slot.get(b))
  }
  function paint(scroll){
   pack();
   const values=metrics(),hidden=keys.filter(id=>!draft.some(c=>c.id===id));
   grid.querySelectorAll('.miniMap').forEach(m=>m.cleanup?.());
   grid.replaceChildren();library.replaceChildren();
   for(const c of draft){
    const button=actionBtn('',()=>select(c.id),'dashTile');place(button,c);
    button.classList.add('dashContainer');
    button.classList.toggle('running',!!nodes.get(c.id)?.classList.contains('running'));
    button.setAttribute('aria-label',catalog[c.id][0]);
    const minus=el('span','−','cardBadge'),grip=el('span','','sizeGrip');
    minus.onpointerdown=e=>e.stopPropagation();
    minus.onclick=e=>{e.stopPropagation();remembered[c.id]=c.size;draft.splice(draft.indexOf(c),1);selected=draft[0]?.id;paint(false)};
    grip.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 5H16L5 16Z M19 19H8L19 8Z"/></svg>';
    grip.onpointerdown=e=>{
     e.stopPropagation();if(!e.isPrimary)return;
     grid.querySelector('.settling')?.remove();
     select(c.id);grip.setPointerCapture(e.pointerId);
     button._shift?.cancel();
     const size=c.size,start=button.getBoundingClientRect(),bounds=grid.getBoundingClientRect();
     const css=getComputedStyle(grid),gap=parseFloat(css.columnGap),row=parseFloat(css.gridAutoRows);
     const col=(bounds.width-gap)/2,dh=row+parseFloat(css.rowGap),dw=col+gap;
     const right=size[0]==='1'&&start.left>bounds.left+col/2;
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
     const outline=el('div','','resizeOutline'),guide=el('div','','resizeGuide'),badge=el('span');
     outline.append(badge);grid.append(guide,outline);button.classList.add('sizing');
     let target='',frame=0,px=e.clientX,py=e.clientY,prevTime=0;
     const initialW=col+(size[0]-1)*dw,initialH=row+(size[1]-1)*dh;
     const w={pos:initialW,snap:null,origin:initialW},h={pos:initialH,snap:null,origin:initialH};
     let dest;
     // Raw movement stays one-to-one. Enter and leave the magnet at different distances.
     function axis(a,raw,min,step,dt){
      const hi=min+step,dist=step*.32;
      if(Math.abs(raw-a.origin)>step*.41)a.origin=NaN;
      const closest=raw-min<step/2?min:hi;
      if(a.snap!==null&&Math.abs(a.snap-raw)>dist*1.35)a.snap=null;
      if(a.snap===null&&a.origin!==closest&&Math.abs(raw-closest)<dist)a.snap=closest;
      if(a.snap===null||reduced)a.pos=a.snap??raw;
      else a.pos+=(a.snap-a.pos)*(1-Math.exp(-dt/36));
      if(Math.abs(a.pos-closest)<.35)a.pos=closest;
      return closest===min?'1':'2'
     }
     function rect(node,x,y,width,height){
      node.style.cssText='left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px'
     }
     function preview(time){
      frame=0;
      const dt=prevTime?Math.max(1,Math.min(36,time-prevTime)):16;prevTime=time;
      const dx=px-e.clientX,dy=py-e.clientY;
      const width=Math.max(col,Math.min(bounds.width,initialW+(right?Math.abs(dx):dx)));
      const height=Math.max(row,Math.min(row+dh,initialH+dy));
      const next=axis(w,width,col,dw,dt)+axis(h,height,row,dh,dt);
      if(next!==target){
       target=next;
       const sample={...c,size:target},index=slots(draft.map(it=>it===c?sample:it)).get(sample);
       dest={x:index%2*dw,y:Math.floor(index/2)*dh,width:col+dw*(+target[0]-1),height:row+dh*(+target[1]-1)};
       rect(guide,(right?start.right-dest.width:start.left)-bounds.left,start.top-bounds.top,dest.width,dest.height);
       badge.textContent=target[0]+' × '+target[1];outline.dataset.size=target;
       if(!reduced)badge.animate([{transform:'scale(.86)'},{transform:'scale(1.07)'},{transform:'scale(1)'}],175)
      }
      const x=right?start.right-w.pos:start.left;
      rect(outline,x-bounds.left,start.top-bounds.top,w.pos,h.pos);
      const snapped=Math.abs(w.pos-dest.width)<1&&Math.abs(h.pos-dest.height)<1;
      guide.hidden=snapped;outline.classList.toggle('snapped',snapped);
      if(w.snap!==null&&w.pos!==w.snap||h.snap!==null&&h.pos!==h.snap)frame=requestAnimationFrame(preview)
     }
     preview(performance.now());
     grip.onpointermove=v=>{
      px=v.clientX;py=v.clientY;
      if(!frame)frame=requestAnimationFrame(preview)
     };
     grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=v=>{
      grip.onpointermove=grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=null;
      cancelAnimationFrame(frame);
      if(v.type==='pointerup'){px=v.clientX;py=v.clientY;preview(performance.now());cancelAnimationFrame(frame)}
      button.classList.remove('sizing');
      const from=outline.getBoundingClientRect(),to={...dest,x:bounds.x+dest.x,y:bounds.y+dest.y};
      guide.remove();outline.remove();
      if(v.type!=='pointerup')return;
      if(target!==size)shiftTiles(grid,()=>{
       c.size=target;remembered[c.id]=target;place(button,c);
       button.firstChild.replaceWith(face(c,values,false));pack()
      });
      if(!reduced){
       outline.classList.add('settling');badge.remove();grid.append(outline);
       rect(outline,to.x-bounds.x,to.y-bounds.y,to.width,to.height);
       const motion=outline.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+from.width/to.width+','+from.height/to.height+')',opacity:1},{transform:'none',opacity:0}],{duration:230,easing:'cubic-bezier(.2,.75,.28,1)'});
       motion.onfinish=motion.oncancel=()=>outline.remove()
      }
     }
    };
    button.append(face(c,values,false),minus,grip);drag(button,c);grid.append(button)
   }
   if(hidden.length){
    library.append(el('p','添加卡片','boardHint'));
    const tray=el('div','','boardGrid editGrid');library.append(tray);
    for(const id of hidden){
     const c={id,size:sizes.includes(remembered[id])?remembered[id]:catalog[id][2]||'11'};
     const button=actionBtn('',()=>{draft.push(c);selected=id;paint(true)},'dashTile dashContainer addCard');
     place(button,c);button.dataset.add=id;button.setAttribute('aria-label','添加'+catalog[id][0]);
     button.append(face(c,values,false),el('span','+','cardBadge'));tray.append(button)
    }
   }
   select(selected);if(scroll)focusCard()
  }
  switchTab(tab)
 }
 return {init,refresh,edit,stateIcon,keyOnline,isFavorite,favorite,favorites,saveFavorites,
  guard(value){events=value||{};guardAt=Date.now();refresh()},
  space(number){spaceNumber=String(number||'');refresh()},addQuick(){
   for(const id of ['nav','location','key','park','tyre','trips','scenes','camera','weather','battery','info']){
    const [label,src]=catalog[id];quickButton(id,label,src,()=>openSheet(id))
   }
  },quick:()=>Array.isArray(stored?.quick)?stored.quick:null,
  scenes(v){sceneList=v;refresh()},clear(){events={};guardAt=0;sceneList=null;spaceVid=spaceNumber='';spaceAt=0;hasPicture=false},
  save(quick){
   const next={quick:quick.slice(),cards:valid(draft),sizes:remembered};
   localStorage.setItem(storage,JSON.stringify(next));stored=next;layout=next.cards
  },
  close(){
   dialog.querySelectorAll('.miniMap').forEach(m=>m.cleanup?.());
   $('emptyShortcuts').before($('shortcuts'));dialog.close();dialog.remove();draft=null;dialog=null;apply()
  }}
})();
