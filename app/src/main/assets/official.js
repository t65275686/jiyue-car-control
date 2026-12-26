/* 官方风格界面：全部功能、钥匙管理、发送导航、车辆位置 */
(function(){
'use strict';
const O={
 tab:'bt',keyList:null,keyLoading:false,keyError:'',keyMsg:'',keyPending:null,keyActing:false,
 nfcPoll:null,nfcTimer:null,
 charge:null,chargeTimer:null,study:null,
 mapView:{z:16,layer:'road',lat:null,lng:null},mapDragging:false,
 mapQuery:'',mapResults:null,mapLoading:false,mapError:'',mapMsg:'',mapSending:false,mapLastSent:null,mapHistory:[],
 photo:null,photoLoading:false,photoError:'',photoMsg:'',editingSpace:false,spaceDraft:'',spaceSaving:false,locMsg:'',
 privacy:null,privacyLoading:false,privacyError:'',privacyMsg:'',privacySaving:false,geo:null
};
const HISTORY_KEY='jiyue.official.navHistory.v1';
function looksClass(v){return typeof v==='string'&&/^[a-z][A-Za-z0-9_-]*(?: [a-z][A-Za-z0-9_-]*)*$/.test(v)}
function mk(tag,a,b){
 const e=document.createElement(tag);
 if(a==null){if(b!=null)e.textContent=b;return e}
 if(b==null){if(looksClass(a))e.className=a;else e.textContent=a;return e}
 if(looksClass(b)&&!looksClass(a)){e.className=b;e.textContent=a}
 else if(looksClass(a)&&!looksClass(b)){e.className=a;e.textContent=b}
 else{e.className=a;e.textContent=b}
 return e
}
function add(parent){for(let i=1;i<arguments.length;i++){const x=arguments[i];if(x!=null)parent.append(x)}return parent}
function btn(label,fn,cls){const b=mk('button',null,label);b.type='button';if(cls)b.className=cls;b.onclick=fn;return b}
function iconImg(src,cls){const im=document.createElement('img');im.alt='';im.draggable=false;im.src=src;if(cls)im.className=cls;return im}
function callPhone(name){const p=window.Phone||(typeof phone!=='undefined'?phone:null);if(!p||typeof p[name]!=='function')return false;try{p[name].apply(p,Array.prototype.slice.call(arguments,1));return true}catch(e){return false}}
function renderKeyIfOpen(){if(panel==='key')renderOfficialKey($('content'))}
function renderNavIfOpen(){if(panel==='nav')renderOfficialNav($('content'))}
function viewPhoto(src,label,rotated){
 const dlg=mk('dialog','photoViewer'),img=mk('img',''),close=btn('关闭',()=>dlg.close(),'closePhoto');
 img.src=src;img.alt=label;let zoom=false;
 function fit(){
  img.style.transform='rotate('+(rotated?-90:0)+'deg) scale('+(zoom?2:1)+')';
  img.style.width=rotated?'100dvh':'100vw';img.style.height=rotated?'100vw':'100dvh'
 }
 fit();img.onclick=()=>{zoom=!zoom;fit()};
 dlg.append(img,close);$('content').append(dlg);dlg.onclose=()=>{dlg.remove();renderLocIfOpen()};dlg.showModal()
}
window.refreshSpace=()=>{if(panel==='location'||panel==='find'){renderLocIfOpen();callPhone('officialParkingPhoto')}};
let geoAt=0;
window.ensurePlace=()=>{
 const loc=validLocation();if(!loc||!S.logged)return;
 const key=loc.latitude.toFixed(4)+','+loc.longitude.toFixed(4);
 if(O.geo?.key===key&&(O.geo.ok||Date.now()-geoAt<15000))return;
 geoAt=Date.now();O.geo={key,loading:true};
 callPhone('officialGeocode',loc.latitude,loc.longitude)
};
window.placeStatus=()=>O.geo&&!O.geo.loading&&!O.geo.ok?'地址暂不可用':'正在获取地址';
window.placeName=()=>{
 const loc=validLocation();
 if(!loc||O.geo?.key!==loc.latitude.toFixed(4)+','+loc.longitude.toFixed(4))return '';
 return O.geo.title||O.geo.detail||''
};
function renderLocIfOpen(){if(panel==='location'||panel==='find')renderOfficialLocation($('content'))}
function isOn(v){return v===true||v===1||v==='1'||v==='on'||v==='true'||v==='ON'||v==='On'}
function isOff(v){return v===false||v===0||v==='0'||v==='false'||v==='off'||v==='OFF'||v==='Off'}
function isEnabled(status){return status===true||Number(status)>0||status==='on'||status==='ON'||status==='1'}
function pill(text,cls){return mk('span','keyPill'+(cls?' '+cls:''),text)}
function switchButton(on,onClick,disabled,label){const b=mk('button','keySwitch'+(on?' on':''));b.type='button';b.setAttribute('role','switch');b.setAttribute('aria-checked',String(!!on));if(label)b.setAttribute('aria-label',label);b.disabled=!!disabled;b.onclick=onClick;return b}
function distText(v){if(v==null||v==='')return '';const n=Number(v);if(!Number.isFinite(n))return String(v);return n>=1000?(n/1000).toFixed(1)+' km':Math.round(n)+' m'}
function coordText(lat,lng){return Number(lat).toFixed(6)+', '+Number(lng).toFixed(6)}
function expireText(v){const n=Number(v);if(!n)return '永久';return time(n)}
function validLocation(){const l=data&&data.location;if(!l)return null;const a=Number(l.latitude),b=Number(l.longitude);if(!Number.isFinite(a)||!Number.isFinite(b)||(a===0&&b===0))return null;return {latitude:a,longitude:b}}

/* ---------- 应用内地图（百度墨卡托投影 + 百度瓦片；官方 App 用百度地图 SDK） ---------- */
const MAP_TILE=256;
const BD_MCBAND=[12890594.86,8362377.87,5591021,3481989.83,1678043.12,0];
const BD_LLBAND=[75,60,45,30,15,0];
const BD_MC2LL=[[1.410526172116255e-8,0.00000898305509648872,-1.9939833816331,200.9824383106796,-187.2403703815547,91.6087516669843,-23.38765649603339,2.57121317296198,-0.03801003308653,17337981.2],[-7.435856389565537e-9,0.000008983055097726239,-0.78625201886289,96.32687599759846,-1.85204757529826,-59.36935905485877,47.40033549296737,-16.50741931063887,2.28786674699375,10260144.86],[-3.030883460898826e-8,0.00000898305509983578,0.30071316287616,59.74293618442277,7.357984074871,-25.38371002664745,13.45380521110908,-3.29883767235584,0.32710905363475,6856817.37],[-1.981981304930552e-8,0.000008983055099779535,0.03278182852591,40.31678527705744,0.65659298677277,-4.44255534477492,0.85341911805263,0.12923347998204,-0.04625736007561,4482777.06],[3.09191371068437e-9,0.000008983055096812155,0.00006995724062,23.10934304144901,-0.00023663490511,-0.6321817810242,-0.00663494467273,0.03430082397953,-0.00466043876332,2555164.4],[2.890871144776878e-9,0.000008983055095805407,-3.068298e-8,7.47137025468032,-0.00000353937994,-0.02145144861037,-0.00001234426596,0.00010322952773,-0.00000323890364,826088.5]];
const BD_LL2MC=[[-0.0015702102444,111320.7020616939,1704480524535203,-10338987376042340,26112667856603880,-35149669176653700,26595700718403920,-10725012454188240,1800819912950474,82.5],[0.0008277824516172526,111320.7020463578,647795574.6671607,-4082003173.641316,10774905663.51142,-15171875531.51559,12053065338.62167,-5124939663.577472,913311935.9512032,67.5],[0.00337398766765,111320.7020202162,4481351.045890365,-23393751.19931662,79682215.47186455,-115964993.2797253,97236711.15602145,-43661946.33752821,8477230.501135234,52.5],[0.00220636496208,111320.7020209128,51751.86112841131,3796837.749470245,992013.7397791013,-1221952.21711287,1340652.697009075,-620943.6990984312,144416.9293806241,37.5],[-0.0003441963504368392,111320.7020576856,278.2353980772752,2485758.690035394,6070.750963243378,54821.18345352118,9540.606633304236,-2710.55326746645,1405.483844121726,22.5],[-0.0003218135878613132,111320.7020701615,0.00369383431289,823725.6402795718,0.46104986909093,2351.343141331292,1.58060784298199,8.77738589078284,0.37238884252424,7.45]];
function mapTileUrl(layer,z,x,y){
 const s=(Math.abs(x||0)+Math.abs(y||0)+z)%4;
 const q=layer==='sat'?'qt=vtile&styles=sl':'qt=tile&styles=pl';
 return 'https://maponline'+s+'.bdimg.com/tile/?'+q+'&x='+encodeURIComponent(x)+'&y='+encodeURIComponent(y)+'&z='+z+'&scaler=1&udt=20200101'
}
// 百度瓦片对负索引用 M 前缀（例如 x=-3 → M3）；中国区域用不到，保留以防拖动到边界。
function bdTileName(n){n=Math.floor(Number(n)||0);return n<0?'M'+(-n):String(n)}
function mapClampLat(v){return Math.max(-74,Math.min(74,v))}
function bdNormLng(v){v=Number(v)||0;while(v>180)v-=360;while(v<-180)v+=360;return v}
function bdLL2MC(lat,lng){
 lng=bdNormLng(lng);lat=mapClampLat(Number(lat)||0);
 let f=BD_LL2MC[5];const a=Math.abs(lat);
 for(let i=0;i<BD_LLBAND.length;i++){if(a>=BD_LLBAND[i]){f=BD_LL2MC[i];break}}
 const x=f[0]+f[1]*Math.abs(lng);const t=a/f[9];
 const y=f[2]+f[3]*t+f[4]*t*t+f[5]*t*t*t+f[6]*t*t*t*t+f[7]*t*t*t*t*t+f[8]*t*t*t*t*t*t;
 return {x:lng<0?-x:x,y:lat<0?-y:y}
}
function bdMC2LL(x,y){
 let f=BD_MC2LL[5];const ax=Math.abs(x),ay=Math.abs(y);
 for(let i=0;i<BD_MCBAND.length;i++){if(ay>=BD_MCBAND[i]){f=BD_MC2LL[i];break}}
 const lng=f[0]+f[1]*ax;const t=ay/f[9];
 const lat=f[2]+f[3]*t+f[4]*t*t+f[5]*t*t*t+f[6]*t*t*t*t+f[7]*t*t*t*t*t+f[8]*t*t*t*t*t*t;
 return {lat:y<0?-lat:lat,lng:x<0?-lng:lng}
}
function mapWorldPx(lat,lng,z){
 const m=bdLL2MC(lat,lng),res=Math.pow(2,18-z);
 return {x:m.x/res,y:-m.y/res}
}
function mapLatLngAt(px,py,z){
 const res=Math.pow(2,18-z);return bdMC2LL(px*res,-py*res)
}
// 车辆 GNSS 与官方接口返回的坐标是 GCJ-02（官方 SDKInitializer.setCoordType(CoordType.GCJ02) 交给百度 SDK 内部转 BD-09）；
// 百度瓦片/BD_LL2MC 要的是 BD-09，所以定位到地图前必须先 GCJ-02 → BD-09（约 900 米偏移）。
function gcj02ToBd09(lat,lng){
 const xpi=Math.PI*3000/180,z=Math.sqrt(lng*lng+lat*lat)+0.00002*Math.sin(lat*xpi);
 const t=Math.atan2(lat,lng)+0.000003*Math.cos(lng*xpi);
 return {lat:z*Math.sin(t)+0.006,lng:z*Math.cos(t)+0.0065}
}
function mapResetCenter(){const mv=O.mapView;mv.lat=null;mv.lng=null;O.mapDragging=false}
function mountMap(el,opts){
 opts=opts||{};
 const mv=opts.poi?{lat:null,lng:null,z:16,layer:'road'}:O.mapView;
 const target=()=>opts.poi?{latitude:opts.poi.lat,longitude:opts.poi.lng}:validLocation();
 el.classList.add('mapView');
 if(!opts.refresh)glide(el,[{opacity:.08,transform:'scale(1.045)'},{opacity:1,transform:'none'}],460);
 let W=Math.max(1,el.clientWidth||320),H=Math.max(1,el.clientHeight||180);
 const stage=mk('div','mapStage');el.append(stage);
 let pin=null;
 if(opts.vehicle){pin=iconImg(opts.vehicle,'mapPin mapCar');pin.alt='车辆位置';pin.style.display='none';el.append(pin);try{pin.style.transform='translate(-50%,-50%)'}catch(_){}}
 else if(opts.poi){pin=iconImg('stock/ic_map_poi.png','mapPin destinationPin');el.append(pin);glide(pin,[{opacity:0,marginTop:'-13px'},{opacity:1,marginTop:'2px',offset:.75},{opacity:1,marginTop:'0px'}],370,160)}
 else if(opts.pin){pin=mk('span','mapPin',opts.pin);pin.style.display='none';el.append(pin)}
 const ctl=mk('div','mapCtl');
 mv.layer='road';
 const here=btn('',()=>{mv.lat=null;mv.lng=null;draw()},'mapCtlBtn mapHereBtn');here.setAttribute('aria-label',opts.poi?'回到目的地':'回到车辆位置');here.append(iconImg(opts.poi?'stock/ic_map_person_reset.png':'stock/ic_map_vehicle_reset.webp'));
 if(!opts.noCtl){ctl.append(here);el.append(ctl)}
 const attr=mk('span','mapAttr','');el.append(attr);
 function curCenter(){
  const loc=target();let lat=mv.lat,lng=mv.lng;
  if(lat==null||lng==null){if(loc){const b=gcj02ToBd09(loc.latitude,loc.longitude);lat=b.lat;lng=b.lng}else{lat=39.9087;lng=116.3975}}
  return {lat:Number(lat),lng:Number(lng)};
 }
 function setZoom(z){const nz=Math.max(3,Math.min(19,Math.round(z||16)));if(nz===mv.z)return;mv.z=nz;draw()}
 function draw(){
  if(!el.isConnected)return;
  W=Math.max(1,el.clientWidth||320);H=Math.max(1,el.clientHeight||180);
  mv.z=Math.max(3,Math.min(19,Math.round(Number(mv.z)||16)));
  const z=mv.z,c=curCenter(),p=mapWorldPx(c.lat,c.lng,z),left=p.x-W/2,top=p.y-H/2;
  const x0=Math.floor(left/MAP_TILE),x1=Math.floor((left+W-1)/MAP_TILE),y0=Math.floor(top/MAP_TILE),y1=Math.floor((top+H-1)/MAP_TILE);
  const frag=document.createDocumentFragment();
  for(let tx=x0;tx<=x1;tx++)for(let ty=y0;ty<=y1;ty++){
   const by=-ty-1; // 屏幕行号 y 向下，百度瓦片行号向北递增
   const im=document.createElement('img');im.className='mapTile';im.alt='';im.draggable=false;im.decoding='async';im.referrerPolicy='no-referrer';
   if(!opts.refresh&&!O.mapDragging)im.onload=()=>{if(im.isConnected&&!O.mapDragging)glide(im,[{opacity:0},{opacity:1}],210)};
   im.src=mapTileUrl(mv.layer,z,bdTileName(tx),bdTileName(by));
   im.style.left=Math.round(tx*MAP_TILE-left)+'px';im.style.top=Math.round(ty*MAP_TILE-top)+'px';
   im.onerror=()=>{im.style.opacity='0';if(im.isConnected&&[...stage.children].every(t=>t.style.opacity==='0'))attr.textContent+=' · 底图加载失败'};frag.append(im)
  }
  stage.replaceChildren(frag);

  attr.textContent=mv.layer==='road'?'© 百度地图':'© 百度卫星影像';
  if(pin){
   const loc=target();
   if(loc){
    const b=gcj02ToBd09(loc.latitude,loc.longitude);
    const v=mapWorldPx(b.lat,b.lng,z),dx=v.x-p.x,dy=v.y-p.y;
    if(Math.abs(dx)<=W/2+24&&Math.abs(dy)<=H/2+30){
     pin.style.display='';pin.style.left=(W/2+dx)+'px';pin.style.top=(H/2+dy)+'px';
     if(opts.vehicle){
      const hdg=Number(data&&data.location&&data.location.heading);
      pin.style.transform='translate(-50%,-50%) rotate('+Math.round(Number.isFinite(hdg)?hdg:0)+'deg)';
      const sp=Number(data&&data.driving&&data.driving.speedKmh);
      const want=(Number.isFinite(sp)&&sp>1)?'stock/ic_map_car_driving.png':'stock/ic_map_car_nor.png';
      if(pin.getAttribute('src')!==want)pin.src=want
     }
    }
    else pin.style.display='none'
   }else pin.style.display='none'
  }
 }
 const fingers=new Map();
 let start;
 function gesture(){
  const [a,b]=fingers.values(),r=el.getBoundingClientRect();
  return {x:(a.x+(b||a).x)/2-r.left-W/2,y:(a.y+(b||a).y)/2-r.top-H/2,
    distance:b?Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)):1}
 }
 function anchor(){
  O.mapDragging=fingers.size>0;
  if(!fingers.size){start=null;return}
  const g=gesture(),c=curCenter(),p=mapWorldPx(c.lat,c.lng,mv.z);
  start={...g,z:mv.z,px:p.x+g.x,py:p.y+g.y}
 }
 el.addEventListener('pointerdown',e=>{
  if(e.target.closest('button')||e.button!==0||fingers.size>=2)return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});anchor();
  try{el.setPointerCapture(e.pointerId)}catch{}
  e.preventDefault()
 });
 el.addEventListener('pointermove',e=>{
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const g=gesture(),z=Math.min(19,Math.max(3,start.z+Math.round(Math.log2(g.distance/start.distance))));
  const scale=2**(z-start.z);
  const ll=mapLatLngAt(start.px*scale-g.x,start.py*scale-g.y,z);
  mv.z=z;mv.lat=ll.lat;mv.lng=ll.lng;draw()
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
  if(fingers.delete(e.pointerId))anchor()
 });
 el.addEventListener('dblclick',e=>{if(e.target&&e.target.closest&&e.target.closest('button'))return;setZoom(mv.z+1)});
 draw();
 if(typeof ResizeObserver!=='undefined'){try{new ResizeObserver(()=>{if(el.clientWidth!==W||el.clientHeight!==H)draw()}).observe(el)}catch(_){}}
 return {draw:draw}
}

