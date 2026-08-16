import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/addons/geometries/RoundedBoxGeometry.js';

// 设备 / 浏览器能力检查（Vision Pro 等环境下 WebGL 可能被限制或不支持 ES 模块）
(function () {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) throw new Error('WebGL 不可用');
  } catch (e) {
    if (window.__showError) window.__showError('当前浏览器 / 设备似乎不支持 WebGL，无法显示 3D 画面。<br>请确认 Safari 已开启硬件加速，或改用「添加到主屏幕」的独立 App 方式打开。', true);
    throw e;
  }
})();

// ============================================================
//  小窝 · 多房间 3D 摆放工具
// ============================================================

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0.0, ...opts,
  });
}
function box(g, w, h, d, x, y, z, m) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
}

// ---------- 软家具工具：圆角盒 / 被子 / 枕头（让家具「软乎乎」） ----------
function roundedBox(w, h, d, r, m) {
  const rr = Math.min(r, Math.min(w, d) / 2 * 0.9);
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, rr), m);
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function makeQuilt(w, d, m) {
  const seg = 28;
  const geo = new THREE.PlaneGeometry(w, d, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let y = Math.sin(x * 1.6) * 0.05 + Math.cos(z * 1.4) * 0.05;
    y += Math.sin((x + z) * 2.2) * 0.03;
    y += Math.sin(x * 4.3 + 1) * 0.015 * Math.cos(z * 3.9);
    const ex = Math.abs(x) / (w / 2), ez = Math.abs(z) / (d / 2);
    const edge = Math.max(ex, ez);
    y -= Math.pow(edge, 3) * 0.12;   // 边缘自然下垂
    y += (1 - edge) * 0.04;          // 中央略鼓
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function makePillow(w, h, d, m) {
  const geo = new RoundedBoxGeometry(w, h, d, 4, Math.min(w, d) / 2 * 0.9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dist = Math.sqrt(Math.pow(x / (w / 2), 2) + Math.pow(z / (d / 2), 2));
    pos.setY(i, pos.getY(i) + (1 - Math.min(1, dist)) * h * 0.3); // 中间鼓、四角收
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}

// ---------- 每个房间一套调色板（统一语义键） ----------
const P = {
  study:    { floor:0xE7DFD2, wall:0xF0E9DD, wall2:0xEAE2D4, bg:0xF3EEE6, wood:0xC9B79C, fabric:0x8FA761, accent:0xD8B49B, plastic:0xB8B5AE, dark:0x6E6B63, plant:0x8FA761, white:0xF6F3ED, soft:0xF2ECE2 },
  bedroom:  { floor:0xEDE4E6, wall:0xF6E9EC, wall2:0xEFE2EA, bg:0xF7EEF1, wood:0xD9C3B0, fabric:0xE3B7BE, accent:0xC9BBDD, plastic:0xD7CDD6, dark:0x7A6F76, plant:0x9FB98A, white:0xFCF7F9, soft:0xF3E7EC },
  living:   { floor:0xE7DCC8, wall:0xF2EADB, wall2:0xECE0CC, bg:0xF4EEDF, wood:0xC9A878, fabric:0xC9A37E, accent:0x8A9A6B, plastic:0xC7BBA6, dark:0x6B5F4E, plant:0x8FA761, white:0xF8F3E8, soft:0xEFE6D4 },
  bathroom: { floor:0xDDEAE6, wall:0xEAF4F0, wall2:0xE2EEF0, bg:0xECF5F2, wood:0xCFC3B0, fabric:0xBFE3D6, accent:0xCBDDE8, plastic:0xD8E2E4, dark:0x6E7E80, plant:0x9FC2A8, white:0xFBFEFE, soft:0xE7F1EE },
  kitchen:  { floor:0xEDE6DA, wall:0xF5EFE3, wall2:0xEFE7D8, bg:0xF4EEE3, wood:0xCBB493, fabric:0xD98C6A, accent:0x8FA86B, plastic:0xD7D2C8, dark:0x6B6258, plant:0x8FA761, white:0xF8F4EC, soft:0xF0E9DC },
  balcony:  { floor:0xE3E8E4, wall:0xEAF1F4, wall2:0xE6EEF0, bg:0xEAF2F4, wood:0xCBB79A, fabric:0xE7C97E, accent:0x9FC2C8, plastic:0xD9DEDA, dark:0x6E7A76, plant:0x8FB27A, white:0xFBFEFE, soft:0xE9F0F0 },
};

// ---------- 家具工厂 ----------
function makeDesk(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),dark=mat(P.dark); box(g,4,0.22,2,0,1.6,0,wood); for(const[x,z]of[[-1.8,-0.8],[1.8,-0.8],[-1.8,0.8],[1.8,0.8]])box(g,0.22,1.6,0.22,x,0.8,z,dark); box(g,1.2,0.5,1.6,-1.3,1.25,0,mat(P.accent,{roughness:0.6})); return g; }
function makeChair(P){ const g=new THREE.Group(); const f=mat(P.fabric,{roughness:0.5}),d=mat(P.dark); box(g,1.4,0.2,1.4,0,1.2,0,f); box(g,1.4,1.5,0.2,0,1.95,-0.6,f); for(const[x,z]of[[-0.55,-0.55],[0.55,-0.55],[-0.55,0.55],[0.55,0.55]])box(g,0.16,1.2,0.16,x,0.6,z,d); return g; }
function makeBookshelf(P){ const g=new THREE.Group(); const f=mat(P.wood,{roughness:0.6}); const W=3,H=5,D=1.2,t=0.18; box(g,t,H,D,-W/2+t/2,H/2,0,f); box(g,t,H,D,W/2-t/2,H/2,0,f); box(g,W,t,D,0,H-t/2,0,f); box(g,W,t,D,0,t/2,0,f); for(const y of[H*0.34,H*0.66])box(g,W,t,D,0,y,0,f); const cols=[P.accent,P.plant,P.plastic,P.fabric]; const bottoms=[t,H*0.34+t/2,H*0.66+t/2]; for(let s=0;s<3;s++){let x=-W/2+0.4,i=0;while(x<W/2-0.4){const bh=0.9+Math.random()*0.5,bw=0.16+Math.random()*0.12;box(g,bw,bh,D-0.3,x,bottoms[s]+bh/2,0,mat(cols[i%cols.length],{roughness:0.7}));x+=bw+0.05;i++;}} return g; }
function makeLamp(P){ const g=new THREE.Group(); const d=mat(P.dark),soft=mat(P.soft,{roughness:0.7,side:THREE.DoubleSide}); const base=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.6,0.15,32),d); base.position.y=0.075; base.castShadow=true; g.add(base); const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,4,16),d); pole.position.y=2; pole.castShadow=true; g.add(pole); const shade=new THREE.Mesh(new THREE.ConeGeometry(0.9,1.1,32,1,true),soft); shade.position.y=4; shade.castShadow=true; g.add(shade); const light=new THREE.PointLight(0xFFE9C7,0.55,9,2); light.position.y=3.9; g.add(light); g.userData.light=light; g.userData.lightOn=true; return g; }
function makePlant(P){ const g=new THREE.Group(); const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.4,0.9,24),mat(P.accent,{roughness:0.6})); pot.position.y=0.45; pot.castShadow=true; pot.receiveShadow=true; g.add(pot); const fm=mat(P.plant,{roughness:0.8}); const f1=new THREE.Mesh(new THREE.IcosahedronGeometry(0.8,1),fm); f1.position.y=1.5; f1.castShadow=true; const f2=new THREE.Mesh(new THREE.IcosahedronGeometry(0.55,1),fm); f2.position.set(0.4,1.9,0.1); const f3=new THREE.Mesh(new THREE.IcosahedronGeometry(0.5,1),fm); f3.position.set(-0.35,1.8,-0.2); g.add(f1,f2,f3); return g; }
function makeArmchair(P){ const g=new THREE.Group(); const f=mat(P.fabric,{roughness:0.55}),d=mat(P.dark); box(g,2.2,0.6,2.2,0,0.7,0,f); box(g,2.2,1.6,0.5,0,1.6,-0.85,f); box(g,0.4,0.9,2.2,-0.9,1.05,0,f); box(g,0.4,0.9,2.2,0.9,1.05,0,f); for(const[x,z]of[[-0.9,-0.9],[0.9,-0.9],[-0.9,0.9],[0.9,0.9]])box(g,0.2,0.4,0.2,x,0.2,z,d); return g; }
function makeSideTable(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),d=mat(P.dark); box(g,1.4,0.18,1.4,0,1.1,0,wood); for(const[x,z]of[[-0.55,-0.55],[0.55,-0.55],[-0.55,0.55],[0.55,0.55]])box(g,0.14,1.1,0.14,x,0.55,z,d); const ball=new THREE.Mesh(new THREE.SphereGeometry(0.3,24,24),mat(P.accent,{roughness:0.4})); ball.position.y=1.5; ball.castShadow=true; g.add(ball); return g; }
function makeCat(P){ const g=new THREE.Group(); const body=mat(P.soft,{roughness:0.7}),eye=mat(P.dark); const b=new THREE.Mesh(new THREE.CapsuleGeometry(0.4,0.7,8,16),body); b.rotation.z=Math.PI/2; b.position.y=0.5; b.castShadow=true; g.add(b); const h=new THREE.Mesh(new THREE.SphereGeometry(0.42,24,24),body); h.position.set(0.55,0.75,0); h.castShadow=true; g.add(h); for(const z of[-0.18,0.18]){const e=new THREE.Mesh(new THREE.ConeGeometry(0.14,0.3,12),body); e.position.set(0.6,1.05,z); g.add(e);} for(const z of[-0.14,0.14]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.06,12,12),eye); e.position.set(0.92,0.8,z); g.add(e);} const tail=new THREE.Mesh(new THREE.CapsuleGeometry(0.08,0.6,6,12),body); tail.position.set(-0.6,0.6,0); tail.rotation.z=-0.6; g.add(tail); g.userData.tail=tail; g.userData.tailPhase=Math.random()*Math.PI*2; return g; }
function makeBed(P){ const g=new THREE.Group(); const frame=mat(P.dark,{roughness:0.7}),fab=mat(P.fabric,{roughness:0.92}),acc=mat(P.accent,{roughness:0.92}),wht=mat(P.white,{roughness:0.95});
  const base=roundedBox(4.6,0.5,5.2,0.25,frame); base.position.set(0,0.25,0); g.add(base);
  const mattress=roundedBox(4.4,0.55,5.0,0.3,fab); mattress.position.set(0,0.78,-0.05); g.add(mattress);
  const head=roundedBox(4.7,1.9,0.5,0.25,frame); head.position.set(0,1.25,-2.55); g.add(head);
  const quilt=makeQuilt(4.3,3.8,acc); quilt.position.set(0,0.95,0.7); g.add(quilt);
  for(const x of[-1.0,1.0]){const p=makePillow(1.8,0.55,1.05,wht); p.position.set(x,1.12,-1.9); p.rotation.y=(x<0?0.15:-0.15); g.add(p);}
  return g; }
