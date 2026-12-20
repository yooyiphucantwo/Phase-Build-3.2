import * as THREE from 'three';
import RAPIER from 'rapier';

const canvas = document.querySelector('#world');
const loadingScreen = document.querySelector('#loadingScreen');
const loadingCaption = document.querySelector('#loadingCaption');
const errorScreen = document.querySelector('#errorScreen');
const errorMessage = document.querySelector('#errorMessage');
const introCard = document.querySelector('#introCard');
const startButton = document.querySelector('#startButton');
const interactionPanel = document.querySelector('#interactionPanel');
const targetName = document.querySelector('#targetName');
const interactButton = document.querySelector('#interactButton');
const reticle = document.querySelector('.reticle');
const toast = document.querySelector('#toast');
const dateLabel = document.querySelector('#dateLabel');
const realTimeLabel = document.querySelector('#realTimeLabel');
const brandDate = document.querySelector('#brandDate');
const phaseLabel = document.querySelector('#phaseLabel');
const timeIcon = document.querySelector('#timeIcon');
const interactionText = document.querySelector('#interactionText');

let renderer;
let scene;
let camera;
let activeRoomRoot = null;
let activeRoomIndex = 0;
let roomPuzzleFound = new Set();
let roomPuzzleComplete = false;
let roomExitDoor = null;
const ROOM_META = [
  { name: 'Phòng sinh hoạt', objective: 'Khám phá ba món đồ nhỏ để tìm lối đi tiếp theo.', task: 'Tìm 3 kỷ vật' },
  { name: 'Phòng âm nhạc', objective: 'Khám phá ba nốt nhạc được giấu quanh căn phòng.', task: 'Tìm 3 nốt nhạc' },
  { name: 'Phòng riêng của Vy', objective: 'Tìm ba món phụ kiện được cất trong căn phòng.', task: 'Tìm 3 món đồ' },
  { name: 'Phòng kỷ niệm', objective: 'Khám phá ba bức ảnh lưu giữ những khoảnh khắc.', task: 'Tìm 3 tấm ảnh' },
  { name: 'Phòng sinh nhật', objective: 'Tìm ba món quà nhỏ trước khi buổi tiệc bắt đầu.', task: 'Chuẩn bị sinh nhật' }
];
let activeTarget = null;
let toastTimer = 0;
let started = false;
let lastSkyUpdate = 0;
let skyTexture;
let skyCanvas;
let skyContext;
let lampLight;
let lampGlow;
let lampEnabled = true;
let clockStart = performance.now();
let physicsWorld = null;
let physicsAccumulator = 0;
let heldPhysicsBindings = [];
let placementGrid = null;
let placementPreview = null;
let placementPlane = null;
let placementTarget = null;
let gridEnabled = true;
let clockGroup = null;
let clockOriginalPosition = null;
let clockOriginalQuaternion = null;
let clockHeld = false;
let gameClockOffsetMinutes = 0;
let clockMinuteHand = null;
let clockHourHand = null;
const GAME_DAY_SECONDS = 360;
let lastRealClockUpdate = 0;
const physicsBindings = [];
const animatedHinges = [];
let drawerAssembly = null;
let pointerDown = false;
let lastPointerX = 0;
let lastPointerY = 0;
let yaw = 0;
let pitch = -0.045;
const raycaster = new THREE.Raycaster();
const interactables = [];
const clock = new THREE.Clock();
const roomLights = [];
const isCoarsePointer = matchMedia('(pointer: coarse)').matches;

const COLORS = {
  wall: 0xf2e9e6,
  wallPink: 0xe9d4d9,
  trim: 0xfff8f4,
  rose: 0xb9829b,
  roseDark: 0x79546f,
  wood: 0x8d695c,
  woodLight: 0xc59b83,
  brass: 0xc5a06e,
  linen: 0xf5e8e1,
  lilac: 0xc9b8d5,
};

function showToast(message, duration = 2200) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), duration);
}

function setError(error) {
  console.error(error);
  loadingScreen.classList.add('is-hidden');
  errorMessage.textContent = error?.message || 'Hãy kiểm tra kết nối Internet và tải lại trang.';
  errorScreen.hidden = false;
}

function material(color, roughness = 0.78, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addToRoom(...objects) {
  const parent = activeRoomRoot || scene;
  for (const object of objects) parent.add(object);
}

function makeTexture(width, height, painter, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  painter(ctx, width, height);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function makeWoodTexture() {
  return makeTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#9c7667'; ctx.fillRect(0, 0, w, h);
    const plankH = 128;
    for (let y = 0; y < h; y += plankH) {
      ctx.fillStyle = y % (plankH * 2) === 0 ? '#a98270' : '#96705f';
      ctx.fillRect(0, y, w, plankH - 4);
      ctx.strokeStyle = 'rgba(53,31,26,.27)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y + plankH - 3); ctx.lineTo(w, y + plankH - 3); ctx.stroke();
      for (let x = (Math.floor(y / plankH) % 2) * 250; x < w; x += 500) {
        ctx.strokeStyle = 'rgba(64,38,29,.32)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + plankH - 4); ctx.stroke();
      }
      for (let i = 0; i < 18; i++) {
        const x = Math.random() * w; const yy = y + Math.random() * plankH;
        ctx.strokeStyle = `rgba(255,220,190,${Math.random() * .08})`;
        ctx.lineWidth = 1 + Math.random() * 2;
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.bezierCurveTo(x + 30, yy - 5, x + 60, yy + 6, x + 120, yy - 2); ctx.stroke();
      }
    }
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(42,27,25,${Math.random() * .08})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  }, 1.7, 1.7);
}

function makeWallpaperTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f3e9e5'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(179,136,151,.19)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let y = 16; y < h; y += 64) for (let x = 16; x < w; x += 64) {
      ctx.save(); ctx.translate(x, y); ctx.strokeStyle = 'rgba(181,127,151,.3)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.bezierCurveTo(14, -3, 8, 9, 0, 8); ctx.bezierCurveTo(-8, 9, -14, -3, 0, -8); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(180,132,148,.38)'; ctx.fill();
      ctx.restore();
    }
  }, 2.5, 1.5);
}

function makeFabricTexture(base = '#d5b5c3') {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${Math.random() * .07})`;
      ctx.lineWidth = 1;
      const x = Math.random() * w; const y = Math.random() * h;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3, y + 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.11)'; ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  }, 1, 1);
}

function makeSkyTexture() {
  skyCanvas = document.createElement('canvas');
  skyCanvas.width = 1024; skyCanvas.height = 512;
  skyContext = skyCanvas.getContext('2d');
  skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  paintSky(0);
  return skyTexture;
}

// One full cycle is exactly 6 minutes: the first 180 seconds are daytime,
// and the next 180 seconds are nighttime. The sine curve only softens sunrise
// and sunset; it does not change the duration of either half-cycle.
function getDaylightForPhase(phase) {
  const normalized = ((phase % 1) + 1) % 1;
  if (normalized >= 0.5) return 0;
  return 0.12 + 0.88 * Math.sin(normalized * Math.PI * 2);
}

function paintSky(phase) {
  const ctx = skyContext; const w = skyCanvas.width; const h = skyCanvas.height;
  const daylight = getDaylightForPhase(phase);
  const night = phase >= 0.5 ? 1 : 0;
  const top = mixColor('#25243f', '#91b9d4', daylight);
  const bottom = mixColor('#4a3b60', '#f6d5bb', daylight);
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, top); gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
  if (night > .24) {
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.7) % w; const y = (i * 61.3) % 300;
      ctx.fillStyle = `rgba(255,244,220,${night * (.22 + (i % 4) * .1)})`;
      ctx.beginPath(); ctx.arc(x, y, i % 9 === 0 ? 2.2 : 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = `rgba(255,244,210,${night * .82})`;
    ctx.beginPath(); ctx.arc(790, 110, 36, 0, Math.PI * 2); ctx.fill();
  }
  const dayProgress = Math.min(1, Math.max(0, phase * 2));
  const sunX = 180 + dayProgress * 620;
  ctx.fillStyle = `rgba(255,236,193,${daylight * .88})`;
  ctx.shadowColor = '#ffe6b8'; ctx.shadowBlur = 42;
  ctx.beginPath(); ctx.arc(sunX % w, 150, 34, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 270 + phase * 180) % (w + 220)) - 100;
    ctx.fillStyle = `rgba(255,255,255,${daylight * .22})`;
    ctx.beginPath(); ctx.ellipse(x, 115 + i * 26, 72, 16, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#65716d'; ctx.globalAlpha = .42;
  ctx.beginPath(); ctx.moveTo(0, 390); ctx.lineTo(130, 330); ctx.lineTo(240, 386); ctx.lineTo(390, 328); ctx.lineTo(570, 388); ctx.lineTo(720, 340); ctx.lineTo(900, 389); ctx.lineTo(1024, 350); ctx.lineTo(1024, 512); ctx.lineTo(0, 512); ctx.fill();
  ctx.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    const x = i * 94 + 20;
    ctx.fillStyle = '#52675f';
    ctx.fillRect(x, 390 + (i % 3) * 14, 5, 122);
    ctx.beginPath(); ctx.arc(x + 2, 385 + (i % 3) * 14, 27 + (i % 4) * 4, 0, Math.PI * 2); ctx.fill();
  }
  skyTexture.needsUpdate = true;
}

function mixColor(a, b, t) {
  const ca = new THREE.Color(a); const cb = new THREE.Color(b);
  return `#${ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1)).getHexString()}`;
}

function addMesh(geometry, mat, position, options = {}) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.name) mesh.name = options.name;
  addToRoom(mesh);
  return mesh;
}

function addBox(position, size, mat, options = {}) {
  return addMesh(new THREE.BoxGeometry(...size), mat, position, options);
}

function addCylinder(position, radiusTop, radiusBottom, height, mat, segments = 32, options = {}) {
  return addMesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), mat, position, options);
}