function loadHistory(){try{const raw=localStorage.getItem(HISTORY_KEY);const arr=raw?JSON.parse(raw):[];return Array.isArray(arr)?arr.filter(x=>x&&x.name).slice(0,10):[]}catch(e){return[]}}
function persistHistory(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(O.mapHistory.slice(0,10)));dashboard.refresh()}catch(e){}}
function addHistory(poi){if(!poi||!poi.name)return;const lat=Number(poi.lat),lng=Number(poi.lng);const item={poiUid:poi.poiUid||'',name:String(poi.name),address:String(poi.address||''),lat:Number.isFinite(lat)?lat:null,lng:Number.isFinite(lng)?lng:null,time:Date.now()};O.mapHistory=O.mapHistory.filter(x=>!(x.name===item.name&&x.address===item.address));O.mapHistory.unshift(item);O.mapHistory=O.mapHistory.slice(0,10);persistHistory()}

/* ---------- 全部功能 ---------- */
function renderAllPanel(body){
 const wrap=mk('div','allPanel');
 const sections=[
  // 与首页共用功能图标。
  {title:'快捷功能',items:[
   {img:'stock/ic_poc_vehicle_control_window_open.webp',name:'车窗控制',sub:'四窗开度',open:'windowSet'},
   {img:'stock/ic_poc_vehicle_control_air_conditioner_open.webp',name:'舒适座舱',sub:'空调与座椅',open:'ac'},
   {img:'stock/ic_vehicle_owner_menu_location.webp',name:'发送导航',sub:'目的地到车',open:'nav'},
   {img:'stock/ui_location.svg',name:'车辆位置',sub:'地图与寻车',open:'location'},
   {img:'stock/ui_phone.svg',name:'钥匙管理',sub:'手机 · NFC · UWB',open:'key'},
   {img:'stock/ic_poc_vehicle_map_horn.webp',name:'远程寻车',sub:'鸣笛闪灯',open:'location'}
  ]},
  {title:'车控车设',items:[
   {img:'stock/ic_poc_vehicle_operation_menu_vehicle_state.webp',name:'车辆状态',sub:'车门 · 胎压 · 车况',open:'info'},
   {img:'stock/ui_energy.svg',name:'能量中心',sub:'续航与充电',open:'battery'},
   {img:'stock/ui_tyre.svg',name:'胎压监测',sub:'四轮胎压',open:'tyre'},
   {img:'stock/ic_vehicle_owner_menu_sentinel_mode.webp',name:'哨兵模式',sub:'驻车守护',open:'guard'},
   {img:'stock/ui_park.svg',name:'泊车助手',sub:'遥控泊入泊出',open:'park'},
   {img:'stock/ui_camera.svg',name:'远程看车',sub:'实时画面',open:'camera'}
  ]},
  {title:'用车服务',items:[
   {img:'stock/ui_trip.svg',name:'我的旅程',sub:'行程记录',open:'trips'},
   {img:'stock/ui_weather.svg',name:'天气与特效',sub:'车机天气',open:'weather'},
   {img:'stock/ic_vehicle_owner_menu_scene.png',name:'场景助手',sub:'车机联动',open:'scenes'},
   {img:'stock/ic_default_author.png',name:'车辆授权',sub:'授权蓝牙钥匙',open:'key'},
   {img:'stock/ic_map_search.webp',name:'发送导航',sub:'搜索目的地',open:'nav'},
   {img:'stock/ic_about_jidu_logo.png',name:'关于',sub:'版本与说明',open:'about'}
  ]}
 ];
 for(const sec of sections){
  const box=mk('section','allSection');box.append(mk('h3','allSectionTitle',sec.title));
  const grid=mk('div','allGrid');
  for(const it of sec.items){
   const tile=mk('button','allTile');tile.type='button';
   const ic=mk('span','allIcon');if(it.img){const im=document.createElement('img');im.src=it.img;im.alt='';ic.append(im)}else ic.textContent=it.icon||'';
   const nm=mk('strong',null,it.name);const sub=mk('small',null,it.sub);
   add(tile,ic,nm,sub);tile.onclick=()=>{try{openSheet(it.open)}catch(e){tip('暂不可用')}};grid.append(tile)
  }
  box.append(grid);wrap.append(box)
 }
 wrap.append(mk('p','keyNote','部分能力需登录并刷新车况；远程车控请先确认车辆和周边环境。'));
 body.replaceChildren(wrap)
}

