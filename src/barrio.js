import * as THREE from "../vendor/three/build/three.module.js";

// 2.60 game units = a 1.75 m adult. All architectural dimensions are
// authored in meters, then converted to match the existing hero and camera.
export const U = 2.60 / 1.75;
const streetCenters=[-60,0,60];
const streetHalf=c=>c===0?7:5.5;
export function buildBarrio(scene,options={}){
  let seed=options.seed??92026;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const group=new THREE.Group();group.name="Barrio CDMX V1";scene.add(group);
  const colliders=[],batches=new Map(),signs=new Map();
  const cube=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(1,1,1,10),sphere=new THREE.IcosahedronGeometry(1,1);
  function texture(){
    const c=document.createElement("canvas");c.width=c.height=128;
    const g=c.getContext("2d");g.fillStyle="#dedbd4";g.fillRect(0,0,128,128);
    for(let i=0;i<7500;i++){const k=190+Math.floor(rnd()*58);g.fillStyle="rgba("+k+","+k+","+k+",.22)";g.fillRect(rnd()*128,rnd()*128,1+rnd()*2,1);}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }
  const mat=(opts={})=>new THREE.MeshStandardMaterial({color:0xffffff,roughness:.91,...opts});
  const plaster=mat({map:texture()}),solid=mat(),metal=mat({roughness:.6,metalness:.24}),glass=mat({roughness:.28,metalness:.12}),foliage=mat();
  const dummy=new THREE.Object3D();
  function part(geo,m,c,x,y,z,w,h,d,rot=0,shadow=false,q=null){
    const key=geo.uuid+":"+m.uuid+":"+shadow;
    if(!batches.has(key))batches.set(key,{geo,m,shadow,items:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rot,0);if(q)dummy.quaternion.copy(q);dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(),c]);
  }
  const box=(c,x,y,z,w,h,d,rot=0,shadow=false,m=solid)=>part(cube,m,c,x,y,z,w,h,d,rot,shadow);
  const round=(c,x,y,z,r,h,shadow=false,m=solid)=>part(cyl,m,c,x,y,z,r,h,r,0,shadow);
  function wire(a,b,color=0x35343a,r=.035){
    const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const mid=new THREE.Vector3(...a).addScaledVector(v,.5);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
    part(cyl,solid,color,mid.x,mid.y,mid.z,r,v.length(),r,0,false,q);
  }
  function obstacle(x,z,w,d,top){colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top});}
  const asphalt=0x43464a,concrete=0xa7a49d,paving=0xbab5a7,curb=0xd4cdbd;
  // Continuous ground and a 3 x 3 connected road grid.
  box(concrete,0,.045,0,options.tile?190:220,.09,options.tile?190:220);
  for(const c of streetCenters){
    const h=streetHalf(c);
    box(asphalt,c,.105,0,h*2,.03,190);
    box(asphalt,0,.106,c,190,.03,h*2);
    for(const side of [-1,1]){
      // Stop sidewalk runs at junctions; crossings stay at road level.
      const spans=[[-95,-65.5],[-54.5,-7],[7,54.5],[65.5,95]];
      for(const [a,b] of spans){
        const l=b-a,mid=(a+b)/2,offset=c+side*(h+1.25);
        box(paving,offset,.17,mid,2.5,.24,l);
        box(paving,mid,.171,offset,l,.24,2.5);
        box(curb,c+side*(h+.10),.17,mid,.20,.24,l);
        box(curb,mid,.17,c+side*(h+.10),l,.24,.20);
        for(let p=a+3;p<b-1;p+=3.8){
          box(0x928f87,offset,.294,p,2.15,.008,.025);
          box(0x928f87,p,.294,offset,.025,.008,2.15);
        }
      }
    }
    for(let p=-92;p<93;p+=8){
      if(streetCenters.some(other=>Math.abs(p-other)<streetHalf(other)+3))continue;
      box(0xe5d5a1,c,.13,p,.11,.012,3.3);
      box(0xe5d5a1,p,.131,c,3.3,.012,.11);
    }
  }
  for(const x of streetCenters)for(const z of streetCenters){
    const hx=streetHalf(x),hz=streetHalf(z);
    for(const side of [-1,1]){
      for(let i=-hx+1;i<hx-.5;i+=1.35)box(0xe8e5d7,x+i,.132,z+side*(hz+1.1),.64,.014,2.0);
      for(let i=-hz+1;i<hz-.5;i+=1.35)box(0xe8e5d7,x+side*(hx+1.1),.133,z+i,2.0,.014,.64);
    }
  }
  const paints=[0xd8a56f,0xc47e68,0xb1c2a6,0xd3c4a5,0x8ab0bb,0xd2a0a1,0xd8ce8f,0xb6b5ae,0xe2ddd1];
  function sign(label,bg,fg,x,y,z,w,h,rot){
    const key=label+bg+fg;
    if(!signs.has(key)){
      const c=document.createElement("canvas");c.width=512;c.height=128;
      const ctx=c.getContext("2d");ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
      ctx.strokeStyle=fg;ctx.lineWidth=5;ctx.strokeRect(8,8,496,112);
      ctx.fillStyle=fg;ctx.font="bold 44px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(label,256,64,470);
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
      signs.set(key,new THREE.MeshStandardMaterial({map:tex,roughness:.95,side:THREE.FrontSide}));
    }
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),signs.get(key));
    mesh.position.set(x,y,z);mesh.rotation.y=rot;group.add(mesh);
  }
  function house(x,z,width,depth,floors,rot,kind,id){
    const w=width*U,d=depth*U,fh=2.95*U,base=.29,h=floors*fh;
    const co=Math.cos(rot),si=Math.sin(rot),paint=pick(paints);
    const accent=pick([0x775346,0x5f7670,0x566575,0x99684c,0x7d817b]);
    function local(lx,ly,lz,bw,bh,bd,color,shadow=false,m=solid,angle=0){
      box(color,x+co*lx+si*lz,base+ly,z-si*lx+co*lz,bw,bh,bd,rot+angle,shadow,m);
    }
    function label(t,bg,fg,lx,ly,lz,bw,bh){sign(t,bg,fg,x+co*lx+si*lz,base+ly,z-si*lx+co*lz,bw,bh,rot);}
    const face=d/2;
    local(0,h/2,0,w,h,d,paint,true,plaster);
    obstacle(x,z,Math.abs(co)*w+Math.abs(si)*d,Math.abs(si)*w+Math.abs(co)*d,base+h);
    local(0,.18,face+.025,w,.36,.08,accent);
    local(0,h+.10,0,w+.18,.20,d+.18,0x9e9990,true);
    // Flat roof, parapet, water tank and occasional unfinished upper structure.
    local(0,h+.35,face-.08,w,.50,.17,paint,false,plaster);
    local(0,h+.35,-face+.08,w,.50,.17,paint,false,plaster);
    for(const side of [-1,1])local(side*(w/2-.085),h+.35,0,.17,.50,d,paint);
    const tx=x+co*w*.23+si*(-d*.24),tz=z-si*w*.23+co*(-d*.24);
    round(0x353739,tx,base+h+.69,tz,.44*U,.87*U,true);
    round(0x22272b,tx,base+h+1.12,tz,.48*U,.12*U);
    if(id%3===0){
      local(-w*.26,h+.45,-d*.22,w*.26,.75,d*.28,0xa28878,true,plaster);
      local(-w*.26,h+.91,-d*.22,w*.29,.16,d*.31,0x9d9c91);
    }
    const doorH=2.12*U,doorW=.95*U;
    function window(lx,y,ww,hh,bars=true){
      local(lx,y,face+.055,ww+.14,hh+.14,.13,0xe4ddd0);
      local(lx,y,face+.135,ww,hh,.06,0x3b4d52,false,glass);
      local(lx,y-hh/2-.08,face+.16,ww+.20,.11,.27,0xc4b9a4);
      local(lx,y,face+.19,.065,hh,.055,0x494849,false,metal);
      local(lx,y,face+.19,ww,.065,.055,0x494849,false,metal);
      if(bars){
        for(let j=-2;j<=2;j++)local(lx+j*ww/6,y,face+.24,.04,hh,.045,0x383a3b,false,metal);
        for(const k of [-.32,.32])local(lx,y+hh*k,face+.24,ww,.04,.045,0x383a3b,false,metal);
      }
    }
    if(kind){
      const opening=w*.71,openingH=2.22*U;
      local(0,openingH/2,face+.06,opening,openingH,.14,0x303b3c);
      // Recessed shop appearance; storefronts are decorative in this version.
      if(id%2){
        local(0,openingH/2,face+.16,opening-.17,openingH-.12,.08,0x6b7374,false,metal);
        for(let y=.22;y<openingH-.1;y+=.19)local(0,y,face+.22,opening-.18,.035,.045,0x42494b);
      }else{
        for(const side of [-1,1])local(side*opening*.31,openingH/2,face+.15,opening*.30,openingH-.14,.08,0x6b9b9b,false,glass);
        local(0,openingH/2,face+.18,.065,openingH,.07,0x353b3e);
      }
      local(0,fh-.48,face+.14,w-.35,.72,.18,accent);
      label(kind,"#e8dec2","#263b3b",0,fh-.48,face+.25,w-.45,.67);
      local(0,openingH+.16,face+.70,w-.30,.12,1.30,0xb7533d,true);
      for(let j=0;j<8;j++)if(j%2===0)local(-w/2+(j+.5)*w/8,openingH+.24,face+.70,w/8,.04,1.28,0xe5d9bf);
    }else{
      const dx=-w*.29;
      local(dx,doorH/2,face+.08,doorW+.16,doorH+.12,.16,0xe3daca);
      local(dx,doorH/2,face+.17,doorW,doorH,.10,accent,false,metal);
      local(dx+doorW*.30,doorH*.48,face+.24,.10,.08,.05,0xd6c29b);
      if(id%3===1){
        const gw=2.5*U,gx=w*.19;
        local(gx,doorH/2,face+.10,gw,doorH,.14,0x5b6467,false,metal);
        for(let j=1;j<9;j++)local(gx-gw/2+j*gw/9,doorH/2,face+.20,.045,doorH,.055,0x303d40);
      }else{
        window(w*.18,1.52*U,1.65*U,1.15*U);
      }
      if(id%4===0)label(String(10+id),"#dcd2b8","#343b3c",dx+doorW*.8,doorH+.13,face+.2,.44,.27);
    }
    for(let f=1;f<floors;f++){
      local(0,f*fh,face+.06,w,.17,.16,0xd2c7b4);
      for(const side of [-1,1])window(side*w*.24,f*fh+1.52*U,1.35*U,1.18*U,id%2===0);
      if(id%4===0){
        local(0,f*fh+.10,face+.52,w*.70,.18,1.03,0x98968d,true);
        local(0,f*fh+.76,face+1.0,w*.70,.065,.065,0x373b3d,false,metal);
        for(let j=0;j<7;j++)local((j-3)*w*.105,f*fh+.43,face+1.0,.045,.70,.045,0x373b3d,false,metal);
      }
    }
  }
  const businesses=["ABARROTES","TAQUERÍA","TORTILLERÍA","PANADERÍA","PAPELERÍA","ESTÉTICA","REFACCIONES","ANTOJITOS"];
  let id=0;
  // Frontages face the street, at walkable setbacks; side alleys remain open.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(const row of [0,1])for(let j=0;j<4;j++){
      const width=6.1+rnd()*.65,depth=8.0+rnd()*1.5;
      const d=depth*U;
      const x=sx*(row===0?9.85+d/2:51.65-d/2),z=sz*(14.4+j*10.8);
      const rot=(row===0?-sx:sx)*Math.PI/2;
      const floors=rnd()<.29?1:rnd()<.88?2:3;
      house(x,z,width,depth,floors,rot,id%5===0?businesses[Math.floor(id/5)%businesses.length]:null,id++);
    }
    // Outer residential streets continue the neighborhood toward map bounds.
    for(let j=0;j<2;j++){
      const depth=8.6,width=6.4,d=depth*U;
      house(sx*(68+d/2),sz*(17+j*18),width,depth,j===0?2:1,sx*-Math.PI/2,null,id++);
      house(sx*(17+j*18),sz*(68+d/2),width,depth,2,sz>0?Math.PI:0,null,id++);
    }
  }
  // Street poles and overhead lines, with realistic pole height (~6 m).
  for(const side of [-1,1]){
    const px=side*8.75;
    let previous=null;
    for(let z=-87;z<=87;z+=17.4){
      if(Math.abs(z)<8||Math.abs(Math.abs(z)-60)<7)continue;
      const height=6.1*U;
      round(0x9a9992,px,.29+height/2,z,.12*U,height,true);
      obstacle(px,z,.36,.36,height);
      box(0x646766,px,height-.14,z,1.3,.10,.16);
      wire([px,height-.55,z],[px-side*1.05,height-.28,z],0x555b5c,.055);
      box(0xddd7bf,px-side*1.13,height-.30,z,.43,.17,.30);
      for(const off of [-.43,.43]){
        round(0xb5a99a,px+off,height+.03,z,.09,.20);
        if(previous!==null&&z-previous<22){
          const y=height+.14,mid=(z+previous)/2;
          wire([px+off,y,previous],[px+off,y-.38,mid]);
          wire([px+off,y-.38,mid],[px+off,y,z]);
        }
      }
      previous=z;
    }
  }
  // A few market stalls at the edge of the main sidewalks.
  for(const [x,z,c] of [[-8.3,22,0xb54e43],[8.3,-29,0x496f9a],[-8.3,-41,0xd4a145]]){
    const w=1.35*U,d=1.15*U,top=2.10*U;
    // Keep stalls on the pavement with a small solid table footprint.
    box(0x80766a,x,.29+.78*U,z,w,.12,d,0,true);
    for(const a of [-1,1])for(const b of [-1,1]){
      box(0x53595a,x+a*w*.43,.29+top/2,z+b*d*.43,.055,top,.055);
    }
    box(c,x,.29+top,z,w+.25,.14,d+.30,0,true);
    box(c,x,.29+top-.15,z+d/2+.11,w+.25,.24,.07);
    for(let i=0;i<4;i++)box(pick([0xcc9338,0x75a36c,0xc36947]),x-w*.30+i*w*.20,.29+.88*U,z,.26,.20,.35);
    obstacle(x,z,w,d,.29+top);
  }
  for(const z of [-48,-17,17,48]){
    for(const side of [-1,1]){
      const x=side*9.0;
      round(0x837b6b,x,.29+.21,z,.42,.42);
      round(0x72523c,x,1.55,z,.12,2.5,true);
      part(sphere,foliage,0x52744e,x,3.15,z,1.1,1.45,1.05,0,true);
      part(sphere,foliage,0x668456,x-.34,3.55,z+.2,.75,.83,.76);
      obstacle(x,z,.70,.70,3.8);
    }
  }
  // Static instancing keeps hundreds of facade details to a small number of draw calls.
  const color=new THREE.Color();
  for(const {geo,m,shadow,items} of batches.values()){
    const mesh=new THREE.InstancedMesh(geo,m,items.length);
    for(let i=0;i<items.length;i++){mesh.setMatrixAt(i,items[i][0]);mesh.setColorAt(i,color.setHex(items[i][1]));}
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  }
  return {colliders,houseCount:id,group};
}
export function surfaceHeight(x,z){
  const onRoad=streetCenters.some(c=>Math.abs(x-c)<=streetHalf(c)||Math.abs(z-c)<=streetHalf(c));
  if(onRoad)return .12;
  return streetCenters.some(c=>Math.abs(x-c)<streetHalf(c)+2.5||Math.abs(z-c)<streetHalf(c)+2.5) ? .29 : .09;
}
function blocked(x,z,colliders,r){
  return colliders.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r);
}
export function moveWithCollisions(p,v,dt,colliders,limits={minX:-92,maxX:92,minZ:-92,maxZ:92}){
  const r=.39;
  const x=THREE.MathUtils.clamp(p.x+v.x*dt,limits.minX,limits.maxX);
  if(!blocked(x,p.z,colliders,r))p.x=x;else v.x=0;
  const z=THREE.MathUtils.clamp(p.z+v.z*dt,limits.minZ,limits.maxZ);
  if(!blocked(p.x,z,colliders,r))p.z=z;else v.z=0;
}
// Shorten the camera orbit if a facade or stall lies between camera and hero.
export function shortenCamera(from,to,colliders){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  let nearest=1;
  for(const b of colliders){
    let lo=0,hi=nearest;
    for(const [origin,delta,min,max] of [[from.x,dx,b.minX-.12,b.maxX+.12],[from.z,dz,b.minZ-.12,b.maxZ+.12],[from.y,dy,0,b.top+.10]]){
      if(Math.abs(delta)<1e-8){if(origin<min||origin>max){lo=2;break;}continue;}
      let a=(min-origin)/delta,c=(max-origin)/delta;if(a>c)[a,c]=[c,a];
      lo=Math.max(lo,a);hi=Math.min(hi,c);
      if(lo>hi)break;
    }
    if(lo<=hi&&lo>=0&&lo<nearest)nearest=lo;
  }
  if(nearest<1){const len=Math.hypot(dx,dy,dz);to.lerpVectors(from,to,Math.max(.035,nearest-.14/Math.max(len,.14)));return true;}
  return false;
}