function addSphere(position, radius, mat, options = {}) {
  return addMesh(new THREE.SphereGeometry(radius, 28, 18), mat, position, options);
}

function addRoundedSlab(position, width, depth, thickness, radius, mat, options = {}) {
  const shape = new THREE.Shape();
  const x = -width / 2; const y = -depth / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y); shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + depth - radius); shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  shape.lineTo(x + radius, y + depth); shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  shape.lineTo(x, y + radius); shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: Math.min(.035, thickness * .18), bevelThickness: Math.min(.03, thickness * .16) });
  geometry.translate(0, 0, -thickness / 2);
  return addMesh(geometry, mat, position, { ...options, rotation: [-Math.PI / 2, 0, 0] });
}

function addInteractable(mesh, label, action, buttonLabel = 'Tương tác') {
  mesh.userData.interaction = { label, action, buttonLabel };
  interactables.push(mesh);
  return mesh;
}

function initializePhysicsWorld() {
  physicsWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  physicsWorld.timestep = 1 / 60;
  physicsWorld.integrationParameters.numSolverIterations = 8;
  // Room boundaries and the floor prevent dropped objects from escaping the room.
  addFixedBoxCollider([0, -.08, 0], [5, .08, 5], .92);
  addFixedBoxCollider([-4.9, 1.86, 0], [.1, 1.86, 5], .86);
  addFixedBoxCollider([4.9, 1.86, 0], [.1, 1.86, 5], .86);
  addFixedBoxCollider([0, 1.86, -4.9], [5, 1.86, .1], .86);
  addFixedBoxCollider([0, 1.86, 4.9], [5, 1.86, .1], .86);
}

function addFixedBoxCollider(position, halfExtents, friction = .8) {
  const body = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(position[0], position[1], position[2])
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(halfExtents[0], halfExtents[1], halfExtents[2]).setFriction(friction),
    body
  );
  return body;
}

function addPhysicsBinding(object, body, label, holdY = .42, halfHeight = .05) {
  const binding = { object, body, label, holdY, halfHeight };
  physicsBindings.push(binding);
  return binding;
}

function addPhysicsBook(position, color, label) {
  const group = new THREE.Group();
  const coverMat = material(color, .9);
  const pageMat = material(0xf3e9dc, .98);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(.46, .075, .30), coverMat);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(.425, .047, .272), pageMat);
  pages.position.y = .004;
  group.add(cover, pages);
  group.position.set(...position);
  addToRoom(group);

  const body = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position[0], position[1], position[2])
      .setLinearDamping(.32)
      .setAngularDamping(.48)
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(.23, .038, .15).setFriction(.84).setRestitution(.025).setDensity(.72),
    body
  );
  const binding = addPhysicsBinding(group, body, label, .42, .04);
  addInteractable(cover, label, () => togglePhysicsHold(binding), 'Cầm nắm');
  return binding;
}

function releasePhysicsBinding(binding, position = null) {
  const index = heldPhysicsBindings.indexOf(binding);
  if (index < 0) return;
  heldPhysicsBindings.splice(index, 1);
  if (position) binding.body.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
  binding.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  binding.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  binding.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  binding.body.wakeUp();
  showToast(`Đã thả ${binding.label.toLowerCase()}.`);
  if (activeTarget?.userData?.interaction?.label === binding.label) setInteractionButtonLabel('Cầm nắm');
  updateHandSlots();
}

function togglePhysicsHold(binding) {
  if (heldPhysicsBindings.includes(binding)) {
    releasePhysicsBinding(binding);
    return;
  }
  if (heldPhysicsBindings.length >= 2) {
    showToast('Hai tay đã cầm đủ đồ. Hãy đặt hoặc thả một món trước nhé.');
    return;
  }
  heldPhysicsBindings.push(binding);
  binding.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
  binding.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  binding.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  showToast(`Đang cầm ${binding.label.toLowerCase()} bằng ${heldPhysicsBindings.length === 1 ? 'tay trái' : 'tay phải'}.`);
  setInteractionButtonLabel('Thả đồ');
  updateHandSlots();
}

function updateHandSlots() {
  const left = document.querySelector('#handSlotLeft');
  const right = document.querySelector('#handSlotRight');
  if (!left || !right) return;
  left.textContent = heldPhysicsBindings[0] ? `✋ ${heldPhysicsBindings[0].label} · Thả` : '✋ Tay trái · Trống';
  right.textContent = heldPhysicsBindings[1] ? `✋ ${heldPhysicsBindings[1].label} · Thả` : '✋ Tay phải · Trống';
  left.classList.toggle('is-filled', Boolean(heldPhysicsBindings[0]));
  right.classList.toggle('is-filled', Boolean(heldPhysicsBindings[1]));
  const hasHeld = heldPhysicsBindings.length > 0;
  if (placementGrid) placementGrid.visible = hasHeld && gridEnabled;
  if (placementPreview) placementPreview.visible = hasHeld && gridEnabled && Boolean(placementTarget);
}

function releaseHandSlot(index) {
  const binding = heldPhysicsBindings[index];
  if (binding) releasePhysicsBinding(binding);
}

function placeHeldItemsAt(x, z) {
  if (!heldPhysicsBindings.length) return;
  const items = [...heldPhysicsBindings];
  items.forEach((binding, index) => {
    const offset = (index - (items.length - 1) / 2) * .28;
    releasePhysicsBinding(binding, new THREE.Vector3(x + offset, binding.halfHeight + .025, z));
  });
  placementTarget = null;
  if (placementPreview) placementPreview.visible = false;
  showToast('Đã đặt đồ đúng vào ô lưới đã chọn.');
}

function setInteractionButtonLabel(label) {
  interactionText.textContent = label;
}

function updatePhysics(delta) {
  if (!physicsWorld) return;
  const cameraDirection = new THREE.Vector3();
  const cameraRight = new THREE.Vector3();
  camera.getWorldDirection(cameraDirection);
  cameraRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  heldPhysicsBindings.forEach((binding, index) => {
    const side = index === 0 ? -1 : 1;
    const holdPosition = camera.position.clone()
      .addScaledVector(cameraDirection, 1.22)
      .addScaledVector(cameraRight, side * .25);
    holdPosition.y = Math.max(binding.holdY, holdPosition.y - .10);
    binding.body.setNextKinematicTranslation({ x: holdPosition.x, y: holdPosition.y, z: holdPosition.z });
  });

  physicsAccumulator = Math.min(physicsAccumulator + delta, 1 / 15);
  const step = 1 / 60;
  while (physicsAccumulator >= step) {
    physicsWorld.step();
    physicsAccumulator -= step;
  }
  for (const binding of physicsBindings) {
    const position = binding.body.translation();
    const rotation = binding.body.rotation();
    binding.object.position.set(position.x, position.y, position.z);
    binding.object.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  }
}

function updateFurnitureAnimations(delta) {
  for (const hinge of animatedHinges) {
    hinge.pivot.rotation.y = THREE.MathUtils.damp(hinge.pivot.rotation.y, hinge.targetAngle, 7, delta);
  }
  if (drawerAssembly) {
    drawerAssembly.position.z = THREE.MathUtils.damp(drawerAssembly.position.z, drawerAssembly.targetZ, 8, delta);
  }
}

function updateRealClock() {
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const dateText = `${day}/${month}/${year}`;
  const timeText = new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(now);
  dateLabel.textContent = dateText;
  realTimeLabel.textContent = `${timeText} · GIỜ THỰC`;
  brandDate.textContent = dateText;
}