/* ---------- 钥匙管理 ---------- */
function keyTabLabel(){
 if(O.tab==='nfc')return 'NFC卡片';if(O.tab==='uwb')return 'UWB智能钥匙';return '手机钥匙'
}
function keyTabSwitch(tab){
 const changed=O.tab!==tab;
 O.tab=tab;O.keyMsg='';O.keyError='';O.keyPending=null;renderKeyIfOpen();
 if(changed)for(const card of $('content').querySelectorAll('.keyCard'))
  glide(card,[{opacity:.1,transform:'translateY(10px)'},{opacity:1,transform:'none'}],280)
}
function featureTitle(name,tag){
 const head=mk('div','keyHero');
 head.append(mk('h2',null,name),mk('span','keyHeroTag','/'+tag),mk('i','keyHeroSq q1'),mk('i','keyHeroSq q2'));
 return head
}
function keyBackBtn(cls){const b=btn('',()=>{exitPanel()},cls);b.type='button';b.setAttribute('aria-label','返回');const bi=iconImg('stock/ic_appbar_back.png');bi.style.display='block';bi.style.width='26px';bi.style.height='26px';bi.style.objectFit='contain';b.append(bi);return b}
function renderOfficialKey(body){
 if(!body)body=$('content');
 body.replaceChildren();
 const raw=(typeof bleKey!=='undefined'&&bleKey)||{},k=(raw.vid===S.vid||!raw.vid)?raw:{};
 const car=S.logged&&S.cars?S.cars.find(c=>c.id===S.vid):null;
 const allowed=car&&car.digitalKeyAllowed;
 const wrap=mk('div','keyPanel keyOfficial');body.append(wrap);
 const top=mk('div','keyTop');top.append(keyBackBtn('keyBack'));wrap.append(top);
 wrap.append(featureTitle('钥匙管理','KEY'));
 const tabs=mk('div','keyTabs');
 for(const [id,label] of [['bt','手机钥匙'],['nfc','NFC卡片'],['uwb','UWB智能钥匙']]){
  const b=mk('button');b.type='button';b.append(mk('span',null,label));b.classList.toggle('on',O.tab===id);b.onclick=()=>keyTabSwitch(id);tabs.append(b)
 }
 wrap.append(tabs);
 if(O.keyMsg)wrap.append(mk('p',O.keyMsg,'keyMsg'));
 if(O.keyError)wrap.append(mk('p',O.keyError,'keyErr'));
 if(O.keyPending){
  const p=O.keyPending,box=mk('dialog','keyPending');
  box.setAttribute('aria-label','钥匙操作确认');
  box.oncancel=()=>{O.keyPending=null;renderKeyIfOpen()};
  box.append(mk('strong',null,p.op==='delete'?'删除钥匙':'撤销授权'),mk('p',null,p.text));
  const row=mk('div','keyActions');
  row.append(btn('确认',()=>{const x=O.keyPending;O.keyPending=null;doKeyAction(x.op,x.keyId,x.category,x.label)},'keyBtn danger small'));
  row.append(btn('取消',()=>{O.keyPending=null;renderKeyIfOpen()},'keyBtn small'));
  box.append(row);wrap.append(box);box.showModal()
 }
 if(O.keyLoading&&!O.keyList)wrap.append(mk('p','正在读取云端钥匙列表…','keyNote'));
 if(O.keyError&&!O.keyList)wrap.append(btn('重试读取钥匙列表',()=>requestKeyList(),'keyBtn small'));
 if(!S.logged||!S.vid)wrap.append(mk('p','请先登录并选择车辆，再读取云端钥匙列表。','keyNote'));
 if(O.tab==='bt')renderKeyBluetooth(wrap,k,car,allowed);
 else if(O.tab==='nfc')renderKeyNfc(wrap);
 else renderKeyUwb(wrap);
 const foot=mk('div','keyActions keyFoot');foot.append(btn('刷新钥匙列表',()=>{O.keyMsg='';O.keyError='';requestKeyList()},'keyBtn small'));
 if(O.keyLoading)foot.lastChild.disabled=true;
 wrap.append(foot);
}
function keyIcon(src,fallback){
 const s=mk('span','keyItemIcon');const im=document.createElement('img');im.src=src;im.alt='';im.onerror=()=>{im.remove();s.textContent=fallback||''};s.append(im);return s;
}
function keySwitchRow(label,sub,on,onClick,disabled,aria){
 const r=mk('div','keySwitchRow');const t=mk('div');t.append(mk('strong',null,label));if(sub)t.append(mk('small',null,sub));
 r.append(t,switchButton(on,onClick,disabled,aria||label));return r
}
function renderKeyBluetooth(wrap,k,car,allowed){
 let status='未配置',cls='off';
 if(k.hasKey){
  if(k.valid===false){status='钥匙无效';cls='warn'}
  else if(k.enable===false){status='已禁用';cls='off'}
  else if(k.authed){status='已认证';cls='on'}
  else if(k.isActive){status='已激活';cls='on'}
  else{status='待激活';cls='warn'}
 }
 const hero=mk('div','keyCard keyHeroCard');const txt=mk('div','keyHeroText');
 txt.append(mk('strong',null,car?car.name:'本机手机钥匙'),mk('small',null,'蓝牙钥匙'));
 let heroBtn=null;
 if(S.logged&&S.vid){
  if(!k.hasKey){
   if(allowed!==false){heroBtn=btn('立即激活',()=>{O.keyMsg='正在申请蓝牙钥匙…';renderKeyIfOpen();callPhone('bleKeyAction','activate')},'keyBtn primary keyHeroBtn');heroBtn.disabled=!S.vid}
  }else if(k.valid!==false&&k.enable!==false&&!k.authed&&!k.connected&&!k.scanning&&!k.connecting){
   heroBtn=btn(k.isActive===false?'立即激活':'连接车辆',()=>callPhone('bleKeyAction',k.isActive===false?'activate':'connect'),'keyBtn primary keyHeroBtn');heroBtn.disabled=!S.vid
  }
 }
 if(heroBtn)txt.append(heroBtn);
 const stt=mk('span','keyState'+(cls==='on'?' on':(cls==='warn'?' warn':'')));stt.append(mk('span','keyDot'),mk('span',null,status));
 hero.append(txt,iconImg('stock/ic_key_list_phone.webp','keyHeroArt'));
 wrap.append(hero);
 if(status!=='未配置')txt.append(stt);
 const card=mk('div','keyCard keyDetailCard');
 const row=(label,value)=>{const r=mk('div','keyRow');r.append(mk('span',null,label),mk('b',null,value));card.append(r);return r};
 row('当前车辆',car?car.name:'尚未选择');
 row('手机蓝牙钥匙',k.hasKey?(k.valid===false?'本机钥匙无效':(k.isActive||k.authed)?'已开通':'待连接'):'本机未配置');
 row('蓝牙连接',k.authed?'已认证 · 自动连接':k.connected?'已连接，等待认证':k.scanning?'正在扫描车辆蓝牙…':k.connecting?'正在连接车辆…':'未连接');
 row('车辆蓝牙名',k.bluetoothName||'—');
 row('手机蓝牙',k.bluetoothOn===true?'已开启':k.bluetoothOn===false?'未开启 / 不可用':'待读取');
 row('账号数字钥匙权限',allowed===true?'已授权':allowed===false?'未授权':'待确认');
 if(k.message)card.append(mk('p',k.message,'keyNote'));
 const sw=switchButton(k.hasKey&&k.enable!==false,()=>{
  if(!k.hasKey)return;O.keyMsg=k.enable===false?'正在启用手机蓝牙钥匙…':'正在禁用手机蓝牙钥匙…';renderKeyIfOpen();
  if(!callPhone('bleKeyAction',k.enable===false?'enable':'disable')){O.keyMsg='';O.keyError='当前版本不支持该操作';renderKeyIfOpen()}
 },!k.hasKey||!S.logged||!S.vid,'手机蓝牙钥匙开关');
 card.append(keySwitchRow('手机蓝牙钥匙开关','',k.hasKey&&k.enable!==false,sw.onclick,!k.hasKey||!S.logged||!S.vid,'手机蓝牙钥匙开关'));
 wrap.append(card);
 if(!S.logged||!S.vid){wrap.append(mk('p','请先登录并选择车辆。','keyNote'));return}
 if(k.hasKey){
  if(k.connected||k.authed){const actions=mk('div','keyActions keyWide');actions.append(btn('暂停自动连接',()=>callPhone('bleKeyAction','disconnect'),'keyBtn outline'));wrap.append(actions)}
  const more=mk('div','keyActions keyMore');
  more.append(btn('刷新云端钥匙',()=>{O.keyMsg='正在刷新云端钥匙…';renderKeyIfOpen();callPhone('bleKeyAction','refresh')},'keyBtn small'));
  more.append(btn('清除本机蓝牙钥匙',()=>{O.keyMsg='正在清除本机蓝牙钥匙…';renderKeyIfOpen();callPhone('bleKeyAction','forget')},'keyBtn small'));
  wrap.append(more);
 }
 if(allowed===false)wrap.append(mk('p','当前账号没有数字钥匙权限，暂时不能开通蓝牙钥匙。','keyNote'));
 // 授权蓝牙钥匙
 const list=(O.keyList&&Array.isArray(O.keyList.authedUserKeys))?O.keyList.authedUserKeys:[];
 wrap.append(mk('div','keySubhead','授权蓝牙钥匙'));
 if(!O.keyList&&O.keyLoading)wrap.append(mk('p','正在读取授权列表…','keyNote'));
 else if(!list.length)wrap.append(mk('p','暂无授权蓝牙钥匙。','keyNote'));
 else for(const a of list){
  const item=mk('div','keyItem');const h=mk('div','keyItemHead');
  const nm=mk('div','keyItemName');nm.append(keyIcon('stock/ic_default_author.png','👤'));
  const t=mk('div');t.append(mk('strong',null,a.keyNickName||a.nick||'授权用户'));t.append(mk('small',null,a.nick&&a.keyNickName&&a.nick!==a.keyNickName?a.nick:(a.isPaired?'已配对':'已授权用户')));
  nm.append(t);h.append(nm,pill(a.isPaired?'已配对':'已授权',a.isPaired?'on':''));
  item.append(h);
  const act=mk('div','keyItemActions');
  if(a.validTimeTo)act.append(mk('span','keyNote','有效期至 '+expireText(a.validTimeTo)));
  act.append(btn('撤销授权',()=>{O.keyPending={op:'revoke',keyId:a.userId||a.receiveUserId||'',category:0,label:a.keyNickName||a.nick||'该用户',text:'撤销授权后，该账号将无法控制车辆。确认撤销「'+(a.keyNickName||a.nick||'该用户')+'」的授权吗？'};renderKeyIfOpen()},'keyBtn danger small'));
  item.append(act);wrap.append(item)
 }
}
function renderKeyNfc(wrap){
 const arr=(O.keyList&&Array.isArray(O.keyList.nfc))?O.keyList.nfc:[];
 if(!O.keyList&&O.keyLoading){wrap.append(mk('p','正在读取云端钥匙列表…','keyNote'));return}
 if(!arr.length)wrap.append(mk('p','还没有 NFC 卡片钥匙。点击下方「添加 NFC 钥匙」，把卡片贴近手机 NFC 感应区，并保持车辆网络连接。','keyNote'));
 for(const k of arr){
  const on=isEnabled(k.status);const item=mk('div','keyItem keyDeviceCard');
  const topRow=mk('div','keyDeviceTop');const info=mk('div','keyDeviceInfo');
  info.append(mk('strong',null,k.keyName||k.nick||'NFC 卡片钥匙'));
  if(k.keySn)info.append(mk('small','keyDeviceSn',k.keySn));
  const stt=mk('span','keyState'+(on?' on':''));stt.append(mk('span','keyDot'),mk('span',null,on?'已开启':'已关闭'));info.append(stt);
  topRow.append(info,iconImg('stock/ic_keylist_default_nfc.webp','keyDeviceArt'));
  item.append(topRow);
  const sw=switchButton(on,()=>doKeyAction(on?'disable':'enable',k.keyId,1,on?'禁用':'启用'),O.keyActing,'NFC 卡片钥匙开关');
  item.append(keySwitchRow('NFC卡片钥匙开关','关闭后可停用功能',on,sw.onclick,O.keyActing,'NFC 卡片钥匙开关'));
  const act=mk('div','keyItemActions');
  if(!on)act.append(btn('激活',()=>doKeyAction('activate',k.keyId,1),'keyBtn primary small'));
  act.append(btn('删除',()=>{O.keyPending={op:'delete',keyId:k.keyId,category:1,label:k.keyName||'NFC 卡片',text:'确认删除「'+(k.keyName||'NFC 卡片钥匙')+'」吗？删除后需要重新学习。'};renderKeyIfOpen()},'keyBtn danger small'));
  item.append(act);wrap.append(item)
 }
 const act=mk('div','keyActions keyWide');
 act.append(btn(O.keyActing?'正在处理…':'添加 NFC 钥匙',()=>doKeyAction('nfcStart','',1),'keyBtn outline'));
 act.lastChild.disabled=!!O.keyActing||!S.logged||!S.vid;
 wrap.append(act);
}
function renderKeyUwb(wrap){
 const arr=(O.keyList&&Array.isArray(O.keyList.keyfob))?O.keyList.keyfob:(O.keyList&&Array.isArray(O.keyList.keyFob))?O.keyList.keyFob:[];
 if(!O.keyList&&O.keyLoading){wrap.append(mk('p','正在读取云端钥匙列表…','keyNote'));return}
 if(!arr.length)wrap.append(mk('p','还没有 UWB 智能钥匙。点击下方「添加 UWB 钥匙」，将钥匙靠近手机完成 BLE 配对学习。','keyNote'));
 for(const k of arr){
  const on=isEnabled(k.status);const item=mk('div','keyItem keyDeviceCard');
  const topRow=mk('div','keyDeviceTop');const info=mk('div','keyDeviceInfo');
  info.append(mk('strong',null,k.keyNickName||k.nick||'UWB 智能钥匙'));
  if(k.keySn)info.append(mk('small','keyDeviceSn',k.keySn));
  const stt=mk('span','keyState'+(on?' on':(k.toUpgrade?' warn':'')));stt.append(mk('span','keyDot'),mk('span',null,on?(k.toUpgrade?'可升级':'已开启'):'已关闭'));info.append(stt);
  topRow.append(info,iconImg('stock/ic_default_uwb.webp','keyDeviceArt'));
  item.append(topRow);
  const sw=switchButton(on,()=>doKeyAction(on?'disable':'enable',k.keyId,2,on?'禁用':'启用'),O.keyActing,'UWB 智能钥匙开关');
  item.append(keySwitchRow('UWB智能钥匙开关','关闭后可停用功能',on,sw.onclick,O.keyActing,'UWB 智能钥匙开关'));
  const q=btn('',()=>startFobCharge(k),'keyBtn keyFobRow');
  const qt=mk('div','keyFobText');qt.append(mk('strong',null,'查询电量'),mk('small',null,'点击查看电量状态是否正常'));
  q.append(qt,iconImg('stock/ic_key_list_item_right_arrow.webp','keyFobArrow'));
  item.append(q);
  const ver=mk('div','keyVersionRow');ver.append(mk('strong',null,'版本号：'+(k.softwareVersion||'未知')),mk('small',null,k.toUpgrade?'有新版本，建议升级':'当前已是最新UWB钥匙软件版本'));item.append(ver);
  const act=mk('div','keyItemActions');
  if(!on)act.append(btn('激活',()=>doKeyAction('activate',k.keyId,2),'keyBtn primary small'));
  act.append(btn('删除',()=>{O.keyPending={op:'delete',keyId:k.keyId,category:2,label:k.keyNickName||'UWB 智能钥匙',text:'确认删除「'+(k.keyNickName||'UWB 智能钥匙')+'」吗？删除后需要重新学习。'};renderKeyIfOpen()},'keyBtn danger small'));
  item.append(act);
  const c=O.charge;
  if(c&&c.keyId===k.keyId){
   const box=mk('div','keyCharge'+(c.loading?'':c.ok&&c.normal?' ok':c.ok?' low':' err'));
   if(c.loading){
    box.append(mk('span',null,'正在搜索 UWB 钥匙广播读取电量，请将钥匙靠近手机…'));
    box.append(btn('取消',()=>{if(O.chargeTimer){clearTimeout(O.chargeTimer);O.chargeTimer=null}O.charge=null;callPhone('fobChargeCancel');renderKeyIfOpen()},'keyBtn small'))
   }else if(c.ok){
    box.append(mk('b',null,c.normal?'电量正常':'电量低'));
    box.append(mk('span',null,(c.normal?'钥匙电量正常，请放心使用':'钥匙电量低，请及时更换电池')+(c.at?' · 更新于 '+time(c.at):'')))
   }else{
    box.append(mk('span',null,c.msg||'查询电量失败'));
    box.append(btn('重试',()=>startFobCharge(k),'keyBtn small'))
   }
   item.append(box)
  }
  wrap.append(item)
 }
 const st=O.study;
 if(st){
  const active=['scan','connect','pairing','cloud','write','report'].includes(st.state);
  const box=mk('div','keyStudy'+(st.state==='done'?' ok':(st.state==='failed'?' err':'')));
  box.append(mk('strong',null,st.state==='done'?'UWB 钥匙添加成功':st.state==='failed'?'UWB 钥匙添加失败':st.state==='cancelled'?'已取消添加':'正在添加 UWB 钥匙'));
  if(st.msg)box.append(mk('span',null,st.msg));
  const row=mk('div','keyActions');
  if(active)row.append(btn('取消添加',()=>{O.study={state:'cancelled',msg:'已取消添加'};callPhone('fobStudyCancel');renderKeyIfOpen()},'keyBtn small'));
  else if(st.state==='failed'||st.state==='cancelled'){row.append(btn('重新添加',()=>startFobStudy(),'keyBtn primary small'));row.append(btn('关闭',()=>{O.study=null;renderKeyIfOpen()},'keyBtn small'))}
  else if(st.state==='done')row.append(btn('关闭',()=>{O.study=null;renderKeyIfOpen()},'keyBtn small'));
  if(row.children.length)box.append(row);
  wrap.append(box)
 }
 const act=mk('div','keyActions keyWide');
 const busy=O.study&&['scan','connect','pairing','cloud','write','report'].includes(O.study.state);
 const addBtn=btn(busy?'正在添加…':'添加 UWB 钥匙',()=>startFobStudy(),'keyBtn primary');addBtn.disabled=!!busy||!S.logged||!S.vid;act.append(addBtn);wrap.append(act);
}
function startFobCharge(k){
 if(O.study&&['scan','connect','pairing','cloud','write','report'].includes(O.study.state))return tip('正在添加 UWB 钥匙，请稍候再查询电量');
 if(!k||!k.keyId)return tip('缺少钥匙标识');
 if(O.charge&&O.charge.loading&&O.charge.keyId===k.keyId)return;
 if(O.chargeTimer){clearTimeout(O.chargeTimer);O.chargeTimer=null}
 O.charge={keyId:k.keyId,loading:true};renderKeyIfOpen();
 const uuid=(O.keyList&&(O.keyList.uuId||O.keyList.defaultUuId))||'';
 if(!callPhone('fobCharge',k.keyId,k.keySn||'',uuid)){
  O.charge={keyId:k.keyId,loading:false,ok:false,msg:'当前版本不支持查询 UWB 钥匙电量'};renderKeyIfOpen();return
 }
 O.chargeTimer=setTimeout(()=>{O.chargeTimer=null;if(O.charge&&O.charge.loading&&O.charge.keyId===k.keyId){O.charge={keyId:k.keyId,loading:false,ok:false,msg:'查询超时，请靠近钥匙后重试'};renderKeyIfOpen()}},36000)
}
function startFobStudy(){
 if(O.charge&&O.charge.loading)return tip('正在查询 UWB 钥匙电量，请稍候再添加');
 if(O.study&&['scan','connect','pairing','cloud','write','report'].includes(O.study.state))return;
 if(!S.logged||!S.vid)return tip('请先登录并选择车辆');
 const list=O.keyList||{};
 if(!list.uuId&&!list.defaultUuId)return tip('钥匙列表缺少 UWB 广播信息，请先刷新钥匙列表');
 if(!callPhone('fobStudyStart')){O.study={state:'failed',msg:'当前版本不支持添加 UWB 钥匙'};renderKeyIfOpen();return}
 O.study={state:'scan',msg:'正在搜索附近的 UWB 钥匙，请将钥匙靠近手机…',startedAt:Date.now()};renderKeyIfOpen()
}
function doKeyAction(op,keyId,category,label){
 if(O.keyActing)return;O.keyActing=true;O.keyError='';O.keyMsg='';
 if(op==='nfcStart')O.keyMsg='正在提交 NFC 学习请求…';
 else if(op==='delete')O.keyMsg='正在删除钥匙…';
 else if(op==='revoke')O.keyMsg='正在撤销授权…';
 else if(op==='activate')O.keyMsg='正在提交激活请求…';
 else if(op==='enable')O.keyMsg='正在启用钥匙…';
 else if(op==='disable')O.keyMsg='正在禁用钥匙…';
 else O.keyMsg='正在处理…';
 renderKeyIfOpen();
 if(!callPhone('officialKeyAction',op,keyId||'',Number(category)||0)){O.keyActing=false;O.keyError='当前版本不支持该操作';renderKeyIfOpen()}
}
function requestKeyList(silent){
 if(!S.logged||!S.vid){if(!silent){O.keyError='请先登录并选择车辆';renderKeyIfOpen()}return}
 if(!silent){O.keyLoading=true;O.keyError='';renderKeyIfOpen()}
 if(!callPhone('officialKeyList')){O.keyLoading=false;if(!silent){O.keyError='当前版本不支持读取云端钥匙列表';renderKeyIfOpen()}}
}
function stopNfcPoll(){if(O.nfcTimer){clearInterval(O.nfcTimer);O.nfcTimer=null}O.nfcPoll=null}
function startNfcPoll(){
 stopNfcPoll();
 const arr=(O.keyList&&Array.isArray(O.keyList.nfc))?O.keyList.nfc:[];
 const before=new Set(arr.map(k=>k.keyId));const beforeOn=new Set(arr.filter(k=>isEnabled(k.status)).map(k=>k.keyId));
 O.nfcPoll={start:Date.now(),before:before,beforeOn:beforeOn};
 O.nfcTimer=setInterval(()=>{
  if(!O.nfcPoll){stopNfcPoll();return}
  if(Date.now()-O.nfcPoll.start>30000){stopNfcPoll();O.keyMsg='NFC 学习等待超时，请确认卡片位置后重试';renderKeyIfOpen();return}
  requestKeyList(true)
 },1600)
}
function checkNfcPoll(){
 if(!O.nfcPoll||!O.keyList)return;
 const arr=Array.isArray(O.keyList.nfc)?O.keyList.nfc:[];
 const fresh=arr.find(k=>!O.nfcPoll.before.has(k.keyId));
 const activated=arr.find(k=>isEnabled(k.status)&&!O.nfcPoll.beforeOn.has(k.keyId));
 if(fresh||activated){
  stopNfcPoll();O.keyMsg=fresh?('NFC 钥匙「'+(fresh.keyName||fresh.nick||'卡片')+'」已添加'+(isEnabled(fresh.status)?'并启用':'，请点击激活')):'NFC 钥匙已激活';
  renderKeyIfOpen()
 }
}

