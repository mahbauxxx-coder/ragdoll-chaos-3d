import * as THREE from 'three';
import * as C from 'cannon-es';

const $ = (id) => document.getElementById(id);
const say = (text) => { $('msg').textContent = text; };

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  say('Perangkat ini tidak mendukung WebGL');
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8bb7c8);
scene.fog = new THREE.Fog(0x8bb7c8, 30, 80);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 150);
scene.add(new THREE.HemisphereLight(0xcceeff, 0x39404a, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-12, 25, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28 });
scene.add(sun);

const world = new C.World({ gravity: new C.Vec3(0, -9.82, 0) });
world.broadphase = new C.SAPBroadphase(world);
world.solver.iterations = 15;
const skin = new C.Material('skin');
const ground = new C.Material('ground');
const ice = new C.Material('ice');
world.addContactMaterial(new C.ContactMaterial(skin, ground, { friction: 0.5, restitution: 0.1 }));
world.addContactMaterial(new C.ContactMaterial(skin, ice, { friction: 0.02, restitution: 0.1 }));

const materials = new Map();
const paint = (color) => materials.get(color)
  ?? materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.6 })).get(color);

function mesh(geometry, color) {
  const m = new THREE.Mesh(geometry, paint(color));
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}

function block(x, y, z, sx, sy, sz, color, { tilt = 0, surface = ground } = {}) {
  const m = mesh(new THREE.BoxGeometry(sx, sy, sz), color);
  m.position.set(x, y, z);
  m.rotation.z = tilt;
  const body = new C.Body({ mass: 0, material: surface, shape: new C.Box(new C.Vec3(sx / 2, sy / 2, sz / 2)) });
  body.position.set(x, y, z);
  body.quaternion.setFromEuler(0, 0, tilt);
  body.collisionFilterGroup = 1;
  world.addBody(body);
}

// Arena: floor, walls, platforms, ramp
block(0, -0.25, 0, 48, 0.5, 42, 0x596879);
for (const s of [-1, 1]) {
  block(s * 24, 0.8, 0, 0.5, 1.6, 42, 0x263747);
  block(0, 0.8, s * 21, 48, 1.6, 0.5, 0x263747);
}
block(-12, 0.9, -16, 8, 0.4, 3, 0x263747);
block(0, 0.6, -16, 7, 0.4, 3, 0x263747);
block(12, 1.2, -16, 8, 0.4, 3, 0x263747);
block(13, 0.45, 1, 7, 0.3, 8, 0xf4a340, { tilt: 0.16, surface: ice });
for (let i = 0; i < 5; i++) block(-17 + i * 1.1, 0.15 + i * 0.15, 2, 1.1, 0.3 + i * 0.3, 3, 0xffd166);
const grid = new THREE.GridHelper(48, 24, 0x9bb4c2, 0x718896);
grid.position.y = 0.01;
scene.add(grid);

const zones = [
  { name: 'LAVA', x: -12, z: -8, w: 8, d: 7, color: 0xff4c13, text: 'Panas! Terpental' },
  { name: 'ASAM', x: 0, z: -8, w: 7, d: 7, color: 0x7ee028, text: 'Asam: badan lemas' },
  { name: 'AIR', x: 12, z: -8, w: 8, d: 7, color: 0x149cda, text: 'Mengambang' },
  { name: 'ES', x: -12, z: 11, w: 8, d: 7, color: 0x9cecff, text: 'Licin!', surface: ice },
];
for (const zone of zones) block(zone.x, 0.02, zone.z, zone.w, 0.04, zone.d, zone.color, { surface: zone.surface });

// Ragdoll
const parts = [];
const joints = [];
function part(size, mass, position, color) {
  const head = size.length === 1;
  const shape = head ? new C.Sphere(size[0]) : new C.Box(new C.Vec3(size[0] / 2, size[1] / 2, size[2] / 2));
  const body = new C.Body({ mass, shape, material: skin, linearDamping: 0.05, angularDamping: 0.4 });
  body.collisionFilterGroup = 2;
  world.addBody(body);
  const view = mesh(head ? new THREE.SphereGeometry(size[0], 20, 14) : new THREE.BoxGeometry(...size), color);
  const item = { body, view, home: new C.Vec3(...position) };
  parts.push(item);
  return body;
}
function joint(a, b, anchor, angle) {
  const world3 = new C.Vec3(...anchor);
  const c = new C.ConeTwistConstraint(a, b, {
    pivotA: world3.vsub(parts.find((p) => p.body === a).home),
    pivotB: world3.vsub(parts.find((p) => p.body === b).home),
    axisA: C.Vec3.UNIT_Y, axisB: C.Vec3.UNIT_Y, angle, twistAngle: 0.4,
  });
  c.collideConnected = false;
  world.addConstraint(c);
  joints.push(c);
}
const torso = part([0.7, 0.9, 0.4], 4, [0, 1.6, 3], 0x2ed3b4);
const head = part([0.3], 1, [0, 2.4, 3], 0xffca9a);
joint(torso, head, [0, 2.08, 3], 0.4);
const shins = [];
for (const s of [-1, 1]) {
  const upperArm = part([0.2, 0.5, 0.2], 0.5, [s * 0.5, 1.75, 3], 0x2ed3b4);
  const foreArm = part([0.18, 0.5, 0.18], 0.4, [s * 0.5, 1.22, 3], 0xffca9a);
  const thigh = part([0.26, 0.54, 0.26], 1.2, [s * 0.2, 0.86, 3], 0x263747);
  const shin = part([0.22, 0.54, 0.22], 0.9, [s * 0.2, 0.29, 3], 0x263747);
  joint(torso, upperArm, [s * 0.5, 2.0, 3], 1.4);
  joint(upperArm, foreArm, [s * 0.5, 1.48, 3], 1.1);
  joint(torso, thigh, [s * 0.2, 1.14, 3], 0.8);
  joint(thigh, shin, [s * 0.2, 0.575, 3], 0.7);
  shins.push(shin);
}
const totalMass = parts.reduce((sum, p) => sum + p.body.mass, 0);