function buildRoom() {
  activeRoomRoot = new THREE.Group();
  activeRoomRoot.name = 'room-01-living';
  scene.add(activeRoomRoot);
  const woodTexture = makeWoodTexture();
  const wallpaper = makeWallpaperTexture();
  const fabric = makeFabricTexture('#d8bac8');
  const linen = makeFabricTexture('#f0e2dc');
  const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture, roughness: .76 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallpaper, color: 0xffffff, roughness: .91 });
  const pinkWallMat = material(COLORS.wallPink, .88);
  const trimMat = material(COLORS.trim, .52);
  const woodMat = material(COLORS.wood, .68);
  const paleWoodMat = material(COLORS.woodLight, .7);
  const brassMat = new THREE.MeshStandardMaterial({ color: COLORS.brass, metalness: .72, roughness: .32 });
  const darkWoodMat = material(0x654a46, .55);

  // Floor and soft ceiling.
  addMesh(new THREE.PlaneGeometry(10, 10), floorMat, [0, 0, 0], { rotation: [-Math.PI / 2, 0, 0], receiveShadow: true, castShadow: false });
  addBox([0, 3.72, 0], [10, .18, 10], material(0xf8f0eb, .9), { castShadow: false });
  addBox([0, 3.56, 0], [9.8, .07, 9.8], trimMat, { castShadow: false });

  // Left and right walls, with wainscoting and cornices.
  for (const side of [-1, 1]) {
    addBox([side * 4.92, 1.86, 0], [.18, 3.72, 10], wallMat, { castShadow: false });
    addBox([side * 4.81, .57, 0], [.08, 1.14, 9.75], pinkWallMat, { castShadow: false });
    addBox([side * 4.76, 1.16, 0], [.12, .075, 9.76], trimMat, { castShadow: false });
    addBox([side * 4.76, 3.48, 0], [.13, .12, 9.76], trimMat, { castShadow: false });
    for (let z = -4.2; z <= 4.2; z += 1.4) {
      addBox([side * 4.735, .58, z], [.035, .83, 1.22], material(0xeedfe1, .8), { castShadow: false });
    }
  }

  // Back wall at z=-4.92, leaving a wide window opening.
  const wallZ = -4.92;
  addBox([-3.12, 1.86, wallZ], [3.76, 3.72, .18], wallMat, { castShadow: false });
  addBox([3.12, 1.86, wallZ], [3.76, 3.72, .18], wallMat, { castShadow: false });
  addBox([0, .59, wallZ], [2.48, 1.18, .18], pinkWallMat, { castShadow: false });
  addBox([0, 3.39, wallZ], [2.48, .66, .18], wallMat, { castShadow: false });
  addBox([0, 1.19, wallZ - .02], [9.75, .08, .12], trimMat, { castShadow: false });
  addBox([0, 3.55, wallZ - .02], [9.75, .12, .12], trimMat, { castShadow: false });

  // Front wall with a central decorative door.
  addBox([0, 1.86, 4.92], [10, 3.72, .18], wallMat, { castShadow: false });
  addBox([0, .58, 4.81], [9.78, 1.16, .08], pinkWallMat, { castShadow: false });
  addBox([0, 1.18, 4.75], [9.78, .08, .12], trimMat, { castShadow: false });
  addBox([0, 3.52, 4.75], [9.78, .12, .12], trimMat, { castShadow: false });

  // Window: frame, muntins, transparent glass, and animated sky beyond it.
  const sky = addMesh(new THREE.PlaneGeometry(2.55, 1.88), new THREE.MeshBasicMaterial({ map: makeSkyTexture() }), [0, 2.17, -5.34], { castShadow: false, receiveShadow: false });
  sky.material.side = THREE.DoubleSide;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.47, 1.78), new THREE.MeshPhysicalMaterial({ color: 0xd9e6ec, roughness: .13, metalness: .08, transmission: .14, transparent: true, opacity: .26, side: THREE.DoubleSide }));
  glass.position.set(0, 2.17, -4.79); glass.receiveShadow = false; addToRoom(glass);
  for (const x of [-1.33, 1.33]) addBox([x, 2.17, -4.72], [.12, 2.04, .15], trimMat);
  for (const y of [1.15, 3.19]) addBox([0, y, -4.72], [2.78, .12, .15], trimMat);
  addBox([0, 2.17, -4.68], [.065, 1.93, .13], trimMat);
  addBox([0, 2.17, -4.67], [2.63, .065, .13], trimMat);
  addBox([0, 1.09, -4.55], [3.05, .14, .36], paleWoodMat);
  addBox([0, 1.01, -4.54], [3.12, .055, .4], trimMat);
  // Window curtains with soft folds.
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xe8cbd4, roughness: .96, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const curtain = addBox([side * 1.52, 2.15, -4.62], [.28, 2.18, .22], curtainMat);
    curtain.rotation.z = side * -.045;
    for (let i = 0; i < 4; i++) addBox([side * (1.4 + i * .075), 2.15, -4.48], [.025, 2.03, .08], material(0xf5dfe5, .98), { castShadow: false });
  }

  // Door and brass handle at the front wall.
  addBox([0, 1.48, 4.79], [1.28, 2.72, .12], darkWoodMat);
  addBox([0, 1.48, 4.7], [1.12, 2.56, .04], material(0x8c626d, .65));
  for (const x of [-.43, .43]) addBox([x, 1.5, 4.665], [.045, 2.36, .035], brassMat, { castShadow: false });
  addBox([0, 2.62, 4.665], [.9, .045, .035], brassMat, { castShadow: false });
  addSphere([.43, 1.35, 4.59], .065, brassMat);

  // Wall details and skirting boards.
  for (const side of [-1, 1]) {
    addBox([side * 4.78, .12, 0], [.17, .22, 9.82], trimMat, { castShadow: false });
    addBox([side * 4.78, 3.62, 0], [.17, .14, 9.82], trimMat, { castShadow: false });
  }
  addBox([0, .12, -4.78], [9.82, .22, .17], trimMat, { castShadow: false });
  addBox([0, .12, 4.78], [9.82, .22, .17], trimMat, { castShadow: false });

  // Central rug, bordered and stitched.
  const rug = addRoundedSlab([0, .035, .85], 4.5, 3.15, .055, .22, material(0xb88da4, .98));
  const rugInner = addRoundedSlab([0, .064, .85], 4.18, 2.83, .012, .18, material(0xd7b8c4, .99));
  for (const x of [-1.92, 1.92]) addBox([x, .073, .85], [.018, .008, 2.52], material(0xa77691, .98), { castShadow: false });
  for (const z of [-.38, 2.08]) addBox([0, .073, z], [3.84, .008, .018], material(0xa77691, .98), { castShadow: false });

  // Bed on the right side, fully modeled with frame, headboard, mattress, quilt and pillows.
  const bedX = 2.53; const bedZ = -1.47;
  addBox([bedX, .36, bedZ], [2.12, .48, 3.45], woodMat);
  addBox([bedX, .61, bedZ], [2.18, .18, 3.52], paleWoodMat);
  addBox([bedX, .91, -3.08], [2.24, 1.12, .22], material(0x9d7187, .72));
  addBox([bedX, 1.38, -3.08], [1.86, .08, .035], brassMat, { castShadow: false });
  addRoundedSlab([bedX, .77, bedZ], 2.02, 3.27, .34, .15, material(0xf7ece7, .94));
  addRoundedSlab([bedX, .96, -1.66], 2.03, 2.55, .12, .14, new THREE.MeshStandardMaterial({ map: fabric, roughness: .98 }));
  addRoundedSlab([bedX, 1.03, -2.63], 2.02, .74, .13, .14, new THREE.MeshStandardMaterial({ map: linen, roughness: .98 }));
  for (const x of [bedX - .48, bedX + .48]) {
    const pillow = addRoundedSlab([x, 1.13, -2.7], .78, .55, .18, .18, material(0xfff8f1, .98));
    pillow.rotation.y = x < bedX ? -.04 : .04;
  }
  for (const x of [bedX - .88, bedX + .88]) for (const z of [-2.9, -.05]) addBox([x, .22, z], [.14, .42, .14], brassMat);
  // Quilted seams and a decorative throw at the foot.
  for (let x = bedX - .82; x <= bedX + .82; x += .41) addBox([x, 1.03, -.72], [.012, .008, 1.42], material(0xc79aac, .95), { castShadow: false });
  addRoundedSlab([bedX, 1.12, -.12], 1.96, .42, .06, .12, material(0xb58ba4, .98));

  addFixedBoxCollider([bedX, .36, bedZ], [1.06, .24, 1.72], .9);
  addFixedBoxCollider([bedX, .77, -1.66], [1.01, .17, 1.62], .92);

  // Bedside table.
  const tableX = 3.94; const tableZ = -2.75;
  addBox([tableX, .64, tableZ], [.78, .12, .72], paleWoodMat);
  // Open-frame cabinet so the sliding drawer is a real visible assembly, not a panel over a solid block.
  for (const x of [tableX - .30, tableX + .30]) addBox([x, .36, tableZ], [.07, .47, .6], woodMat);
  addBox([tableX, .16, tableZ], [.66, .07, .6], woodMat);
  addBox([tableX, .76, tableZ], [.68, .07, .62], woodMat);
  for (const z of [tableZ - .25, tableZ + .25]) addBox([tableX, .36, z], [.66, .45, .06], woodMat);
  drawerAssembly = new THREE.Group();
  drawerAssembly.position.set(tableX, .51, tableZ - .27);
  drawerAssembly.targetZ = 0;
  addToRoom(drawerAssembly);
  const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(.55, .18, .045), material(0xae7f8e, .7));
  drawerFront.position.set(0, 0, 0);
  drawerAssembly.add(drawerFront);
  const drawerBottom = new THREE.Mesh(new THREE.BoxGeometry(.51, .035, .43), paleWoodMat);
  drawerBottom.position.set(0, -.105, .20);
  drawerAssembly.add(drawerBottom);
  for (const x of [-.25, .25]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(.035, .13, .43), woodMat);
    side.position.set(x, -.045, .20); drawerAssembly.add(side);
  }
  const drawerKnob = new THREE.Mesh(new THREE.SphereGeometry(.045, 18, 12), brassMat);
  drawerKnob.position.set(0, 0, -.032); drawerAssembly.add(drawerKnob);
  let drawerOpen = false;
  addInteractable(drawerFront, 'Ngăn kéo tủ đầu giường', () => {
    drawerOpen = !drawerOpen;
    drawerAssembly.targetZ = drawerOpen ? -.34 : 0;
    showToast(drawerOpen ? 'Đã kéo ngăn kéo ra.' : 'Đã đóng ngăn kéo.');
  }, 'Mở / đóng');
  addFixedBoxCollider([tableX, .64, tableZ], [.39, .06, .36], .85);

  // A detailed lamp: turned stem, brass collar, pleated shade, warm bulb.
  const lampGroup = new THREE.Group();
  lampGroup.position.set(tableX, .71, tableZ);
  addToRoom(lampGroup);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(.19, .22, .055, 40), brassMat); lampBase.position.y = .04; lampGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, .48, 20), paleWoodMat); lampStem.position.y = .3; lampGroup.add(lampStem);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.12, .09, .08, 28), brassMat); collar.position.y = .53; lampGroup.add(collar);
  const shadeGeo = new THREE.LatheGeometry([
    new THREE.Vector2(.07, 0), new THREE.Vector2(.1, .06), new THREE.Vector2(.17, .22), new THREE.Vector2(.25, .43), new THREE.Vector2(.28, .48)
  ], 48);
  const shade = new THREE.Mesh(shadeGeo, material(0xf1d6cc, .92, { side: THREE.DoubleSide })); shade.position.y = .56; lampGroup.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.055, 18, 12), new THREE.MeshStandardMaterial({ color: 0xffe6ac, emissive: 0xffc66e, emissiveIntensity: 1.4 })); bulb.position.y = .58; lampGroup.add(bulb);
  lampLight = new THREE.PointLight(0xffc98e, 1.25, 4.8, 1.7); lampLight.position.set(tableX, 1.72, tableZ); lampLight.castShadow = false; addToRoom(lampLight); roomLights.push(lampLight);
  lampGlow = bulb;
  for (const child of lampGroup.children) addInteractable(child, 'Đèn ngủ', toggleLamp);

  // Desk and its rounded details by the left window side.
  const deskX = -2.85; const deskZ = -2.55;
  addRoundedSlab([deskX, .94, deskZ], 2.0, .88, .13, .09, paleWoodMat);
  for (const x of [deskX - .83, deskX + .83]) for (const z of [deskZ - .31, deskZ + .31]) addBox([x, .46, z], [.1, .92, .1], woodMat);
  addBox([deskX, .73, deskZ + .33], [1.65, .32, .07], woodMat);
  // Portable notebooks use Rapier rigid bodies and rest on the desk collider.
  addFixedBoxCollider([deskX, .94, deskZ], [.99, .065, .43], .88);
  addPhysicsBook([deskX - .56, 1.105, deskZ - .16], 0x9b7897, 'Sổ tay tím');
  addPhysicsBook([deskX, 1.105, deskZ - .16], 0xd5a6ae, 'Sổ tay hồng');
  addPhysicsBook([deskX + .56, 1.105, deskZ - .16], 0xc1b0d1, 'Sổ tay lavender');
  addRoundedSlab([deskX + .48, 1.025, deskZ - .08], .55, .43, .025, .04, material(0xf4e6d9, .9));
  for (let i = 0; i < 3; i++) addCylinder([deskX + .72 + i * .045, 1.24, deskZ + .18], .022, .022, .36, material([0x9b718c, 0x766c89, 0xc18f82][i]), 12, { rotation: [0, 0, -.12 + i * .1] });
  addCylinder([deskX - .7, 1.2, deskZ + .18], .1, .1, .23, material(0xb98c9b), 24);

  // Wooden chair: four legs meet the underside of the seat; two uprights physically connect the backrest.
  const chairGroup = new THREE.Group();
  addToRoom(chairGroup);
  const chairWood = material(0x98715f, .82);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(.76, .12, .70), material(0xb98f9c, .92));
  chairSeat.position.set(0, 0, 0); chairGroup.add(chairSeat);
  for (const x of [-.29, .29]) for (const z of [-.25, .25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.075, .48, .075), chairWood);
    leg.position.set(x, -.30, z);
    chairGroup.add(leg);
  }
  // Backrest is a solid wooden panel with two uprights that overlap the seat/back panel, leaving no visual gap.
  for (const x of [-.29, .29]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(.075, .68, .075), chairWood);
    upright.position.set(x, .37, -.285);
    chairGroup.add(upright);
  }
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(.68, .48, .085), chairWood);
  chairBack.position.set(0, .52, -.285);
  chairGroup.add(chairBack);
  const chairPosition = [deskX, .56, deskZ + 1.06];
  chairGroup.position.set(...chairPosition);
  const chairBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...chairPosition)
      .setLinearDamping(.72)
      .setAngularDamping(.92)
      .lockRotations()
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(.39, .56, .37).setFriction(.92).setRestitution(.015).setDensity(1.4),
    chairBody
  );
  const chairBinding = addPhysicsBinding(chairGroup, chairBody, 'Ghế gỗ', .88, .56);
  addInteractable(chairSeat, 'Ghế gỗ', () => togglePhysicsHold(chairBinding), 'Cầm nắm');
  addInteractable(chairBack, 'Ghế gỗ', () => togglePhysicsHold(chairBinding), 'Cầm nắm');

  // Wardrobe on the left wall: framed doors, rails, top crown and brass handles.
  const wardrobeX = -4.23; const wardrobeZ = .05;
  // Cabinet shell is built from panels, leaving the front open for working hinged doors.
  for (const z of [wardrobeZ - .84, wardrobeZ + .84]) addBox([wardrobeX, 1.55, z], [1.08, 2.85, .10], paleWoodMat);
  addBox([wardrobeX - .51, 1.55, wardrobeZ], [.08, 2.85, 1.62], paleWoodMat);
  addBox([wardrobeX, 2.98, wardrobeZ], [1.08, .14, 1.78], woodMat);
  addBox([wardrobeX, .12, wardrobeZ], [1.08, .18, 1.78], woodMat);
  // Two hinged doors open away from the cabinet center and reveal the hanging clothes.
  function createWardrobeDoor(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(wardrobeX + .57, .22, wardrobeZ + sign * .81);
    addToRoom(pivot);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(.055, 2.54, .79), material(0xc8a8ae, .72));
    panel.position.set(0, 1.33, -sign * .395);
    pivot.add(panel);
    const inset = new THREE.Mesh(new THREE.BoxGeometry(.025, 2.26, .59), material(0xe4cbd0, .8));
    inset.position.set(.038, 1.33, -sign * .395);
    pivot.add(inset);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.055, 18, 12), brassMat);
    knob.position.set(.09, 1.32, -sign * .29);
    pivot.add(knob);
    const state = { pivot, targetAngle: 0, sign, isOpen: false };
    animatedHinges.push(state);
    addInteractable(panel, 'Cánh tủ quần áo', () => {
      state.isOpen = !state.isOpen;
      state.targetAngle = state.isOpen ? -sign * 1.08 : 0;
      showToast(state.isOpen ? 'Cửa tủ đã mở.' : 'Cửa tủ đã đóng.');
    }, 'Mở / đóng');
  }
  createWardrobeDoor(-1);
  createWardrobeDoor(1);
  // Hanging dresses and a clothing rail are intentionally visible when the doors open.
  addCylinder([wardrobeX - .03, 2.54, wardrobeZ], .035, .035, 1.45, brassMat, 20, { rotation: [0, 0, Math.PI / 2] });
  for (let i = 0; i < 4; i++) {
    const x = wardrobeX - .38 + i * .23;
    addCylinder([x, 2.34, wardrobeZ - .18], .018, .018, .34, material(0x9a7489), 12);
    const dress = addMesh(new THREE.ConeGeometry(.17, .66, 5), material([0xb98da7, 0xe5c9d0, 0xaaa0c9, 0xd8b29f][i], .95), [x, 1.82, wardrobeZ - .18]);
    dress.scale.x = 1.05;
  }

  // Sofa near the front-left quarter.
  const sofaX = -1.75; const sofaZ = 2.75;
  addBox([sofaX, .52, sofaZ], [2.45, .55, .92], material(0xb68ea7, .96));
  addBox([sofaX, .95, sofaZ + .36], [2.5, .95, .24], material(0xb68ea7, .96));
  for (const x of [sofaX - 1.17, sofaX + 1.17]) addRoundedSlab([x, .8, sofaZ], .28, .88, .6, .12, material(0xc69db3, .98));
  for (const x of [sofaX - .68, sofaX, sofaX + .68]) {
    const cushion = addRoundedSlab([x, 1.05, sofaZ + .12], .62, .54, .16, .12, material(0xe6d1d8, .99));
    cushion.rotation.y = x === sofaX ? 0 : (x < sofaX ? -.08 : .08);
  }
  for (const x of [sofaX - .92, sofaX + .92]) for (const z of [sofaZ - .3, sofaZ + .3]) addBox([x, .21, z], [.11, .4, .11], darkWoodMat);
  addFixedBoxCollider([sofaX, .52, sofaZ], [1.225, .275, .46], .94);
  addFixedBoxCollider([sofaX, .95, sofaZ + .36], [1.25, .475, .12], .94);

  // Coffee table moved right to leave a visible, walk-free gap beside the sofa.
  const coffeeTableX = .55; const coffeeTableZ = 2.3;
  addCylinder([coffeeTableX, .54, coffeeTableZ], .74, .68, .13, paleWoodMat, 56);
  addCylinder([coffeeTableX, .29, coffeeTableZ], .13, .24, .4, woodMat, 32);
  addCylinder([coffeeTableX, .1, coffeeTableZ], .46, .48, .12, darkWoodMat, 40);
  addFixedBoxCollider([coffeeTableX, .54, coffeeTableZ], [.74, .065, .74], .9);
  // Decorative tray and flowers on the coffee table.
  addCylinder([coffeeTableX, .63, coffeeTableZ], .25, .25, .035, material(0xe8d7d1), 32);
  addCylinder([coffeeTableX, .73, coffeeTableZ], .07, .07, .2, material(0x96788b, .35, { metalness: .15 }), 24);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5;
    addSphere([coffeeTableX + Math.cos(a) * .15, .83, coffeeTableZ + Math.sin(a) * .15], .09, material(i % 2 ? 0xe9b7c5 : 0xf3d7d7, .96));
  }

  // Floor plant, with broad leaves made from scaled spheres and curved stems.
  addCylinder([-3.88, .24, 3.25], .34, .28, .48, material(0xb9829b), 32);
  addCylinder([-3.88, .49, 3.25], .24, .24, .04, material(0x4d393f), 32);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    const leaf = addSphere([-3.88 + Math.cos(a) * .2, .92 + (i % 3) * .08, 3.25 + Math.sin(a) * .2], .13, material(0x718d76, .95));
    leaf.scale.set(.7, 2.5, .55); leaf.rotation.z = Math.cos(a) * .4; leaf.rotation.x = Math.sin(a) * .4;
  }

  // Wall art, small framed illustrations and a decorative shelf.
  addBox([-2.6, 2.62, -4.78], [1.05, .83, .08], brassMat);
  addBox([-2.6, 2.62, -4.72], [.94, .72, .025], material(0xf5deda));
  const art = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f3dfe0'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b787a0'; ctx.beginPath(); ctx.arc(130, 115, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b7c4'; ctx.beginPath(); ctx.arc(150, 100, 35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#758c75'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(128, 158); ctx.quadraticCurveTo(90, 190, 76, 218); ctx.stroke();
    ctx.fillStyle = '#758c75'; ctx.beginPath(); ctx.ellipse(81, 182, 28, 12, -.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d687c'; ctx.font = '18px Georgia'; ctx.textAlign = 'center'; ctx.fillText('little things', 128, 242);
  });
  const artPlane = addMesh(new THREE.PlaneGeometry(.88, .66), new THREE.MeshBasicMaterial({ map: art }), [-2.6, 2.62, -4.698], { castShadow: false, receiveShadow: false });
  artPlane.userData.interaction = { label: 'Bức tranh nhỏ', action: () => showToast('Một góc nhỏ được giữ lại cho những điều dễ thương.') };
  interactables.push(artPlane);
  addBox([2.1, 2.55, -4.78], [1.25, .11, .36], paleWoodMat);
  for (let i = 0; i < 3; i++) {
    addBox([1.75 + i * .34, 2.79, -4.7], [.22, .36, .18], material([0x99768c, 0xc6a5b6, 0x9a879f][i]));
  }

  // Interactive wall clock: starts synchronized to the independent day/night cycle.
  clockGroup = new THREE.Group();
  clockGroup.position.set(2.75, 2.55, 4.68);
  clockOriginalPosition = clockGroup.position.clone();
  clockOriginalQuaternion = clockGroup.quaternion.clone();
  addToRoom(clockGroup);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .055, 48), brassMat);
  clockRim.rotation.x = Math.PI / 2; clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(.425, .425, .065, 48), material(0xf1dfd9, .82));
  clockFace.rotation.x = Math.PI / 2; clockFace.position.z = -.012; clockGroup.add(clockFace);
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    const isHourMark = i % 5 === 0;
    const tickLength = isHourMark ? .078 : .035;
    const tickWidth = isHourMark ? .022 : .010;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(tickWidth, tickLength, .009),
      isHourMark ? darkWoodMat : material(0x9c7b78, .72)
    );
    tick.position.set(Math.sin(a) * .355, Math.cos(a) * .355, .045);
    tick.rotation.z = -a;
    clockGroup.add(tick);
  }

  // Clear, upright Arabic numerals are painted onto a transparent dial overlay.
  const numeralCanvas = document.createElement('canvas');
  numeralCanvas.width = 512;
  numeralCanvas.height = 512;
  const numeralContext = numeralCanvas.getContext('2d');
  numeralContext.clearRect(0, 0, 512, 512);
  numeralContext.textAlign = 'center';
  numeralContext.textBaseline = 'middle';
  numeralContext.font = '600 48px Georgia, serif';
  numeralContext.fillStyle = '#493638';
  numeralContext.strokeStyle = 'rgba(255,248,242,.9)';
  numeralContext.lineWidth = 3;
  for (let number = 1; number <= 12; number++) {
    const angle = number * Math.PI / 6;
    const x = 256 + Math.sin(angle) * 174;
    const y = 256 - Math.cos(angle) * 174;
    numeralContext.strokeText(String(number), x, y);
    numeralContext.fillText(String(number), x, y);
  }
  const numeralTexture = new THREE.CanvasTexture(numeralCanvas);
  numeralTexture.colorSpace = THREE.SRGBColorSpace;
  numeralTexture.anisotropy = 8;
  const numeralDial = new THREE.Mesh(
    new THREE.PlaneGeometry(.78, .78),
    new THREE.MeshBasicMaterial({
      map: numeralTexture,
      transparent: true,
      alphaTest: .06,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  numeralDial.position.z = .052;
  clockGroup.add(numeralDial);

  // Contrasting hour and minute hands pivot from the same central spindle.
  clockHourHand = new THREE.Group();
  clockHourHand.position.z = .064;
  clockGroup.add(clockHourHand);
  const hourHandMesh = new THREE.Mesh(new THREE.BoxGeometry(.046, .205, .014), darkWoodMat);
  hourHandMesh.position.y = .082;
  clockHourHand.add(hourHandMesh);

  clockMinuteHand = new THREE.Group();
  clockMinuteHand.position.z = .079;
  clockGroup.add(clockMinuteHand);
  const minuteHandMesh = new THREE.Mesh(new THREE.BoxGeometry(.026, .305, .012), darkWoodMat);
  minuteHandMesh.position.y = .125;
  clockMinuteHand.add(minuteHandMesh);

  const clockPin = new THREE.Mesh(new THREE.SphereGeometry(.035, 18, 12), brassMat);
  clockPin.position.z = .098;
  clockGroup.add(clockPin);
  addInteractable(clockFace, 'Đồng hồ treo tường', () => pickUpWallClock(), 'Cầm chỉnh giờ');

  // Placement grid: activated while carrying an item; ray targeting selects a half-metre floor cell.
  placementGrid = new THREE.GridHelper(9, 18, 0xd5a2b7, 0xb991a7);
  placementGrid.position.y = .018;
  placementGrid.material.transparent = true;
  placementGrid.material.opacity = .58;
  placementGrid.visible = false;
  addToRoom(placementGrid);
  placementPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  placementPlane.rotation.x = -Math.PI / 2;
  placementPlane.position.y = .012;
  placementPlane.visible = true;
  addToRoom(placementPlane);
  placementPreview = new THREE.Mesh(
    new THREE.BoxGeometry(.48, .018, .48),
    new THREE.MeshBasicMaterial({ color: 0xe7a8c1, transparent: true, opacity: .42, depthWrite: false })
  );
  placementPreview.visible = false;
  addToRoom(placementPreview);

  // Soft decorative string lights over the bed wall.
  const wire = new THREE.Mesh(new THREE.TorusGeometry(1.15, .012, 6, 80, Math.PI), material(0x8c6e7c));
  wire.position.set(2.65, 3.08, -4.73); wire.rotation.set(0, 0, Math.PI); wire.scale.set(1.2, .65, 1); addToRoom(wire);
  for (let i = 0; i < 9; i++) {
    const x = 1.28 + i * .34; const y = 2.87 + Math.sin(i / 8 * Math.PI) * .34;
    const bulb = addSphere([x, y, -4.65], .038, new THREE.MeshStandardMaterial({ color: 0xffedc7, emissive: 0xffcc85, emissiveIntensity: .8 }));
    bulb.castShadow = false;
  }

  // A small stool and folded blanket at the near-right side.
  addCylinder([3.96, .37, 1.13], .42, .46, .18, material(0xc9a5b5), 40);
  for (let i = 0; i < 3; i++) addBox([3.96 + Math.cos(i * 2.1) * .25, .18, 1.13 + Math.sin(i * 2.1) * .25], [.07, .36, .07], woodMat);
  addRoundedSlab([3.86, .49, 1.1], .56, .34, .09, .08, material(0xe7d2d7, .99));

  return { sky };
}


function updateRoomHud() {
  const meta = ROOM_META[activeRoomIndex];
  const title = document.querySelector('#roomName');
  const objective = document.querySelector('#roomObjective');
  const progress = document.querySelector('#roomProgress');
  const number = document.querySelector('#roomNumber');
  if (!meta || !title || !objective || !progress || !number) return;
  title.textContent = meta.name;
  objective.textContent = roomPuzzleComplete ? (activeRoomIndex === 4 ? 'Căn phòng sinh nhật đã sẵn sàng.' : 'Đã mở khóa lối đi tiếp theo. Hãy tìm cánh cửa.') : meta.objective;
  progress.textContent = `${roomPuzzleFound.size} / 3 · ${meta.task}`;
  number.textContent = `PHÒNG ${activeRoomIndex + 1} / 5`;
}

function completeRoomTask(taskIndex, label) {
  if (roomPuzzleFound.has(taskIndex)) {
    showToast(`${label} đã được khám phá rồi.`);
    return;
  }
  roomPuzzleFound.add(taskIndex);
  showToast(`Đã khám phá: ${label}. (${roomPuzzleFound.size}/3)`);
  if (roomPuzzleFound.size >= 3) {
    roomPuzzleComplete = true;
    updateRoomHud();
    showToast(activeRoomIndex === 4 ? 'Buổi tiệc sinh nhật đã sẵn sàng!' : 'Đã mở khóa cánh cửa tiếp theo!', 3200);
  } else {
    updateRoomHud();
  }
}

function addPuzzleOrb(position, label, color, index, shape = 'orb') {
  const group = new THREE.Group();
  if (shape === 'note') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .34, 12), material(0x49364e, .65));
    stem.position.set(.12, .13, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 14), material(color, .35, { metalness: .18, emissive: color, emissiveIntensity: .18 }));
    head.scale.set(1.25, .78, .8); head.position.set(-.015, -.02, 0); group.add(stem, head);
    const flag = new THREE.Mesh(new THREE.TorusGeometry(.12, .035, 8, 24, Math.PI * 1.2), material(color, .4));
    flag.position.set(.12, .23, 0); flag.rotation.z = -.45; group.add(flag);
  } else if (shape === 'frame') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(.62, .72, .09), material(0xb58a69, .55, { metalness: .12 }));
    const picture = new THREE.Mesh(new THREE.BoxGeometry(.51, .61, .02), material(color, .9)); picture.position.z = .056;
    const portrait = new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 14), material(0xf0c8bb, .94)); portrait.position.set(0, .08, .075); portrait.scale.set(.8, 1.15, .25);
    group.add(frame, picture, portrait);
  } else if (shape === 'gift') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(.43, .34, .37), material(color, .72));
    const lid = new THREE.Mesh(new THREE.BoxGeometry(.48, .08, .42), material(0xf3d9e1, .58)); lid.position.y = .20;
    const ribbonV = new THREE.Mesh(new THREE.BoxGeometry(.07, .43, .39), material(0xc19bb7, .48));
    const ribbonH = new THREE.Mesh(new THREE.BoxGeometry(.46, .07, .07), material(0xc19bb7, .48));
    const bow1 = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 8, 20, Math.PI * 1.6), material(0xc19bb7, .48)); bow1.position.set(-.06,.28,0); bow1.rotation.z=.4;
    const bow2 = bow1.clone(); bow2.position.x=.06; bow2.rotation.z=-.4;
    group.add(box, lid, ribbonV, ribbonH, bow1, bow2);
  } else if (shape === 'keepsake') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.24, .28, .08, 32), material(0xd4b2c1, .45));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.19, 1), material(color, .24, { metalness:.35, emissive:color, emissiveIntensity:.16 })); gem.position.y=.19;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.25,.018,8,40), material(0xd8b57d,.32,{metalness:.6})); ring.rotation.x=Math.PI/2; ring.position.y=.05;
    group.add(base,gem,ring);
  } else {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.19, .22, .13, 32), material(0xe8d2dc, .65));
    const orb = new THREE.Mesh(new THREE.SphereGeometry(.16, 24, 18), material(color, .24, { metalness: .18, emissive: color, emissiveIntensity: .24 })); orb.position.y = .18;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(.24, .018, 8, 36), material(0xe8c993, .35, { metalness: .45 })); halo.rotation.x = Math.PI / 2; halo.position.y = .13;
    group.add(pedestal, orb, halo);
  }
  group.position.set(...position);
  addToRoom(group);
  const hitMesh = group.children.find(child => child.isMesh) || group;
  addInteractable(hitMesh, label, () => completeRoomTask(index, label), 'Khám phá');
  group.userData.puzzleIndex = index;
  return group;
}

