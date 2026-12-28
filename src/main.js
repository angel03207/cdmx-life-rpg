let THREE;
try {
  THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
} catch (primaryError) {
  try {
    THREE = await import("https://unpkg.com/three@0.160.0/build/three.module.js");
  } catch (fallbackError) {
    const loading = document.querySelector("#loading");
    if (loading) loading.textContent = "No se pudo cargar el motor 3D. Revisa tu conexión e inténtalo de nuevo.";
    throw fallbackError;
  }
}

const root = document.querySelector("#game");
const loading = document.querySelector("#loading");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc2d3);
scene.fog = new THREE.Fog(0x9bc2d3, 38, 115);

const camera = new THREE.PerspectiveCamera(58, root.clientWidth / Math.max(1,root.clientHeight), 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(root.clientWidth, root.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
root.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x59634c, 2));
const sun = new THREE.DirectionalLight(0xffedcf, 2.2);
sun.position.set(-25, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
sun.shadow.bias = -0.00015;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: 0x667b62 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// A more readable city street: asphalt texture-like markings and curb accents.
const curbMat = new THREE.MeshStandardMaterial({ color: 0xddd5c5, roughness: 0.95 });
const yellowPaint = new THREE.MeshStandardMaterial({ color: 0xe8bd48, roughness: 0.85 });
for (let side of [-1, 1]) {
  block(0.22, 0.18, 190, side * 7.15, 0.16, 0, curbMat, false);
  block(0.12, 0.025, 190, side * 6.7, 0.14, 0, yellowPaint, false);
}
// Street lamps and small trees make the avenue feel less like a test grid.
const poleMat = new THREE.MeshStandardMaterial({ color: 0x343b40, metalness: 0.45, roughness: 0.55 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x47734b, roughness: 1 });
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x70513a, roughness: 1 });
for (let z = -42; z <= 42; z += 28) {
  for (const side of [-1, 1]) {
    const x = side * 8.8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8), poleMat);
    pole.position.set(x, 2.6, z);
    pole.castShadow = true;
    scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), poleMat);
    arm.position.set(x - side * 0.38, 5.1, z);
    scene.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.28), new THREE.MeshStandardMaterial({ color: 0xffe6a6, emissive: 0x7a5522, emissiveIntensity: 0.25 }));
    lamp.position.set(x - side * 0.78, 5.03, z);
    scene.add(lamp);
  }
}
for (let z = -38; z <= 38; z += 25) {
  for (const side of [-1, 1]) {
    const x = side * 12.5;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.2, 7), trunkMat);
    trunk.position.set(x, 1.1, z);
    trunk.castShadow = true;
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1), leafMat);
    crown.position.set(x, 3, z);
    crown.castShadow = true;
    scene.add(crown);
  }
}