function makeNightstand(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),acc=mat(P.accent,{roughness:0.6}); box(g,1.4,1.4,1.4,0,0.7,0,wood); box(g,1.0,0.4,1.2,-0.1,0.85,0.05,acc); return g; }
function makeWardrobe(P){ const g=new THREE.Group(); const body=mat(P.plastic,{roughness:0.5}),dark=mat(P.dark); box(g,3,5,1.4,0,2.5,0,body); box(g,0.04,5,0.04,0,2.5,0.72,dark); box(g,0.12,0.4,0.06,-0.25,2.5,0.74,dark); box(g,0.12,0.4,0.06,0.25,2.5,0.74,dark); return g; }
function makeRug(P){ const g=new THREE.Group(); const r=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,0.06,48),mat(P.accent,{roughness:1})); r.position.y=0.03; r.receiveShadow=true; g.add(r); return g; }
function makeTableLamp(P){ const g=new THREE.Group();
  const cream=new THREE.MeshPhysicalMaterial({color:TOASTER.cream,roughness:0.82,metalness:0,sheen:0.6,sheenRoughness:0.5,sheenColor:new THREE.Color(0xffffff),clearcoat:0.12,clearcoatRoughness:0.6});
  const sage=new THREE.MeshPhysicalMaterial({color:TOASTER.sage,roughness:0.82,metalness:0,sheen:0.5,sheenRoughness:0.5});
  const base=new THREE.Mesh(new THREE.SphereGeometry(0.5,32,20,0,Math.PI*2,0,Math.PI/2),cream); base.scale.set(1,0.45,1); base.position.y=0.0; base.castShadow=true; base.receiveShadow=true; g.add(base);  // 扁圆底座
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.16,0.85,24),cream); pole.position.y=0.6; pole.castShadow=true; g.add(pole);  // 短胖灯杆
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.2,0.06,16,32),sage); collar.position.y=1.02; collar.rotation.x=Math.PI/2; g.add(collar);  // 绿圈
  const shade=new THREE.Mesh(new THREE.SphereGeometry(0.62,32,24,0,Math.PI*2,0,Math.PI/2),cream); shade.scale.set(1,0.85,1); shade.position.y=1.05; shade.castShadow=true; g.add(shade);  // 有机圆顶灯罩
  const rimRing=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.06,12,32),sage); rimRing.position.y=1.05; rimRing.rotation.x=Math.PI/2; g.add(rimRing);  // 灯罩底绿边
  const light=new THREE.PointLight(0xFFE9C7,0.4,7,2); light.position.y=1.25; g.add(light);
  const rimL=new THREE.PointLight(0xffffff,0.3,3,2); rimL.position.set(-0.5,1.0,0.7); g.add(rimL);  // 只勾勒本件的弱边缘光
  g.userData.light=light; g.userData.rimLight=rimL; g.userData.lightOn=true; return g; }
function makeBear(P){ const g=new THREE.Group(); const body=mat(P.soft,{roughness:0.8}),eye=mat(P.dark); const m=new THREE.Mesh(new THREE.SphereGeometry(0.7,24,24),body); m.position.y=0.7; m.scale.set(1,1.1,0.9); m.castShadow=true; g.add(m); const h=new THREE.Mesh(new THREE.SphereGeometry(0.5,24,24),body); h.position.y=1.5; h.castShadow=true; g.add(h); for(const z of[-0.25,0.25]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.18,16,16),body); e.position.set(0,1.85,z); g.add(e);} for(const z of[-0.18,0.18]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.06,12,12),eye); e.position.set(0.42,1.55,z); g.add(e);} const sn=new THREE.Mesh(new THREE.SphereGeometry(0.18,16,16),mat(P.white)); sn.position.set(0.45,1.4,0); g.add(sn); return g; }
function makeCushion(P){ const g=new THREE.Group(); const c=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.5,1.1),mat(P.accent,{roughness:0.7})); c.position.y=0.25; c.castShadow=true; c.receiveShadow=true; g.add(c); return g; }
function makeSofa(P){ const g=new THREE.Group(); const f=mat(P.fabric,{roughness:0.92}),d=mat(P.dark,{roughness:0.6}),acc=mat(P.accent,{roughness:0.92});
  // 整体加大圆角，轮廓更圆润可爱
  const seat=roundedBox(4.6,0.85,2.4,0.42,f); seat.position.set(0,0.78,0); g.add(seat);
  const back=roundedBox(4.6,1.7,0.72,0.42,f); back.position.set(0,1.66,-0.84); g.add(back);
  const la=roundedBox(0.72,1.3,2.4,0.42,f); la.position.set(-1.94,1.12,0); g.add(la);
  const ra=roundedBox(0.72,1.3,2.4,0.42,f); ra.position.set(1.94,1.12,0); g.add(ra);
  // 靠背坐垫（圆鼓鼓）
  for(const x of[-1.1,1.1]){const bc=makePillow(1.35,0.7,1.05,acc); bc.position.set(x,1.36,-0.55); bc.rotation.y=0.08; g.add(bc);}
  // 座垫
  for(const x of[-1.1,1.1]){const cp=makePillow(1.5,0.55,1.25,acc); cp.position.set(x,1.2,-0.05); cp.rotation.y=0.06; g.add(cp);}
  // 圆角脚
  for(const[x,z]of[[-1.75,-1.0],[1.75,-1.0],[-1.75,1.0],[1.75,1.0]]){const lg=roundedBox(0.26,0.5,0.26,0.1,d); lg.position.set(x,0.25,z); g.add(lg);}
  return g; }
