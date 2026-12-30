// A 20-tonne-class excavator, millimetres. +Z faces the bucket, +X is the cab side.
// Reference: Komatsu Europe PC210/LC/NLC-11 product photos and RitchieSpecs PC210LC-11.
// https://www.komatsu.eu/en/excavators/crawler-excavators/standard-crawler-excavators/pc210lcnlc-11
// https://www.ritchiespecs.com/model/komatsu-pc210lc-11-hydraulic-excavator
// Link outlines are laid out in the side elevation [z,y]. Each construction step is editable in CadKit.
function makeExcavator21Project(onKinematics){
  const sketches=[],ops=[],components=[],assemblyJoints=[],assemblyLoops=[],poses=[],bodyColors={},bodyMaterials={};
  const gold='#efb72d',light='#ffce44',ochre='#bd8724',steel='#424a51',track='#41484c',
    dark='#293138',black='#1d262b',silver='#afb9bc',glass='#7eacb6',edge='#768083';
  let owner;
  function component(id,name,parentId=null){
    owner={id,name,parentId,idxs:[]};components.push(owner);return id;
  }
  function select(id){owner=components.find(c=>c.id===id);}
  function sketch(plane,offset,shapes,frame){
    const id=sketches.length+1;
    sketches.push({id,name:'輪郭 '+id,plane,offset,shapes,frame,visible:false});return id;
  }
  const poly=pts=>({type:'poly',closed:true,pts}),circle=r=>({type:'circle',cx:0,cy:0,r});
  function body(label,color,feature){
    const id=ops.length+1;ops.push({...feature,label,featureId:'ex-'+id,_dBodies:1});
    owner.idxs.push(id);bodyColors[id]=color;
    if(color===glass)bodyMaterials[id]={color,opacity:.43,roughness:.22,metalness:.12};
    if(color===silver)bodyMaterials[id]={color,metalness:.72,roughness:.28};
  }
  function extrusion(label,color,id,depth){body(label,color,{type:'extrude',sketchId:id,depth,mode:'new'});}
  function side(label,c,x,w,pts,holes=[]){
    const shapes=[pts,...holes].map(loop=>poly(loop.map(([z,y])=>[-z,y])));
    extrusion(label,c,sketch('side',x,shapes),w);
  }
  const floorLoop=p=>poly(p.map(([x,z])=>[x,-z]));
  function deck(label,c,y,h,pts){extrusion(label,c,sketch('floor',y,[floorLoop(pts)]),h);}
  function box(label,c,x0,x1,y0,y1,z0,z1){deck(label,c,y0,y1-y0,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]);}
  function deckLoft(label,c,rings){
    const sections=rings.map(([y,pts])=>({kind:'sketch',sketchId:sketch('floor',y,[floorLoop(pts)])}));
    body(label,c,{type:'loft',sections,exact:true,ruled:true,smooth:false});
  }
  function tube(label,c,a,b,r){
    const v=b.map((n,i)=>n-a[i]),len=Math.hypot(...v),n=v.map(d=>d/len);
    const frame={origin:a,n,u:Math.abs(n[0])<.8?[1,0,0]:[0,0,1]};
    extrusion(label,c,sketch('front',0,[circle(r)],frame),len);
  }
  function pin(label,c,x0,x1,p,r){tube(label,c,[x0,p[1],p[0]],[x1,p[1],p[0]],r);}
  // Offset a polyline along its averaged normals. Used for bent steel and hydraulic lines.
  function band(path,width){
    const normals=path.slice(1).map(([x,y],i)=>{
      const dx=x-path[i][0],dy=y-path[i][1],h=Math.hypot(dx,dy);return [-dy/h,dx/h];
    });
    const offset=(i,w)=>{
      const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)],k=w/(1+a[0]*b[0]+a[1]*b[1]);
      return [path[i][0]+k*(a[0]+b[0]),path[i][1]+k*(a[1]+b[1])];
    };
    return path.map((_,i)=>offset(i,width/2)).concat(path.map((_,i)=>offset(i,-width/2)).reverse());
  }
  function strip(label,c,x,w,path,h){side(label,c,x,w,band(path,h));}
  function hoseBend(start,control1,control2,end){
    return Array.from({length:17},(_,i)=>{
      const t=i/16,s=1-t;
      return start.map((v,j)=>s*s*s*v+3*s*s*t*control1[j]+3*s*t*t*control2[j]+t*t*t*end[j]);
    });
  }
  const rad=a=>a*Math.PI/180,deg=a=>a*180/Math.PI;
  const point=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const distance=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
  const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
  function roundEnd(p,q,r1,r2){
    const a=angle(p,q),out=[];
    for(const [c,r,b] of [[q,r2,a-Math.PI/2],[p,r1,a+Math.PI/2]]){
      for(let i=0;i<=12;i++)out.push([c[0]+r*Math.cos(b+i*Math.PI/12),c[1]+r*Math.sin(b+i*Math.PI/12)]);
    }return out;
  }
  function joint(id,name,parentId,childId,p,d,min,max,type='revolute'){
    assemblyJoints.push({id,name,parentId,childId,type,p,d,min,max,value:0});
  }
  function closure(id,a,b,p){assemblyLoops.push({id,kind:'point',a:{comp:a,p},b:{comp:b,p}});}
  const base=component('tracks','下部走行体');
  box('センターフレーム',steel,-1000,1000,440,840,-1040,1070);
  tube('旋回輪・下側フランジ',edge,[0,810,0],[0,885,0],870);
  tube('旋回ベアリング',black,[0,885,0],[0,1010,0],815);
  // 49 individual triple-grouser shoes on a closed pitch line around each track.
  const half=1790,rc=422,cy=462,straight=2*half,arc=Math.PI*rc,perimeter=2*(straight+arc);
  function trackAt(s){
    if(s<straight)return [-half+s,cy-rc,1,0];s-=straight;
    if(s<arc){const a=-Math.PI/2+s/rc;return [half+rc*Math.cos(a),cy+rc*Math.sin(a),-Math.sin(a),Math.cos(a)];}s-=arc;
    if(s<straight)return [half-s,cy+rc,-1,0];s-=straight;
    const a=Math.PI/2+s/rc;return [-half+rc*Math.cos(a),cy+rc*Math.sin(a),-Math.sin(a),Math.cos(a)];
  }
  for(const sign of [-1,1]){
    const x=sign*1190,x0=x-300,outer=x+sign*200,hand=sign>0?'左':'右';
    const disc=(name,p,r,w,dx=0,c=steel)=>pin(hand+name,c,x+sign*dx-w/2,x+sign*dx+w/2,p,r);
    const capsule=r=>roundEnd([-half,cy],[half,cy],r,r);
    side(hand+'履帯リンク',dark,x-170,340,capsule(412),[capsule(345)]);
    for(let i=0;i<49;i++){
      const [z,y,tz,ty]=trackAt(i*perimeter/49),a=perimeter/98-2;
      const outline=[[-a,3],[-a,-15],[-a+9,-21],[-a+11,-38],[-a+23,-39],[-a+28,-20],[-10,-20],[-8,-39],[6,-40],[13,-20],[a-26,-20],[a-22,-38],[a-9,-38],[a-6,-16],[a,-15],[a,3]];
      side(hand+'シュー '+(i+1),i%5===0?'#50565a':track,x0,600,outline.map(([t,h])=>[z+tz*t-ty*h,y+ty*t+tz*h]));
    }
    for(let i=0;i<9;i++){
      const z=-1420+i*355;disc('下転輪 '+(i+1),[z,220],151,375,0,dark);
      disc('転輪ボス '+(i+1),[z,220],72,52,190,steel);
    }
    for(const z of [-850,850])disc('上転輪',[z,749],115,350);
    side(hand+'トラックフレーム',steel,x-195,390,[[-1770,420],[-1430,620],[-870,710],[1030,710],[1540,590],[1770,460],[1510,303],[950,310],[-1390,310]]);
    disc('遊動輪',[half,cy],352,345,0,'#566067');disc('アイドラカバー',[half,cy],205,70,171);
    const gear=[];for(let k=0;k<23;k++)for(const [f,r] of [[0,325],[.15,378],[.50,378],[.65,325]]){
      const a=2*Math.PI*(k+f)/23;gear.push([-half+r*Math.cos(a),cy+r*Math.sin(a)]);
    }
    side(hand+'駆動スプロケット',edge,x-105,210,gear);
    disc('走行減速機',[-half,cy],265,235,105,dark);disc('終減速機の蓋',[-half,cy],197,20,229,steel);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;disc('蓋ボルト',[-half+165*Math.cos(a),cy+165*Math.sin(a)],16,13,244,edge);
    }
    for(const z of [-1090,910])side(hand+'ガイドガード',dark,Math.min(outer,outer+sign*25),25,[[z-210,345],[z-160,221],[z+160,221],[z+210,345]]);
  }

  const house=component('upper','上部旋回体',base);
  joint('slew','上部旋回',base,house,[0,950,0],[0,1,0],-180,180);
  function rearLine(w,rear){
    const line=[];for(let i=0;i<=24;i++){
      const a=i*Math.PI/24;line.push([w*Math.cos(a),-1870-(rear-1870)*Math.sin(a)]);
    }return line;
  }
  const deckPlan=(w,rear)=>[[-w,1450],[-w+140,1610],[w-120,1610],[w,1470],...rearLine(w,rear)];
  deckLoft('旋回フレーム外周',gold,[[993,deckPlan(1305,2760)],[1060,deckPlan(1380,2820)],[1225,deckPlan(1380,2820)]]);
  const weight=(w,rear,front)=>[[-w,front],[w,front],...rearLine(w,rear)];
  deckLoft('鋳造カウンターウェイト',gold,[[1225,weight(1350,2815,-1670)],[1350,weight(1395,2850,-1660)],[1970,weight(1395,2810,-1680)],[2145,weight(1325,2720,-1770)],[2170,weight(1280,2660,-1810)]]);
  for(const sign of [-1,1]){
    const face=x=>-1870-966*Math.sqrt(1-(x/1395)**2);
    function reflector(name,c,w,y,h,inset){
      const a=sign*840-w/2,b=a+w;
      deck(name,c,y,h,[[a,face(a)-inset],[b,face(b)-inset],[b,face(b)+11],[a,face(a)+11]]);
    }
    reflector('後部反射器の台座',black,222,1515,85,15);
    reflector('赤色反射板','#b92f21',195,1525,64,21);
  }
  function cover(name,x0,x1,z0,z1,y0,y1,c){
    const plan=(inset,cut)=>[[x0+inset+cut,z0+inset],[x1-inset-cut,z0+inset],[x1-inset,z0+inset+cut],[x1-inset,z1-inset-cut],[x1-inset-cut,z1-inset],[x0+inset+cut,z1-inset],[x0+inset,z1-inset-cut],[x0+inset,z0+inset+cut]];
    deckLoft(name,c,[[y0,plan(0,60)],[y1-75,plan(0,60)],[y1,plan(37,62)]]);
  }
  cover('エンジンルーム',-1330,1330,-1940,-505,1220,2215,gold);
  cover('右油圧機器室',-1325,-445,-550,1270,1220,2105,gold);
  cover('エンジンフード',-985,925,-1860,-730,2190,2340,'#555c5c');
  for(let i=0;i<11;i++)box('フード冷却スリット',dark,-755,330,2339,2345,-1715+i*72,-1690+i*72);
  for(const sign of [-1,1])for(const z of [-1480,-861]){
    const sx=sign*1331;
    side('側面点検扉',ochre,Math.min(sx,sx+sign*9),9,[[z-284,1310],[z+276,1310],[z+276,2070],[z-284,2070]]);
    side('点検扉外板',gold,Math.min(sx+sign*9,sx+sign*16),7,[[z-273,1320],[z+266,1320],[z+266,2057],[z-273,2057]]);
    for(let i=0;i<9;i++)box('吸気ルーバー',dark,Math.min(sx+sign*16,sx+sign*24),Math.max(sx+sign*16,sx+sign*24),1660+i*34,1675+i*34,z-209,z+205);
    box('サービスラッチ',steel,Math.min(sx+sign*16,sx+sign*32),Math.max(sx+sign*16,sx+sign*32),1400,1462,z+164,z+195);
  }
  tube('排気管',dark,[-790,2300,-1550],[-790,2610,-1550],65);
  tube('排気口斜管',dark,[-790,2600,-1550],[-790,2695,-1645],64);
  cover('前部工具箱',-1310,-700,1180,1590,1220,1510,gold);
  tube('作動油給油口',dark,[-876,2104,690],[-876,2142,690],89);
  box('乗降ステップ縁',steel,1310,1480,932,969,345,1030);
  for(const z of [360,480,600,720,840,960])box('乗降ステップ滑り止め',edge,1373,1478,969,978,z,z+20);
  for(const z of [397,984])box('ステップ取付金具',dark,1330,1385,962,1070,z,z+32);
  for(const z of [-1550,-800,-100,625])tube('サービス手すり支柱',steel,[-1340,2080,z],[-1340,2660,z],19);
  tube('サービスデッキ手すり',steel,[-1340,2658,-1560],[-1340,2658,625],21);
  tube('前手すり斜材',steel,[-1340,2658,625],[-1340,2050,1150],21);

  // Open cab with two glazed sides and a split, inclined windscreen.
  const cab=component('cab','運転室',house),left=1355,right=360;
  const cabin=[[-535,1245],[1505,1245],[1550,1380],[1425,2100],[1178,2860],[1060,3000],[-413,3000],[-526,2880]];
  const window=[[-421,1630],[1362,1630],[1310,2055],[1080,2800],[995,2880],[-366,2880],[-421,2798]];
  for(const x of [right,left-59]){
    side('キャブ側部フレーム',black,x,59,cabin,[window]);
    side('側窓ガラス',glass,x+23,12,window);
    strip('ドア縦桟',black,x,62,[[210,1600],[151,2910]],58);
    strip('前窓の補強桟',black,x,62,[[1120,1620],[965,2875]],42);
    side('下部ドアスキン',gold,x-1,61,[[-515,1260],[1492,1260],[1525,1375],[1260,1490],[855,1462],[45,1660],[-485,1710]]);
  }
  side('運転室フロア',steel,right,left-right,[[-515,1220],[1500,1220],[1500,1330],[-515,1330]]);
  box('キャブ後壁腰板',gold,right+59,left-59,1325,2330,-525,-473);
  const rearJamb=[[-525,2328],[-473,2328],[-473,2820],[-407,2940],[-443,2980],[-525,2860]];
  for(const x of [right+59,left-112])side('後窓ピラー',black,x,53,rearJamb);
  box('後窓ガラス',glass,right+111,left-111,2328,2865,-505,-493);
  side('後窓上枠',black,right+111,left-right-222,[[-523,2850],[-475,2850],[-407,2940],[-443,2980],[-525,2860]]);
  box('後窓下枠',black,right+59,left-59,2304,2344,-530,-477);
  const pane=(label,c,path,w)=>strip(label,c,right+55,left-right-110,path,w);
  pane('下部フロントガラス',glass,[[1506,1405],[1401,2070]],18);
  pane('正面窓の腰桟',black,[[1405,2055],[1394,2110]],53);
  pane('上部フロントガラス',glass,[[1396,2090],[1159,2846]],20);
  side('屋根外板',gold,right-20,left-right+40,[[-546,2940],[-480,3020],[-400,3045],[1055,3045],[1157,3006],[1210,2928],[1025,2956],[-410,2956]]);
  cover('ルーフハッチ',right+135,left-135,-260,690,3040,3078,'#495456');
  box('ドア取手',dark,left,left+34,1840,1870,-265,-80);
  tube('フロントワイパー',black,[1120,2110,1415],[718,2630,1250],11);
  tube('ワイパーブレード',dark,[662,2500,1297],[800,2780,1205],15);
  for(const x of [right+135,left-130]){
    box('前照灯ケース',steel,x-86,x+86,2890,2984,1160,1266);
    box('作業灯レンズ','#ecedce',x-72,x+72,2901,2973,1266,1274);
  }
  tube('ミラー取付腕',steel,[left,2785,856],[left+225,2860,990],16);
  box('キャブミラー',black,left+183,left+291,2600,2870,964,1006);
  box('ミラー鏡面',silver,left+189,left+285,2608,2863,959,965);
  box('シート台',dark,665,1120,1310,1590,-210,280);
  side('着座クッション','#526068',590,535,[[-235,1570],[365,1570],[400,1645],[330,1700],[-210,1690]]);
  side('背もたれ',dark,610,490,[[-269,1620],[-189,1620],[-119,2195],[-209,2225],[-302,2130]]);
  for(const x of [560,1190]){
    box('操作コンソール',steel,x-65,x+65,1400,1740,-180,442);
    tube('操作レバー',black,[x,1735,310],[x,1930,351],23);
    tube('レバーグリップ',dark,[x,1888,341],[x,1950,357],37);
  }
  for(const x of [732,962])tube('走行レバー',steel,[x,1345,1015],[x,1755,873],15);
  for(const y of [1585,2165])tube('乗降グリップ取付',dark,[left,y,865],[left+61,y,865],16);
  tube('乗降グリップ',black,[left+61,1580,865],[left+61,2170,865],18);

  const bx=-100,O=[685,1395],B=[5350,4600],C=[6570,4600-Math.sqrt(2900*2900-1220*1220)];
  const P=[C[0]-140,C[1]+435],K=[C[0]+395,C[1]+385],D=[C[0]+268,C[1]-92];
  const xyz=(p,x=bx)=>[x,p[1],p[0]];
  function boss(label,p,r,w,c=ochre){pin(label,c,bx-w/2,bx+w/2,p,r);}
  function capPin(label,p,r,w){
    boss(label,p,r,w,steel);
    for(const sign of [-1,1]){
      const end=bx+sign*(w/2+5);pin(label+' 抜け止め',edge,end-7,end+7,p,r*.78);
      pin(label+' ボルト',dark,end-10,end+10,p,r*.26);
    }
  }
  function ears(label,a,b,spread,width,r){
    for(const sign of [-1,1])side(label,gold,bx+sign*spread-width/2,width,roundEnd(a,b,r*1.28,r));
  }
  select(house);
  ears('旋回フレーム・ブームフート耳',[310,1145],O,264,77,163);
  const boom=component('boom','ブーム',house);
  joint('boomPitch','ブーム起伏',house,boom,xyz(O),[1,0,0],-28,22);
  const boomOutline=[[472,1380],[490,1280],[562,1194],[678,1154],[788,1180],[892,1265],
    [1200,1810],[1535,2340],[1860,2810],[2180,3170],[2460,3380],[2745,3515],
    [3260,3680],[4960,4250],[5275,4354],[5430,4382],[5530,4460],[5576,4568],[5570,4653],
    [5510,4760],[5415,4819],[5305,4825],[4995,4770],[3070,4345],[2690,4260],
    [2450,4170],[2240,4015],[2040,3790],[1760,3370],[1440,2810],[1090,2160],[667,1647],[530,1520]];
  side('溶接箱形ブーム',gold,bx-196,392,boomOutline);
  for(const sign of [-1,1]){
    const x=bx+sign*201;
    side('フート補強ダブラー',light,x-8,16,[[485,1360],[526,1250],[658,1179],[776,1204],[1020,1520],[1420,2215],[1305,2160],[745,1603],[570,1525]]);
    side('ブーム肩の補強板',light,x-9,18,[[1925,3200],[2210,3560],[2530,3815],[2870,3980],[2850,4080],[2670,4165],[2410,4090],[2140,3845]]);
  }
  boss('フート軸受',O,186,489);capPin('ブーム元ピン',O,98,616);
  boss('先端ブッシュ',B,176,439);capPin('アーム支点ピン',B,85,498);
  const boomBase=[1000,1200],boomEnd=[2460,3790],armBase=[2870,4290],armEnd=[5180,5250],bucketBase=[5515,4705];
  ears('アームシリンダー下耳',[2730,4160],armBase,101,46,79);
  for(const sign of [-1,1]){
    const x=bx+sign*216;
    strip('ブーム外側鋼管','#757962',x-13,26,[[1004,1925],[1555,2920],[2060,3735],[2320,4050],[2580,4220],[2985,4335],[4580,4710],[4970,4790]],25);
    const hoseX=bx+sign*267;
    tube('鋼管エルボ',edge,xyz([4960,4790],x),xyz([5005,4798],hoseX),19);
    strip('ブーム先端ホース',black,hoseX-18,36,hoseBend([5005,4798],[5250,4900],[5320,4850],B),37);
    pin('ホース中継継手',steel,Math.min(x,hoseX)-13,Math.max(x,hoseX)+13,B,32);
    for(const p of [[1555,2920],[2580,4220],[4590,4712]])side('配管押さえ',silver,x-19,38,roundEnd([p[0]-10,p[1]+18],[p[0]+10,p[1]-18],14,14));
  }

  const arm=component('arm','アーム',boom);
  joint('armPitch','アーム屈伸',boom,arm,xyz(B),[1,0,0],-46,38);
  const armOutline=[[4989,5135],[5020,5290],[5100,5387],[5215,5404],[5315,5370],[5410,5270],
    [5450,5035],[5550,4765],[5770,4300],[6195,3320],[6505,2530],[6708,C[1]+80],
    [6715,C[1]-12],[6660,C[1]-103],[6564,C[1]-148],[6470,C[1]-113],[6405,C[1]-38],
    [6325,2130],[6110,2530],[5770,3335],[5420,4085],[5215,4420],[5160,4610],[5145,4850]];
  side('アーム箱桁',gold,bx-154,308,armOutline);
  boss('アーム根元の軸受',armEnd,118,356);capPin('アームロッド端ピン',armEnd,60,391);
  boss('バケット取付ボス',C,135,408);capPin('バケット主ピン',C,76,501);
  boss('アイドラリンク支点',P,101,430);capPin('アイドラリンク軸',P,63,501);
  ears('バケットシリンダー取付',[5500,4570],bucketBase,98,38,81);
  for(const sign of [-1,1]){
    const x=bx+sign*163;
    const hoseX=bx+sign*267;
    const path=hoseBend(B,[5360,4160],[5410,4190],[5495,4245]);
    path.push(...hoseBend([5495,4245],[5610,4310],[5565,4400],[5545,4430]).slice(1));
    strip('アーム付根のたるみホース',black,hoseX-18,36,path,37);
    tube('アーム側ホース接続口',edge,xyz([5545,4430],hoseX),xyz([5490,4460],x),21);
    strip('アーム側高圧管',steel,x-13,26,[[5490,4460],[5530,4370],[5650,4240],[5930,3615],[6100,3210]],26);
    strip('配管保護ホース',black,x-16,32,[[6100,3210],[6220,3030],[6230,2970],[6190,2910]],31);
  }

  const bucket=component('bucket','バケット',arm);
  joint('bucketPitch','バケット巻込み',arm,bucket,xyz(C),[1,0,0],-80,52);
  const atC=path=>path.map(([z,y])=>[C[0]+z,C[1]+y]);
  const bowl=atC([[191,-117],[343,-210],[465,-402],[513,-600],[493,-752],[413,-883],[267,-1002],[77,-1078],[-158,-1120],[-425,-1115],[-697,-1061],[-935,-973]]);
  strip('湾曲底板・背板',steel,bx-530,1060,bowl,55);
  const cheek=atC([[177,-97],[338,-181],[478,-388],[529,-590],[513,-754],[428,-902],[278,-1025],[71,-1104],[-160,-1146],[-427,-1140],[-701,-1082],[-984,-990],[-974,-915],[-781,-895],[-568,-798],[-420,-660],[-277,-422],[-188,-235],[-88,-158]]);
  for(const sign of [-1,1]){
    const x=bx+sign*530;side('バケット側板',steel,x-24,48,cheek);
    strip('側面補強リブ',edge,x-31,62,atC([[337,-297],[420,-485],[439,-685],[354,-848],[190,-970],[-83,-1040],[-351,-1041]]),40);
    side('バケット取付耳',dark,bx+sign*205-33,66,atC([[-109,-209],[-126,-59],[-89,63],[-18,106],[67,93],[141,24],[304,7],[367,-65],[355,-166],[229,-242],[-9,-298]]));
  }
  strip('切刃',edge,bx-565,1130,atC([[-679,-1064],[-997,-949]]),81);
  for(const x of [-440,-220,0,220,440]){
    side('交換式ツース',silver,bx+x-52,104,atC([[-865,-1011],[-980,-1025],[-1232,-932],[-1262,-893],[-1192,-890],[-940,-935]]));
  }
  boss('リンク端ボス',D,100,488,dark);
  const rocker=component('rocker','アイドラリンク',arm);
  joint('rock','アイドラリンク回転',arm,rocker,xyz(P),[1,0,0],-110,110);
  for(const sign of [-1,1])side('左右アイドラリンク',gold,bx+sign*216-23,46,roundEnd(P,K,92,84));
  capPin('リンク共通ピン',K,63,502);
  const dog=component('dog','バケット連結リンク',rocker);
  joint('dogPitch','連結リンク回転',rocker,dog,xyz(K),[1,0,0],-140,140);
  side('連結リンク鋳物',steel,bx-146,292,roundEnd(K,D,96,94));capPin('連結リンク先端ピン',D,58,516);
  closure('バケット四節リンク',dog,bucket,xyz(D));

  // Cylinders have a turning barrel and a rod that slides on the barrel's own axis.
  const actuators=[];
  function cylinder(id,label,parent,receiver,a,b,xs,barrelLength,r){
    const length=distance(a,b),dir=b.map((v,i)=>(v-a[i])/length);
    const axis=[0,dir[1],dir[0]],fromA=(x,t)=>xyz(point(a,b,t/length),x);
    const barrel=component(id,label+'・チューブ',parent),rod=id+'Rod';
    joint(id+'Turn',label+' 元ピン',parent,barrel,xyz(a),[1,0,0],-90,90);
    for(const x of xs){
      pin(label+' 元アイ',gold,x-r,x+r,a,r*1.05);
      tube(label+' チューブ',gold,fromA(x,48),fromA(x,barrelLength),r);
      tube(label+' グランド',ochre,fromA(x,barrelLength-62),fromA(x,barrelLength+4),r+9);
      tube(label+' ダストシール',black,fromA(x,barrelLength+4),fromA(x,barrelLength+15),r*.82);
      for(const t of [148,barrelLength-160])tube(label+' 管継手',steel,fromA(x,t),fromA(x+r*1.22,t),22);
      tube(label+' 供給管',edge,fromA(x+r*1.18,148),fromA(x+r*1.18,barrelLength-160),13);
    }
    component(rod,label+'・ピストンロッド',barrel);
    const retract=length-barrelLength-142,rodStart=retract+80;
    joint(id+'Stroke',label+' 伸縮',barrel,rod,xyz(a),axis,-retract,barrelLength-rodStart-50,'prismatic');
    for(const x of xs){
      // Embed the rod in its sleeve even in the most extended preset.
      tube(label+' クロムロッド',silver,fromA(x,rodStart),fromA(x,length-70),r*.62);
      tube(label+' ロッドネック',gold,fromA(x,length-140),fromA(x,length-37),r*.78);
      pin(label+' ロッド端アイ',gold,x-r*.84,x+r*.84,b,r);
      pin(label+' ロッド端押さえ',edge,x-r*.92,x+r*.92,b,r*.49);
    }
    closure(label+' ロッド側結合',rod,receiver,xyz(b));
    actuators.push({id,a,b});
  }
  select(house);ears('ブームシリンダー支持台',[865,1080],boomBase,330,72,97);
  select(boom);boss('ブーム油圧横軸',boomEnd,99,790,ochre);
  cylinder('lift','ブームシリンダー',house,boom,boomBase,boomEnd,[bx-330,bx+330],1680,105);
  cylinder('reach','アームシリンダー',boom,arm,armBase,armEnd,[bx],1460,111);
  cylinder('curl','バケットシリンダー',arm,rocker,bucketBase,K,[bx],1480,91);

  function rotated(p,pivot,a){
    const c=Math.cos(rad(a)),s=Math.sin(rad(a)),x=p[0]-pivot[0],y=p[1]-pivot[1];
    return [pivot[0]+c*x-s*y,pivot[1]+s*x+c*y];
  }
  function rockerKnuckle(d){
    const r=distance(P,K),q=distance(K,D),l=distance(P,d);
    const u=d.map((v,i)=>(v-P[i])/l),t=(r*r-q*q+l*l)/(2*l),h=Math.sqrt(r*r-t*t);
    if(!Number.isFinite(h))throw Error('バケットリンクが届きません');
    const k1=[P[0]+t*u[0]-h*u[1],P[1]+t*u[1]+h*u[0]];
    const k2=[P[0]+t*u[0]+h*u[1],P[1]+t*u[1]-h*u[0]];
    return distance(K,k1)<distance(K,k2)?k1:k2;
  }
  const delta=(a,b)=>deg(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  function jointValues(slew,boomAngle,armAngle,bucketAngle){
    const d=rotated(D,C,bucketAngle),k=rockerKnuckle(d);
    const rock=delta(angle(P,k),angle(P,K)),dogAngle=delta(angle(k,d),angle(K,D));
    const values={slew,boomPitch:-boomAngle,armPitch:-armAngle,bucketPitch:-bucketAngle,rock:-rock,dogPitch:rock-dogAngle};
    const ends=[rotated(boomEnd,O,boomAngle),rotated(armEnd,B,armAngle),k];
    actuators.forEach(({id,a,b},i)=>{
      values[id+'Turn']=-delta(angle(a,ends[i]),angle(a,b));
      values[id+'Stroke']=distance(a,ends[i])-distance(a,b);
    });
    return values;
  }
  if(typeof onKinematics==='function')onKinematics(jointValues);
  function pose(name,slew,boomAngle,armAngle,bucketAngle){
    const values=jointValues(slew,boomAngle,armAngle,bucketAngle);
    for(const j of assemblyJoints)if(values[j.id]<j.min-1e-6||values[j.id]>j.max+1e-6)throw Error(name+' '+j.id+' 可動域外 '+values[j.id]);
    poses.push({name,dur:1.2,angles:{},assemblyValues:values});
  }
  pose('構え',0,0,0,0);
  pose('地面へ伸ばす',0,-10.7,14,-16);
  pose('すくい上げ',0,8,-12,-23);
  pose('旋回・排土',48,16,8,76);
  return {version:5,kernel:'occt',circleMode:'arc',seq:sketches.length+ops.length+1,featureSeq:ops.length+1,
    sketches,ops,components,assemblyJoints,assemblyLoops,poses,bodyColors,bodyMaterials,
    groups:components.map(c=>({name:c.name,idxs:c.idxs.slice()})),joints:[],jointLinks:[],poseLibraryId:'excavator-21',
    deferCadDetails:true,cameraState:{projection:'orthographic',target:[0,2530,2090],position:[14000,7450,10300],up:[0,1,0],orthoHalfHeight:3800,near:1,far:90000}};
}
