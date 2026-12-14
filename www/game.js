import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x8bb7c8); scene.fog=new THREE.Fog(0x8bb7c8,35,100);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,180);
const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,1.7)); renderer.setSize(innerWidth,innerHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xcceeff,0x39404a,2.0));
const sun=new THREE.DirectionalLight(0xffffff,2.1); sun.position.set(-12,25,12); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);
const world=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0)}); world.broadphase=new CANNON.SAPBroadphase(world); world.allowSleep=true;
world.defaultContactMaterial.friction=.45; world.defaultContactMaterial.restitution=.08;
const mat=(color,rough=.7,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const materials={floor:mat(0x596879),dark:mat(0x263747),lava:mat(0xff4c13,.3),acid:mat(0x8bff28,.25),water:mat(0x149cda,.25),ice:mat(0x9cecff,.12),slide:mat(0xf4a340,.25),ladder:mat(0xffd166),rag:mat(0xffca9a),joint:mat(0x263442),bat:mat(0xb77b43),bolt:mat(0x7df9ff,.2,.5)};
const meshes=[];
function box(x,y,z,sx,sy,sz,material,physics=true,angle=0){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.rotation.z=angle;m.castShadow=true;m.receiveShadow=true;scene.add(m);if(physics){const b=new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(sx/2,sy/2,sz/2)),position:new CANNON.Vec3(x,y,z)});b.quaternion.setFromEuler(0,0,angle);world.addBody(b);}return m;}
function plane(x,y,z,sx,sz,material){return box(x,y,z,sx,.3,sz,material,true);}
plane(0,-.25,0,48,42,materials.floor);
for(let i=0;i<4;i++){box(-23+i*15,2,-20,14,.25,.25,materials.dark);box(-23+i*15,2,20,14,.25,.25,materials.dark);}
function hazard(x,z,w,d,material,label){const m=plane(x,-.02,z,w,d,material);m.userData.hazard=label;return m;}
hazard(-12,-8,8,7,materials.lava,'LAVA');hazard(0,-8,7,7,materials.acid,'ACID');hazard(12,-8,8,7,materials.water,'WATER');hazard(-12,9,8,7,materials.ice,'ICE');
hazard(12,9,9,7,materials.slide,'SLIPPERY SLIDE');
/* raised platforms and ramps */
box(-12,1.1,-15,8,.5,2,materials.dark);box(-12,.45,-12,8,.35,2,materials.dark);
box(0,1.0,-15,7,.45,2,materials.dark);
box(12,1.5,-14,8,.4,2,materials.dark,-.0,true);
const ramp=box(12,1.0,1,7,.35,10,materials.slide,true,-.16);
for(let i=0;i<7;i++){box(-19+i*.55,1.2,4,.16,2.4,.16,materials.ladder);box(-19+i*.55,1.2,4.8,.16,2.4,.16,materials.ladder);}
for(let i=0;i<5;i++)box(-17,0.35+i*.42,4.4,.8,.12,.8,materials.ladder);
/* decorative pool rim */
for(const [x,z,w,d] of [[-12,-8,8,7],[0,-8,7,7],[12,-8,8,7],[-12,9,8,7],[12,9,9,7]]){
 box(x,0.18,z-d/2,w,.35,.25,materials.dark);box(x,0.18,z+d/2,w,.35,.25,materials.dark);
 box(x-w/2,0.18,z,.25,.35,d,materials.dark);box(x+w/2,0.18,z,.25,.35,d,materials.dark);
}
const floorGrid=new THREE.GridHelper(48,48,0x9bb4c2,0x718896);floorGrid.position.y=-.08;scene.add(floorGrid);
// Ragdoll: linked rigid spheres with constraints, deliberately stylized.
let parts=[],constraints=[],tool='hand',cooldown=0,score=0;
function sphereBody(radius,mass,pos,material,scaleY=1){const shape=new CANNON.Sphere(radius);const body=new CANNON.Body({mass,shape,position:new CANNON.Vec3(...pos),linearDamping:.08,angularDamping:.18});world.addBody(body);const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,16,12),material);mesh.scale.y=scaleY;mesh.castShadow=true;scene.add(mesh);parts.push({body,mesh});return body;}
function link(a,b,pa,pb,dist){const c=new CANNON.DistanceConstraint(a,b,dist,1e5);world.addConstraint(c);constraints.push(c);}
function makeRagdoll(){for(const p of parts){world.removeBody(p.body);scene.remove(p.mesh);}for(const c of constraints)world.removeConstraint(c);parts=[];constraints=[];
 const y=3.5,x=0,z=3;
 const head=sphereBody(.36,1,[x,y+1.05,z],materials.rag);
 const chest=sphereBody(.48,3,[x,y+.25,z],materials.rag,1.2),hips=sphereBody(.4,2,[x,y-.55,z],materials.rag,1.1);
 const ls=sphereBody(.18,.7,[x-.7,y+.25,z],materials.rag),rs=sphereBody(.18,.7,[x+.7,y+.25,z],materials.rag);
 const lh=sphereBody(.15,.5,[x-1.25,y-.1,z],materials.rag),rh=sphereBody(.15,.5,[x+1.25,y-.1,z],materials.rag);
 const lf=sphereBody(.18,1,[x-.3,y-1.35,z],materials.rag,1.5),rf=sphereBody(.18,1,[x+.3,y-1.35,z],materials.rag,1.5);
 const lk=sphereBody(.19,1,[x-.3,y-1.0,z],materials.rag),rk=sphereBody(.19,1,[x+.3,y-1.0,z],materials.rag);
 link(head,chest,[0,-.3,0],[0,.5,0],.55);link(chest,hips,[0,-.5,0],[0,.4,0],.65);
 link(chest,ls,[-.35,.2,0],[0,0,0],.48);link(chest,rs,[.35,.2,0],[0,0,0],.48);
 link(ls,lh,[0,0,0],[0,0,0],.65);link(rs,rh,[0,0,0],[0,0,0],.65);
 link(hips,lk,[-.2,-.2,0],[0,.1,0],.65);link(hips,rk,[.2,-.2,0],[0,.1,0],.65);
 link(lk,lf,[0,-.1,0],[0,.1,0],.55);link(rk,rf,[0,-.1,0],[0,.1,0],.55);
}
makeRagdoll();
function impulseRagdoll(direction,force){const torso=parts[1]?.body;if(!torso)return;torso.applyImpulse(new CANNON.Vec3(direction.x*force,direction.y*force,direction.z*force),torso.position);}
function fireTool(){if(cooldown>0)return;cooldown=.45;const torso=parts[1]?.body;if(!torso)return;
 if(tool==='hand'||tool==='bat'){const dir=new THREE.Vector3();camera.getWorldDirection(dir);dir.y=.15;dir.normalize();impulseRagdoll(dir,tool==='bat'?19:8);say(tool==='bat'?'Bonk! Arcade knockback':'Pushed!');}
 else {const dir=new THREE.Vector3();camera.getWorldDirection(dir);const origin=camera.position.clone().add(dir.clone().multiplyScalar(1.2));const bolt=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),materials.bolt);bolt.position.copy(origin);scene.add(bolt);const vel=dir.multiplyScalar(28);let life=0;const tick=()=>{if(!bolt.parent)return;bolt.position.addScaledVector(vel,.016);life+=.016;if(bolt.position.distanceTo(new THREE.Vector3(torso.position.x,torso.position.y,torso.position.z))<1.2){impulseRagdoll(dir,14);say('Pulse hit!');scene.remove(bolt);return;}if(life>1.2){scene.remove(bolt);return;}requestAnimationFrame(tick)};tick();say('Pulse pistol fired');}
}
const keys={};let move={forward:false,back:false,left:false,right:false};
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key===' ')jump();if(e.key==='1')setTool('hand');if(e.key==='2')setTool('bat');if(e.key==='3')setTool('pistol');if(e.key.toLowerCase()==='r')reset();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('[data-move]').forEach(b=>{const k=b.dataset.move;const on=e=>{e.preventDefault();move[k]=true};const off=e=>{e.preventDefault();move[k]=false};b.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,off));});
function setTool(t){tool=t;document.querySelectorAll('.actions button').forEach(b=>b.classList.remove('selected'));document.getElementById(t).classList.add('selected');say(t.toUpperCase()+' selected');}
document.getElementById('hand').onclick=()=>setTool('hand');document.getElementById('bat').onclick=()=>setTool('bat');document.getElementById('pistol').onclick=()=>setTool('pistol');
document.getElementById('jump').onpointerdown=jump;
document.getElementById('reset').onclick=reset;
function jump(){const torso=parts[1]?.body;if(torso)torso.applyImpulse(new CANNON.Vec3(0,8,0),torso.position);}
function reset(){makeRagdoll();say('Ragdoll reset');}
function say(s){document.getElementById('message').textContent=s;}
let last=performance.now(),zoneName='';
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.033);last=now;world.step(1/60,dt,3);cooldown=Math.max(0,cooldown-dt);
 for(const p of parts){p.mesh.position.copy(p.body.position);p.mesh.quaternion.copy(p.body.quaternion);}
 const torso=parts[1]?.body;if(torso){
  const x=torso.position.x,z=torso.position.z;let zone='PLAZA';
  if(x<-8&&z<-4)zone='LAVA';else if(x>-4&&x<4&&z<-4)zone='ACID';else if(x>8&&z<-4)zone='WATER';else if(x<-8&&z>5)zone='ICE';else if(x>8&&z>5)zone='SLIDE';
  document.getElementById('zone').textContent=zone;
  if(zone!==zoneName){zoneName=zone;say(zone==='PLAZA'?'Explore the obstacle playground':zone+' ZONE — watch your footing');}
  if(zone==='LAVA'||zone==='ACID'){torso.applyForce(new CANNON.Vec3(0,-7,0),torso.position);document.getElementById('state').textContent='DANGER';}
  else if(zone==='WATER'){torso.applyForce(new CANNON.Vec3(0,8,0),torso.position);document.getElementById('state').textContent='FLOAT';}
  else if(zone==='ICE'||zone==='SLIDE'){torso.linearDamping=.01;document.getElementById('state').textContent='SLIPPERY';}
  else {torso.linearDamping=.08;document.getElementById('state').textContent='ACTIVE';}
  if(torso.position.y < -5)reset();
  const target=new THREE.Vector3(x,torso.position.y+1.1,z+5.5);camera.position.lerp(target,.08);camera.lookAt(x,torso.position.y+.1,z);
 }
 const forward=move.forward||keys.w||keys.arrowup,back=move.back||keys.s||keys.arrowdown,left=move.left||keys.a||keys.arrowleft,right=move.right||keys.d||keys.arrowright;
 if(torso){const v=new CANNON.Vec3((right?1:0)-(left?1:0),0,(back?1:0)-(forward?1:0));if(v.length()>0){v.normalize();v.scale(16,v);torso.applyForce(v,torso.position);}}
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
setTool('hand');