function makeCoffeeTable(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),d=mat(P.dark); box(g,2.4,0.18,1.4,0,0.7,0,wood); for(const[x,z]of[[-1.0,-0.55],[1.0,-0.55],[-1.0,0.55],[1.0,0.55]])box(g,0.14,0.7,0.14,x,0.35,z,d); return g; }
function makeTvUnit(P){ const g=new THREE.Group(); const d=mat(P.dark,{roughness:0.4}); const screen=mat(0x2a2a2a,{roughness:0.2,metalness:0.1,emissive:0x111418,emissiveIntensity:0.4}); box(g,4,0.6,1.2,0,0.3,0,d); box(g,3.6,2.0,0.18,0,1.6,0.5,d); const sc=new THREE.Mesh(new THREE.PlaneGeometry(3.3,1.7),screen); sc.position.set(0,1.6,0.6); g.add(sc); return g; }
function makeBathtub(P){ const g=new THREE.Group(); const w=mat(P.white,{roughness:0.3}); box(g,3.4,1.0,5.4,0,0.5,0,w); box(g,3.0,0.6,5.0,0,0.9,0,mat(P.soft,{roughness:0.5})); return g; }
function makeSink(P){ const g=new THREE.Group(); const w=mat(P.white,{roughness:0.3}); box(g,2.2,0.9,1.4,0,0.45,0,w); const basin=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.4,0.3,24),mat(P.soft,{roughness:0.5})); basin.position.y=0.95; g.add(basin); return g; }
function makeToilet(P){ const g=new THREE.Group(); const w=mat(P.white,{roughness:0.3}); box(g,1.4,0.7,2.0,0,0.35,0,w); const seat=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.5,1.4),w); seat.position.set(0,0.85,-0.2); seat.castShadow=true; g.add(seat); const tank=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.2,0.7),w); tank.position.set(0,0.9,-1.0); tank.castShadow=true; g.add(tank); return g; }
function makeTowelRack(P){ const g=new THREE.Group(); const d=mat(P.dark); const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.2,12),d); bar.rotation.z=Math.PI/2; bar.position.y=1.6; bar.castShadow=true; g.add(bar); for(const x of[-0.7,0,0.7]){const t=new THREE.Mesh(new THREE.BoxGeometry(0.5,1.2,0.08),mat(P.accent,{roughness:0.8})); t.position.set(x,1.0,0); g.add(t);} return g; }
function makeBathMat(P){ const g=new THREE.Group(); const r=new THREE.Mesh(new THREE.BoxGeometry(2.4,0.06,1.6),mat(P.accent,{roughness:1})); r.position.y=0.03; r.receiveShadow=true; g.add(r); return g; }
function makeDiffuser(P){ const g=new THREE.Group(); const body=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.45,0.7,24),mat(P.accent,{roughness:0.4})); body.position.y=0.35; body.castShadow=true; g.add(body); const top=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.4,0.2,24),mat(P.white,{roughness:0.4})); top.position.y=0.8; g.add(top); const mist=new THREE.Mesh(new THREE.SphereGeometry(0.18,16,16),new THREE.MeshStandardMaterial({color:P.white,transparent:true,opacity:0.35,roughness:1})); mist.position.y=1.1; g.add(mist); return g; }
function makePicture(P){ const g=new THREE.Group(); box(g,3,2.2,0.12,0,0,0,mat(P.dark,{roughness:0.5})); const art=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.8),mat(P.accent,{roughness:0.9})); art.position.z=0.07; g.add(art); const m1=new THREE.Mesh(new THREE.CircleGeometry(0.4,24,0,Math.PI),mat(P.plant,{roughness:0.9})); m1.position.set(-0.6,0.1,0.08); g.add(m1); const m2=new THREE.Mesh(new THREE.CircleGeometry(0.5,24,0,Math.PI),mat(P.fabric,{roughness:0.9})); m2.position.set(0.5,0.1,0.08); g.add(m2); return g; }
function makeClock(P){ const g=new THREE.Group(); const face=new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.7,0.12,32),mat(P.white,{roughness:0.4})); face.rotation.x=Math.PI/2; face.castShadow=true; g.add(face); const ring=new THREE.Mesh(new THREE.TorusGeometry(0.7,0.07,12,32),mat(P.dark)); g.add(ring); const hm=mat(P.dark); const h1=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.4,0.04),hm); h1.position.set(0,0.2,0.08); g.add(h1); const h2=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.05,0.04),hm); h2.position.set(0.15,0,0.08); g.add(h2); return g; }
function makeAlarmClock(P){ const g=new THREE.Group(); const body=new THREE.Mesh(new THREE.BoxGeometry(1.0,0.7,0.5),mat(P.fabric,{roughness:0.6})); body.castShadow=true; g.add(body); for(const x of[-0.5,0.5]){const bell=new THREE.Mesh(new THREE.SphereGeometry(0.22,16,16,0,Math.PI*2,0,Math.PI/2),mat(P.accent,{roughness:0.6})); bell.position.set(x,0.35,0); g.add(bell);} const face=new THREE.Mesh(new THREE.CircleGeometry(0.3,24),mat(P.white,{roughness:0.4})); face.position.set(0,0.1,0.26); g.add(face); return g; }
function makeMirror(P){ const g=new THREE.Group(); const frame=new THREE.Mesh(new THREE.TorusGeometry(0.9,0.12,16,40),mat(P.white,{roughness:0.4})); g.add(frame); const glass=new THREE.Mesh(new THREE.CircleGeometry(0.9,40),new THREE.MeshStandardMaterial({color:0xdfe9ea,roughness:0.05,metalness:0.2})); glass.position.z=0.02; g.add(glass); return g; }

// ---------- 厨房 / 阳台 新增家具 ----------
function makeCounter(P){ const g=new THREE.Group(); const body=mat(P.wood,{roughness:0.5}),top=mat(P.soft,{roughness:0.4}),dark=mat(P.dark); box(g,5,2.2,1.4,0,1.1,0,body); box(g,5.2,0.2,1.6,0,2.3,0,top); const sink=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.45,0.3,24),mat(P.soft,{roughness:0.5})); sink.position.set(-1.4,2.25,0); g.add(sink); const faucet=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.8,12),mat(P.plastic,{roughness:0.3,metalness:0.2})); faucet.position.set(-1.4,2.7,-0.2); g.add(faucet); for(const dx of[-1.5,0,1.5]){const h=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.5,0.06),dark); h.position.set(dx,1.2,0.72); g.add(h);} return g; }
function makeFridge(P){ const g=new THREE.Group(); const w=mat(P.plastic,{roughness:0.35}); box(g,2,4.4,1.8,0,2.2,0,w); const line=new THREE.Mesh(new THREE.BoxGeometry(2.01,0.06,1.81),mat(P.dark,{roughness:0.5})); line.position.y=2.9; g.add(line); for(const y of[3.4,1.9]){const h=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.5,0.08),mat(P.dark)); h.position.set(0.8,y,0.9); g.add(h);} return g; }
function makeStove(P){ const g=new THREE.Group(); const body=mat(P.dark,{roughness:0.4}); box(g,2.2,1.2,1.6,0,0.6,0,body); const top=new THREE.Mesh(new THREE.BoxGeometry(2.3,0.1,1.7),mat(P.plastic,{roughness:0.3,metalness:0.2})); top.position.y=1.2; g.add(top); for(const[x,z]of[[-0.5,-0.4],[0.5,-0.4],[-0.5,0.4],[0.5,0.4]]){const b=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,0.06,24),mat(0x2a2a2a,{roughness:0.3,metalness:0.3})); b.position.set(x,1.26,z); g.add(b);} const knob=mat(P.accent,{roughness:0.5}); for(let i=0;i<3;i++){const k=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,0.1,16),knob); k.rotation.x=Math.PI/2; k.position.set(-0.6+i*0.6,0.8,0.82); g.add(k);} return g; }
function makeDiningTable(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),dark=mat(P.dark); box(g,4,0.2,2.2,0,1.4,0,wood); for(const[x,z]of[[-1.7,-0.9],[1.7,-0.9],[-1.7,0.9],[1.7,0.9]])box(g,0.18,1.4,0.18,x,0.7,z,dark); return g; }
// 烤面包机风格：奶油主体 + 鼠尾草绿点缀、全大圆角、哑光磨砂、矮胖比例
const TOASTER = { cream:0xEFE7D7, sage:0xA3B18A, sageD:0x8A9A78 };
function makeKettle(P){ const g=new THREE.Group();
  // 硅胶/磨砂橡胶质感：哑光 + 绒面光泽(sheen) + 极轻清漆
  const cream=new THREE.MeshPhysicalMaterial({color:TOASTER.cream,roughness:0.82,metalness:0,sheen:0.6,sheenRoughness:0.5,sheenColor:new THREE.Color(0xffffff),clearcoat:0.12,clearcoatRoughness:0.6});
  const sage=new THREE.MeshPhysicalMaterial({color:TOASTER.sage,roughness:0.82,metalness:0,sheen:0.5,sheenRoughness:0.5});
  const sageD=new THREE.MeshPhysicalMaterial({color:TOASTER.sageD,roughness:0.82,metalness:0,sheen:0.5,sheenRoughness:0.5});
  // 有机鼓肚壶身（旋转成型，真正圆鼓起来，不是方块倒角）
  const pts=[[0.0,0.0],[0.55,0.0],[0.6,0.12],[0.66,0.4],[0.63,0.68],[0.54,0.92],[0.47,1.05]].map(p=>new THREE.Vector2(p[0],p[1]));
  const body=new THREE.Mesh(new THREE.LatheGeometry(pts,48),cream); body.position.y=0.05; body.castShadow=true; body.receiveShadow=true; g.add(body);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.6,0.12,48),sageD); base.position.y=0.06; base.castShadow=true; g.add(base);          // 底部绿基座
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.5,0.07,16,48),sage); collar.position.y=1.05; collar.rotation.x=Math.PI/2; g.add(collar);   // 顶绿圈
  const lid=new THREE.Mesh(new THREE.SphereGeometry(0.5,32,20,0,Math.PI*2,0,Math.PI/2),sage); lid.position.y=1.05; lid.castShadow=true; g.add(lid);  // 圆顶盖
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.16,20,16),sageD); knob.position.y=1.55; g.add(knob);                                          // 绿旋钮
  const spout=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,0.55,20),cream); spout.position.set(0.68,0.82,0); spout.rotation.z=-0.6; spout.castShadow=true; g.add(spout);  // 圆润壶嘴
  const handle=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.13,16,28,Math.PI),sage); handle.position.set(-0.6,0.6,0); handle.rotation.z=Math.PI/2; handle.castShadow=true; g.add(handle);  // 胖绿手柄
  const rim=new THREE.PointLight(0xffffff,0.32,3,2); rim.position.set(-0.6,1.0,0.8); g.add(rim);   // 只勾勒本件的弱边缘光
  return g; }