function createRoomExit() {
  if (activeRoomIndex === 4) return;
  const doorGroup = new THREE.Group();
  const wood = material(activeRoomIndex % 2 ? 0x765369 : 0x795c56, .62);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.46, 2.85, .14), wood);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.55, .035), material(0xd6b2c1, .68)); inner.position.z = .09;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(.82, .065, 12, 48, Math.PI), material(0xc9a16f, .3, { metalness:.55 })); arch.position.y=1.43; arch.rotation.z=Math.PI; arch.scale.y=.9;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.065, 18, 12), material(0xe4c38c,.3,{metalness:.6})); knob.position.set(.48,-.1,.16);
  doorGroup.add(panel, inner, arch, knob);
  doorGroup.position.set(0,1.43,4.58);
  addToRoom(doorGroup);
  roomExitDoor = panel;
  addInteractable(panel, 'Cánh cửa sang căn phòng tiếp theo', () => {
    if (!roomPuzzleComplete) {
      showToast(`Cánh cửa đang khóa. Hãy ${ROOM_META[activeRoomIndex].task.toLowerCase()} trước nhé.`);
      return;
    }
    enterNextRoom();
  }, 'Mở cửa');
}

function addRoomBase(wallColor, accentColor, floorColor, ceilingColor = 0xf8f0ec) {
  const wall = material(wallColor, .9);
  const accent = material(accentColor, .88);
  const trim = material(0xfff7f1, .56);
  const floor = material(floorColor, .78);
  addMesh(new THREE.PlaneGeometry(10,10), floor, [0,0,0], { rotation: [-Math.PI/2,0,0], receiveShadow:true, castShadow:false });
  addBox([0,3.72,0],[10,.18,10],material(ceilingColor,.9),{castShadow:false});
  addBox([-4.92,1.86,0],[.16,3.72,10],wall,{castShadow:false});
  addBox([4.92,1.86,0],[.16,3.72,10],wall,{castShadow:false});
  addBox([0,1.86,-4.92],[10,3.72,.16],wall,{castShadow:false});
  addBox([0,1.86,4.92],[10,3.72,.16],wall,{castShadow:false});
  addBox([-4.82,.58,0],[.08,1.16,9.8],accent,{castShadow:false});
  addBox([4.82,.58,0],[.08,1.16,9.8],accent,{castShadow:false});
  addBox([0,.11,4.78],[9.8,.18,.16],trim,{castShadow:false});
  // Window and a view of the same independently animated sky.
  const skyPlane = addMesh(new THREE.PlaneGeometry(2.8,1.95), new THREE.MeshBasicMaterial({map:makeSkyTexture(),side:THREE.DoubleSide}), [0,2.25,-5.02], {castShadow:false,receiveShadow:false});
  skyPlane.material.side = THREE.DoubleSide;
  addBox([-1.48,2.25,-4.78],[.12,2.15,.2],trim,{castShadow:false});
  addBox([1.48,2.25,-4.78],[.12,2.15,.2],trim,{castShadow:false});
  addBox([0,1.2,-4.78],[3.05,.12,.2],trim,{castShadow:false});
  addBox([0,3.3,-4.78],[3.05,.12,.2],trim,{castShadow:false});
  addBox([0,2.25,-4.73],[.055,1.98,.12],trim,{castShadow:false});
  addBox([0,2.25,-4.72],[2.85,.055,.12],trim,{castShadow:false});
  // Soft rug in the center, deliberately rounded rather than voxel-like.
  addRoundedSlab([0,.035,.6],4.2,3.2,.045,.24,material(0xc99caf,.98));
  for (const side of [-1,1]) {
    const curtain = addRoundedSlab([side*1.68,2.2,-4.65],.35,2.3,.045,.1,material(0xe9cbd5,.96));
    curtain.rotation.y = .02*side;
  }
}

