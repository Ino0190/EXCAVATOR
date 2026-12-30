// Field soil, exposed grains, and darker fresh faces use the same granular finish.
function earthMaterial() {
  const T=THREE,canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(192,192);
  let seed=4309;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<pixels.data.length;i+=4){
    const shade=(rand()-.48)*31;
    pixels.data.set([132+shade,88+shade*.8,53+shade*.52,255],i);
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<1700;i++){
    const x=rand()*192,y=rand()*192,r=.4+rand()**3*2.3;
    ctx.fillStyle=rand()>.56?'#a57950':'#67442f';
    ctx.beginPath();ctx.ellipse(x,y,r,r*(.35+rand()*.48),rand()*3.14,0,Math.PI*2);ctx.fill();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.017,roughness:1,side:T.DoubleSide,vertexColors:true});
}

// Damp clay has broad variations in tone and small pores. The cut face supplies its own colour and relief.
function clayMaterial(){
  const T=THREE,canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const g=canvas.getContext('2d'),pixels=g.createImageData(128,128);
  for(let z=0;z<128;z++)for(let x=0;x<128;x++){
    const u=2*Math.PI*x/128,v=2*Math.PI*z/128,i=(z*128+x)*4;
    const shade=235+4*Math.sin(u*3+Math.sin(v*2))+3*Math.cos(u-v*4)+1.8*Math.sin(u*19)*Math.cos(v*27);
    pixels.data.set([shade,shade,shade,255],i);
  }
  g.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map,roughness:.69,vertexColors:true,side:T.DoubleSide});
}

function makeBucketEarth() {
  const T=THREE,nx=16,nz=30,width=.99,front=-.994,rear=.477;
  // Longitudinal section of the inside of the rolled steel bottom plate, relative to its hinge.
  const profile=[[-.994,-.92],[-.70,-1.025],[-.425,-1.077],[-.158,-1.08],[.077,-1.04],[.267,-.956],[.413,-.83],[.477,-.67]];
  const geometry=new T.PlaneGeometry(width,rear-front,nx,nz).rotateX(-Math.PI/2);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv,colors=[],columns=[];
  const hash=(x,z)=>Math.sin(x*91.23+z*47.17)*Math.cos(x*37.41-z*79.51);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=front+(i/(nx+1)|0)*(rear-front)/nz;
    const j=Math.max(1,profile.findIndex(q=>q[0]>=z-1e-6)),a=profile[j-1],b=profile[j];
    const bottom=a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]);
    const u=(z-front)/(rear-front),lip=-.92+.86*u;
    const ripple=.025*hash(x,z)+.014*Math.sin(18*z+7*x)-.07*(Math.abs(x)/.5)**2;
    columns.push({z,bottom,lip,ripple});pos.setZ(i,z);uv.setXY(i,x*2,z*2);
    const tint=.92+.09*hash(x+1,z+2);colors.push(tint,tint,tint);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geometry,earthMaterial());mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
  const triangles=geometry.index.array.slice(),indices=geometry.index,wet=new Uint8Array(pos.count);
  const dry=mesh.material,clay=clayMaterial();clay.color.set('#815840');
  let lastLoad=-1,lastPitch=-1000;
  function update(load,pitch,isClay) {
    mesh.material=isClay?clay:dry;
    mesh.visible=load>.0008;if(!mesh.visible){lastLoad=-1;return;}
    if(Math.abs(lastLoad-load)<.001 && Math.abs(lastPitch-pitch)<.35)return;
    lastLoad=load;lastPitch=pitch;
    const slope=-Math.tan(Math.max(-45,Math.min(58,pitch))*.0174533)*.78;
    // Fill the bowl up from its lowest point, letting dry soil keep some slope.
    let lo=-2.5,hi=.6;
    const top=(c,level)=>Math.min(c.lip+Math.max(0,.12*(1-(2*(c.z-front)/(rear-front)-1)**2)),level+slope*c.z+c.ripple);
    for(let n=0;n<11;n++) {
      const mid=(lo+hi)*.5;
      const volume=columns.reduce((v,c)=>v+Math.max(0,top(c,mid)-c.bottom),0)*width*(rear-front)/columns.length;
      if(volume<load)lo=mid;else hi=mid;
    }
    for(let i=0;i<columns.length;i++){
      const c=columns[i],h=top(c,hi);
      wet[i]=h>c.bottom+.004;
      pos.setY(i,Math.max(c.bottom,h));
    }
    let count=0;
    for(let i=0;i<triangles.length;i+=3){
      const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
      if(wet[a]||wet[b]||wet[c]){indices.array[count++]=a;indices.array[count++]=b;indices.array[count++]=c;}
    }
    indices.array.fill(0,count);indices.needsUpdate=true;geometry.setDrawRange(0,count);
    pos.needsUpdate=true;geometry.computeVertexNormals();
  }
  return {mesh,update};
}

function makeBedEarth(sim) {
  const T=THREE,{nx,nz,floor}=sim.bed,w=sim.job.w,d=sim.job.d;
  const geometry=new T.PlaneGeometry(w,d,nx,nz).rotateX(-Math.PI/2);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv,colors=[];
  for(let i=0;i<pos.count;i++){
    uv.setXY(i,pos.getX(i)*2,pos.getZ(i)*2);const v=.94+.06*Math.sin(i*3.41);colors.push(v,v,v);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geometry,earthMaterial());mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.visible=false;let revision=-1;
  function update(bed) {
    if(revision===bed.revision)return;
    revision=bed.revision;mesh.visible=revision>0;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      let sum=0,n=0;
      for(const z of [j-1,j])for(const x of [i-1,i])if(z>=0&&z<nz&&x>=0&&x<nx){sum+=bed.depths[z*nx+x];n++;}
      pos.setY(j*(nx+1)+i,floor-.012+sum/n);
    }
    pos.needsUpdate=true;geometry.computeVertexNormals();
  }
  return {mesh,update};
}
