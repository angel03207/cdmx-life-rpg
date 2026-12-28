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

// Main character: stylized 3D streetwear look based on the user's two references.
const player = new THREE.Group();
const skinMat = new THREE.MeshStandardMaterial({ color: 0x9a6045, roughness: 0.82 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.9 });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0xb9c4c5, roughness: 0.95 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf4f3ed, roughness: 0.8 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x26734b, roughness: 0.7 });
const capMat = new THREE.MeshStandardMaterial({ color: 0x334b67, roughness: 0.85 });
const inkMat = new THREE.MeshStandardMaterial({ color: 0x292522, roughness: 0.95 });
const silverMat = new THREE.MeshStandardMaterial({ color: 0xbfc5c8, metalness: 0.75, roughness: 0.28 });
function characterPart(geometry, material, x, y, z, parent = player) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = true;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}
function limbBetween(a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = characterPart(new THREE.CapsuleGeometry(radius, Math.max(0.05, direction.length() - radius * 2), 4, 8), material,
    (start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
// Legs, relaxed slightly apart, baggy light jeans.
limbBetween([-0.2, 1.05, 0], [-0.25, 0.22, 0.02], 0.17, pantsMat);
limbBetween([0.2, 1.05, 0], [0.28, 0.22, 0.04], 0.17, pantsMat);
// White-green sneakers.
characterPart(new THREE.BoxGeometry(0.34, 0.17, 0.55), shoeMat, -0.25, 0.12, 0.17);
characterPart(new THREE.BoxGeometry(0.34, 0.17, 0.55), shoeMat, 0.28, 0.12, 0.19);
for (const x of [-0.25, 0.28]) {
  for (let i = -1; i <= 1; i++) characterPart(new THREE.BoxGeometry(0.035, 0.025, 0.34), greenMat, x + i * 0.075, 0.205, 0.17);
}
// White fitted tee and neck.
characterPart(new THREE.CapsuleGeometry(0.39, 0.66, 5, 12), shirtMat, 0, 1.48, 0);
characterPart(new THREE.CylinderGeometry(0.12, 0.13, 0.2, 12), skinMat, 0, 2.02, 0);
// Arms with visible dark tattoo bands.
limbBetween([-0.43, 1.78, 0], [-0.58, 1.15, 0.08], 0.13, skinMat);
limbBetween([0.43, 1.78, 0], [0.55, 1.16, 0.08], 0.13, skinMat);
for (const side of [-1, 1]) {
  const tattoo = characterPart(new THREE.TorusGeometry(0.132, 0.018, 5, 18), inkMat, side * 0.54, 1.36, 0.08);
  tattoo.rotation.x = Math.PI / 2;
  const tattoo2 = characterPart(new THREE.TorusGeometry(0.132, 0.014, 5, 18), inkMat, side * 0.57, 1.48, 0.08);
  tattoo2.rotation.x = Math.PI / 2;
}
// Hands.
characterPart(new THREE.SphereGeometry(0.12, 12, 10), skinMat, -0.59, 1.08, 0.1);
characterPart(new THREE.SphereGeometry(0.12, 12, 10), skinMat, 0.56, 1.08, 0.1);
// Head, ears, simple face.
characterPart(new THREE.SphereGeometry(0.29, 20, 16), skinMat, 0, 2.28, 0.015);
characterPart(new THREE.SphereGeometry(0.065, 10, 8), skinMat, -0.285, 2.28, 0);
characterPart(new THREE.SphereGeometry(0.065, 10, 8), skinMat, 0.285, 2.28, 0);
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x211b18 });
characterPart(new THREE.SphereGeometry(0.027, 8, 8), eyeMat, -0.105, 2.31, 0.27);
characterPart(new THREE.SphereGeometry(0.027, 8, 8), eyeMat, 0.105, 2.31, 0.27);
characterPart(new THREE.BoxGeometry(0.11, 0.025, 0.025), inkMat, 0, 2.19, 0.285);
// Backward blue cap: crown and brim point behind the character.
characterPart(new THREE.CylinderGeometry(0.27, 0.29, 0.16, 20), capMat, 0, 2.49, 0);
characterPart(new THREE.SphereGeometry(0.255, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat, 0, 2.55, 0);
characterPart(new THREE.BoxGeometry(0.32, 0.035, 0.2), capMat, 0, 2.48, -0.31);
// Silver chain and small cross.
const chain = characterPart(new THREE.TorusGeometry(0.19, 0.018, 6, 28, Math.PI), silverMat, 0, 1.91, 0.22);
chain.rotation.x = Math.PI / 2;
characterPart(new THREE.BoxGeometry(0.035, 0.13, 0.025), silverMat, 0, 1.78, 0.3);
characterPart(new THREE.BoxGeometry(0.09, 0.03, 0.025), silverMat, 0, 1.81, 0.3);
// Small neck tattoo marks.
for (let i = 0; i < 3; i++) characterPart(new THREE.BoxGeometry(0.025, 0.07, 0.012), inkMat, -0.06 + i * 0.06, 2.02, 0.12);
player.position.set(0, 0, 5);
scene.add(player);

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
  // Arrastrar el dedo hacia arriba inclina la vista hacia el cielo.
  cameraPitch = THREE.MathUtils.clamp(cameraPitch - deltaY * 0.008, -0.25, 1.25);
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
  // Dead zone prevents tiny touch movements from drifting the character.
  const inputX = Math.abs(moveX) < 0.08 ? 0 : moveX;
  const inputY = Math.abs(moveY) < 0.08 ? 0 : moveY;
  const inputLength = Math.hypot(inputX, inputY);

  if (inputLength > 0) {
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
    status.textContent = "Caminando por CDMX";
  } else {
    status.textContent = "Explorando la ciudad";
  }
  // Órbita real alrededor del personaje: pitch negativo mira hacia arriba.
  const target = new THREE.Vector3(player.position.x, player.position.y + 1.2, player.position.z);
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