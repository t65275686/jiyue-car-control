import * as T from './three.js';
import {RGBELoader} from './RGBELoader.js';
import {GLTFLoader} from './GLTFLoader.js';

const $=id=>document.getElementById(id), canvas=$('model'), stage=$('stage');
let paints;
const marsPaints=[['月白',0xcccccc],['墨黑',0x131313],['岩灰',0x454545],['暗紫',0x311c29],['熔岩橙',0xff0620]];
const venusPaints=[['科技白',0xd7d9de],['太空银',0xa3a9b8],['深空黑',0x171921],['钛晶灰',0x61656b],['银河紫',0x9984c1],['极光绿',0x075153]];
const loader=new GLTFLoader();
let motion={},mixer,lamps=[],demo=false,lastSnapshot,animTick,entrance,stockEnv,venusEnv;
// Mars and Venus share these clip names, not the export order.
const bindings={wing:'Dummy001Action',port:'houbao.006Action',fl:'LFdoorAction',fr:'RFdoorAction',
 rl:'LRdoorAction',rr:'RRdoorAction',hood:'jigai.002Action',rear:'behinddoorAction.001',
 ml:'LmirrorAction',mr:'RmirrorAction',wfl:'sanjiaoban.015Action.001',wfr:'sanjiaoban.006Action',
 wrl:'houmenban.015Action',wrr:'houmenban.010Action'};
const partButtons=[...document.querySelectorAll('[data-part]')];
const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,1.5,-1.5,.1,50);
const target=new T.Vector3();
const pi=Math.PI, clamp=T.MathUtils.clamp;
let renderer,car,version=0,angle=-.77,elev=.112,zoom=1,scheduled=false,light=false,paint=0;
let paintMaterial, LED, ready='',profileKey='',trimMaterials=[];
let tween=0;
const active=new Map();
window.viewerBooted=true;

