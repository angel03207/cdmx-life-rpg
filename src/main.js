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

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
root.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x59634c, 2));
const sun = new THREE.DirectionalLight(0xffedcf, 2.2);
sun.position.set(-25, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: 0x667b62 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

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

// Player placeholder with a visible body and head.
const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.85, 4, 8), new THREE.MeshStandardMaterial({ color: 0x246b91 }));
body.position.y = 1.05;
body.castShadow = true;
player.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc98d68 }));
head.position.y = 1.9;
head.castShadow = true;
player.add(head);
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
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + deltaY * 0.008, -1.15, 0.75);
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
  const horizontalDistance = 8 * Math.cos(cameraPitch);
  desiredCamera.set(
    target.x + Math.sin(cameraYaw) * horizontalDistance,
    target.y + 8 * Math.sin(cameraPitch),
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