function makeCeilingLamp(P){ const g=new THREE.Group(); const d=mat(P.dark),shade=mat(P.soft,{roughness:0.7,side:THREE.DoubleSide}); const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,2,8),d); cord.position.y=7; g.add(cord); const sh=new THREE.Mesh(new THREE.ConeGeometry(1.0,1.0,32,1,true),shade); sh.position.y=6; sh.rotation.x=Math.PI; sh.castShadow=true; g.add(sh); const light=new THREE.PointLight(0xFFE9C7,0.6,12,2); light.position.y=5.6; g.add(light); g.userData.light=light; g.userData.lightOn=true; return g; }
function makeLoungeChair(P){ const g=new THREE.Group(); const f=mat(P.fabric,{roughness:0.6}),d=mat(P.dark),wood=mat(P.wood,{roughness:0.5}); const seat=box(g,2.6,0.22,1.1,0,0.9,-0.3,wood); seat.rotation.x=-0.35; const back=box(g,2.6,0.22,1.1,0,1.7,0.6,wood); back.rotation.x=-0.7; const pad1=box(g,2.4,0.22,1.0,0,1.05,-0.3,f); pad1.rotation.x=-0.35; const pad2=box(g,2.4,0.22,1.0,0,1.85,0.6,f); pad2.rotation.x=-0.7; for(const[x,z]of[[-1.1,-0.8],[1.1,-0.8],[-1.1,0.2],[1.1,0.2]])box(g,0.16,0.6,0.16,x,0.3,z,d); return g; }
function makePlantBig(P){ const g=new THREE.Group(); const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.55,1.2,28),mat(P.accent,{roughness:0.6})); pot.position.y=0.6; pot.castShadow=true; pot.receiveShadow=true; g.add(pot); const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,2.2,12),mat(P.wood,{roughness:0.7})); trunk.position.y=2.2; trunk.castShadow=true; g.add(trunk); const fm=mat(P.plant,{roughness:0.8}); for(let i=0;i<7;i++){const a=(i/7)*Math.PI*2; const lf=new THREE.Mesh(new THREE.ConeGeometry(0.5,1.6,12),fm); lf.position.set(Math.cos(a)*0.7,3+Math.random()*0.6,Math.sin(a)*0.7); lf.rotation.z=Math.cos(a)*0.4; lf.rotation.x=Math.sin(a)*0.4; g.add(lf);} return g; }
function makePlantShelf(P){ const g=new THREE.Group(); const wood=mat(P.wood,{roughness:0.5}),d=mat(P.dark); const H=3.4; box(g,1.6,0.16,0.7,0,0.8,0,wood); box(g,1.6,0.16,0.7,0,2.4,0,wood); for(const[x,z]of[[-0.7,-0.25],[0.7,-0.25],[-0.7,0.25],[0.7,0.25]])box(g,0.12,H,0.12,x,H/2,z,d); const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.24,0.5,18),mat(P.accent,{roughness:0.6})); pot.position.set(0,1.3,0); g.add(pot); const lp=new THREE.Mesh(new THREE.IcosahedronGeometry(0.5,1),mat(P.plant,{roughness:0.8})); lp.position.set(0,1.9,0); g.add(lp); return g; }
function makeClothesRack(P){ const g=new THREE.Group(); const d=mat(P.dark),fab=mat(P.fabric,{roughness:0.7}); const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,3,12),d); bar.rotation.z=Math.PI/2; bar.position.y=3; bar.castShadow=true; g.add(bar); for(const x of[-1.4,1.4])box(g,0.08,3,0.08,x,1.5,0,d); box(g,2.4,0.12,1.2,0,0.06,0,d); const c1=new THREE.Mesh(new THREE.BoxGeometry(0.8,1.2,0.08),fab); c1.position.set(-0.7,2.4,0); g.add(c1); const c2=new THREE.Mesh(new THREE.BoxGeometry(0.7,1.0,0.08),mat(P.accent,{roughness:0.7})); c2.position.set(0.6,2.5,0); g.add(c2); return g; }
function makeRailing(P){ const g=new THREE.Group(); const m=mat(P.plastic,{roughness:0.4}); box(g,6,0.2,0.2,0,1.0,0,m); box(g,6,0.2,0.2,0,0.1,0,m); for(let x=-2.8;x<=2.8;x+=0.7)box(g,0.12,1.0,0.12,x,0.55,0,m); return g; }

// ---------- 丰富物品：iMac / 小物件 ----------
function makeIMac(P){ const g=new THREE.Group();
  const body=mat(P.white,{roughness:0.4}), chin=mat(P.plastic,{roughness:0.4});
  const screenFace=mat(0x1a1d22,{roughness:0.15,metalness:0.1,emissive:0x0a0c10,emissiveIntensity:0.35});
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.08,28),chin); foot.position.y=0.04; foot.castShadow=true; g.add(foot);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.16,0.4,20),chin); neck.position.y=0.28; neck.castShadow=true; g.add(neck);
  const screen=roundedBox(1.7,1.0,0.1,0.05,body); screen.position.y=1.0; screen.castShadow=true; g.add(screen);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.85),screenFace); face.position.set(0,1.0,0.06); g.add(face);
  const logo=new THREE.Mesh(new THREE.CircleGeometry(0.08,20),mat(P.white,{roughness:0.3})); logo.position.set(0,1.0,0.061); g.add(logo);
  return g; }
function makeMug(P){ const g=new THREE.Group(); const c=mat(P.accent,{roughness:0.5});
  const body=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.24,0.5,24),c); body.position.y=0.25; body.castShadow=true; g.add(body);
  const coffee=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.24,0.04,24),mat(0x5a3a28,{roughness:0.6})); coffee.position.y=0.49; g.add(coffee);
  const h=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.05,12,20,Math.PI*1.3),c); h.position.set(0.3,0.28,0); h.rotation.z=Math.PI*0.5; g.add(h);
  return g; }
function makeBooks(P){ const g=new THREE.Group(); const cols=[P.accent,P.plant,P.fabric,P.plastic];
  const defs=[[1.0,0.22,0.72],[0.86,0.2,0.62],[0.96,0.24,0.68],[0.82,0.18,0.6]]; let y=0;
  for(let i=0;i<defs.length;i++){const[w,h,d]=defs[i]; const b=roundedBox(w,h,d,0.08,mat(cols[i%cols.length],{roughness:0.85})); b.position.set((i%2?0.05:-0.05),y+h/2,0); g.add(b); y+=h;}
  return g; }
