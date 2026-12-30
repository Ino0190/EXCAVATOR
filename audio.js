// Local game mix of the recorded diesel and synthesized hydraulic, track and soil sounds.
function createSiteAudio(ctx) {
  const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  function channel(destination=master){
    const gain=ctx.createGain();gain.gain.value=0;gain.connect(destination);return gain;
  }
  function filter(type,hz,q=.7){
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;return f;
  }
  function oscillator(type,hz,out){
    const o=ctx.createOscillator();o.type=type;o.frequency.value=hz;o.connect(out);o.start();return o;
  }
  // A single field-recorded loop preserves the timing of individual combustion pulses.
  const bytes=atob(shovelDieselRecording.pcm16);
  const recording=ctx.createBuffer(1,bytes.length/2,shovelDieselRecording.sampleRate);
  const samples=recording.getChannelData(0);
  for(let i=0;i<samples.length;i++){
    const value=bytes.charCodeAt(i*2) | bytes.charCodeAt(i*2+1)<<8;
    samples[i]=(value>=32768?value-65536:value)/32768;
  }
  const motor=channel(),body=filter('lowshelf',195),tone=filter('lowpass',1450);
  const diesel=ctx.createBufferSource();
  diesel.buffer=recording;diesel.loop=true;diesel.playbackRate.value=.70;
  diesel.connect(body);body.connect(tone);tone.connect(motor);diesel.start();
  const sampleRate=ctx.sampleRate,buf=ctx.createBuffer(1,2*sampleRate,sampleRate),data=buf.getChannelData(0);
  let seed=151,brown=0;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;const white=seed/2147483648-1;
    brown=.75*brown+.25*white;data[i]=.72*white+.65*brown;
  }
  const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true;noise.start();
  function noiseBand(hz,q){
    const gain=channel(),f=filter('bandpass',hz,q);noise.connect(f);f.connect(gain);return gain;
  }
  const hydraulic=noiseBand(810,.85);
  const tread=noiseBand(340,.8),grind=noiseBand(810,.8),sand=noiseBand(2600,.72),thud=noiseBand(190,.82);
  const panRattle=noiseBand(850,5.5),ringA=channel(),ringB=channel();
  oscillator('sine',186,ringA);oscillator('sine',327,ringB);
  let observed=null,time=0,ground=0,steel=0,excavated=0;
  let prevBoom=0,prevArm=0,prevCurl=0,prevSlew=0;
  const set=(p,v,t=.09)=>p.setTargetAtTime(v,ctx.currentTime,t);
  function update(sim,input,enabled){
    set(master.gain,enabled?.62:0,enabled?.055:.018);
    if(!sim)return;
    const s=sim.state,c=s.sound;
    if(sim!==observed || !enabled){
      prevBoom=s.boom;prevArm=s.arm;prevCurl=s.curl;prevSlew=s.slew;
      observed=sim;time=s.seconds;ground=c.earth;steel=c.steel;excavated=c.cut;
      if(!enabled){
        for(const g of [hydraulic,tread,sand,thud,grind,ringA,ringB,panRattle])set(g.gain,0,.025);
        return;
      }
    }
    const dt=Math.max(.016,s.seconds-time);
    const contact=Math.min(1,(c.steel-steel)/dt*2.4),soilHit=Math.min(1,(c.earth-ground)/dt*2.0),bite=Math.min(1,(c.cut-excavated)/dt*3);
    time=s.seconds;ground=c.earth;steel=c.steel;excavated=c.cut;
    const travel=Math.min(1,Math.abs(input.travel||0)+Math.abs(input.turn||0));
    const lift=(s.boom-prevBoom)/(18*dt);
    const flow=Math.min(1,Math.abs(lift)+Math.abs(s.arm-prevArm)/(25*dt)+Math.abs(s.curl-prevCurl)/(40*dt)+Math.abs(s.slew-prevSlew)/(.83*dt));
    prevBoom=s.boom;prevArm=s.arm;prevCurl=s.curl;prevSlew=s.slew;
    const pressure=Math.min(1,.70*travel+.23*flow+.53*bite+.64*Math.max(0,lift)*(.40+.60*s.load/Excavation.cap));
    const working=s.engineRpm>1200;
    set(diesel.playbackRate,s.engineRpm/Excavation.referenceRpm,.045);
    set(body.gain,1+pressure*4,.16);set(tone.frequency,1280+420*pressure,.23);
    set(motor.gain,.32+(working?.022:0)+.072*pressure,.16);
    set(hydraulic.gain,.063*flow,.07);
    set(tread.gain,travel*(.13+.08*Math.sin(s.seconds*36)**2),.04);set(grind.gain,.22*bite,.05);
    const stream=Math.min(1,sim.inFlight.length/58);
    set(sand.gain,.115*stream+.08*soilHit,.05);set(thud.gain,.23*soilHit,.06);
    // Successive grains damp the steel ring as the bed fills.
    const damping=.48+.52*Math.exp(-s.delivered*1.8);
    set(panRattle.gain,.21*contact*damping,.06);set(ringA.gain,.029*contact*damping,.07);set(ringB.gain,.013*contact*damping,.08);
  }
  return {update};
}
