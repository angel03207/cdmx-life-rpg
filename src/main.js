import {makePeople,streetLife} from "./vida.js?v=18";
let residents=[];
function populate(w){
  if(w!==realWorld)return;
  w.life?.remove();
  w.life=streetLife(w,residents);
}
import {places,region,addAtlas} from "./mexico.js?v=15";
import * as THREE from "../vendor/three/build/three.module.js";
import { GLTFLoader } from "../vendor/three/examples/jsm/loaders/GLTFLoader.js";
import { moveWithCollisions, shortenCamera } from "./barrio.js?v=2";
import { createWorld, landmarks, points, limits, toMaster, sectorAt, MASTER_SIZE, SECTOR_SIZE } from "./world.js?v=1";
// The optional real map must not block initial game startup.
let realMapModule=null;
async function loadRealMapModule(){
  if(realMapModule)return realMapModule;
  let timer;
  try{
    realMapModule=await Promise.race([
      import("./realmap.js?v=17"),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Tiempo agotado al cargar el módulo del mapa")),12000);})
    ]);
    return realMapModule;
  }finally{clearTimeout(timer);}
}

const root = document.querySelector("#game");
const loading = document.querySelector("#loading");
loading.textContent="Preparando gráficos 3D…";
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc2d3);
scene.fog = new THREE.Fog(0x9bc2d3, 38, 115);