function makeVase(P){ const g=new THREE.Group();
  const pot=new THREE.Mesh(new THREE.LatheGeometry([[0,0],[0.28,0],[0.32,0.1],[0.22,0.4],[0.18,0.7],[0.2,0.9],[0.16,1.0]].map(p=>new THREE.Vector2(p[0],p[1])),28),mat(P.accent,{roughness:0.5})); pot.position.y=0; pot.castShadow=true; g.add(pot);
  const fm=mat(P.plant,{roughness:0.8}); for(let i=0;i<3;i++){const a=(i/3)*Math.PI*2; const lf=new THREE.Mesh(new THREE.ConeGeometry(0.14,0.6,10),fm); lf.position.set(Math.cos(a)*0.12,1.4+Math.random()*0.2,Math.sin(a)*0.12); lf.rotation.z=Math.cos(a)*0.3; lf.rotation.x=Math.sin(a)*0.3; g.add(lf);}
  return g; }
function makePouf(P){ const g=new THREE.Group(); const c=roundedBox(1.3,0.7,1.3,0.35,mat(P.accent,{roughness:0.9})); c.position.y=0.35; c.castShadow=true; g.add(c); return g; }
function makeStool(P){ const g=new THREE.Group(); const seat=roundedBox(1.1,0.2,1.1,0.1,mat(P.wood,{roughness:0.5})); seat.position.y=1.1; seat.castShadow=true; g.add(seat);
  const d=mat(P.dark); for(let i=0;i<3;i++){const a=(i/3)*Math.PI*2; const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,1.1,12),d); leg.position.set(Math.cos(a)*0.4,0.55,Math.sin(a)*0.4); g.add(leg);}
  return g; }
function makeFruitBowl(P){ const g=new THREE.Group();
  const bowl=new THREE.Mesh(new THREE.SphereGeometry(0.6,24,16,0,Math.PI*2,Math.PI*0.5,Math.PI*0.5),mat(P.white,{roughness:0.4})); bowl.position.y=0.3; bowl.castShadow=true; g.add(bowl);
  const fc=[0xD98C6A,0xC9BBDD,0x8FA761,0xE3B7BE,0xF0C36B]; for(let i=0;i<5;i++){const fr=new THREE.Mesh(new THREE.SphereGeometry(0.16+Math.random()*0.05,16,16),mat(fc[i%fc.length],{roughness:0.5})); fr.position.set((Math.random()-0.5)*0.6,0.55+(Math.random()-0.5)*0.1,(Math.random()-0.5)*0.6); g.add(fr);}
  return g; }
function makeLaundry(P){ const g=new THREE.Group(); const b=roundedBox(1.4,1.4,1.4,0.2,mat(P.fabric,{roughness:0.85})); b.position.y=0.7; b.castShadow=true; g.add(b);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.08,12,28),mat(P.accent,{roughness:0.6})); rim.position.y=1.4; rim.rotation.x=Math.PI/2; g.add(rim); return g; }
function makeSpeaker(P){ const g=new THREE.Group(); const b=roundedBox(0.8,1.4,0.8,0.18,mat(P.dark,{roughness:0.6})); b.position.y=0.7; b.castShadow=true; g.add(b);
  const g1=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,0.05,24),mat(P.plastic,{roughness:0.4})); g1.rotation.x=Math.PI/2; g1.position.set(0,0.95,0.41); g.add(g1); return g; }
function makeBall(P){ const g=new THREE.Group(); const b=new THREE.Mesh(new THREE.SphereGeometry(0.35,24,24),mat(P.accent,{roughness:0.5})); b.position.y=0.35; b.castShadow=true; g.add(b);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.35,24,24,0,Math.PI*2,0,Math.PI*0.4),mat(P.white,{roughness:0.5})); cap.position.y=0.35; g.add(cap); return g; }

const MAKERS = {
  desk:makeDesk, chair:makeChair, bookshelf:makeBookshelf, lamp:makeLamp, plant:makePlant,
  armchair:makeArmchair, sideTable:makeSideTable, cat:makeCat,
  bed:makeBed, nightstand:makeNightstand, wardrobe:makeWardrobe, rug:makeRug, tableLamp:makeTableLamp, bear:makeBear, cushion:makeCushion,
  sofa:makeSofa, coffeeTable:makeCoffeeTable, tvUnit:makeTvUnit,
  bathtub:makeBathtub, sink:makeSink, toilet:makeToilet, towelRack:makeTowelRack, bathMat:makeBathMat, diffuser:makeDiffuser,
  picture:makePicture, wallArt:makePicture, clock:makeClock, alarmClock:makeAlarmClock, mirror:makeMirror,
  counter:makeCounter, fridge:makeFridge, stove:makeStove, diningTable:makeDiningTable, kettle:makeKettle, ceilingLamp:makeCeilingLamp,
  loungeChair:makeLoungeChair, plantBig:makePlantBig, plantShelf:makePlantShelf, clothesRack:makeClothesRack, railing:makeRailing,
  imac:makeIMac, mug:makeMug, books:makeBooks, vase:makeVase, pouf:makePouf, stool:makeStool, fruitBowl:makeFruitBowl, laundry:makeLaundry, speaker:makeSpeaker, ball:makeBall,
};

// ---------- 放置逻辑元数据 ----------
// cls: 'heavy' 只能落地（举不到别处）；'light' 可吸附到带平顶家具顶面
// top: 顶面可放置高度（被放物体底部 y），无则为不可当底座
// foot:[w,d] 底面占地尺寸，用于支撑探测时判断 (x,z) 是否落在家具上
const META = {
  desk:{cls:'heavy',top:1.7,foot:[4,2]},     chair:{cls:'heavy',top:1.3,foot:[1.4,1.4]},
  bookshelf:{cls:'heavy',top:5,foot:[3,1.2]}, lamp:{cls:'light',foot:[1.2,1.2]},
  plant:{cls:'light',foot:[1,1]},            armchair:{cls:'heavy',top:1.3,foot:[2.2,2.2]},
  sideTable:{cls:'heavy',top:1.2,foot:[1.4,1.4]}, cat:{cls:'light',foot:[1.2,1.2]},
  bed:{cls:'heavy',top:1.3,foot:[4.6,5.2]},  nightstand:{cls:'heavy',top:1.4,foot:[1.4,1.4]},
  wardrobe:{cls:'heavy',foot:[3,1.4]},       rug:{cls:'heavy',foot:[6.4,6.4]},
  tableLamp:{cls:'light',foot:[0.9,0.9]},    bear:{cls:'light',foot:[1,1]},
  cushion:{cls:'light',foot:[1.1,1.1]},      sofa:{cls:'heavy',top:1.2,foot:[4.6,2.4]},
  coffeeTable:{cls:'heavy',top:0.8,foot:[2.4,1.4]}, tvUnit:{cls:'heavy',top:0.6,foot:[4,1.2]},
  bathtub:{cls:'heavy',top:1.0,foot:[3.4,5.4]}, sink:{cls:'heavy',top:0.9,foot:[2.2,1.4]},
  toilet:{cls:'heavy',top:1.35,foot:[1.4,2.0]}, towelRack:{cls:'heavy',foot:[2.2,0.2]},
  bathMat:{cls:'heavy',foot:[2.4,1.6]},      diffuser:{cls:'light',foot:[0.9,0.9]},
  counter:{cls:'heavy',top:2.4,foot:[5,1.4]}, fridge:{cls:'heavy',foot:[2,1.8]},
  stove:{cls:'heavy',top:1.3,foot:[2.2,1.6]}, diningTable:{cls:'heavy',top:1.5,foot:[4,2.2]},
  kettle:{cls:'light',foot:[1.25,1.0]},     ceilingLamp:{cls:'light',foot:[2,2]},
  loungeChair:{cls:'heavy',top:1.7,foot:[2.6,1.1]}, plantBig:{cls:'light',foot:[1.4,1.4]},
  plantShelf:{cls:'heavy',top:2.4,foot:[1.6,0.7]}, clothesRack:{cls:'heavy',foot:[3,0.12]},
  railing:{cls:'heavy',foot:[6,0.2]},        alarmClock:{cls:'light',foot:[1,0.5]},
  imac:{cls:'light',foot:[1.7,1.0]},         mug:{cls:'light',foot:[0.6,0.6]},
  books:{cls:'light',foot:[1.0,0.72]},       vase:{cls:'light',foot:[0.5,0.5]},
  pouf:{cls:'light',foot:[1.3,1.3]},         stool:{cls:'light',top:1.2,foot:[1.1,1.1]},
  fruitBowl:{cls:'light',foot:[1.2,1.2]},    laundry:{cls:'heavy',foot:[1.4,1.4]},
  speaker:{cls:'light',foot:[0.8,0.8]},      ball:{cls:'light',foot:[0.7,0.7]},
};

