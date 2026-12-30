// Controls use the cab's CAD coordinates (+Z forward, +X on the operator's left).
function createShovelOperator(T,cab,origin,sticks,travelLevers) {
  const person=createPLPersonLibrary(T).create({body:new T.MeshStandardMaterial({color:0x355b66}),bodyVersion:7});
  const root=person.g,scale=root.children[0].scale.x;
  root.rotation.y=-Math.PI/2;root.position.set(.86,1.68-.80*scale,.045).sub(origin);
  cab.add(root);root.updateMatrix();
  const toPerson=root.matrix.clone().invert(),toPersonRotation=root.quaternion.clone().invert();
  const rubber=new T.MeshStandardMaterial({color:0x303735,roughness:.94});
  const steel=new T.MeshStandardMaterial({color:0x626d6a,roughness:.72});
  const pedals=travelLevers.map(lever=>{
    const pivot=new T.Group();cab.add(pivot);pivot.position.copy(lever.position);
    pivot.position.y=1.408-origin.y;pivot.position.z=.79-origin.z;
    const plate=new T.Mesh(new T.BoxGeometry(.153,.026,.29),rubber);pivot.add(plate);
    for(let i=-2;i<=2;i++){
      const ridge=new T.Mesh(new T.BoxGeometry(.14,.007,.012),steel);
      ridge.position.set(0,.015,i*.046);pivot.add(ridge);
    }
    return pivot;
  });
  const hands=sticks.map(()=>new T.Vector3()),feet=pedals.map(()=>new T.Vector3());
  const grips=hands.map(()=>new T.Quaternion()),basis=new T.Matrix4(),y=new T.Vector3(0,.24,-1).normalize();
  for(const [i,arm] of person.arms.entries()){
    const x=new T.Vector3(i?1:-1,0,0),z=new T.Vector3().crossVectors(x,y);
    grips[i].setFromRotationMatrix(basis.makeBasis(x,y,z));
    // Fold the four fingers over the grip. Each hand keeps its original wrist and thumb.
    const palm=arm.hand.children[0],geo=palm.geometry.clone(),pos=geo.attributes.position;
    for(let k=0;k<pos.count;k++){
      const py=pos.getY(k);
      if(py>=-.066)continue;
      const angle=Math.min(2.35,(-.066-py)/.042),radius=.042+pos.getZ(k);
      pos.setY(k,-.066-radius*Math.sin(angle));pos.setZ(k,radius*Math.cos(angle)-.042);
    }
    geo.computeVertexNormals();geo.computeBoundingSphere();palm.geometry=geo;
  }
  const ankle=new T.Vector3(),tilt=new T.Quaternion(),last=[];
  function update(c) {
    const values=[c.arm,c.slew,c.boom,c.curl,c.left,c.right];
    if(values.every((v,i)=>v===last[i]))return;
    for(let i=0;i<values.length;i++)last[i]=values[i];
    sticks[0].rotation.set(.34*c.arm,0,-.34*c.slew);
    sticks[1].rotation.set(-.34*c.boom,0,.34*c.curl);
    for(let i=0;i<2;i++){
      const stick=sticks[i],pedal=pedals[i],travel=i?c.right:c.left;
      pedal.rotation.x=.25*travel;travelLevers[i].rotation.x=.26*travel;
      hands[i].set(0,.19,-.033).applyQuaternion(stick.quaternion).add(stick.position).applyMatrix4(toPerson);
      feet[i].set(0,.016+.06*scale,-.065).applyQuaternion(pedal.quaternion).add(pedal.position).applyMatrix4(toPerson);
    }
    person.pose({hands,wristTargets:true,feet,snap:true});
    person.head.rotation.z=person.lean*.9;
    for(let i=0;i<2;i++){
      tilt.copy(sticks[i].quaternion).multiply(grips[i]).premultiply(toPersonRotation);
      person.arms[i].hand.quaternion.copy(person.up.quaternion).invert().multiply(tilt);
      const leg=person.legs[i];leg.foot.rotation.z=-pedals[i].rotation.x;
      ankle.set(0,-.06,0).applyQuaternion(leg.foot.quaternion);leg.foot.position.copy(leg.end).add(ankle);
    }
  }
  const neck=root.getObjectByName('首');
  function firstPerson(inside){person.head.visible=neck.visible=!inside;}
  return {root,update,firstPerson};
}
