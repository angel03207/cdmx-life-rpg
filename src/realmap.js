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
function addStreetFacades(group,buildings,roads,spawn){
  // Architectural modules are built at street scale, along actual footprints.
  // Group repeated shapes by geometry to keep mobile draw calls low.
  const dummy=new THREE.Object3D(),boxes=[],tanks=[],signs=new Map();
  const colors=[0xd3a070,0xc87e64,0xb2c5a7,0xd6c6a5,0x8eb2c3,0xd2a3a0,0xe0ce83,0xb9b6a8,0xe2d9c7];
  const trims=[0xf0e2ce,0x8f624c,0x67857a,0x657a87,0xe5cbb1,0xc9a05f];
  const shops=["ABARROTES","TAQUERÍA","PAPELERÍA","PANADERÍA","TORTILLERÍA","ANTOJITOS"];
  const maxBoxes=28000;
  const unit=U;
  function instance(list,c,x,y,z,w,h,d,rot=0){
    if(list.length>=maxBoxes||Math.min(w,h,d)<=0)return;
    dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    list.push([dummy.matrix.clone(),c]);
  }
  function addBatch(list,geometry,name){
    if(!list.length){geometry.dispose();return;}
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({roughness:.88}),list.length);
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new THREE.Color(c));});
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
    mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
  }
  const ordered=[...buildings].sort((a,b)=>Math.hypot((a.minX+a.maxX)/2-spawn.x,(a.minZ+a.maxZ)/2-spawn.z)-Math.hypot((b.minX+b.maxX)/2-spawn.x,(b.minZ+b.maxZ)/2-spawn.z));
  for(const b of ordered){
    if(boxes.length>43000)break;
    const poly=b.poly,h=b.top-.14;let area=0;
    for(let i=0;i<poly.length;i++){const a=poly[i],q=poly[(i+1)%poly.length];area+=a[0]*q[1]-q[0]*a[1];}
    if(Math.abs(area)<.01||h<1.8*unit)continue;
    const side=area>0?1:-1;
    // Roof structures sit entirely inside the footprint.
    const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;
    if(inside(cx,cz)&&polygonBlocks(cx,cz,poly,0)&&!poly.some((p,i)=>distanceSq(cx,cz,p,poly[(i+1)%poly.length])<(1.2*unit)**2)){
      instance(boxes,0x9a9389,cx,b.top+.13*unit,cz,1.35*unit,.26*unit,1.35*unit);
      instance(tanks,0x333b3e,cx,b.top+.72*unit,cz,.91*unit,.92*unit,.91*unit);
      instance(tanks,0x242a2e,cx,b.top+1.19*unit,cz,1.01*unit,.12*unit,1.01*unit);
      if(b.id%3===0)instance(boxes,0xb89a7b,cx+.8*unit,b.top+.35*unit,cz, .55*unit,.7*unit,.55*unit);
    }
    for(let i=0;i<poly.length;i++){
      const a=poly[i],q=poly[(i+1)%poly.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
      if(len<.8*unit)continue;
      const tx=dx/len,tz=dz/len,nx=side*tz,nz=-side*tx,rot=-Math.atan2(tz,tx);
      const mx=(a[0]+q[0])/2,mz=(a[1]+q[1])/2;
      if(!inside(mx,mz))continue;
      const put=(at,y,w,ht,depth,color,out=0)=>instance(boxes,color,a[0]+tx*at+nx*out*unit,y,a[1]+tz*at+nz*out*unit,w*unit,ht*unit,depth*unit,rot);
      // Coping and raised parapet follow the roof perimeter, not the bounding box.
      put(len/2,b.top+.24*unit,len/unit,.48,.20,0xb8aa95,-.10);
      put(len/2,b.top+.52*unit,len/unit,.10,.28,0x9a9183,-.10);
      if(len<2.3*unit)continue;
      const modules=Math.min(24,Math.max(1,Math.round(len/(5.3*unit)))),step=len/modules;
      for(let j=0;j<modules;j++){
        const at=(j+.5)*step,x=a[0]+tx*at,z=a[1]+tz*at;
        if(!inside(x,z)||collide(x+nx*.55*unit,z+nz*.55*unit,buildings,.10*unit))continue;
        // Test each frontage independently: large OSM footprints can contain
        // several houses or shops. Avoid facade details in shared interior walls.
        const near=roads.some(r=>distanceSq(x,z,r.a,r.b)<(r.width/2+12*unit)**2&&distanceSq(x+nx*unit,z+nz*unit,r.a,r.b)<distanceSq(x-nx*unit,z-nz*unit,r.a,r.b));
        if(!near)continue;
        const seed=Math.abs(b.id+i*197+j*53),paint=colors[seed%colors.length],trim=trims[seed%trims.length];
        const w=step/unit,hm=h/unit,stories=Math.max(1,Math.min(5,Math.round(hm/2.95))),fh=hm/stories;
        const shop=seed%5===0&&w>3.4&&fh>=2.7;
        const panel=(offset,y,ww,hh,depth,c,out)=>put(at+offset*unit,.14+y*unit,ww,hh,depth,c,out);
        // Actual projecting stucco wall sections, colored separately by frontage.
        panel(0,hm/2,w-.035,hm,.18,paint,.03);
        panel(0,.18,w,.36,.23,trim,.10);
        panel(0,hm-.12,w,.24,.33,trim,.14);
        for(const k of [-1,1]){
          panel(k*(w/2-.11),hm/2,.19,hm,.27,trim,.12);
        }
        const doorH=Math.min(2.1,fh-.25);
        function door(pos,ww){
          panel(pos,doorH/2,ww+.17,doorH+.12,.22,trim,.16);
          panel(pos,doorH/2,ww,doorH,.12,seed%2?0x536b69:0x775444,.29);
          panel(pos,doorH*.5,ww*.78,.075,.05,0x9e8d76,.38);
          panel(pos+ww*.31,doorH*.48,.085,.08,.08,0xcdb990,.39);
          panel(pos,.06,ww+.22,.12,.36,0xc0b6a3,.23);
        }
        function window(pos,y,ww,hh,bars){
          panel(pos,y,ww+.22,hh+.20,.24,trim,.18);
          panel(pos,y,ww,hh,.12,seed%3===0?0x789fa8:0x526e79,.30);
          panel(pos,y+hh*.26,ww*.92,hh*.30,.015,0xa6bbc0,.37);
          panel(pos,y-hh/2-.055,ww+.32,.13,.38,0xe0d5bd,.25);
          panel(pos,y,.065,hh,.09,0x465454,.40);
          panel(pos,y,ww,.055,.09,0x465454,.40);
          if(bars)for(let k=-2;k<=2;k++)panel(pos+k*ww/6,y,.035,hh,.05,0x343e3f,.46);
        }
        if(shop){
          const sw=w-.65,sh=Math.min(2.15,fh-.52);
          panel(0,sh/2,sw+.14,sh+.12,.24,trim,.18);
          panel(0,sh/2,sw,sh,.14,0x798587,.31);
          for(let yy=.20;yy<sh-.1;yy+=.22)panel(0,yy,sw,.025,.07,0x4b585c,.41);
          panel(0,sh+.22,sw,.35,.22,0xe8dbb9,.30);
          const label=shops[seed%shops.length];
          if(!signs.has(label))signs.set(label,[]);
          const signY=.14+(sh+.22)*unit;
          signs.get(label).push({x:x+nx*.43*unit,y:signY,z:z+nz*.43*unit,w:sw*unit*.96,h:.31*unit,rot:Math.atan2(nx,nz)});
          if(!collide(x+nx*.95*unit,z+nz*.95*unit,buildings,.15*unit)){
            panel(0,sh+.42,sw,.10,.90,seed%2?0xb95743:0x3b8582,.78);
            for(let k=0;k<6;k+=2)panel(-sw/2+(k+.5)*sw/6,sh+.48,sw/6,.025,.90,0xe5d9bb,.78);
            panel(0,sh+.32,sw,.10,.06,0xf0d5aa,1.20);
          }
        }else if(w>=3){
          door(-w*.28,Math.min(1.02,w*.32));
          if(seed%4===0&&w>4.6){
            const gw=Math.min(2.5,w*.48);
            panel(w*.19,doorH/2,gw,doorH,.19,0x697579,.25);
            for(let k=1;k<8;k++)panel(w*.19-gw/2+k*gw/8,doorH/2,.055,doorH,.055,0x394a50,.39);
          }else window(w*.20,Math.min(1.52,fh-.65),Math.min(1.65,w*.43),.95,true);
        }else if(w>1.3){door(0,Math.min(.94,w*.70));}
        for(let f=1;f<stories;f++){
          const yy=f*fh;
          panel(0,yy,w,.16,.29,trim,.15);
          if(w>=3.2){
            for(const off of [-w*.24,w*.24])window(off,yy+fh*.52,Math.min(1.28,w*.36),Math.min(1.15,fh*.45),seed%2===0);
          }else window(0,yy+fh*.52,Math.min(1.15,w*.66),Math.min(1.10,fh*.45),true);
          if(seed%3===0&&f===1&&w>3.2&&!collide(x+nx*unit,z+nz*unit,buildings,.15*unit)){
            const bw=w*.72;
            panel(0,yy+.08,bw,.18,.92,0xa89b88,.56);
            panel(0,yy+.89,bw,.07,.07,0x434d51,.99);
            for(let k=0;k<=7;k++)panel(-bw/2+k*bw/7,yy+.50,.04,.76,.05,0x434d51,.99);
          }
        }
      }
    }
  }
  addBatch(boxes,new THREE.BoxGeometry(1,1,1),"Casas y comercios CDMX");
  addBatch(tanks,new THREE.CylinderGeometry(.5,.5,1,12),"Tinacos");
  for(const [label,entries] of signs){
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=64;
    const ctx=canvas.getContext("2d");if(!ctx)continue;
    ctx.fillStyle="#e9daba";ctx.fillRect(0,0,512,64);ctx.fillStyle="#24484a";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 42px sans-serif";ctx.fillText(label,256,32,490);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({map:tex,roughness:.9,side:THREE.DoubleSide}),entries.length);
    entries.forEach((e,i)=>{dummy.position.set(e.x,e.y,e.z);dummy.rotation.set(0,e.rot,0);dummy.scale.set(e.w,e.h,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
    mesh.instanceMatrix.needsUpdate=true;group.add(mesh);
  }
}
// Decorative urban furniture follows mapped streets. No fictional changes
// to the geographic data. Physical objects get simple footprint colliders.
function addUrbanDetails(group,buildings,roads,spawn){
  const props=[],solids=[],boxes=[],cylinders=[],networkPoles=[],dummy=new THREE.Object3D(),up=new THREE.Vector3(0,1,0);
  const floor=.14,stalls=[0xb74e42,0x41799d,0xd7a545,0x56876b];
  function instance(list,c,x,y,z,w,h,d,rot=0,q=null){
    dummy.position.set(x,y,z);dummy.rotation.set(0,rot,0);if(q)dummy.quaternion.copy(q);dummy.scale.set(w,h,d);dummy.updateMatrix();
    list.push([dummy.matrix.clone(),c]);
  }
  const box=(c,x,y,z,w,h,d,r=0)=>instance(boxes,c,x,y,z,w*U,h*U,d*U,r);
  const pole=(c,x,y,z,r,h)=>instance(cylinders,c,x,y,z,r*2*U,h*U,r*2*U);
  function wire(a,b,c=0x35383b,r=.028){
    const p=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(p);
    if(v.lengthSq()<.001)return;
    const mid=p.clone().addScaledVector(v,.5),q=new THREE.Quaternion().setFromUnitVectors(up,v.clone().normalize());
    instance(cylinders,c,mid.x,mid.y,mid.z,r*2*U,v.length(),r*2*U,0,q);
  }
  function reserve(x,z,r,h){
    props.push({x,z,r});
    const poly=Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4)]);
    solids.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,top:floor+h*U,poly});
  }
  function clear(x,z,r,road){
    if(x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
    if(Math.hypot(x-spawn.x,z-spawn.z)<4*U||collide(x,z,buildings,r+.15*U))return false;
    if(props.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+r+.45*U))return false;
    return !roads.some(o=>o!==road&&distanceSq(x,z,o.a,o.b)<(o.width/2+r+.25*U)**2);
  }
  function batch(list,geometry,name){
    if(!list.length){geometry.dispose();return;}
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({roughness:.88}),list.length);
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new THREE.Color(c));});
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
  }
  let poleCount=0,stallCount=0,binCount=0;
  const ordered=[...roads].sort((a,b)=>distanceSq(spawn.x,spawn.z,a.a,a.b)-distanceSq(spawn.x,spawn.z,b.a,b.b));
  for(const road of ordered){
    const [a,b]=[road.a,road.b],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(road.width<4*U||len<8*U)continue;
    const tx=dx/len,tz=dz/len,nx=tz,nz=-tx,rot=-Math.atan2(tz,tx);
    // Raised narrow curbs and broken center markings.
    for(const side of [-1,1]){
      const off=road.width/2+.10*U;
      box(0xd0c6af,(a[0]+b[0])/2+nx*off*side,.133,(a[1]+b[1])/2+nz*off*side,len/U,.045,.16,rot);
    }
    if(road.width>=7*U)for(let s=4*U;s<len-4*U;s+=7*U)box(0xdacb9d,a[0]+tx*s,.14,a[1]+tz*s,2.3,.018,.09,rot);
    for(const side of [-1,1]){
      const count=Math.max(1,Math.ceil(len/(11*U)));
      for(let j=0;j<count&&poleCount<190;j++){
        const s=(j+.5)*len/count;
        let point=null;
        for(const setback of [.83,.55,.28,1.10]){
          const off=(road.width/2+setback*U)*side,x=a[0]+tx*s+nx*off,z=a[1]+tz*s+nz*off;
          if(clear(x,z,.17*U,road)&&!networkPoles.some(p=>Math.hypot(p.x-x,p.z-z)<5.5*U)){point={x,z};break;}
        }
        if(!point)continue;
        const {x,z}=point,h=6.5,y=floor+h*U;
        pole(0x9b9890,x,floor+h*U/2,z,.13,h);
        pole(0x676b69,x,floor+.24*U,z,.16,.48);
        box(0x555c5e,x,y-.13*U,z,1.42,.12,.15,rot+Math.PI/2);
        box(0x555c5e,x,y-1.05*U,z,.92,.10,.12,rot+Math.PI/2);
        const tip=[x-nx*side*1.12*U,y-.24*U,z-nz*side*1.12*U];
        wire([x,y-.48*U,z],tip,0x676d6e,.055);
        box(0xe3dbc0,tip[0],tip[1]-.05*U,tip[2],.32,.12,.42,rot);
        for(const k of [-.55,0,.55])pole(0xb0a58f,x+nx*k*U,y,z+nz*k*U,.075,.22);
        networkPoles.push({x,y:y+.11*U,z,nx,nz,tx,tz,road,side,degree:0});
        reserve(x,z,.19*U,h);poleCount++;
      }
      // Small stalls occupy wider free setbacks, never the driving lane.
      const s=len*.38,offset=(road.width/2+1.75*U)*side,x=a[0]+tx*s+nx*offset,z=a[1]+tz*s+nz*offset;
      if(stallCount<22&&len>14*U&&clear(x,z,1.05*U,road)){
        const c=stalls[stallCount%stalls.length],w=1.65,d=1.02,h=2.05;
        const at=(lx,lz)=>[x+tx*lx*U+nx*lz*U,z+tz*lx*U+nz*lz*U];
        box(0x796d60,x,floor+.86*U,z,w,.12,d,rot);
        box(0x918479,x,floor+.44*U,z,w*.86,.78,d*.72,rot);
        for(const lx of [-w/2,w/2])for(const lz of [-d/2,d/2]){
          const [px,pz]=at(lx,lz);pole(0x6a6c6c,px,floor+h*U/2,pz,.035,h);
        }
        box(c,x,floor+h*U,z,w+.25,.13,d+.32,rot);
        for(let i=0;i<6;i+=2){
          const [px,pz]=at(-w/2+(i+.5)*w/6,0);
          box(0xe4d8ba,px,floor+(h+.075)*U,pz,w/6,.022,d+.30,rot);
        }
        for(let i=0;i<4;i++){
          const [px,pz]=at(-.55+i*.35,0);
          box([0xbf6943,0xd4b55d,0x739353,0xb4805c][i],px,floor+1.02*U,pz,.30,.20,.45,rot);
        }
        reserve(x,z,1.02*U,1.0);stallCount++;
      }
      const t=len*.72,bx=a[0]+tx*t+nx*(road.width/2+.85*U)*side,bz=a[1]+tz*t+nz*(road.width/2+.85*U)*side;
      if(binCount<35&&len>12*U&&clear(bx,bz,.29*U,road)){
        pole(0x455752,bx,floor+.40*U,bz,.22,.80);
        pole(0x303d3c,bx,floor+.83*U,bz,.25,.08);
        reserve(bx,bz,.26*U,.87);binCount++;
      }
    }
  }
  // Connect the full street network after all poles have been placed.
  // Each possible span is checked against actual building footprints.
  const links=[],edges=[],joined=new Set(),parent=networkPoles.map((_,i)=>i);
  function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  const specs=[[-.55,0,.026],[0,0,.026],[.55,0,.026],[-.34,1.05,.035],[.34,1.05,.035],[0,1.55,.045]];
  function wirePath(a,b,off,drop){
    const flip=a.nx*b.nx+a.nz*b.nz<0?-1:1;
    const d=Math.hypot(b.x-a.x,b.z-a.z);
    const p=[a.x+a.nx*off*U,a.y-drop*U,a.z+a.nz*off*U];
    const q=[b.x+b.nx*off*flip*U,b.y-drop*U,b.z+b.nz*off*flip*U];
    const sag=Math.min(.80,.12+d/U*.015)*(drop>0?1.10:1)*U;
    return Array.from({length:5},(_,k)=>{
      const t=k/4;return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-4*sag*t*(1-t),p[2]+(q[2]-p[2])*t];
    });
  }
  function freeSpan(a,b){
    // Check the actual sagged individual cable paths, including roof height.
    // A line may safely pass above a low roof, never through a wall or roof.
    for(const [off,drop] of specs){
      const points=wirePath(a,b,off,drop);
      for(let k=1;k<points.length;k++){
        const p=points[k-1],q=points[k],steps=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[2]-p[2])/(.35*U)));
        for(let i=0;i<=steps;i++){
          const t=i/steps,x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t,z=p[2]+(q[2]-p[2])*t;
          if(y<floor+3.9*U||buildings.some(b=>y<b.top+1.4*U&&x>b.minX-.15*U&&x<b.maxX+.15*U&&z>b.minZ-.15*U&&z<b.maxZ+.15*U&&polygonBlocks(x,z,b.poly,.15*U)))return false;
        }
      }
    }
    return true;
  }
  for(let i=0;i<networkPoles.length;i++)for(let j=i+1;j<networkPoles.length;j++){
    const a=networkPoles[i],b=networkPoles[j],d=Math.hypot(b.x-a.x,b.z-a.z);
    if(d>60*U||d<2*U)continue;
    const alignment=Math.abs(((b.x-a.x)*a.tx+(b.z-a.z)*a.tz)/d);
    const same=a.road===b.road&&a.side===b.side;
    const nearbyStreet=a.road.name&&a.road.name===b.road.name;
    const score=d*(same?.65:nearbyStreet?.82:1.0)*(1+.45*(1-alignment));
    edges.push({i,j,d,score});
  }
  edges.sort((a,b)=>a.score-b.score);
  function connect(e){
    const a=networkPoles[e.i],b=networkPoles[e.j],key=e.i+":"+e.j;
    if(joined.has(key)||a.degree>=4||b.degree>=4||!freeSpan(a,b))return false;
    joined.add(key);links.push(e);a.degree++;b.degree++;
    parent[root(e.i)]=root(e.j);return true;
  }
  // Build a spanning forest first, then add short street/corner links.
  for(const e of edges)if(e.d<=40*U&&root(e.i)!==root(e.j))connect(e);
  for(const e of edges)if(root(e.i)!==root(e.j))connect(e);
  for(const e of edges){
    const a=networkPoles[e.i],b=networkPoles[e.j];
    if(e.d<22*U&&(a.degree<2||b.degree<2)&&a.degree<3&&b.degree<3)connect(e);
  }
  for(const {i,j} of links){
    const a=networkPoles[i],b=networkPoles[j];
    for(const [off,drop,r] of specs){
      const points=wirePath(a,b,off,drop);
      for(let k=1;k<points.length;k++)wire(points[k-1],points[k],drop>0?0x292c30:0x35383a,r);
    }
  }
  group.userData.powerGrid={poles:networkPoles.length,spans:links.length,cables:links.length*6,isolated:networkPoles.filter(p=>p.degree===0).length,components:new Set(networkPoles.map((_,i)=>root(i))).size};
  batch(boxes,new THREE.BoxGeometry(1,1,1),"Puestos, banquetas y señales");
  batch(cylinders,new THREE.CylinderGeometry(.5,.5,1,8),"Postes, cableado y mobiliario");
  return solids;
}