let stun = 0, airTime = 0, score = 0, cooldown = 0, lavaWait = 0, zoneName = 'PLAZA';
function reset() {
  for (const { body, home } of parts) {
    body.position.copy(home);
    body.previousPosition.copy(home);
    body.interpolatedPosition.copy(home);
    body.quaternion.set(0, 0, 0, 1);
    body.previousQuaternion.set(0, 0, 0, 1);
    body.interpolatedQuaternion.set(0, 0, 0, 1);
    body.velocity.setZero();
    body.angularVelocity.setZero();
    body.force.setZero();
    body.torque.setZero();
    body.wakeUp();
  }
  stun = airTime = 0;
}

const hit = new C.RaycastResult();
const probeEnd = new C.Vec3();
function groundDistance() {
  probeEnd.set(torso.position.x, torso.position.y - 2.2, torso.position.z);
  hit.reset();
  world.raycastClosest(torso.position, probeEnd, { collisionFilterMask: 1 }, hit);
  return hit.hasHit ? hit.distance : Infinity;
}

// Input
const keys = new Set();
const stickInput = { x: 0, y: 0 };
let yaw = 0, pitch = 0.4, tool = 'hand';

function drag(element, onMove, onEnd = () => {}) {
  let id = null, last;
  element.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId;
    last = e;
    element.setPointerCapture(id);
    onMove(e, 0, 0);
  });
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    onMove(e, e.clientX - last.clientX, e.clientY - last.clientY);
    last = e;
  });
  const end = (e) => { if (e.pointerId === id) { id = null; onEnd(); } };
  element.addEventListener('pointerup', end);
  element.addEventListener('pointercancel', end);
  element.addEventListener('lostpointercapture', end);
}
function moveKnob(x, y) {
  stickInput.x = x;
  stickInput.y = y;
  $('knob').style.transform = `translate(${x * 36}px,${y * 36}px)`;
}
drag($('stick'), (e) => {
  const r = $('stick').getBoundingClientRect();
  const x = (e.clientX - r.left - r.width / 2) / 42;
  const y = (e.clientY - r.top - r.height / 2) / 42;
  const length = Math.max(1, Math.hypot(x, y));
  moveKnob(x / length, y / length);
}, () => moveKnob(0, 0));
drag(renderer.domElement, (e, dx, dy) => {
  yaw -= dx * 0.008;
  pitch = THREE.MathUtils.clamp(pitch + dy * 0.005, 0.15, 1.2);
});

function jump() {
  if (stun > 0 || groundDistance() > 1.8) return;
  airTime = 0.4;
  for (const { body } of parts) { body.wakeUp(); body.velocity.y = 7; }
}

const bolt = mesh(new THREE.SphereGeometry(0.16, 10, 8), 0x7df9ff);
bolt.visible = false;
const boltVelocity = new THREE.Vector3();
let boltLife = 0;
const forward = new THREE.Vector3();

function knock(direction, force, points, text) {
  torso.wakeUp();
  torso.applyImpulse(new C.Vec3(direction.x * force, force * 0.35, direction.z * force));
  stun = 1.2;
  score += points;
  $('score').textContent = score;
  say(text);
}
function useTool() {
  if (cooldown > 0) return;
  cooldown = 0.4;
  forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  if (tool === 'hand') knock(forward, 18, 10, 'Didorong!');
  else if (tool === 'bat') knock(forward, 45, 25, 'BONK!');
  else {
    bolt.position.copy(camera.position);
    boltVelocity.copy(torso.position).sub(camera.position).normalize().multiplyScalar(28);
    boltLife = 1;
    bolt.visible = true;
    say('Pulse ditembakkan');
  }
}
function setTool(next) {
  tool = next;
  document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === next));
}
document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
$('jump').addEventListener('pointerdown', jump);
$('use').addEventListener('pointerdown', useTool);
$('reset').addEventListener('click', reset);
addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (e.repeat) return;
  if (key === ' ') { e.preventDefault(); jump(); }
  if (key === 'e') useTool();
  if (key === 'r') reset();
  const picked = { 1: 'hand', 2: 'bat', 3: 'pulse' }[key];
  if (picked) setTool(picked);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); moveKnob(0, 0); });