const camera = new THREE.PerspectiveCamera(58, root.clientWidth / Math.max(1,root.clientHeight), 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(root.clientWidth, root.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
root.prepend(renderer.domElement);

// Warm daylight and cooler fill retain clothing colors and give the face depth.
scene.add(new THREE.HemisphereLight(0xe3f2ff, 0x82766c, 1.65));
const fillLight = new THREE.DirectionalLight(0xc1dcff, .55);
fillLight.position.set(12, 9, -16);
scene.add(fillLight);
const rimLight=new THREE.DirectionalLight(0xdce9ff,.30);
rimLight.position.set(8,6,-12);scene.add(rimLight);
const sun = new THREE.DirectionalLight(0xffe7c5, 2.35);
sun.position.set(-25, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -21;
sun.shadow.camera.right = 21;
sun.shadow.camera.top = 21;
sun.shadow.camera.bottom = -21;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 105;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.00012;
sun.shadow.normalBias = .018;
scene.add(sun, sun.target);
// Follow the player in snapped increments, keeping local shadow resolution
// without increasing the shadow-map size or GPU memory.
let shadowX=Infinity, shadowZ=Infinity;
function updateLocalShadows(position){
  const x=Math.round(position.x/.5)*.5, z=Math.round(position.z/.5)*.5;
  if(x===shadowX && z===shadowZ)return;
  shadowX=x;shadowZ=z;
  sun.target.position.set(x,0,z);
  sun.position.set(x-25,40,z+20);
}

loading.textContent="Construyendo barrio inicial…";
const world=createWorld(scene);
const colliders=world.colliders;
let realWorld=null, returningPosition=null;

// Protagonista CDMX: humanoide con esqueleto, piel y ropa independientes.
const player = new THREE.Group();
// Lightweight, repeatable textures generated locally, without downloads.
function characterTexture(size, paint) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  let seed = 1973;
  const rand = () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  paint(ctx,size,rand);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return tex;
}
const denimTexture = characterTexture(256,(g,n,rand)=>{
  g.fillStyle="#98a8b3"; g.fillRect(0,0,n,n);
  const wash=g.createLinearGradient(0,0,n,0);
  wash.addColorStop(0,"#7f919e");wash.addColorStop(.25,"#b1b9bb");
  wash.addColorStop(.5,"#9eacb5");wash.addColorStop(.75,"#b8bfc0");wash.addColorStop(1,"#7f919e");
  g.fillStyle=wash;g.fillRect(0,0,n,n);
  for(let i=0;i<9000;i++){
    g.fillStyle=rand()>.5?"rgba(255,248,226,.12)":"rgba(35,54,70,.10)";
    g.fillRect(rand()*n,rand()*n,1+rand()*3,1);
  }
  // Fine twill instead of repeated horizontal bands that resemble toy joints.
  for(let i=-n;i<n*2;i+=4){
    g.strokeStyle="rgba(47,64,76,.045)";g.lineWidth=1;
    g.beginPath();g.moveTo(i,0);g.lineTo(i+n,n);g.stroke();
  }
});
const shirtTexture=characterTexture(256,(g,n,rand)=>{
  g.fillStyle="#f1ebe0";g.fillRect(0,0,n,n);
  for(let i=0;i<4500;i++){g.fillStyle=rand()>.5?"rgba(255,255,255,.13)":"rgba(106,97,85,.07)";g.fillRect(rand()*n,rand()*n,2,1);}
  for(const y of [19,29,46,68,110,165]){
    g.lineWidth=2;g.strokeStyle="rgba(90,79,69,.075)";
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(80,y+14,176,y-8,256,y+2);g.stroke();
  }
});
const tattooTexture=characterTexture(256,(g,n,rand)=>{
  g.fillStyle="#b27854";g.fillRect(0,0,n,n);
  // Original ornamental blackwork: leaves, arcs and interlocking curved strokes.
  for(let i=0;i<22;i++){
    const x=rand()*n,y=rand()*n,r=9+rand()*23;
    g.save();g.translate(x,y);g.rotate(rand()*Math.PI*2);
    g.strokeStyle="rgba(49,34,28,.78)";g.lineWidth=2.5;
    g.beginPath();g.moveTo(-r,0);g.quadraticCurveTo(0,-r,r,0);g.quadraticCurveTo(0,r,-r,0);g.stroke();
    g.beginPath();g.moveTo(-r,0);g.lineTo(r,0);g.stroke();
    for(let k=-2;k<=2;k++){g.beginPath();g.moveTo(k*r/3,0);g.lineTo(k*r/3+r*.22,-r*.26);g.stroke();}
    g.beginPath();g.arc(0,0,r*.78,.4,Math.PI*1.55);g.stroke();g.restore();
  }
  for(let i=0;i<100;i++){g.fillStyle="rgba(49,34,28,.25)";g.beginPath();g.arc(rand()*n,rand()*n,1+rand()*1.8,0,Math.PI*2);g.fill();}
});
const skinMat = new THREE.MeshStandardMaterial({ color: 0xb27854, roughness: 0.86 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map:shirtTexture, roughness: 0.92 });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map:denimTexture, roughness: 0.96 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ed, roughness: 0.82 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x24734a, roughness: 0.72 });
const capMat = new THREE.MeshStandardMaterial({ color: 0x48566b, roughness: 0.88 });
const tattooMat = new THREE.MeshStandardMaterial({color:0xffffff,map:tattooTexture,roughness:0.86});
const silverMat = new THREE.MeshStandardMaterial({ color: 0xc5cbd0, metalness: 0.72, roughness: 0.3 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x241c19, roughness: 0.95 });
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x171311 });
function characterPart(geometry, material, x, y, z, parent = player) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}
function limbBetween(a, b, radius, material, parent) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = characterPart(new THREE.CapsuleGeometry(radius, Math.max(0.05, direction.length() - radius * 2), 5, 10), material,
    (start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2, parent);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
// Rounded, tapered clothing and anatomical proportions, with no external assets.
function ovalPart(rx, ry, rz, material, x, y, z, parent = player) {
  const mesh = characterPart(new THREE.SphereGeometry(1, 20, 14), material, x, y, z, parent);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}
function profilePart(points, depth, material, x, y, z, parent = player) {
  const mesh = characterPart(new THREE.LatheGeometry(points.map(([r,h]) => new THREE.Vector2(r,h)), 24), material, x,y,z,parent);
  mesh.scale.z = depth;
  return mesh;
}
const denimDark = new THREE.MeshStandardMaterial({color:0x647781, roughness:0.98});
const denimThread = new THREE.MeshStandardMaterial({color:0xb5bec0, roughness:1});
const soleMat = new THREE.MeshStandardMaterial({color:0xd6d4cc, roughness:0.92});
// HUMANOID V2: anatomy, skeleton, skin and outfit are independent layers.
// All meshes are generated locally, with no external model or paid asset.
const leftLeg = new THREE.Bone(), rightLeg = new THREE.Bone();
const leftArm = new THREE.Bone(), rightArm = new THREE.Bone();
const knees = [], ankles = [], elbows = [], wrists = [];
const pelvis = new THREE.Bone(); pelvis.name="pelvis"; player.add(pelvis);
const bones=[pelvis], bodyMeshes=[], outfitMeshes=[], bindings=[];
function attachBone(bone,parent,x,y,z,name) {
  bone.position.set(x,y,z); bone.name=name; parent.add(bone); bones.push(bone); return bone;
}
const stitchMat = new THREE.MeshStandardMaterial({color:0x8b9aa2,roughness:1});
function cord(points, radius, mat, parent=player) {
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return characterPart(new THREE.TubeGeometry(path,Math.max(8,points.length*3),radius,5,false),mat,0,0,0,parent);
}
const collarMat = new THREE.MeshStandardMaterial({color:0xd4d0c7,roughness:0.95});
const clamp01 = x=>Math.max(0,Math.min(1,x));
function blendAt(y,pivot,width) {
  const t=clamp01((y-pivot+width)/(2*width)); return t*t*(3-2*t);
}
// Shape-preserving cubic interpolation, with more rings near every joint.
function smoothRings(source, subdivisions=4) {
  const rows=source.map(([y,rx,rz,cx=0,cz=0])=>[y,rx,rz,cx,cz]);
  const out=[];
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i], b=rows[i+1], p=rows[Math.max(0,i-1)], q=rows[Math.min(rows.length-1,i+2)];
    const h=b[0]-a[0];
    for(let k=0;k<subdivisions;k++){
      const t=k/subdivisions,t2=t*t,t3=t2*t;
      const row=[a[0]+h*t];
      for(let j=1;j<5;j++){
        const m0=(b[j]-p[j])/(b[0]-p[0])*h;
        const m1=(q[j]-a[j])/(q[0]-a[0])*h;
        const v=(2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[j]+(t3-t2)*m1;
        row.push(Math.max(Math.min(a[j],b[j]),Math.min(Math.max(a[j],b[j]),v)));
      }
      out.push(row);
    }
  }
  out.push(rows[rows.length-1]); return out;
}
// Each section is a smooth elliptical cross section [height, width, depth, centerX, centerZ].
// Linear interpolation between dense, anatomical rings avoids separate cylinder joints.
function humanSurface(name,rings,material,weightFn,layer,segments=24) {
  rings=smoothRings(rings,3);
  const pos=[],uv=[],indices=[],weights=[],joints=[];
  const bottom=rings[0][0], top=rings[rings.length-1][0];
  for(let i=0;i<rings.length;i++){
    const [y,rx,rz,cx=0,cz=0]=rings[i];
    const [a,b,t]=weightFn(y);
    for(let j=0;j<=segments;j++){
      const theta=2*Math.PI*j/segments;
      // Shallow, localized cloth folds, not rings around the entire limb.
      let fold=0;
      if(name.startsWith("outfit.jeans.") && name!=="outfit.jeans.waist"){
        const front=Math.max(0,Math.sin(theta)), back=Math.max(0,-Math.sin(theta));
        const kneeFold=Math.exp(-Math.pow((y-.69)/.12,2));
        const cuffFold=Math.exp(-Math.pow((y-.25)/.08,2));
        fold=.006*kneeFold*(front+.35*back)*Math.sin(y*76+Math.cos(theta)*2)
             +.004*cuffFold*Math.sin(y*100+theta*2);
      }else if(name==="outfit.shirt"){
        fold=.004*Math.exp(-Math.pow((y-1.47)/.11,2))*Math.sin(y*65+Math.cos(theta)*3);
      }
      pos.push(cx+(rx+fold)*Math.cos(theta),y,cz+(rz+fold)*Math.sin(theta));
      uv.push(j/segments,(y-bottom)/(top-bottom));
      joints.push(a,b,0,0); weights.push(t,1-t,0,0);
      if(i<rings.length-1&&j<segments){
        const p=i*(segments+1)+j,q=p+segments+1;
        indices.push(p,q,p+1,p+1,q,q+1);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Average the UV seam normals; the texture seam does not split lighting.
  const normal=geo.attributes.normal;
  for(let i=0;i<rings.length;i++){
    const a=i*(segments+1),b=a+segments;
    const v=new THREE.Vector3(normal.getX(a)+normal.getX(b),normal.getY(a)+normal.getY(b),normal.getZ(a)+normal.getZ(b)).normalize();
    normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z);
  }
  normal.needsUpdate=true;
  const mesh=new THREE.SkinnedMesh(geo,material);
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  player.add(mesh);bindings.push(mesh);layer.push(mesh);return mesh;
}
function scaledRings(rings,factor) {
  return rings.map(([y,x,z,cx=0,cz=0])=>[y,x*factor,z*factor,cx,cz]);
}
const fixed=()=>[0,0,1];
// Chest, rib cage, waist and hips: one sculpted base surface.
const torso=[
  [1.15,.07,.09],[1.19,.20,.135],[1.25,.25,.16],
  [1.33,.255,.163],[1.43,.239,.149],[1.55,.229,.147],
  [1.66,.248,.162,0,.009],[1.77,.28,.184,0,.014],
  [1.88,.31,.185,0,.009],[1.96,.319,.168],[2.02,.28,.146],
  [2.075,.20,.117],[2.115,.106,.093],[2.15,.093,.086]
];
humanSurface("body.torso",torso,skinMat,fixed,bodyMeshes,32);
const shirt=[
  [1.365,.252,.17],[1.39,.254,.17],[1.46,.246,.164],
  [1.55,.245,.166],[1.66,.267,.181,0,.009],
  [1.77,.299,.2,0,.014],[1.88,.328,.201,0,.009],
  [1.96,.335,.184],[2.02,.292,.158],[2.075,.204,.13],
  [2.118,.117,.103]
];
humanSurface("outfit.shirt",shirt,shirtMat,fixed,outfitMeshes,32);
humanSurface("outfit.jeans.waist",[
  [1.19,.19,.118],[1.22,.237,.151],[1.26,.269,.172],[1.31,.274,.184],
  [1.38,.266,.178],[1.415,.257,.169]
],pantsMat,fixed,outfitMeshes,32);
humanSurface("outfit.belt",[[1.377,.268,.181],[1.414,.265,.175]],darkMat,fixed,outfitMeshes,32);
characterPart(new THREE.BoxGeometry(.074,.036,.014),silverMat,0,1.396,.183);
const collar=characterPart(new THREE.TorusGeometry(.111,.012,8,32),collarMat,0,2.115,0);
collar.rotation.x=Math.PI/2;collar.scale.y=.91;
// Neck belongs to the skin layer and overlaps the head naturally.
humanSurface("body.neck",[[2.075,.106,.093],[2.14,.093,.086],[2.23,.092,.085],[2.29,.112,.098]],tattooMat,fixed,bodyMeshes);
for(const [leg,side] of [[leftLeg,-1],[rightLeg,1]]){
  const suffix=side<0?"left":"right";
  attachBone(leg,pelvis,side*.145,1.27,0,"hip."+suffix);
  const knee=attachBone(new THREE.Bone(),leg,0,-.57,0,"knee."+suffix);knees.push(knee);
  const ankle=attachBone(new THREE.Bone(),knee,0,-.54,0,"ankle."+suffix);ankles.push(ankle);
  const hipIndex=bones.indexOf(leg),kneeIndex=bones.indexOf(knee);
  const ankleIndex=bones.indexOf(ankle);
  const weight=y=>y<.36?[kneeIndex,ankleIndex,blendAt(y,.24,.10)]:[hipIndex,kneeIndex,blendAt(y,.70,.19)];
  const rings=[
    [.17,.087,.083,side*.145],[.22,.093,.09,side*.145],
    [.32,.104,.104,side*.145],[.43,.112,.111,side*.145,-.009],
    [.53,.115,.11,side*.145,-.013],[.63,.115,.105,side*.145],
    [.70,.116,.109,side*.145,.007],[.78,.126,.124,side*.145],
    [.91,.137,.132,side*.145],[1.04,.140,.140,side*.145],
    [1.16,.143,.143,side*.145],[1.28,.132,.134,side*.145],
    [1.32,.095,.101,side*.145]
  ];
  humanSurface("body.leg."+suffix,scaledRings(rings,.87),skinMat,weight,bodyMeshes);
  humanSurface("outfit.jeans."+suffix,rings,pantsMat,weight,outfitMeshes);
  // Shoes attach to ankle bones, separate from the base body.
  ovalPart(.105,.035,.195,soleMat,0,-.125,.062,ankle);
  ovalPart(.103,.067,.189,shoeMat,0,-.085,.066,ankle);
  ovalPart(.095,.067,.086,shoeMat,0,-.052,-.025,ankle);
  ovalPart(.066,.025,.09,shoeMat,0,-.018,.042,ankle);
  for(let k=0;k<4;k++){
    const z=.018+k*.025;
    cord([[-.045,-.024-k*.006,z],[0,-.014-k*.006,z+.006],[.045,-.024-k*.006,z]],.0045,soleMat,ankle);
  }
  for(const a of [-1,1]){
    cord([[a*.095,-.069,-.041],[a*.102,-.073,.019],[a*.099,-.081,.091]],.008,greenMat,ankle);
  }
}
for(const [arm,side] of [[leftArm,-1],[rightArm,1]]){
  const suffix=side<0?"left":"right";
  attachBone(arm,pelvis,side*.318,1.963,0,"shoulder."+suffix);
  const elbow=attachBone(new THREE.Bone(),arm,side*.065,-.403,0,"elbow."+suffix);elbows.push(elbow);
  const wrist=attachBone(new THREE.Bone(),elbow,side*.015,-.328,0,"wrist."+suffix);wrists.push(wrist);
  const ai=bones.indexOf(arm),ei=bones.indexOf(elbow);
  const wi=bones.indexOf(wrist);
  const weight=y=>y<1.36?[ei,wi,blendAt(y,1.26,.085)]:[ai,ei,blendAt(y,1.56,.145)];
  const rings=[
    [1.225,.045,.043,side*.398],[1.28,.048,.047,side*.398],
    [1.35,.061,.058,side*.395],[1.43,.067,.065,side*.392],
    [1.50,.069,.066,side*.388],[1.56,.067,.065,side*.383],
    [1.63,.071,.069,side*.368],[1.71,.082,.080,side*.35,.005],
    [1.79,.087,.084,side*.335,.008],[1.87,.096,.093,side*.328],
    [1.95,.105,.10,side*.318],[2.015,.075,.075,side*.306],[2.04,.025,.033,side*.303]
  ];
  const armMat=side===1?tattooMat:skinMat;
  humanSurface("body.arm."+suffix,rings,armMat,weight,bodyMeshes);
  humanSurface("outfit.sleeve."+suffix,[
    [1.735,.091,.091,side*.35],[1.76,.099,.098,side*.345],
    [1.84,.109,.107,side*.33],[1.93,.114,.109,side*.318],
    [2.015,.087,.083,side*.306],[2.05,.038,.043,side*.294]
  ],shirtMat,weight,outfitMeshes);
  // Palm and fingers are attached to the wrist, not floating beside the arm.
  ovalPart(.046,.060,.031,skinMat,0,-.045,.004,wrist);
  for(let i=0;i<4;i++){
    const finger=ovalPart(.0115,.035-Math.abs(i-1.5)*.004,.013,skinMat,(i-1.5)*.019,-.092,.011,wrist);
    finger.rotation.x=-.22;
  }
  const thumb=ovalPart(.015,.036,.017,skinMat,-side*.038,-.052,.019,wrist);thumb.rotation.z=-side*.36;
}
// Bind the skeleton after applying the anatomical rest-pose proportions below.
// Belt, pocket and hem accents remain lightweight.
characterPart(new THREE.SphereGeometry(.009,10,8),silverMat,0,1.35,.185);

// Head and facial features.
const head = new THREE.Group(); head.position.set(0, 2.385, 0); player.add(head);
// Continuous jaw, cheek and skull silhouette rather than stacked spheres.
head.scale.set(0.72,0.77,0.80);
const face = profilePart([[0,-.284],[.075,-.28],[.123,-.253],[.165,-.205],[.191,-.142],[.213,-.055],[.221,.055],[.221,.145],[.205,.225],[.153,.274],[.075,.294],[0,.30]],0.93,skinMat,0,0,0.018,head);
// Sculpt a flatter facial plane with subtle cheek and brow definition.
const facePositions=face.geometry.attributes.position;
for(let i=0;i<facePositions.count;i++){
  const x=facePositions.getX(i),y=facePositions.getY(i),z=facePositions.getZ(i);
  if(z>0){
    const front=Math.max(0,1-Math.abs(x)/.23);
    const jaw=Math.exp(-Math.pow((y+.20)/.065,2));
    const cheek=Math.exp(-Math.pow((y+.055)/.085,2))*Math.exp(-Math.pow((Math.abs(x)-.13)/.065,2));
    facePositions.setZ(i,z+.014*front*jaw+.012*cheek);
  }
}
facePositions.needsUpdate=true;face.geometry.computeVertexNormals();
const innerEarMat = new THREE.MeshStandardMaterial({color:0x8b5038,roughness:0.95});
const lipMat = new THREE.MeshStandardMaterial({color:0x8b4c3e,roughness:0.88});
const irisMat = new THREE.MeshStandardMaterial({color:0x503526,roughness:0.6});
for(const side of [-1,1]) {
  ovalPart(0.036,0.064,0.029,skinMat,side*0.215,-0.025,0.025,head);
  ovalPart(0.018,0.035,0.011,innerEarMat,side*0.229,-0.025,0.052,head);
}
const blinkEyes=[];
const eyeWhite = new THREE.MeshStandardMaterial({color:0xe5d8c7,roughness:0.7});
ovalPart(0.031,0.033,0.041,skinMat,0,-0.059,0.224,head);
for (const side of [-1,1]) {
  const x=side*0.087;
  const socket=ovalPart(0.048,0.023,0.014,innerEarMat,x,0.033,0.208,head);
  socket.rotation.y=side*0.26;
  const white=ovalPart(0.043,0.014,0.012,eyeWhite,x,0.032,0.216,head);
  white.rotation.y=side*.26;
  const iris=ovalPart(.014,.013,.007,irisMat,x,.032,.227,head);
  const pupil=ovalPart(.007,.010,.004,eyeMat,x,.032,.234,head);
  const glint=ovalPart(.003,.003,.002,eyeWhite,x-.004,.037,.238,head);
  for(const e of [white,iris,pupil,glint])blinkEyes.push([e,e.scale.y]);
  cord([[x-.039,.034,.215],[x,.046,.226],[x+.039,.034,.215]],.0035,darkMat,head);
  ovalPart(0.020,0.013,0.027,skinMat,side*0.027,-0.069,0.224,head);
}
ovalPart(0.048,0.010,0.013,lipMat,0,-0.137,0.202,head);
ovalPart(0.047,0.004,0.014,darkMat,0,-0.143,0.205,head);
ovalPart(0.042,0.009,0.015,lipMat,0,-0.151,0.201,head);
// Cejas, nariz y boca para definir mejor la expresión.
for(const x of [-0.087,0.087]) {
  const brow = ovalPart(0.047,0.008,0.012,darkMat,x,0.073,0.209,head);
  brow.rotation.z=x>0?0.12:-0.12;
  brow.rotation.y=x>0?0.25:-0.25;
}
ovalPart(0.022,0.053,0.026,skinMat,0,-0.013,0.221,head);

// Facial finishing: subtle cheek shading, ears and a small chin beard.
// Clean-shaven face to match the approved reference.
for (const x of [-0.23,0.23]) {
  characterPart(new THREE.SphereGeometry(0.015,12,8), silverMat, x, -0.062, 0.049, head);
}
// Fine shirt hem and side seams add definition without changing the approved outfit.
// Fabric seams are represented in the material instead of protruding bars.
// Short dark hair visible below the backward cap.
const hair = characterPart(new THREE.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2),darkMat,0,0.09,-0.025,head);
hair.scale.set(0.239,0.22,0.228);
ovalPart(.187,.116,.059,darkMat,0,-.035,-.177,head);
for(const side of [-1,1])ovalPart(.016,.066,.038,darkMat,side*.207,.045,-.01,head);
// Gorra hacia atrás, con correa y visera posterior.
const capBand=characterPart(new THREE.CylinderGeometry(0.244,0.254,0.105,24),capMat,0,0.198,-0.015,head);
capBand.scale.z=0.96;
const crown=characterPart(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI/2),capMat,0,0.23,-0.015,head);
crown.scale.set(0.245,0.14,0.24);
const brim=ovalPart(.195,.018,.177,capMat,0,.169,-.265,head);
brim.rotation.x=-0.08;
ovalPart(.075,.019,.012,darkMat,0,.18,.227,head);
for(let i=0;i<5;i++)ovalPart(.004,.004,.003,capMat,-.043+i*.021,.18,.240,head);
for(let i=0;i<6;i++){
  const a=i*Math.PI/3;
  cord([[.233*Math.cos(a),.232,-.015+.227*Math.sin(a)],[.165*Math.cos(a),.326,-.015+.16*Math.sin(a)],[0,.369,-.015]],.0028,capMat,head);
}
const capLogo=characterTexture(128,(g,n)=>{
  g.clearRect(0,0,n,n);g.fillStyle="#e4e1d6";g.font="bold 78px Georgia";
  g.textAlign="center";g.textBaseline="middle";g.fillText("C",n/2,n/2+5);
});
const capLogoMat=new THREE.MeshBasicMaterial({map:capLogo,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const logo=characterPart(new THREE.PlaneGeometry(0.075,0.075),capLogoMat,0,0.245,-0.248,head);
logo.rotation.y=Math.PI;
characterPart(new THREE.SphereGeometry(0.013,12,8), capMat, 0, 0.365, -0.015, head);
// Plain shirt, no floating emblem.

// Fine chain that follows the chest and collar instead of floating.
cord([[-.105,2.117,.06],[-.15,2.04,.133],[-.115,1.97,.171],[0,1.932,.19],[.115,1.97,.171],[.15,2.04,.133],[.105,2.117,.06]],.0055,silverMat);
characterPart(new THREE.BoxGeometry(.017,.057,.009),silverMat,0,1.902,.204);
characterPart(new THREE.BoxGeometry(.041,.013,.009),silverMat,0,1.914,.204);

// Neck and right-arm tattoo textures are integrated into the mesh.
// Back-facing details remain visible in normal third-person gameplay.
for(const side of [-1,1]){
  const x=side*.13;
  cord([[x-.067,1.344,-.166],[x-.065,1.278,-.17],[x,1.257,-.177],[x+.065,1.278,-.17],[x+.067,1.344,-.166],[x-.067,1.344,-.166]],.0035,denimThread);
}
const shirtBack = characterPart(new THREE.BoxGeometry(0.12,0.018,0.012),collarMat,0,1.98,-0.176);
// ANATOMY V5 — lean adult proportions, fitted clothing and narrower limbs.
// Height excludes the cap and is expressed in the existing city world units.
// In physical terms the selected reference height is 1.78 m.
const ANATOMY = Object.freeze({
  referenceHeightMeters: 1.78,
  height: 2.60,
  heads: 7.75,
  headWidthRatio: .087,
  shoulderWidthRatio: .218,
  hipWidthRatio: .153,
  shoulderY: .815,
  elbowY: .63,
  wristY: .475,
  fingertipY: .40,
  hipY: .53,
  crotchY: .48,
  kneeY: .275,
  ankleY: .065
});
const H=ANATOMY.height;
const chinY=H-H/ANATOMY.heads;
// Monotone landmark maps preserve the mesh between anatomical levels.
const bodyLandmarks=[
  [0,0],[.16,H*ANATOMY.ankleY],[.70,H*ANATOMY.kneeY],
  [1.14,H*ANATOMY.crotchY],[1.27,H*ANATOMY.hipY],
  [1.415,H*.575],[1.66,H*.69],[1.963,H*ANATOMY.shoulderY],
  [2.118,H*.85],[2.166,chinY],[2.29,chinY+.055],[2.616,H]
];
const armLandmarks=[
  [1.10,H*ANATOMY.fingertipY],[1.232,H*ANATOMY.wristY],
  [1.56,H*ANATOMY.elbowY],[1.963,H*ANATOMY.shoulderY],
  [2.118,H*.85],[2.29,chinY+.055],[2.616,H]
];
function landmarkY(y,table){
  let i=0;
  while(i<table.length-2 && y>table[i+1][0])i++;
  const [a,b]=table[i], [c,d]=table[i+1];
  return b+(y-a)*(d-b)/(c-a);
}
function isArmPart(obj){
  if(/^body\.arm\.|^outfit\.sleeve\./.test(obj.name))return true;
  for(let p=obj;p&&p!==player;p=p.parent)if(p===leftArm||p===rightArm)return true;
  return false;
}
function inHead(obj){
  for(let p=obj;p&&p!==player;p=p.parent)if(p===head)return true;
  return false;
}
const shoulderScale=H*ANATOMY.shoulderWidthRatio/.85;
const hipScale=H*ANATOMY.hipWidthRatio/.548;
function anatomicalPoint(v,arm){
  const width=THREE.MathUtils.lerp(hipScale,shoulderScale,arm?1:THREE.MathUtils.smoothstep(v.y,1.30,1.88));
  return new THREE.Vector3(v.x*width,landmarkY(v.y,arm?armLandmarks:bodyLandmarks),v.z*.77);
}
// Remap all rest-pose geometry and joints in the same coordinate space.
// This keeps the existing outfit, tattoos, accessories and animations aligned.
player.updateMatrixWorld(true);
const boneRest=bones.map(b=>({bone:b,arm:isArmPart(b),point:b.getWorldPosition(new THREE.Vector3())}));
const meshRest=[];
player.traverse(obj=>{
  if(obj.isMesh&&!inHead(obj)){
    meshRest.push({mesh:obj,arm:isArmPart(obj),matrix:obj.matrixWorld.clone()});
  }
});
for(const {bone,arm,point} of boneRest){
  const mapped=anatomicalPoint(point,arm);
  bone.parent.updateWorldMatrix(true,false);
  bone.position.copy(bone.parent.worldToLocal(mapped));
  bone.updateWorldMatrix(false,true);
}
// Change the facial group as one unit so eyes, ears, cap and jewelry stay aligned.
head.scale.set(H*ANATOMY.headWidthRatio/.442,(H/ANATOMY.heads)/.584,.65);
head.position.y=chinY+.284*head.scale.y;
player.updateMatrixWorld(true);
const point=new THREE.Vector3();
for(const {mesh,arm,matrix} of meshRest){
  const center=anatomicalPoint(new THREE.Vector3().setFromMatrixPosition(matrix),arm);
  mesh.parent.updateWorldMatrix(true,false);
  mesh.position.copy(mesh.parent.worldToLocal(center));
  mesh.updateWorldMatrix(false,false);
  const inverse=mesh.matrixWorld.clone().invert();
  const position=mesh.geometry.attributes.position;
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).applyMatrix4(matrix);
    const mapped=anatomicalPoint(point,arm).applyMatrix4(inverse);
    position.setXYZ(i,mapped.x,mapped.y,mapped.z);
  }
  position.needsUpdate=true;
  mesh.geometry.computeVertexNormals();
  // Restore the smooth seam of the cylindrical skinned surfaces.
  if(mesh.isSkinnedMesh){
    const uv=mesh.geometry.attributes.uv,n=mesh.geometry.attributes.normal;
    let first=-1;
    for(let i=0;i<uv.count;i++){
      if(uv.getX(i)<.00001)first=i;
      if(first>=0&&uv.getX(i)>.99999){
        point.set(n.getX(first)+n.getX(i),n.getY(first)+n.getY(i),n.getZ(first)+n.getZ(i)).normalize();
        n.setXYZ(first,point.x,point.y,point.z);n.setXYZ(i,point.x,point.y,point.z);
        first=-1;
      }
    }
    n.needsUpdate=true;
  }
  mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
}
player.updateMatrixWorld(true);
const humanoidSkeleton=new THREE.Skeleton(bones);
for(const mesh of bindings){mesh.bind(humanoidSkeleton);mesh.normalizeSkinWeights();}
player.userData.humanoid={skeleton:humanoidSkeleton,bodyMeshes,outfitMeshes,
  anatomy:ANATOMY,
  skinMaterials:{base:skinMat,tattoo:tattooMat},
  outfitMaterials:{shirt:shirtMat,denim:pantsMat,cap:capMat,shoes:shoeMat}
};
// Neutral stance. Bind matrices above were calculated before these pose changes.
leftArm.rotation.z=-.055; rightArm.rotation.z=.055;
player.position.set(0,0.12,5);
scene.add(player);