// ---------- 房间配置 ----------
const ROOMS = {
  study: { name:'书房', icon:'📚', palette:P.study,
    catalog:[
      {type:'desk',name:'书桌',icon:'🖥️'},{type:'chair',name:'椅子',icon:'🪑'},{type:'bookshelf',name:'书架',icon:'📚'},
      {type:'sofa',name:'沙发',icon:'🛋️'},{type:'armchair',name:'扶手椅',icon:'💺'},
      {type:'lamp',name:'落地灯',icon:'💡'},{type:'plant',name:'绿植',icon:'🪴'},{type:'sideTable',name:'边几',icon:'🪟'},
      {type:'imac',name:'iMac',icon:'🍎'},{type:'books',name:'书堆',icon:'📖'},{type:'mug',name:'马克杯',icon:'☕'},
      {type:'vase',name:'花瓶',icon:'🌸'},{type:'pouf',name:'蒲团',icon:'🟤'},{type:'speaker',name:'音箱',icon:'🔊'},{type:'ball',name:'皮球',icon:'🔴'},{type:'cat',name:'小猫',icon:'🐱'},
      {type:'picture',name:'装饰画',icon:'🖼️',wall:'back'},{type:'clock',name:'挂钟',icon:'🕰️',wall:'left'},
    ],
    default:[
      {type:'desk',x:-3.5,z:-2.5},{type:'chair',x:-3.5,z:-0.6},{type:'bookshelf',x:5,z:-5},
      {type:'sofa',x:-2.5,z:4.5,ry:Math.PI},{type:'lamp',x:4.6,z:3},{type:'plant',x:-5.5,z:3.5},
      {type:'armchair',x:2,z:2.5,ry:Math.PI},{type:'sideTable',x:3.8,z:0.5},
      {type:'imac',x:-3.7,y:1.7,z:-2.3},{type:'books',x:-4.3,y:1.7,z:-1.9},{type:'mug',x:-2.6,y:1.7,z:-2.2},
      {type:'cat',x:0,z:1.4},
      {type:'picture',wall:'back',x:0,y:4},{type:'clock',wall:'left',z:0,y:4},
    ],
  },
  bedroom: { name:'卧室', icon:'🛏️', palette:P.bedroom,
    catalog:[
      {type:'bed',name:'床',icon:'🛏️'},{type:'nightstand',name:'床头柜',icon:'🪑'},{type:'wardrobe',name:'衣柜',icon:'🚪'},
      {type:'rug',name:'地毯',icon:'🟫'},{type:'tableLamp',name:'台灯',icon:'💡'},{type:'bear',name:'小熊',icon:'🧸'},
      {type:'cushion',name:'抱枕',icon:'🛋️'},{type:'plant',name:'绿植',icon:'🪴'},{type:'alarmClock',name:'闹钟',icon:'⏰'},
      {type:'books',name:'书堆',icon:'📖'},{type:'ball',name:'皮球',icon:'🔴'},{type:'laundry',name:'脏衣篮',icon:'🧺'},{type:'vase',name:'花瓶',icon:'🌸'},
      {type:'wallArt',name:'装饰画',icon:'🖼️',wall:'back'},
    ],
    default:[
      {type:'bed',x:0,z:-3},{type:'nightstand',x:-3.0,z:-3.2},{type:'nightstand',x:3.0,z:-3.2},
      {type:'wardrobe',x:5,z:-4},{type:'rug',x:0,z:1.5},{type:'tableLamp',x:-3.0,z:-2.2},
      {type:'bear',x:2.2,z:2.3},{type:'cushion',x:2.8,z:2.0},{type:'plant',x:-5,z:3.5},
      {type:'laundry',x:-4.5,z:3},{type:'books',x:-2.2,z:3},{type:'ball',x:0.5,z:3.2},
      {type:'wallArt',wall:'back',x:0,y:4},
    ],
  },
  living: { name:'客厅', icon:'🛋️', palette:P.living,
    catalog:[
      {type:'sofa',name:'沙发',icon:'🛋️'},{type:'coffeeTable',name:'茶几',icon:'☕'},{type:'tvUnit',name:'电视柜',icon:'📺'},
      {type:'lamp',name:'落地灯',icon:'💡'},{type:'plant',name:'绿植',icon:'🪴'},{type:'rug',name:'地毯',icon:'🟫'},
      {type:'bookshelf',name:'书架',icon:'📚'},{type:'cushion',name:'抱枕',icon:'🛋️'},
      {type:'pouf',name:'蒲团',icon:'🟤'},{type:'vase',name:'花瓶',icon:'🌸'},{type:'books',name:'书堆',icon:'📖'},
      {type:'speaker',name:'音箱',icon:'🔊'},{type:'mug',name:'马克杯',icon:'☕'},{type:'ball',name:'皮球',icon:'🔴'},
      {type:'wallArt',name:'装饰画',icon:'🖼️',wall:'back'},
    ],
    default:[
      {type:'sofa',x:0,z:-3.5},{type:'coffeeTable',x:0,z:0},{type:'tvUnit',x:0,z:5.6,ry:Math.PI},
      {type:'rug',x:0,z:0.3},{type:'lamp',x:5,z:3},{type:'plant',x:-5,z:3.5},
      {type:'bookshelf',x:-5,z:-4},{type:'cushion',x:2.4,z:1},
      {type:'pouf',x:3,z:1},{type:'vase',x:-2,z:-1},{type:'speaker',x:4.5,z:-2},
      {type:'wallArt',wall:'back',x:-4,y:4},{type:'wallArt',wall:'back',x:4,y:4},
    ],
  },
  bathroom: { name:'卫生间', icon:'🛁', palette:P.bathroom,
    catalog:[
      {type:'bathtub',name:'浴缸',icon:'🛁'},{type:'sink',name:'洗手台',icon:'🚰'},{type:'toilet',name:'马桶',icon:'🚽'},
      {type:'towelRack',name:'毛巾架',icon:'🧺'},{type:'plant',name:'绿植',icon:'🪴'},{type:'bathMat',name:'防滑垫',icon:'🟦'},
      {type:'diffuser',name:'香薰',icon:'🌫️'},{type:'laundry',name:'脏衣篮',icon:'🧺'},{type:'mirror',name:'镜子',icon:'🪞',wall:'back'},
    ],
    default:[
      {type:'bathtub',x:0,z:-3},{type:'sink',x:4,z:-4},{type:'toilet',x:4,z:-1.2},
      {type:'towelRack',x:-4,z:-4},{type:'plant',x:-5,z:3.5},{type:'bathMat',x:0,z:1.5},
      {type:'diffuser',x:4,z:-2.5},{type:'laundry',x:-4,z:3},{type:'mirror',wall:'back',x:4,y:4},
    ],
  },
  kitchen: { name:'厨房', icon:'🍳', palette:P.kitchen,
    catalog:[
      {type:'counter',name:'料理台',icon:'🍳'},{type:'fridge',name:'冰箱',icon:'🧊'},{type:'stove',name:'灶台',icon:'🔥'},
      {type:'diningTable',name:'餐桌',icon:'🍽️'},{type:'chair',name:'餐椅',icon:'🪑'},{type:'stool',name:'小凳',icon:'🪑'},
      {type:'mug',name:'马克杯',icon:'☕'},{type:'fruitBowl',name:'果盘',icon:'🍎'},
      {type:'plant',name:'绿植',icon:'🪴'},{type:'ceilingLamp',name:'吊灯',icon:'💡'},{type:'wallArt',name:'装饰画',icon:'🖼️',wall:'back'},
    ],
    default:[
      {type:'counter',x:0,z:-4},{type:'fridge',x:5,z:-4},{type:'stove',x:-4.5,z:-4},
      {type:'diningTable',x:0,z:1.5},{type:'chair',x:-1.6,z:1.5},{type:'chair',x:1.6,z:1.5},
      {type:'stool',x:2.8,z:1},{type:'fruitBowl',x:0,y:2.4,z:-4},{type:'mug',x:0,y:1.5,z:1.5},
      {type:'plant',x:-5,z:3.5},
      {type:'ceilingLamp',x:0,z:1.5},{type:'wallArt',wall:'back',x:0,y:4.5},
    ],
  },
  balcony: { name:'阳台', icon:'🌿', palette:P.balcony,
    catalog:[
      {type:'loungeChair',name:'躺椅',icon:'🪑'},{type:'sideTable',name:'小桌',icon:'🪟'},{type:'plant',name:'绿植',icon:'🪴'},
      {type:'plantBig',name:'大绿植',icon:'🌿'},{type:'plantShelf',name:'花架',icon:'🪴'},{type:'clothesRack',name:'晾衣架',icon:'👕'},
      {type:'rug',name:'地毯',icon:'🟫'},{type:'lamp',name:'落地灯',icon:'💡'},{type:'cat',name:'小猫',icon:'🐱'},{type:'railing',name:'栏杆',icon:'🚧'},
      {type:'stool',name:'小凳',icon:'🪑'},{type:'ball',name:'皮球',icon:'🔴'},
    ],
    default:[
      {type:'loungeChair',x:-1,z:-2,ry:0.4},{type:'sideTable',x:1.5,z:-2.5},{type:'plant',x:4,z:-3},
      {type:'plantBig',x:-5,z:2},{type:'plantShelf',x:5,z:2.5},{type:'clothesRack',x:0,z:3.5},
      {type:'rug',x:0,z:0.5},{type:'lamp',x:3,z:3},{type:'cat',x:-2,z:2.5},{type:'railing',x:0,z:-7.5},
      {type:'ball',x:1.5,z:2},
    ],
  },
};
const NAMES = {};
for (const id of Object.keys(ROOMS)) for (const c of ROOMS[id].catalog) NAMES[c.type] = c.name;