function createMusicRoom() {
  addRoomBase(0xe4d8e9,0xc9b8d5,0x987e89,0xf5edf6);
  const wood = material(0x4d3b4d,.48);
  const gold = material(0xd3b16e,.3,{metalness:.55});
  // Upright piano with rounded lid, keys and music stand.
  addBox([0,.82,-3.02],[2.8,.72,.76],wood);
  addBox([0,1.22,-3.02],[2.92,.13,.84],material(0x6c5369,.38));
  for (const x of [-1.15,1.15]) addCylinder([x,.4,-2.78],.08,.095,.8,wood,20);
  addBox([0,1.12,-2.56],[2.52,.13,.16],material(0x17151d,.35));
  for (let i=0;i<21;i++) {
    const x=-1.19+i*.119;
    addBox([x,1.205,-2.48],[.105,.055,.34],material(0xf4eeeb,.65));
    if (i%7!==2 && i%7!==6) addBox([x+.053,1.25,-2.62],[.055,.09,.20],material(0x27212c,.42));
  }
  const musicStand = addBox([0,1.65,-3.15],[1.45,.78,.055],material(0x70596d,.5)); musicStand.rotation.x=-.12;
  addBox([-3.7,.75,-1.4],[.42,1.5,.42],material(0x9f7b9a,.76));
  addBox([3.7,.75,-1.4],[.42,1.5,.42],material(0x9f7b9a,.76));
  for (let i=0;i<6;i++) {
    const note = addPuzzleOrb([-1.35+i*.54,1.49,-2.34],`Nốt nhạc ${i+1}`,[0xe6b7c7,0xc9b4df,0xe4ca93][i%3],i%3,'note');
    note.scale.setScalar(.72);
  }
  addRoundedSlab([0,.18,1.45],2.6,1.2,.22,.16,material(0x88728d,.88));
  addBox([-3.5,2.45,-4.65],[.95,.8,.08],gold);
  addBox([3.5,2.45,-4.65],[.95,.8,.08],gold);
  addSphere([-3.5,2.45,-4.58],.22,material(0xe9cbd9,.3,{emissive:0xe9cbd9,emissiveIntensity:.12}));
  addSphere([3.5,2.45,-4.58],.22,material(0xcab8e4,.3,{emissive:0xcab8e4,emissiveIntensity:.12}));
}