// V6: imported rigged mesh. Keep the procedural character as a safe fallback.
let heroMixer=null, heroActions={}, heroModel=null;
let heroWeights={idle:1,walk:0,run:0};
const jump={height:0,velocity:0,airborne:false,landing:0,buffer:0,elapsed:0};
const JUMP_SPEED=5.4, GRAVITY=16.5, JUMP_DURATION=2*JUMP_SPEED/GRAVITY;
let heroJumpRig=[], heroJumpPoseWeight=0;
const jumpAxis=new THREE.Vector3(), jumpWorldQ=new THREE.Quaternion(), jumpOffset=new THREE.Quaternion(), lateral=new THREE.Vector3();
function requestJump(){jump.buffer=.14;}
function stepJump(dt){
  jump.landing=Math.max(0,jump.landing-dt);
  if(jump.buffer>0&&!jump.airborne&&jump.landing<.055){
    jump.airborne=true;jump.velocity=JUMP_SPEED;jump.elapsed=0;jump.buffer=0;jump.landing=0;
  }
  jump.buffer=Math.max(0,jump.buffer-dt);
  if(!jump.airborne)return;
  jump.elapsed+=dt;
  jump.height+=jump.velocity*dt-.5*GRAVITY*dt*dt;
  jump.velocity-=GRAVITY*dt;
  if(jump.height<=0&&jump.velocity<0){jump.height=0;jump.velocity=0;jump.airborne=false;jump.landing=.18;}
}
// Recognize common humanoid bone names without modifying the saved GLB.
function prepareJumpRig(model){
  const out=[];
  model.traverse(bone=>{
    if(!bone.isBone||!bone.parent)return;
    const n=bone.name.toLowerCase().replace(/[^a-z0-9]/g,"");
    if(/end|tip|nub|twist|finger|toe|foot|hand/.test(n))return;
    const side=/left|^l(?:upper|lower|thigh|shin|calf|hip|leg|arm)|(?:thigh|shin|calf|hip|leg|arm|knee|elbow|shoulder)l$/.test(n)?-1:/right|^r(?:upper|lower|thigh|shin|calf|hip|leg|arm)|(?:thigh|shin|calf|hip|leg|arm|knee|elbow|shoulder)r$/.test(n)?1:0;
    if(!side)return;
    let kind=null;
    if(/upleg|upperleg|thigh|hip/.test(n))kind="thigh";
    else if(/lowerleg|shin|calf|knee|leg/.test(n))kind="knee";
    else if(/forearm|lowerarm|elbow/.test(n))kind="elbow";
    else if(/upperarm|arm/.test(n)&&!/shoulder/.test(n))kind="arm";
    if(kind)out.push({bone,kind,base:new THREE.Quaternion(),applied:false});
  });
  return out;
}
function restoreJumpRig(){
  for(const p of heroJumpRig)if(p.applied){p.bone.quaternion.copy(p.base);p.applied=false;}
}
function applyJumpRig(delta){
  const t=THREE.MathUtils.clamp(jump.elapsed/JUMP_DURATION,0,1);
  const lift=jump.airborne?Math.sin(Math.PI*t):0;
  const land=jump.landing>0?Math.sin(Math.PI*(1-jump.landing/.18))*.65:0;
  heroJumpPoseWeight=THREE.MathUtils.lerp(heroJumpPoseWeight,Math.max(lift,land),1-Math.exp(-20*delta));
  if(heroJumpPoseWeight<.002)return;
  player.getWorldQuaternion(jumpWorldQ);
  lateral.set(1,0,0).applyQuaternion(jumpWorldQ);
  for(const p of heroJumpRig){
    const angle=({thigh:-.43,knee:.79,arm:-.35,elbow:-.36})[p.kind]*heroJumpPoseWeight;
    p.base.copy(p.bone.quaternion);p.applied=true;
    p.bone.parent.getWorldQuaternion(jumpWorldQ).invert();
    jumpAxis.copy(lateral).applyQuaternion(jumpWorldQ).normalize();
    jumpOffset.setFromAxisAngle(jumpAxis,angle);
    p.bone.quaternion.premultiply(jumpOffset).normalize();
  }
}
let heroProportions=null;
let heroCap=null;
let capPreference=new URLSearchParams(location.search).get("gorra")==="1";
try{
  if(!new URLSearchParams(location.search).has("gorra"))capPreference=localStorage.getItem("cdmx-backward-cap")==="1";
}catch(error){}
let capButton=null;
let tattooButton=null,heroTattoo=null,tattooPreference=false;
try{tattooPreference=localStorage.getItem("cdmx-tattoo")==="1";}catch(error){}
function syncTattooButton(){
  if(!tattooButton)return;
  tattooButton.hidden=!heroTattoo;
  tattooButton.textContent=tattooPreference?"Quitar tatuaje":"Poner tatuaje";
  tattooButton.setAttribute("aria-pressed",String(tattooPreference));
}
function syncCapButton(){
  if(!capButton)return;
  capButton.hidden=!heroCap;
  capButton.textContent=heroCap?.visible?"Quitar gorra":"Poner gorra";
  capButton.setAttribute("aria-pressed",String(!!heroCap?.visible));
}
let heroState="Cargando modelo V6…";
const oldCharacterParts=player.children.slice();
// Hide skin underneath the old outfit to prevent visible intersections.
for(const mesh of bodyMeshes)if(mesh.name==="body.torso"||mesh.name.startsWith("body.leg."))mesh.visible=false;
const heroAssetURL=new URL("../assets/hero-base.glb",import.meta.url).href;

// V7: original urban accessory, fitted to the imported head in rest pose.
// Coordinates are measured after normalizing the imported character's height.
function hasNamedHeadwear(model){
  let found=false;
  model.traverse(o=>{
    if(!o.isMesh)return;
    const names=[o.name,...(Array.isArray(o.material)?o.material:[o.material]).map(m=>m?.name||"")];
    if(names.some(n=>/(?:^|[^a-z])(?:cap|hat|gorra|headwear|baseballcap|snapback)(?:[^a-z]|$)/i.test(n)))found=true;
  });
  return found;
}
function fitBackwardCap(holder, model) {
  holder.updateMatrixWorld(true);
  let headBone=null;
  model.traverse(o=>{
    if(o.isBone && /(?:^|[:_.])head$/i.test(o.name))headBone=o;
    else if(o.isBone && !headBone && /head/i.test(o.name) && !/end|top|tip|nub/i.test(o.name))headBone=o;
  });
  if(!headBone)throw new Error("No head bone found for cap");
  const bounds=new THREE.Box3().setFromObject(model);
  const height=bounds.max.y-bounds.min.y;
  const top=bounds.max.y;
  // Use the upper forehead/skull, excluding the ears and shoulders.
  const skull=new THREE.Box3();
  const v=new THREE.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
      if(v.y>=top-height*.067 && v.y<=top-height*.025)skull.expandByPoint(v);
    }
  });
  if(skull.isEmpty())throw new Error("Cannot measure skull");
  const s=skull.getSize(new THREE.Vector3());
  const c=skull.getCenter(new THREE.Vector3());
  if(s.x<height*.035||s.x>height*.20||s.z<height*.035||s.z>height*.20)throw new Error("Unexpected head dimensions");
  const rx=s.x*.57, rz=s.z*.57;
  const bandY=top-height*.051;
  const crownHeight=top-bandY+height*.014;
  const cap=new THREE.Group();
  cap.name="CDMX.backwardCap.V7";
  cap.position.set(c.x,bandY,c.z);
  const fabric=new THREE.MeshStandardMaterial({color:0x172332,roughness:.94});
  const seam=new THREE.MeshStandardMaterial({color:0x304057,roughness:.94});
  const clasp=new THREE.MeshStandardMaterial({color:0x9ca4ac,metalness:.55,roughness:.42});
  function add(geo,mat,x,y,z,sx=1,sy=1,sz=1){
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
    m.castShadow=true;m.receiveShadow=true;cap.add(m);return m;
  }
  add(new THREE.SphereGeometry(1,32,20,0,Math.PI*2,0,Math.PI/2),fabric,0,0,0,rx,crownHeight,rz);
  add(new THREE.CylinderGeometry(1,1,1,32),fabric,0,-height*.006,0,rx,height*.015,rz);
  // Character faces +Z, so visor extends behind the head towards -Z.
  const visor=add(new THREE.SphereGeometry(1,32,12),fabric,0,-height*.009,-rz*.98,rx*.96,height*.006,rz*1.08);
  visor.rotation.x=-.08;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    const pts=[];
    for(let j=0;j<=9;j++){
      const t=j*Math.PI/18;
      pts.push(new THREE.Vector3(rx*1.006*Math.cos(a)*Math.cos(t),
        crownHeight*1.009*Math.sin(t),rz*1.006*Math.sin(a)*Math.cos(t)));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,height*.00085,5,false),seam,0,0,0);
  }
  add(new THREE.SphereGeometry(height*.0045,12,8),fabric,0,crownHeight,0);
  add(new THREE.BoxGeometry(rx*.87,height*.012,height*.008),seam,0,-height*.005,rz*.99);
  add(new THREE.BoxGeometry(rx*.18,height*.014,height*.010),clasp,rx*.22,-height*.005,rz*1.02);
  holder.add(cap);holder.updateMatrixWorld(true);
  headBone.attach(cap); // Retain world placement while inheriting head animation.
  return cap;
}