// ============================================================
//  渲染器 / 场景 / 相机 / 灯光
// ============================================================
const canvas = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (e) {
  if (window.__showError) window.__showError('无法创建 3D 画面（WebGL 初始化失败）：<br><b>' + (e && e.message ? e.message : e) + '</b><br><small>请确认 Vision Pro 的 Safari 已开启硬件加速，或改用「添加到主屏幕」的独立 App 方式打开。</small>', true);
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(P.study.bg);

const ROOM = 16, WALL_H = 8;
const camera = new THREE.PerspectiveCamera(28, window.innerWidth/window.innerHeight, 0.1, 200);
camera.position.set(14, 13, 14);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.5, 0);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI/2.15; controls.minDistance = 8; controls.maxDistance = 42;
controls.enablePan = false; controls.update();

scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xD8CFC0, 0.9));
scene.add(new THREE.AmbientLight(0xFFFFFF, 0.35));
const dir = new THREE.DirectionalLight(0xFFF4E6, 1.1);
dir.position.set(10, 16, 8); dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048); dir.shadow.radius = 6; dir.shadow.bias = -0.0005;
const dc = 14;
dir.shadow.camera.left = -dc; dir.shadow.camera.right = dc; dir.shadow.camera.top = dc; dir.shadow.camera.bottom = -dc;
dir.shadow.camera.near = 1; dir.shadow.camera.far = 50; scene.add(dir);
const fill = new THREE.DirectionalLight(0xE8EEF2, 0.3); fill.position.set(-8, 6, -6); scene.add(fill);

// 房间结构（颜色随房间切换）
const floorMat = mat(P.study.floor, { roughness: 0.9 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), floorMat);
floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, WALL_H), mat(P.study.wall, { roughness: 0.95 }));
backWall.position.set(0, WALL_H/2, -ROOM/2); backWall.receiveShadow = true; scene.add(backWall);
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, WALL_H), mat(P.study.wall2, { roughness: 0.95 }));
leftWall.rotation.y = Math.PI/2; leftWall.position.set(-ROOM/2, WALL_H/2, 0); leftWall.receiveShadow = true; scene.add(leftWall);

// 选中高亮环
const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 12, 48), new THREE.MeshBasicMaterial({ color: 0xE8A87C }));
ring.rotation.x = Math.PI/2; ring.visible = false; scene.add(ring);

// ============================================================
//  状态与家具管理
// ============================================================
const furniture = [];   // 可拖拽
const decor = [];       // 墙面静态
const popping = [];     // 入场动画
const state = { roomId: 'study' };
let selected = null, dragging = false;
const offset = new THREE.Vector3();
const intersection = new THREE.Vector3();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function addFloorItem(type, x, y, z, ry, lit) {
  const obj = MAKERS[type](ROOMS[state.roomId].palette);
  obj.userData.type = type;
  obj.position.set(x, y || 0, z);
  obj.rotation.y = ry || 0;
  if (obj.userData.light && lit !== undefined) { obj.userData.lightOn = !!lit; obj.userData.light.visible = !!lit; if (obj.userData.rimLight) obj.userData.rimLight.visible = !!lit; }
  scene.add(obj); furniture.push(obj); return obj;
}
function addDecorItem(it) {
  const obj = MAKERS[it.type](ROOMS[state.roomId].palette);
  obj.userData.type = it.type;
  if (it.wall === 'back') obj.position.set(it.x || 0, it.y || 4, -ROOM/2 + 0.12);
  else obj.position.set(-ROOM/2 + 0.12, it.y || 4, it.z || 0);
  if (it.wall === 'left') obj.rotation.y = Math.PI/2;
  scene.add(obj); decor.push(obj); return obj;
}

function clearRoom() {
  for (const f of furniture) scene.remove(f);
  furniture.length = 0;
  for (const d of decor) scene.remove(d);
  decor.length = 0;
  deselect();
}
function applyRoomPalette(p) {
  floorMat.color.setHex(p.floor);
  backWall.material.color.setHex(p.wall);
  leftWall.material.color.setHex(p.wall2);
  scene.background.setHex(p.bg);
}
function loadLayout(id) {
  try { const d = JSON.parse(localStorage.getItem('visionStudy_' + id) || 'null'); return (d && Array.isArray(d) && d.length) ? d : null; } catch { return null; }
}
function saveLayout() {
  const data = furniture.map(f => ({ type: f.userData.type, x: f.position.x, y: f.position.y, z: f.position.z, ry: f.rotation.y, on: f.userData.lightOn }));
  try { localStorage.setItem('visionStudy_' + state.roomId, JSON.stringify(data)); } catch {}
}
function loadRoom(id) {
  state.roomId = id;
  const room = ROOMS[id];
  applyRoomPalette(room.palette);
  clearRoom();
  const saved = loadLayout(id);
  const items = saved || room.default;
  const DISABLED = new Set(['kettle']);   // 用户不想要的家具，加载时跳过（含旧存档里的）
  for (const it of items) { if (DISABLED.has(it.type)) continue; (it.wall ? addDecorItem(it) : addFloorItem(it.type, it.x, it.y || 0, it.z, it.ry, it.on)); }
  buildRoomChips();
  buildWarehouse();
}

// 添加（从仓库）
function addItem(type) {
  const cfg = ROOMS[state.roomId].catalog.find(c => c.type === type);
  if (!cfg) return;
  let obj;
  if (cfg.wall) { addDecorItem({ type, wall: cfg.wall }); obj = null; }
  else {
    const ang = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 2;
    obj = addFloorItem(type, Math.cos(ang) * r, 0, Math.sin(ang) * r, Math.random() * Math.PI * 2);
    popIn(obj); selectObject(obj);
  }
  saveLayout();
}
function popIn(obj) { obj.scale.setScalar(0.01); popping.push(obj); }

// 灯具开关
function updateLightBtn() {
  const lb = document.getElementById('btn-light');
  if (selected && selected.userData.light) { lb.classList.remove('disabled'); lb.disabled = false; }
  else { lb.classList.add('disabled'); lb.disabled = true; }
}
function toggleLight() {
  if (!selected || !selected.userData.light) return;
  const on = !selected.userData.lightOn;
  selected.userData.lightOn = on; selected.userData.light.visible = on;
  if (selected.userData.rimLight) selected.userData.rimLight.visible = on;
  saveLayout();
}