export function buildRealTepito(scene,data,center=null){
  const atHome=!center;
  const [,lat,lon]=center||["Tepito",origin.lat,origin.lon];
  const k=factor*Math.cos(lat*rad);
  const local=(a,b)=>[(b-lon)*k,(lat-a)*factor];
  const toGeo=(x,z)=>({lat:lat-z/factor,lon:lon+x/k});
  const pois=[];
  for(const e of data.elements||[]){
    if(e.type!=="node"||!valid(e)||!e.tags?.name)continue;
    const [x,z]=local(e.lat,e.lon);
    if(inside(x,z))pois.push({name:String(e.tags.name).slice(0,64),x,z});
  }

  const ways=validate(data),group=new THREE.Group();group.name=center?.[0]||"Tepito";
  const buildings=[],roads=[],geos=[],roadGeos=[],walkGeos=[],candidates=[];
  const paints=[0xcab99b,0xd5c0ad,0xb7b8a7,0xc68c76,0x93a6a7,0xd1c9a4,0xbba6a3];
  for(const e of ways){
    const t=e.tags||{},points=e.geometry.map(p=>local(p.lat,p.lon));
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
    const painted=colored(geo,paints[Math.abs(e.id)%paints.length]);
    const roof=new THREE.Color(0xa7a094),normal=painted.attributes.normal,color=painted.attributes.color;
    for(let i=0;i<normal.count;i++)if(normal.getY(i)>.8)color.setXYZ(i,roof.r,roof.g,roof.b);
    geos.push(painted);
    buildings.push({id:e.id,name:t.name,minX,maxX,minZ,maxZ,top:.14+height,poly});
  }
  if(!buildings.length||!roads.length)throw Error("El plano no contiene geometría suficiente");
  candidates.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  const spawn=candidates.find(p=>!collide(p.x,p.z,buildings,1));
  if(!spawn)throw Error("No se encontró una calle libre");
  if(atHome&&!collide(-20,-230,buildings,2))Object.assign(spawn,{x:-20,z:-230,name:"Calle Matamoros"});
  const roadMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97});
  const buildingMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
  if(walkGeos.length){const walks=new THREE.Mesh(mergeColored(walkGeos),roadMat);walks.receiveShadow=true;group.add(walks);}
  const streets=new THREE.Mesh(mergeColored(roadGeos),roadMat);streets.receiveShadow=true;group.add(streets);
  const blocks=new THREE.Mesh(mergeColored(geos),buildingMat);blocks.castShadow=true;blocks.receiveShadow=true;group.add(blocks);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(bounds.maxX-bounds.minX+4,bounds.maxZ-bounds.minZ+4),new THREE.MeshStandardMaterial({color:0xa7a39a,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.set((bounds.minX+bounds.maxX)/2,.09,(bounds.minZ+bounds.maxZ)/2);ground.receiveShadow=true;group.add(ground);
  roadMat.map=grain(streets.geometry,false);buildingMat.map=grain(blocks.geometry,true);
  if(atHome)districtArt(group,buildings);
  for(const b of buildings)if(b.name){
    const x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;
    if(inside(x,z))pois.push({name:b.name,x,z});
  }
  for(const {g,water} of (data.surfaces||[]).slice(0,60)){
    if(g.length>1200)continue;
    const shape=new THREE.Shape(g.map(p=>{const [x,z]=local(p.lat,p.lon);return new THREE.Vector2(x,-z);}));
    const geo=new THREE.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
    const patch=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:water?0x49889c:0x7c9956}));
    patch.position.y=water?.101:.096;patch.receiveShadow=true;group.add(patch);
  }
  addStreetFacades(group,buildings,roads,spawn);
  const furniture=addUrbanDetails(group,buildings,roads,spawn);const obstacles=buildings.concat(furniture);
  scene.add(group);
  function move(p,v,dt){
    const x=THREE.MathUtils.clamp(p.x+v.x*dt,bounds.minX,bounds.maxX);
    if(!collide(x,p.z,obstacles))p.x=x;else v.x=0;
    const z=THREE.MathUtils.clamp(p.z+v.z*dt,bounds.minZ,bounds.maxZ);
    if(!collide(p.x,z,obstacles))p.z=z;else v.z=0;
  }
  function dispose(){group.removeFromParent();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}});}
  return {group,buildings,roads,spawn,move,dispose,obstacles,center,pois,toGeo,area:group.name};
}
export function drawRealMap(g,world,position){
  const scale=Math.min(300/(bounds.maxX-bounds.minX),300/(bounds.maxZ-bounds.minZ));
  const px=x=>160+x*scale,pz=z=>160+z*scale;
  g.fillStyle="#aaa495";g.fillRect(0,0,320,320);g.lineCap="round";g.strokeStyle="#414950";
  for(const r of world.roads){g.lineWidth=Math.max(1,r.width*scale);g.beginPath();g.moveTo(px(r.a[0]),pz(r.a[1]));g.lineTo(px(r.b[0]),pz(r.b[1]));g.stroke();}
  g.fillStyle="#d7b99b";
  for(const b of world.buildings){g.beginPath();b.poly.forEach((p,i)=>i?g.lineTo(px(p[0]),pz(p[1])):g.moveTo(px(p[0]),pz(p[1])));g.closePath();g.fill();}
  if(world.route?.length){g.beginPath();world.route.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));g.strokeStyle="#ffcc39";g.lineWidth=3;g.stroke();const [x,z]=world.route.at(-1);g.fillStyle="#9d2725";g.beginPath();g.arc(px(x),pz(z),5,0,Math.PI*2);g.fill();}
  for(const p of world.pois){
    g.fillStyle=p===world.pin?"#ffdc54":"#15584e";
    g.beginPath();g.arc(px(p.x),pz(p.z),p===world.pin?5:2.8,0,Math.PI*2);g.fill();
  }
  if(world.pin){
    const p=world.pin,x=Math.min(173,Math.max(4,px(p.x)-55)),y=Math.max(32,pz(p.z)-9);
    g.fillStyle="#102933";g.fillRect(x,y-15,144,19);g.fillStyle="white";g.font="bold 11px system-ui";g.fillText(p.name,x+5,y-2,134);
  }
  g.fillStyle="#67ddff";g.beginPath();g.arc(px(position.x),pz(position.z),4.5,0,Math.PI*2);g.fill();
  g.fillStyle="#fff";g.font="bold 11px system-ui";g.fillText("N ↑   OpenStreetMap",10,15);
}