function createPrivateBedroom() {
  addRoomBase(0xf0dfe6,0xd2aabc,0x9b7c75,0xfff1ef);
  const wood=material(0x956f68,.72), blush=material(0xe7c7d0,.96), linen=material(0xf6eee9,.99);
  // Bed with a padded curved headboard, layered bedding and pillows.
  addBox([0,.36,-2.2],[2.85,.5,3.6],wood);
  addBox([0,.85,-3.85],[3.0,1.2,.22],material(0xb7869a,.72));
  addRoundedSlab([0,.78,-2.2],2.75,3.45,.3,.2,linen);
  addRoundedSlab([0,.97,-1.7],2.68,2.4,.12,.16,blush);
  for (const x of [-.72,.72]) addRoundedSlab([x,1.12,-3.25],.92,.58,.2,.2,linen);
  addRoundedSlab([0,1.12,-.65],2.55,.5,.1,.12,material(0xc7a1bc,.97));
  // Vanity and circular mirror.
  addRoundedSlab([-3.45,1.03,-1.9],1.7,.72,.14,.12,material(0xf1dfe3,.7));
  for (const x of [-4.08,-2.82]) for (const z of [-2.15,-1.65]) addCylinder([x,.49,z],.045,.055,.92,wood,16);
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(.49,48),material(0xcad7dc,.16,{metalness:.7}));
  mirror.position.set(-3.45,2.0,-2.25); mirror.rotation.y=.03; addToRoom(mirror);
  const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(.53,.055,12,48),material(0xd2ad76,.34,{metalness:.5})); mirrorRim.position.copy(mirror.position); mirrorRim.position.z-=.03; addToRoom(mirrorRim);
  // Open closet alcove with hanging rail and dresses.
  addBox([3.65,1.55,-2.4],[1.55,3.0,.16],wood);
  addBox([3.65,1.55,-2.3],[1.35,2.8,.08],material(0xf2e5e7,.9));
  addCylinder([3.65,2.65,-2.1],.035,.035,1.35,material(0xcda96f,.3,{metalness:.6}),20,{rotation:[0,0,Math.PI/2]});
  for(let i=0;i<4;i++){
    const dress= new THREE.Mesh(new THREE.ConeGeometry(.22,.82,8),material([0xd6a7bc,0xb9a9d2,0xf0d9d8,0x8e738f][i],.9));
    dress.position.set(3.1+i*.36,1.72,-2.02); addToRoom(dress);
    addCylinder([3.1+i*.36,2.17,-2.02],.018,.018,.35,wood,12);
  }
  addRoundedSlab([2.9,.2,1.3],1.7,.85,.18,.12,material(0xc49bab,.9));
  addBox([0,2.7,-4.65],[1.7,.08,.08],material(0xd4b1c2,.6));
  addPuzzleOrb([-3.45,1.25,-1.9],'Lược cài tóc',0xd6a7bc,0,'keepsake');
  addPuzzleOrb([3.3,1.2,-2.0],'Dải ruy-băng',0xc1a8dc,1,'keepsake');
  addPuzzleOrb([0,1.25,1.3],'Thú bông nhỏ',0xe6c7a9,2,'orb');
}