// Optional Meshy assets. Activate with ?hero=meshy after exporting all files.
// The current local rig remains the default until the Meshy GLBs are available.
const meshyAssetURL=name=>new URL("../assets/"+name,import.meta.url).href;
// Soften the shading of imported low-poly meshes without moving vertices,
// changing UVs, touching skin weights, or rounding sharp clothing edges.
// V9: bounded rest-mesh rounding. Preserve UVs, bones, skin weights and topology.
const detailedHero=()=>new URLSearchParams(location.search).get("detalle")!=="original";
function refineHeroSilhouette(model){
  if(!detailedHero())return;
  model.updateWorldMatrix(true,true);
  const bounds=new THREE.Box3().setFromObject(model), height=bounds.max.y-bounds.min.y;
  if(!Number.isFinite(height)||height<=0)return;
  const point=new THREE.Vector3(), local=new THREE.Vector3(), diff=new THREE.Vector3();
  model.traverse(mesh=>{
    const g=mesh.geometry,p=g?.getAttribute("position");
    if(!mesh.isSkinnedMesh||!p||p.count>65000||p.count<12||g.morphAttributes.position?.length)return;
    if(/hat|cap|gorra|visor|hair|eyes|teeth|chain/i.test(mesh.name))return;
    const idx=g.index, si=g.getAttribute("skinIndex"), sw=g.getAttribute("skinWeight");
    const localBounds=g.boundingBox||new THREE.Box3().setFromBufferAttribute(p);
    const span=localBounds.getSize(new THREE.Vector3()).length();
    if(!span)return;
    const eps=Math.max(span*1e-6,1e-9), keys=new Map(), ids=new Int32Array(p.count), groups=[];
    const worldScale=mesh.getWorldScale(new THREE.Vector3());
    const maxDelta=height*.004/Math.max(worldScale.x,worldScale.y,worldScale.z,1e-9);
    for(let i=0;i<p.count;i++){
      local.fromBufferAttribute(p,i);
      const key=[local.x,local.y,local.z].map(v=>Math.round(v/eps)).join(",");
      let id=keys.get(key);
      if(id===undefined){id=groups.length;keys.set(key,id);groups.push({p:local.clone(),neighbors:new Set(),mask:0,count:0});}
      ids[i]=id;
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      const y=(point.y-bounds.min.y)/height;
      // Head smoothing fades out before the crown and lower neck.
      let mask=THREE.MathUtils.smoothstep(y,.79,.85)*(1-THREE.MathUtils.smoothstep(y,.92,.965))*.65;
      // Round palms and shoe edges only where the rig identifies those regions.
      if(si&&sw&&mesh.skeleton){
        for(let j=0;j<4;j++){
          const component=["getX","getY","getZ","getW"][j];
          const name=mesh.skeleton.bones[si[component](i)]?.name||"";
          if(/hand|wrist|finger|foot|toe/i.test(name))mask=Math.max(mask,sw[component](i)*.38);
        }
      }
      groups[id].mask+=mask;groups[id].count++;
    }
    const link=(a,b)=>{if(a!==b){groups[a].neighbors.add(b);groups[b].neighbors.add(a);}};
    const count=idx?idx.count:p.count;
    for(let i=0;i+2<count;i+=3){
      const a=ids[idx?idx.getX(i):i],b=ids[idx?idx.getX(i+1):i+1],c=ids[idx?idx.getX(i+2):i+2];
      link(a,b);link(b,c);link(c,a);
    }
    const adjusted=groups.map(q=>{
      if(q.neighbors.size<3||q.neighbors.size>32||q.mask<.05)return q.p;
      diff.set(0,0,0);
      for(const n of q.neighbors)diff.add(groups[n].p);
      diff.multiplyScalar(1/q.neighbors.size).sub(q.p).multiplyScalar(.24*q.mask/q.count);
      if(diff.length()>maxDelta)diff.setLength(maxDelta);
      return q.p.clone().add(diff);
    });
    const copy=g.clone(), pos=copy.getAttribute("position");
    for(let i=0;i<p.count;i++){const v=adjusted[ids[i]];pos.setXYZ(i,v.x,v.y,v.z);}
    pos.needsUpdate=true;copy.computeVertexNormals();copy.computeBoundingBox();copy.computeBoundingSphere();
    mesh.geometry=copy;
  });
}
// Local, subtle material grain: no extra texture download or render pass.
// Shader coordinates are attached to the rest mesh so grain follows animation.
function applyHeroSurfaceDetail(model){
  if(!detailedHero())return 0;
  model.updateWorldMatrix(true,true);
  const bounds=new THREE.Box3().setFromObject(model);
  const h=bounds.max.y-bounds.min.y;
  if(!Number.isFinite(h)||h<=0)return 0;
  const center=bounds.getCenter(new THREE.Vector3()),v=new THREE.Vector3();
  let changed=0;
  model.traverse(mesh=>{
    const geo=mesh.geometry,p=geo?.getAttribute("position");
    if(!mesh.isSkinnedMesh||!p||p.count>150000)return;
    const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    if(!materials.some(m=>m?.isMeshStandardMaterial&&!m.transparent))return;
    const coords=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      coords.set([(v.x-center.x)/h,(v.y-bounds.min.y)/h,(v.z-center.z)/h],i*3);
    }
    mesh.geometry=geo.clone();
    mesh.geometry.setAttribute("cdmxDetailCoord",new THREE.BufferAttribute(coords,3));
    const next=materials.map(mat=>{
      if(!mat?.isMeshStandardMaterial||mat.transparent)return mat;
      const previous=mat.onBeforeCompile, key=mat.customProgramCacheKey();
      const copy=mat.clone();
      const namedFabric=/shirt|cloth|fabric|denim|pants|jeans|camisa|ropa/i.test(mat.name||"")?1:0;
      const namedSkin=/skin|piel|flesh/i.test(mat.name||"")?1:0;
      copy.onBeforeCompile=function(shader,render){
        previous.call(this,shader,render);
        shader.vertexShader="attribute vec3 cdmxDetailCoord; varying vec3 vCdmxDetail;\n"+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvCdmxDetail=cdmxDetailCoord;");
        shader.fragmentShader="varying vec3 vCdmxDetail;\n"+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
          vec3 cdmxD=vCdmxDetail;
          float cdmxY=cdmxD.y;
          float cdmxSkin=smoothstep(.012,.09,diffuseColor.r-diffuseColor.b)*smoothstep(.0,.045,diffuseColor.r-diffuseColor.g);
          cdmxSkin=max(cdmxSkin,${namedSkin}.0);
          float cdmxBody=smoothstep(.09,.16,cdmxY)*(1.0-smoothstep(.74,.80,cdmxY));
          float cdmxCloth=max(cdmxBody*(1.0-cdmxSkin),${namedFabric}.0*(1.0-cdmxSkin));
          float cdmxFreq=1.0-smoothstep(.9,2.1,length(fwidth(cdmxD*320.0)));
          float cdmxWeave=sin((cdmxD.x+cdmxD.z)*2010.0)*sin(cdmxY*2010.0)*cdmxFreq;
          float cdmxFold=sin(cdmxY*77.0+sin(cdmxD.x*34.0)*1.8+cdmxD.z*12.0);
          float cdmxShoe=(1.0-smoothstep(.07,.115,cdmxY))*(1.0-cdmxSkin);
          float cdmxSoleD=(cdmxY-.022)/.0035;
          float cdmxSole=exp(-cdmxSoleD*cdmxSoleD)*cdmxShoe;
          diffuseColor.rgb*=1.0+cdmxCloth*(.018*cdmxWeave+.018*cdmxFold)-.045*cdmxSole;
        `);
      };
      copy.customProgramCacheKey=()=>key+"|cdmx-detail-v9-"+namedFabric+"-"+namedSkin;
      copy.needsUpdate=true;return copy;
    });
    mesh.material=Array.isArray(mesh.material)?next:next[0];changed++;
  });
  return changed;
}
function polishImportedHero(model){
  const cache=new Map();
  const materialCache=new Map();
  model.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.geometry)return;
    const geometry=mesh.geometry;
    const p=geometry.getAttribute("position"), n=geometry.getAttribute("normal");
    if(!p || !n || p.count!==n.count || p.count>150000)return;
    if(!cache.has(geometry)){
      const bounds=geometry.boundingBox || new THREE.Box3().setFromBufferAttribute(p);
      const size=bounds.getSize(new THREE.Vector3()).length();
      const epsilon=Math.max(size*1e-6,1e-8);
      const buckets=new Map(), original=new Float32Array(n.count*3);
      for(let i=0;i<n.count;i++){
        const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v/epsilon)).join(",");
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(i);
        original.set([n.getX(i),n.getY(i),n.getZ(i)],i*3);
      }
      const result=original.slice();
      // Adjacent normals differing by more than 45 degrees stay distinct.
      const cutoff=Math.cos(Math.PI*52/180);
      const base=new THREE.Vector3(), neighbor=new THREE.Vector3(), sum=new THREE.Vector3();
      for(const ids of buckets.values()){
        if(ids.length<2 || ids.length>32)continue;
        for(const i of ids){
          base.fromArray(original,i*3).normalize();
          sum.copy(base);
          for(const j of ids){
            if(i===j)continue;
            neighbor.fromArray(original,j*3).normalize();
            if(base.dot(neighbor)>=cutoff)sum.add(neighbor);
          }
          if(sum.lengthSq()>1e-10)base.lerp(sum.normalize(),.75).normalize().toArray(result,i*3);
        }
      }
      const polished=geometry.clone();
      polished.setAttribute("normal",new THREE.BufferAttribute(result,3));
      cache.set(geometry,polished);
    }
    mesh.geometry=cache.get(geometry);
    const polishMaterial=material=>{
      if(!material || !material.isMeshStandardMaterial)return material;
      if(!materialCache.has(material)){
        const copy=material.clone();
        copy.flatShading=false;
        if(copy.map)copy.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
        copy.roughness=THREE.MathUtils.clamp(copy.roughness,.46,1);
        copy.needsUpdate=true;
        materialCache.set(material,copy);
      }
      return materialCache.get(material);
    };
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(polishMaterial):polishMaterial(mesh.material);
  });
}
// Non-destructive proportions for an imported cartoon character. Keep the
// original skin, bind pose, clothing and animation clips in the saved GLB.
// Optional original streetwear accessories, fitted to the imported rig.
function fitUrbanAccessories(model,holder){
  if(new URLSearchParams(location.search).get("estilo")==="original")return 0;
  holder.updateWorldMatrix(true,true);
  const box=new THREE.Box3().setFromObject(model);
  const h=box.max.y-box.min.y;
  if(!Number.isFinite(h)||h<.01)return 0;
  const center=box.getCenter(new THREE.Vector3());
  const normalizeName=o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,"");
  const bones=[];
  model.traverse(o=>{if(o.isBone)bones.push(o);});
  const neck=bones.find(o=>/(neck|neck01|neckjoint)$/.test(normalizeName(o)));
  const chest=bones.find(o=>/(upperchest|chest|spine2|spine02|spine03)$/.test(normalizeName(o)));
  const metal=new THREE.MeshStandardMaterial({color:0xc5c8ce,metalness:.65,roughness:.32});
  const darkMetal=new THREE.MeshStandardMaterial({color:0x7a8592,metalness:.5,roughness:.45});
  let count=0;
  // Gather actual rest-pose surface vertices rather than guessing body width.
  const points=[], v=new THREE.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return;
    const n=o.geometry.attributes.position.count;
    for(let i=0;i<n;i+=Math.max(1,Math.ceil(n/120000))){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
      if(Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z))points.push(v.clone());
    }
  });
  if(neck && chest){
    const p=neck.getWorldPosition(new THREE.Vector3());
    const level=(p.y-box.min.y)/h;
    if(level>.65&&level<.94){
      const collar=points.filter(q=>Math.abs(q.y-p.y)<h*.025&&Math.abs(q.x-p.x)<h*.105);
      const front=points.filter(q=>Math.abs(q.y-(p.y-h*.082))<h*.028&&Math.abs(q.x-p.x)<h*.045);
      if(collar.length>=6&&front.length>=6){
        const cb=new THREE.Box3().setFromPoints(collar);
        const size=cb.getSize(new THREE.Vector3());
        if(size.x>h*.025&&size.x<h*.21&&size.z>h*.018&&size.z<h*.22){
          const c=cb.getCenter(new THREE.Vector3());
          const rx=size.x*.55+h*.006,rz=size.z*.55+h*.006;
          const frontZ=Math.max(...front.map(q=>q.z))+h*.012;
          const chain=new THREE.Group();chain.name="CDMX.urban.chain";
          const path=new THREE.CatmullRomCurve3([
            new THREE.Vector3(c.x-rx,c.y,c.z),
            new THREE.Vector3(c.x-rx*.7,p.y-h*.032,frontZ),
            new THREE.Vector3(p.x,p.y-h*.082,frontZ),
            new THREE.Vector3(c.x+rx*.7,p.y-h*.032,frontZ),
            new THREE.Vector3(c.x+rx,c.y,c.z),
            new THREE.Vector3(c.x,c.y,c.z-rz)
          ],true);
          const necklace=new THREE.Mesh(new THREE.TubeGeometry(path,48,h*.0024,6,true),metal);
          chain.add(necklace);
          const pendant=new THREE.Mesh(new THREE.BoxGeometry(h*.020,h*.027,h*.005),metal);
          pendant.position.set(p.x,p.y-h*.095,frontZ+h*.003);
          chain.add(pendant);
          holder.add(chain);holder.updateWorldMatrix(true,true);chest.attach(chain);count++;
        }
      }
    }
  }
  // A narrow bracelet follows a detected wrist, using the forearm axis.
  const wrist=bones.find(o=>/(righthand|rightwrist|handr|wristr|rhand|rwrist)$/.test(normalizeName(o)));
  if(wrist && wrist.parent?.isBone){
    const p=wrist.getWorldPosition(new THREE.Vector3());
    const axis=wrist.parent.getWorldPosition(new THREE.Vector3()).sub(p);
    if(axis.length()>h*.04 && axis.length()<h*.28){
      axis.normalize();
      const c=p.clone().addScaledVector(axis,h*.018);
      const radii=[];
      for(const q of points){
        v.copy(q).sub(c);
        const along=v.dot(axis);
        if(Math.abs(along)>h*.009)continue;
        const radius=v.addScaledVector(axis,-along).length();
        if(radius<h*.042)radii.push(radius);
      }
      if(radii.length>=6){
        radii.sort((a,b)=>a-b);
        const radius=radii[Math.floor((radii.length-1)*.95)]+h*.002;
        if(radius>h*.009&&radius<h*.039){
          const bracelet=new THREE.Mesh(new THREE.TorusGeometry(radius,h*.003,7,28),darkMetal);
          bracelet.name="CDMX.urban.bracelet";
          bracelet.position.copy(c);
          bracelet.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis);
          holder.add(bracelet);holder.updateWorldMatrix(true,true);wrist.parent.attach(bracelet);count++;
        }
      }
    }
  }
  return count;
}
// Reversible blackwork applied in rest-pose coordinates. No external art,
 // no changes to the saved GLB, no decals floating above animated skin.
function prepareUrbanTattoo(model){
  model.updateWorldMatrix(true,true);
  const boneList=[];
  model.traverse(o=>{if(o.isBone)boneList.push(o);});
  const clean=n=>n.toLowerCase().replace(/[^a-z0-9]/g,"");
  const wrist=boneList.find(o=>/(righthand|rightwrist|handr|wristr|rhand|rwrist)$/.test(clean(o.name)));
  if(!wrist||!wrist.parent?.isBone)return null;
  let elbow=wrist.parent;
  while(elbow.parent?.isBone&&/twist|roll/i.test(elbow.name))elbow=elbow.parent;
  if(!/forearm|lowerarm|elbow/i.test(elbow.name))return null;
  const start=elbow.getWorldPosition(new THREE.Vector3());
  const end=wrist.getWorldPosition(new THREE.Vector3());
  const axis=end.clone().sub(start), length=axis.length();
  const height=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  if(length<height*.06||length>height*.25)return null;
  axis.normalize();
  const side=new THREE.Vector3(0,0,1).cross(axis);
  if(side.lengthSq()<.01)side.set(1,0,0).cross(axis);
  side.normalize();
  const canvas=document.createElement("canvas");
  canvas.width=256;canvas.height=512;
  const g=canvas.getContext("2d");
  g.clearRect(0,0,256,512);
  g.strokeStyle="rgba(35,24,24,.86)";g.lineWidth=5;
  g.lineCap="round";g.lineJoin="round";
  // Original ornamental design, centered to leave soft margins.
  for(let i=0;i<5;i++){
    const y=86+i*84;
    g.beginPath();g.moveTo(128,y-39);
    g.bezierCurveTo(40,y-12,40,y+16,128,y+39);
    g.bezierCurveTo(216,y+16,216,y-12,128,y-39);g.stroke();
    g.beginPath();g.moveTo(128,y-36);g.lineTo(128,y+36);
    for(const a of [-1,1]){
      for(let j=-1;j<=1;j++){
        g.moveTo(128,y+j*14);g.lineTo(128+a*31,y+j*14-12);
      }
    }
    g.stroke();
    g.beginPath();g.arc(128,y,10,0,Math.PI*2);g.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const enabled={value:tattooPreference?1:0};
  const world=new THREE.Vector3(), rel=new THREE.Vector3();
  const affected=new Set();
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||!mesh.geometry)return;
    const geometry=mesh.geometry;
    const pos=geometry.getAttribute("position"),indices=geometry.getAttribute("skinIndex"),weights=geometry.getAttribute("skinWeight");
    if(!pos||!indices||!weights||!mesh.skeleton)return;
    const coords=new Float32Array(pos.count*3);
    let hit=0;
    for(let i=0;i<pos.count;i++){
      let w=0;
      for(let j=0;j<4;j++){
        const component=["getX","getY","getZ","getW"][j];
        const b=mesh.skeleton.bones[indices[component](i)];
        if(b===elbow||b===wrist|| (b?.parent===elbow&&/twist|roll/i.test(b.name)))w+=weights[component](i);
      }
      mesh.getVertexPosition(i,world).applyMatrix4(mesh.matrixWorld);
      rel.copy(world).sub(start);
      const t=rel.dot(axis)/length;
      const u=.5+rel.dot(side)/(length*.62);
      const mask=THREE.MathUtils.smoothstep(w,.25,.75)*THREE.MathUtils.smoothstep(t,.06,.20)*(1-THREE.MathUtils.smoothstep(t,.79,.94));
      coords.set([u,t,mask],i*3);
      if(mask>.1)hit++;
    }
    if(hit<8)return;
    const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    let changed=false;
    const next=materials.map(mat=>{
      if(!mat?.isMeshStandardMaterial||mat.transparent)return mat;
      if(/shirt|sleeve|cloth|fabric|jacket|glove|ropa|camisa/i.test(mat.name||""))return mat;
      const copy=mat.clone();
      const namedSkin=/skin|body|piel|flesh/i.test(mat.name||"");
      copy.onBeforeCompile=shader=>{
        shader.uniforms.cdmxTattooMap={value:texture};
        shader.uniforms.cdmxTattooEnabled=enabled;
        shader.vertexShader="attribute vec3 cdmxTattooCoord; varying vec3 vCdmxTattoo;\n"+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvCdmxTattoo=cdmxTattooCoord;");
        shader.fragmentShader="uniform sampler2D cdmxTattooMap; uniform float cdmxTattooEnabled; varying vec3 vCdmxTattoo;\n"+shader.fragmentShader;
        const skinMask=namedSkin?"1.0":"smoothstep(0.01,0.09,diffuseColor.r-diffuseColor.b)*smoothstep(0.0,0.05,diffuseColor.r-diffuseColor.g)*smoothstep(0.045,0.10,diffuseColor.r)";
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
          vec4 ink=texture2D(cdmxTattooMap,clamp(vCdmxTattoo.xy,0.0,1.0));
          float skinMask=${skinMask};
          float edge=smoothstep(0.0,0.09,vCdmxTattoo.x)*(1.0-smoothstep(0.91,1.0,vCdmxTattoo.x));
          float opacity=ink.a*clamp(vCdmxTattoo.z,0.0,1.0)*skinMask*edge*cdmxTattooEnabled*0.75;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.022,0.015,0.013),opacity);
        `);
      };
      copy.customProgramCacheKey=()=>"cdmx-tattoo-v1-"+Number(namedSkin);
      changed=true;affected.add(copy);return copy;
    });
    if(!changed)return;
    mesh.geometry=geometry.clone();
    mesh.geometry.setAttribute("cdmxTattooCoord",new THREE.BufferAttribute(coords,3));
    mesh.material=Array.isArray(mesh.material)?next:next[0];
  });
  if(!affected.size){texture.dispose();return null;}
  return {enabled,texture};
}
function prepareHeroProportions(model,holder){
  if(new URLSearchParams(location.search).get("proporciones")==="original")return null;
  model.updateWorldMatrix(true,true);
  const box=new THREE.Box3().setFromObject(model);
  const height=box.max.y-box.min.y;
  if(!Number.isFinite(height)||height<.01)return null;
  const candidates=[];
  model.traverse(o=>{
    if(!o.isBone)return;
    const name=o.name.toLowerCase().replace(/[^a-z0-9]/g,"");
    if(!/(?:head|headjoint|head01|headjnt)$/.test(name)||/end|top|tip|nub/.test(name))return;
    const y=(o.getWorldPosition(new THREE.Vector3()).y-box.min.y)/height;
    if(y>.70&&y<.96)candidates.push({bone:o,y});
  });
  if(candidates.length!==1)return null;
  const {bone,y}=candidates[0];
  // Only adjust if the head is comparatively oversized; never enlarge it.
  const headFraction=1-y;
  if(headFraction<.155)return null;
  const factor=THREE.MathUtils.clamp(.155/headFraction,.79,1);
  const restScale=bone.scale.clone();
  // Mild narrowing of the whole silhouette retains limb relationships.
  holder.scale.set(detailedHero() ? .94 : .96,1,detailedHero() ? .97 : .98);
  return {bone,restScale,factor};
}
function applyHeroProportions(profile){
  if(profile)profile.bone.scale.copy(profile.restScale).multiplyScalar(profile.factor);
}
async function loadHeroModel(useMeshy=new URLSearchParams(location.search).get("hero")==="meshy", localBuffer=null){
  try {
    const loader=new GLTFLoader();
    const gltf=localBuffer ? await loader.parseAsync(localBuffer,"") : await loader.loadAsync(useMeshy?meshyAssetURL("hero-meshy.glb"):heroAssetURL);
    if(useMeshy && !localBuffer){
      // Meshy can export animations in separate GLBs sharing the same skeleton.
      for(const [name,pattern] of [["walk",/walk/i],["run",/run|jog/i]]){
        if(gltf.animations.some(clip=>pattern.test(clip.name)))continue;
        const asset=await loader.loadAsync(meshyAssetURL("hero-meshy-"+name+".glb"));
        const source=asset.animations.find(clip=>pattern.test(clip.name))||asset.animations[0];
        if(!source)throw new Error("Meshy "+name+" animation missing");
        const clip=source.clone();
        clip.name=name;
        gltf.animations.push(clip);
      }
    }
    const model=gltf.scene;
    model.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(model);
    const size=box.getSize(new THREE.Vector3());
    if(!Number.isFinite(size.y)||size.y<.01)throw new Error("Invalid hero mesh");
    let rigged=false;
    model.traverse(o=>{if(o.isSkinnedMesh)rigged=true;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
    if(!rigged)throw new Error("Hero lacks a skinned mesh");
    // The original GLB remains intact in local storage.
    try{if(localBuffer||useMeshy)refineHeroSilhouette(model);}catch(error){console.warn("CDMX: optional rounding skipped",error);}
    try{polishImportedHero(model);}catch(error){console.warn("CDMX: optional visual polish skipped",error);}
    const holder=new THREE.Group();
    holder.name="hero.V6";
    const scale=2.60/size.y;
    model.scale.multiplyScalar(scale);
    const center=box.getCenter(new THREE.Vector3());
    model.position.add(new THREE.Vector3(-center.x*scale,-box.min.y*scale,-center.z*scale));
    holder.add(model);
    let capReady=false, nextCap=null;
    // Never automatically overlay headwear on a user model. If named
    // headwear exists, preserve it. Baked-in headwear may be undetectable.
    if(!localBuffer&&!useMeshy){
      try{nextCap=fitBackwardCap(holder,model);capReady=true;}
      catch(error){console.warn("CDMX: base cap skipped",error);}
    }
    // Apply proportions only to user-imported or Meshy models. The original
    // built-in character already has its own human anatomy proportions.
    let urbanAccessories=0;
    if(localBuffer||useMeshy){
      try{urbanAccessories=fitUrbanAccessories(model,holder);}
      catch(error){console.warn("CDMX: optional urban accessories skipped",error);}
    }
    let nextProportions=null;
    if(localBuffer||useMeshy){
      try{nextProportions=prepareHeroProportions(model,holder);}
      catch(error){console.warn("CDMX: optional anatomy adjustment skipped",error);}
    }
    if((localBuffer||useMeshy)&&!hasNamedHeadwear(model)){
      try{
        nextCap=fitBackwardCap(holder,model);
        nextCap.visible=capPreference;
      }catch(error){console.warn("CDMX: imported cap fitting skipped",error);}
    }
    let nextTattoo=null;
    if(localBuffer||useMeshy){
      try{nextTattoo=prepareUrbanTattoo(model);}
      catch(error){console.warn("CDMX: optional tattoo skipped",error);}
    }
    let surfaceDetail=0;
    if(localBuffer||useMeshy){try{surfaceDetail=applyHeroSurfaceDetail(model);}catch(error){console.warn("CDMX: optional fabric detail skipped",error);}}
    const mixer=new THREE.AnimationMixer(model);
    const clipFor=pattern=>gltf.animations.find(a=>pattern.test(a.name));
    const walk=clipFor(/^walk$/i)||clipFor(/walk/i),run=clipFor(/^run$/i)||clipFor(/run|jog/i),idle=clipFor(/^idle$/i)||clipFor(/idle|stand|breath/i);
    if(!walk||!run)throw new Error("Walk/run clips unavailable");
    // Keep root translation in place; the joystick owns world movement.
    const inPlace=clip=>{
      const copy=clip.clone();
      for(const track of copy.tracks){
        if(/(?:hips|pelvis|root).*\.position$/i.test(track.name)&&track.getValueSize()===3){
          const x=track.values[0],z=track.values[2];
          for(let i=0;i<track.values.length;i+=3){track.values[i]=x;track.values[i+2]=z;}
        }
      }
      return copy;
    };
    const idleClip=idle?inPlace(idle):inPlace(walk);
    const jumpSource=clipFor(/^jump$/i)||clipFor(/jump|leap/i);
    const jumpClip=jumpSource?inPlace(jumpSource):null;
    if(jumpClip){
      for(const track of jumpClip.tracks){
        if(/(?:hips|pelvis|root).*\.position$/i.test(track.name)&&track.getValueSize()===3){
          const y=track.values[1];for(let i=1;i<track.values.length;i+=3)track.values[i]=y;
        }
      }
    }
    const nextJumpRig=prepareJumpRig(model);
    heroActions={idle:mixer.clipAction(idleClip),walk:mixer.clipAction(inPlace(walk)),run:mixer.clipAction(inPlace(run))};
    if(jumpClip)heroActions.jump=mixer.clipAction(jumpClip);
    // Keep all three clips active. Blend by actual movement speed instead of
    // restarting an animation each time the joystick crosses a threshold.
    heroWeights={idle:1,walk:0,run:0,jump:0};
    for(const [name,action] of Object.entries(heroActions)){
      action.setLoop(name==="jump"?THREE.LoopOnce:THREE.LoopRepeat,name==="jump"?1:Infinity);
      action.setEffectiveWeight(heroWeights[name]);
      action.play();
      if(name==="jump"){action.clampWhenFinished=true;action.paused=true;}
    }
    if(!idle){heroActions.idle.time=idleClip.duration*.24;heroActions.idle.paused=true;}
    if(heroMixer){
      heroMixer.stopAllAction();
      if(heroModel){
        const oldModel=heroModel.children[0];
        if(oldModel)heroMixer.uncacheRoot(oldModel);
        player.remove(heroModel);
      }
    }
    player.add(holder);
    for(const o of oldCharacterParts)o.visible=false;
    breathingRig=localBuffer||useMeshy?null:["Spine01","Head"].map(name=>model.getObjectByName(name)).filter(Boolean).map(node=>({node,rest:node.quaternion.clone()}));
    heroModel=holder;heroMixer=mixer;heroProportions=nextProportions;
    heroJumpRig=nextJumpRig;heroJumpPoseWeight=0;
    heroCap=nextCap;
    if(heroTattoo)heroTattoo.texture.dispose();
    heroTattoo=nextTattoo;
    syncCapButton();
    syncTattooButton();
    applyHeroProportions(heroProportions);
    heroState=localBuffer?"Protagonista importado · GLB":useMeshy?"Modelo Meshy · Protagonista":capReady?"Modelo V7 · Gorra urbana":"Modelo V6 · Base humana";
    if(heroProportions)heroState+=" · Anatomía";
    if(urbanAccessories)heroState+=" · Urbano";
    if(surfaceDetail)heroState+=" · Detalle V9";
    console.info("CDMX V6: imported rig ready",gltf.animations.map(a=>a.name),heroProportions?"anatomy adjusted":"original proportions");
    return true;
  }catch(error){
    if(localBuffer){console.warn("CDMX: local import failed",error);return false;}
    if(useMeshy){
      console.warn("CDMX Meshy: export unavailable or incompatible; using local rig",error);
      return loadHeroModel(false);
    }
    heroState="Error V6: "+String(error.message||error).slice(0,100);
    console.warn("CDMX V6: keeping safe fallback",error);
  }
}
let breathingRig=null;
function updateHeroAnimation(delta, movementSpeed){
  if(breathingRig)for(const part of breathingRig)part.node.quaternion.copy(part.rest);
  if(!heroMixer)return;
  // Actual horizontal speed keeps legs moving through acceleration and braking.
  restoreJumpRig();
  const moving=THREE.MathUtils.smoothstep(movementSpeed,.045,.48);
  const running=THREE.MathUtils.smoothstep(movementSpeed,2.25,3.85);
  const airWeight=jump.airborne?1:0;
  const jumpWeight=heroActions.jump?airWeight:0;
  const motion=moving*(1-airWeight*.82);
  const targets={idle:(1-motion)*(1-jumpWeight),walk:motion*(1-running)*(1-jumpWeight),run:motion*running*(1-jumpWeight),jump:jumpWeight};
  const alpha=1-Math.exp(-(jump.airborne?18:10)*delta);
  for(const name of Object.keys(heroActions)){
    heroWeights[name]=THREE.MathUtils.lerp(heroWeights[name],targets[name],alpha);
    heroActions[name].setEffectiveWeight(heroWeights[name]);
  }
  if(heroActions.jump){
    const t=THREE.MathUtils.clamp(jump.elapsed/JUMP_DURATION,0,1);
    heroActions.jump.time=t*heroActions.jump.getClip().duration*.999;
  }
  const walk=heroActions.walk, run=heroActions.run;
  const walkDuration=walk.getClip().duration, runDuration=run.getClip().duration;
  // Keep normalized gait phase aligned during a walk/run blend.
  // Original asset clips are assumed to start on comparable footfalls.
  if(walkDuration>0 && runDuration>0){
    const phase=(walk.time/walkDuration)%1;
    run.time=phase*runDuration;
    const walkRate=THREE.MathUtils.clamp(movementSpeed/2.2,.30,1.50);
    const runRate=THREE.MathUtils.clamp(movementSpeed/4.5,.50,1.75);
    const cyclesPerSecond=THREE.MathUtils.lerp(walkRate/walkDuration,runRate/runDuration,running);
    walk.setEffectiveTimeScale(cyclesPerSecond*walkDuration);
    run.setEffectiveTimeScale(cyclesPerSecond*runDuration);
  }
  // Restore the original scale before the mixer and apply the correction
  // once per frame so the adjustment cannot accumulate over time.
  if(heroProportions)heroProportions.bone.scale.copy(heroProportions.restScale);
  heroMixer.update(delta);
  if(breathingRig)for(const part of breathingRig){
    part.rest.copy(part.node.quaternion);
    const idle=(1-moving)*(1-airWeight);
    if(part.node.name==="Head")part.node.rotateY(.09*idle*Math.sin(idleTime*.87)*Math.sin(idleTime*.42));
    else part.node.rotateX(.015*idle*Math.sin(idleTime*1.75));
  }
  if(!heroActions.jump)applyJumpRig(delta);
  if(heroProportions){
    // Preserve any scale track authored in the original clip.
    heroProportions.bone.scale.multiplyScalar(heroProportions.factor);
  }
}
// Import a user-owned GLB directly from Files. Never upload it to a server.
const baseHeroReady=loadHeroModel();
baseHeroReady.then(async ok=>{
  if(!ok)return;
  let source=heroModel,clip=heroActions.walk.getClip();
  if(heroState.includes("Meshy")){
    const gltf=await new GLTFLoader().loadAsync(heroAssetURL);
    const box=new THREE.Box3().setFromObject(gltf.scene);
    gltf.scene.scale.multiplyScalar(2.6/(box.max.y-box.min.y));
    source=new THREE.Group();source.add(gltf.scene);clip=gltf.animations.find(a=>/walk/i.test(a.name));
  }
  residents=makePeople(source,clip,contact);
  if(realWorld)populate(realWorld);
}).catch(e=>console.warn("Peatones",e));
function heroStorage(mode, operation){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("cdmx-local-assets",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("models");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction("models",mode);
      const request=operation(tx.objectStore("models"));
      tx.oncomplete=()=>{db.close();resolve(request.result);};
      tx.onerror=()=>{db.close();reject(tx.error);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
const heroPicker=document.createElement("input");
heroPicker.type="file";heroPicker.accept=".glb,model/gltf-binary";heroPicker.hidden=true;
const heroButton=document.createElement("button");
heroButton.id="import-hero";heroButton.type="button";heroButton.textContent="Importar personaje";
Object.assign(heroButton.style,{position:"absolute",top:"calc(env(safe-area-inset-top, 0px) + 12px)",right:"calc(env(safe-area-inset-right, 0px) + 12px)",zIndex:"50",padding:"10px 12px",background:"#182331",color:"#fff",border:"1px solid #aab8c9",borderRadius:"10px",font:"600 12px system-ui",touchAction:"manipulation"});
heroButton.addEventListener("pointerdown",e=>e.stopPropagation());
heroButton.addEventListener("click",()=>heroPicker.click());
root.append(heroPicker,heroButton);
capButton=document.createElement("button");
capButton.id="toggle-hero-cap";capButton.type="button";capButton.hidden=true;
Object.assign(capButton.style,{position:"absolute",top:"calc(env(safe-area-inset-top, 0px) + 52px)",right:"calc(env(safe-area-inset-right, 0px) + 12px)",zIndex:"50",padding:"8px 12px",background:"#182331",color:"#fff",border:"1px solid #aab8c9",borderRadius:"10px",font:"600 12px system-ui",touchAction:"manipulation"});
capButton.addEventListener("pointerdown",e=>e.stopPropagation());
capButton.addEventListener("click",()=>{
  if(!heroCap)return;
  heroCap.visible=!heroCap.visible;
  capPreference=heroCap.visible;
  try{localStorage.setItem("cdmx-backward-cap",capPreference?"1":"0");}catch(error){}
  syncCapButton();
});
root.append(capButton);
syncCapButton();
tattooButton=document.createElement("button");
tattooButton.id="toggle-hero-tattoo";tattooButton.type="button";tattooButton.hidden=true;
Object.assign(tattooButton.style,{position:"absolute",top:"calc(env(safe-area-inset-top, 0px) + 90px)",right:"calc(env(safe-area-inset-right, 0px) + 12px)",zIndex:"50",padding:"8px 12px",background:"#182331",color:"#fff",border:"1px solid #aab8c9",borderRadius:"10px",font:"600 12px system-ui",touchAction:"manipulation"});
tattooButton.addEventListener("pointerdown",e=>e.stopPropagation());
tattooButton.addEventListener("click",()=>{
  if(!heroTattoo)return;
  tattooPreference=!tattooPreference;
  heroTattoo.enabled.value=tattooPreference?1:0;
  try{localStorage.setItem("cdmx-tattoo",tattooPreference?"1":"0");}catch(error){}
  syncTattooButton();
});
root.append(tattooButton);
syncTattooButton();
async function restoreLocalHero(){
  try{
    const saved=await heroStorage("readonly",store=>store.get("hero"));
    if(saved instanceof ArrayBuffer && await loadHeroModel(false,saved))heroButton.textContent="Cambiar personaje";
  }catch(error){console.info("CDMX: local storage unavailable",error);}
}
const localHeroReady=baseHeroReady.then(restoreLocalHero);
heroPicker.addEventListener("change",async()=>{
  const file=heroPicker.files?.[0];
  if(!file)return;
  heroButton.disabled=true;heroButton.textContent="Importando…";
  try{
    await localHeroReady;
    if(file.size>30*1024*1024)throw new Error("El archivo supera 30 MB");
    const bytes=await file.arrayBuffer();
    if(bytes.byteLength<12||new DataView(bytes).getUint32(0,true)!==0x46546c67)throw new Error("Selecciona un archivo GLB válido");
    if(!await loadHeroModel(false,bytes))throw new Error("El modelo necesita esqueleto y animaciones de caminar y correr");
    try{await heroStorage("readwrite",store=>store.put(bytes,"hero"));}catch(error){console.info("CDMX: could not persist hero",error);}
    heroButton.textContent="Cambiar personaje";
  }catch(error){
    heroButton.textContent="Importar personaje";
    alert("No se pudo importar: "+error.message);
  }finally{heroPicker.value="";heroButton.disabled=false;}
});

let walkTime = 0;
let idleTime = 0;

const joystick = document.querySelector("#joystick");
const stick = document.querySelector("#stick");
const lookButton = document.querySelector("#look");
const jumpButton=document.createElement("button");
jumpButton.id="jump";jumpButton.type="button";jumpButton.textContent="Saltar";
jumpButton.setAttribute("aria-label","Saltar");
Object.assign(jumpButton.style,{position:"absolute",right:"max(24px, calc(env(safe-area-inset-right) + 14px))",bottom:"66px",width:"64px",height:"64px",border:"1px solid #ffffffaa",borderRadius:"50%",color:"white",background:"#101820bb",font:"700 12px system-ui",pointerEvents:"auto",touchAction:"none"});
document.querySelector("#controls").append(jumpButton);
jumpButton.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();requestJump();});
jumpButton.addEventListener("click",e=>{if(e.detail===0)requestJump();});
addEventListener("keydown",e=>{if(e.code==="Space"&&!e.repeat&&e.target?.tagName!=="BUTTON"){e.preventDefault();requestJump();}});
const hint=document.querySelector("#hint");if(hint)hint.textContent="Joystick: caminar/correr · Arrastra: mirar · Saltar";
const hud=document.querySelector("#hud");if(hud)hud.style.maxWidth="calc(100% - 154px)";
const status = document.querySelector("#status");
let sprintEnabled=false;
const sprintButton=document.createElement("button");
sprintButton.id="sprint";sprintButton.type="button";sprintButton.textContent="Sprint";
Object.assign(sprintButton.style,{position:"absolute",right:"max(100px, calc(env(safe-area-inset-right) + 90px))",bottom:"0px",width:"68px",height:"54px",border:"1px solid #ffffffaa",borderRadius:"27px",color:"white",background:"#101820bb",font:"700 12px system-ui",pointerEvents:"auto",touchAction:"manipulation"});
document.querySelector("#controls").append(sprintButton);
function setSprint(on){sprintEnabled=on;sprintButton.textContent=on?"Sprint ON":"Sprint";sprintButton.style.background=on?"#946717e8":"#101820bb";sprintButton.setAttribute("aria-pressed",String(on));}
setSprint(false);
sprintButton.addEventListener("pointerdown",e=>e.stopPropagation());
sprintButton.addEventListener("click",()=>setSprint(!sprintEnabled));
const mapButton=document.createElement("button");
mapButton.id="city-map";mapButton.type="button";mapButton.textContent="Mapa";
Object.assign(mapButton.style,{position:"absolute",left:"max(16px, env(safe-area-inset-left))",top:"calc(max(10px, env(safe-area-inset-top)) + 54px)",zIndex:"4",padding:"8px 13px",border:"1px solid #ffffffaa",borderRadius:"8px",color:"white",background:"#101820bb",font:"700 12px system-ui",touchAction:"manipulation"});
root.append(mapButton);
mapButton.addEventListener("pointerdown",e=>e.stopPropagation());
const panel=document.createElement("section");panel.id="city-map-panel";
Object.assign(panel.style,{position:"absolute",inset:"0",zIndex:"100",background:"#101820f5",color:"#f3f3ef",padding:"max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))",display:"none",overflow:"auto",touchAction:"pan-y"});
panel.addEventListener("pointerdown",e=>e.stopPropagation());
root.append(panel);
const header=document.createElement("div");Object.assign(header.style,{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"8px"});
const title=document.createElement("strong");title.textContent="CDMX · Tepito / Cuauhtémoc";
const close=document.createElement("button");close.textContent="Cerrar ×";
Object.assign(close.style,{background:"#354553",color:"white",border:0,borderRadius:"6px",padding:"8px 12px"});
header.append(title,close);panel.append(header);
const body=document.createElement("div");Object.assign(body.style,{display:"flex",flexWrap:"wrap",alignItems:"flex-start",gap:"12px"});panel.append(body);
const mapCanvas=document.createElement("canvas");mapCanvas.width=320;mapCanvas.height=320;
Object.assign(mapCanvas.style,{width:"min(100%, 40vh, 300px)",height:"auto",border:"1px solid #536772",borderRadius:"8px"});body.append(mapCanvas);
const choices=document.createElement("div");Object.assign(choices.style,{flex:"1 1 170px",minWidth:"0"});body.append(choices);
const sub=document.createElement("div");sub.textContent="Viaje rápido · selecciona un destino";sub.style.fontSize="12px";choices.append(sub);
const destinations=points;
const destinationButtons=[];
for(const [name,x,z] of destinations){
  const btn=document.createElement("button");btn.type="button";btn.textContent=name;
  Object.assign(btn.style,{display:"inline-block",margin:"5px 5px 0 0",padding:"8px 10px",background:"#334956",color:"white",border:"1px solid #708590",borderRadius:"7px",font:"600 12px system-ui"});
  btn.addEventListener("click",()=>travelTo(x,z));choices.append(btn);destinationButtons.push(btn);
}
const masterToggle=document.createElement("button");masterToggle.type="button";masterToggle.textContent="Ver mapa maestro";
Object.assign(masterToggle.style,{display:"block",marginTop:"8px",padding:"8px 10px",background:"#605130",color:"white",border:"1px solid #b9a269",borderRadius:"7px",font:"600 12px system-ui"});choices.append(masterToggle);
let masterView=false;
masterToggle.addEventListener("click",()=>{masterView=!masterView;masterToggle.textContent=masterView?"Ver barrio jugable":"Ver mapa maestro";drawDistrictMap();});
const future=document.createElement("p");future.textContent="Mapa maestro: 16 sectores. Tepito tiene tres zonas jugables; los otros destinos aún son planos de expansión.";
Object.assign(future.style,{fontSize:"11px",lineHeight:"1.4",color:"#bfcbd1",margin:"8px 0"});choices.append(future);
const osmButton=document.createElement("button");osmButton.type="button";osmButton.textContent="Cargar Tepito real (OSM)";
Object.assign(osmButton.style,{display:"block",marginTop:"8px",padding:"9px 12px",background:"#275a4b",color:"white",border:"1px solid #78ac96",borderRadius:"7px",font:"700 12px system-ui"});choices.append(osmButton);
const osmStatus=document.createElement("p");Object.assign(osmStatus.style,{fontSize:"12px",margin:"7px 0",color:"#d5e8dc"});choices.append(osmStatus);
const attribution=document.createElement("a");attribution.href="https://www.openstreetmap.org/copyright";attribution.target="_blank";attribution.rel="noopener";attribution.textContent="© OpenStreetMap contributors · ODbL";Object.assign(attribution.style,{display:"none",position:"absolute",bottom:"5px",left:"50%",transform:"translateX(-50%)",fontSize:"10px",color:"white",background:"#101820bc",padding:"3px 6px",zIndex:"5",touchAction:"manipulation",whiteSpace:"nowrap"});root.append(attribution);attribution.addEventListener("pointerdown",e=>e.stopPropagation());
function resetWorldPosition(x,z,y){
  stopMapMovement();jump.height=0;jump.velocity=0;jump.airborne=false;jump.landing=0;jump.buffer=0;
  floorY=y;player.position.set(x,y,z);camera.position.set(x+Math.sin(cameraYaw)*3.85,y+2.1,z+Math.cos(cameraYaw)*3.85);
}
const atlas=addAtlas(choices,mapCanvas,()=>realWorld,loadZone,()=>showMap(false),drawDistrictMap);
atlas.refresh();
osmButton.addEventListener("click",()=>{
  if(realWorld){
    realWorld.removeRoute?.();realWorld.life?.remove();realWorld.dispose();realWorld=null;atlas.refresh();atlas.busy(false);
    for(const tile of world.loaded.values())tile.group.visible=true;
    const p=returningPosition||{x:0,z:0};world.update(p.x,p.z);resetWorldPosition(p.x,p.z,world.floor(p.x,p.z));
    osmButton.textContent="Cargar Tepito real (OSM)";osmStatus.textContent="Barrio de prueba restaurado.";
    destinationButtons.forEach(b=>b.hidden=false);sub.hidden=false;masterToggle.hidden=false;future.hidden=false;attribution.style.display="none";drawDistrictMap();return;
  }
  loadZone(places[0]);
});
let traveling=false;
async function loadZone(place){
  if(traveling)return;
  traveling=true;
  const home=place===places[0];
  const report=m=>atlas.busy(true,m);
  osmButton.disabled=true;
  report("Preparando "+place[0]+"…");
  try{
    const map=await loadRealMapModule();
    const route=await import("./ruta.js?v=15");
    const data=home?await map.getGeodata(report):await region(place,report);
    report("Construyendo "+place[0]+"…");
    await new Promise(resolve=>setTimeout(resolve,50));
    const next=map.buildRealTepito(scene,data,home?null:place);
    try{route.startRoute(next,root);}catch(error){next.dispose();throw error;}
    if(realWorld){realWorld.removeRoute?.();realWorld.life?.remove();realWorld.dispose();}
    else returningPosition={x:player.position.x,z:player.position.z};
    realWorld=next;atlas.refresh();atlas.busy(false);
    for(const tile of world.loaded.values())tile.group.visible=false;
    masterView=false;destinationButtons.forEach(b=>b.hidden=true);sub.hidden=true;masterToggle.hidden=true;future.hidden=true;
    attribution.style.display="block";osmButton.textContent="Volver al barrio de prueba";
    osmStatus.textContent=next.buildings.length+" edificios · "+next.roads.length+" tramos · "+(next.group.userData.powerGrid?.poles||0)+" postes · "+(next.group.userData.powerGrid?.cables||0)+" cables. Alturas estimadas.";
    cameraYaw=home?-1.49:-.14;player.rotation.y=Math.PI+cameraYaw;cameraPitch=.12;
    populate(next);

    resetWorldPosition(next.spawn.x,next.spawn.z,.14);drawDistrictMap();showMap(false);
    attribution.textContent=data.source==="OpenFreeMap"?"OpenFreeMap © OpenMapTiles · © OpenStreetMap":"© OpenStreetMap contributors · ODbL";
    const baseStatus=osmStatus.textContent;
    osmStatus.textContent=baseStatus+" · Cargando modelos de carros…";
    import("./cars.js?v=17").then(c=>c.addParkedCars(next,map.bounds)).then(result=>{
      if(realWorld!==next)return;
      populate(next);
      osmStatus.textContent=baseStatus+" · "+result.count+" carros GLB ("+result.models+" modelos)."+(result.closest!=null?" · Más cercano: "+result.closest+" m.":"")+(result.failures?" Error: "+result.errors.join(" / "):result.count===0?" No se encontraron espacios.":"");
    }).catch(error=>{
      if(realWorld===next)osmStatus.textContent=baseStatus+" · Vehículos no disponibles: "+String(error.message||error);
      console.warn("Car models",error);
    });
  }catch(e){
    atlas.busy(false,"No se pudo abrir "+place[0]+". "+String(e.message||e)+" · Sigues en la zona anterior.");
    if(!realWorld)showMap(true);
  }finally{osmButton.disabled=false;traveling=false;}
}
let mapOpen=false;
function drawDistrictMap(){
  const g=mapCanvas.getContext("2d"),w=320;
  g.fillStyle="#22343d";g.fillRect(0,0,w,w);
  if(realWorld){realMapModule.drawRealMap(g,realWorld,player.position);const p=realWorld.toGeo(player.position.x,player.position.z);title.textContent=realWorld.area+" · "+p.lat.toFixed(5)+", "+p.lon.toFixed(5);return;}
  const coord=toMaster(player.position.x,player.position.z);
  if(masterView){
    const size=280,offset=20,scale=size/MASTER_SIZE;
    const px=x=>offset+(x+MASTER_SIZE/2)*scale,pz=n=>offset+(MASTER_SIZE/2-n)*scale;
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      g.fillStyle=(r+c)%2?"#425b54":"#3a514a";g.fillRect(offset+c*70,offset+r*70,70,70);
      g.strokeStyle="#8c9b91";g.lineWidth=1;g.strokeRect(offset+c*70,offset+r*70,70,70);
      g.fillStyle="#c5d1c9";g.font="9px system-ui";g.fillText(String.fromCharCode(65+c)+(r+1),offset+c*70+3,offset+r*70+10);
    }
    for(const p of landmarks){
      const ready=p.name==="Tepito";
      g.fillStyle=ready?"#ffd166":"#b5c3c6";g.beginPath();g.arc(px(p.x),pz(p.north),ready?4:2.2,0,Math.PI*2);g.fill();
      g.font=ready?"bold 9px system-ui":"8px system-ui";
      const x=px(p.x),y=pz(p.north);g.textAlign=x>245?"right":"left";
      g.fillText(p.name,x+(x>245?-4:4),y-4);
    }
    g.textAlign="left";g.fillStyle="#67ddff";g.beginPath();g.arc(px(coord.x),pz(coord.north),3.1,0,Math.PI*2);g.fill();
    g.fillStyle="#fff";g.font="bold 10px system-ui";g.fillText("N ↑   16,000 × 16,000 studs de diseño",20,13);
  }else{
    const scale=.49,px=x=>160+x*scale,pz=z=>160+z*scale;
    g.fillStyle="#a39b85";g.fillRect(px(-95),pz(-285),190*scale,570*scale);
    for(const tz of [-190,0,190]){
      g.fillStyle="#414950";
      for(const c of [-60,0,60]){const h=c===0?7:5.5;g.fillRect(px(c-h),pz(tz-95),2*h*scale,190*scale);g.fillRect(px(-95),pz(tz+c-h),190*scale,2*h*scale);}
      g.strokeStyle="#e8e0c0";g.strokeRect(px(-95),pz(tz-95),190*scale,190*scale);
      g.fillStyle="#eee";g.font="10px system-ui";g.fillText(tz<0?"Norte":tz>0?"Sur":"Centro",px(100),pz(tz));
    }
    g.fillStyle="#d1b28d";
    for(const b of colliders){if(b.maxX-b.minX<3||b.maxZ-b.minZ<3)continue;g.fillRect(px(b.minX),pz(b.minZ),(b.maxX-b.minX)*scale,(b.maxZ-b.minZ)*scale);}
    for(const [name,x,z] of destinations){g.fillStyle="#ffd166";g.beginPath();g.arc(px(x),pz(z),3.3,0,Math.PI*2);g.fill();}
    g.fillStyle="#67ddff";g.beginPath();g.arc(px(player.position.x),pz(player.position.z),5,0,Math.PI*2);g.fill();
    g.fillStyle="#fff";g.font="bold 12px system-ui";g.fillText("N ↑",12,18);
  }
  const sector=sectorAt(coord.x,coord.north);
  title.textContent=world.tileAt(player.position.x,player.position.z).name+" · "+(sector?.id||"—")+" · X "+Math.round(coord.x)+" / N "+Math.round(coord.north);
}
function stopMapMovement(){
  moveX=moveY=0;pointerId=null;lookPointerId=null;velocity.set(0,0,0);stick.style.transform="translate(0,0)";
}
const census=document.createElement("p");census.style.cssText="font-size:13px;color:#ffd166";choices.append(census);
function showMap(open){
  const life=realWorld?.life;
  census.textContent=life?life.used.length+" peatones · "+life.moving.length+" vehículos en circulación":"";
  mapOpen=open;stopMapMovement();panel.style.display=open?"block":"none";if(open)drawDistrictMap();}
function travelTo(x,z){
  if(realWorld)return;
  world.update(x,z);
  if(colliders.some(b=>x>b.minX-.5&&x<b.maxX+.5&&z>b.minZ-.5&&z<b.maxZ+.5))return;
  showMap(false);
  jump.height=0;jump.velocity=0;jump.airborne=false;jump.landing=0;jump.buffer=0;
  floorY=world.floor(x,z);player.position.set(x,floorY,z);
  const yaw=cameraYaw;
  camera.position.set(x+Math.sin(yaw)*3.85,floorY+2.1,z+Math.cos(yaw)*3.85);
}
mapButton.addEventListener("click",()=>showMap(true));close.addEventListener("click",()=>showMap(false));
let moveX = 0, moveY = 0, pointerId = null;
let cameraYaw = Math.PI;
let cameraPitch = 0.18;


function updateJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const joyRadius=Math.max(12,(rect.width-stick.getBoundingClientRect().width)/2-3);
  const length = Math.hypot(dx, dy);
  const scale = length > joyRadius ? joyRadius / length : 1;
  const x = dx * scale, y = dy * scale;
  stick.style.transform = `translate(${x}px, ${y}px)`;
  moveX = x / joyRadius;
  moveY = y / joyRadius;
}
joystick.addEventListener("pointerdown", event => {
  if(pointerId!==null)return;
  pointerId = event.pointerId;
  joystick.setPointerCapture(pointerId);
  updateJoystick(event);
});
joystick.addEventListener("pointermove", event => { if (event.pointerId === pointerId) updateJoystick(event); });
function stopJoystick(event) {
  if (event.pointerId !== pointerId) return;
  pointerId = null; moveX = 0; moveY = 0;
  stick.style.transform = "translate(0,0)";
}
joystick.addEventListener("pointerup", stopJoystick);
joystick.addEventListener("pointercancel", stopJoystick);
joystick.addEventListener("lostpointercapture", stopJoystick);
lookButton.addEventListener("click", () => { cameraYaw = player.rotation.y + Math.PI; cameraPitch=.18; });

// Drag on the open screen to rotate the third-person camera.
let lookPointerId = null;
let lastLookX = 0;
let lastLookY = 0;
root.addEventListener("pointerdown", event => {
  if (lookPointerId!==null || event.target.closest("#joystick, #look, #jump, #sprint, #city-map, #city-map-panel, #import-hero, #toggle-hero-cap, #toggle-hero-tattoo")) return;
  lookPointerId = event.pointerId;
  lastLookX = event.clientX;
  lastLookY = event.clientY;
  root.setPointerCapture(lookPointerId);
});
root.addEventListener("pointermove", event => {
  if (event.pointerId !== lookPointerId) return;
  const deltaX = event.clientX - lastLookX;
  const deltaY = event.clientY - lastLookY;
  cameraYaw = Math.atan2(Math.sin(cameraYaw-deltaX*.006),Math.cos(cameraYaw-deltaX*.006));
  // Arrastrar el dedo hacia arriba baja la cámara detrás del personaje y permite mirar al cielo.
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + deltaY * 0.008, -1.35, 1.2);
  lastLookX = event.clientX;
  lastLookY = event.clientY;
});
function stopLooking(event) {
  if (event.pointerId !== lookPointerId) return;
  lookPointerId = null;
}
root.addEventListener("pointerup", stopLooking);
root.addEventListener("pointercancel", stopLooking);
root.addEventListener("lostpointercapture", stopLooking);
addEventListener("blur",()=>{pointerId=null;lookPointerId=null;moveX=moveY=0;stick.style.transform="translate(0,0)";});

