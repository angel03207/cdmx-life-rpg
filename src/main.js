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

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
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
// Jeans and articulated legs.
const leftLeg = new THREE.Group(); leftLeg.position.set(-0.17, 1.22, 0); player.add(leftLeg);
const rightLeg = new THREE.Group(); rightLeg.position.set(0.17, 1.22, 0); player.add(rightLeg);
for (const [parent, side] of [[leftLeg,-1],[rightLeg,1]]) {
  parent.scale.set(0.91,1.20,0.95);
  const x = side * 0.018;
  profilePart([[0,-0.84],[0.135,-0.84],[0.15,-0.80],[0.139,-0.75],[0.155,-0.69],[0.148,-0.64],[0.16,-0.52],[0.155,-0.40],[0.18,-0.16],[0.19,0.04],[0,0.09]],0.83,pantsMat,x,0,0,parent);
  ovalPart(0.018,0.21,0.021,denimDark,x+side*0.13,-0.27,-0.015,parent);
  ovalPart(0.018,0.16,0.021,denimDark,x+side*0.10,-0.64,-0.015,parent);
  ovalPart(0.158,0.045,0.245,soleMat,x,-0.94,0.105,parent);
  ovalPart(0.153,0.095,0.235,shoeMat,x,-0.86,0.11,parent);
  ovalPart(0.118,0.07,0.15,shoeMat,x,-0.81,0.015,parent);
  for(let i=0;i<3;i++) {
    const lace=characterPart(new THREE.BoxGeometry(0.14,0.012,0.019),shoeMat,x,-0.755-i*0.015,0.045+i*0.045,parent);
    lace.rotation.y=(i%2?1:-1)*0.13;
    for(const stripeSide of [-1,1]){
      const stripe=characterPart(new THREE.BoxGeometry(0.012,0.065,0.025),greenMat,x+stripeSide*0.14,-0.854,0.045+i*0.045,parent);
      stripe.rotation.x=-0.30;
    }
  }
}
// Waist, belt and fitted white T-shirt.
characterPart(new THREE.CylinderGeometry(0.265, 0.285, 0.24, 24), pantsMat, 0, 1.02, 0);
characterPart(new THREE.BoxGeometry(0.52, 0.045, 0.045), darkMat, 0, 1.13, 0.28);
characterPart(new THREE.BoxGeometry(0.09, 0.07, 0.035), silverMat, 0, 1.13, 0.32);
profilePart([[0,1.08],[0.265,1.08],[0.28,1.13],[0.265,1.30],[0.285,1.46],[0.33,1.65],[0.365,1.76],[0.34,1.83],[0.23,1.91],[0.125,1.96],[0,1.96]],0.65,shirtMat,0,0,0);
characterPart(new THREE.CylinderGeometry(0.125, 0.13, 0.19, 24), tattooMat, 0, 2.0, 0);
// Mangas cortas blancas para que la camiseta tenga silueta de playera real.
// Sleeves are attached to the animated arm pivots below.
// Costuras discretas del cuello y dobladillo.
const collarMat = new THREE.MeshStandardMaterial({color:0xd4d0c7,roughness:0.95});
const collar = characterPart(new THREE.TorusGeometry(0.135,0.018,6,20),collarMat,0,1.91,0.02);
collar.rotation.x=Math.PI/2;

// Shoulder pivots let the arms swing naturally while walking.
const leftArm = new THREE.Group(); leftArm.position.set(-0.34, 1.78, 0); player.add(leftArm);
const rightArm = new THREE.Group(); rightArm.position.set(0.34, 1.78, 0); player.add(rightArm);
for (const [arm, side] of [[leftArm,-1],[rightArm,1]]) {
  arm.rotation.z=side*0.09;
  const sleeve = profilePart([[0,-0.245],[0.122,-0.245],[0.136,-0.205],[0.145,-0.12],[0.14,-0.035],[0.105,0.035],[0,0.065]],0.95,shirtMat,side*0.025,0,0,arm);
  sleeve.rotation.z=side*0.12;
  const armMaterial=side===1?tattooMat:skinMat;
  profilePart([[0,-0.72],[0.052,-0.72],[0.066,-0.66],[0.086,-0.54],[0.094,-0.45],[0.080,-0.40],[0.105,-0.32],[0.115,-0.22],[0.111,-0.15],[0,-0.12]],0.87,armMaterial,side*0.065,0,0.015,arm);
  const hx=side*0.065;
  ovalPart(0.061,0.079,0.043,skinMat,hx,-0.758,0.022,arm);
  for(let i=0;i<4;i++){
    const finger=ovalPart(0.015,0.048-(Math.abs(i-1.5)*0.006),0.019,skinMat,hx+(i-1.5)*0.028,-0.821,0.026,arm);
    finger.rotation.x=-0.19;
  }
  const thumb=ovalPart(0.021,0.052,0.025,skinMat,hx-side*0.062,-0.765,0.035,arm);
  thumb.rotation.z=-side*0.40;
  // Tattoo ink is painted on the skin texture, not floating geometry.
}
// Bolsillos y costuras de mezclilla.
const seamMat = new THREE.MeshStandardMaterial({color:0x89999c,roughness:1});
// Small button and curved waist pockets, close to the denim surface.
characterPart(new THREE.SphereGeometry(0.016,10,8),silverMat,0,1.085,0.303);

