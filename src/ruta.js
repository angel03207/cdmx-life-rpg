import * as T from '../vendor/three/build/three.module.js';
import {U} from './barrio.js?v=2';
import {bounds,polygonBlocks} from './realmap.js?v=14';

// Coordinates in the bundled OSM excerpt, in world units.
const stops=[
  ['Mercado 23 Tepito',-20,-230,'Recoger encargo',50],
  ['San Francisco de Asís',135,-70,'Entregar pedido',120],
  ['PILARES La Equidad',-299,238,'Entregar material',180]
];
const key='cdmx.reparto.1';
function read(){
  try{const p=JSON.parse(localStorage.getItem(key));if(Number.isInteger(p?.step)&&p.step>=0&&p.step<=3&&Number.isSafeInteger(p.cash)&&p.cash>=0)return p;}catch{}
  return {step:0,cash:0};
}
const state=read();
const step=2, N=331, count=N*N;
const X=i=>(i%N-165)*step,Z=i=>(Math.floor(i/N)-165)*step;
const cell=(x,z)=>Math.round(x/step)+165+N*(Math.round(z/step)+165);
const moves=[1,-1,N,-N,N+1,N-1,-N+1,-N-1];

// Rasterize only the small rectangle occupied by each physical obstacle.
export function navigation(world){
  const closed=new Uint8Array(count);
  for(let i=0;i<count;i++)closed[i]=X(i)<bounds.minX+1||X(i)>bounds.maxX-1||Z(i)<bounds.minZ+1||Z(i)>bounds.maxZ-1;
  for(const b of world.obstacles){
    for(let z=Math.max(-330,Math.floor(b.minZ/2)*2-2);z<=Math.min(330,b.maxZ+2);z+=2)
    for(let x=Math.max(-330,Math.floor(b.minX/2)*2-2);x<=Math.min(330,b.maxX+2);x+=2)
      if(polygonBlocks(x,z,b.poly,1.45))closed[cell(x,z)]=1;
  }
  function nearest(x,z,field){
    let best=-1,d=Infinity;
    for(let i=0;i<count;i++)if(!closed[i]&&(!field||field[i]>=0)){
      const a=(X(i)-x)**2+(Z(i)-z)**2;
      if(a<d){best=i;d=a;}
    }
    return best;
  }
  function flood(start){
    const next=new Int32Array(count).fill(-1),queue=new Int32Array(count);
    next[start]=start;queue[0]=start;
    let n=1;
    for(let k=0;k<n;k++){
      const i=queue[k];
      for(const m of moves){
        const j=i+m;
        if(closed[j]||next[j]!==-1)continue;
        if(Math.abs(m)>N-2&&Math.abs(m)!==N){
          const v=Math.sign(m)*N;
          if(closed[i+v]||closed[i+m-v])continue;
        }
        next[j]=i;queue[n++]=j;
      }
    }
    return next;
  }
  const reachable=flood(nearest(world.spawn.x,world.spawn.z));
  return (world.pin?[[world.pin.name,world.pin.x,world.pin.z,"Llegaste",0]]:world.center?[]:stops).map(([label,x,z,action,reward])=>{
    const i=nearest(x,z,reachable);
    return {label,x:X(i),z:Z(i),action,reward,next:flood(i)};
  });
}
export function startRoute(world,root){
  let routes=navigation(world),size=world.obstacles.length,last=0;
  const ui=document.createElement('button');ui.id='ruta';root.append(ui);
  ui.onpointerdown=e=>e.stopPropagation();
  const trail=new T.InstancedMesh(new T.RingGeometry(.16,.26,12),new T.MeshBasicMaterial({color:0xffcf51,side:T.DoubleSide}),32);
  trail.frustumCulled=false;world.group.add(trail);
  const point=new T.Object3D();point.rotation.x=-Math.PI/2;
  let near=false;
  ui.onclick=()=>{
    if(world.pin){world.pin=null;routes=navigation(world);last=0;return;}
    if(world.center)return;
    if(state.step===3)state.step=0;
    else if(near){state.cash+=routes[state.step].reward;state.step++;}
    else return;
    near=false;last=0;
    try{localStorage.setItem(key,JSON.stringify(state));}catch{}
  };
  world.navigate=p=>{world.pin=p;routes=navigation(world);last=0;near=false;world.route=[];};
  world.tick=(p,yaw,open)=>{
    ui.hidden=open;
    const now=performance.now();if(now-last<125)return;
    last=now;
    let min=Infinity;world.street="Explorando";
    for(const {a,b,name} of world.roads){
      if(!name)continue;
      const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));
      const d=Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);
      if(d<min){min=d;world.street=name.replace(/^Calle /,"");}
    }
    if(size!==world.obstacles.length){routes=navigation(world);size=world.obstacles.length;}
    const r=routes[world.pin?0:state.step];trail.count=0;world.route=[];
    if(!r&&world.center){ui.hidden=true;return;}
    if(!r){ui.textContent='Ruta completa · $'+state.cash+' MXN de juego · Repetir';ui.className='ready';return;}
    let i=cell(p.x,p.z);
    if(!(r.next[i]>=0)){
      let best=Infinity;
      for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
        const j=cell(p.x,p.z)+a*N+b;
        if(r.next[j]>=0&&a*a+b*b<best){best=a*a+b*b;i=j;}
      }
    }
    let distance=0;
    while(r.next[i]>=0&&world.route.length<count){
      world.route.push([X(i),Z(i)]);
      if(trail.count<32){
        point.position.set(X(i),.18,Z(i));point.updateMatrix();trail.setMatrixAt(trail.count++,point.matrix);
      }
      const j=r.next[i];if(j===i)break;
      distance+=Math.hypot(X(i)-X(j),Z(i)-Z(j));i=j;
    }
    trail.instanceMatrix.needsUpdate=true;
    const direct=Math.hypot(p.x-r.x,p.z-r.z);
    near=direct<6*U&&distance<12*U;
    const [x,z]=world.route[4]||[r.x,r.z];
    const turn=Math.atan2(x-p.x,p.z-z)+yaw;
    const arrow='↑↗→↘↓↙←↖'[(Math.round(turn*4/Math.PI)+8)%8];
    if(world.pin){
      ui.className=near?'ready':'';
      ui.textContent=world.pin.name+'\n'+(near?'Llegaste a la zona':arrow+' '+Math.round((distance||direct)/U)+' m')+' · Quitar ruta ×';
      return;
    }
    ui.className=near?'ready':'';
    ui.textContent=(state.step+1)+'/3  '+r.label+' · $'+state.cash+'\n'+(near?r.action+'  +$'+r.reward:arrow+'  '+Math.round((distance||direct)/U)+' m');
  };
  world.removeRoute=()=>ui.remove();
}