function makeSnapshotTexture(index) {
  return makeTexture(256,256,(ctx,w,h)=>{
    const palettes=[['#edd5dc','#b98da4'],['#dfd8eb','#9887b1'],['#e8d9c8','#b58b72']];
    const pair=palettes[index%palettes.length];
    ctx.fillStyle=pair[0];ctx.fillRect(0,0,w,h);
    ctx.fillStyle=pair[1];ctx.beginPath();ctx.arc(128,103,49,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f8e9de';ctx.beginPath();ctx.ellipse(128,190,84,58,0,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.65)';ctx.font='16px Georgia';ctx.textAlign='center';ctx.fillText(['MỘT NGÀY','KHOẢNH KHẮC','LƯU GIỮ'][index%3],128,238);
  });
}

function createMemoryRoom() {
  addRoomBase(0xe9e1e9,0xcab7cc,0x82747f,0xf6eff5);
  const wood=material(0x755d60,.76), gold=material(0xc7a16d,.36,{metalness:.5});
  addRoundedSlab([0,.6,1.15],3.4,1.35,.16,.14,material(0x9a7d8d,.84));
  for(const x of [-1.38,1.38]) for(const z of [.68,1.62]) addCylinder([x,.31,z],.06,.08,.58,wood,16);
  addRoundedSlab([0,.72,1.08],3.2,1.18,.08,.12,material(0xf1e6e4,.96));
  // Memory wall with three separate frames and textured pictures.
  for(let i=0;i<3;i++){
    const x=(i-1)*2.05;
    addBox([x,2.5,-4.65],[1.18,1.28,.12],gold);
    const pic=addMesh(new THREE.PlaneGeometry(1.02,1.12),new THREE.MeshBasicMaterial({map:makeSnapshotTexture(i)}),[x,2.5,-4.575],{castShadow:false,receiveShadow:false});
    pic.userData.memoryFrame=i;
    addInteractable(pic,`Bức ảnh kỷ niệm ${i+1}`,()=>completeRoomTask(i,`Bức ảnh kỷ niệm ${i+1}`),'Xem ảnh');
  }
  addBox([-3.8,1.45,-1.5],[.72,2.6,.55],wood);
  addBox([-3.8,2.82,-1.5],[.85,.12,.65],gold);
  for(let i=0;i<4;i++) addBox([-3.8, .55+i*.52,-1.18],[.58,.06,.12],material([0xb78eaa,0x9f8eaa,0xd3b19c,0xc1a6c6][i],.85));
  addPuzzleOrb([-2.7,1.15,1.15],'Cuốn sổ lưu niệm',0xb58fa8,0,'keepsake');
  addPuzzleOrb([0,1.17,1.15],'Chiếc hộp ký ức',0xc6a8c7,1,'gift');
  addPuzzleOrb([2.7,1.15,1.15],'Bức thư cũ',0xd9bda1,2,'keepsake');
}

function createBirthdayRoom() {
  addRoomBase(0xf2dce5,0xd9aabd,0xa17f83,0xfff0f2);
  const gold=material(0xd5af72,.3,{metalness:.55}), pink=material(0xe9b6c7,.55), cream=material(0xffeee3,.85);
  // Party canopy and bunting across the feature wall.
  const banner=addMesh(new THREE.TorusGeometry(2.4,.035,8,72,Math.PI),gold,[0,3.0,-4.5],{castShadow:false}); banner.rotation.z=Math.PI;
  for(let i=0;i<9;i++){
    const x=-2.1+i*.52;
    const flag=new THREE.Mesh(new THREE.ConeGeometry(.17,.38,3),material([0xe4b2c5,0xcab8de,0xf1d4a6][i%3],.8));
    flag.position.set(x,2.68+Math.sin(i/8*Math.PI)*.24,-4.45); flag.rotation.z=Math.PI; addToRoom(flag);
  }
  // Cake table, turned pedestal, two cake tiers and candles.
  addCylinder([0,.65,-2.3],1.25,1.25,.16,gold,48);
  addCylinder([0,.34,-2.3],.24,.31,.52,material(0x9b7284,.65),32);
  addCylinder([0,.09,-2.3],.72,.76,.15,woodDark(),40);
  addCylinder([0,1.18,-2.3],.83,.78,.62,cream,48);
  addCylinder([0,1.55,-2.3],.62,.58,.18,pink,48);
  addCylinder([0,1.67,-2.3],.58,.56,.08,cream,48);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const candle=addCylinder([Math.cos(a)*.39,1.91,-2.3+Math.sin(a)*.39],.035,.035,.42,material(i%2?0xc4a5d8:0xe0a9bb,.55),16);
    addSphere([Math.cos(a)*.39,2.15,-2.3+Math.sin(a)*.39],.065,material(0xffc76b,.28,{emissive:0xff9e42,emissiveIntensity:.9}));
  }
  // Balloons and gift stacks around the cake.
  const balloons=[[ -3.5,2.1,-1.8,0xe9b7c8],[-3.0,2.75,-1.7,0xc5b5e0],[3.4,2.4,-1.5,0xf0d5a2],[2.9,2.9,-1.6,0xdcb1c5],[-2.8,1.9,2.6,0xd3c0e4],[3.1,2.1,2.6,0xe6b5c4]];
  for(const [x,y,z,c] of balloons){
    const b=addSphere([x,y,z],.34,material(c,.24,{metalness:.08}));b.scale.set(.82,1.12,.82);
    const string=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.85,6),material(0xd4b8bb,.9));string.position.set(x,y-.58,z);addToRoom(string);
  }
  addPuzzleOrb([-2.5,.72,1.8],'Hộp quà màu hồng',0xe4b3c8,0,'gift');
  addPuzzleOrb([2.5,.72,1.8],'Hộp quà lavender',0xc7b4dd,1,'gift');
  addPuzzleOrb([0,1.98,-2.3],'Bánh kem sinh nhật',0xe5bdc9,2,'keepsake');
  // Confetti and party lights.
  for(let i=0;i<42;i++){
    const confetti=addBox([(Math.random()-.5)*7,2.5+Math.random()*1.1,(Math.random()-.5)*7],[.05,.018,.09],material([0xe4bdd0,0xcab8df,0xf0d39c][i%3],.55));
    confetti.rotation.set(Math.random(),Math.random(),Math.random());
  }
}

function woodDark() { return material(0x614c4c,.7); }

function buildRoomVariant(index) {
  activeRoomRoot = new THREE.Group();
  activeRoomRoot.name = `room-0${index+1}-${['living','music','bedroom','memory','birthday'][index]}`;
  scene.add(activeRoomRoot);
  if(index===1) createMusicRoom();
  if(index===2) createPrivateBedroom();
  if(index===3) createMemoryRoom();
  if(index===4) createBirthdayRoom();
  if(index===0) buildRoom();
  createRoomExit();
  updateRoomHud();
}

function addInitialRoomTaskItems() {
  addPuzzleOrb([-3.1,1.18,2.35],'Tấm thiệp nhỏ',0xd8afc2,0,'keepsake');
  addPuzzleOrb([0,1.0,2.15],'Tách trà',0xc7a7bd,1,'orb');
  addPuzzleOrb([2.9,1.2,1.85],'Kỷ vật nhỏ',0xd8c08f,2,'gift');
  createRoomExit();
  updateRoomHud();
}

function clearCurrentRoom() {
  if(activeRoomRoot){
    scene.remove(activeRoomRoot);
    activeRoomRoot.traverse(object=>{
      if(object.geometry) object.geometry.dispose();
      if(object.material){
        const materials=Array.isArray(object.material)?object.material:[object.material];
        for(const mat of materials){ if(mat.map) mat.map.dispose(); mat.dispose(); }
      }
    });
  }
  if(physicsWorld){ physicsWorld.free(); physicsWorld=null; }
  physicsBindings.length=0; heldPhysicsBindings=[]; interactables.length=0; animatedHinges.length=0;
  drawerAssembly=null; placementGrid=null; placementPreview=null; placementPlane=null;
  clockGroup=null; clockMinuteHand=null; clockHourHand=null; clockOriginalPosition=null; clockOriginalQuaternion=null; clockHeld=false;
  lampLight=null; lampGlow=null; activeTarget=null; roomExitDoor=null;
  interactionPanel.hidden=true; document.querySelector('#clockAdjustPanel').hidden=true;
  const handWrap=document.querySelector('#handSlots'); if(handWrap) handWrap.hidden=true;
  activeRoomRoot=null;
}

function enterNextRoom() {
  if(activeRoomIndex>=4) return;
  const next=activeRoomIndex+1;
  clearCurrentRoom();
  activeRoomIndex=next;
  roomPuzzleFound=new Set(); roomPuzzleComplete=false;
  initializePhysicsWorld();
  if(next===0){ buildRoom(); addInitialRoomTaskItems(); }
  else { buildRoomVariant(next); }
  yaw=0; pitch=-.045; setCameraRotation();
  document.querySelector('#handSlots').hidden=false;
  showToast(`Bạn đã bước vào ${ROOM_META[next].name.toLowerCase()}.`,3200);
  focusInteractable();
}

function getGameClockMinutes(elapsedSeconds = (performance.now() - clockStart) / 1000) {
  // The cycle begins at 06:00 (dawn), matching the start of the daytime half.
  const phase = (elapsedSeconds / GAME_DAY_SECONDS + .25) % 1;
  return ((phase * 1440 + gameClockOffsetMinutes) % 1440 + 1440) % 1440;
}

function updateClockHands(elapsedSeconds) {
  if (!clockHourHand || !clockMinuteHand) return;
  const minutes = getGameClockMinutes(elapsedSeconds);
  const minute = minutes % 60;
  const hour = Math.floor(minutes / 60) % 12;
  clockMinuteHand.rotation.z = -minute / 60 * Math.PI * 2;
  clockHourHand.rotation.z = -(hour + minute / 60) / 12 * Math.PI * 2;
}

