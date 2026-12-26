'use strict';
const cabin=(()=>{
 let ticket=0,host=null,current=null,draft=null,loading=false,error='',timer;
 const days='一二三四五六日',once='0000000';
 const mask=t=>Number(t?.cyclesType)===1?once:/^[01]{7}$/.test(t?.appointWeekday)?t.appointWeekday:once;
 const week=s=>s===once?'单次':s==='1111111'?'每天':s==='1111100'?'周一至周五':'每周'+[...days].filter((_,i)=>s?.[i]==='1').join('、');
 const degree=x=>x===0?'Lo':x===1?'Hi':Number.isFinite(x)?x/10+'°C':'—';
 function fromPlan(it){
  const m=/^(\d{4}-\d\d-\d\d) ([01]\d|2[0-3]):([0-5]\d)$/.exec(it.at);
  const list=it.days||[],temp=it.action==='ac_on'?Number(it.value)*10:220;
  if(!m||!Array.isArray(list)||list.some(i=>!Number.isInteger(i)||i<1||i>7)||!(temp>=160&&temp<=280&&temp%5===0))return;
  const due=Date.parse(m[1]+'T'+m[2]+':'+m[3]+':00+08:00')-Date.now();
  if(!list.length&&!(due>0&&due<=86400000))return;
  return {time:m[2]+':'+m[3],days:[...days].map((_,i)=>+list.includes(i+1)).join(''),temp}
 }
 const seats={driverSeat:'主驾',passengerSeat:'副驾',rearLeftSeat:'左后',rearRightSeat:'右后',steeringWheel:'方向盘'};
 function extras(cmd){
  const parts=[];
  for(const [id,label] of Object.entries(seats))for(const mode of ['Heat','Vent']){
   const value=cmd?.[id+mode]?.level;
   if(value>0)parts.push(label+(mode==='Heat'?'加热':'通风')+value+'档')
  }
  return parts.length?' · '+parts.join('、'):''
 }
 function summary(){
  if(!S.logged||!S.vid)return '请先登录并选择车辆';
  if(loading)return writing?'正在提交预约并等待车辆回执…':'正在读取当前预约…';
  if(error)return error;
  if(!current)return '点击查看车辆预约';
  if(current.useVehicleStatus!==20)return '暂无待执行的预约';
  const t=current.taskDetail,a=t.cmdDetail?.acControl;
  return t.formattedUseVehicleTime+' · '+week(mask(t))+(a?.op===1?' · 空调 '+degree(a.temp):' · 空调关闭')+extras(t.cmdDetail)
 }
 let voice=null,writing=false;
 function execute(plan,done,progress){
  if(!S.logged||!S.vid)return done('请先登录并选择车辆');
  if(voice||writing)return done('预约处理中，请稍后核对');
  voice={plan,done,progress};
  if(!loading)request()
 }
 function request(patch){
  if(loading)return;
  writing=!!patch;
  if(writing)voice?.progress?.(patch.op===3?'正在取消预约…':'正在保存预约，等待车辆回执…');
  error='';current=null;
  if(!S.vid||!S.logged){render();return}
  loading=true;render();
  const id=String(++ticket),vid=S.vid;
  timer=setTimeout(()=>receive({ticket:id,vid,error:patch?'提交状态未知，请刷新预约核对':'读取预约超时，请检查网络'}),patch?35000:15000);
  try{phone.cabin(vid,id,patch?JSON.stringify(patch):'')}
  catch{receive({ticket:id,vid,error:'暂时无法读取车辆预约'})}
 }
 function receive(v){
  if(v.vid!==S.vid||v.ticket!==String(ticket)||!loading)return;
  clearTimeout(timer);loading=false;current=v.data;error=v.error||'';
  const posted=writing;writing=false;
  if(v.notice){draft=null;if(!voice)tip(v.notice)}
  if(voice){
   const {plan,done}=voice;
   if(!error&&current&&!posted&&plan!=='list'){
    const exists=current.useVehicleStatus===20;
    if(plan!=='cancel'||exists)return request(plan==='cancel'?{op:3}:{...plan,op:exists?2:1})
   }
   voice=null;
   done(error||(v.notice&&plan!=='cancel'?v.notice+'，'+summary():v.notice||summary()))
  }
  render()
 }
 function render(){
  text('simoJobs',summary());
  if(!loading&&current?.useVehicleStatus===20){
   const cancel=choice($('simoJobs'),'取消预约',()=>execute('cancel',msg=>tip(msg)));
   cancel.addEventListener('click',e=>e.stopPropagation())
  }
  if(!host?.isConnected||panel!=='booking')return;
  const box=el('div','','bookBox');host.replaceChildren(box);
  const active=current?.useVehicleStatus===20,old=active?current.taskDetail:null;
  box.append(el('small',S.cars.find(c=>c.id===S.vid)?.name||'当前车辆'),el('strong',summary()));
  if(!current){
   if(!loading&&S.logged&&S.vid)choice(box,'重新读取',()=>request());
   return
  }
  const hm=el('input'),temp=el('select'),weekRow=el('div','','weekRow');
  hm.type='time';hm.value=draft?.time||old?.formattedUseVehicleTime?.slice(0,5)||'08:30';
  for(const t of [0,...Array.from({length:25},(_,i)=>160+5*i),1])temp.add(new Option(degree(t),String(t)));
  temp.value=String(draft?.temp??old?.cmdDetail?.acControl?.temp??220);
  for(const [name,input] of [['用车时间',hm],['空调温度',temp]]){
   const row=el('label',name);row.append(input);box.append(row)
  }
  const controls={},ac=el('input'),acRow=el('label','预约空调');
  ac.type='checkbox';ac.checked=draft?.ac??(old?.cmdDetail?.acControl?.op==null||old.cmdDetail.acControl.op===1);
  ac.onchange=()=>temp.disabled=!ac.checked;ac.onchange();acRow.append(ac);box.append(acRow);
  for(const [id,label] of Object.entries(seats)){
   const row=el('label',label),select=el('select');select.dataset.zone=id;
   select.add(new Option('关闭','0'));
   for(const mode of id==='steeringWheel'?['Heat']:['Heat','Vent']){
    for(let n=1;n<=3;n++)select.add(new Option((mode==='Heat'?'加热':'通风')+' '+n+' 档',String(mode==='Heat'?n:-n)));
    const level=draft?.levels?.[id+mode]??old?.cmdDetail?.[id+mode]?.level;
    if(level>0)select.value=String(mode==='Heat'?level:-level)
   }
   controls[id]=select;row.append(select);box.append(row)
  }
  const repeat=el('p');box.append(repeat,weekRow);
  const bits=()=>[...weekRow.children].map(b=>+b.classList.contains('selected')).join('');
  const update=()=>repeat.textContent='重复 · '+week(bits());
  [...days].forEach((day,i)=>{
   const b=choice(weekRow,day,()=>{b.classList.toggle('selected');b.setAttribute('aria-pressed',b.classList.contains('selected'));update()});
   b.classList.toggle('selected',(draft?.days||mask(old))[i]==='1');
   b.setAttribute('aria-pressed',b.classList.contains('selected'))
  });update();
  box.append(el('small','不选星期即为单次，按下一个用车时刻预约。座椅可分别选择加热或通风。'));
  if(current.useVehicleTips)box.append(el('small',current.useVehicleTips));
  function confirmChange(op){
   if(op!==3&&(!hm.value||!temp.value))return tip('请选择时间和温度');
   const levels={};
   for(const [id,input] of Object.entries(controls)){
    const n=+input.value;levels[id+'Heat']=n>0?n:-1;
    if(id!=='steeringWheel')levels[id+'Vent']=n<0?-n:-1
   }
   if(op!==3&&!ac.checked&&!Object.values(levels).some(n=>n>0))return tip('请选择至少一项座舱功能');
   const patch={op,time:hm.value,days:bits(),temp:+temp.value,ac:ac.checked,levels};
   const dialog=el('dialog','','bookConfirm');
   dialog.append(el('strong',op===3?'取消当前预约？':active?'更新当前预约？':'保存出行预约？'),
    el('p',op===3?summary():patch.time+' · '+week(patch.days)+(patch.ac?' · 空调 '+degree(patch.temp):'')+extras(Object.fromEntries(Object.entries(levels).map(([k,level])=>[k,{level}])))));
   const bar=el('div');dialog.append(bar);box.append(dialog);
   choice(bar,'返回',()=>dialog.close());
   choice(bar,'确认',()=>{dialog.close();request(patch)},'bookSave');
   dialog.onclose=()=>dialog.remove();dialog.showModal()
  }
  choice(box,active?'更新预约':'保存预约',()=>confirmChange(active?2:1),'bookSave');
  if(active)choice(box,'取消预约',()=>confirmChange(3))
 }
 return {receive,fromPlan,execute,summary,
  progress(v){
   if(loading&&writing&&v.vid===S.vid&&String(ticket)===v.ticket){
    const msg='请求已受理，等待车辆确认…';
    voice?.progress?.(msg);text('simoJobs',msg)
   }
  },open(body,plan){host=body;draft=plan;if(loading)render();else request()},
  load(){if(!host)request()},leave(){host=null;draft=null},
  clear(){voice=null;writing=false;++ticket;clearTimeout(timer);loading=false;current=host=draft=null;error=''}}
})();
