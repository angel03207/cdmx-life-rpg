import * as T from '../vendor/three/build/three.module.js';
import {U} from './barrio.js?v=2';
import {polygonBlocks,bounds} from './realmap.js?v=17';

function free(world,x,z,r){
  return x>bounds.minX+r&&x<bounds.maxX-r&&z>bounds.minZ+r&&z<bounds.maxZ-r&&
    !world.obstacles.some(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r&&polygonBlocks(x,z,o.poly,r));
}
function point(l,s){return {x:l.x+l.dx*s,z:l.z+l.dz*s};}
function distance(p,q){return Math.hypot(p.x-q.x,p.z-q.z);}
function along(l,p){return (p.x-l.x)*l.dx+(p.z-l.z)*l.dz;}
function across(l,p){return (p.x-l.x)*l.dz-(p.z-l.z)*l.dx;}
function nearest(l,p){return Math.max(0,Math.min(l.length,along(l,p)));}
function range(l,p){return distance(p,point(l,nearest(l,p)));}

// Divide the mapped sidewalks and lanes wherever a fixed obstacle interrupts them.
export function tracks(world,driving){
  const result=[];
  for(const {a,b,width,driveOffset=0} of world.roads){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(len<(driving?24:5)||driving&&width<4*U)continue;
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
    const offsets=driving?[driveOffset]:[width/2+1.36,-width/2-1.36,width/2+3.4,-width/2-3.4];
    for(const offset of offsets){
      const x=a[0]+offset*dz,z=a[1]-offset*dx;
      const stride=driving?1:.62,margin=driving?3.8:.4;
      let start=0;
      for(let s=0;s<=len+stride;s+=stride){
        if(s<=len&&free(world,x+s*dx,z+s*dz,driving?1.93:.65))continue;
        const length=s-stride-start-2*margin;
        if(length>=(driving?19:4)){
          result.push({x:x+(start+margin)*dx,z:z+(start+margin)*dz,dx,dz,length,offset});
        }
        start=s+stride;
      }
    }
  }
  return result;
}