function pickUpWallClock() {
  if (clockHeld) return;
  clockHeld = true;
  clockGroup.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.25));
  clockGroup.position.y -= .12;
  clockGroup.quaternion.copy(camera.quaternion);
  document.querySelector('#clockAdjustPanel').hidden = false;
  showToast('Đang cầm đồng hồ. Chỉnh giờ rồi nhấn “Treo lại”.');
}

function putWallClockBack() {
  if (!clockHeld) return;
  clockHeld = false;
  clockGroup.position.copy(clockOriginalPosition);
  clockGroup.quaternion.copy(clockOriginalQuaternion);
  document.querySelector('#clockAdjustPanel').hidden = true;
  showToast('Đồng hồ đã được treo lại đúng vị trí cũ.');
}

function adjustGameClock(minutes) {
  gameClockOffsetMinutes = (gameClockOffsetMinutes + minutes + 1440) % 1440;
  showToast(`Đã chỉnh đồng hồ ${minutes > 0 ? '+' : ''}${minutes} phút. Nhịp chạy vẫn giữ nguyên.`);
  updateClockHands((performance.now() - clockStart) / 1000);
}

function toggleLamp() {
  lampEnabled = !lampEnabled;
  lampLight.intensity = lampEnabled ? 1.25 : 0;
  lampGlow.material.emissiveIntensity = lampEnabled ? 1.4 : 0;
  showToast(lampEnabled ? 'Đèn ngủ đã được bật.' : 'Đèn ngủ đã được tắt.');
}

function setupLighting() {
  const hemi = new THREE.HemisphereLight(0xffe8e0, 0x6a5260, 1.05);
  scene.add(hemi); roomLights.push(hemi);
  const sun = new THREE.DirectionalLight(0xffe4c8, 2.15);
  sun.position.set(-1.5, 5.2, -3.5);
  sun.target.position.set(0, 1.1, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -7; sun.shadow.camera.right = 7; sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.00015;
  scene.add(sun, sun.target);
  scene.userData.sunLight = sun;
  const fill = new THREE.PointLight(0xf4cdd7, .38, 9, 1.5);
  fill.position.set(-3.1, 2.7, 1.5); scene.add(fill);
  const windowGlow = new THREE.SpotLight(0xffe4c8, 3.1, 13, Math.PI / 4, .7, 1.4);
  windowGlow.position.set(-.2, 2.8, -4.1); windowGlow.target.position.set(.2, 1.2, 1.8);
  windowGlow.castShadow = false; scene.add(windowGlow, windowGlow.target); scene.userData.windowGlow = windowGlow;
  scene.userData.hemiLight = hemi;
}

function updateDayNight(elapsed) {
  // Start at dawn so the first 180 seconds are daylight and the next 180 are night.
  const phase = (elapsed / GAME_DAY_SECONDS) % 1;
  const daylight = getDaylightForPhase(phase);
  const sun = scene.userData.sunLight;
  const hemi = scene.userData.hemiLight;
  const windowGlow = scene.userData.windowGlow;
  sun.intensity = .18 + daylight * 2.55;
  sun.color.set(mixColor('#8f9bc5', '#fff0d5', daylight));
  sun.position.set(-2 + Math.sin(phase * Math.PI * 2) * 3.2, 2.4 + daylight * 4, -3.2 + Math.cos(phase * Math.PI * 2) * 1.2);
  hemi.intensity = .24 + daylight * 1.0;
  windowGlow.intensity = .16 + daylight * 3.3;
  if (performance.now() - lastSkyUpdate > 1000) {
    paintSky(phase);
    lastSkyUpdate = performance.now();
    const night = phase >= 0.5;
    phaseLabel.textContent = night ? 'CHU KỲ RIÊNG · BAN ĐÊM' : daylight < .52 ? 'CHU KỲ RIÊNG · BÌNH MINH / HOÀNG HÔN' : 'CHU KỲ RIÊNG · BAN NGÀY';
    timeIcon.textContent = night ? '☾' : daylight < .52 ? '◒' : '☀';
  }
}

function resizeRenderer() {
  if (!renderer || !camera) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.5 : 2));
}

function setCameraRotation() {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

function onPointerDown(event) {
  if (event.target.closest('button')) return;
  pointerDown = true;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  canvas.setPointerCapture?.(event.pointerId);
}

function onPointerMove(event) {
  if (!pointerDown || !started) return;
  const dx = event.clientX - lastPointerX;
  const dy = event.clientY - lastPointerY;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  const sensitivity = isCoarsePointer ? .0041 : .0032;
  yaw -= dx * sensitivity;
  pitch -= dy * sensitivity;
  pitch = THREE.MathUtils.clamp(pitch, -1.22, 1.05);
  setCameraRotation();
}

function onPointerUp() { pointerDown = false; }

function focusInteractable() {
  scene.updateMatrixWorld(true);
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(interactables, false);
  const hit = hits.find(item => item.distance < 5.5 && item.object.userData.interaction);
  let nextTarget = clockHeld ? null : (hit?.object || null);
  placementTarget = null;

  if (heldPhysicsBindings.length && gridEnabled && !clockHeld) {
    const floorHit = raycaster.intersectObject(placementPlane, false)[0];
    if (floorHit && Math.abs(floorHit.point.x) <= 4.45 && Math.abs(floorHit.point.z) <= 4.45) {
      const cellSize = .5;
      const cellX = Math.floor(floorHit.point.x / cellSize) * cellSize + cellSize / 2;
      const cellZ = Math.floor(floorHit.point.z / cellSize) * cellSize + cellSize / 2;
      placementTarget = { x: cellX, z: cellZ };
      placementPreview.position.set(cellX, .03, cellZ);
      placementPreview.visible = true;
      if (!hit || floorHit.distance < hit.distance) {
        nextTarget = {
          userData: {
            interaction: {
              label: `Ô đặt đồ · (${cellX.toFixed(1)}, ${cellZ.toFixed(1)})`,
              buttonLabel: 'Đặt tại ô',
              action: () => placeHeldItemsAt(cellX, cellZ)
            }
          }
        };
      }
    } else {
      placementPreview.visible = false;
    }
  } else if (placementPreview) {
    placementPreview.visible = false;
  }

  if (nextTarget !== activeTarget) {
    activeTarget = nextTarget;
    if (activeTarget) {
      targetName.textContent = activeTarget.userData.interaction.label;
      const heldIndex = activeTarget.userData.binding ? heldPhysicsBindings.indexOf(activeTarget.userData.binding) : -1;
      setInteractionButtonLabel(heldIndex >= 0 ? 'Thả đồ' : (activeTarget.userData.interaction.buttonLabel || 'Tương tác'));
      interactionPanel.hidden = false;
      reticle.classList.add('is-active');
    } else {
      interactionPanel.hidden = true;
      reticle.classList.remove('is-active');
    }
  }
}

function performInteraction() {
  if (!activeTarget) return;
  const interaction = activeTarget.userData.interaction;
  interaction.action?.();
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), .05);
  const elapsed = (performance.now() - clockStart) / 1000;
  updateDayNight(elapsed);
  updateClockHands(elapsed);
  if (clockHeld) {
    clockGroup.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.25));
    clockGroup.position.y -= .12;
    clockGroup.quaternion.copy(camera.quaternion);
  }
  if (Date.now() - lastRealClockUpdate >= 1000) { updateRealClock(); lastRealClockUpdate = Date.now(); }
  updatePhysics(delta);
  updateFurnitureAnimations(delta);
  if (started) focusInteractable();
  renderer.render(scene, camera);
}

async function boot() {
  try {
    loadingCaption.textContent = 'Đang khởi tạo vật lý 3D…';
    await RAPIER.init();
    initializePhysicsWorld();
    updateRealClock();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x95818e);
    scene.fog = new THREE.Fog(0xcbb7bf, 13, 23);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, .08, 60);
    camera.position.set(0, 1.65, 0);
    setCameraRotation();

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    resizeRenderer();

    setupLighting();
    loadingCaption.textContent = 'Đang sắp xếp nội thất…';
    buildRoom();
    addInitialRoomTaskItems();
    updateRoomHud();

    window.addEventListener('resize', resizeRenderer, { passive: true });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    interactButton.addEventListener('click', performInteraction);
    document.querySelector('#handSlotLeft').addEventListener('click', () => releaseHandSlot(0));
    document.querySelector('#handSlotRight').addEventListener('click', () => releaseHandSlot(1));
    document.querySelector('#gridToggle').addEventListener('click', () => { gridEnabled = !gridEnabled; updateHandSlots(); showToast(gridEnabled ? 'Đã bật lưới đặt đồ.' : 'Đã tắt lưới đặt đồ.'); });
    document.querySelector('#clockMinusHour').addEventListener('click', () => adjustGameClock(-60));
    document.querySelector('#clockPlusHour').addEventListener('click', () => adjustGameClock(60));
    document.querySelector('#clockMinusFive').addEventListener('click', () => adjustGameClock(-5));
    document.querySelector('#clockPlusFive').addEventListener('click', () => adjustGameClock(5));
    document.querySelector('#clockReturn').addEventListener('click', putWallClockBack);
    window.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key.toLowerCase() === 'e') performInteraction();
      if (event.key === 'Escape') { pointerDown = false; }
    });
    startButton.addEventListener('click', () => {
      started = true;
      introCard.classList.add('is-hidden');
      showToast('Hãy nhìn quanh. Thử mở tủ, kéo ngăn kéo hoặc cầm một cuốn sổ nhé.', 3600);
    });

    loadingCaption.textContent = 'Hoàn tất — chào mừng bạn.';
    setTimeout(() => loadingScreen.classList.add('is-hidden'), 450);
    animate();
  } catch (error) {
    setError(error);
  }
}

boot();