// 选中 / 拖拽
function getRoot(o) { while (o.parent && o.parent !== scene) o = o.parent; return o; }
function selectObject(obj) {
  if (selected === obj) return;
  deselect();
  selected = obj;
  selected.traverse(c => { if (c.isMesh && c.material.emissive) { c.userData._emi = c.material.emissive.getHex(); c.material.emissive.setHex(0x3a3a22); } });
  ring.visible = true; updateRing(); updateLightBtn();
  document.getElementById('sel-name').textContent = '已选中：' + (NAMES[obj.userData.type] || '家具');
}
function deselect() {
  if (!selected) return;
  selected.traverse(c => { if (c.isMesh && c.userData._emi !== undefined) { c.material.emissive.setHex(c.userData._emi); delete c.userData._emi; } });
  selected = null; ring.visible = false;
  document.getElementById('sel-name').textContent = '点一下家具就能拖动它';
  updateLightBtn();
}
function updateRing() {
  if (!selected) return;
  const box3 = new THREE.Box3().setFromObject(selected);
  const size = new THREE.Vector3(); box3.getSize(size);
  const r = Math.max(size.x, size.z) / 2 + 0.4;
  ring.scale.set(r, r, 1);
  ring.position.set(selected.position.x, 0.06, selected.position.z);
}

// 放置逻辑：支撑探测（小件吸附平顶，重件只能落地）
function baseFoot(f) {
  const fm = META[f.userData.type];
  let hw = fm.foot[0] / 2, hd = fm.foot[1] / 2;
  const ry = ((f.rotation.y % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (Math.abs(Math.sin(ry)) > 0.7) { const t = hw; hw = hd; hd = t; }  // 旋转~90°交换占地
  return { hw, hd, top: fm.top };
}
// 返回吸附结果：y 高度、base 底座家具、stable 是否坐得稳
function findSupport(type, x, z) {
  const m = META[type];
  if (!m || m.cls === 'heavy') return { y: 0, base: null, stable: true };
  let base = null, bestY = 0;
  for (const f of furniture) {
    if (f === selected) continue;
    const fm = META[f.userData.type];
    if (!fm || !fm.top) continue;                  // 只有带平顶的能当底座
    const b = baseFoot(f);
    if (Math.abs(x - f.position.x) <= b.hw && Math.abs(z - f.position.z) <= b.hd && b.top > bestY) { base = f; bestY = b.top; }
  }
  let stable = true;
  if (base) {
    const b = baseFoot(base);
    let ow = m.foot[0] / 2, od = m.foot[1] / 2;
    const ory = ((selected ? selected.rotation.y : 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (selected && Math.abs(Math.sin(ory)) > 0.7) { const t = ow; ow = od; od = t; }   // 物体旋转也换算
    if (ow > b.hw + 0.001 || od > b.hd + 0.001) stable = false;   // 物体超出底座边缘 = 放不稳
  }
  return { y: bestY, base, stable };
}
// 落点是否悬停在某个带平顶家具之上（用于提示"重件只能放地上"）
function pointOnSomeTop(x, z) {
  for (const f of furniture) {
    if (f === selected) continue;
    const fm = META[f.userData.type];
    if (!fm || !fm.top) continue;
    const b = baseFoot(f);
    if (Math.abs(x - f.position.x) <= b.hw && Math.abs(z - f.position.z) <= b.hd) return f;
  }
  return null;
}

// 指针交互
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function setPointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  setPointer(e); raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(furniture, true);
  if (hits.length) {
    e.stopPropagation();
    const root = getRoot(hits[0].object);
    selectObject(root); dragging = true;
    dragPlane.constant = -root.position.y;
    if (raycaster.ray.intersectPlane(dragPlane, intersection)) { offset.copy(root.position).sub(intersection); offset.y = 0; }
    updateRing();
  } else { deselect(); }
}, true);
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging || !selected) return;
  setPointer(e); raycaster.setFromCamera(pointer, camera);
  dragPlane.constant = -selected.position.y;   // 拖拽平面跟随物体当前高度
  if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
    const lim = ROOM / 2 - 0.6;
    const x = Math.max(-lim, Math.min(lim, intersection.x + offset.x));
    const z = Math.max(-lim, Math.min(lim, intersection.z + offset.z));
    const meta = META[selected.userData.type];
    if (meta && meta.cls === 'heavy') {
      // 重件只能落地：悬停在家具上方时给提示
      if (pointOnSomeTop(x, z)) showToast('这件只能放地上哦');
      else hideToast();
      selected.position.set(x, 0, z);
    } else {
      // 轻巧件：吸附到最高平顶，并检查底座是否够大
      const sup = findSupport(selected.userData.type, x, z);
      selected.position.set(x, sup.y, z);
      if (sup.base && !sup.stable) showToast('这个底座太小，放不稳～');
      else hideToast();
    }
    updateRing();
  }
});
window.addEventListener('pointerup', () => { if (dragging) { dragging = false; hideToast(); saveLayout(); } });
window.addEventListener('pointercancel', () => { dragging = false; });

// ============================================================
//  UI
// ============================================================
const roomsEl = document.getElementById('rooms');
const whGrid = document.getElementById('wh-grid');

// 拖动放置反馈提示条
const toastEl = document.getElementById('toast');
let toastTimer = null, lastToast = '';
function showToast(msg) {
  if (lastToast === msg) { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 1500); return; }
  lastToast = msg; toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 1500);
}
function hideToast() { toastEl.classList.add('hidden'); lastToast = ''; clearTimeout(toastTimer); }

function buildRoomChips() {
  roomsEl.innerHTML = '';
  for (const id of Object.keys(ROOMS)) {
    const b = document.createElement('button');
    b.className = 'chip' + (id === state.roomId ? ' active' : '');
    b.textContent = ROOMS[id].icon + ' ' + ROOMS[id].name;
    b.onclick = () => loadRoom(id);
    roomsEl.appendChild(b);
  }
}
function buildWarehouse() {
  const room = ROOMS[state.roomId];
  document.getElementById('wh-room').textContent = room.name;
  whGrid.innerHTML = '';
  for (const c of room.catalog) {
    const el = document.createElement('button');
    el.className = 'wh-item';
    el.innerHTML = `<span class="wh-ico">${c.icon}</span><span class="wh-name">${c.name}</span>`;
    el.onclick = () => addItem(c.type);
    whGrid.appendChild(el);
  }
}
function openWarehouse() { buildWarehouse(); document.getElementById('warehouse').classList.remove('hidden'); }
function closeWarehouse() { document.getElementById('warehouse').classList.add('hidden'); }

document.getElementById('btn-add').onclick = openWarehouse;
document.getElementById('btn-wh-close').onclick = closeWarehouse;
document.getElementById('wh-backdrop').onclick = closeWarehouse;
document.getElementById('btn-light').onclick = toggleLight;
document.getElementById('btn-rotate').onclick = () => { if (selected) { selected.rotation.y += Math.PI / 12; saveLayout(); } };
document.getElementById('btn-rotate-l').onclick = () => { if (selected) { selected.rotation.y -= Math.PI / 12; saveLayout(); } };
document.getElementById('btn-delete').onclick = () => {
  if (!selected) return;
  scene.remove(selected);
  const i = furniture.indexOf(selected); if (i >= 0) furniture.splice(i, 1);
  deselect(); saveLayout();
};
document.getElementById('btn-view').onclick = () => { camera.position.set(14, 13, 14); controls.target.set(0, 1.5, 0); controls.update(); };
document.getElementById('btn-reset').onclick = () => { localStorage.removeItem('visionStudy_' + state.roomId); loadRoom(state.roomId); };

const help = document.getElementById('help');
document.getElementById('btn-help').onclick = () => help.classList.remove('hidden');
document.getElementById('btn-help-close').onclick = () => help.classList.add('hidden');

// ============================================================
//  循环
// ============================================================
function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;
  for (let i = popping.length - 1; i >= 0; i--) {
    const o = popping[i];
    const s = o.scale.x + (1 - o.scale.x) * 0.18;
    o.scale.setScalar(s);
    if (s > 0.99) { o.scale.setScalar(1); popping.splice(i, 1); }
  }
  for (const f of furniture) {
    if (f.userData.tail) f.userData.tail.rotation.z = -0.6 + Math.sin(t * 3 + f.userData.tailPhase) * 0.35;
  }
  controls.update();
  renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 启动
try {
  loadRoom('study');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  animate();
  window.__APP_OK = true;
} catch (err) {
  const e = document.getElementById('error');
  e.textContent = '加载失败：' + (err && err.message ? err.message : err);
  e.classList.remove('hidden');
}
