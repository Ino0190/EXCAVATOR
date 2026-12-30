// The operator uses the same hydraulic and slew commands as the player, at the physics tick rate.
function createExcavationDemo(sim) {
  const s=sim.state,approach=(value,goal,step)=>Math.max(-1,Math.min(1,(goal-value)/step));
  const phases=['土山に爪先を合わせる','土に爪先を入れる','バケットを巻いてすくう','土を持ち上げる','搬入先へ旋回する','荷台・盛土の表面に近づける','低い位置で少しずつ排土する','縁を越えて土山へ戻る'];
  let phase=0,pass=0,cutFace=0,dropArm=-3,station=0,cutDepth=0,lastCurl=null,liftTime=0;
  function chooseFace(){
    if(!sim.pit)return [0,.105,-.105,.18,-.18][pass%5];
    const shallowest=sim.pit.marks.find(m=>sim.markDepth(m)<sim.pit.depth) || sim.pit.marks.reduce((a,b)=>sim.markDepth(a)<=sim.markDepth(b)?a:b);
    station=shallowest.z-6.4;
    return Math.atan2(shallowest.x-s.x+.1,shallowest.z-s.z)-s.yaw;
  }
  function releaseBoom(pitch,arm,gap) {
    // Aim the teeth at the changing surface under the mouth, including previous loads.
    let low=-15,high=25;
    for(let i=0;i<9;i++){
      const boom=(low+high)/2,p=sim.tooth({...s,boom,arm,curl:pitch-boom-arm});
      if(p.y-sim.surface(p.x,p.z)<gap)low=boom;else high=boom;
    }
    return (low+high)/2;
  }
  function chooseDropArm(){
    if(!sim.dump)return -3;
    let best=-11,bestScore=-Infinity;
    // Keep the whole bucket clear while lowering and emptying at this particular spot.
    for(let arm=-17;arm<=1;arm++){
      let score=Infinity;
      for(const pitch of [10,22,35,48,58]){
        const boom=releaseBoom(pitch,arm,.49);
        const pose={...s,arm,boom,curl:pitch-boom-arm},p=sim.tooth(pose);
        const lateral=sim.job.w/2-Math.abs(p.x-sim.job.x);
        score=Math.min(score,sim.truckClearance(pose),lateral-.12);
        if(pitch===10){
          for(let b=boom+1;b<s.boom;b+=1.5)score=Math.min(score,sim.truckClearance({...pose,boom:b,curl:pitch-b-arm}));
        }
      }
      if(score>bestScore){bestScore=score;best=arm;}
    }
    return best;
  }
  function input(dt) {
    if(phase===0)cutFace=chooseFace();
    const face=cutFace,targets=sim.dump?[0,-1.20,.95,-.60,1.22,-1.00,.62,0]:[0,.58,-.50];
    const offset=targets[pass%targets.length];
    const aim=Math.atan2(sim.job.x-s.x,sim.job.z+offset-s.z)-s.yaw;
    const swing=(goal)=>approach(s.slew,goal,.83*dt);
    const boom=(goal)=>approach(s.boom,goal,18*dt);
    const arm=(goal)=>approach(s.arm,goal,25*dt);
    const curl=(goal)=>approach(s.curl,goal,40*dt);
    const p=sim.tooth(),travelBoom=sim.dump?28:26,travelArm=sim.dump?-23:3;
    switch(phase){
      case 0:
        if(sim.pit && Math.abs(station-s.z)>.012){
          return {travel:approach(s.z,station,1.5*dt),boom:boom(travelBoom),arm:arm(3),curl:curl(-46),slew:swing(0)};
        }
        if(sim.pit)cutDepth=Math.max(-.86,sim.height(p.x,p.z)-.23);
        if(Math.abs(s.slew-face)<.005 && s.curl>79 && Math.abs(s.arm-3)<.2)phase++;
        return {slew:swing(face),curl:curl(Math.abs(s.slew-face)<.40?80:-46),arm:arm(Math.abs(s.slew-face)<.40?3:travelArm)};
      case 1:
        lastCurl=null;liftTime=0;
        if(p.y<(sim.pit?cutDepth:sim.height(p.x,p.z)-.19) || s.boom<=-21.9)phase++;
        return {boom:-1};
      case 2:
        if(s.curl<=-49){phase++;return {};}
        if(sim.pit){
          // Lift the boom briefly if the lip has stalled against the end of a previous cut.
          if(lastCurl===s.curl && liftTime<=0)liftTime=.14;
          lastCurl=s.curl;
          if(liftTime>0){liftTime-=dt;return {boom:.8,curl:-.25};}
        }
        return sim.pit?{curl:-1,arm:Math.max(-.28,arm(-7))}:{curl:-1};
      case 3:
        if(s.boom>=travelBoom-.18 && Math.abs(s.arm-travelArm)<.2)phase++;
        return {boom:boom(travelBoom),arm:s.boom>12?arm(travelArm):0};
      case 4:
        if(Math.abs(s.slew-aim)<.004){dropArm=chooseDropArm();phase++;}
        return {slew:swing(aim)};
      case 5: {
        const lower=releaseBoom(10,dropArm,.54);
        if(Math.abs(s.boom-lower)<.35 && Math.abs(s.arm-dropArm)<.4 && Math.abs(s.boom+s.arm+s.curl-10)<1)phase++;
        // Reach over the middle while raised before tipping toward the receiving surface.
        if(Math.abs(s.arm-dropArm)>.2)return {arm:arm(dropArm)};
        const lowering=boom(lower),pitch=s.boom+s.arm+s.curl;
        if(pitch<9 && s.boom>lower+.4)return {curl:curl(10-s.boom-s.arm)};
        return {boom:lowering,curl:curl(10-s.boom-lowering*18*dt-s.arm)};
      }
      case 6: {
        const pitch=s.boom+s.arm+s.curl;
        if(!s.load && !sim.inFlight.length){phase++;return {};}
        return {boom:boom(releaseBoom(pitch,s.arm,.48)),curl:Math.min(.42,curl(70))};
      }
      default:
        if(s.boom>=travelBoom-.18 && s.curl<=-45 && Math.abs(s.arm-travelArm)<.2){pass++;phase=0;}
        // First lift straight out of the body. Fold and slew only above the rails.
        return {boom:boom(travelBoom),curl:s.boom>travelBoom-2?curl(-46):0,arm:s.boom>travelBoom-2?arm(travelArm):0};

    }
  }
  return {input,get activity(){return sim.pit&&phase===0?'溝の中心線に履帯と爪先を合わせる':sim.pit&&phase===2?'アームを手前へ引き、粘土をすくう':phases[phase];}};
}