// A seamless linear-light studio panorama, with soft overhead panels and dark flags.
async function studio(){
 const w=512,h=256, map=new Float32Array(w*h*4);
 const smooth=(t)=>Math.max(0,Math.min(1,t));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w*2*pi, v=(y/h-.5)*pi;
    const panel=(center,width)=>Math.exp(-Math.pow((v-center)/width,4));
    const wind=Math.pow(Math.abs(Math.cos(u*2-.62)),3);
    const line=panel(.18+.13*Math.sin(3*u),.047);
    let L=v<0 ? .16+.32*smooth((-v-.25)*3) : .32+.35*Math.sin(v);
    L+=1.65*panel(.5,.24)*wind+3.3*panel(1,.28)*(.5+wind)+line*1.6*(.12+wind)+.9*panel(-.42,.045)*wind;
    map.set([L*.96,L*.985,L*1.045,1],4*(x+y*w));
 }
 const env=new T.DataTexture(map,w,h,T.RGBAFormat,T.FloatType);
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
 const pm=new T.PMREMGenerator(renderer);
 let source=env;
 try{
   source=await new RGBELoader().loadAsync('./viewer/studio.hdr');
   source.mapping=T.EquirectangularReflectionMapping;
 } catch(e){ console.warn('Studio lights unavailable'); }
 const converted=pm.fromEquirectangular(source);
 source.dispose();
 stockEnv=scene.environment=converted.texture;
 env.dispose();pm.dispose();
}
// Filament R11G11B10F cubemap, first mip. Three.js computes its own roughness levels.
async function nativeLighting(){
 if(venusEnv)return venusEnv;
 const raw=await (await fetch('./viewer/venus.ktx')).arrayBuffer();
 const head=new Uint32Array(raw,0,16),n=head[9];
 if(n!==256||head[13]!==6||head[7]!==35898)throw Error('Unsupported lighting');
 const decode=(bits)=>Array.from({length:32<<bits},(_,v)=>{
   const e=v>>bits,m=(v&((1<<bits)-1))/(1<<bits);
   return e===31?0:(e?1+m:m)*2**(Math.max(e,1)-15)
 });
 const u=decode(6),v=decode(5),faces=[];
 let offset=68+head[15];
 for(let k=0;k<6;k++){
    const data=new Uint32Array(raw,offset,n*n),out=new Float32Array(n*n*4);
    for(let i=0;i<data.length;i++){
       const x=data[i];out[i*4]=u[x&2047];out[i*4+1]=u[(x>>>11)&2047];out[i*4+2]=v[x>>>22];out[i*4+3]=1
    }
    faces.push(new T.DataTexture(out,n,n,T.RGBAFormat,T.FloatType));offset+=4*n*n;
 }
 const cube=new T.CubeTexture(faces);cube.type=T.FloatType;cube.generateMipmaps=false;
 cube.minFilter=cube.magFilter=T.NearestFilter;cube.needsUpdate=true;
 const pm=new T.PMREMGenerator(renderer);
 venusEnv=pm.fromCubemap(cube).texture;cube.dispose();pm.dispose();return venusEnv;
}
async function init(){
 renderer=new T.WebGLRenderer({alpha:true,canvas,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true});
 renderer.setClearColor(0,0);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.86;
 renderer.outputColorSpace=T.SRGBColorSpace;
 if(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'))await studio();
 scene.add(new T.HemisphereLight(0xf2f6ff,0xbac4dc,scene.environment ? .28 : 1.35));
 for(const [x,y,z,p] of [[-3,5,3,.94],[1,2,-4,.8],[-4,1,-3,.6]]){
    const l=new T.DirectionalLight(0xfffcfa,p);l.position.set(x,y,z);scene.add(l)
 }
}
function dispose(root){
 const mats=new Set(),geos=new Set(),maps=new Set();
 root.traverse(o=>{if(o.isMesh){geos.add(o.geometry);mats.add(o.material);if(o.material.map)maps.add(o.material.map)}});
 for(const thing of [...geos,...mats,...maps])thing.dispose();
}
function mat(color,metalness,roughness,extra={}){
 return new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...extra});
}
// Local-only trim, wheels and plate. Each loaded model owns its own resources.
let kit,paintDirty=false;
const kitKey=()=> 'jy.appearance.'+ready+'.'+(window.carSnapshot?.vid||'');
const platePattern=/^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-HJ-NP-Z][A-HJ-NP-Z0-9]{6}$/;
const finishes={
 rimColor:{label:'轮毂颜色',options:{stock:'原厂','#373740':'曜石黑','#91949a':'钛灰','#e0e4ed':'亮银','#c79c60':'香槟金','#a2603c':'古铜'}},
 calStyle:{label:'卡钳样式',options:{stock:'原厂',sport:'双条纹',race:'竞速斜纹'}},
 calColor:{label:'卡钳颜色',options:{stock:'原厂','#f03235':'红','#ff9436':'橙','#ffd34b':'黄','#4595ff':'蓝','#9662ff':'紫','#303039':'黑'}}
};
finishes.rimColor2={...finishes.rimColor,label:'轮毂拼色'};
const finishRoot=$('wheelFinishes');
for(const [key,{label,options}] of Object.entries(finishes)){
 const row=document.createElement('div');row.className='finishRow';row.dataset.group=key.startsWith('cal')?'caliper':'wheel';
 const title=document.createElement('span');title.textContent=label;row.append(title);
 for(const [value,name] of Object.entries(options)){
  const chip=document.createElement('button');chip.dataset.finish=key;chip.dataset.value=value;
  chip.setAttribute('aria-label',label+' '+name);
  if(value[0]==='#')chip.style.setProperty('--tone',value);
  else chip.textContent=name;
  chip.onclick=()=>{if(kit?.draft){kit.draft[key]=value;if(key!=='calStyle')selectFinish(key);applyKit(kit.draft)}};
  row.append(chip)
 }
 finishRoot.append(row)
}
const originalFinish=new WeakMap();
function finishPart(mesh,color,style,rim=false){
 let item=originalFinish.get(mesh);
 if(!item){item={original:mesh.material};originalFinish.set(mesh,item)}
 const signature=color+style;
 if(item.key===signature)return;
 item.key=signature;
 if(mesh.material!==item.original)mesh.material.dispose();
 mesh.material=item.original;
 if(color==='stock'&&style==='stock')return;
 const material=mesh.material=item.original.clone();
 if(color!=='stock'){
  // Keep factory normal, metalness, roughness and reflection channels. Only tint the albedo.
  const tint=new T.Color(color);
  if(rim){
   material.customProgramCacheKey=()=> 'rimTint';
   material.onBeforeCompile=shader=>{
    shader.uniforms.rimTint={value:tint};
    shader.fragmentShader='uniform vec3 rimTint;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat shade=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));diffuseColor.rgb=rimTint*(0.52+0.48*shade);')
   };
  }else material.color.copy(tint)
 }
 if(style==='stock')return;
 // Bands follow the casting in local space, independent of wheel rotation.
 const geo=mesh.geometry;geo.computeBoundingBox();
 const size=geo.boundingBox.getSize(new T.Vector3()),axis=['x','y','z'].sort((a,b)=>size[b]-size[a]);
 const unit=k=>'(position.'+k+' - ('+geo.boundingBox.min[k].toFixed(6)+')) / '+Math.max(.00001,size[k]).toFixed(6);
 const coord=unit(axis[0])+(style==='race'?' + 0.42 * ('+unit(axis[1])+' - 0.5)':'');
 material.customProgramCacheKey=()=>style+coord;
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying float vBand;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBand='+coord+';');
  shader.fragmentShader='varying float vBand;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+
   'float band=min(abs(vBand-0.42),abs(vBand-0.57));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.92),1.0-smoothstep(0.032,0.046,band));')
 }
}
function wheelFinish(k,opts){
 for(const button of finishRoot.querySelectorAll('button'))button.setAttribute('aria-pressed',String(opts[button.dataset.finish]===button.dataset.value));
 const key=[opts.wheel,opts.calColor,opts.calStyle,opts.rimColor,opts.rimColor2].join('|');
 if(k.finishKey===key)return;
 k.finishKey=key;
 k.shell.traverse(o=>{
  if(o.isMesh&&/kaqian/i.test(o.name))finishPart(o,opts.calColor,opts.calStyle)
 });
 k.active.scene.traverse(o=>{
  if(!o.isMesh||/logo|tire|^Cylinder00[2]|^Cylinder012|^Object025/i.test(o.name))return;
  const name=(originalFinish.get(o)?.original||o.material).name;
  if(/Plastic_Dark|13 - Default|logo/i.test(name))return;
  if(/^C3|^Object(003|014)|^Object011.*004/i.test(o.name))return;
  const secondary=/^heise|^venus|^Object(005|096|023|013|016)|^Rim_/i.test(o.name);
  finishPart(o,secondary&&opts.rimColor2!=='stock'?opts.rimColor2:opts.rimColor,'stock',true)
 })
}
function savedKit(){
 let x;try{x=JSON.parse(localStorage.getItem(kitKey()))}catch{}
 return {...Object.fromEntries(Object.keys(finishes).map(key=>[key,Object.prototype.hasOwnProperty.call(finishes[key].options,x?.[key])||key!=='calStyle'&&/^#[0-9a-f]{6}$/i.test(x?.[key])?x[key]:'stock'])),wheel:['a','b','s'].includes(x?.wheel)?x.wheel:kit.base,trim:[0,1,2].includes(x?.trim)?x.trim:null,plate:platePattern.test(x?.plate)?x.plate:''}
}
function attachWheel(k,entry){
 if(k.active===entry)return;
 if(k.active)k.shell.remove(k.active.scene);
 k.active=entry;k.shell.add(entry.scene);
 k.wheelMixer=new T.AnimationMixer(entry.scene);
 roadWheels=entry.animations.map(clip=>{
   const a=k.wheelMixer.clipAction(clip);a.play();a.paused=true;a.time=roadPhase*clip.duration;return a
 });
 k.wheelMixer.update(0);frame()
}
function startKit(shell,base,animations,id){
 const defaultWheel=id==='01'?'b':'s';
 kit={shell,id,base:defaultWheel,wheels:new Map(),trims:new Map(),plates:[],vid:window.carSnapshot?.vid};
 const entry={scene:base,animations};
 kit.wheels.set(defaultWheel,entry);
 attachWheel(kit,entry);
 shell.updateMatrixWorld(true);
 // The stock meshes contain individual raised letters. Fit the replacement
 // to their vertices in shell space, before the entrance animation starts.
 for(const [name,dir] of [['Qianpaizhao',-1],['Houpaizhao',1]]){
  const original=shell.getObjectByName(name);if(!original)continue;
  const box=new T.Box3().setFromObject(original,true),centre=box.getCenter(new T.Vector3());
  const mesh=new T.Mesh(new T.PlaneGeometry(.48,.14),new T.MeshBasicMaterial({toneMapped:false}));
  mesh.position.set(dir===1?box.max.x+.012:box.min.x-.012,centre.y,0);
  mesh.rotation.y=dir*Math.PI/2;mesh.visible=false;mesh.name='NEV_'+name;
  shell.add(mesh);kit.plates.push({original,mesh})
 }
 const labels=id==='01'?['19″ 空力','21″ 空力','21″ 运动']:['19″ 空力','20″ 空力','20″ 运动'];
 document.querySelectorAll('[data-rim]').forEach((btn,i)=>btn.textContent=labels[i]);
 document.querySelectorAll('[data-trim]').forEach((btn,i)=>btn.textContent=(id==='01'?['随车','浅灰','黑色','紫灰']:['随车','浅白','黑色','紫色'])[i])
}
function releaseKit(){
 if(!kit)return;
 for(const v of kit.wheels.values())if(v.scene&&v!==kit.active)dispose(v.scene);
 for(const v of kit.trims.values())if(Array.isArray(v))v.forEach(t=>t.dispose());
 for(const [,map] of trimMaterials)map?.dispose();
 kit=null
}
function drawPlate(k,number){
 if(k.number===number)return;
 k.number=number;
 for(const {original,mesh} of k.plates){original.visible=!number;mesh.visible=!!number}
 if(!number){frame();return}
 if(!k.texture){
  const c=document.createElement('canvas');c.width=960;c.height=280;
  k.texture=new T.CanvasTexture(c);k.texture.colorSpace=T.SRGBColorSpace;k.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  for(const {mesh} of k.plates){mesh.material.map=k.texture;mesh.material.needsUpdate=true}
 }
 const ctx=k.texture.image.getContext('2d'),bg=ctx.createLinearGradient(0,0,0,280);
 bg.addColorStop(0,'#f7fff5');bg.addColorStop(.28,'#e1f9da');bg.addColorStop(1,'#53ce54');
 ctx.fillStyle=bg;ctx.fillRect(0,0,960,280);ctx.strokeStyle='#101511';ctx.lineWidth=8;ctx.strokeRect(11,11,938,258);
 ctx.fillStyle='#080e0a';ctx.textAlign='center';ctx.textBaseline='middle';
 Array.from(number).forEach((ch,i)=>{
  ctx.font=i?'bold 188px sans-serif':'bold 163px sans-serif';
  ctx.fillText(ch,[85,198,365,471,577,683,789,895][i],147,i?89:120)
 });
 ctx.beginPath();ctx.arc(281,140,24,0,2*pi);ctx.fillStyle='#178f50';ctx.fill();
 ctx.fillStyle='#fff';ctx.font='bold 34px sans-serif';ctx.fillText('E',281,142);
 k.texture.needsUpdate=true;frame()
}
async function applyKit(opts){
 const k=kit;if(!k)return;
 const cabin=window.carSnapshot?.profile?.interior||'';
 const idx=opts.trim??(/黑/.test(cabin)?1:/紫/.test(cabin)?2:0);
 const wheel=opts.wheel;
 k.requested=wheel+idx;
 drawPlate(k,opts.plate);
 for(const b of document.querySelectorAll('[data-trim]'))b.setAttribute('aria-pressed',String(b.dataset.trim===String(opts.trim??'auto')));
 for(const b of document.querySelectorAll('[data-rim]'))b.setAttribute('aria-pressed',String(b.dataset.rim===wheel));
 try{
  if(!k.wheels.has(wheel))k.wheels.set(wheel,modelFile('wheel'+k.id+wheel).then(v=>{
   if(kit!==k){dispose(v.scene);return}
   k.wheels.set(wheel,v);return v
  }).catch(e=>{k.wheels.delete(wheel);throw e}));
  if(!k.trims.has(idx)){
   const textures=new T.TextureLoader();
   k.trims.set(idx,Promise.all((k.id==='01'?[1,2]:[1]).map(slot=>textures.loadAsync('./viewer/trim'+k.id+idx+slot+'.png'))).then(maps=>{
    if(kit!==k){maps.forEach(t=>t.dispose());return}
    maps.forEach(t=>{t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true});
    k.trims.set(idx,maps);return maps
   }).catch(e=>{k.trims.delete(idx);throw e}))
  }
  const [rims,maps]=await Promise.all([k.wheels.get(wheel),k.trims.get(idx)]);
  if(k!==kit||k.requested!==wheel+idx)return;
  attachWheel(k,rims);wheelFinish(k,opts);
  for(const [m] of trimMaterials){
   const map=maps[m.name==='neishi2'?1:0];if(m.map===map)continue;
   m.map=map;m.color.setHex(0xffffff);m.metalness=.02;m.roughness=.84;m.needsUpdate=true
  }
  k.applied=k.requested;frame()
 }catch(e){if(k===kit)window.tip('外观素材加载失败，请重新选择')}
}

function prepare(body,wheels,id){
 const group=new T.Group(),original=body.scene.getObjectByName('CarDefault');
 if(!original)throw Error('missing car');
 const shell=original.children[0]; shell.rotation.set(0,0,0);
 group.add(shell);
 const clips=new Map(body.animations.map(a=>[a.name,a]));
 const plug=body.scene.getObjectByName('gun');
 if(plug){
    shell.add(plug);plug.visible=false;
    plug.traverse(o=>{
     if(!o.isMesh)return;
     if(o.name==='chargeline')o.material=new T.MeshStandardMaterial({color:0x303441,roughness:.5,metalness:.32});
     if(o.name==='gunlight'||o.name==='gunlightline')o.material=new T.MeshBasicMaterial({color:0x55ffe1,transparent:true,opacity:.75,depthWrite:false})
    })
   }
   mixer=new T.AnimationMixer(group);
   for(const [key,name] of Object.entries(bindings)){
      const clip=clips.get(name);
      if(!clip)throw Error('missing '+name);
      const a=mixer.clipAction(clip);
      a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;
      motion[key]={a,pos:0,to:0,glass:/^w[fr][lr]$/.test(key),curve:travelCurve(key,clip)};
   }
   const intro=clips.get('CarLoadingEnterAction');
   const turn=intro.tracks.find(t=>t.name.endsWith('.quaternion'));
   entrance={shell,sample:turn.createInterpolant(),t:performance.now(),duration:intro.duration};
   const gun=shell.getObjectByName('gun');if(gun)gun.visible=false;
   for(const name of ['shadow','taiya','CARD1','CARD2']){const part=shell.getObjectByName(name);if(part)part.visible=false}
   const lenses=[];
   shell.traverse(o=>{
     if(!o.isMesh)return;
     const m=o.material;
     if((id==='01'?/^neishi[12]$/.test(m.name):/^neishi/.test(m.name)||m.name==='08 - Default')&&!trimMaterials.some(r=>r[0]===m))
       trimMaterials.push([m,m.map,m.color.clone()]);
     
     if(m.name==='car paint'){paintMaterial=m;m.metalness=.7;m.roughness=.24;m.clearcoat=.82}
     if(id==='07'&&m.name==='Material.003'){m.roughness=.21;m.metalness=.39;m.opacity=.9;m.color.setHex(0x141d2c)}
     if(m.transmission>0){m.transmission=0;m.transparent=false;m.opacity=1;m.color.set(0x192231);m.metalness=.4;m.roughness=.165}
     if(id==='01'&&/^(TopGlass|Material[.](003|001|010))$/.test(m.name)){
       m.transparent=true;m.opacity=m.name==='Material.010'?.28:m.name==='TopGlass'?.86:.65;
       m.color.setHex(0x172335);m.roughness=.18;m.metalness=.32;m.depthWrite=false
     }
      const key=({LowBeam:'low',HighBeam:'high',FrontPosLight:'day',ReverseLight:'reverse',BehindPosLight:'tail',BehindPixLight:'pixel','BehindPixLight.':'pixel',FogLight:'fog',BrakeLight:'brake',BrakeLight02:'brake',LBTurnLight:'left',RBTurnLight:'right',LFTurnLight:'left',RFTurnLight:'right'})[m.name];
      if(key){
        const warm=key==='left'||key==='right',red=['tail','brake','pixel','fog'].includes(key);
        const back=/^(Behind|[LR]BTurn|Brake)/.test(m.name);
        m.emissive.set(warm?0xff7200:red?0xff1016:0xafefff);
        m.toneMapped=false;m.emissiveMap=null;
        const lens=new T.Mesh(o.geometry,new T.MeshBasicMaterial({
          color:warm?0xff920c:red?0xff2333:0xe3fbff,toneMapped:false,
         transparent:true,depthWrite:false,side:T.DoubleSide
       }));
       // Keep depth testing at every orbit angle. The 07 light guides are
       // recessed behind tinted covers; bias only by the thickness of the lens.
       const bias=back?(warm?'0.00135':'0.0009'):'0.0025';
       lens.material.onBeforeCompile=s=>{
         s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z -= '+bias+' * gl_Position.w;')
       };
       lens.material.customProgramCacheKey=()=>'lens07-'+bias;
       lens.renderOrder=warm?18:15;lens.visible=false;
       lenses.push([o,lens]);
       let side=null;
       if(key==='pixel'){
         if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
         side=o.geometry.boundingBox.getCenter(new T.Vector3()).y>0?'pixelLeft':'pixelRight'
       }
       lamps.push({key,m,lens,back,side})
     }
   });
   for(const [parent,lens] of lenses)parent.add(lens);
   paintMaterial.color.setHex(paints[paint][1]);
   const base=wheels?.scene||shell.getObjectByName('luntai');
   const baseClips=wheels?.animations||body.animations.filter(a=>/^wheel[1-4]Action$/.test(a.name));
   startKit(shell,base,baseClips,id);
 // Ground shadows use the same world coordinates as the tyres.
 const pad=document.createElement('canvas');pad.width=512;pad.height=256;
 const ctx=pad.getContext('2d');
 function soft(x,y,w,h,d){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const grad=ctx.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba(14,13,20,'+d+')');
    grad.addColorStop(.5,'rgba(14,13,20,'+d*.64+')');
    grad.addColorStop(.82,'rgba(14,13,20,'+d*.11+')');
    grad.addColorStop(1,'rgba(14,13,20,0)');
    ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 soft(256,128,245,122,.29);
 for(const x of [-1.48,0,1.48])soft(256+x*80,128,118,86,.54);
 for(const x of [-1.52,1.48])for(const z of [-.84,.84]){
   soft(256+x*80,128+z*80,48,26,.62);
   soft(256+x*80,128+z*80,26,15,.97);
 }
 const contactMap=new T.CanvasTexture(pad);contactMap.colorSpace=T.SRGBColorSpace;
 const shadow=new T.Mesh(new T.PlaneGeometry(6.4,3.2),new T.MeshBasicMaterial({
   map:contactMap,transparent:true,depthWrite:false}));
 shadow.name='contactShadow';shadow.material.toneMapped=false;
 shadow.rotation.x=-pi/2;shadow.position.y=-.024;group.add(shadow);
 return group;
}
let sentModel='';
function draw(){
 scheduled=false;
 if(!renderer||!car||!stage.clientWidth||!stage.clientHeight)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const scale=Math.min(Math.max(2,window.devicePixelRatio||1),2.4,1200/Math.max(w,h));
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
 const gallery=document.body.classList.contains('gallery');
 const spread=T.MathUtils.smoothstep(Math.max(...['fl','fr','rl','rr','hood'].map(k=>motion[k]?.pos||0)),0,1);
 const viewWidth=T.MathUtils.lerp(gallery?Math.min(2.88,1.74+2.28*Math.abs(Math.cos(angle))):2.86,2.89,spread);
 // Reserve enough headroom for the full 07 hatch sweep even while closed.
 const half=Math.max(viewWidth, ((ready==='07'?1.50:1.57)+.16*spread)*w/h)/zoom;
 const vert=half*h/w;
 camera.left=-half;camera.right=half;camera.top=vert;camera.bottom=-vert;
 camera.updateProjectionMatrix();
 target.set(0,(ready==='01' ? .98 : .96)+spread*.12,0);
 // The old tan(elev) orbit crossed the far clipping plane near a top-down view.
 const horizontal=10*Math.cos(elev);
 camera.position.set(Math.sin(angle)*horizontal,10*Math.sin(elev),Math.cos(angle)*horizontal).add(target);
 camera.lookAt(target);
 const night=$('home').classList.contains('nightSky');
 const ground=car.getObjectByName('contactShadow');
 if(ground)ground.material.color.setHex(night?0x07090e:0xffffff);
 // Anchor the ellipse's centre to the projected tyre contact plane.
 camera.updateMatrixWorld();
 const pavement=new T.Vector3(0,0,0).project(camera);
 const flow=$('flow');
 flow.style.top=((1-pavement.y)*50)+'%';
  layoutFlow(w,h);
 const vid=window.carSnapshot?.vid;
 if(!gallery&&!entrance&&!demo&&vid&&window.Phone?.widgetModel&&kit?.active&&kit.applied===kit.requested){
  const sig=[vid,ready,profileKey,kit.applied,kit.finishKey,paintMaterial?.color.getHex(),savedKit().plate].join('|');
  if(sentModel!==sig){
   const v=(ready==='01'?1.57:1.5)/1.44,u=v*640/260;
   const lens=new T.OrthographicCamera(-u,u,v,-v,.1,50),center=new T.Vector3(0,ready==='01'?.76:.67,0);
   lens.position.set(Math.sin(-.82)*9.968,.799,Math.cos(-.82)*9.968).add(center);lens.lookAt(center);
   const shadow=ground?.material.color.clone();
   try{
    if(ground)ground.material.color.setHex(0xffffff);
    renderer.setSize(640,260,false);renderer.render(scene,lens);
    const pic=canvas.toDataURL('image/webp',.93).split(',')[1];
    if(pic){window.Phone.widgetModel(vid,pic);sentModel=sig}
   }catch{sentModel=sig}finally{
    if(ground)ground.material.color.copy(shadow);
    renderer.setSize(W,H,false)
   }
  }
 }
 renderer.render(scene,camera);
}
// The streaks are road-plane trails, not a fixed CSS diagonal. Project the
// world +X direction (front -> rear) through the live camera so they stay
// aligned with the car as the user orbits or the driving camera moves.
function layoutFlow(w,h){
 const box=$('roadLight');if(!box||!roadOn)return;
 const lines=box.children;
 const a=new T.Vector3(0,.025,0).project(camera);
 const b=new T.Vector3(1,.025,0).project(camera);
 const dx=(b.x-a.x)*w/2,dy=-(b.y-a.y)*h/2,dist=Math.hypot(dx,dy);
 if(dist<.001){box.style.visibility='hidden';return}
 box.style.visibility='';
 const ux=dx/dist,uy=dy/dist;
 const length=w*.44,travel=w*1.75;
 const lanes=[-.98,0,.98],phases=[0,.36,.72];
 for(let i=0;i<lines.length;i++){
   const lane=new T.Vector3(0,.025,lanes[i%lanes.length]).project(camera);
   const cx=(lane.x+1)*w/2,cy=(1-lane.y)*h/2;
   const along=(((flowPhase+phases[i%phases.length])%1+.5)%1-.5)*travel;
   const x=cx+ux*along-ux*length/2,y=cy+uy*along-uy*length/2;
   const el=lines[i];
   el.style.width=length+'px';
   el.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) rotate('+Math.atan2(uy,ux).toFixed(5)+'rad)';
 }
}
function frame(){if(!scheduled){scheduled=true;requestAnimationFrame(draw)}}
function status(show,word){
 $('arrival').dataset.run='';$('arrival').hidden=true;stage.classList.remove('loading');
 stage.classList.toggle('live',show);
 $('expand').hidden=!show;
 $('loadText').hidden=show;$('loadText').textContent=word||'';
 $('retryModel').hidden=show||!word||word==='加载车型中…';
}
function unavailable(){
 if(document.body.classList.contains('gallery'))gallery(false);
 status(false,'车模加载失败');
}
function modelFile(name){
 return new Promise((resolve,reject)=>loader.load('./viewer/'+name+'.glb',resolve,undefined,reject));
}
// Invert the sampled track so eased keyframes do not change reported travel.
function travelCurve(key,clip){
 const door=/^(fl|fr|rl|rr)$/.test(key);
 if(!door&&!/^w[fr][lr]$/.test(key))return null;
 const track=clip.tracks.find(t=>t.name.endsWith(door?'.quaternion':'.position'));
 if(!track)return null;
 const Type=door?T.Quaternion:T.Vector3, start=new Type().fromArray(track.values);
 const distances=Array.from(track.times,(_,i)=>{
   const q=new Type().fromArray(track.values,i*track.getValueSize());
   return door?start.normalize().angleTo(q.normalize())*180/Math.PI:q.distanceTo(start)
 });
 const end=distances[distances.length-1];if(!(end>0))return null;
 return {end,phase(fraction){
   const target=clamp(fraction,0,1)*end;
   if(!target)return 0;
   for(let i=1;i<distances.length;i++)if(distances[i]>=target){
      const v=(target-distances[i-1])/(distances[i]-distances[i-1]||1);
      return (track.times[i-1]+v*(track.times[i]-track.times[i-1]))/clip.duration
   }
   return 1
 }}
}
async function load(){
 const id=stage.dataset.model||'07',n=++version;
 if(document.body.classList.contains('gallery'))gallery(false);
 status(false,'加载车型中…');
 window.animateIcon($('arrival'),'intro'+id,2500,true);
 try{
    if(!renderer)await init();
    if(n!==version)return;
    cancelAnimationFrame(animTick);++tween;
    if(car){releaseKit();scene.remove(car);dispose(car);car=null}ready='';
    roadWheels=[];roadOn=false;stage.classList.remove("rolling");motion={};lamps=[];demo=false;mixer=null;entrance=null;lastSnapshot=null;LED=null;paintMaterial=null;
    const [body,tyres,brake]=id==='07'?[await modelFile('body07'),null,null]:await Promise.all([modelFile('body'+id),modelFile('rims'+id),modelFile('brake'+id)]);
    if(brake)body.scene.getObjectByName("CarDefault").children[0].add(brake.scene);
    if(id==='07'&&!body.scene.getObjectByName('gun')){
     const index=body.parser.json.nodes.findIndex(node=>node.name==='gun');
     if(index>=0){
      const plug=await body.parser.getDependency('node',index).catch(()=>null);
      if(plug){plug.name='gun';body.scene.add(plug)}
     }
    }
    const env=id==='07'&&stockEnv?await nativeLighting().catch(()=>stockEnv):stockEnv;
    if(n!==version){dispose(body.scene);if(tyres)dispose(tyres.scene);return}
    scene.environment=env||null;
    ready=id; paintButtons(id); let saved=0; try{saved=Number(localStorage.getItem('finish'+id))||0}catch(e){} choosePaint(saved,false);
    trimMaterials=[];profileKey='';car=prepare(body,tyres,id);syncProfile();
    scene.add(car);
    $('parts').hidden=false;
    angle=-.77;elev=.112;zoom=1;
    light=false;syncBody(true);syncRoad();
    document.body.classList.remove('lamplit');
    draw();status(true);
 }catch(e){if(n===version){console.warn('3D preview',e.message);unavailable()}}
}
let previousCamera,energyMotion=0;
function fadeBody(on){
 const seq=++energyMotion,material=paintMaterial;
 if(!material)return;
 const begin=performance.now(),initial=material.opacity;
 if(on){material.transparent=true;material.needsUpdate=true}
 function tick(now){
  if(seq!==energyMotion||paintMaterial!==material)return;
  const t=Math.max(0,Math.min(1,(now-begin)/(on?590:200)));
  material.opacity=initial+((on?.32:1)-initial)*t*t*(3-2*t);
  if(t<1)requestAnimationFrame(tick);
  else if(!on){material.transparent=false;material.needsUpdate=true}
  frame()
 }
 requestAnimationFrame(tick)
}
window.driveCamera=(key,duration=370,delay=0,cabinZoom=1.75)=>{
 if(key==='home'){
  if(paintMaterial?.transparent)fadeBody(false);
  if(previousCamera){pose(...previousCamera,duration,delay);previousCamera=null}if(roadOn)wake();
  return
 }
 previousCamera=[angle,elev,zoom];
 draw();
 if(key==='battery'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)fadeBody(true);
 if(key==='ac')pose(Math.PI/2,1.55,cabinZoom,duration,0,true);
 else if(key==='guard')pose(-.12,.18,1.04,850);
 else pose(0,.16,.99,525)
};
function pose(a,e=.112,z=1,duration=420,delay=0,cabin=false){
 const turn=++tween,start=performance.now()+delay,from=angle,el=elev,mag=zoom;
 const diff=Math.atan2(Math.sin(a-from),Math.cos(a-from));
 function tick(t){
   if(turn!==tween)return;
   if(t<start){requestAnimationFrame(tick);return}
   const phase=Math.min(1,(t-start)/(matchMedia("(prefers-reduced-motion: reduce)").matches?1:duration)),k=1-Math.pow(1-phase,3);
   const orbit=cabin?T.MathUtils.smoothstep(phase,0,.84):k;
   const approach=cabin?T.MathUtils.smoothstep(phase,.29,1):k;
   angle=from+diff*orbit;elev=el+(e-el)*orbit;zoom=mag+(z-mag)*approach;
   draw();
   if(phase<1)requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
let roadWheels=[],roadOn=false,roadPhase=0,flowPhase=0,roadHome;
function syncRoad(){
 const moving=!!window.driveActive&&!!ready&&!document.hidden&&!document.body.classList.contains('gallery')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(roadOn===moving)return;
 roadOn=moving;stage.classList.toggle('rolling',moving);
 if(moving)roadHome=previousCamera||[angle,elev,zoom];
 const next=moving?[.91,.104,.98]:roadHome;
 if(next){if(previousCamera)previousCamera=next;else pose(...next,840)}
 wake()
}
window.addEventListener('drivemode',syncRoad);
function wake(){
 cancelAnimationFrame(animTick);
 let last=performance.now();
 function step(t){
   const dt=Math.max(0,t-last)/1000;last=t;let more=false;
   if(entrance){
     const e=entrance,phase=Math.min(1,Math.max(0,t-e.t)/(1000*e.duration));
     e.shell.quaternion.fromArray(e.sample.evaluate(phase*e.duration));
     if(phase<1)more=true;else entrance=null;
   }
   for(const x of Object.values(motion)){
     const duration=x.a.getClip().duration,delta=x.to-x.pos;
     // Keep a short vent movement visible. Identical reports must not restart the glass.
     if(x.glass){
       if(!x.travel||x.travel.target!==x.to||delta===0){
         x.travel={from:x.pos,target:x.to,elapsed:0,duration:.6+2.2*Math.abs(delta)}
       }
       const a=x.travel;
       const u=Math.min(1,(a.elapsed+=dt)/a.duration);
       x.pos=u===1?x.to:a.from+(a.target-a.from)*u*u*(3-2*u)
     }else x.pos+=Math.sign(delta)*Math.min(Math.abs(delta),dt/Math.max(.01,duration));
     x.a.time=(x.curve?x.curve.phase(x.pos):x.pos)*duration;
     if(Math.abs(x.to-x.pos)>1e-5)more=true;else x.pos=x.to;
   }
   if(roadOn&&!document.hidden&&stage.closest('#home')){
     roadPhase=(roadPhase+dt*1.15)%1;
     flowPhase=(flowPhase+dt*.62)%1;
     for(const wheel of roadWheels)wheel.time=roadPhase*wheel.getClip().duration;
     kit?.wheelMixer.update(0);
     more=true
   }
   if(mixer)mixer.update(0);draw();if(more)animTick=requestAnimationFrame(step);
 }
 animTick=requestAnimationFrame(step)
}
function indicator(){
 stage.classList.toggle('demo',demo);
 for(const b of partButtons)b.classList.toggle('selected',b.dataset.part.split(',').some(k=>motion[k]?.to>0));
 $('lamps').classList.toggle('selected',light);
 document.body.classList.toggle('lamplit',demo&&light);
 const snap=window.carSnapshot||{};
 $('modeHint').textContent=demo?'本地演示 · 点击右上角复位':!snap.read||!snap.reported?'车型预览':'车况快照 · '+snap.time+' · 未上报部件按默认姿态';
}
let flashTimer,flashPhase=false,hazardTimer=null,hazardPhase=false;
function updateHazard(snap){
 const p=snap?.pose||{};
 const active=!!snap?.read&&(p.hazard===100||p.left===100||p.right===100);
 if(!active||document.hidden){
  clearTimeout(hazardTimer);hazardTimer=null;hazardPhase=false;return
 }
 if(hazardTimer)return;
 hazardPhase=true;
 function tick(){
  hazardPhase=!hazardPhase;
  const current=lastSnapshot?.pose||{};
  if(document.hidden||!lastSnapshot?.read||(current.hazard!==100&&current.left!==100&&current.right!==100)){hazardPhase=false;hazardTimer=null}
  else hazardTimer=setTimeout(tick,390);
  illuminate();frame()
 }
 hazardTimer=setTimeout(tick,390)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateHazard(lastSnapshot)});
function flashFeedback(active){
 clearTimeout(flashTimer);
 let step=0;
 function tick(){
  flashPhase=active&&step%2===0&&step<6;
  illuminate();frame();
  if(active&&step++<6)flashTimer=setTimeout(tick,295)
 }
 tick()
}
window.addEventListener('vehicleFeedback',({detail})=>{
 if(!lastSnapshot?.read||detail.vid!==lastSnapshot.vid||!ready)return;
  if(detail.action==='panic_vehicle'){
    flashFeedback(detail.value>0)
 }
 if(detail.action==='charge_lid_gate'&&!demo&&motion.port&&[1,-1].includes(detail.value)){
   motion.port.to=detail.value===1?1:0;
   wake()
 }
});
function illuminate(){
 const p=lastSnapshot?.pose||{};
 const dipped=p.low===100||p.high===100;
 const front=p.day===100||p.position===100||dipped;
 // Position lamps, matrix panels, turn indicators and the centre stop
 // lamp are distinct meshes in Venus. The indicators share only the clock.
 const flash=flashPhase&&p.hazard!==100&&p.left!==100&&p.right!==100;
 const states={
   day:front||flashPhase,low:p.low===100||flashPhase,high:p.high===100,
   tail:p.tail==null?(p.position===100||dipped):p.tail===100,
   left:flash||hazardPhase&&(p.hazard===100||p.left===100),
   right:flash||hazardPhase&&(p.hazard===100||p.right===100),
   reverse:p.reverse===100,brake:p.brake===100,fog:p.fog===100
 };
 for(const {key,m,lens,back,side} of lamps){
   const enabled=demo?light&&['tail','day','low'].includes(key):side?p[side]===100:states[key];
   const turn=key==='left'||key==='right';
   const red=['tail','pixel','brake','fog'].includes(key);
   lens.visible=!!enabled;
   if(back){
     const clr=turn?0xffab18:key==='tail'?0xff1224:red?0xff2431:0xe3fbff;
     lens.material.color.setHex(clr);
     lens.material.opacity=key==='tail'?.78:1;
     m.emissive.setHex(clr);
     m.emissiveIntensity=enabled?(key==='tail'?1.25:2.5):0;
     m.color.setHex(enabled?clr:key==='pixel'?0x28171c:red?0x500712:0x302830);
   }else{
     m.emissiveIntensity=enabled?(key==='day'?5:3):0;
     m.color.setHex(enabled?turn?0xff7000:0xcafaff:0x242933)
   }
 }
 if(LED){LED.emissive.setHex(light?0xc4ecff:0);LED.emissiveIntensity=light?2:0}
}
function syncBody(force=false){
 const snap=window.carSnapshot||{pose:{}};
 const gun=car?.getObjectByName('gun');
 const plugged=!!ready&&(window.previewPlug||snap.read&&snap.dc===true);
 if(gun)gun.visible=!!plugged;
 if(!force&&demo&&document.body.classList.contains('gallery')&&snap.vid===lastSnapshot?.vid&&snap.read===lastSnapshot?.read)return;
 if(!force&&demo&&snap.vid===lastSnapshot?.vid&&snap.read===lastSnapshot?.read&&snap.pose===lastSnapshot?.pose)return;
 if(!force&&!demo&&snap.dc===lastSnapshot?.dc&&snap.pose===lastSnapshot?.pose&&snap.read===lastSnapshot?.read&&snap.vid===lastSnapshot?.vid)return;
 const changed=snap.vid!==lastSnapshot?.vid;
 if(changed&&document.body.classList.contains('gallery')){draftColor=null;document.body.classList.remove('gallery');syncProfile(true)}
 if(changed||!snap.read){clearTimeout(flashTimer);flashPhase=false}
 demo=false;light=false;lastSnapshot=snap;updateHazard(snap);
 for(const [k,x] of Object.entries(motion)){
   const v=k==='port'&&plugged?100:snap.pose[k];x.to=Number.isFinite(v)&&v>=0&&v<=100?v/100:0;
   const degrees=snap.angles?.[k];
   if(x.curve&&Number.isFinite(degrees)&&degrees>0&&degrees<=85)x.to=Math.min(1,degrees/x.curve.end);
   if(changed||!snap.read)x.pos=x.to;
 }
 illuminate();indicator();wake()
}
function syncProfile(force=false){
 const snap=window.carSnapshot||{},profile=snap.profile||{};
 const key=[ready,snap.vid,profile.exterior,profile.interior,JSON.stringify(profile.customPaint)].join('|');
 if(!force&&key===profileKey)return;
 profileKey=key;
 const idx=paints.findIndex(([name])=>name===profile.exterior);
 const custom=profile.customPaint,rgb=custom?.rgb;
 const synced=snap.read&&Array.isArray(rgb)&&rgb.length===3&&rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
 const configured=snap.read&&(idx>=0||synced);
 $('factoryPaint').hidden=false;
 if(!kit||!ready)return;
 if(kit.vid!==snap.vid){kit.vid=snap.vid;draftColor=null;kit.draft=null}
 applyKit(kit.draft||savedKit());
 choosePaint(configured?idx:0,false);
 if(synced&&paintMaterial){
  paintMaterial.color.setRGB(...rgb);
  paintMaterial.metalness=custom.metal?.78:.38;
  paintMaterial.roughness=.24;
  paintMaterial.envMapIntensity=.65;
  paintMaterial.clearcoat=.44;
  for(const button of $('paints').children)button.classList.remove('selected');
  $('paintName').textContent='车机自定义车漆'+(profile.interior?' · '+profile.interior+'内饰':'');
  frame()
 }else if(configured)$('paintName').textContent=profile.exterior+' · '+(profile.interior?profile.interior+'内饰 · ':'')+'车辆配置'
 applyColor(draftColor||savedColor())
}
let draftColor=null;
function paintKey(){return 'jy'+ready+'.paint.'+(window.carSnapshot?.vid||'')}
function savedColor(){
 if(!window.carSnapshot?.vid)return null;
 try{const c=JSON.parse(localStorage.getItem(paintKey()));return c&&c.h>=0&&c.h<=360&&c.s>=0&&c.s<=1&&c.v>=0&&c.v<=1?c:null}catch{return null}
}
function hsv(h,s,v){
 const channel=n=>{const k=(n+h/60)%6;return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1))))};
 return [channel(5),channel(3),channel(1)]
}
function colorFromModel(){
 const hex=paintMaterial?.color.getHex()??0x23bfa2;
 const [r,g,b]=[hex>>16,(hex>>8)&255,hex&255],v=Math.max(r,g,b),d=v-Math.min(r,g,b);
 return {h:d?((v===r?(g-b)/d:v===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360:0,s:v?d/v:0,v:v/255}
}
function applyColor(c){
 if(!paintMaterial||!c)return;
 const [r,g,b]=hsv(c.h,c.s,c.v);
 const code=(r<<16)|(g<<8)|b;
 paintMaterial.color.setHex(code);paintMaterial.roughness=.24;paintMaterial.metalness=.72;paintMaterial.envMapIntensity=.78;
 $('paintName').textContent='#'+code.toString(16).padStart(6,'0').toUpperCase();
 $('paintLevel').value=Math.round(c.v*100);$('paintPct').textContent=$('paintLevel').value+'%';
 const a=c.h*Math.PI/180;
 $('paintThumb').style.left=(50+49*c.s*Math.cos(a))+'%';$('paintThumb').style.top=(50+49*c.s*Math.sin(a))+'%';
 $('paintThumb').style.backgroundColor=$('paintName').textContent;
 $('paintLevel').style.setProperty('--paint','rgb('+hsv(c.h,c.s,1).join(',')+')');
 frame()
}
function buildWheel(){
 const wheel=$('paintWheel'),ctx=wheel.getContext('2d'),n=wheel.width,q=n/2,pixels=ctx.createImageData(n,n);
 for(let i=0;i<n*n;i++){
   const x=i%n-q,y=Math.floor(i/n)-q,r=Math.hypot(x,y)/q;if(r>1)continue;
   const rgb=hsv((Math.atan2(y,x)*180/Math.PI+360)%360,r,1);
   pixels.data.set([...rgb,255],4*i)
 }
 ctx.putImageData(pixels,0,0);
 function pick(e){paintDirty=true;
  const r=wheel.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  draftColor={h:(Math.atan2(y,x)*180/Math.PI+360)%360,s:Math.min(1,Math.hypot(x,y)*2),v:+$('paintLevel').value/100};
  applyColor(draftColor)
 }
 wheel.onpointerdown=e=>{wheel.setPointerCapture(e.pointerId);pick(e)};
 wheel.onpointermove=e=>{if(wheel.hasPointerCapture(e.pointerId))pick(e)};
 $('paintLevel').oninput=e=>{paintDirty=true;draftColor={...(draftColor||colorFromModel()),v:+e.target.value/100};applyColor(draftColor)};
 $('savePaint').onclick=()=>{
  if(!window.carSnapshot?.vid)return window.tip('请先选择车辆');
  if(!plateInput()){showTab('plate');$('plateNumber').focus();return}
  if(kit.requested!==kit.applied)return window.tip('请等待素材加载完成');
  try{
   if(paintDirty)localStorage.setItem(paintKey(),JSON.stringify(draftColor));
   localStorage.setItem(kitKey(),JSON.stringify(kit.draft));
   gallery(false);window.tip('已保存本机车模外观')
  }catch{window.tip('无法保存，请检查本机存储')}
 };
 $('factoryPaint').onclick=()=>{
  localStorage.removeItem(paintKey());localStorage.removeItem(kitKey());gallery(false);window.tip('已恢复车辆配置')
 }
}
buildWheel();
const finishDisc=$('paintWheel').cloneNode(false),brightness=$('paintLevel').cloneNode(false);
finishDisc.id='finishDisc';finishDisc.setAttribute('aria-label','轮毂与卡钳调色盘');
brightness.id='rimBrightness';brightness.setAttribute('aria-label','配色明暗');
finishDisc.getContext('2d').drawImage($('paintWheel'),0,0);
const colors=document.createElement('div'),tools=document.createElement('div'),tabs=document.createElement('div');
colors.className='rimStudio';tabs.className='finishRow';
tools.append(tabs,brightness);colors.append(finishDisc,tools);finishRoot.append(colors);
let channel='rimColor',hue=0,saturation=0,paintTick;
function selectFinish(key){
 channel=key;
 for(const btn of tabs.children)btn.classList.toggle('chosen',btn.dataset.channel===key);
 const hex=kit?.draft?.[channel]||'stock';
 const [r,g,b]=new T.Color(hex==='stock'?'#cccccc':hex).convertLinearToSRGB().toArray();
 const v=Math.max(r,g,b),delta=v-Math.min(r,g,b);
 hue=delta?((v===r?(g-b)/delta:v===g?2+(b-r)/delta:4+(r-g)/delta)*60+360)%360:0;
 saturation=v?delta/v:0;brightness.value=Math.round(v*100);markFinish()
}
function markFinish(){
 const rgb=hsv(hue,saturation,brightness.value/100);
 const hex='#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('');
 colors.style.setProperty('--chip',hex);
 colors.style.setProperty('--dx',58+58*saturation*Math.cos(hue*Math.PI/180)+'px');
 colors.style.setProperty('--dy',50+50*saturation*Math.sin(hue*Math.PI/180)+'%');
 return hex
}
for(const [key,name] of [['rimColor','主色'],['rimColor2','拼色'],['calColor','卡钳']]){
 const btn=document.createElement('button');btn.textContent=name;btn.dataset.channel=key;btn.onclick=()=>selectFinish(key);tabs.append(btn)
}
function shadeFinish(){
 if(!kit?.draft)return;
 kit.draft[channel]=markFinish();cancelAnimationFrame(paintTick);
 paintTick=requestAnimationFrame(()=>{if(kit?.draft)applyKit(kit.draft)})
}
brightness.oninput=shadeFinish;
finishDisc.onpointerdown=e=>{finishDisc.setPointerCapture(e.pointerId);finishDisc.onpointermove(e)};
finishDisc.onpointermove=e=>{
 if(!finishDisc.hasPointerCapture(e.pointerId))return;
 const r=finishDisc.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
 hue=(Math.atan2(y,x)*180/Math.PI+360)%360;saturation=Math.min(1,2*Math.hypot(x,y));shadeFinish()
};

window.addEventListener('plugpreview',()=>syncBody(true));
window.addEventListener('bodyupdate',()=>{syncProfile();syncBody();frame()});
for(const b of partButtons)b.onclick=()=>{
 const keys=b.dataset.part.split(',');if(!motion[keys[0]])return;
 demo=true;
 const open=!keys.some(k=>motion[k].to>0);
 for(const k of keys)motion[k].to=open?1:0;
 if(open)pose(({port:.78,wing:.9,rear:.92,hood:-.88,fr:-2.5,rr:-2.87,fl:-.57,rl:.35,wfl:0,ml:-.69})[keys[0]],.18,1);
 indicator();illuminate();wake()
};
function showTab(tab){
 $('viewerBar').dataset.tab=tab;
 if(tab==='caliper')selectFinish('calColor');
 if(tab==='wheel'&&channel==='calColor')selectFinish('rimColor');
 for(const b of document.querySelectorAll('[data-custom]'))b.setAttribute('aria-pressed',String(b.dataset.custom===tab));
 $('viewerBar').scrollTop=0;
 if(!kit)return;
 if(demo)syncBody(true);
 if(tab==='trim'){
  demo=true;
  for(const key of ['fl','rl','wfl','wrl'])motion[key].to=1;
  pose(-.25,.38,1.12);indicator();wake()
 }else if(tab==='wheel'||tab==='caliper')pose(-.23,.08,1.03);
 else if(tab==='plate')pose(-pi/2,.07,1.25);
 else pose(-.77)
}
for(const b of document.querySelectorAll('[data-custom]'))b.onclick=()=>showTab(b.dataset.custom);
for(const b of document.querySelectorAll('[data-trim],[data-rim]'))b.onclick=()=>{
 if(!kit?.draft)return;
 if(b.dataset.rim)kit.draft.wheel=b.dataset.rim;
 else kit.draft.trim=b.dataset.trim==='auto'?null:Number(b.dataset.trim);
 applyKit(kit.draft)
};
function plateInput(){
 const input=$('plateNumber');
 const number=input.value.trim().toUpperCase().replace(/[·•.\s-]/g,'');
 if(!kit?.draft)return false;
 const valid=!number||platePattern.test(number);
 input.setAttribute('aria-invalid',String(!valid));
 $('plateHelp').textContent=valid?'仅显示在本机车模上，留空恢复原厂标识':'请输入省份简称、城市字母和六位字母或数字';
 if(valid){kit.draft.plate=number;drawPlate(kit,number)}
 return valid
}
$('plateNumber').oninput=plateInput;
$('plateClear').onclick=()=>{$('plateNumber').value='';plateInput()};
$('plateRear').onclick=()=>pose(pi/2,.09,1.35);
$('plateFront').onclick=()=>pose(-pi/2,.08,1.35);
function gallery(open){
 if(!kit||!car)return;
 document.body.classList.toggle('gallery',open);
 active.clear();frame();paintDirty=false;
 if(!open){
  $('plateNumber').blur();$('plateNumber').value='';kit.draft=null;draftColor=null;
  syncProfile(true);syncBody(true);pose(-.77)
 }else{
  kit.draft=savedKit();selectFinish(channel);$('plateNumber').value=kit.draft.plate;plateInput();
  draftColor=savedColor()||colorFromModel();applyColor(draftColor);showTab('paint')
 }
 syncRoad()
}
function choosePaint(idx,save=true){
 paint=paints[idx]?idx:0;
 
 if(paintMaterial){
  paintMaterial.color.setHex(paints[paint][1]);
  const green=paints[paint][0]==='极光绿';
  paintMaterial.metalness=green?.72:.70;
  paintMaterial.roughness=green?.26:.24;
  paintMaterial.clearcoat=green?.32:.82;
  paintMaterial.envMapIntensity=green?.68:1
 }
 Array.from($('paints').children).forEach((b,i)=>b.classList.toggle('selected',i===paint));
 $('paintName').textContent=paints[paint][0]+(save&&ready==='07'?' · 预览':'');frame();
}
function paintButtons(id){
 paints=id==='01'?marsPaints:venusPaints;
 $('paints').replaceChildren();
paints.forEach(([name,color],idx)=>{
 const b=document.createElement('button');
 b.style.backgroundColor='#'+color.toString(16).padStart(6,'0');
 b.setAttribute('aria-label',name);b.onclick=()=>{paintDirty=true;choosePaint(idx);draftColor=colorFromModel();applyColor(draftColor)};
 $('paints').appendChild(b);
});
}
$('expand').onclick=()=>gallery(true);
$('leave').onclick=()=>gallery(false);
$('reset').onclick=()=>{syncBody(true);pose(-.77)};
$('lamps').onclick=()=>{demo=true;light=!light;illuminate();indicator();frame()};
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>pose(({front:-pi/2,side:0,back:pi/2})[b.dataset.view]);
let moved=0,previous=0;
function distance(){const [p,q]=Array.from(active.values());return Math.hypot(p.x-q.x,p.y-q.y)}
canvas.onpointerdown=e=>{
 tween++;canvas.setPointerCapture(e.pointerId);
 active.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(active.size===1)moved=0;
 if(active.size===2){previous=distance();moved=100}
};
canvas.onpointermove=e=>{
 const point=active.get(e.pointerId);if(!point)return;
 const dx=e.clientX-point.x,dy=e.clientY-point.y;
 point.x=e.clientX;point.y=e.clientY;
 moved+=Math.abs(dx)+Math.abs(dy);
 const full=document.body.classList.contains('gallery');
 if(active.size===2&&full){
   const d=distance();if(previous>2)zoom=clamp(zoom*d/previous,.84,1.85);previous=d;
 }else{
   angle-=dx*5/stage.clientWidth;
   if(full)elev=clamp(elev+dy*.005,.05,.86)
 }
 frame();
};
canvas.onpointercancel=e=>active.delete(e.pointerId);
canvas.onpointerup=e=>{
 active.delete(e.pointerId);
 if(!active.size&&moved<7&&!document.body.classList.contains('gallery'))gallery(true);
};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
$('retryModel').onclick=()=>location.reload();
window.addEventListener('changevehicle',load);
window.addEventListener('resize',frame);
document.addEventListener('visibilitychange',()=>{if(document.hidden){updateHazard(null);flashFeedback(false)}});
document.querySelectorAll('[data-go]').forEach(e=>e.addEventListener('click',frame));
if(window.ResizeObserver)new ResizeObserver(frame).observe(stage);
load();