// Local art for the bundled map. Signs identify mapped buildings, not surveyed entrances.
function districtArt(group,buildings){
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')};
  function texture(g){
    const t=new THREE.CanvasTexture(g.canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
  }
  function panel(parent,g,x,y,z,w,h,tilt=0){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture(g),side:THREE.DoubleSide}));
    m.position.set(x,y,z);m.rotation.x=tilt;m.receiveShadow=true;parent.add(m);
  }
  function frontage(name,x,z,rotation,width,color,subtitle){
    const f=new THREE.Group();f.position.set(x,0,z);f.rotation.y=rotation;group.add(f);
    const g=canvas(1024,176);
    g.fillStyle=color;g.fillRect(0,0,1024,176);
    g.strokeStyle='#ffda85';g.lineWidth=5;g.strokeRect(11,11,1002,154);
    g.textAlign='center';g.fillStyle='#fff5db';g.font='900 86px sans-serif';g.fillText(name,512,97,950);
    g.font='bold 34px sans-serif';g.fillStyle='#ffda85';g.fillText(subtitle,512,145,950);
    panel(f,g,0,4.87,0,width,1.67);
    return f;
  }
  if(buildings.some(b=>b.name==='Mercado 23 Tepito')){
    const f=frontage('MERCADO 23',-20,-235.7,-.143,14,'#862837','T E P I T O    •    C D M X');
    const g=canvas(1536,384);
    g.fillStyle='#201e21';g.fillRect(0,0,1536,384);
    for(let i=0;i<3;i++){
      const x=i*512;
      g.fillStyle=['#264843','#ac3925','#1f364f'][i];g.fillRect(x,0,512,71);
      g.fillStyle='#fff0c6';g.textAlign='center';g.font='900 50px sans-serif';g.fillText(['JUGOS Y LICUADOS','LA TORTERÍA','TENIS Y GORRAS'][i],x+256,55,470);
      for(let j=0;j<5;j++){
        g.fillStyle='#705340';g.fillRect(x,124+j*44,512,5);
        for(let k=0;k<14;k++){
          g.fillStyle=['#c94b27','#edac3b','#709455','#e9d5aa','#4b7497'][(j+k*i+k)%5];
          g.fillRect(x+12+k*35,95+j*44,23,29);
          g.fillStyle='#fff6';g.fillRect(x+12+k*35,98+j*44,23,6);
        }
      }
      g.fillStyle='#352122';g.fillRect(x+196,80,114,304);
      g.fillStyle='#c0aba0';g.fillRect(x,0,9,384);
    }
    panel(f,g,0,2.01,0,21,3.75);
    const aw=canvas(1024,128);
    for(let i=0;i<32;i++){aw.fillStyle=i%2?'#bd3527':'#f4daa9';aw.fillRect(i*32,0,32,128);}
    panel(f,aw,0,3.99,1,21,2.06,-1.35);
    panel(f,aw,0,3.6,2,21,.35);
  }
  if(buildings.some(b=>b.name==='Pilares La Equidad'))frontage('PILARES',-304,240.5,Math.PI-.11,10,'#106457','LA EQUIDAD');
  if(buildings.some(b=>b.name?.startsWith('Parroquia')))frontage('SAN FRANCISCO',139,-53,-1.42,11,'#70422e','PARROQUIA DE SAN FRANCISCO DE ASÍS');
}
function grain(geo,wall){
  const p=geo.attributes.position,n=geo.attributes.normal,uv=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    uv.push((wall&&Math.abs(n.getX(i))>.7?z:x)/7,(wall?p.getY(i):z)/7);
  }
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');let seed=37;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let s=64;s>=1;s/=4)for(let y=0;y<256;y+=s)for(let x=0;x<256;x+=s){
    const v=195+Math.floor(rnd()*61);g.fillStyle='rgba('+v+','+v+','+v+','+(s===64?1:.48)+')';g.fillRect(x,y,s,s);
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}

// The player can be outside an angled facade but inside its axis-aligned box.
export function clipView(from,to,obstacles){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const n=Math.ceil(Math.hypot(dx,dy,dz)/.15);
  for(let i=1;i<=n;i++){
    const t=i/n,x=from.x+dx*t,z=from.z+dz*t,y=from.y+dy*t;
    if(obstacles.some(b=>y<b.top+.1&&x>b.minX-.14&&x<b.maxX+.14&&z>b.minZ-.14&&z<b.maxZ+.14&&polygonBlocks(x,z,b.poly,.14))){
      to.lerpVectors(from,to,Math.max(.04,(i-1)/n));return true;
    }
  }
  return false;
}
