(() => {
  'use strict';
  const $=id=>document.getElementById(id), yard=$('yard'), T=window.THREE;
  const controls=[
    ['走行',['前進','W','KeyW','travel',1],['後退','S','KeyS','travel',-1]],
    ['履帯旋回',['左','A','KeyA','turn',1],['右','D','KeyD','turn',-1]],
    ['上部旋回',['左','Q','KeyQ','slew',1],['右','E','KeyE','slew',-1]],
    ['ブーム',['上げ','↑','ArrowUp','boom',1],['下げ','↓','ArrowDown','boom',-1]],
    ['アーム',['引く','←','ArrowLeft','arm',-1],['伸ばす','→','ArrowRight','arm',1]],
    ['バケット',['巻く','Z','KeyZ','curl',-1],['開く','X','KeyX','curl',1]]
  ];
  const keys=new Set(), fingers=new Map(), actions=new Map(),pad=[];
  const banks=[document.createElement('div'),document.createElement('div')];
  banks.forEach(b=>{b.className='bank';$('controls').append(b);});
  let screen='menu',selected=0,sim,view=0,audioOn=true,audioCtx,mixer;
  let azimuth=.94,elevation=.40,zoom=15,cabAngle=0,cabTilt=-.10,drag=null;
  let renderer,scene,camera,rig,site,project,camReady=false,previousTime=0,lag=0,uiTime=0;
  let demo=null,assisted=false,betweenJobs=0;
  const cameraPoint=new T.Vector3(),look=new T.Vector3(),focus=new T.Vector3(),eye=new T.Vector3(),direction=new T.Vector3();
  let meterOpen=false;
  function showMeter(open){
    meterOpen=open && screen==='play' && view===1;
    $('meterButton').hidden=screen!=='play'||view!==1;
    $('meterButton').setAttribute('aria-expanded',String(meterOpen));$('meterButton').textContent=meterOpen?'計器を閉じる':'計器';
    $('meterScreen').hidden=!meterOpen;$('hud').dataset.meter=meterOpen?'open':'closed';
    if(meterOpen)rig.meter.paint(sim);
  }
  function clearInput(){keys.clear();fingers.clear();drag=null;pad.forEach(x=>x.button.classList.remove('held'));}
  controls.forEach(([label,...buttons],i)=>{
    const div=document.createElement('div'),name=document.createElement('span'),row=document.createElement('div');
    div.className='pair';name.textContent=label;div.append(name,row);banks[i<3?0:1].append(div);
    for(const [text,key,code,axis,sign] of buttons) {
      actions.set(code,[axis,sign]);
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',label+' '+text+'（'+key+'）');
      button.innerHTML=text+'<b>'+key+'</b>';row.append(button);pad.push({button,code});
      button.addEventListener('pointerdown',e=>{
        if(screen!=='play')return;e.preventDefault();button.setPointerCapture(e.pointerId);fingers.set(e.pointerId,code);button.classList.add('held');
      });
      const release=e=>{fingers.delete(e.pointerId);button.classList.toggle('held',keys.has(code)||[...fingers.values()].includes(code));};
      for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
    }
  });
  function activeInput() {
    const input={};
    for(const code of new Set([...keys,...fingers.values()])) {
      const act=actions.get(code);if(act)input[act[0]]=(input[act[0]]||0)+act[1];
    }
    return input;
  }
  try{audioOn=localStorage.getItem('shovel-works.sound')!=='off';}catch{}
  function audioButton(){
    $('audio').textContent=audioOn?'音 ON':'音 OFF';$('audio').setAttribute('aria-pressed',String(audioOn));
  }
  function wakeAudio(){
    if(audioOn){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(Audio){
        try{
          if(!audioCtx){audioCtx=new Audio();mixer=createSiteAudio(audioCtx);}
          if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
        }catch{audioOn=false;}
      }else audioOn=false;
    }
    audioButton();
  }
  function sound(){
    audioOn=!audioOn;wakeAudio();
    try{localStorage.setItem('shovel-works.sound',audioOn?'on':'off');}catch{}
    engine({});
  }
  function engine(input){mixer?.update(sim,input,audioOn && screen==='play');}
  audioButton();
  function theme(mode){screen=mode;showMeter(false);document.body.dataset.screen=mode;clearInput();$('dialog').hidden=!['paused','done'].includes(mode);engine({});}
  function choose(i) {
    selected=i;document.querySelectorAll('[data-job]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.job)===i)));
    $('brief').textContent=Excavation.jobs[i].desc;sim=Excavation.create(i,project);site.reset(sim);rig.meter.paint(sim);rig.pose(sim.state);rig.tracks(0,0);site.update(sim,0);camReady=false;
  }
  function start(watch=false) {
    wakeAudio();choose(selected);demo=watch?createExcavationDemo(sim):null;assisted=watch;betweenJobs=0;
    document.body.dataset.watch=String(watch);$('takeover').hidden=!watch;
    view=0;azimuth=watch?-.95:1.03;elevation=watch?.31:.43;zoom=watch?12.5:15;cabAngle=0;cabTilt=-.10;lag=0;
    $('camera').innerHTML='視点 <strong>外観</strong>';$('jobName').textContent=sim.job.name;$('goal').textContent=sim.pit?'/ 3 点':'/ '+sim.job.goal.toFixed(1)+' m³';
    $('placedLabel').textContent=sim.pit?'深さ45 cmに到達':'搬入量';$('depthReadout').hidden=!sim.pit;
    theme('play');hud();yard.focus({preventScroll:true});
  }
  function showMenu() {demo=null;betweenJobs=0;document.body.dataset.watch='false';theme('menu');choose(selected);document.querySelector('[data-job][aria-pressed=true]').focus({preventScroll:true});}
  function format(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function pause(){
    if(screen!=='play')return;theme('paused');
    $('dialogLabel').textContent=sim.job.name;$('dialogTitle').textContent='一時停止';
    $('dialogText').textContent='空のときは爪先、満載時は排土の目安を輪で示します。画面をドラッグすると見回せます。C で視点を切り替えます。「運転手」で両手と足元を見られます。';
    $('score').hidden=true;$('resume').textContent='再開';$('resume').focus();
  }
  function resume(){wakeAudio();theme('play');lag=0;previousTime=0;yard.focus({preventScroll:true});}
  function finish(){
    theme('done');hud();
    $('dialogLabel').textContent=sim.job.name;$('dialogTitle').textContent='作業完了';
    const result=sim.pit?'3測点が深さ45 cmに到達　・　残土搬出 ':'搬入量 ';
    $('dialogText').textContent=result+sim.state.delivered.toFixed(2)+' m³　・　作業時間 '+format(sim.state.seconds)+'　・　区画外への排土 '+sim.state.spilled.toFixed(2)+' m³';
    if(assisted){
      $('score').hidden=true;$('resume').textContent=demo?'次の作業を見る':selected<Excavation.jobs.length-1?'次の作業へ':'作業を選ぶ';
      if(demo)betweenJobs=3.5;
      $('resume').focus();return;
    }
    const key='excavator-works.best.'+(sim.job.record||selected);
    try{
      const prev=Number(localStorage.getItem(key));
      const best=prev>0?Math.min(prev,sim.state.seconds):sim.state.seconds;
      localStorage.setItem(key,String(best));$('score').textContent='自己ベスト　'+format(best);$('score').hidden=false;
    }catch{$('score').hidden=true;}
    $('resume').textContent=selected<Excavation.jobs.length-1?'次の作業へ':'作業を選ぶ';$('resume').focus();
  }
  function cycleView() {
    if(screen!=='play')return;view=(view+1)%4;showMeter(false);if(view===1)rig.meter.paint(sim);camReady=false;cabAngle=0;cabTilt=-.10;
    $('camera').innerHTML='視点 <strong>'+['外観','運転席','俯瞰','運転手'][view]+'</strong>';
  }
  function hud() {
    const s=sim.state,p=sim.tooth(),aim=sim.landingGuide(),over=sim.target(aim.x,aim.z,-.14);
    if(view===1 || view===3)rig.meter.paint(sim);
    const completed=sim.pit?sim.marksDone():0;
    $('placed').textContent=sim.pit?String(completed):s.delivered.toFixed(2);$('load').textContent=Math.round(s.load/Excavation.cap*100);$('clock').textContent=format(s.seconds);
    const fraction=Math.min(1,s.delivered/sim.job.goal);
    $('progress').style.width=100*(sim.pit?(completed/3+fraction)/2:fraction)+'%';
    if(sim.pit){
      const depths=sim.pit.marks.map(m=>m.id+' '+Math.floor(sim.markDepth(m)*100)+' cm');
      $('depthReadout').textContent=depths.join('　')+'　｜　残土 '+s.delivered.toFixed(2)+' / '+sim.job.goal.toFixed(1)+' m³';
    }
    let hint;
    if(demo)hint='自動運転　'+demo.activity;
    else if(s.messageTime>0)hint=s.message;
    else if(s.load>.02 && over)hint=sim.releaseGap()>1.20?'↓ で荷台や土の近くへ下げると、土が散りにくい':'X で少しずつ開いて排土';
    else if(s.load>.02)hint='↑ で持ち上げ、'+(sim.dump?'E で右の荷台':'Q で左の'+sim.job.marker)+'へ旋回';
    else if(sim.pit){
      const next=sim.pit.marks.reduce((a,b)=>sim.markDepth(a)<=sim.markDepth(b)?a:b);
      hint=completed===3?'残土置場に必要量を運ぼう':'測点 '+next.id+' の奥で爪を下げ、← で引きながら Z で巻く';
    }
    else if(s.curl<-10)hint='X でバケットを開き、土山へ';
    else if(Math.abs(p.x)<2.7 && Math.abs(p.z-5.75)<2.2)hint=p.y<=sim.height(p.x,p.z)+.09?'Z で巻く、または ← で引いてすくう':'↓ でブームを下げて爪先を土山へ';
    else hint='Q / E で「掘削」の土山に爪先を合わせる';
    const translatedHint = window.arcadeText(hint);
    if($('hint').textContent!==translatedHint)$('hint').textContent=translatedHint;
  }
  function resize(){
    const w=yard.clientWidth,h=yard.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();camReady=false;
  }
  function frameCamera(dt) {
    const s=sim.state,menu=screen==='menu',mode=menu?0:view,aspect=camera.aspect,portrait=aspect<.85;
    rig.cabView(mode===1);
    camera.clearViewOffset();
    if(mode===1){
      rig.cab.updateWorldMatrix(true,false);
      eye.copy(rig.eye);rig.cab.localToWorld(eye);
      direction.set(Math.sin(cabAngle)*Math.cos(cabTilt),Math.sin(cabTilt),Math.cos(cabAngle)*Math.cos(cabTilt)).applyAxisAngle(new T.Vector3(0,1,0),s.yaw+s.slew);
      look.copy(eye).add(direction);camera.fov=76;
    }else if(mode===3){
      // Camera on the inside of the front window, looking back at the pair of controls.
      eye.copy(rig.eye).add(direction.set(.27,.10,1.00));
      look.copy(rig.eye).add(direction.set(-.01,-.57,.03));
      rig.cab.localToWorld(eye);rig.cab.localToWorld(look);camera.fov=portrait?100:86;
    }else if(mode===2){
      eye.set(s.x,portrait?Math.max(24,18/aspect):20,s.z-1);look.set(s.x,0,s.z+.3);camera.fov=48;
    }else{
      const rot=s.yaw+s.slew,az=menu?-1.98:azimuth,el=menu?.32:elevation;
      focus.set(s.x+Math.sin(rot)*1.60,menu?1.92:1.65,s.z+Math.cos(rot)*1.60);
      if(demo && !menu){
        const tooth=sim.tooth();focus.x=s.x+(tooth.x-s.x)*.43;focus.z=s.z+(tooth.z-s.z)*.43;
        focus.y=1.50+Math.max(0,tooth.y)*.105;
      }
      const distance=(menu?17:zoom)*(portrait?Math.max(1.25,.94/aspect):1);
      eye.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(distance).add(focus);
      look.copy(focus);camera.fov=menu?40:46;
      if(menu){const w=yard.clientWidth,h=yard.clientHeight;camera.setViewOffset(w,h,portrait?0:-w*.113,portrait?h*.20:0,w,h);}
    }
    camera.updateProjectionMatrix();
    const mix=camReady&&mode!==1&&mode!==3?1-Math.exp(-dt*12):1;
    cameraPoint.lerp(eye,mix);camera.position.copy(cameraPoint);camera.lookAt(look);camReady=true;
  }
  function loop(now) {
    const elapsed=previousTime?Math.min((now-previousTime)/1000,.12):0;previousTime=now;
    if(screen==='play'){
      let input=activeInput();const revision=sim.state.revision;
      lag+=elapsed;
      while(lag>=1/60 && !sim.state.done){if(demo)input=demo.input(1/60);sim.tick(1/60,input);lag-=1/60;}
      if(sim.state.revision!==revision)site.terrain(sim);
      rig.pose(sim.state);
      if(input.travel||input.turn)rig.tracks(sim.state.left,sim.state.right);
      site.update(sim,now/1000);uiTime+=elapsed;
      if(uiTime>.08){hud();engine(input);uiTime=0;}
      if(sim.state.done)finish();
    }
    if(screen==='done' && demo && betweenJobs>0 && !document.hidden){
      betweenJobs-=elapsed;if(betweenJobs<=0){selected=(selected+1)%Excavation.jobs.length;start(true);}
    }
    frameCamera(elapsed);renderer.render(scene,camera);requestAnimationFrame(loop);
  }
  try {
    let solve;project=makeExcavator21Project(fn=>{solve=fn;});
    renderer=new T.WebGLRenderer({canvas:yard,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
    scene=new T.Scene();scene.background=new T.Color('#b8d3df');scene.fog=new T.FogExp2('#c6d8d7',.017);
    camera=new T.PerspectiveCamera(45,1,.085,140);scene.add(new T.HemisphereLight(0xfffaed,0xc2ad92,1.85));
    const sun=new T.DirectionalLight(0xfff0cd,2.2);sun.position.set(-10,18,-7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.1,far:60});sun.shadow.normalBias=.022;scene.add(sun);
    site=createSite(scene);rig=createExcavator(project,solve);scene.add(rig.root);
    resize();choose(0);window.addEventListener('resize',resize);requestAnimationFrame(loop);
  }catch(error){$('error').hidden=false;$('error').textContent='3D作業場を開けませんでした。WebGLを利用できるブラウザーで開いてください。';console.error(error);$('start').disabled=true;return;}
  document.querySelectorAll('[data-job]').forEach(b=>b.addEventListener('click',()=>choose(Number(b.dataset.job))));
  $('meterButton').onclick=()=>showMeter(!meterOpen);
  $('start').onclick=()=>start();$('watch').onclick=()=>start(true);
  $('takeover').onclick=()=>{demo=null;document.body.dataset.watch='false';$('takeover').hidden=true;clearInput();hud();yard.focus();};$('audio').onclick=sound;$('camera').onclick=cycleView;$('pause').onclick=pause;$('back').onclick=showMenu;$('retry').onclick=()=>start(!!demo);
  $('resume').onclick=()=>{if(screen==='paused')resume();else if(demo){selected=(selected+1)%Excavation.jobs.length;start(true);}else if(selected<Excavation.jobs.length-1){selected++;start();}else showMenu();};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'&&!e.repeat){if(screen==='play')pause();else if(screen==='paused')resume();return;}
    if(screen!=='play')return;
    if(e.code==='KeyM' && view===1 && !e.repeat){showMeter(!meterOpen);return;}
    if(e.code==='KeyC'&&!e.repeat){cycleView();return;}
    if(actions.has(e.code)){e.preventDefault();keys.add(e.code);pad.find(x=>x.code===e.code).button.classList.add('held');}
  });
  window.addEventListener('keyup',e=>{keys.delete(e.code);const entry=pad.find(x=>x.code===e.code);if(entry)entry.button.classList.toggle('held',[...fingers.values()].includes(e.code));});
  yard.addEventListener('pointerdown',e=>{if(screen!=='play')return;yard.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
  yard.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(view===1){cabAngle-=dx*.008;cabTilt=Math.max(-1.15,Math.min(.7,cabTilt+dy*.006));}
    if(view===0){azimuth-=dx*.008;elevation=Math.max(.12,Math.min(1.24,elevation+dy*.005));}
  });
  yard.addEventListener('lostpointercapture',()=>{drag=null;});
  yard.addEventListener('wheel',e=>{if(screen==='play'&&view===0){e.preventDefault();zoom=Math.max(9,Math.min(24,zoom+e.deltaY*.018));}},{passive:false});
  function suspend(){clearInput();if(screen==='play')pause();}
  window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
})();