// Keep skin weights and UV seams, clustering nearby vertices once for all pedestrians.
function crowdGeometry(g){
  const {position:p,uv}=g.attributes;
  if(p.count<50000)return g;
  const ids=new Uint32Array(p.count),source=[],cells=new Map(),indices=[],welded=new Map(),corners=[];
  for(let i=0;i<p.count;i++){
    const cell=(Math.round(p.getX(i)*50)+64)*32768+Math.round(p.getY(i)*50)*256+Math.round(p.getZ(i)*50);
    if(!welded.has(cell))welded.set(cell,i);
    const key=(cell*128+Math.round(uv.getX(i)*75))*128+Math.round(uv.getY(i)*75);
    if(!cells.has(key)){cells.set(key,source.length);source.push(i);corners.push(welded.get(cell));}
    ids[i]=cells.get(key);
  }
  const geo=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(g.attributes)){
    const n=attr.itemSize,array=new attr.array.constructor(source.length*n);
    const stride=attr.isInterleavedBufferAttribute?attr.data.stride:n;
    const offset=attr.isInterleavedBufferAttribute?attr.offset:0;
    // Separate UVs at texture seams but keep the joint indices, weights and positions identical.
    const samples=name==="uv"?source:corners;
    samples.forEach((i,j)=>{for(let k=0;k<n;k++)array[j*n+k]=attr.array[i*stride+offset+k];});
    geo.setAttribute(name,new T.BufferAttribute(array,n,attr.normalized));
  }
  const ix=g.index?.array;
  for(let i=0;i<(ix?.length||p.count);i+=3){
    const a=ids[ix?ix[i]:i],b=ids[ix?ix[i+1]:i+1],c=ids[ix?ix[i+2]:i+2];
    if(corners[a]!==corners[b]&&corners[b]!==corners[c]&&corners[a]!==corners[c])indices.push(a,b,c);
  }
  geo.setIndex(indices);return geo;
}
const shirts=[0xc4422d,0x148780,0xdbc9a8,0x354b9a,0xdf9823,0x795177,0x92bec3,0x729140];
export function makePeople(holder,clip,shadow){
  const geometries=new Map();
  return shirts.map((color,i)=>{
    const copy=holder.clone(true),nodes=new Map();
    function pair(a,b){nodes.set(a,b);a.children.forEach((child,j)=>pair(child,b.children[j]));}
    pair(holder,copy);
    for(const [src,o] of nodes){
      if(o.name==='CDMX.backwardCap.V7')o.visible=i%3===1;
      if(!src.isSkinnedMesh)continue;
      const rig=src.skeleton;
      o.bind(new T.Skeleton(rig.bones.map(b=>nodes.get(b)),rig.boneInverses),src.bindMatrix);
      if(!geometries.has(src.geometry))geometries.set(src.geometry,crowdGeometry(src.geometry));
      o.geometry=geometries.get(src.geometry);
      o.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),2);
      o.frustumCulled=false;
      const mat=new T.MeshStandardMaterial({map:src.material.map,roughness:.91,side:T.DoubleSide});
      mat.onBeforeCompile=shader=>{
        shader.uniforms.shirt={value:new T.Color(color)};
        shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;');
        shader.fragmentShader='uniform vec3 shirt; varying vec3 rest;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          float fabric=smoothstep(.888,.96,rest.y)*(1.-smoothstep(1.44,1.52,rest.y))*(1.-smoothstep(.26,.37,abs(rest.x)));
          float lightness=dot(diffuseColor.rgb,vec3(.299,.587,.114));
          float cloth=1.-smoothstep(.04,.13,diffuseColor.r-diffuseColor.b);
          diffuseColor.rgb=mix(diffuseColor.rgb,shirt*clamp(.22+lightness*8.,.26,1.36),fabric*cloth);`);
      };
      o.material=mat;o.castShadow=false;o.receiveShadow=true;
    }
    const group=new T.Group(),mixer=new T.AnimationMixer(copy.children[0]);
    group.add(copy);
    const scale=.90+(i*3%8)*.024;
    copy.scale.set(scale*(.9+(i*5%7)*.043),scale,scale);
    const shade=shadow.clone();shade.position.set(0,.024,0);group.add(shade);
    const action=mixer.clipAction(clip);action.play();action.time=clip.duration*(i*.37%1);
    group.visible=false;
    return {group,mixer,action,speed:1.47+(i*3%7)*.13,sign:i%2?-1:1};
  });
}

export function streetLife(world,people){
  const walks=tracks(world,false),lanes=tracks(world,true);
  const cars=world.vehicles||[],used=[],moving=[];
  for(const p of people){world.group.add(p.group);p.lane=null;p.group.visible=false;}
  function assign(p,origin,index){
    let best=Infinity,choice;
    for(const l of walks){
      const d=range(l,origin);
      if(d>68)continue;
      const base=nearest(l,origin),gap=4.4+index*.7;
      for(const shift of [gap,-gap,0,2*gap,-2*gap,3*gap,-3*gap,5*gap,-5*gap]){
        const s=Math.max(.25,Math.min(l.length-.25,base+shift)),v=point(l,s);
        if(distance(origin,v)<3.2||used.some(q=>distance(q.group.position,v)<4.1))continue;
        const score=distance(origin,v)+Math.max(0,12-l.length)*.6+
          (world.center?0:Math.max(0,origin.x-v.x)*1.7)+used.filter(q=>q.lane===l).length*4;
        if(score<best){best=score;choice={l,s,v};}
      }
    }
    if(!choice)return;
    p.lane=choice.l;p.s=choice.s;p.sign=p.s<1?1:p.s>p.lane.length-1?-1:index%2?-1:1;
    p.group.position.set(choice.v.x,.14,choice.v.z);p.group.visible=true;
    p.group.rotation.y=Math.atan2(p.lane.dx*p.sign,p.lane.dz*p.sign);
    p.mixer.update(0);used.push(p);
  }
  function setCar(c,l,s){
    c.lane=l;c.s=s;c.speed=0;c.group.visible=true;
    const pos=point(l,s);c.group.position.set(pos.x,.14,pos.z);
    c.group.rotation.y=Math.atan2(-l.dx,-l.dz);moving.push(c);
  }
  function fill(origin){
    for(let i=0;i<people.length;i++)if(!people[i].lane)assign(people[i],origin,i);
    const options=lanes.filter(l=>range(l,origin)<85).sort((a,b)=>range(a,origin)-range(b,origin));
    for(const l of options){
      const base=nearest(l,origin);
      for(const step of [14,48,-27,82,-62]){
        const c=cars.find(q=>!q.lane);if(!c)return;
        const s=Math.min(l.length-.2,Math.max(.2,base+step)),v=point(l,s);
        if(s<8||distance(v,origin)<9||distance(v,origin)>100||moving.some(o=>distance(v,o.group.position)<22)||used.some(o=>distance(v,o.group.position)<4))continue;
        setCar(c,l,s);
      }
    }
  }
  fill(world.spawn);
  let timer=0;
  function tick(dt,player){
    timer+=dt;
    if(timer>1){
      timer=0;
      for(const list of [used,moving])for(let i=list.length-1;i>=0;i--){
        const item=list[i];
        if(distance(item.group.position,player)>(list===used?65:105)){
          item.group.visible=false;item.lane=null;list.splice(i,1);
        }
      }
      fill(player);
    }
    for(const p of used){
      const l=p.lane,s=p.s+dt*p.sign*p.speed,v=point(l,s);
      if(s<0||s>l.length||distance(player,v)<1.08||used.some(q=>q!==p&&distance(q.group.position,v)<.95&&distance(q.group.position,v)<distance(q.group.position,p.group.position))){
        p.sign*=-1;
      }else{p.s=s;p.group.position.set(v.x,.14,v.z);}
      const yaw=Math.atan2(l.dx*p.sign,l.dz*p.sign),angle=yaw-p.group.rotation.y;
      p.group.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*8);
      p.mixer.update(dt*p.speed/2.1);
    }
    for(const c of moving){
      const l=c.lane;
      let clearance=Infinity;
      function yieldTo(o,r,length){
        const ahead=c.s-along(l,o);
        if(ahead>=-1&&Math.abs(across(l,o))<r)clearance=Math.min(clearance,Math.max(0,ahead-length));
      }
      yieldTo(player,2.45,5.4);
      for(const q of used)yieldTo(q.group.position,2.25,5);
      for(const q of moving)if(q!==c)yieldTo(q.group.position,3.4,8.6);
      const target=Math.min(c.cruise,Math.sqrt(18*clearance));
      c.speed=Math.max(0,Math.min(c.speed+dt*4.2,Math.max(target,c.speed-dt*13)));
      const travel=Math.min(c.speed*dt,clearance);
      if(!travel)c.speed=0;
      c.s-=travel;
      if(c.s<=0){
        const start=point(l,l.length);
        if(distance(player,start)<7||moving.some(q=>q!==c&&distance(start,q.group.position)<10)||used.some(q=>distance(start,q.group.position)<4)){
          c.s=0;c.group.visible=false;continue;
        }
        c.s=l.length;c.group.visible=true;
      }
      const pos=point(l,c.s);
      c.group.position.set(pos.x,.14,pos.z);
      for(const w of c.wheels)w.rotation.x+=travel/.48;
    }
  }
  return {tick,used,moving,remove(){for(const p of people){p.group.removeFromParent();p.lane=null;}}};
}