/* ---------- 发送导航 ---------- */
function readHistoryFromStorage(){O.mapHistory=loadHistory()}
function renderOfficialNav(body){
 if(!body)body=$('content');body.replaceChildren();
 const wrap=mk('div','navPanel');wrap.classList.toggle('searching',O.mapResults!==null||O.mapLoading);
 const bar=mk('div','navSearch');
 const input=document.createElement('input');input.type='search';input.placeholder='请输入目的地，发送到车';input.maxLength=120;input.autocomplete='off';input.value=O.mapQuery;input.setAttribute('aria-label','目的地');
 input.onfocus=()=>wrap.classList.add('searching');input.oninput=()=>{O.mapQuery=input.value};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();doMapSearch()}};
 const go=btn(O.mapLoading?'搜索中…':'搜索',doMapSearch,'');go.disabled=!!O.mapLoading;bar.append(input,go);const top=mk('div','navTop');top.append(keyBackBtn('navBack'),bar);wrap.append(top,featureTitle('发送导航','NAV'));
 const map=mk('div','navMap');const label=mk('div','navMapLabel');label.append(mk('b',null,'地图'),mk('span',null,validLocation()?'车辆位置 · 拖动地图查看周边':'尚未取得车辆位置，当前为默认视角'));map.append(label);wrap.append(map);
 if(O.mapMsg)wrap.append(mk('p',O.mapMsg,'navMsg'));
 if(O.mapError)wrap.append(mk('p',O.mapError,'keyErr'));
 if(O.mapLoading)wrap.append(mk('p','正在搜索目的地…','navHint'));
 if(O.mapResults!==null){
  if(!O.mapResults.length)wrap.append(mk('div','navEmpty',O.mapError?'没有可显示的结果。':'没有找到目的地，试试输入更完整的地标或地址。'));
  else{
   const list=mk('div','navResults');
   for(const p of O.mapResults){
    const name=p.name||'目的地',addr=p.address||'',loc=p.loc||{},lat=Number(loc.lat),lng=Number(loc.lng);
    const item=mk('div','navResult');const main=mk('div','navResultMain');
    const nm=mk('div','navResultName');nm.append(mk('strong',null,name));if(addr)nm.append(mk('small',null,addr));
    item.append(iconImg('stock/ic_item_loc_from_local.webp','navClock'));
    main.append(nm);const d=distText(p.distance);if(d)main.append(mk('span','navResultDist',d));
    const send=btn('',()=>sendPoi({poiUid:p.poiUid||'',name:name,address:addr,lat:Number.isFinite(lat)?lat:null,lng:Number.isFinite(lng)?lng:null}),'keyBtn primary small navCarSend');send.title='发送到车';send.setAttribute('aria-label','发送到车');send.append(iconImg('stock/ic_item_vehicle.webp','navCarArt'),mk('i',null,'发送到车'));send.disabled=!!O.mapSending||!S.logged||!S.vid;
    bindDestination(main,{...p,name,address:addr,lat:loc.lat,lng:loc.lng});item.append(main,send);list.append(item)
   }
   wrap.append(list)
  }
 }
 wrap.append(mk('p','发送到车只把目的地交给云端，不会直接操控车辆；导航按钮会打开本机第三方地图。','navHint'));
 const saved=mk('section','navSaved');let manage=false;
 function paintSaved(){
  const points=dashboard.favorites();
  saved.replaceChildren();
  const head=mk('div','savedHead');
  head.append(mk('strong',null,'我的收藏'));
  if(points.length)head.append(btn(manage?'完成':'管理收藏',()=>{manage=!manage;paintSaved()},'savedEdit'));
  else head.append(mk('span',null,'点开搜索结果即可收藏'));
  saved.append(head);
  points.forEach((p,i)=>{
   const row=mk('div','savedRow'),place=mk('div','navResultMain');
   place.append(mk('strong',null,p.name),mk('small',null,p.address||''));
   row.append(place);
   if(manage){
    if(i)row.append(btn('置顶',()=>{
     points.splice(i,1);points.unshift(p);dashboard.saveFavorites(points);paintSaved()
    },'savedEdit'));
    row.append(btn('移除',()=>{
     points.splice(i,1);dashboard.saveFavorites(points);if(!points.length)manage=false;paintSaved()
    },'savedRemove'))
   }else{
    bindDestination(place,p);
    const send=btn('',()=>sendPoi(p),'navCarSend');
    send.append(iconImg('stock/ic_item_vehicle.webp','navCarArt'),mk('i',null,'发送到车'));
    send.disabled=!!O.mapSending||!S.logged||!S.vid;row.append(send)
   }
   saved.append(row)
  })
 }
 paintSaved();wrap.append(saved);
 // 搜索历史
 const ht=mk('div','navHistoryTitle');ht.append(mk('span',null,'搜索历史'));
 if(O.mapHistory.length)ht.append(btn('清空搜索历史',()=>{O.mapHistory=[];persistHistory();renderNavIfOpen()},'navClearHistory'));
 
 if(!O.mapHistory.length){if(O.mapResults===null&&!O.mapLoading)wrap.append(mk('div','navEmpty','暂无历史记录'))}
 else for(const h of O.mapHistory){
  const item=mk('div','navResult');const main=mk('div','navResultMain');
  const nm=mk('div','navResultName');nm.append(mk('strong',null,h.name||'目的地'));if(h.address)nm.append(mk('small',null,h.address));
  item.append(iconImg('stock/ic_item_loc_from_local.webp','navClock'));
  main.append(nm);
  const send=btn('',()=>sendPoi(h),'keyBtn primary small navCarSend');send.title='发送到车';send.setAttribute('aria-label','发送到车');send.append(iconImg('stock/ic_item_vehicle.webp','navCarArt'),mk('i',null,'发送到车'));send.disabled=!!O.mapSending||!S.logged||!S.vid;
  bindDestination(main,h);item.append(main,send);wrap.append(item)
 }
 wrap.append(ht);
 if(!S.logged||!S.vid)wrap.append(mk('p','登录并刷新车况后可发送到车；搜索仍可使用。','navHint'));
 body.append(wrap);if(!wrap.classList.contains('searching'))mountMap(map,{vehicle:'stock/ic_map_car_nor.png',noCtl:true})
}
// 查看位置与发送分开，缺失坐标的记录仍沿用原发送入口。
function bindDestination(row,p){
 if(p.lat==null||p.lng==null||p.lat===''||p.lng==='')return;
 const lat=Number(p.lat),lng=Number(p.lng);
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||(!lat&&!lng))return;
 row.tabIndex=0;row.setAttribute('role','button');
 row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};
 row.onclick=()=>{
  const wrap=mk('div','destinationView'),map=mk('div','destinationMap'),card=mk('section','destinationCard');
  const back=keyBackBtn('navBack');back.onclick=()=>{
   if(wrap.dataset.closing)return;
   wrap.dataset.closing='1';wrap.inert=true;
   const done=()=>{if(wrap.isConnected&&panel==='nav')renderNavIfOpen()};
   const anim=glide(wrap,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px)'}],185);
   if(anim)anim.onfinish=done;else done()
  };
  const search=btn(p.name,back.onclick,'destinationQuery'),top=mk('div','navTop');
  const star=btn('',()=>{dashboard.favorite(p);updateStar()},'favStar');
  function updateStar(){const chosen=dashboard.isFavorite(p);star.textContent=chosen?'已收藏':'收藏';star.setAttribute('aria-pressed',chosen)}
  updateStar();top.append(back,search,star);
  const label=mk('div','locKicker');label.append(mk('span',null,'目的地位置'),iconImg('stock/ic_map_txt_destination.webp','locKickerArt'));
  const actions=mk('div','destinationActions');
  const send=btn('发送到车',()=>sendPoi(p),'sendDestination');send.disabled=O.mapSending||!S.logged||!S.vid;
  actions.append(btn('导航',()=>callPhone('openRoute',lat,lng,p.name)),send);
  card.append(label,mk('h3',null,p.name),mk('p',null,[distText(p.distance),p.address].filter(Boolean).join('  |  ')),actions);
  wrap.append(top,map,card);$('content').replaceChildren(wrap);wrap.closest('.sheet').scrollTop=0;
  mountMap(map,{poi:{lat,lng}});
  glide(top,[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],245);
  glide(card,[{opacity:0,transform:'translateY(32px)'},{opacity:1,transform:'none'}],375,80)
 }
}
function doMapSearch(){
 const q=String(O.mapQuery||'').trim();if(!q)return tip('请输入目的地');
 if(O.mapLoading)return;O.mapLoading=true;O.mapError='';O.mapMsg='';O.mapResults=null;renderNavIfOpen();
 const loc=validLocation();const lat=loc?loc.latitude:0,lng=loc?loc.longitude:0;
 if(!callPhone('officialMapSearch',q,lat,lng)){O.mapLoading=false;O.mapError='当前版本不支持地图搜索';renderNavIfOpen()}
}
function sendPoi(poi){
 if(O.mapSending)return;if(!S.logged||!S.vid)return tip('请先登录并刷新车况');
 O.mapSending=true;O.mapError='';O.mapMsg='正在发送「'+(poi.name||'目的地')+'」到车…';O.mapLastSent={poiUid:poi.poiUid||'',name:poi.name||'目的地',address:poi.address||'',lat:poi.lat==null?null:Number(poi.lat),lng:poi.lng==null?null:Number(poi.lng)};renderNavIfOpen();
 if(!callPhone('officialSendToCar',poi.poiUid||'',poi.name||'',poi.address||'',Number(poi.lat)||0,Number(poi.lng)||0)){O.mapSending=false;O.mapError='当前版本不支持发送到车';renderNavIfOpen()}
}
function extractPois(data){
 try{
  const r=(data&&data.result)||{};
  if(r.area&&Array.isArray(r.area.pois))return r.area.pois;
  if(Array.isArray(r.pois))return r.pois;
  if(Array.isArray(data&&data.pois))return data.pois;
  if(Array.isArray(data&&data.list))return data.list;
  if(r.resultType==='area'&&Array.isArray(r.areaList))return r.areaList;
  return []
 }catch(e){return[]}
}