// Head and facial features.
const head = new THREE.Group(); head.position.set(0, 2.28, 0); player.add(head);
// Continuous jaw, cheek and skull silhouette rather than stacked spheres.
head.scale.set(0.85,0.88,0.88);
const face = profilePart([[0,-0.284],[0.075,-0.28],[0.128,-0.253],[0.17,-0.205],[0.198,-0.132],[0.218,-0.035],[0.224,0.065],[0.221,0.145],[0.205,0.225],[0.153,0.274],[0.075,0.294],[0,0.30]],0.93,skinMat,0,0,0.018,head);
const innerEarMat = new THREE.MeshStandardMaterial({color:0x8b5038,roughness:0.95});
const lipMat = new THREE.MeshStandardMaterial({color:0x8b4c3e,roughness:0.88});
const irisMat = new THREE.MeshStandardMaterial({color:0x503526,roughness:0.6});
for(const side of [-1,1]) {
  ovalPart(0.043,0.072,0.034,skinMat,side*0.215,-0.025,0.025,head);
  ovalPart(0.020,0.042,0.014,innerEarMat,side*0.229,-0.025,0.052,head);
}
const eyeWhite = new THREE.MeshStandardMaterial({color:0xe5d8c7,roughness:0.7});
ovalPart(0.031,0.033,0.041,skinMat,0,-0.059,0.224,head);
for (const side of [-1,1]) {
  const x=side*0.087;
  const socket=ovalPart(0.048,0.023,0.014,innerEarMat,x,0.033,0.208,head);
  socket.rotation.y=side*0.26;
  const white=ovalPart(0.043,0.014,0.012,eyeWhite,x,0.032,0.216,head);
  white.rotation.y=side*0.26;
  ovalPart(0.016,0.014,0.008,irisMat,x,0.032,0.227,head);
  ovalPart(0.008,0.011,0.004,eyeMat,x,0.032,0.234,head);
  ovalPart(0.0035,0.0035,0.002,eyeWhite,x-0.004,0.037,0.238,head);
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
characterPart(new THREE.BoxGeometry(0.32,0.09,0.16), darkMat, 0, -0.12, -0.17, head);
// Gorra hacia atrás, con correa y visera posterior.
const capBand=characterPart(new THREE.CylinderGeometry(0.244,0.254,0.105,24),capMat,0,0.198,-0.015,head);
capBand.scale.z=0.96;
const crown=characterPart(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI/2),capMat,0,0.23,-0.015,head);
crown.scale.set(0.245,0.14,0.24);
const brim=ovalPart(0.20,0.022,0.19,capMat,0,0.169,-0.265,head);
brim.rotation.x=-0.08;
characterPart(new THREE.BoxGeometry(0.15,0.035,0.026),darkMat,0,0.18,0.239,head);
const capLogo=characterTexture(128,(g,n)=>{
  g.clearRect(0,0,n,n);g.fillStyle="#e4e1d6";g.font="bold 78px Georgia";
  g.textAlign="center";g.textBaseline="middle";g.fillText("C",n/2,n/2+5);
});
const capLogoMat=new THREE.MeshBasicMaterial({map:capLogo,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const logo=characterPart(new THREE.PlaneGeometry(0.075,0.075),capLogoMat,0,0.245,-0.248,head);
logo.rotation.y=Math.PI;
characterPart(new THREE.SphereGeometry(0.013,12,8), capMat, 0, 0.365, -0.015, head);
// Plain shirt, no floating emblem.

// Chain and cross pendant.
const chain = characterPart(new THREE.TorusGeometry(0.175,0.013,8,32,Math.PI), silverMat, 0, 1.91, 0.20);
chain.rotation.z = Math.PI;
chain.scale.y = 0.70;
characterPart(new THREE.BoxGeometry(0.025,0.085,0.018), silverMat, 0, 1.755, 0.259);
characterPart(new THREE.BoxGeometry(0.060,0.020,0.018), silverMat, 0, 1.771, 0.259);
// Neck and right-arm tattoo textures are integrated into the mesh.
// Back-facing details remain visible in normal third-person gameplay.
for(const side of [-1,1]) {
  const pocket=profilePart([[0,-0.085],[0.065,-0.065],[0.08,0.03],[0.08,0.08],[0,0.08]],0.15,denimDark,side*0.15,0.99,-0.174);
  const stitch=characterPart(new THREE.BoxGeometry(0.12,0.009,0.014),denimThread,side*0.15,1.045,-0.188);
  stitch.rotation.z=side*0.12;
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
let cameraPitch = 0;
const joyRadius = 34;

function updateJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const length = Math.hypot(dx, dy);
  const scale = length > joyRadius ? joyRadius / length : 1;
  const x = dx * scale, y = dy * scale;
  stick.style.transform = `translate(${x}px, ${y}px)`;
  moveX = x / joyRadius;
  moveY = y / joyRadius;
}
joystick.addEventListener("pointerdown", event => {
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
lookButton.addEventListener("click", () => { cameraYaw = 0; });

// Drag on the open screen to rotate the third-person camera.
let lookPointerId = null;
let lastLookX = 0;
let lastLookY = 0;
root.addEventListener("pointerdown", event => {
  if (event.target.closest("#joystick, #look")) return;
  lookPointerId = event.pointerId;
  lastLookX = event.clientX;
  lastLookY = event.clientY;
  root.setPointerCapture(lookPointerId);
});
root.addEventListener("pointermove", event => {
  if (event.pointerId !== lookPointerId) return;
  const deltaX = event.clientX - lastLookX;
  const deltaY = event.clientY - lastLookY;
  cameraYaw -= deltaX * 0.006;
  // Arrastrar el dedo hacia arriba baja la cámara detrás del personaje y permite mirar al cielo.
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + deltaY * 0.008, -1.0, 1.2);
  lastLookX = event.clientX;
  lastLookY = event.clientY;
});
function stopLooking(event) {
  if (event.pointerId !== lookPointerId) return;
  lookPointerId = null;
}
root.addEventListener("pointerup", stopLooking);
root.addEventListener("pointercancel", stopLooking);

const clock = new THREE.Clock();
const desiredCamera = new THREE.Vector3();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  idleTime += delta;
  // Dead zone prevents tiny touch movements from drifting the character.
  const inputX = Math.abs(moveX) < 0.08 ? 0 : moveX;
  const inputY = Math.abs(moveY) < 0.08 ? 0 : moveY;
  const inputLength = Math.hypot(inputX, inputY);

  if (inputLength > 0) {
    walkTime += delta * 9;
    const stride = Math.sin(walkTime) * 0.48;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    leftArm.rotation.x = -stride * 0.72;
    rightArm.rotation.x = stride * 0.72;
    // Movement is relative to the camera: pushing up always moves toward the view.
    const cameraForward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const cameraRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const direction = cameraRight.multiplyScalar(inputX)
      .add(cameraForward.multiplyScalar(-inputY))
      .normalize();

    // Keep joystick pressure as walking speed instead of making every touch full speed.
    const strength = Math.min(inputLength, 1);
    player.position.addScaledVector(direction, 5 * strength * delta);
    player.rotation.y = Math.atan2(direction.x, direction.z);
    player.position.y = 0.12 + Math.abs(Math.sin(walkTime))*0.035;
    head.rotation.z = Math.sin(walkTime)*0.018;
    status.textContent = "Caminando por CDMX";
  } else {
    leftLeg.rotation.x *= 0.78;
    rightLeg.rotation.x *= 0.78;
    leftArm.rotation.x *= 0.78;
    rightArm.rotation.x *= 0.78;
    player.position.y = 0.12 + Math.sin(idleTime*2.1)*0.008;
    head.rotation.z *= 0.9;
    status.textContent = "Explorando la ciudad";
  }
  // Órbita de tercera persona: pitch negativo permite elevar la mirada hacia el cielo.
  const target = new THREE.Vector3(player.position.x, player.position.y + 1.35, player.position.z);
  const horizontalDistance = 6.2 * Math.cos(cameraPitch);
  desiredCamera.set(
    target.x + Math.sin(cameraYaw) * horizontalDistance,
    target.y + 6.2 * Math.sin(cameraPitch),
    target.z + Math.cos(cameraYaw) * horizontalDistance
  );
  camera.position.lerp(desiredCamera, 1 - Math.pow(0.001, delta));
  camera.lookAt(target);
  renderer.render(scene, camera);
}
animate();
loading.remove();

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
});