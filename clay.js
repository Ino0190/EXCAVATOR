// A local 5 cm height field resolves the five 10.4 cm teeth without subdividing the yard.
function createClayBed(pit,coarseStep) {
  const step=.05,area=step*step;
  const bounds={
    x0:Math.floor((pit.x-pit.w/2)/coarseStep-1)*coarseStep,
    x1:Math.ceil((pit.x+pit.w/2)/coarseStep+1)*coarseStep,
    z0:Math.floor((pit.z-pit.d/2)/coarseStep-1)*coarseStep,
    z1:Math.ceil((pit.z+pit.d/2)/coarseStep+1)*coarseStep
  };
  const {x0,x1,z0,z1}=bounds,nx=1+Math.round((x1-x0)/step),nz=1+Math.round((z1-z0)/step);
  const heights=new Float32Array(nx*nz),cuts=new Float32Array(nx*nz),touched=[];
  const tool=[[-.997,-.949,-.679,-1.064,-.565,.565]];
  for(const x of [-.44,-.22,0,.22,.44])tool.push([-1.25,-.917,-.976,-1.021,x-.052,x+.052]);
  const inside=(x,z)=>x>x0 && x<x1 && z>z0 && z<z1;
  function height(x,z){
    if(!inside(x,z))return 0;
    const u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*nx+i;
    return (1-b)*(heights[k]*(1-a)+heights[k+1]*a)+b*(heights[k+nx]*(1-a)+heights[k+nx+1]*a);
  }
  // Rasterize a steel edge in its actual pitch and slew plane. Only reached material can enter the bowl.
  function imprint(f,baseHeight){
    for(const [az,ay,bz,by,left,right] of tool){
      const a=az*f.ck-ay*f.sk,b=bz*f.ck-by*f.sk,h0=f.y+az*f.sk+ay*f.ck,h1=f.y+bz*f.sk+by*f.ck;
      const mid=(a+b)/2,xx=f.x+mid*f.sn,zz=f.z+mid*f.cs;
      const width=Math.max(Math.abs(left),Math.abs(right)),length=Math.abs(b-a)/2;
      const rx=width*Math.abs(f.cs)+length*Math.abs(f.sn)+step,rz=width*Math.abs(f.sn)+length*Math.abs(f.cs)+step;
      const imin=Math.max(1,Math.ceil((xx-rx-x0)/step)),imax=Math.min(nx-2,Math.floor((xx+rx-x0)/step));
      const jmin=Math.max(1,Math.ceil((zz-rz-z0)/step)),jmax=Math.min(nz-2,Math.floor((zz+rz-z0)/step));
      for(let j=jmin;j<=jmax;j++)for(let i=imin;i<=imax;i++){
        const x=x0+i*step,z=z0+j*step;
        if(Math.abs(x-pit.x)>pit.w/2 || Math.abs(z-pit.z)>pit.d/2)continue;
        const dx=x-f.x,dz=z-f.z,across=dx*f.cs-dz*f.sn,reach=dx*f.sn+dz*f.cs;
        if(across<left || across>right || reach<Math.min(a,b)-step*.35 || reach>Math.max(a,b)+step*.35)continue;
        const t=Math.abs(b-a)<1e-6?0:Math.max(0,Math.min(1,(reach-a)/(b-a)));
        const k=j*nx+i,cut=heights[k]+baseHeight(x,z)-Math.max(-.95,h0+(h1-h0)*t);
        if(cut<=cuts[k])continue;
        if(cuts[k]===0)touched.push(k);
        cuts[k]=cut;
      }
    }
  }
  function scoop(before,after,capacity,baseHeight) {
    if(capacity<=0)return 0;
    imprint(before,baseHeight);imprint(after,baseHeight);
    let volume=0;
    for(const k of touched)volume+=cuts[k]*area;
    const ratio=volume>capacity?capacity/volume:1;
    let moved=0;
    for(const k of touched){
      const old=heights[k];heights[k]-=cuts[k]*ratio;moved+=(old-heights[k])*area;cuts[k]=0;
    }
    touched.length=0;if(moved>0)bed.revision++;return moved;
  }
  const bed={bounds,nx,nz,step,heights,height,scoop,revision:0};return bed;
}