/* ---------- 车辆位置 / 寻车 / 停车照片 ---------- */
function openOfficialLocation(body){
 if(!body)body=$('content');
 mapResetCenter();O.mapView.z=16;
 O.photoError='';O.photoMsg='';O.locMsg='';O.editingSpace=false;O.spaceDraft='';
 O.privacyError='';O.privacyMsg='';O.photoLoading=true;O.privacyLoading=true;
 renderOfficialLocation(body);
 if(!callPhone('officialParkingPhoto')){O.photoLoading=false;O.photoError='当前版本不支持读取停车照片'}
 if(!callPhone('officialPrivacyRead')){O.privacyLoading=false;O.privacyError='当前版本不支持读取位置隐私设置'}
 renderLocIfOpen()
}
function renderOfficialLocation(body){
 if(document.querySelector('.photoViewer[open]'))return;
 if(!body)body=$('content');
 const updating=!!body.querySelector('.locMap');
 body.replaceChildren();
 const wrap=mk('div','locPanel');const loc=validLocation();
 const topBar=mk('div','locTopBar');topBar.append(keyBackBtn('locBack'));wrap.append(topBar,featureTitle('车辆位置','LOCATION'));
 const map=mk('div','locMap');const top=mk('div','locMapTop');
 const chip=mk('div','locMapChip');chip.append(mk('b',null,'车辆位置'),mk('span',null,loc?coordText(loc.latitude,loc.longitude):'等待车辆上报位置'));
 const refresh=btn('',()=>{if(!callPhone('refresh'))tip('无法刷新车况')},'locRefresh');refresh.setAttribute('aria-label','刷新车况');refresh.title='刷新车况';refresh.append(iconImg('stock/ic_carport_number_update.webp'));
 top.append(chip,refresh);map.append(top);wrap.append(map);
 const gk=loc?(loc.latitude.toFixed(4)+','+loc.longitude.toFixed(4)):'';
 if(loc&&(!O.geo||O.geo.key!==gk)&&callPhone('officialGeocode',loc.latitude,loc.longitude))O.geo={key:gk,loading:true,title:'',detail:''};
 const geo=O.geo&&O.geo.key===gk?O.geo:null;
 const card=mk('div','locCard');
 const cardTop=mk('div','locCardTop');const kicker=mk('div','locKicker');kicker.append(mk('span',null,'车辆位置'),iconImg('stock/ic_map_txt_vehicle.webp','locKickerArt'));cardTop.append(kicker);card.append(cardTop);
 const headRow=mk('div','locHeadRow');const headTxt=mk('div','locHeadText');
 if(loc){
  headTxt.append(mk('h3','locTitle',(geo&&geo.title)||'车辆位置'));
  const sub=mk('p','locSub');
  if(geo&&geo.loading)sub.textContent='正在获取地址…';
  else if(geo&&geo.ok&&geo.detail)sub.textContent=geo.detail;
  else sub.textContent='坐标 '+coordText(loc.latitude,loc.longitude)+' · 最近一次车况上报';
  if(geo&&geo.ok&&geo.detail)sub.title='坐标 '+coordText(loc.latitude,loc.longitude);
  headTxt.append(sub)
 }else{
  headTxt.append(mk('h3','locTitle','尚未取得车辆位置'),mk('p','locSub','请先刷新车况，或确认位置隐私开关已开启。'))
 }
 headRow.append(headTxt);
 const quicks=mk('div','locQuicks');
 const navQ=mk('button','locQuick');navQ.type='button';navQ.setAttribute('aria-label','导航到车');navQ.append(iconImg('stock/ic_map_navi.webp'),mk('span',null,'导航到车'));
 navQ.disabled=!loc;navQ.onclick=()=>{if(!loc)return tip('尚未取得车辆位置');callPhone('openRoute',loc.latitude,loc.longitude,'车辆位置')};
 const hornQ=mk('button','locQuick');hornQ.type='button';hornQ.setAttribute('aria-label','寻车');hornQ.append(iconImg('stock/ic_poc_vehicle_map_horn.webp'),mk('span',null,'寻车'));
 hornQ.disabled=!(S.logged&&S.vid);hornQ.onclick=()=>{if(!S.logged||!S.vid)return tip('请先登录并选择车辆');if(!read)return tip('请先刷新车况');if(busy)return tip('请等待当前操作完成');if(!callPhone('findCar',1))tip('当前版本不支持寻车')};
 quicks.append(navQ,hornQ);headRow.append(quicks);card.append(headRow);wrap.append(card);
 // 寻车
 const findBox=mk('section','locSection');findBox.append(mk('div','locSectionTitle',null));
 findBox.firstChild.append(mk('span',null,'寻车'),mk('small',null,'鸣笛 / 闪灯'));
 const fbtns=mk('div','locFind');
 const canFind=S.logged&&S.vid;
 for(const [label,value] of [['鸣笛闪灯',1],['仅闪灯',2],['停止寻车',-1]]){
  const b=btn(label,()=>{if(!S.logged||!S.vid)return tip('请先登录并选择车辆');if(!read)return tip('请先刷新车况');if(value!==-1&&busy)return tip('请等待当前操作完成');if(!callPhone('findCar',value))tip('当前版本不支持寻车')},value===-1?'keyBtn small danger':'keyBtn small');
  b.disabled=!canFind;fbtns.append(b)
 }
 findBox.append(fbtns);
 // 停车照片
 const pbox=mk('section','locSection');const ptitle=mk('div','locSectionTitle');ptitle.append(mk('span',null,'寻车照片'));
 const pright=mk('span','locPhotoRight');
 if(O.photo&&O.photo.photoTimestamp){const dt=new Date(Number(O.photo.photoTimestamp)*1000);const hm=(dt.getHours()<10?'0':'')+dt.getHours()+':'+(dt.getMinutes()<10?'0':'')+dt.getMinutes();pright.append(mk('small',null,'更新时间 '+hm))}
 const pRefresh=mk('button','locIconBtn');pRefresh.type='button';pRefresh.setAttribute('aria-label','刷新寻车照片');pRefresh.title='刷新寻车照片';pRefresh.append(iconImg('stock/ic_carport_number_update.webp'));
 pRefresh.onclick=()=>{if(O.photoLoading)return;O.photoLoading=true;O.photoError='';O.photoMsg='';renderLocIfOpen();if(!callPhone('officialParkingPhoto')){O.photoLoading=false;O.photoError='当前版本不支持读取停车照片';renderLocIfOpen()}};
 pright.append(pRefresh);ptitle.append(pright);pbox.append(ptitle);
 if(O.photoMsg)pbox.append(mk('p',O.photoMsg,'locMsg'));
 if(O.photoError)pbox.append(mk('p',O.photoError,'locErr'));
 if(O.photoLoading&&!O.photo)pbox.append(mk('p','正在读取停车照片…','locEmpty'));
 const ph=O.photo;
 if(ph){
  const ev=ph.eventInfo||{},info=ph.parkingSpaceInfo||{},pp=ph.parkingPhotographyInfo||{};
  const sw=pp.parkingPhotographySwitch;
  if(isOff(sw)||isOff(ev.hasEvent)){
   pbox.append(mk('div','locEmpty',pp.parkingPhotographyDescribe||ev.eventDescribe||'车辆未开启停车照片，或当前没有停车事件。'))
  }else{
   const pics=Array.isArray(ph.localResIds)?ph.localResIds.filter(x=>x&&x.url):[];
   const grid=mk('div','locPhotos');
   if(pics.length){for(const p of pics){const box=mk('div','locPhoto');const im=document.createElement('img');im.loading='lazy';im.alt=p.cameraDescribe||'寻车照片';im.src=p.url;box.tabIndex=0;box.setAttribute('role','button');
 box.onclick=()=>viewPhoto(im.src,im.alt,p===pics[0]);
 box.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')box.click()};
 if(p===pics[0])im.className='locPhotoRot';im.onerror=()=>{im.style.display='none'};box.append(im);if(p.cameraDescribe)box.append(mk('span',null,p.cameraDescribe));grid.append(box)}}
   else grid.append(mk('div','locPhotoEmpty','暂无寻车照片'));
   pbox.append(grid)
  }
  const spaceRow=mk('div','locSpace');spaceRow.append(mk('span',null,'参考车位号'),mk('b',null,info.parkingSpaceNumber||'未设置'));
  const hint=iconImg('stock/ic_carport_number_hint.webp','locSpaceHint');hint.title='参考车位号来自车辆停车事件，可手动编辑';spaceRow.append(hint);pbox.append(spaceRow);
  if(info.parkingSpaceDescribe){const r=mk('div','locSpace');r.append(mk('span',null,'车位说明'),mk('b',null,info.parkingSpaceDescribe));pbox.append(r)}
  const maxLen=Number(info.editableLength)||10;const canEdit=!!(ev.eventID!=null&&ev.eventID!=='')&&maxLen>0;
  if(canEdit&&!O.editingSpace)pbox.append(btn('编辑车位号',()=>{O.editingSpace=true;O.spaceDraft=info.parkingSpaceNumber||'';renderLocIfOpen()},'keyBtn small'));
  if(O.editingSpace){
   const ed=mk('div','locSpaceEdit');const input=document.createElement('input');input.type='text';input.maxLength=maxLen;input.placeholder='请输入参考车位号';input.value=O.spaceDraft;input.setAttribute('aria-label','参考车位号');input.oninput=()=>{O.spaceDraft=input.value};
   const save=btn(O.spaceSaving?'保存中…':'保存',()=>{
    const v=String(O.spaceDraft||'').trim();if(!v)return tip('请输入参考车位号');if(v.length>maxLen)return tip('车位号过长');
    if(O.spaceSaving)return;O.spaceSaving=true;O.locMsg='';O.photoError='';renderLocIfOpen();
    if(!callPhone('officialEditParkingSpace',String(ev.eventID),v)){O.spaceSaving=false;O.photoError='当前版本不支持编辑车位号';renderLocIfOpen()}
   },'keyBtn small');save.disabled=!!O.spaceSaving;
   const cancel=btn('取消',()=>{O.editingSpace=false;O.spaceDraft='';renderLocIfOpen()},'keyBtn small');
   ed.append(input,save,cancel);pbox.append(ed)
  }
 }else if(!O.photoLoading&&!O.photoError)pbox.append(mk('div','locEmpty','暂无停车照片数据'));
 const own=mk('div','myParking'),take=btn('拍车位',()=>callPhone('spacePhoto','take'),'spaceTake');
 own.append(mk('strong',null,'我的车位照片'),take);pbox.append(own);
 if(S.logged&&S.vid&&phone.hasSpacePhoto?.()){
  const pic=btn('',()=>callPhone('spacePhoto','show'),'localParking');
  pic.setAttribute('aria-label','查看车位照片');pbox.append(pic);
  callPhone('spaceThumbnail',S.vid)
 }
 if(O.locMsg)pbox.append(mk('p',O.locMsg,'locMsg'));
 pbox.append(mk('p','停车照片和参考车位号由车辆停车事件提供；请以实车和现场环境为准。','keyNote'));
 wrap.append(pbox);
 // 位置隐私
 const pr=mk('section','locSection');const pt=mk('div','locSectionTitle');pt.append(mk('span',null,'位置隐私'),mk('small',null,'仅车主可修改'));pr.append(pt);
 if(O.privacyMsg)pr.append(mk('p',O.privacyMsg,'locMsg'));
 if(O.privacyError)pr.append(mk('p',O.privacyError,'locErr'));
 if(O.privacyLoading&&!O.privacy)pr.append(mk('p','正在读取位置隐私设置…','locEmpty'));
 if(O.privacy){
  const p=O.privacy;
  const simple=(key,label,sub)=>{const r=mk('div','locPrivacyRow');const t=mk('div');t.append(mk('strong',null,label),mk('small',null,sub));const on=isOn(p[key]);const sw=switchButton(on,()=>{if(O.privacySaving)return;const next=on?'2':'1';O.privacySaving=true;O.privacyMsg='正在保存…';O.privacyError='';renderLocIfOpen();if(!callPhone('officialPrivacyUpdate',key,next)){O.privacySaving=false;O.privacyError='当前版本不支持该设置';renderLocIfOpen()}},O.privacySaving||!S.logged,label);r.append(t,sw);pr.append(r)};
  simple('viewVehicleLocSw','允许查看车辆位置','关闭后地图与寻车无法获取车辆位置');
  simple('journeyReportSw','行程报告','允许车辆上报行程数据用于旅程统计');
  simple('weatherInfoSw','天气信息','允许车辆上报位置用于天气信息');
  let res=p.rescueAndPostSaleLoc;if(typeof res==='string'){try{res=JSON.parse(res)}catch(e){res={}}}res=res||{};
  const ron=res.status==='on'||res.status===true||res.status==='1';const dur=res.expireDur!=null?String(res.expireDur):'-1';
  const row=mk('div','locPrivacyRow');const t=mk('div');t.append(mk('strong',null,'救援与售后位置'),mk('small',null,ron?('已开启 · '+(dur==='-1'?'长期有效':'到期后关闭')):'已关闭'));
  const sw=switchButton(ron,()=>{if(O.privacySaving)return;O.privacySaving=true;O.privacyMsg='正在保存…';O.privacyError='';renderLocIfOpen();const value=JSON.stringify({status:ron?'off':'on',expireDur:dur});if(!callPhone('officialPrivacyUpdate','rescueAndPostSaleLoc',value)){O.privacySaving=false;O.privacyError='当前版本不支持该设置';renderLocIfOpen()}},O.privacySaving||!S.logged,'救援与售后位置');
  row.append(t,sw);pr.append(row)
 }
 pr.append(mk('p','位置隐私修改后由车辆服务同步；若设置未生效，请稍后刷新。','keyNote'));
 wrap.append(pr);wrap.insertBefore(findBox,panel==='find'?pbox:pr);body.append(wrap);mountMap(map,{vehicle:'stock/ic_map_car_nor.png',refresh:updating})
}
function updatePrivacyValue(key,value){if(O.privacySaving)return;O.privacySaving=true;O.privacyMsg='正在保存…';O.privacyError='';renderLocIfOpen();if(!callPhone('officialPrivacyUpdate',key,value)){O.privacySaving=false;O.privacyError='当前版本不支持该设置';renderLocIfOpen()}}

