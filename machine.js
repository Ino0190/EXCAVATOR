// Build the game mesh from the same millimetre sketches and component hierarchy as CadKit.
function createExcavator(project, solve) {
  const T = THREE, mm = .001, rad = Math.PI / 180;
  const root = new T.Group(), nodes = {}, pivots = {}, containers = {};
  const sketches = new Map(project.sketches.map(s => [s.id, s]));
  const joints = new Map(project.assemblyJoints.map(j => [j.childId, j]));
  const steel = new T.MeshStandardMaterial({vertexColors:true, roughness:.67, metalness:.24});
  const glass = new T.MeshStandardMaterial({vertexColors:true, transparent:true, opacity:.29, depthWrite:false, roughness:.18, side:T.DoubleSide});
  const vector = a => new T.Vector3(...a).multiplyScalar(mm);
  function outline(s) {
    const shape = new T.Shape();
    for (const [i, v] of s.shapes.entries()) {
      const path = i ? new T.Path() : shape;
      if (v.type === 'circle') path.absarc(0,0,v.r*mm,0,2*Math.PI,false);
      else for (const [k,[x,y]] of v.pts.entries()) k ? path.lineTo(x*mm,y*mm) : path.moveTo(x*mm,y*mm);
      if (i) shape.holes.push(path);
    }
    return shape;
  }
  function extrude(op) {
    const s = sketches.get(op.sketchId);
    const g = new T.ExtrudeGeometry(outline(s), {depth:op.depth*mm, bevelEnabled:false, curveSegments:10});
    if (s.frame) {
      const n = new T.Vector3(...s.frame.n), u = new T.Vector3(...s.frame.u);
      u.addScaledVector(n,-n.dot(u)).normalize();
      g.applyMatrix4(new T.Matrix4().makeBasis(u,new T.Vector3().crossVectors(n,u),n).setPosition(vector(s.frame.origin)));
    } else if (s.plane === 'side') g.rotateY(Math.PI/2).translate(s.offset*mm,0,0);
    else g.rotateX(-Math.PI/2).translate(0,s.offset*mm,0);
    return g;
  }
  function loft(op) {
    const rings = op.sections.map(section => {
      const s = sketches.get(section.sketchId);
      return s.shapes[0].pts.map(([x,y])=>new T.Vector3(x*mm,s.offset*mm,-y*mm));
    });
    // Orient each ring counterclockwise as seen from above.
    if (T.ShapeUtils.isClockWise(rings[0].map(p=>new T.Vector2(p.x,-p.z)))) rings.forEach(r=>r.reverse());
    const coords = [], tri = (a,b,c) => coords.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    const bottom = rings[0], top = rings[rings.length-1];
    for (const [a,b,c] of T.ShapeUtils.triangulateShape(bottom.map(p=>new T.Vector2(p.x,-p.z)),[])) {
      tri(bottom[c],bottom[b],bottom[a]); tri(top[a],top[b],top[c]);
    }
    for (let r=1;r<rings.length;r++) for(let i=0;i<bottom.length;i++) {
      const j=(i+1)%bottom.length, a=rings[r-1], b=rings[r];
      tri(a[i],a[j],b[j]); tri(a[i],b[j],b[i]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3)); g.computeVertexNormals(); return g;
  }
  const cabPanes=[],trackSets=[], shoeWidth=3.58, radius=.422, trackLength=2*shoeWidth+2*Math.PI*radius;
  function trackAt(s) {
    s=((s%trackLength)+trackLength)%trackLength;
    if (s<shoeWidth) return [s-1.79,.04,0];
    s-=shoeWidth;
    if(s<Math.PI*radius) { const a=s/radius-Math.PI/2; return [1.79+radius*Math.cos(a),.462+radius*Math.sin(a),-(a+Math.PI/2)]; }
    s-=Math.PI*radius;
    if(s<shoeWidth) return [1.79-s,.884,-Math.PI];
    const a=(s-shoeWidth)/radius+Math.PI/2;
    return [-1.79+radius*Math.cos(a),.462+radius*Math.sin(a),-(a+Math.PI/2)];
  }
  const sticks=[],travelLevers=[];
  const stamp=new T.Object3D();
  function tracks(left,right) {
    for (const {mesh,side} of trackSets) {
      for(let i=0;i<49;i++) {
        const [z,y,a]=trackAt(i*trackLength/49-(side>0?left:right));
        stamp.position.set(side*1.19,y,z);stamp.rotation.x=a;stamp.updateMatrix();mesh.setMatrixAt(i,stamp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  for(const c of project.components) {
    const joint=joints.get(c.id), origin=joint?vector(joint.p):(pivots[c.parentId]||new T.Vector3()).clone();
    const node=new T.Group();nodes[c.id]=node;pivots[c.id]=origin;
    if(c.parentId){nodes[c.parentId].add(node);node.position.copy(origin).sub(pivots[c.parentId]);}else root.add(node);
    const batches=new Map();
    for(const id of c.idxs) {
      const op=project.ops[id-1], shoe=op.label.match(/^(左|右)シュー (\d+)$/);
      if(shoe && shoe[2]!=='1') continue;
      const g=op.type==='loft'?loft(op):extrude(op);
      const color=new T.Color(project.bodyColors[id]), material=project.bodyMaterials[id]?.opacity?glass:steel;
      if(shoe) {
        const side=shoe[1]==='左'?1:-1;
        g.translate(-side*1.19,-.04,1.79);
        const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:0x565d5e,metalness:.3,roughness:.85}),49);
        mesh.castShadow=true;mesh.frustumCulled=false;node.add(mesh);trackSets.push({mesh,side});continue;
      }
      if(c.id==='cab' && ['操作レバー','レバーグリップ','走行レバー'].includes(op.label)){
        const base=vector(sketches.get(op.sketchId).frame.origin);
        const travel=op.label==='走行レバー', pair=travel?travelLevers:sticks;
        const side=base.x>.85?0:1;
        if(!pair[side]){
          pair[side]=new T.Group();pair[side].name=op.label+(side?'右':'左');
          pair[side].position.copy(base).sub(origin);node.add(pair[side]);
        }
        const pivot=pair[side].position.clone().add(origin);
        g.translate(-pivot.x,-pivot.y,-pivot.z);
        const part=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.72,metalness:travel?.4:.05}));
        part.castShadow=true;pair[side].add(part);continue;
      }
      g.translate(-origin.x,-origin.y,-origin.z);
      if(!batches.has(material)) batches.set(material,{positions:[],colors:[],normals:[]});
      const batch=batches.get(material);
      for(const v of g.attributes.position.array) batch.positions.push(v);
      for(const v of g.attributes.normal.array) batch.normals.push(v);
      for(let i=0;i<g.attributes.position.count;i++) batch.colors.push(color.r,color.g,color.b);
      g.dispose();
    }
    for(const [mat,b] of batches) {
      const g=new T.BufferGeometry();
      for(const [key,data] of [['position',b.positions],['normal',b.normals],['color',b.colors]]) g.setAttribute(key,new T.Float32BufferAttribute(data,3));
      const m=new T.Mesh(g,mat);m.castShadow=mat!==glass;m.receiveShadow=true;node.add(m);
      if(c.id==='cab' && mat===glass)cabPanes.push(m);
    }
    if (joint) containers[c.id]={node,joint,rest:node.position.clone(),axis:new T.Vector3(...joint.d)};
  }
  tracks(0,0);
  const operator=createShovelOperator(T,nodes.cab,pivots.cab,sticks,travelLevers);
  const tip=new T.Object3D(),earth=makeBucketEarth();
  tip.position.set(0,-.903,-1.25);nodes.bucket.add(tip,earth.mesh);
  function pose(s) {
    root.position.set(s.x,0,s.z);root.rotation.y=s.yaw;
    const v=solve(s.slew/rad,s.boom,s.arm,s.curl);
    for(const {node,joint,rest,axis} of Object.values(containers)) {
      if(joint.type==='prismatic')node.position.copy(rest).addScaledVector(axis,v[joint.id]*mm);
      else node.quaternion.setFromAxisAngle(axis,v[joint.id]*rad);
    }
    operator.update(s.controls);
    earth.update(s.load,s.boom+s.arm+s.curl,s.isClay);
    root.updateMatrixWorld(true);
  }
  const meter=createCabMeter(T,document.getElementById('meterScreen'),nodes.cab,pivots.cab);
  function cabView(inside){
    operator.firstPerson(inside);
    for(const pane of cabPanes)pane.visible=!inside;
  }
  return {root,pose,tip,tracks,cabView,meter,person:operator.root,cab:nodes.cab,eye:new T.Vector3(.86,2.48,.25).sub(pivots.cab)};
}
