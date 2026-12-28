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
  const gltf=await loader.parseAsync(bytes,"");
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
  const failures=settled.filter(x=>x.status==="rejected").length;
  if(!world.group.parent){models.forEach(m=>disposeModel(m.root));return {count:0,models:0,failures};}
  if(!models.length)return {count:0,models:0,failures};
  const placements=models.map(()=>[]),roads=[...world.roads].sort((a,b)=>dist(world.spawn.x,world.spawn.z,a.a,a.b)-dist(world.spawn.x,world.spawn.z,b.a,b.b));
  let count=0;
  const carGroup=new THREE.Group();carGroup.name="Vehículos GLB estacionados";world.group.add(carGroup);
  for(const road of roads){
    if(count>=32)break;
    const dx=road.b[0]-road.a[0],dz=road.b[1]-road.a[1],len=Math.hypot(dx,dz);
    if(road.width<4.7*U||len<8.5*U)continue;
    const tx=dx/len,tz=dz/len,nx=tz,nz=-tx;
    for(let s=4.2*U;s<len-3.1*U&&count<32;s+=9.3*U){
      const idx=count%models.length,m=models[idx],side=(count%2===0?1:-1),halfW=m.width/2,halfL=m.length/2;
      if(road.width<m.width+2.55*U)continue;
      const offset=road.width/2-halfW-.19*U;
      const x=road.a[0]+tx*s+nx*offset*side,z=road.a[1]+tz*s+nz*offset*side;
      if(Math.hypot(x-world.spawn.x,z-world.spawn.z)<5*U)continue;
      if(x-halfL<bounds.minX||x+halfL>bounds.maxX||z-halfL<bounds.minZ||z+halfL>bounds.maxZ)continue;
      let safe=true;
      for(let k=-1;k<=1&&safe;k+=.5){
        const px=x+tx*halfL*k,pz=z+tz*halfL*k;
        if(blocked(px,pz,world.obstacles,halfW+.19*U)){safe=false;break;}
        if(roads.some(r=>{
          if(r===road)return false;
          const rx=r.b[0]-r.a[0],rz=r.b[1]-r.a[1],rl=Math.hypot(rx,rz);
          return rl>0&&Math.abs((rx*tx+rz*tz)/rl)<.85&&dist(px,pz,r.a,r.b)<r.width/2+halfW+.3*U;
        })){safe=false;break;}
      }
      if(!safe)continue;
      const angle=Math.atan2(tx,tz)+(side<0?Math.PI:0);
      placements[idx].push({x,z,angle});
      const poly=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([l,w])=>[x+l*tx*halfL+w*nx*halfW,z+l*tz*halfL+w*nz*halfW]);
      world.obstacles.push({poly,minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minZ:Math.min(...poly.map(p=>p[1])),maxZ:Math.max(...poly.map(p=>p[1])),top:.14+m.height});
      count++;
    }
  }
  const dummy=new THREE.Object3D(),matrix=new THREE.Matrix4();
  models.forEach((m,idx)=>{
    const list=placements[idx];
    if(!list.length){disposeModel(m.root);return;}
    m.root.updateMatrixWorld(true);
    m.root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const inst=new THREE.InstancedMesh(mesh.geometry,mesh.material,list.length);
      for(let i=0;i<list.length;i++){
        const p=list[i];dummy.position.set(p.x,.14,p.z);dummy.rotation.set(0,p.angle,0);dummy.updateMatrix();
        matrix.multiplyMatrices(dummy.matrix,mesh.matrixWorld);inst.setMatrixAt(i,matrix);
      }
      inst.instanceMatrix.needsUpdate=true;inst.receiveShadow=true;inst.castShadow=false;
      inst.computeBoundingSphere();carGroup.add(inst);
    });
  });
  return {count,models:placements.filter(p=>p.length).length,failures};
}
