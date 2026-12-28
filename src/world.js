import { U, buildBarrio, surfaceHeight as localSurface } from "./barrio.js?v=2";

// Master design: 16,000 design studs, 4 x 4 macrosectors, 0.28 m/design stud.
// These are fictional game coordinates, not geographical survey coordinates.
export const MASTER_SIZE=16000, SECTOR_SIZE=4000, METERS_PER_STUD=.28;
export const TEPITO={x:1500,north:1500};
export const TILE_SIZE=190;
export const landmarks=[
 ["Centro Histórico",0,0],["Tepito",1500,1500],["Polanco",-2000,2000],
 ["Santa Fe",-6000,-2000],["Aeropuerto",4000,1000],["Iztapalapa",5000,-3000],
 ["Coyoacán",0,-4000],["Xochimilco",3000,-6000],["Tlalpan",-2000,-6000],
 ["Azcapotzalco",-3500,4800],["Gustavo A. Madero",1000,5100],
 ["Venustiano Carranza",3300,1800],["Iztacalco",2400,-1800],
 ["Cuajimalpa",-6500,-3600],["Álvaro Obregón",-3700,-2800],
 ["Benito Juárez",-1000,-2500],["Magdalena Contreras",-4200,-5200],
 ["Tláhuac",5800,-5000],["Milpa Alta",6000,-6900]
].map(([name,x,north])=>({name,x,north}));
export function toMaster(x,z){return {x:TEPITO.x+x/U/METERS_PER_STUD,north:TEPITO.north-z/U/METERS_PER_STUD};}
export function fromMaster(x,north){return {x:(x-TEPITO.x)*METERS_PER_STUD*U,z:(TEPITO.north-north)*METERS_PER_STUD*U};}
export function sectorAt(x,north){
  if(x< -8000||x>=8000||north< -8000||north>=8000)return null;
  const col=Math.floor((x+8000)/SECTOR_SIZE),row=Math.floor((8000-north-1e-9)/SECTOR_SIZE);
  return {col,row,id:String.fromCharCode(65+col)+(row+1)};
}
// Registered playable tiles. New neighborhoods can use a different builder;
// macrosector metadata does not imply that a location has been constructed.
export const tiles=[
  {id:"tepito-centro",name:"Tepito · Centro",x:0,z:0,seed:92026},
  {id:"tepito-norte",name:"Tepito · Norte",x:0,z:-190,seed:92027},
  {id:"tepito-sur",name:"Tepito · Sur",x:0,z:190,seed:92028}
];
export const limits={minX:-92,maxX:92,minZ:-282,maxZ:282};
export const points=[
 ["Centro del barrio",0,0],["Avenida norte",0,-60],["Avenida sur",0,60],
 ["Cruce poniente",-60,0],["Cruce oriente",60,0],
 ["Tepito norte",0,-190],["Tepito sur",0,190]
];
// Place future objects using absolute master coordinates with a stable id.
// The registry is independent of scene loading and rejects duplicates.
export function makePlacementRegistry(){
  const entries=new Map();
  return {
    add(entry){if(!entry.id||entries.has(entry.id)||!Number.isFinite(entry.x)||!Number.isFinite(entry.north)||!sectorAt(entry.x,entry.north))throw Error("Invalid or duplicate world placement");entries.set(entry.id,Object.freeze({...entry}));},
    forTile(tile){return [...entries.values()].filter(e=>{const p=fromMaster(e.x,e.north);return Math.abs(p.x-tile.x)<TILE_SIZE/2&&Math.abs(p.z-tile.z)<TILE_SIZE/2;});},
    all(){return [...entries.values()];}
  };
}
function release(group){
  const geo=new Set(),mats=new Set(),textures=new Set();
  group.traverse(o=>{if(o.geometry)geo.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){mats.add(m);if(m.map)textures.add(m.map);}if(o.isInstancedMesh)o.dispose?.();});
  group.removeFromParent();
  geo.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
export function createWorld(scene){
  const loaded=new Map(),colliders=[];
  const registry=makePlacementRegistry();
  let activeKey="";
  function update(x,z){
    const wanted=tiles.filter(t=>Math.abs(x-t.x)<=200&&Math.abs(z-t.z)<=175);
    const key=wanted.map(t=>t.id).join(",");
    if(key===activeKey)return;activeKey=key;
    for(const [id,b] of loaded)if(!wanted.some(t=>t.id===id)){release(b.group);loaded.delete(id);}
    for(const t of wanted)if(!loaded.has(t.id)){
      const b=buildBarrio(scene,{seed:t.seed,tile:true});
      b.group.position.set(t.x,0,t.z);b.group.updateMatrixWorld(true);
      for(const c of b.colliders){c.minX+=t.x;c.maxX+=t.x;c.minZ+=t.z;c.maxZ+=t.z;}
      loaded.set(t.id,b);
    }
    colliders.length=0;for(const b of loaded.values())colliders.push(...b.colliders);
  }
  function tileAt(x,z){return tiles.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<=Math.hypot(x-b.x,z-b.z)?a:b);}
  function floor(x,z){const t=tileAt(x,z);return localSurface(x-t.x,z-t.z);}
  update(0,0);
  return {update,colliders,registry,tileAt,floor,loaded};
}
