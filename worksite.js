// Distances in metres, bucket and delivered soil in cubic metres.
const Excavation = (() => {
  const rad=Math.PI/180, cap=.65, spacing=.4, cells=81, edge=(cells-1)*spacing/2;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const referenceRpm=1600;
  const jobs=[
    {name:'ダンプ積み込み',short:'ダンプ',record:'dump-5m3',goal:5.0, x:-5.45,z:.7,w:2.20,d:5.10,rim:2.02,marker:'荷台',desc:'5.0 m³（満載約8杯）を右のダンプへ。荷台の前後に分けて積みましょう。'},
    {name:'指定区画に盛土',short:'盛土',goal:1.8,x:5.75,z:1.4,w:3.5,d:3.8,rim:0,marker:'盛土区画',desc:'左手の白線の内側に 1.8 m³ を盛ってください。'},
    {name:'基礎の穴掘り',short:'穴掘り',record:'clay-trench-v1',goal:1.5,x:5.75,z:1.4,w:3.7,d:4.0,rim:0,marker:'残土置場',
      pit:{x:0,z:6.4,w:3.6,d:6.4,depth:.45,marks:[{id:'A',x:0,z:8.05},{id:'B',x:0,z:6.45},{id:'C',x:0,z:4.85}]},
      desc:'正面に伸びる粘土質の溝を奥から手前へ。A・B・Cを45 cmまで掘り、左へ残土を1.5 m³以上運びましょう。'}
  ];
  function create(index,project) {
    const job=jobs[index],dump=index===0,pit=job.pit;
    const clay=pit?createClayBed(pit,spacing):null;
    const heights=new Float32Array(cells*cells), floor=new Float32Array(heights.length);
    const position=i=>i*spacing-edge;
    for(let iz=0;iz<cells;iz++)for(let ix=0;ix<cells;ix++) {
      const x=position(ix),z=position(iz), r=Math.hypot((x+.1)/2.7,(z-5.75)/2.2);
      const h=pit?0:1.2*Math.max(0,1-r*r)**1.6;
      heights[iz*cells+ix]=h*(1+.045*Math.sin(x*9+z*4));
      floor[iz*cells+ix]=!pit && r<.95?-.45:0;
    }
    const state={isClay:!!clay,x:0,z:0,yaw:0,slew:0,boom:3,arm:4,curl:13,left:0,right:0,
      controls:{arm:0,slew:0,boom:0,curl:0,left:0,right:0},load:0,delivered:0,spilled:0,engineRpm:1120,sound:{cut:0,steel:0,earth:0},seconds:0,revision:0,looseRevision:0,drops:0,done:false,message:'',messageTime:0};
    const limits=project.assemblyJoints.find(j=>j.id==='bucketPitch');
    const inFlight=[];
    const bed={nx:20,nz:34,floor:1.38,depths:new Float32Array(20*34),revision:0};
    const dx=job.w/bed.nx,dz=job.d/bed.nz,area=dx*dz;
    let sequence=0,workUntil=-Infinity;
    const noise=n=>{const f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f);};
    function bedCell(x,z) {
      const i=clamp(Math.floor((x-job.x+job.w/2)/dx),0,bed.nx-1);
      const j=clamp(Math.floor((z-job.z+job.d/2)/dz),0,bed.nz-1);
      return j*bed.nx+i;
    }
    function surface(x,z) {
      return dump&&target(x,z)?bed.floor+bed.depths[bedCell(x,z)]:height(x,z);
    }
    function depositInBed(x,z,volume) {
      // Neighbours share excess above a dry-soil slope. The walls retain the pile.
      const h=bed.depths,first=bedCell(x,z);
      h[first]+=volume/area;
      const queue=[first];
      for(let n=0;n<queue.length;n++){
        const k=queue[n],i=k%bed.nx;
        for(const j of [i>0?k-1:-1,i<bed.nx-1?k+1:-1,k-bed.nx,k+bed.nx]){
          if(j<0||j>=h.length)continue;
          const excess=h[k]-h[j]-.68*(Math.abs(k-j)===1?dx:dz);
          if(excess>.003){h[k]-=excess*.5;h[j]+=excess*.5;queue.push(j,k);}
        }
      }
      bed.revision++;
    }
    function shed(pos,volume) {
      const rot=state.yaw+state.slew;
      // A packet carries volume. Its visible grains share the same ballistic path.
      for(let i=0;i<3;i++){
        const n=++sequence,across=(i+noise(n))/3*.92-.46,forward=(noise(n+10)-.5)*.12;
        const vx=Math.cos(rot)*(noise(n+3)-.5)*.28-Math.sin(rot)*.13;
        const vz=-Math.sin(rot)*(noise(n+3)-.5)*.28-Math.cos(rot)*.13;
        inFlight.push({x:pos.x+across*Math.cos(rot)+forward*Math.sin(rot),z:pos.z-across*Math.sin(rot)+forward*Math.cos(rot),y:pos.y+.035,
          vx,vz,vy:-.22-noise(n+4)*.35,volume:volume/3,id:n});
      }
    }
    function settle(dt) {
      for(let i=inFlight.length-1;i>=0;i--){
        const g=inFlight[i],oldX=g.x,oldZ=g.z;
        g.vy-=9.81*dt;g.y+=g.vy*dt;g.x+=g.vx*dt;g.z+=g.vz*dt;
        if(dump && g.bounced && g.y<job.rim && target(oldX,oldZ) && !target(g.x,g.z)){
          if(Math.abs(g.x-job.x)>job.w/2){g.x=oldX;g.vx*=-.28;}
          if(Math.abs(g.z-job.z)>job.d/2){g.z=oldZ;g.vz*=-.28;}
        }
        if(g.y>surface(g.x,g.z))continue;
        const inside=target(g.x,g.z);
        // Hard impacts kick some grains sideways. Low drops settle directly.
        if(!pit && !g.bounced && -g.vy>5.1 && g.id%3===0){
          const speed=Math.min(3.2,(-g.vy-4.5)*.85),angle=noise(g.id+52)*2*Math.PI;
          g.vx=speed*Math.cos(angle);g.vz=speed*Math.sin(angle);g.vy=.52+speed*.38;
          g.y=surface(g.x,g.z)+.016;g.bounced=true;continue;
        }
        const hardContact=inside && dump && bed.depths[bedCell(g.x,g.z)]<.12;
        state.sound[hardContact?'steel':'earth']+=g.volume*Math.min(1.6,-g.vy/3.8);
        if(inside&&dump)depositInBed(g.x,g.z,g.volume);
        else soil(g.x,g.z,g.volume,false,inside);
        if(inside){state.delivered+=g.volume;say(job.marker+'に土が届きました');}
        else {state.spilled+=g.volume;say('区画外に排土。土はすくい直せます');}
        inFlight.splice(i,1);
      }
    }
    const pivot=id=>{
      const j=project.assemblyJoints.find(j=>j.id===id);
      return {z:j.p[2]/1000,y:j.p[1]/1000,x:j.p[0]/1000};
    };
    const boom=pivot('boomPitch'),arm=pivot('armPitch'),bucket=pivot('bucketPitch');
    function bucketFrame(s) {
      const b=s.boom*rad,a=b+s.arm*rad,k=a+s.curl*rad,rotation=s.yaw+s.slew;
      const bz=arm.z-boom.z,by=arm.y-boom.y,az=bucket.z-arm.z,ay=bucket.y-arm.y;
      const reach=boom.z+bz*Math.cos(b)-by*Math.sin(b)+az*Math.cos(a)-ay*Math.sin(a);
      const y=boom.y+bz*Math.sin(b)+by*Math.cos(b)+az*Math.sin(a)+ay*Math.cos(a);
      const sn=Math.sin(rotation),cs=Math.cos(rotation);
      return {x:s.x+bucket.x*cs+reach*sn,z:s.z-bucket.x*sn+reach*cs,y,sn,cs,ck:Math.cos(k),sk:Math.sin(k)};
    }
    function tooth(s=state) {
      const f=bucketFrame(s),reach=-1.25*f.ck+.903*f.sk;
      return {x:f.x+reach*f.sn,z:f.z+reach*f.cs,y:f.y-1.25*f.sk-.903*f.ck};
    }
    // Outer side elevation in metres at the CAD hinge, including tooth tips, heel and mounting ears.
    const profile=[[-1.265,-.89],[-1.235,-.94],[-.986,-1.005],[-.707,-1.087],[-.426,-1.147],
      [-.160,-1.151],[.075,-1.109],[.284,-1.03],[.433,-.91],[.518,-.76],[.535,-.59],
      [.483,-.38],[.36,-.15],[.368,-.064],[.305,.011],[.073,.10],[-.03,.112],[-.132,-.058]];
    const halfWidth=.568;
    const front=job.z+job.d/2,back=job.z-job.d/2,left=job.x-job.w/2,right=job.x+job.w/2;
    // Include rail caps, tailgate hinges, the high headboard/canopy and the cab.
    const truckParts=[
      [left-.14,left+.025,back-.11,front+.1,job.rim+.04],
      [right-.025,right+.14,back-.11,front+.1,job.rim+.04],
      [left-.14,right+.14,back-.18,back+.02,job.rim+.075],
      [left-.15,right+.15,front-.06,front+.87,3.52],
      [job.x-1.53,job.x+1.53,front+.12,front+2.35,3.27],
      [left,right,back,front,bed.floor]
    ];
    // Vertical extent of a convex section after clipping it to a horizontal interval.
    function stripRange(poly,low,high){
      let min=Infinity,max=-Infinity;
      for(let i=0;i<poly.length;i++){
        const [x,y]=poly[i],[xx,yy]=poly[(i+1)%poly.length];
        if(x>=low && x<=high){min=Math.min(min,y);max=Math.max(max,y);}
        for(const edge of [low,high]){
          if((x<edge && xx>edge)||(xx<edge && x>edge)){
            const value=y+(yy-y)*(edge-x)/(xx-x);
            min=Math.min(min,value);max=Math.max(max,value);
          }
        }
      }
      return [min,max];
    }
    function truckClearance(s=state) {
      if(!dump)return Infinity;
      const f=bucketFrame(s);
      if(Math.abs(f.x-job.x)>3.25 || f.z<back-2 || f.z>front+4.3)return Infinity;
      const side=profile.map(([z,y])=>[z*f.ck-y*f.sk,f.y+z*f.sk+y*f.ck]);
      let clearance=Infinity;
      for(const [x0,x1,z0,z1,top] of truckParts){
        const corners=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>[
          (x-f.x)*f.cs-(z-f.z)*f.sn,(x-f.x)*f.sn+(z-f.z)*f.cs]);
        const [near,far]=stripRange(corners,-halfWidth,halfWidth);
        if(near<=far)clearance=Math.min(clearance,stripRange(side,near,far)[0]-top);
      }
      return clearance;
    }
    function landingGuide(){
      if(state.load<=.01)return tooth();
      // Indicate the centre of the outflow even while the closed teeth point inward.
      return tooth({...state,curl:Math.max(state.curl,40-state.boom-state.arm)});
    }
    function releaseGap(){
      const p=landingGuide();return p.y-surface(p.x,p.z);
    }
    function baseHeight(x,z) {
      const gx=clamp((x+edge)/spacing,0,cells-1.001), gz=clamp((z+edge)/spacing,0,cells-1.001);
      const i=Math.floor(gx),j=Math.floor(gz),u=gx-i,v=gz-j,k=j*cells+i;
      return (1-v)*(heights[k]*(1-u)+heights[k+1]*u)+v*(heights[k+cells]*(1-u)+heights[k+cells+1]*u);
    }
    function height(x,z){return baseHeight(x,z)+(clay?clay.height(x,z):0);}
    function markDepth(mark){
      // A survey mark covers a small patch so a single deep vertex cannot complete it.
      return Math.max(0,-(height(mark.x-.16,mark.z)+height(mark.x+.16,mark.z)+height(mark.x,mark.z-.16)+height(mark.x,mark.z+.16))*.25);
    }
    function marksDone(){return pit?pit.marks.filter(m=>markDepth(m)>=pit.depth).length:0;}
    function target(x,z,margin=0) {
      return Math.abs(x-job.x)<=job.w/2+margin && Math.abs(z-job.z)<=job.d/2+margin;
    }
    // One height sample represents one square of soil. Integral height change equals bucket volume.
    function soil(x,z,amount,cut,inside=false) {
      const spot=[],radius=cut?.85:.98;
      let weights=0;
      for(let j=clamp(Math.floor((z+edge-radius)/spacing),0,cells-1);j<=clamp(Math.ceil((z+edge+radius)/spacing),0,cells-1);j++){
        for(let i=clamp(Math.floor((x+edge-radius)/spacing),0,cells-1);i<=clamp(Math.ceil((x+edge+radius)/spacing),0,cells-1);i++){
          const px=position(i),pz=position(j),w=1-Math.hypot(px-x,pz-z)/radius,k=j*cells+i;
          if(w<=0 || inside&&!target(px,pz) || !dump&&cut&&target(px,pz))continue;
          spot.push([k,w]);weights+=w;
        }
      }
      let moved=0;
      for(const [k,w] of spot) {
        const part=amount*w/weights;
        const vol=cut?Math.min(part,Math.max(0,heights[k]-floor[k])*spacing**2):part;
        heights[k]+=(cut?-1:1)*vol/spacing**2;moved+=vol;
      }
      if(moved>.000001){state.revision++;state.looseRevision++;}return moved;
    }
    function say(text){state.message=text;state.messageTime=2.2;}
    function blocked(x,z,yaw) {
      for(const side of [-1,1])for(const end of [-1,0,1]){
        const dx=side*1.48,dz=end*2.1,px=x+dx*Math.cos(yaw)+dz*Math.sin(yaw),pz=z+dz*Math.cos(yaw)-dx*Math.sin(yaw);
        if(Math.abs(px)>9.7||Math.abs(pz)>9.7||Math.abs(height(px,pz))>.32||dump&&(Math.abs(px-job.x)<1.48 && pz>job.z-job.d/2-.15 && pz<job.z+job.d/2+2.30))return true;
      }
      return false;
    }
    function truckBlocks(from,to) {
      if(!dump)return false;
      const endGap=truckClearance(to);
      // The fixed-step motion is small; also check the middle of turns past the headboard.
      const mid={...to};
      for(const key of ['x','z','yaw','slew','boom','arm','curl'])mid[key]=(from[key]+to[key])*.5;
      const midGap=truckClearance(mid);
      if(Math.min(endGap,midGap)>=.04)return false;
      const before=truckClearance(from);
      return !(endGap>before+.00001 && midGap>=before-.00001);
    }
    function tick(dt,input) {
      const s=state;if(s.done)return;
      s.seconds+=dt;s.messageTime=Math.max(0,s.messageTime-dt);
      const travel=input.travel||0,turn=input.turn||0;
      if([travel,turn,input.slew,input.boom,input.arm,input.curl].some(v=>Math.abs(v||0)>.025))workUntil=s.seconds+2.6;
      const working=s.seconds<workUntil,rpmTarget=working?1500:1120;
      s.engineRpm+=(rpmTarget-s.engineRpm)*(1-Math.exp(-dt/(working?.54:1.05)));
      const l=clamp(travel-turn,-1,1)*1.5,r=clamp(travel+turn,-1,1)*1.5;
      const controls=s.controls,blend=1-Math.exp(-dt*13);
      for(const name of Object.keys(controls)){
        const target=name==='left'?l/1.5:name==='right'?r/1.5:input[name]||0;
        controls[name]+=(target-controls[name])*blend;
        if(Math.abs(target-controls[name])<.0002)controls[name]=target;
      }
      const yaw=s.yaw+(r-l)/2.38*dt, forward=(r+l)*.5*dt;
      const x=s.x+Math.sin((yaw+s.yaw)/2)*forward,z=s.z+Math.cos((yaw+s.yaw)/2)*forward;
      if((l||r) && !blocked(x,z,yaw)){
        if(truckBlocks(s,{...s,x,z,yaw}))say('荷台の縁より高くブームを上げよう');
        else {s.yaw=yaw;s.x=x;s.z=z;s.left+=l*dt;s.right+=r*dt;}
      }
      const old=tooth(),prev={boom:s.boom,arm:s.arm,curl:s.curl,slew:s.slew};
      s.slew+=(input.slew||0)*.83*dt;
      s.boom=clamp(s.boom+(input.boom||0)*18*dt,-22,28);
      s.arm=clamp(s.arm+(input.arm||0)*25*dt,-38,46);
      s.curl=clamp(s.curl+(input.curl||0)*40*dt,-limits.max,-limits.min);
      let pos=tooth();
      // A shallow bite is possible in earth. The steel bed has a solid floor.
      const minimum=dump&&target(pos.x,pos.z,-.13)?Math.max(bed.floor+.04,surface(pos.x,pos.z)-.12):height(pos.x,pos.z)-.46;
      if(pos.y<minimum && pos.y<old.y){
        // When curling against the cut floor the linkage rides up along it.
        // Reject descent on rigid surfaces and never pass through a truck wall.
        if(!target(pos.x,pos.z,.14) && s.curl<prev.curl && !input.boom && s.boom<28) {
          const rise=tooth({...s,boom:s.boom+1}).y-pos.y;
          if(rise>.02)s.boom=clamp(s.boom+Math.min(.35,(minimum-pos.y)/rise),s.boom,28);
        }
        pos=tooth();
        if(pos.y<minimum-.001){Object.assign(s,prev);pos=tooth();}
      }
      if((s.slew!==prev.slew || s.boom!==prev.boom || s.arm!==prev.arm || s.curl!==prev.curl) && truckBlocks({...s,...prev},s)){
        Object.assign(s,prev);pos=old;say('荷台に近すぎます。ブームを上げてから動かそう');
      }
      const pitch=s.boom+s.arm+s.curl;
      const retained=cap*clamp((55-pitch)/42,0,1);
      const bite=Math.max(0,prev.curl-s.curl)*.059+Math.max(0,prev.arm-s.arm)*.048;
      let taken=0;
      if(clay && (bite>0 || s.boom<prev.boom) && s.load<cap){
        taken=clay.scoop(bucketFrame({...s,...prev}),bucketFrame(s),cap-s.load,baseHeight);
        if(taken>0)s.revision++;
      }
      if((!clay || !taken && height(pos.x,pos.z)>.001) && bite>0 && pitch<50 && s.curl<=prev.curl && s.load+taken<retained && pos.y<=height(pos.x,pos.z)+.09 && !(dump&&target(pos.x,pos.z,.1))){
        taken+=soil(pos.x,pos.z,Math.min(retained-s.load-taken,bite),true);
      }
      s.load+=taken;s.sound.cut+=taken;if(taken>.0005)say(pit?'粘土を切り取っています':'土をすくっています');
      if((!clay || s.curl>=prev.curl && !taken) && s.load>retained+1e-8 && (pos.y>height(pos.x,pos.z)+.02 || dump&&target(pos.x,pos.z))) {
        const released=Math.min(s.load-retained,dt*(.12+.66*clamp((pitch-13)/45,0,1)));
        shed(pos,released);s.load-=released;
        if(s.load<1e-8){s.load=0;s.drops++;}
      }
      settle(dt);
      if(s.delivered>=job.goal-.00001 && s.load===0 && !inFlight.length && (!pit||marksDone()===pit.marks.length))s.done=true;
    }
    return {state,job,dump,pit,clay,baseHeight,markDepth,marksDone,heights,inFlight,bed,surface,tooth,truckClearance,landingGuide,releaseGap,height,target,tick};
  }
  return {create,jobs,cells,spacing,edge,cap,referenceRpm};
})();
