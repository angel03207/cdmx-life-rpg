import * as THREE from "../vendor/three/build/three.module.js";
import { GLTFLoader } from "../vendor/three/examples/jsm/loaders/GLTFLoader.js";
import { U } from "./barrio.js?v=2";
const source="https://raw.githubusercontent.com/Papyszoo/CC0-Public-Domain-Models/77343cac874f06b73d16ad0063339df7c9ca254c/packs/quaternius-cars/models/";
const types=[["normal_car1",4.45],["normal_car2",4.12],["suv",4.55],["taxi",4.65],["sports_car",4.32]];
const loader=new GLTFLoader();
async function load(name,length){
  let bytes;
  for(const url of [new URL("../assets/cars/"+name+".glb",import.meta.url).href,source+name+"/"+name+".glb"]){
    const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),9000);
    try{
      const res=await fetch(url,{signal:ac.signal});if(!res.ok)continue;
      const b=await res.arrayBuffer();if(b.byteLength<20||new DataView(b).getUint32(0,true)!==0x46546c67)continue;
      bytes=b;break;
    }catch(e){console.info("Car asset",name,e);}finally{clearTimeout(timer);}
  }
  if(!bytes)throw Error("No se pudo descargar "+name);
  let timer;const gltf=await Promise.race([loader.parseAsync(bytes,""),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Tiempo agotado al abrir "+name)),12000);})]).finally(()=>clearTimeout(timer));
  const model=gltf.scene;
  model.updateMatrixWorld(true);
  let bb=new THREE.Box3().setFromObject(model),sz=bb.getSize(new THREE.Vector3());
  if(sz.x>sz.z)model.rotation.y+=Math.PI/2;
  model.updateMatrixWorld(true);bb=new THREE.Box3().setFromObject(model);sz=bb.getSize(new THREE.Vector3());
  if(Math.min(sz.x,sz.y,sz.z)<.001)throw Error("Dimensiones inválidas: "+name);
  const scale=length*U/sz.z,center=bb.getCenter(new THREE.Vector3());
  const normalizer=new THREE.Group();normalizer.add(model);normalizer.scale.setScalar(scale);
  normalizer.position.set(-center.x*scale,-bb.min.y*scale,-center.z*scale);normalizer.updateMatrixWorld(true);
  return {name,root:normalizer,width:sz.x*scale,height:sz.y*scale,length:sz.z*scale};
}
function disposeModel(model){
  model.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}}});
}
function dist(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/den)):0;
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
function polyHit(x,z,poly,r){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];if(dist(x,z,a,b)<r)return true;
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
}
function blocked(x,z,obstacles,r){
  return obstacles.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r&&polyHit(x,z,b.poly,r));
}
export async function addParkedCars(world,bounds){
  const settled=await Promise.allSettled(types.map(([name,length])=>load(name,length)));
  const models=settled.filter(x=>x.status==="fulfilled").map(x=>x.value);
  const errors=settled.filter(x=>x.status==="rejected").map(x=>String(x.reason?.message||x.reason));const failures=errors.length;
  if(!world.group.parent){models.forEach(m=>disposeModel(m.root));return {count:0,models:0,failures,errors};}
  if(!models.length)return {count:0,models:0,failures,errors};
  const placements=models.map(()=>[]),roads=[...world.roads].sort((a,b)=>dist(world.spawn.x,world.spawn.z,a.a,a.b)-dist(world.spawn.x,world.spawn.z,b.a,b.b));
  let count=0;
  const carGroup=new THREE.Group();carGroup.name="Vehículos GLB estacionados";world.group.add(carGroup);
  const candidates=[];
  for(const road of roads){
    const dx=road.b[0]-road.a[0],dz=road.b[1]-road.a[1],len=Math.hypot(dx,dz);
    if(road.width<4*U||len<4.9*U)continue;
    const tx=dx/len,tz=dz/len,nx=tz,nz=-tx;
    const n=Math.max(1,Math.ceil(len/(4.5*U)));
    for(let j=0;j<n;j++)for(const side of [1,-1]){
      const s=(j+.5)*len/n,x=road.a[0]+tx*s,z=road.a[1]+tz*s;
      candidates.push({road,tx,tz,nx,nz,side,x,z,score:Math.hypot(x-world.spawn.x,z-world.spawn.z)});
    }
  }
  candidates.sort((a,b)=>a.score-b.score);
  for(const p of candidates){
    if(count>=24)break;
    const {road,tx,tz,nx,nz,side}=p;
    for(let attempt=0;attempt<models.length;attempt++){
      const idx=(count+attempt)%models.length,m=models[idx],halfW=m.width/2,halfL=m.length/2;
      // Keep the center corridor usable even on narrow streets.
      if(road.width<10.5){
        if(side!==-1||road.width-m.width-.12*U<4.15)continue;
      }else if(road.width/2-m.width-.12*U<2.05)continue;
      const offset=road.width/2-halfW-.12*U,x=p.x+nx*offset*side,z=p.z+nz*offset*side;
      if(Math.hypot(x-world.spawn.x,z-world.spawn.z)<14*U)continue;
      const radius=Math.hypot(halfL,halfW);
      if(x-radius<bounds.minX||x+radius>bounds.maxX||z-radius<bounds.minZ||z+radius>bounds.maxZ)continue;
      let safe=true;
      for(let k=-1;k<=1&&safe;k+=.25){
        const px=x+tx*halfL*k,pz=z+tz*halfL*k;
        if(blocked(px,pz,world.obstacles,halfW+.12*U)){safe=false;break;}
      }
      if(!safe)continue;
      // Require the footprint to remain in the mapped roadway, including
      // adjacent segments, rather than rejecting every nearby intersection.
      const poly=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([l,w])=>[x+l*tx*halfL+w*nx*halfW,z+l*tz*halfL+w*nz*halfW]);
      if(!poly.every(([px,pz])=>roads.some(r=>dist(px,pz,r.a,r.b)<=r.width/2+.18*U)))continue;
      if(roads.some(r=>{
        const rx=r.b[0]-r.a[0],rz=r.b[1]-r.a[1],rl=Math.hypot(rx,rz);
        return r!==road&&rl>0&&Math.abs((rx*tx+rz*tz)/rl)<.65&&dist(x,z,r.a,r.b)<r.width/2+.25*U;
      }))continue;
      const angle=Math.atan2(tx,tz)+(side<0?Math.PI:0);
      if(road.width<10.5)road.driveOffset=Math.max(road.driveOffset||0,m.width+.12*U+2.03-road.width/2);
      placements[idx].push({x,z,angle});
      world.obstacles.push({poly,minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minZ:Math.min(...poly.map(p=>p[1])),maxZ:Math.max(...poly.map(p=>p[1])),top:.14+m.height});
      count++;break;
    }
  }
  world.vehicles=[];
  for(let i=0;i<8;i++){
    const m=models[(i+3)%models.length],group=new THREE.Group(),body=m.root.clone(true);
    const wheels=[],parts=[];
    body.traverse(o=>{if(/wheel/i.test(o.name)&&!/wheel/i.test(o.parent?.name||""))parts.push(o);});
    for(const part of parts){
      const box=new THREE.Box3().setFromObject(part),pivot=new THREE.Group(),parent=part.parent;
      if(box.isEmpty()||!parent)continue;
      const center=box.getCenter(new THREE.Vector3());
      parent.worldToLocal(center);pivot.position.copy(center);parent.add(pivot);
      part.position.sub(center);pivot.add(part);wheels.push(pivot);
    }
    group.add(body);group.visible=false;group.name="Tráfico · "+m.name;
    carGroup.add(group);world.vehicles.push({group,wheels,cruise:7.6+(i%4)*1.15});
  }
  models.forEach((m,idx)=>{
    const list=placements[idx];
    if(!list.length)return;
    for(const p of list){
      const vehicle=new THREE.Group();
      vehicle.name=m.name;vehicle.add(m.root.clone(true));vehicle.position.set(p.x,.14,p.z);vehicle.rotation.y=p.angle;
      vehicle.traverse(mesh=>{if(mesh.isMesh){mesh.castShadow=false;mesh.receiveShadow=true;}});
      carGroup.add(vehicle);
    }
  });
  const closest=Math.min(...placements.flat().map(p=>Math.hypot(p.x-world.spawn.x,p.z-world.spawn.z)/U));
  return {count,models:placements.filter(p=>p.length).length,failures,errors,closest:Number.isFinite(closest)?Math.round(closest):null};
}
