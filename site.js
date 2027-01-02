function createSite(scene) {
  const T=THREE, group=new T.Group();scene.add(group);
  const matCache=new Map(),unit=new T.BoxGeometry(),assets=new T.Group(); group.add(assets);
  function mat(c) {
    if(!matCache.has(c))matCache.set(c,new T.MeshStandardMaterial({color:c,roughness:.83}));
    return matCache.get(c);
  }
  function mesh(g,geometry,m,x,y,z) {
    const o=new T.Mesh(geometry,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;
  }
  function box(g,x,y,z,w,h,d,c) {
    const o=mesh(g,unit,mat(c),x,y,z);o.scale.set(w,h,d);return o;
  }
  function canvasTexture(w,h,paint) {
    const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
  }
  let seed=26401;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const dirt=canvasTexture(256,256,ctx=>{
    ctx.fillStyle='#e6ded0';ctx.fillRect(0,0,256,256);
    for(let i=0;i<12500;i++){const n=random();ctx.fillStyle=n>.56?'rgba(255,252,233,.28)':'rgba(66,53,40,.20)';ctx.fillRect(random()*256,random()*256,1+random()*2,1+random());}
  });
  dirt.wrapS=dirt.wrapT=T.RepeatWrapping;dirt.repeat.set(12,12);
  const {cells,spacing,edge}=Excavation;
  const terrainGeometry=new T.PlaneGeometry(edge*2,edge*2,cells-1,cells-1).rotateX(-Math.PI/2);
  const field=new T.Mesh(terrainGeometry,new T.MeshStandardMaterial({map:dirt,vertexColors:true,roughness:1}));field.receiveShadow=true;group.add(field);
  const colors=new T.Float32BufferAttribute(new Float32Array(cells*cells*3),3);
  terrainGeometry.setAttribute('color',colors);
  const soilTone=new T.Color('#a46c44'),padTone=new T.Color('#bdad93'),tone=new T.Color();
  const yardIndex=terrainGeometry.index,clayTone=new T.Color('#805640'),freshTone=new T.Color('#664939');
  let clayMesh,cutout,lastScene,lastLoose=-1,lastCut=-1;
  function buildClayPatch(clay,pit){
    const {bounds:b,nx,nz}=clay;
    const g=new T.PlaneGeometry(b.x1-b.x0,b.z1-b.z0,nx-1,nz-1).rotateX(-Math.PI/2);
    g.translate((b.x0+b.x1)/2,0,(b.z0+b.z1)/2);
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(nx*nz*3),3));
    const uv=g.attributes.uv,points=g.attributes.position;
    for(let k=0;k<uv.count;k++)uv.setXY(k,points.getX(k),points.getZ(k));
    const coverage=new T.Float32BufferAttribute(new Float32Array(nx*nz),1);g.setAttribute('clayCoverage',coverage);
    for(let k=0;k<points.count;k++){
      const x=points.getX(k),z=points.getZ(k),p=pit;
      const inset=Math.min(p.w/2-Math.abs(x-p.x),p.d/2-Math.abs(z-p.z));
      coverage.setX(k,Math.max(0,Math.min(1,.42+inset*3)));
    }
    const surface=clayMaterial();
    surface.onBeforeCompile=shader=>{
      shader.uniforms.apronMap={value:dirt};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float clayCoverage; varying float vClay; varying vec2 vApron;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>\nvClay=clayCoverage;vApron=(vec2(position.x,-position.z)+${edge.toFixed(1)})*${(12/(2*edge)).toFixed(6)};`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D apronMap; varying float vClay; varying vec2 vApron;')
        .replace('#include <map_fragment>','diffuseColor *= mix(texture2D(apronMap,vApron), texture2D(map,vMapUv),vClay);');
    };
    clayMesh=new T.Mesh(g,surface);clayMesh.receiveShadow=true;group.add(clayMesh);
    const remaining=[],idx=yardIndex.array,verts=terrainGeometry.attributes.position;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],d=idx[i+1],e=idx[i+2],x=(verts.getX(a)+verts.getX(d)+verts.getX(e))/3,z=(verts.getZ(a)+verts.getZ(d)+verts.getZ(e))/3;
      if(x<=b.x0 || x>=b.x1 || z<=b.z0 || z>=b.z1)remaining.push(a,d,e);
    }
    cutout=new T.Uint16BufferAttribute(remaining,1);
  }
  function terrain(sim) {
    if(sim.clay && !clayMesh)buildClayPatch(sim.clay,sim.pit);
    if(sim!==lastScene){
      terrainGeometry.setIndex(sim.clay?cutout:yardIndex);
      if(clayMesh)clayMesh.visible=!!sim.clay;
      lastScene=sim;lastCut=lastLoose=-1;
    }
    const looseChanged=sim.state.looseRevision!==lastLoose;
    if(sim.clay && (looseChanged || lastCut!==sim.clay.revision)){
      const g=clayMesh.geometry,points=g.attributes.position,shades=g.attributes.color;
      for(let k=0;k<points.count;k++){
        const x=points.getX(k),z=points.getZ(k),h=sim.clay.heights[k]+sim.baseHeight(x,z);
        points.setY(k,h);
        const weight=g.attributes.clayCoverage.getX(k);
        tone.copy(padTone).lerp(clayTone,weight*.73);
        tone.lerp(freshTone,Math.max(0,Math.min(1,-h*5))).multiplyScalar(1+.04*Math.sin(z*11.3+x*3.8+h*12));
        shades.setXYZ(k,tone.r,tone.g,tone.b);
      }
      points.needsUpdate=shades.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();lastCut=sim.clay.revision;
    }
    if(!looseChanged)return;
    lastLoose=sim.state.looseRevision;
    const positions=terrainGeometry.attributes.position;
    for(let n=0;n<sim.heights.length;n++){
      const h=sim.heights[n],x=positions.getX(n),z=positions.getZ(n);
      positions.setY(n,h);
      const pit=sim.pit?0:Math.max(0,1-Math.max(0,Math.hypot((x+.1)/2.8,(z-5.75)/2.35)-.85)*5);
      tone.copy(padTone).lerp(sim.pit?clayTone:soilTone,Math.max(pit,Math.min(1,Math.abs(h)*4)));
      if(sim.pit && h<0)tone.multiplyScalar(1-.30*Math.min(1,-h/sim.pit.depth));
      tone.multiplyScalar(1+.035*Math.sin(x*14.1+z*17.7)*Math.cos(z*8.2));
      colors.setXYZ(n,tone.r,tone.g,tone.b);
    }
    colors.needsUpdate=true;positions.needsUpdate=true;terrainGeometry.computeVertexNormals();terrainGeometry.computeBoundingSphere();
  }
  function board(g,text,x,y,z,w,h,ground='#204a49',ink='#fff0ce') {
    const tex=canvasTexture(512,128,ctx=>{
      ctx.fillStyle=ground;ctx.fillRect(0,0,512,128);ctx.fillStyle=ink;
      ctx.font='bold 68px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(window.arcadeText(text),256,67,475);
    });
    const s=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}));s.position.set(x,y,z);s.scale.set(w,h,1);g.add(s);return s;
  }
  // The surrounding apron stops at the terrain edge, leaving the cut visible below ground.
  const yardFinish=new T.MeshStandardMaterial({color:'#b7a88e',map:dirt,roughness:1});
  const outside=(60+edge)/2;
  for(const [x,z,w,d] of [[-outside,0,60-edge,120],[outside,0,60-edge,120],[0,-outside,2*edge,60-edge],[0,outside,2*edge,60-edge]]){
    const gravel=box(group,x,-.32,z,w,.62,d,'#baac95');gravel.castShadow=false;gravel.material=yardFinish;
  }
  // Darken only where wheels and tracks meet the ground.
  const contact=canvasTexture(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,3,32,32,32);g.addColorStop(0,'rgba(49,41,31,.60)');g.addColorStop(1,'rgba(49,41,31,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  });
  const shadowMat=new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false});
  const trackShadow=new T.Mesh(new T.PlaneGeometry(4.7,6.1).rotateX(-Math.PI/2),shadowMat);group.add(trackShadow);
  const sky=new T.Mesh(new T.SphereGeometry(106,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#83b5d1')},bottom:{value:new T.Color('#e0e8df')}},vertexShader:'varying float h; void main(){h=position.y/106.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top;uniform vec3 bottom;varying float h;void main(){gl_FragColor=vec4(mix(bottom,top,smoothstep(-.04,.63,h)),1.);\n#include <colorspace_fragment>\n}'}));
  scene.add(sky);
  // Sawtooth shed, site office, stack of precast culverts and the perimeter fence.
  for(let i=0;i<6;i++){
    const x=-19+i*4.2;
    box(group,x,2.3,24,4.2,4.6,6.7,'#a7b2ad');
    const roof=box(group,x,4.85,24,4.45,.18,7.1,'#5e7876');roof.rotation.z=.13;
    box(group,x,2.85,20.63,3.54,1.06,.06,'#597878');
    for(const off of [-1.1,0,1.1])box(group,x+off,2.85,20.55,.09,1.14,.12,'#d7dfcf');
    box(group,x+2.04,2.4,20.51,.16,4.8,.15,'#879994');
  }
  for(let i=0;i<16;i++){
    const x=-23+i*3.3;
    box(group,x,.93,15.7,.07,1.86,.07,'#667975');
    if(i<15)for(const h of [.22,.82,1.55])box(group,x+1.65,h,15.7,3.3,.035,.035,'#75847c');
  }
  for(const z of [-12,-8.65,-5.3,-1.95,1.4,4.75,8.1,11.45]) {
    box(group,13.8,.37,z,.72,.74,3.12,'#a4a393');
    box(group,13.8,.79,z,.41,.19,3.12,'#b6b6a9');
    box(group,13.56,.78,z-.8,.025,.15,.38,'#d3863c');
  }
  for(let i=0;i<3;i++) {
    const p=new T.Mesh(new T.CylinderGeometry(.7,.7,2.6,20,1,true),new T.MeshStandardMaterial({color:0xa1a69a,side:T.DoubleSide}));
    p.position.set(-10.6,.72+(i===2?1.2:0),9.8+i%2*1.48+(i===2?.7:0));p.rotation.z=Math.PI/2;p.castShadow=true;group.add(p);
  }
  // Distant wooded ridge behind the site.
  for(let i=0;i<40;i++){
    const a=i*2.39996,r=48+random()*15;
    const g=new T.IcosahedronGeometry(1,1);
    const o=mesh(group,g,mat(i%2?'#899d85':'#94a38e'),Math.sin(a)*r,-4.6,Math.cos(a)*r);
    o.scale.set(15+random()*11,5+random()*4,13);o.castShadow=false;
  }
  function cone(x,z) {
    box(group,x,.038,z,.42,.076,.42,'#514f42');
    mesh(group,new T.ConeGeometry(.162,.57,12),mat('#e87d38'),x,.35,z);
    mesh(group,new T.CylinderGeometry(.068,.092,.084,12),mat('#fff2d3'),x,.365,z);
  }
  for(const [x,z] of [[2.9,4],[2.9,7.4],[-3,8],[-8.1,-3],[9.3,-6],[9.3,7]])cone(x,z);
  const digBoard=board(group,'掘 削',-.12,1.56,7.95,1.00,.36,'#70452f');
  const guide=new T.Mesh(new T.RingGeometry(.25,.31,30).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffcc,side:T.DoubleSide,depthWrite:false}));
  group.add(guide);
  const guideLineGeometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));
  const line=new T.Line(guideLineGeometry,new T.LineDashedMaterial({color:0xfff2ac,dashSize:.15,gapSize:.13}));line.frustumCulled=false;group.add(line);
  const sites=new Map();
  const perPacket=9,maxGrains=4096;
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat('#ffffff'),maxGrains);
  grains.frustumCulled=false;grains.count=0;group.add(grains);
  const stamp=new T.Object3D(),tint=new T.Color(),samples=[];
  const earthColors=['#795339','#92633e','#a7794f','#8d5e3c','#745139','#b3875c'];
  const clayColors=['#704a37','#805a46','#876350','#735441','#654536','#976b52'];
  for(let i=0;i<257;i++)samples.push([random()-.5,random()-.5,random()-.5,.008+random()**3*.024,i%earthColors.length]);
  // Fines join the coarser crumbs into a veil around the falling stream.
  const finePerPacket=36,maxFines=16384,fineOffsets=[],fineGeometry=new T.BufferGeometry();
  const finePos=new T.BufferAttribute(new Float32Array(3*maxFines),3).setUsage(T.DynamicDrawUsage);
  const fineColor=new T.BufferAttribute(new Float32Array(3*maxFines),3);
  for(let i=0;i<521;i++)fineOffsets.push([random()-.5,random()-.5,random()-.5]);
  for(let i=0;i<maxFines;i++){
    tint.set(earthColors[i%earthColors.length]);fineColor.setXYZ(i,tint.r,tint.g,tint.b);
  }
  fineGeometry.setAttribute('position',finePos);fineGeometry.setAttribute('color',fineColor);fineGeometry.setDrawRange(0,0);
  const fleck=canvasTexture(16,16,ctx=>{
    const spot=ctx.createRadialGradient(8,8,2,8,8,7.5);spot.addColorStop(0,'#fff');spot.addColorStop(.68,'#fff');spot.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=spot;ctx.fillRect(0,0,16,16);
  });
  const fines=new T.Points(fineGeometry,new T.PointsMaterial({size:.021,map:fleck,vertexColors:true,alphaTest:.18,transparent:true,depthWrite:false}));
  fines.frustumCulled=false;group.add(fines);
  let bedEarth;const surveyMarkers=[];
  function reset(sim) {
    grains.count=0;digBoard.position.set(sim.pit?-2.2:-.12,sim.pit?.83:1.56,sim.pit?9.6:7.95);
    assets.clear();
    if(sites.has(sim.job)){
      assets.add(sites.get(sim.job));assets.position.set(sim.job.x,0,sim.job.z);terrain(sim);return;
    }
    const fixtures=new T.Group();assets.add(fixtures);sites.set(sim.job,fixtures);
    assets.position.set(sim.job.x,0,sim.job.z);
    if(sim.dump){
      fixtures.add(buildRoadTruck({dump:true,width:sim.job.w,length:sim.job.d,deck:sim.bed.floor,rim:sim.job.rim}));
      bedEarth=makeBedEarth(sim);fixtures.add(bedEarth.mesh);
    }
    else {
      for(const a of [-1,1]){
        box(fixtures,a*sim.job.w/2,.022,0,.095,.028,sim.job.d,'#fff0bb');
        box(fixtures,0,.022,a*sim.job.d/2,sim.job.w,.028,.095,'#fff0bb');
      }
    }
    if(sim.pit){
      const p=sim.pit,ox=p.x-sim.job.x,oz=p.z-sim.job.z;
      for(const side of [-1,1]){
        box(fixtures,ox+side*p.w/2,.018,oz,.026,.032,p.d,'#d3a74b');
        box(fixtures,ox,.018,oz+side*p.d/2,p.w,.032,.026,'#d3a74b');
        for(const end of [-1,1]){
          box(fixtures,ox+side*p.w/2,.21,oz+end*p.d/2,.075,.43,.075,'#d8bd89');
          box(fixtures,ox+side*p.w/2,.416,oz+end*p.d/2,.08,.103,.08,'#d56937');
        }
      }
      for(const m of p.marks){
        const x=m.x-sim.job.x,z=m.z-sim.job.z;
        const ring=new T.Mesh(new T.RingGeometry(.14,.19,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffce6b,side:T.DoubleSide}));
        fixtures.add(ring);ring.position.set(x,.03,z);
        const label=board(fixtures,m.id,x,.28,z,.27,.19,'#46382c');
        surveyMarkers.push({ring,label,mark:m});
      }
    }
    board(fixtures,sim.job.marker,0,sim.dump?2.58:1.29,-sim.job.d/2-.25,1.24,.38);
    terrain(sim);
  }
  function update(sim,t) {
    if(sim.pit)for(const {ring,label,mark} of surveyMarkers){
      const h=sim.height(mark.x,mark.z);
      ring.position.y=h+.045;label.position.y=h+.26;
      ring.material.color.setHex(sim.markDepth(mark)>=sim.pit.depth?0x68d8af:0xffce6b);
    }
    const p=sim.landingGuide(),lip=sim.tooth(),over=sim.target(p.x,p.z,-.14),h=sim.surface(p.x,p.z);
    guide.position.set(p.x,h+.026,p.z);guide.scale.setScalar(1+.08*Math.sin(t*4));
    guide.material.color.set(over?0x76ffd2:0xffe899);line.visible=p.y>h+.12;
    const pos=guideLineGeometry.attributes.position;pos.setXYZ(0,p.x,h+.04,p.z);pos.setXYZ(1,lip.x,lip.y,lip.z);pos.needsUpdate=true;line.computeLineDistances();
    trackShadow.position.set(sim.state.x,.012,sim.state.z);trackShadow.rotation.y=sim.state.yaw;
    let count=0,fineCount=0;
    for(const g of sim.inFlight){
      const spread=sim.pit?.066+.014*Math.abs(g.vy):.07+.045*Math.abs(g.vy);
      for(let j=0;j<(sim.pit?2:finePerPacket) && fineCount<maxFines;j++){
        const [x,y,z]=fineOffsets[(g.id*31+j*71)%fineOffsets.length];
        finePos.setXYZ(fineCount++,g.x+x*spread*1.20,g.y+y*spread*1.45,g.z+z*spread*1.20);
      }
      for(let j=0;j<perPacket && count<maxGrains;j++){
        const [x,y,z,r,c]=samples[(g.id*17+j*29)%samples.length];
        stamp.position.set(g.x+x*spread,g.y+y*spread,g.z+z*spread);
        stamp.rotation.set(x*4+g.vy*.32,y*5,z*3);const size=sim.pit?r*1.65:r;stamp.scale.set(size,size*.68,size*.88);stamp.updateMatrix();
        grains.setMatrixAt(count,stamp.matrix);grains.setColorAt(count,tint.set(sim.pit?clayColors[c]:earthColors[c]));count++;
      }
    }
    fineGeometry.setDrawRange(0,fineCount);finePos.needsUpdate=true;
    grains.count=count;grains.instanceMatrix.needsUpdate=true;if(grains.instanceColor)grains.instanceColor.needsUpdate=true;
    if(sim.dump)bedEarth.update(sim.bed);
  }
  return {terrain,reset,update};
}
