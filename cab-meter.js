// The same display surface drives the physical LCD and its enlarged cockpit view.
function createCabMeter(T,canvas,cab,origin){
  const screenMap=new T.CanvasTexture(canvas);screenMap.colorSpace=T.SRGBColorSpace;
  const g=canvas.getContext('2d'),unit=new T.BoxGeometry(1,1,1),housing=new T.Group();
  const plastic=new T.MeshStandardMaterial({color:0x303738,roughness:.78}),trim=new T.MeshStandardMaterial({color:0x58615e,roughness:.63});
  const screen=new T.Mesh(new T.PlaneGeometry(.238,.139),new T.MeshBasicMaterial({map:screenMap,toneMapped:false}));
  function box(parent,x,y,z,w,h,d,material){
    const m=new T.Mesh(unit,material);m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
  }
  // Mounted at the right-front pillar, turned inward and slightly up toward the operator.
  const centre=new T.Vector3(.475,2.155,1.04);
  housing.position.copy(centre).sub(origin);
  housing.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(.86,2.48,.25),centre,new T.Vector3(0,1,0)));
  cab.add(housing);
  box(housing,0,0,-.018,.269,.198,.050,plastic);screen.position.set(0,.009,.009);housing.add(screen);
  for(const x of [-.09,-.044,.002,.048,.094])box(housing,x,-.077,.007,.03,.009,.008,trim);
  const bracket=box(cab,0,0,0,.048,.063,.38,trim);
  bracket.position.set(.438,2.13,1.214).sub(origin);
  let last='';
  function paint(sim){
    const s=sim.state,p=sim.tooth(),rpm=Math.round(s.engineRpm/10)*10,load=Math.round(s.load/Excavation.cap*100);
    const gap=(p.y-sim.surface(p.x,p.z)).toFixed(2),key=[rpm,load,gap].join('/');
    if(key===last)return;last=key;
    g.fillStyle='#17292b';g.fillRect(0,0,480,280);
    g.strokeStyle='#435a58';g.lineWidth=2;g.beginPath();g.moveTo(239,20);g.lineTo(239,256);g.moveTo(256,146);g.lineTo(461,146);g.stroke();
    const label=(str,x,y,size,color='#c0d3c5',align='left',bold=false)=>{
      g.fillStyle=color;g.textAlign=align;g.font=(bold?'700 ':'500 ')+size+'px "Hiragino Kaku Gothic ProN",Arial,sans-serif';g.fillText(window.arcadeText(str),x,y);
    };
    const cx=121,cy=158,r=86,from=Math.PI*.75,span=Math.PI*1.5;
    function arc(end,color){g.strokeStyle=color;g.lineWidth=11;g.beginPath();g.arc(cx,cy,r,from,from+span*end);g.stroke();}
    arc(1,'#435957');arc(Math.min(1,rpm/2000),'#eebd58');
    for(let n=0;n<=8;n++){
      const a=from+span*n/8;
      g.strokeStyle='#cbd7ca';g.lineWidth=n%2?1:2;g.beginPath();g.moveTo(cx+74*Math.cos(a),cy+74*Math.sin(a));g.lineTo(cx+68*Math.cos(a),cy+68*Math.sin(a));g.stroke();
    }
    label('エンジン回転',cx,42,22,'#c0d3c5','center');label(String(rpm),cx,168,49,'#fff5d9','center',true);
    label('rpm',cx,197,19,'#c0d3c5','center');label('0',53,240,17);label('2000',164,240,17);
    label('バケット積載',258,45,21);label(load+' %',258,97,41,'#fff5d9','left',true);
    g.fillStyle='#425854';g.fillRect(260,114,188,9);g.fillStyle='#eebd58';g.fillRect(260,114,188*load/100,9);
    label('爪先の対地高',258,182,21);label(gap+' m',258,235,37,'#fff5d9','left',true);
    screenMap.needsUpdate=true;
    canvas.setAttribute('aria-label','エンジン '+rpm+' rpm、バケット '+load+' %、爪先の対地高 '+gap+' m');
  }
  return {screen,paint};
}