/* ---------- 泊车助手（蓝牙遥控泊车） ---------- */
const PARK_DIRS=[['前左泊出',5,'icon_out_button_font_left_enable.png'],['直前泊出',14,'icon_out_button_font_enable.png'],['前右泊出',6,'icon_out_button_font_right_enable.png'],['左前泊出',9,'icon_out_button_left_font_enable.png'],['右前泊出',10,'icon_out_button_right_font_enable.png'],['后左泊出',7,'icon_out_button_rear_left_enable.png'],['直后泊出',15,'icon_out_button_rear_enable.png'],['后右泊出',8,'icon_out_button_rear_right_enable.png']];
function renderOfficialPark(body){
 if(!body)body=$('content');body.replaceChildren();
 const raw=(typeof bleKey!=='undefined'&&bleKey)||{},k=(raw.vid===S.vid||!raw.vid)?raw:{},a=k.apa||{},ready=a.ready===true;
 const wrap=mk('div','parkPanel parkOfficial');body.append(wrap);
 const top=mk('div','keyTop');top.append(keyBackBtn('parkBack'),btn('使用说明',()=>tip('遥控泊车仅在本人车辆旁、确认车门已关闭且周围无人无障碍后使用；全程观察车辆并随时准备暂停或退出。'),'keyGuide'));wrap.append(top);
 wrap.append(featureTitle('泊车助手','PARK'));
 let status=a.pending?(a.message||('正在发送'+(a.label||'泊车指令')+'…')):a.message||(ready?'蓝牙钥匙已认证，可发送泊车指令':k.authed?'请等待当前蓝牙操作完成':'请先连接车辆并通过蓝牙钥匙认证');
 const st=mk('p','parkStatus',status);st.setAttribute('role','status');st.classList.toggle('ready',ready);
 if(a.result==='ok')st.classList.add('ok');else if(a.result==='failed')st.classList.add('fail');
 wrap.append(st);
 if(!S.logged||!S.vid)wrap.append(mk('p','请先登录并选择车辆。','keyNote'));
 wrap.append(mk('p','点击指令可能移动车辆。请站在车旁，确认车门关闭、周围无人无障碍，全程观察并随时准备暂停或退出。','parkWarn'));
 const pick=(label,code,icon,cls)=>{const b=mk('button',null,null);b.type='button';b.className='parkBtn'+(cls?' '+cls:'');if(icon)b.append(iconImg('stock/'+icon,'parkIcon'));b.append(mk('span',null,label));b.disabled=!ready;b.onclick=()=>{if(!ready){tip('请等待蓝牙钥匙连接并认证');return}callPhone('bleKeyAction','apa:'+code)};return b};
 const inGrid=mk('div','parkGrid parkCtl');
 for(const [label,code,cls] of [['开始泊入',4,'primary'],['暂停泊车',11,''],['恢复泊车',12,''],['退出泊车',2,'']])inGrid.append(pick(label,code,null,cls));
 wrap.append(mk('h4','parkH','泊入控制'),inGrid);
 const outGrid=mk('div','parkGrid parkDirs');for(const [label,code,icon] of PARK_DIRS)outGrid.append(pick(label,code,icon,''));
 const car=mk('div','parkVehicle');car.append(iconImg('stock/ic_map_car_nor.png','parkCarArt'));
 outGrid.insertBefore(car,outGrid.children[4]);
 wrap.append(mk('h4','parkH','泊出方向'),outGrid);
 wrap.append(mk('p','当前只显示蓝牙指令的受理/失败回执，不读取车端泊车进度；请以实车状态为准。','keyNote'));
 if(!ready&&!a.pending)wrap.append(mk('p','按钮会在蓝牙钥匙连接并通过车辆认证后启用。','keyNote'));
}

