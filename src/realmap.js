import * as THREE from "../vendor/three/build/three.module.js";
import { U } from "./barrio.js?v=2";

// Local tangent-plane projection, north = negative Z. One meter is U world units.
export const origin={lat:19.44556,lon:-99.12833};
export const bbox=[19.44355,-99.13043,19.44757,-99.12623];
const R=6378137, rad=Math.PI/180, factor=R*rad*U;
export function project(lat,lon){return [(lon-origin.lon)*factor*Math.cos(origin.lat*rad),-(lat-origin.lat)*factor];}
export function geographic(x,z){return {lat:origin.lat-z/factor,lon:origin.lon+x/(factor*Math.cos(origin.lat*rad))};}
const ends=[project(bbox[0],bbox[1]),project(bbox[2],bbox[3])];
export const bounds={minX:ends[0][0]+2,maxX:ends[1][0]-2,minZ:ends[1][1]+2,maxZ:ends[0][1]-2};
const valid=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon);
const inside=(x,z)=>x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ;
function validate(data){
  if(!Array.isArray(data?.elements)||data.remark)throw Error("Respuesta geográfica incompleta");
  const ways=data.elements.filter(e=>e.type==="way"&&e.geometry?.length>=2&&e.geometry.every(valid));
  if(!ways.some(w=>w.tags?.highway)||!ways.some(w=>w.tags?.building))throw Error("No hay suficientes calles y edificios");
  return ways;
}
// This is a game map snapshot, not live navigation data; reuse any valid
// downloaded copy so a public server is not needed on every play session.
let pendingGeodata=null,sessionGeodata=null;
export async function getGeodata(onProgress=()=>{}){
  if(sessionGeodata)return sessionGeodata;
  if(pendingGeodata)return pendingGeodata;
  pendingGeodata=(async()=>{
    const key="cdmx-osm-tepito-v1";
    try{
      const raw=localStorage.getItem(key);
      if(raw){const cached=JSON.parse(raw);validate(cached.data);onProgress("Usando mapa real guardado…");return cached.data;}
    }catch(e){}
    // Prefer the immutable project snapshot before contacting map servers.
    const snapshots=[
      new URL("../assets/tepito-osm.json",import.meta.url).href,
      "https://raw.githubusercontent.com/angel03207/cdmx-life-rpg/main/assets/tepito-osm.json"
    ];
    for(const url of snapshots){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
      try{
        onProgress("Buscando plano de Tepito guardado en el juego…");
        const response=await fetch(url,{signal:controller.signal});
        if(!response.ok)continue;
        const data=await response.json();validate(data);
        try{localStorage.setItem(key,JSON.stringify({saved:Date.now(),data}));}catch(e){}
        return data;
      }catch(e){}finally{clearTimeout(timer);}
    }
    const box=bbox.join(",");
    const query='[out:json][timeout:20];(way["highway"]('+box+');way["building"]('+box+'););out geom;';
    const endpoints=[
      "https://overpass-api.de/api/interpreter",
      "https://overpass.private.coffee/api/interpreter"
    ];
    const errors=[];
    for(let i=0;i<endpoints.length;i++){
      onProgress("Descargando mapa real · servidor "+(i+1)+" de "+endpoints.length+"…");
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
      try{
        const response=await fetch(endpoints[i]+"?data="+encodeURIComponent(query),{signal:controller.signal});
        if(!response.ok)throw Error("HTTP "+response.status);
        const data=await response.json();
        validate(data);
        try{localStorage.setItem(key,JSON.stringify({saved:Date.now(),data}));}catch(e){}
        return data;
      }catch(e){
        errors.push(e.name==="AbortError"?"tiempo agotado":String(e.message||e));
        // Respect service rate limits rather than retrying immediately.
        if(String(e.message)==="HTTP 429")break;
      }finally{clearTimeout(timer);}
    }
    throw Error("Servidores OSM no disponibles ("+errors.join(" / ")+"). Intenta más tarde.");
  })();
  try{sessionGeodata=await pendingGeodata;return sessionGeodata;}
  finally{pendingGeodata=null;}
}
function distanceSq(x,z,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/den)):0;
  return (x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2;
}
export function polygonBlocks(x,z,poly,r=.39){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if(distanceSq(x,z,a,b)<r*r)return true;
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
function collide(x,z,buildings,r=.39){
  return buildings.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r&&polygonBlocks(x,z,b.poly,r));
}
function number(v){const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:null;}
function roadWidth(t){
  if(t.width&&number(t.width))return Math.min(30,number(t.width));
  if(/footway|pedestrian|path|steps|cycleway/.test(t.highway))return 2;
  if(t.lanes&&number(t.lanes))return Math.min(25,3.05*number(t.lanes));
  return ({primary:12,secondary:10,tertiary:8,residential:6.5,service:4,living_street:5})[t.highway]||5;
}
function clippedLine(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];let lo=0,hi=1;
  for(const [p,q] of [[-dx,a[0]-bounds.minX],[dx,bounds.maxX-a[0]],[-dz,a[1]-bounds.minZ],[dz,bounds.maxZ-a[1]]]){
    if(!p){if(q<0)return null;continue;}
    const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
    if(lo>hi)return null;
  }
  return [[a[0]+dx*lo,a[1]+dz*lo],[a[0]+dx*hi,a[1]+dz*hi]];
}
function mergeColored(geometries){
  let n=0;for(const g of geometries)n+=g.attributes.position.count;
  const p=new Float32Array(n*3),norm=new Float32Array(n*3),colors=new Float32Array(n*3);
  let offset=0;
  for(const g of geometries){p.set(g.attributes.position.array,offset);norm.set(g.attributes.normal.array,offset);colors.set(g.attributes.color.array,offset);offset+=g.attributes.position.array.length;g.dispose();}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(p,3));geo.setAttribute("normal",new THREE.BufferAttribute(norm,3));geo.setAttribute("color",new THREE.BufferAttribute(colors,3));geo.computeBoundingSphere();return geo;
}
function colored(g,c){
  if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}
  if(!g.attributes.normal)g.computeVertexNormals();
  const color=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3)color.toArray(a,i);
  g.setAttribute("color",new THREE.BufferAttribute(a,3));return g;
}
// Stylized CDMX facade details, not a claim about the actual appearance
// of individual OSM buildings. Batch everything into one draw call on mobile.
function addStreetFacades(group,buildings,roads){
  const items=[],dummy=new THREE.Object3D(),limit=4800;
  const palette=[0x5d645f,0x646f75,0x704e43,0x37675d,0x936347];
  function part(c,x,y,z,w,h,d,rot){
    if(items.length>=limit||w<=0||h<=0)return;
    dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    items.push([dummy.matrix.clone(),c]);
  }
  for(const b of buildings){
    const p=b.poly;let area=0;
    for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length];area+=a[0]*q[1]-q[0]*a[1];}
    if(Math.abs(area)<.01)continue;
    const side=area>0?1:-1,h=b.top-.14;
    for(let i=0;i<p.length;i++){
      const a=p[i],q=p[(i+1)%p.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
      if(len<2.1*U||h<2.2*U)continue;
      const tx=dx/len,tz=dz/len,nx=side*tz,nz=-side*tx;
      const mx=(a[0]+q[0])/2,mz=(a[1]+q[1])/2,rot=-Math.atan2(tz,tx);
      if(!inside(mx,mz))continue;
      const street=roads.some(r=>distanceSq(mx+nx*.8*U,mz+nz*.8*U,r.a,r.b)<(r.width/2+4.0*U)**2&&
        distanceSq(mx+nx*U,mz+nz*U,r.a,r.b)<distanceSq(mx-nx*U,mz-nz*U,r.a,r.b));
      if(!street)continue;
      const count=Math.min(18,Math.max(1,Math.floor(len/(2.8*U)))),step=len/count;
      const stories=Math.min(4,Math.max(1,Math.floor(h/(2.7*U)+.1)));
      const paint=palette[Math.abs(b.id+i)%palette.length];
      function panel(along,y,w,height,depth,color,offset=.015){
        const x=a[0]+tx*along,z=a[1]+tz*along;
        part(color,x+nx*offset*U,y,z+nz*offset*U,w*U,height*U,depth*U,rot);
      }
      for(let k=0;k<count;k++){
        const at=(k+.5)*step,x=a[0]+tx*at,z=a[1]+tz*at;
        if(!inside(x,z)||collide(x+nx*.35*U,z+nz*.35*U,buildings,.12*U))continue;
        const w=Math.min(1.18,step/U*.65);
        const shop=(Math.abs(b.id+i*13)%4===0);
        const door=k===Math.floor(count/2);
        if(door||shop){
          const dw=Math.min(shop?2.2:1.05,step/U*.78),dh=Math.min(2.15,h/U-.15);
          panel(at,.14+dh*U/2,dw+.12,dh+.08,.045,0x74665b);
          panel(at,.14+dh*U/2,dw,dh,.035,shop?0x737b7c:paint,.042);
          if(shop){
            for(let stripe=.25;stripe<dh-.1;stripe+=.34)panel(at,.14+stripe*U,dw,.025,.035,0x515b60,.065);
            if(h>2.55*U)panel(at,.14+2.38*U,dw+.15,.3,.045,paint,.065);
          }
        }else{
          panel(at,.14+1.62*U,w+.13,1.12,.055,0xc9bca6);
          panel(at,.14+1.62*U,w,.98,.045,0x344750,.048);
          panel(at,.14+1.62*U,.045,.98,.045,0x9b9e94,.075);
        }
        for(let floor=1;floor<stories;floor++){
          const y=.14+(floor*2.8+1.48)*U;
          if(y+.65*U>=b.top)break;
          panel(at,y,w+.15,1.25,.055,0xd1c2aa);
          panel(at,y,w,1.07,.04,0x3c5159,.048);
          panel(at,y,.05,1.07,.045,0x969b91,.075);
          panel(at,y-.61*U,w+.25,.09,.13,0xbcb09b,.04);
        }
      }
    }
  }
  if(!items.length)return;
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.86}),items.length);
  items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(c));});
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  mesh.name="Fachadas urbanas estilizadas";mesh.receiveShadow=true;group.add(mesh);
}
export function buildRealTepito(scene,data){
  const ways=validate(data),group=new THREE.Group();group.name="Tepito OSM";
  const buildings=[],roads=[],geos=[],roadGeos=[],walkGeos=[],candidates=[];
  const paints=[0xcab99b,0xd5c0ad,0xb7b8a7,0xc68c76,0x93a6a7,0xd1c9a4,0xbba6a3];
  for(const e of ways){
    const t=e.tags||{},points=e.geometry.map(p=>project(p.lat,p.lon));
    if(t.highway&&!/proposed|construction|raceway|abandoned/.test(t.highway)){
      const width=roadWidth(t)*U;
      for(let i=1;i<points.length;i++){
        const segment=clippedLine(points[i-1],points[i]);if(!segment)continue;
        const [a,b]=segment,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        if(len<.05)continue;
        const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
        const g=new THREE.BoxGeometry(width,.025,len+.08);
        g.rotateY(Math.atan2(dx,dz));g.translate(x,.12,z);roadGeos.push(colored(g,width<3.5?0xaba79e:0x45494d));
        if(width>=4*U){
          const walk=new THREE.BoxGeometry(width+2.2*U,.026,len+.1);
          walk.rotateY(Math.atan2(dx,dz));walk.translate(x,.106,z);
          walkGeos.push(colored(walk,0xb8b0a1));
        }
        roads.push({a,b,width,name:t.name||""});
        if(inside(x,z))candidates.push({x,z,name:t.name||"Calle"});
      }
    }
    if(!t.building||t.building==="no"||points.length<4)continue;
    const first=points[0],last=points[points.length-1];
    if(Math.hypot(first[0]-last[0],first[1]-last[1])>.1)continue;
    const poly=points.slice(0,-1);
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    if(maxX<bounds.minX||minX>bounds.maxX||maxZ<bounds.minZ||minZ>bounds.maxZ||poly.length>600)continue;
    const shape=new THREE.Shape();shape.moveTo(poly[0][0],-poly[0][1]);for(let i=1;i<poly.length;i++)shape.lineTo(poly[i][0],-poly[i][1]);shape.closePath();
    const taggedHeight=number(t.height),levels=number(t["building:levels"]);
    const height=Math.min(60,taggedHeight||((levels||((Math.abs(e.id)%3===0)?2:1))*2.95))*U;
    const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:1});geo.rotateX(-Math.PI/2);geo.translate(0,.14,0);
    geos.push(colored(geo,paints[Math.abs(e.id)%paints.length]));
    buildings.push({id:e.id,minX,maxX,minZ,maxZ,top:.14+height,poly});
  }
  if(!buildings.length||!roads.length)throw Error("El plano no contiene geometría suficiente");
  candidates.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  const spawn=candidates.find(p=>!collide(p.x,p.z,buildings,1));
  if(!spawn)throw Error("No se encontró una calle libre");
  const roadMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97});
  const buildingMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
  if(walkGeos.length){const walks=new THREE.Mesh(mergeColored(walkGeos),roadMat);walks.receiveShadow=true;group.add(walks);}
  const streets=new THREE.Mesh(mergeColored(roadGeos),roadMat);streets.receiveShadow=true;group.add(streets);
  const blocks=new THREE.Mesh(mergeColored(geos),buildingMat);blocks.castShadow=true;blocks.receiveShadow=true;group.add(blocks);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(bounds.maxX-bounds.minX+4,bounds.maxZ-bounds.minZ+4),new THREE.MeshStandardMaterial({color:0xa7a39a,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.set((bounds.minX+bounds.maxX)/2,.09,(bounds.minZ+bounds.maxZ)/2);ground.receiveShadow=true;group.add(ground);
  addStreetFacades(group,buildings,roads);
  scene.add(group);
  function move(p,v,dt){
    const x=THREE.MathUtils.clamp(p.x+v.x*dt,bounds.minX,bounds.maxX);
    if(!collide(x,p.z,buildings))p.x=x;else v.x=0;
    const z=THREE.MathUtils.clamp(p.z+v.z*dt,bounds.minZ,bounds.maxZ);
    if(!collide(p.x,z,buildings))p.z=z;else v.z=0;
  }
  function dispose(){group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
  return {group,buildings,roads,spawn,move,dispose};
}
export function drawRealMap(g,world,position){
  const scale=Math.min(300/(bounds.maxX-bounds.minX),300/(bounds.maxZ-bounds.minZ));
  const px=x=>160+x*scale,pz=z=>160+z*scale;
  g.fillStyle="#aaa495";g.fillRect(0,0,320,320);g.lineCap="round";g.strokeStyle="#414950";
  for(const r of world.roads){g.lineWidth=Math.max(1,r.width*scale);g.beginPath();g.moveTo(px(r.a[0]),pz(r.a[1]));g.lineTo(px(r.b[0]),pz(r.b[1]));g.stroke();}
  g.fillStyle="#d7b99b";
  for(const b of world.buildings){g.beginPath();b.poly.forEach((p,i)=>i?g.lineTo(px(p[0]),pz(p[1])):g.moveTo(px(p[0]),pz(p[1])));g.closePath();g.fill();}
  g.fillStyle="#67ddff";g.beginPath();g.arc(px(position.x),pz(position.z),4.5,0,Math.PI*2);g.fill();
  g.fillStyle="#fff";g.font="bold 11px system-ui";g.fillText("N ↑   OpenStreetMap",10,15);
}