// Simulation: forces must be applied once per fixed physics step
const STEP = 1 / 60;
const up = new C.Vec3();
const torque = new C.Vec3();
let clock = 0;
function control() {
  clock += STEP;
  stun = Math.max(0, stun - STEP);
  airTime = Math.max(0, airTime - STEP);
  cooldown = Math.max(0, cooldown - STEP);
  lavaWait = Math.max(0, lavaWait - STEP);
  const { x, y, z } = torso.position;
  const zone = y < 3 ? zones.find((a) => Math.abs(x - a.x) < a.w / 2 && Math.abs(z - a.z) < a.d / 2) : undefined;
  const name = zone?.name ?? 'PLAZA';
  if (name !== zoneName) {
    zoneName = name;
    $('zone').textContent = name;
    say(zone?.text ?? 'Kembali ke plaza');
  }
  if (name === 'LAVA' && lavaWait === 0) {
    lavaWait = 1.5;
    stun = 1.2;
    for (const { body } of parts) { body.wakeUp(); body.velocity.y = 9; }
  }
  if (name === 'ASAM') stun = 0.5;
  if (name === 'AIR') {
    for (const { body } of parts) {
      body.force.y += body.mass * (body.position.y < 1 ? 16 : 0);
      body.velocity.scale(0.98, body.velocity);
    }
  }

  const ix = stickInput.x + (keys.has('d') || keys.has('arrowright')) - (keys.has('a') || keys.has('arrowleft'));
  const iz = stickInput.y + (keys.has('s') || keys.has('arrowdown')) - (keys.has('w') || keys.has('arrowup'));
  const moving = Math.hypot(ix, iz) > 0.1;
  if (moving) torso.wakeUp();
  if (stun > 0) return;

  const distance = groundDistance();
  if (airTime === 0 && distance < 2) {
    const lift = totalMass * 9.82 + (1.6 - distance) * 300 - torso.velocity.y * 60;
    torso.force.y += THREE.MathUtils.clamp(lift, 0, totalMass * 30);
  }
  torso.quaternion.vmult(C.Vec3.UNIT_Y, up);
  up.cross(C.Vec3.UNIT_Y, torque);
  torso.torque.x += torque.x * 90 - torso.angularVelocity.x * 12;
  torso.torque.y -= torso.angularVelocity.y * 6;
  torso.torque.z += torque.z * 90 - torso.angularVelocity.z * 12;

  const scale = 5.5 / Math.max(1, Math.hypot(ix, iz));
  const vx = moving ? (ix * Math.cos(yaw) + iz * Math.sin(yaw)) * scale : 0;
  const vz = moving ? (iz * Math.cos(yaw) - ix * Math.sin(yaw)) * scale : 0;
  const grip = name === 'ES' ? 8 : 60;
  torso.force.x += (vx - torso.velocity.x) * grip;
  torso.force.z += (vz - torso.velocity.z) * grip;
  if (moving) {
    shins.forEach((shin, i) => {
      const swing = Math.sin(clock * 11 + i * Math.PI) * 4;
      shin.force.x += vx * swing;
      shin.force.z += vz * swing;
    });
  }
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 70 : 55;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

const focus = new THREE.Vector3(0, 1.6, 3);
let last, pending = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - (last ?? now)) / 1000, 0.05);
  last = now;
  for (pending += dt; pending >= STEP; pending -= STEP) {
    control();
    world.step(STEP);
  }
  for (const { body, view } of parts) {
    view.position.copy(body.position);
    view.quaternion.copy(body.quaternion);
  }
  if (torso.position.y < -5) reset();
  if (bolt.visible) {
    bolt.position.addScaledVector(boltVelocity, dt);
    boltLife -= dt;
    if (bolt.position.distanceTo(torso.position) < 1) {
      bolt.visible = false;
      knock(boltVelocity.clone().normalize(), 30, 20, 'Pulse kena!');
    } else if (boltLife <= 0) bolt.visible = false;
  }
  focus.lerp(torso.position, 1 - Math.exp(-8 * dt));
  camera.position.set(
    focus.x + Math.sin(yaw) * Math.cos(pitch) * 7,
    focus.y + Math.sin(pitch) * 7,
    focus.z + Math.cos(yaw) * Math.cos(pitch) * 7,
  );
  camera.lookAt(focus);
  renderer.render(scene, camera);
});
setTool('hand');
reset();