/* ---------- 事件入口 ---------- */
function officialReceive(type,v){
 switch(type){
  case 'officialKeyList':{
   O.keyLoading=false;
   if(v&&v.ok){O.keyList=v.data||{};O.keyError='';checkNfcPoll()}else{O.keyError=(v&&v.msg)||'读取钥匙列表失败'}
   renderKeyIfOpen();return true
  }
  case 'officialKeyActionResult':{
   O.keyActing=false;const op=v&&v.op||'';
   if(v&&v.ok){
    O.keyError='';
    if(op==='nfcStart'){O.keyMsg='NFC 学习请求已提交，请将卡片贴近手机 NFC 感应区…';startNfcPoll()}
    else{
     O.keyMsg=op==='activate'?'激活请求已提交':op==='enable'?'钥匙已启用':op==='disable'?'钥匙已禁用':op==='delete'?'钥匙已删除':op==='revoke'?'授权已撤销':'操作成功';
     requestKeyList(true)
    }
   }else{O.keyMsg='';O.keyError=(v&&v.msg)||'钥匙操作失败'}
   renderKeyIfOpen();return true
  }
  case 'officialMapResult':{
   O.mapLoading=false;
   if(v&&v.ok){O.mapResults=extractPois(v.data);O.mapError='';O.mapMsg=''}
   else{O.mapError=(v&&v.msg)||'搜索失败';O.mapResults=[]}
   renderNavIfOpen();return true
  }
  case 'officialSendToCarResult':{
   O.mapSending=false;
   if(v&&v.ok){O.mapError='';O.mapMsg='已发送「'+(v.name||(O.mapLastSent&&O.mapLastSent.name)||'目的地')+'」到车';if(O.mapLastSent)addHistory(O.mapLastSent)}
   else{O.mapMsg='';O.mapError=(v&&v.msg)||'发送到车失败'}
   renderNavIfOpen();return true
  }
  case 'officialParkingPhoto':{
   O.photoLoading=false;
   dashboard.space(v?.ok?v.data?.parkingSpaceInfo?.parkingSpaceNumber:'');
   if(v&&v.ok){O.photo=v.data||null;O.photoError=''}else{O.photoError=(v&&v.msg)||'读取停车照片失败'}
   renderLocIfOpen();return true
  }
  case 'officialParkingEditResult':{
   O.spaceSaving=false;
   if(v&&v.ok){O.editingSpace=false;O.spaceDraft='';O.photoMsg='车位号已更新';O.photoError='';O.locMsg='';callPhone('officialParkingPhoto')}
   else{O.photoError=(v&&v.msg)||'保存车位号失败'}
   renderLocIfOpen();return true
  }
  case 'officialPrivacy':{
   O.privacyLoading=false;
   if(v&&v.ok){O.privacy=v.data||{};O.privacyError=''}else{O.privacyError=(v&&v.msg)||'读取位置隐私设置失败'}
   renderLocIfOpen();return true
  }
  case 'officialPrivacyUpdateResult':{
   O.privacySaving=false;
   if(v&&v.ok){O.privacyMsg='设置已保存';O.privacyError='';callPhone('officialPrivacyRead')}
   else{O.privacyMsg='';O.privacyError=(v&&v.msg)||'保存设置失败'}
   renderLocIfOpen();return true
  }
  case 'fobChargeResult':{
   const cur=O.charge;const kid=(v&&v.keyId)||'';
   if(!cur||(kid&&cur.keyId!==kid))return true;
   if(O.chargeTimer){clearTimeout(O.chargeTimer);O.chargeTimer=null}
   O.charge={keyId:cur.keyId,loading:false,ok:!!(v&&v.ok),normal:!!(v&&v.normal),msg:(v&&v.msg)||'',at:(v&&v.at)||Date.now()};
   renderKeyIfOpen();return true
  }
  case 'fobStudyEvent':{
   const st=(v&&v.state)||'',msg=(v&&v.msg)||'';
   if(st==='done'){
    O.study={state:'done',msg:msg||'UWB 钥匙添加成功',keyFobId:(v&&v.keyFobId)||''};
    renderKeyIfOpen();requestKeyList(true);
    setTimeout(()=>{if(S.logged&&S.vid&&panel==='key'&&O.tab==='uwb')requestKeyList(true)},2500)
   }else if(st==='failed'){
    O.study={state:'failed',msg:msg||'添加失败，请重试'};renderKeyIfOpen()
   }else if(st==='cancelled'){
    if(!O.study||O.study.state!=='done'){O.study={state:'cancelled',msg:msg||'已取消添加'};renderKeyIfOpen()}
   }else if(st==='scan'||st==='connect'||st==='pairing'||st==='cloud'||st==='write'||st==='report'){
    O.study=Object.assign({},O.study||{},{state:st,msg:msg});renderKeyIfOpen()
   }
   return true
  }
  case 'officialGeocode':{
   const glat=Number(v&&v.lat),glng=Number(v&&v.lng);
   if(!Number.isFinite(glat)||!Number.isFinite(glng))return true;
   const loc=validLocation();
   if(!loc||glat.toFixed(4)!==loc.latitude.toFixed(4)||glng.toFixed(4)!==loc.longitude.toFixed(4))return true;
   O.geo={key:glat.toFixed(4)+','+glng.toFixed(4),loading:false,ok:!!(v&&v.ok),title:(v&&v.title)||'',detail:(v&&v.detail)||''};
   dashboard.refresh();publishWidget();window.dispatchEvent(new Event('placeReady'));
   if(!O.mapDragging&&(panel==='location'||panel==='find'))renderOfficialLocation($('content'));
   return true
  }
  default:return false
 }
}
function officialFeature(which,body,preset){
 if(which==='park'){renderOfficialPark(body);return true}
 if(which==='nav'){mapResetCenter();O.mapView.z=16;O.mapError='';O.mapMsg='';O.mapResults=null;O.mapQuery=typeof preset==='string'?preset:'';O.mapLoading=false;O.mapSending=false;renderOfficialNav(body);
  if(O.mapQuery)doMapSearch();
  else if(preset?.name){const row=mk('div');bindDestination(row,preset);row.click()}
  return true}
 if(which==='location'){openOfficialLocation(body);return true}
 if(which==='key'){O.tab=['nfc','uwb'].includes(preset)?preset:'bt';O.keyMsg='';O.keyError='';O.keyPending=null;O.keyActing=false;renderOfficialKey(body);if(S.logged&&S.vid)requestKeyList();return true}
 return false
}
function officialSummary(){if(O.mapDragging)return;if(panel==='location'||panel==='find')renderOfficialLocation($('content'))}
readHistoryFromStorage();
// The dashboard keeps its own zoom and remains scrollable with one finger.
window.tileLocation=(box,loc)=>{
 const tile=box.closest('#dashboard .dashTile');
 if(tile&&!tile.hasPinch){
  tile.hasPinch=true;
  let distance=0,initial=16;
  const gap=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  tile.addEventListener('touchstart',e=>{
   if(e.touches.length===2&&tile.querySelector('.miniMap')){
    distance=gap(e);initial=tile.level||16;e.preventDefault()
   }
  },{passive:false});
  tile.addEventListener('touchmove',e=>{
   const current=tile.querySelector('.miniMap');
   if(e.touches.length!==2||!distance||!current||!data.location)return;
   e.preventDefault();
   const level=Math.max(3,Math.min(19,initial+Math.round(Math.log2(gap(e)/distance))));
   if(level!==(tile.level||16)){tile.level=level;window.tileLocation(current,data.location)}
  },{passive:false});
  tile.addEventListener('touchend',()=>distance=0)
 }
 const level=tile?.level||16;
 const b=gcj02ToBd09(loc.latitude,loc.longitude),p=mapWorldPx(b.lat,b.lng,level);
 const w=box.clientWidth,h=box.clientHeight;
 if(!w||!h||!Number.isFinite(p.x+p.y))return;
 const left=p.x-w*.73,top=p.y-h*.41;
 const layer=mk('div','tileBase');
 for(let x=Math.floor(left/256);x<=Math.floor((left+w)/256);x++){
  for(let y=Math.floor(top/256);y<=Math.floor((top+h)/256);y++){
   const im=iconImg(mapTileUrl('road',level,bdTileName(x),bdTileName(-y-1)),'mapTile');
   im.style.left=Math.round(256*x-left)+'px';im.style.top=Math.round(256*y-top)+'px';
   im.onerror=()=>im.remove();layer.append(im)
  }
 }
 const pin=iconImg('stock/ic_map_car_nor.png','tilePin');
 pin.style.transform='translate(-50%,-50%) rotate('+(Number(loc.heading)||0)+'deg)';
 box.replaceChildren(layer,pin,mk('small',null,'© 百度地图'))
};
window.officialFeature=officialFeature;
window.officialReceive=officialReceive;
window.officialSummary=officialSummary;
window.renderOfficialKey=renderOfficialKey;
window.renderOfficialLocation=renderOfficialLocation;
window.openOfficialLocation=openOfficialLocation;
window.renderOfficialPark=renderOfficialPark;
})();
