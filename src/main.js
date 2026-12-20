import * as T from 'three';
import {Actor,World,clamp,damp} from './world.js';
import {campus} from './campus.js';
import {wind} from './foliage.js';
import {lightScene} from './art.js';
import {makeLens} from './lens.js';
import {loadAssets} from './textures.js';
import {sites,gatePins,placeName} from './places.js';
import {$,atlas} from './ui.js';
import {winter} from './winter.js';
import {ambience} from './sound.js';

const loading=$('loading'),splash=$('splash');
$('retry').onclick=()=>location.reload();
const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
function failed(err){
  console.error(err);
  splash.hidden=false;
  loading.textContent=String(err).includes('WebGL')?'此设备需要支持 WebGL 2。请用已开启硬件加速的 Chrome、Edge 或 Safari 打开。':'校园加载失败，请尝试刷新或换用系统浏览器。';
  $('retry').hidden=false;
}
async function run(){
  const canvas=$('game'),coarse=matchMedia('(pointer:coarse)').matches;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed(Error('Graphics context lost'));});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.055,425);
  const light=lightScene(scene,renderer),draw=makeLens(renderer);
  const world=new World(),walker=new Actor(),audio=ambience();
  const map=atlas(walker,start);
  loading.textContent='正在铺上积雪…';await tick();
  await loadAssets();
  loading.textContent='正在布置校园…';await tick();
  const site=campus(scene,world);
  const snow=winter(scene,site);
  const batches=scene.children.filter(o=>o.userData.range);
  const water=scene.children.find(o=>o.userData.water);
  const keys=new Set(),stick={x:0,z:0};
  let home=true,panel='',gate=0,origin=0,mood=0,level=1,quality=0,sensitivity=1;
  let locked=false,freeMouse=false,lookId=null,moveId=null,px=0,py=0,sound=true,shot=false;
  let seconds=0,last=0,steps=0,avg=16,auto=1,eye=1.7,hint=0,toast,copyTimer,focusFrom;
  const labels=['雪日','暮雪','夜雪'];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('sway').checked=!reduced;
  if(reduced){level=0;$('flakes').value='0';}
  function resize(){
    const w=innerWidth,h=innerHeight;
    const limit=quality===2?.80:quality===1?1.65:(coarse?1.1:1.27)*auto;
    const budget=quality===1?4120000:coarse?1440000:2560000;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,limit,Math.sqrt(budget/(w*h))));
    renderer.shadowMap.enabled=quality!==2&&(quality===1||auto>.64);
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  resize();window.addEventListener('resize',resize);
  function notify(message,duration=2100){
    clearTimeout(toast);$('notice').textContent=message;$('notice').hidden=false;
    toast=setTimeout(()=>$('notice').hidden=true,duration);
  }
  function clear(){
    keys.clear();lookId=moveId=null;stick.x=stick.z=0;
    $('stick').firstElementChild.style.transform='';
  }
  function lock(){
    if(coarse||freeMouse||innerWidth<=990||document.pointerLockElement||!canvas.requestPointerLock)return;
    try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
  }
  function release(){if(document.pointerLockElement)document.exitPointerLock();}
  function choose(i){
    gate=i;walker.spawn(i);
    [...$('gates').children].forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
  }
  gatePins.forEach((_,i)=>{
    const b=document.createElement('button');b.textContent=sites[i].name;
    b.onclick=()=>choose(i);$('gates').append(b);
  });
  function start(i){
    for(const el of [$('home'),$('hud'),document.querySelector('.toolbar')])el.inert=false;
    origin=i;walker.spawn(i);eye=1.7;home=false;panel='';
    if(i<gatePins.length)gate=i;
    $('shade').hidden=true;document.body.className='playing';
    document.activeElement?.blur();clear();audio.play(true);map.update();
    hint=7;$('keys').classList.remove('faded');lock();
    notify('已到达 · '+sites[i].name,1600);
  }
  function show(name){
    if(!panel)focusFrom=document.activeElement;
    panel=name;clear();release();audio.play(false);
    for(const el of [$('home'),$('hud'),document.querySelector('.toolbar')])el.inert=true;
    document.body.classList.remove('hiddenUI');
    $('notice').hidden=true;$('shade').hidden=false;
    document.querySelector('.dialog').classList.toggle('wide',name==='atlas');
    for(const k of ['paused','atlas','guide'])$(k).hidden=k!==name;
    $('heading').textContent={paused:'暂停漫游',atlas:'校园地图',guide:'操作与设置'}[name];
    if(name==='atlas')map.show(home?gate:origin);
    $('shade').querySelector('.dialog').scrollTop=0;
    $(name==='paused'?'resume':'close').focus({preventScroll:true});
  }
  function back(){
    if(panel==='guide'&&!home){show('paused');return;}
    for(const el of [$('home'),$('hud'),document.querySelector('.toolbar')])el.inert=false;
    panel='';$('shade').hidden=true;clear();
    if(!home){lock();audio.play(true);}
    else focusFrom?.focus({preventScroll:true});
  }
  document.addEventListener('pointerlockchange',()=>{
    const prev=locked;locked=document.pointerLockElement===canvas;
    document.body.classList.toggle('locked',locked);
    if(prev&&!locked&&!home&&!panel&&!freeMouse)show('paused');
    if(locked&&(panel||home))release();
  });
  $('start').onclick=()=>start(gate);
  $('choose').onclick=$('openMap').onclick=$('radar').onclick=()=>show('atlas');
  $('openHelp').onclick=$('help').onclick=()=>show('guide');
  $('pause').onclick=()=>show('paused');
  $('reset').onclick=()=>start(origin);
  $('resume').onclick=$('close').onclick=back;
  $('shade').onclick=e=>{if(e.target===$('shade'))back();};
  $('exit').onclick=()=>{
    for(const el of [$('home'),$('hud'),document.querySelector('.toolbar')])el.inert=false;
    home=true;panel='';$('shade').hidden=true;audio.play(false);
    document.body.className='menu';choose(gate);clear();release();
  };
  $('copyQQ').onclick=async()=>{
    const number=$('qqNumber'),label=$('qqLabel');clearTimeout(copyTimer);
    try{await navigator.clipboard.writeText(number.textContent);label.textContent='已复制';}
    catch{number.style.userSelect='text';window.getSelection()?.selectAllChildren(number);label.textContent='手动复制';}
    copyTimer=setTimeout(()=>label.textContent='作者 QQ',2100);
  };
  $('sound').onclick=()=>{
    sound=!sound;audio.set(sound);
    $('sound').querySelector('use').setAttribute('href',sound?'#soundOn':'#soundOff');
    $('sound').title=sound?'关闭声音':'开启声音';
    $('sound').setAttribute('aria-label',$('sound').title);
    notify(sound?'已开启漫游声音':'已静音');
  };
  if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
  $('fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{notify('此浏览器暂不支持全屏');}
  };
  function timeOfDay(next){
    mood=next;$('day').value=String(mood);$('timeLabel').textContent=labels[mood];
  }
  $('day').onchange=e=>timeOfDay(+e.target.value);
  $('flakes').onchange=e=>level=+e.target.value;
  $('quality').onchange=e=>{quality=+e.target.value;auto=1;avg=16;steps=0;resize();};
  $('sensitivity').oninput=e=>sensitivity=+e.target.value;
  function capture(){
    shot=false;
    const name='云逛燕理-'+placeName(walker.position.x,walker.position.z)+'-'+labels[mood];
    canvas.toBlob(blob=>{
      if(!blob){notify('当前浏览器无法保存照片');return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.download=name+'.jpg';a.href=url;document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),15000);
      notify('已拍摄 · '+labels[mood]);
    },'image/jpeg',.94);
  }
  $('photo').onclick=()=>shot=true;
  function turn(dx,dy){
    walker.yaw-=dx*.0031*sensitivity;walker.pitch=clamp(walker.pitch-dy*.0031*sensitivity,-1.43,1.50);
  }
  addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code;
    if(k==='Tab'&&panel){
      const buttons=[...$('shade').querySelectorAll('input,button,select')].filter(b=>b.getClientRects().length);
      if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1)?.focus();}
      if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus();}
      return;
    }
    if(k==='Escape'||k==='KeyP'){
      if(!e.repeat){if(panel)back();else if(!home)show('paused');}return;
    }
    if(k==='KeyM'&&!e.repeat){if(panel==='atlas')back();else if(!panel)show('atlas');return;}
    if(k==='KeyH'&&!e.repeat){if(panel==='guide')back();else show('guide');return;}
    if(panel)return;
    if(k==='KeyT'&&!e.repeat)timeOfDay((mood+1)%3);
    if(home){
      if(e.repeat)return;
      if(k==='Enter'&&document.activeElement?.tagName!=='BUTTON')start(gate);
      if(k==='ArrowLeft'||k==='ArrowRight')choose((gate+(k==='ArrowRight'?1:-1)+gatePins.length)%gatePins.length);
      return;
    }
    if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
    keys.add(k);if(e.repeat)return;
    if(k==='Space')walker.jump();
    if(k==='KeyL'){
      freeMouse=locked;
      if(locked){release();notify('鼠标已释放，拖动画面转向');}
      else lock();
    }
    if(k==='KeyF')document.body.classList.toggle('hiddenUI');
    if(k==='KeyG')shot=true;
    if(k==='KeyR')start(origin);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  function blur(){clear();if(!home&&!panel)show('paused');}
  addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(home||panel||locked||lookId!==null)return;
    lookId=e.pointerId;px=e.clientX;py=e.clientY;canvas.setPointerCapture(lookId);
  };
  document.addEventListener('mousemove',e=>{if(locked&&!home&&!panel)turn(e.movementX,e.movementY);});
  canvas.onpointermove=e=>{
    if(lookId!==e.pointerId||locked)return;
    const k=e.pointerType==='touch'?1.8:1;
    turn((e.clientX-px)*k,(e.clientY-py)*k);px=e.clientX;py=e.clientY;
  };
  function steer(e){
    if(e.pointerId!==moveId)return;
    const r=$('stick').getBoundingClientRect(),x=e.clientX-r.x-r.width*.5,z=e.clientY-r.y-r.height*.5;
    const len=Math.max(Math.hypot(x,z),r.width*.37);
    stick.x=x/len;stick.z=-z/len;
    $('stick').firstElementChild.style.transform='translate('+stick.x*73+'%,'+(-stick.z*73)+'%)';
  }
  $('stick').onpointerdown=e=>{moveId=e.pointerId;$('stick').setPointerCapture(moveId);steer(e);};
  $('stick').onpointermove=steer;
  $('jump').onpointerdown=()=>walker.jump();
  function up(e){
    if(lookId===e.pointerId)lookId=null;
    if(moveId===e.pointerId){moveId=null;stick.x=stick.z=0;$('stick').firstElementChild.style.transform='';}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])addEventListener(event,up);
  function menuCamera(){
    const s=sites[gate],yaw=s.yaw,aspect=camera.aspect,portrait=aspect<.87;
    const distance=portrait?Math.min(41,23/aspect):Math.max(30.2,41/aspect);
    const side=portrait?.24:-1.25,fov=portrait?63:43,th=Math.tan(fov*Math.PI/360);
    camera.position.set(s.pin[0]+Math.sin(yaw)*distance+Math.cos(yaw)*side,1.81,
      s.pin[1]+Math.cos(yaw)*distance-Math.sin(yaw)*side);
    const offset=portrait?0:Math.atan(.34*th*Math.min(2.2,aspect));
    camera.rotation.set(portrait?.084:gate===0?.052:.036,yaw+Math.atan(side/distance)+offset,0,'YXZ');
    camera.fov=fov;
  }
  function walk(dt){
    const key=k=>+keys.has(k);
    walker.yaw+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.92*sensitivity;
    walker.pitch=clamp(walker.pitch+(key('ArrowUp')-key('ArrowDown'))*dt*1.37*sensitivity,-1.43,1.5);
    const side=key('KeyD')-key('KeyA')+stick.x,forward=key('KeyW')-key('KeyS')+stick.z;
    const fast=key('ShiftLeft')||key('ShiftRight')||Math.hypot(stick.x,stick.z)>.96;
    for(let l=dt;l>0;l-=1/90)walker.walkStep(world,Math.min(l,1/90),side,forward,fast);
    audio.step(walker);
    const p=walker.position,goal=p.y+1.7;
    eye=walker.onGround&&Math.abs(eye-goal)<.54?damp(eye,goal,18,dt):goal;
    camera.position.copy(p);
    camera.position.y=eye+($('sway').checked&&walker.onGround?.018*walker.walk*Math.sin(walker.stride*2):0);
    camera.rotation.set(walker.pitch,walker.yaw,0,'YXZ');
    camera.fov=67+Math.max(0,.88-camera.aspect)*26;
    if(hint>0&&(hint-=dt)<=0)$('keys').classList.add('faded');
    if(Math.floor(12*seconds)!==Math.floor(12*(seconds-dt)))map.update();
  }
  function frame(now){
    if(document.hidden){last=0;requestAnimationFrame(frame);return;}
    const dt=last?Math.min(.084,(now-last)*.001):.016;last=now;
    if(!quality&&!panel){
      avg=avg*.955+dt*45;
      if(++steps>145){
        const q=avg>32?Math.max(.6,auto-.2):avg<19?Math.min(1,auto+.1):auto;
        steps=0;if(q!==auto){auto=q;resize();}
      }
    }
    seconds+=dt;world.time=seconds;
    if(home)menuCamera();else if(!panel)walk(dt);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const p=camera.position;
    light(camera,p,seconds,home,mood);
    snow(seconds,mood,level,canvas.height,quality);
    water.userData.mirror=quality!==2&&auto>.71;
    water.material.uniforms.time.value=seconds*.42;wind.value=seconds*.42;
    const distance=quality===2?120:home?172:quality===1?251:auto>.77?203:163;
    for(const b of batches){
      const r=b.userData.range;b.visible=(r.x-p.x)**2+(r.z-p.z)**2<(Math.min(distance,r.far)+r.reach)**2;
    }
    draw(scene,camera,mood,quality,auto);
    if(shot)capture();
    if(!splash.hidden)splash.hidden=true;
    requestAnimationFrame(frame);
  }
  choose(0);loading.textContent='正在点亮校园…';await tick();frame(performance.now());
}
run().catch(failed);