const clock = new THREE.Clock();
const desiredCamera = new THREE.Vector3(), target = new THREE.Vector3(), aim = new THREE.Vector3();
const direction=new THREE.Vector3(), velocity=new THREE.Vector3();
let speed=0, gait=0, nextBlink=3.2, blinkStart=-10, floorY=.12;
camera.position.set(0,2.47,0.08);
const shade=document.createElement("canvas");shade.width=shade.height=128;
const brush=shade.getContext("2d"),fade=brush.createRadialGradient(64,64,0,64,64,64);
fade.addColorStop(0,"#191214ab");fade.addColorStop(1,"#19121400");
brush.fillStyle=fade;brush.fillRect(0,0,128,128);
const contact=new THREE.Mesh(new THREE.PlaneGeometry(1.65,1.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shade),transparent:true,depthWrite:false}));
contact.rotation.x=-Math.PI/2;scene.add(contact);
const placeTag=document.createElement("div");placeTag.id="placeTag";root.append(placeTag);
const projected=new THREE.Vector3();
function showNearest(){
  placeTag.hidden=true;
  if(!realWorld)return;
  const p=player.position;
  let best=46,selected=null;
  for(const o of realWorld.pois){
    const d=Math.hypot(p.x-o.x,p.z-o.z);
    if(d>best||d<1)continue;
    projected.set(o.x,3.7,o.z).project(camera);
    if(projected.z>1||projected.z<0||Math.abs(projected.x)>.65||projected.y>.57||projected.y<-.35)continue;
    best=d;selected=o;
    placeTag.style.left=(50+projected.x*50)+"%";placeTag.style.top=(50-projected.y*50)+"%";
  }
  if(selected){
    const label=selected.name+" · "+Math.round(best/1.485714)+" m";
    if(placeTag.textContent!==label)placeTag.textContent=label;
    placeTag.hidden=false;
  }
}
function animate() {
  requestAnimationFrame(animate);
  if(mapOpen||document.hidden){clock.getDelta();return;}
  const delta=Math.min(clock.getDelta(),.04);
  idleTime+=delta;
  stepJump(delta);
  const len=mapOpen?0:Math.hypot(moveX,moveY);
  const strength=THREE.MathUtils.clamp((len-.10)/.90,0,1);
  const run=THREE.MathUtils.smoothstep(strength,.70,1);
  const goal=strength*(2.7+run*(sprintEnabled?5.1:2.0));
  const ease=1-Math.exp(-12*delta);
  const movementEase=1-Math.exp(-(jump.airborne?3.8:strength>0?8.5:13)*delta);
  if(strength>0){
    direction.set(Math.cos(cameraYaw)*moveX+Math.sin(cameraYaw)*moveY,0,-Math.sin(cameraYaw)*moveX+Math.cos(cameraYaw)*moveY).normalize();
    const wanted=Math.atan2(direction.x,direction.z);
    const turn=Math.atan2(Math.sin(wanted-player.rotation.y),Math.cos(wanted-player.rotation.y));
    player.rotation.y+=turn*(1-Math.exp(-(jump.airborne?5:11)*delta));
    velocity.lerp(direction.multiplyScalar(goal),movementEase);
  }else velocity.multiplyScalar(Math.exp(-(jump.airborne?1.0:13)*delta));
  if(!jump.airborne&&strength===0&&velocity.lengthSq()<.0016)velocity.set(0,0,0);
  const movementBounds=realWorld?realMapModule.bounds:limits;
  if(realWorld)realWorld.move(player.position,velocity,delta);
  else{world.update(player.position.x,player.position.z);moveWithCollisions(player.position,velocity,delta,colliders,limits);}
  if((player.position.x<=movementBounds.minX&&velocity.x<0)||(player.position.x>=movementBounds.maxX&&velocity.x>0))velocity.x=0;
  if((player.position.z<=movementBounds.minZ&&velocity.z<0)||(player.position.z>=movementBounds.maxZ&&velocity.z>0))velocity.z=0;
  speed=velocity.length();
  gait=THREE.MathUtils.lerp(gait,Math.min(speed/1.5,1),ease);
  walkTime+=delta*(5.8+3.3*run)*gait*(1+THREE.MathUtils.smoothstep(speed,4.7,7.8)*.5);
  for(let i=0;i<2;i++){
    const phase=walkTime+i*Math.PI;
    const swing=Math.sin(phase);
    const tuck=jump.airborne?Math.sin(Math.PI*THREE.MathUtils.clamp(jump.elapsed/JUMP_DURATION,0,1)):0;
    const landing=jump.landing>0?Math.sin(Math.PI*(1-jump.landing/.18)):0;
    const hip=THREE.MathUtils.lerp(-swing*(.32+.30*run)*gait,-.45,tuck)-.16*landing;
    const knee=THREE.MathUtils.lerp(Math.max(0,Math.cos(phase))*(.60+.55*run)*gait,.85,tuck)+.28*landing;
    const leg=i===0?leftLeg:rightLeg, arm=i===0?leftArm:rightArm;
    leg.rotation.x=THREE.MathUtils.lerp(leg.rotation.x,hip,ease);
    knees[i].rotation.x=THREE.MathUtils.lerp(knees[i].rotation.x,knee,ease);
    ankles[i].rotation.x=THREE.MathUtils.lerp(ankles[i].rotation.x,-.6*(hip+knee),ease);
    arm.rotation.x=THREE.MathUtils.lerp(arm.rotation.x,-hip*.8,ease);
    arm.rotation.z=THREE.MathUtils.lerp(arm.rotation.z,(i===0?-1:1)*(.055+.025*gait),ease);
    elbows[i].rotation.x=THREE.MathUtils.lerp(elbows[i].rotation.x,-(.08+Math.max(0,swing)*(.20+.55*run))*gait,ease);
  }
  floorY=THREE.MathUtils.lerp(floorY,realWorld ? .14 : world.floor(player.position.x,player.position.z),1-Math.exp(-16*delta));
  player.position.y=floorY+jump.height+(heroMixer?0:(1-Math.cos(walkTime*2))*.013*gait);
  contact.position.set(player.position.x,floorY+.016,player.position.z);
  contact.material.opacity=1/(1+jump.height*2);
  updateHeroAnimation(delta,speed);
  jumpButton.style.opacity=jump.airborne?".55":"1";
  // Small secondary hand motions, with the sleeve and skin following their bones.
  for(let i=0;i<2;i++){
    wrists[i].rotation.x=THREE.MathUtils.lerp(wrists[i].rotation.x,.045*Math.sin(walkTime+i*Math.PI)*gait,ease);
  }
  head.rotation.z=Math.sin(walkTime)*.016*gait;
  head.rotation.x=-.045*run*gait+Math.sin(idleTime*1.6)*.009*(1-gait);
  if(idleTime>=nextBlink){blinkStart=idleTime;nextBlink=idleTime+3.2+Math.random()*2.6;}
  const blink=1-.94*Math.max(0,1-Math.abs(idleTime-blinkStart-.09)/.09);
  for(const [eye,base] of blinkEyes)eye.scale.y=base*blink;
  const mode=jump.airborne?"Saltando":jump.landing>0?"Aterrizando":speed<.07?"Explorando la ciudad":speed>5.0?"Sprint":speed>3.2?"Corriendo por CDMX":"Caminando por CDMX";
  const hudText=(realWorld?realWorld.area:mode)+" · "+(realWorld?(realWorld.street||"Explorando"):world.tileAt(player.position.x,player.position.z).name)+(realWorld?"":" · "+heroState);
  if(status.textContent!==hudText)status.textContent=hudText;
  // Above-ground orbit plus independent upward aim, including a view of the sky.
  target.set(player.position.x,player.position.y+1.45-jump.height*.35,player.position.z);
  const orbit=THREE.MathUtils.clamp(cameraPitch,-.18,1.2);
  const distance=camera.aspect>1.15?3.85:5.0;
  desiredCamera.set(target.x+Math.sin(cameraYaw)*distance*Math.cos(orbit),Math.max(.47,target.y+distance*Math.sin(orbit)),target.z+Math.cos(cameraYaw)*distance*Math.cos(orbit));
  const activeColliders=realWorld?(realWorld.obstacles||realWorld.buildings):colliders;
  const clipCamera=realWorld?realMapModule.clipView:shortenCamera;
  const cameraBlocked=clipCamera(target,desiredCamera,activeColliders);
  if(cameraBlocked)camera.position.copy(desiredCamera);
  else{camera.position.lerp(desiredCamera,1-Math.exp(-9*delta));clipCamera(target,camera.position,activeColliders);}
  aim.copy(target);
  aim.y+=Math.max(0,-cameraPitch-.18)*5.6;
  camera.lookAt(aim);
  updateLocalShadows(player.position);
  realWorld?.life?.tick(delta,player.position);
  realWorld?.tick?.(player.position,cameraYaw,mapOpen);
  renderer.render(scene,camera);
  showNearest();
}
loading.textContent="Dibujando primera escena…";
animate();
loading.remove();
if(!new URLSearchParams(location.search).has("demo"))osmButton.click();

addEventListener("resize", () => {
  camera.aspect = root.clientWidth / Math.max(1,root.clientHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(root.clientWidth, root.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
});