const roadMat = new THREE.MeshStandardMaterial({ color: 0x30363b, roughness: 0.95 });
const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb9b6a9 });
const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2df9b });
function block(w, h, d, x, y, z, material, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Starter city grid: broad avenue, sidewalks and simple building blocks.
block(14, 0.12, 190, 0, 0.06, 0, roadMat, false);
block(190, 0.12, 14, 0, 0.061, 0, roadMat, false);
for (let i = -85; i <= 85; i += 10) {
  block(0.14, 0.025, 3.2, 0, 0.14, i, lineMat, false);
  block(3.2, 0.025, 0.14, i, 0.14, 0, lineMat, false);
}
block(18, 0.25, 190, -16, 0.12, 0, sidewalkMat, false);
block(18, 0.25, 190, 16, 0.12, 0, sidewalkMat, false);
block(190, 0.25, 18, 0, 0.12, -16, sidewalkMat, false);
block(190, 0.25, 18, 0, 0.12, 16, sidewalkMat, false);

const colors = [0xc9b69a, 0xd6d0c2, 0x9daeb0, 0xc77f62, 0xb8b5a8, 0xe0c9a3];
for (let x = -45; x <= 45; x += 18) {
  for (let z = -45; z <= 45; z += 18) {
    if (Math.abs(x) < 12 || Math.abs(z) < 12) continue;
    const height = 7 + Math.random() * 13;
    const mat = new THREE.MeshStandardMaterial({ color: colors[Math.floor(Math.random() * colors.length)], roughness: 0.88 });
    block(10, height, 10, x, height / 2, z, mat);
    // Dark window strips give the placeholder buildings a city-like rhythm.
    const windows = new THREE.MeshStandardMaterial({ color: 0x344b57, roughness: 0.35, metalness: 0.15 });
    for (let y = 2.5; y < height - 1; y += 3) {
      block(7.8, 1, 0.08, x, y, z + 5.05, windows, false);
    }
  }
}

// Protagonista CDMX: personaje low-poly con ropa, rostro y extremidades articuladas.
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
  for(let i=0;i<7;i++){
    const y=30+i*32;
    g.strokeStyle="rgba(51,71,83,.16)";g.lineWidth=1.8;
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(n*.3,y+12,n*.7,y-9,n,y);g.stroke();
    g.strokeStyle="rgba(235,229,214,.22)";g.beginPath();g.moveTo(0,y+3);g.bezierCurveTo(n*.3,y+15,n*.7,y-6,n,y+3);g.stroke();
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
// Articulated, tapered denim legs with separate knees and ankles.
const leftLeg = new THREE.Group(), rightLeg = new THREE.Group();
const knees = [], ankles = [], elbows = [];
const stitchMat = new THREE.MeshStandardMaterial({color:0x8b9aa2,roughness:1});
function cord(points, radius, mat, parent=player) {
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return characterPart(new THREE.TubeGeometry(path,Math.max(8,points.length*3),radius,5,false),mat,0,0,0,parent);
}
for(const [leg,side] of [[leftLeg,-1],[rightLeg,1]]) {
  leg.position.set(side*0.145,1.24,0); player.add(leg);
  profilePart([[0,-0.58],[0.119,-0.58],[0.135,-0.49],[0.148,-0.28],[0.164,-0.10],[0.163,0.045],[0,0.07]],0.83,pantsMat,0,0,0,leg);
  const knee=new THREE.Group(); knee.position.y=-0.54; leg.add(knee); knees.push(knee);
  profilePart([[0,-0.55],[0.104,-0.55],[0.119,-0.50],[0.112,-0.45],[0.126,-0.35],[0.132,-0.23],[0.122,-0.09],[0.131,0.015],[0,0.06]],0.85,pantsMat,0,0,0,knee);
  cord([[side*.15,-.03,0],[side*.145,-.25,0],[side*.121,-.50,0]],.0035,stitchMat,leg);
  cord([[side*.122,0,0],[side*.124,-.22,0],[side*.105,-.5,0]],.0035,stitchMat,knee);
  const ankle=new THREE.Group(); ankle.position.y=-.54; knee.add(ankle); ankles.push(ankle);
  // Layered sole, rounded toe, heel counter, tongue, lace and side panel.
  ovalPart(.108,.035,.199,soleMat,0,-.125,.064,ankle);
  ovalPart(.106,.066,.192,shoeMat,0,-.082,.067,ankle);
  ovalPart(.096,.068,.087,shoeMat,0,-.052,-.025,ankle);
  ovalPart(.068,.025,.09,shoeMat,0,-.018,.043,ankle);
  for(let k=0;k<4;k++){
    const z=.018+k*.025;
    cord([[-.045,-.024-k*.006,z],[0,-.014-k*.006,z+.006],[.045,-.024-k*.006,z]],.0045,soleMat,ankle);
  }
  for(const a of [-1,1]){
    cord([[a*.098,-.069,-.041],[a*.105,-.073,.019],[a*.102,-.081,.091]],.009,greenMat,ankle);
    cord([[a*.102,-.115,-.055],[a*.107,-.115,.04],[a*.097,-.115,.16]],.003,shoeMat,ankle);
  }
}

// Waist, belt and fitted white T-shirt.
profilePart([[0,.91],[.195,.91],[.265,.99],[.27,1.10],[.259,1.16],[0,1.16]],.76,pantsMat,0,0,0);
profilePart([[.259,1.105],[.271,1.105],[.271,1.149],[.259,1.149]],.77,darkMat,0,0,0);
characterPart(new THREE.BoxGeometry(.073,.043,.012),silverMat,0,1.127,.211);
for(const side of [-1,1]){
  cord([[side*.18,1.103,.145],[side*.15,1.045,.181],[side*.10,1.017,.196]],.0045,stitchMat);
  characterPart(new THREE.BoxGeometry(.019,.062,.012),pantsMat,side*.17,1.127,.17);
}
profilePart([[0,1.10],[0.254,1.10],[0.261,1.13],[0.251,1.18],[0.25,1.30],[0.27,1.45],[0.304,1.59],[0.335,1.72],[0.32,1.81],[0.23,1.89],[0.128,1.94],[0,1.94]],0.67,shirtMat,0,0,0);
characterPart(new THREE.CylinderGeometry(0.102, 0.119, 0.21, 24), tattooMat, 0, 2.0, 0);
// Mangas cortas blancas para que la camiseta tenga silueta de playera real.
// Sleeves are attached to the animated arm pivots below.
// Costuras discretas del cuello y dobladillo.
const collarMat = new THREE.MeshStandardMaterial({color:0xd4d0c7,roughness:0.95});
const collar = characterPart(new THREE.TorusGeometry(0.135,0.018,6,20),collarMat,0,1.91,0.02);
collar.rotation.x=Math.PI/2;

// Shoulder pivots let the arms swing naturally while walking.
const leftArm = new THREE.Group(); leftArm.position.set(-0.315, 1.75, 0); player.add(leftArm);
const rightArm = new THREE.Group(); rightArm.position.set(0.315, 1.75, 0); player.add(rightArm);
for (const [arm, side] of [[leftArm,-1],[rightArm,1]]) {
  arm.rotation.z=side*0.085;
  const sleeve = profilePart([[0,-.218],[.099,-.218],[.115,-.19],[.124,-.11],[.118,-.035],[.09,.035],[0,.055]],.95,shirtMat,side*.025,0,0,arm);
  sleeve.rotation.z=side*.08;
  const armMaterial=side===1?tattooMat:skinMat;
  profilePart([[0,-.405],[.064,-.405],[.082,-.34],[.092,-.27],[.095,-.18],[.088,-.12],[0,-.10]],.86,armMaterial,side*.035,0,0,arm);
  const elbow=new THREE.Group(); elbow.position.set(side*.035,-.375,0); arm.add(elbow); elbows.push(elbow);
  profilePart([[0,-.33],[.042,-.33],[.05,-.28],[.07,-.18],[.078,-.10],[.065,0],[0,.045]],.86,armMaterial,0,0,0,elbow);
  ovalPart(.047,.064,.031,skinMat,0,-.369,.007,elbow);
  for(let i=0;i<4;i++){
    const finger=ovalPart(.011,.032-Math.abs(i-1.5)*.004,.013,skinMat,(i-1.5)*.021,-.416,.016,elbow);
    finger.rotation.x=-.38;
  }
  const thumb=ovalPart(.016,.038,.018,skinMat,-side*.043,-.369,.025,elbow);thumb.rotation.z=-side*.4;
}
// Bolsillos y costuras de mezclilla.
const seamMat = new THREE.MeshStandardMaterial({color:0x89999c,roughness:1});
// Small button and curved waist pockets, close to the denim surface.
characterPart(new THREE.SphereGeometry(0.010,10,8),silverMat,0,1.084,0.209);

// Head and facial features.
const head = new THREE.Group(); head.position.set(0, 2.28, 0); player.add(head);
// Continuous jaw, cheek and skull silhouette rather than stacked spheres.
head.scale.set(0.81,0.82,0.87);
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
cord([[-.115,1.929,.074],[-.151,1.875,.142],[-.108,1.810,.200],[0,1.775,.221],[.108,1.810,.200],[.151,1.875,.142],[.115,1.929,.074]],.006,silverMat);
characterPart(new THREE.BoxGeometry(.017,.057,.009),silverMat,0,1.744,.226);
characterPart(new THREE.BoxGeometry(.041,.013,.009),silverMat,0,1.756,.226);

// Neck and right-arm tattoo textures are integrated into the mesh.
// Back-facing details remain visible in normal third-person gameplay.
for(const side of [-1,1]){
  const x=side*.13;
  cord([[x-.067,1.062,-.184],[x-.065,.986,-.187],[x,.964,-.19],[x+.065,.986,-.187],[x+.067,1.062,-.184],[x-.067,1.062,-.184]],.004,denimThread);
}
const shirtBack = characterPart(new THREE.BoxGeometry(0.12,0.018,0.012),collarMat,0,1.83,-0.219);
// Raise the upper body to match the longer legs without touching movement controls.
for(const part of player.children){if(part!==leftLeg && part!==rightLeg)part.position.y+=0.20;}
player.position.set(0,0.12,5);
scene.add(player);
let walkTime = 0;
let idleTime = 0;

const joystick = document.querySelector("#joystick");
const stick = document.querySelector("#stick");
const lookButton = document.querySelector("#look");
const status = document.querySelector("#status");
let moveX = 0, moveY = 0, pointerId = null;
let cameraYaw = 0;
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
  if (lookPointerId!==null || event.target.closest("#joystick, #look")) return;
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
let speed=0, gait=0, nextBlink=3.2, blinkStart=-10;
camera.position.set(0,3.1,11.1);
function animate() {
  requestAnimationFrame(animate);
  const delta=Math.min(clock.getDelta(),.04);
  idleTime+=delta;
  const len=Math.hypot(moveX,moveY);
  const strength=THREE.MathUtils.clamp((len-.10)/.90,0,1);
  const run=THREE.MathUtils.smoothstep(strength,.70,1);
  const goal=strength*(2.7+run*2.0);
  const ease=1-Math.exp(-12*delta);
  speed=THREE.MathUtils.lerp(speed,goal,ease);
  if(strength>0){
    direction.set(Math.cos(cameraYaw)*moveX+Math.sin(cameraYaw)*moveY,0,-Math.sin(cameraYaw)*moveX+Math.cos(cameraYaw)*moveY).normalize();
    const wanted=Math.atan2(direction.x,direction.z);
    const turn=Math.atan2(Math.sin(wanted-player.rotation.y),Math.cos(wanted-player.rotation.y));
    player.rotation.y+=turn*(1-Math.exp(-14*delta));
    velocity.lerp(direction.multiplyScalar(goal),ease);
  }else velocity.multiplyScalar(Math.exp(-14*delta));
  player.position.addScaledVector(velocity,delta);
  player.position.x=THREE.MathUtils.clamp(player.position.x,-92,92);
  player.position.z=THREE.MathUtils.clamp(player.position.z,-92,92);
  gait=THREE.MathUtils.lerp(gait,Math.min(speed/1.5,1),ease);
  walkTime+=delta*(5.8+3.3*run)*gait;
  for(let i=0;i<2;i++){
    const phase=walkTime+i*Math.PI;
    const swing=Math.sin(phase);
    const hip=-swing*(.32+.30*run)*gait;
    const knee=Math.max(0,Math.cos(phase))*(.60+.55*run)*gait;
    const leg=i===0?leftLeg:rightLeg, arm=i===0?leftArm:rightArm;
    leg.rotation.x=THREE.MathUtils.lerp(leg.rotation.x,hip,ease);
    knees[i].rotation.x=THREE.MathUtils.lerp(knees[i].rotation.x,knee,ease);
    ankles[i].rotation.x=THREE.MathUtils.lerp(ankles[i].rotation.x,-.6*(hip+knee),ease);
    arm.rotation.x=THREE.MathUtils.lerp(arm.rotation.x,-hip*.8,ease);
    elbows[i].rotation.x=THREE.MathUtils.lerp(elbows[i].rotation.x,-(.08+Math.max(0,swing)*(.20+.55*run))*gait,ease);
  }
  player.position.y=.12+(1-Math.cos(walkTime*2))*.018*gait;
  head.rotation.z=Math.sin(walkTime)*.016*gait;
  head.rotation.x=-.045*run*gait+Math.sin(idleTime*1.6)*.009*(1-gait);
  if(idleTime>=nextBlink){blinkStart=idleTime;nextBlink=idleTime+3.2+Math.random()*2.6;}
  const blink=1-.94*Math.max(0,1-Math.abs(idleTime-blinkStart-.09)/.09);
  for(const [eye,base] of blinkEyes)eye.scale.y=base*blink;
  const mode=strength===0?"Explorando la ciudad":run>.45?"Corriendo por CDMX":"Caminando por CDMX";
  if(status.textContent!==mode)status.textContent=mode;
  // Above-ground orbit plus independent upward aim, including a view of the sky.
  target.set(player.position.x,player.position.y+1.45,player.position.z);
  const orbit=THREE.MathUtils.clamp(cameraPitch,-.18,1.2);
  const distance=camera.aspect>1.15?3.85:5.0;
  desiredCamera.set(target.x+Math.sin(cameraYaw)*distance*Math.cos(orbit),Math.max(.47,target.y+distance*Math.sin(orbit)),target.z+Math.cos(cameraYaw)*distance*Math.cos(orbit));
  camera.position.lerp(desiredCamera,1-Math.exp(-9*delta));
  aim.copy(target);
  aim.y+=Math.max(0,-cameraPitch-.18)*5.6;
  camera.lookAt(aim);
  renderer.render(scene,camera);
}
animate();
loading.remove();

addEventListener("resize", () => {
  camera.aspect = root.clientWidth / Math.max(1,root.clientHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(root.clientWidth, root.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
});