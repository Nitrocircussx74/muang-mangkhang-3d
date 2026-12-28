/* ฉาก 3D: กระดาน โมเดล แอนิเมชัน กล้อง · อ่าน state อย่างเดียว ไม่แก้กติกา */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createProps, createFlag } from "./props.js";

const { Game } = window;
const COLORS = [0xff5a3c, 0x2f9bff, 0x21c07a, 0xb15cff, 0xffd23f, 0xff5fc0];
const CORNER = 1.6, TOP = 0.24, FULL_HALF = CORNER + 4.5;
const LAKE_RADIUS = 5.7;
let PER = 10, HALF = FULL_HALF, OUTER = 40, round = false;
const SNOW = 0xf6faff, GOLD = 0xf2c14e, RED = 0xc8283c, GREEN = 0x1f8a4c, COOKIE = 0xb5713a, WOOD = 0x6b4226, COAL = 0x1c1f2a;
const BULBS = [0xff4a4a, 0x4dff8a, 0xffd35a, 0x6cc4ff];
const TREE = { x: 0, z: -1.1, radius: 1.1, height: 2.5 };
const IDLE_YAW = -Math.PI / 2 + 0.55; // หันหน้าเฉียงเข้าหากล้องตอนยืนพัก
const LAND_MS = 1100, STAND_Z = 0.26;
const STEP_MS = 300, STRIDE_MS = 380, GAP = 1.6, BRISK = 0.6;
const SNOWFLAKES = 450, SNOW_AREA = 28, SNOW_TOP = 13;
const MAX_PIXELS = 3e6, SLOW_FRAME_MS = 22, SHADOW_MS = { moving: 30, still: 80 };
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FONT = '"Noto Sans Thai", "Sukhumvit Set", system-ui, sans-serif';

// ---------- ตำแหน่งช่อง ----------
function place(i) {
  if (round) {
    const angle = (i / OUTER) * Math.PI * 2;
    return { x: -Math.sin(angle) * LAKE_RADIUS, z: Math.cos(angle) * LAKE_RADIUS, rot: -angle, corner: false };
  }
  if (i >= OUTER) return { x: i - OUTER - (PER - 2) / 2, z: 0, rot: 0, corner: false, lane: true };
  const side = Math.floor(i / PER), k = i % PER, d = HALF - CORNER / 2;
  const along = k === 0 ? d : HALF - CORNER - (k - 0.5);
  const [x, z] = [[along, d], [-d, along], [-along, -d], [d, -along]][side];
  return { x, z, rot: k === 0 ? 0 : [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], corner: k === 0 };
}

// ---------- วัสดุและ texture ----------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.15, ...extra });
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function fitText(ctx, text, x, y, max, size, weight = 700) {
  do { ctx.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (ctx.measureText(text).width > max && size > 14);
  ctx.fillText(text, x, y);
}
/** แบ่งชื่อยาวเป็น 2 บรรทัดตรงรอยต่อคำ ให้ตัวหนังสือใหญ่พออ่าน */
function splitName(ctx, name, max, size) {
  ctx.font = `700 ${size}px ${FONT}`;
  if (ctx.measureText(name).width <= max || !window.Intl?.Segmenter) return [name];
  const words = [...new Intl.Segmenter("th", { granularity: "word" }).segment(name)].map((w) => w.segment);
  if (words.length < 2) return [name];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join("").trim(), words.slice(i + 1).join("").trim()]);
  const widest = (lines) => Math.max(...lines.map((l) => ctx.measureText(l).width));
  return cuts.reduce((best, lines) => (widest(lines) < widest(best) ? lines : best));
}
function snowflake(ctx, x, y, r) {
  ctx.lineWidth = Math.max(1.5, r / 9);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, at = (d, b) => [x + Math.cos(b) * d, y + Math.sin(b) * d];
    ctx.moveTo(x, y); ctx.lineTo(...at(r, a));
    [-0.35, 0.35].forEach((b) => { ctx.moveTo(...at(r * 0.55, a)); ctx.lineTo(...at(r * 0.85, a + b)); });
  }
  ctx.stroke();
}
/** ขอบหิมะย้อยใต้แถบสี */
function snowDrip(ctx, w, y) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(6, y - 12);
  for (let x = 6, i = 0; x < w - 6; x += 30.5, i++) ctx.quadraticCurveTo(x + 15, y + (i % 2 ? 12 : 24), x + 30.5, y - 12);
  ctx.lineTo(w - 6, y - 20); ctx.lineTo(6, y - 20); ctx.fill();
}
const TEX_SCALE = 1.5; // วาดในพิกัด 256x416 แล้วขยายให้คม
function tileTexture(t, { corner, lane }) {
  const w = corner ? 416 : 256, h = 416;
  return canvasTexture(w * TEX_SCALE, h * TEX_SCALE, (ctx) => {
    ctx.scale(TEX_SCALE, TEX_SCALE);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, lane ? "#eefaf0" : "#ffffff"); bg.addColorStop(1, corner ? "#ffe9e4" : lane ? "#b9dfc4" : "#e3eefb");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#b9d3ee";
    [[w - 34, 392, 18], [30, 388, 14]].forEach((f) => snowflake(ctx, ...f));
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (t.type === "street") {
      ctx.fillStyle = Game.GROUPS[t.group].color; ctx.fillRect(0, 0, w, 100);
      snowDrip(ctx, w, 104);
    }
    ctx.strokeStyle = corner ? "#b3202e" : "#1c5a3c"; ctx.lineWidth = 7; ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
    ctx.fillStyle = "#101a2e";
    const lines = splitName(ctx, t.name, w - 26, 46);
    lines.forEach((line, i) => fitText(ctx, line, w / 2, 236 + (i - (lines.length - 1) / 2) * 56, w - 26, 46));
    const value = t.price || t.amount || t.gain;
    ctx.fillStyle = "#a3182a";
    if (value) fitText(ctx, "฿" + value, w / 2, 340, w - 60, 52, 800);
    if (t.type === "go") fitText(ctx, "ครบรอบรับ ฿200–600", w / 2, 340, w - 40, 40, 800);
  });
}

// ---------- โมเดล ----------
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function slab(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d), faces = [...geo.index.array], topFace = faces.splice(12, 6);
  geo.setIndex([...faces, ...topFace]);
  geo.clearGroups();
  geo.addGroup(0, faces.length, 0);
  geo.addGroup(faces.length, topFace.length, 1);
  return geo;
}
const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
const cyl = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 24);
const ball = (r) => new THREE.SphereGeometry(r, 20, 14);

const pill = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 14);
const cone = (r, h, n = 20) => new THREE.ConeGeometry(r, h, n);
const torus = (r, tube, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 8, 24, arc);
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 24, r, 6);
function extrude(points, depth) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), { depth, bevelEnabled: false });
  return geo.translate(0, 0, -depth / 2);
}

/** รวมชิ้นส่วน [geometry, สี, ตำแหน่ง, หมุน, ขนาด] เป็น geometry เดียว สีอยู่ใน vertex = วาดครั้งเดียว */
function sculpt(parts) {
  const color = new THREE.Color();
  return mergeGeometries(parts.map(([geo, hex, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
    color.setHex(hex);
    const count = g.attributes.position.count;
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => color.toArray()[i % 3]), 3));
    return g;
  }));
}
const painted = mat(0xffffff, { vertexColors: true, roughness: 0.6, metalness: 0.05 });
const PUFF = new THREE.SphereGeometry(0.07, 8, 6), puffSnow = mat(SNOW, { roughness: 1 });
const glow = mat(0xffd98a, { emissive: 0xffb63d, emissiveIntensity: 1.5 });
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// ---------- ตัวหมาก (หันหน้าไปทาง +x) ----------
const HALF_PI = Math.PI / 2, SIDES = [-1, 1];
const stand = (color) => [[cyl(0.31, 0.33, 0.06), color, [0, 0.03, 0]], [cyl(0.27, 0.29, 0.03), SNOW, [0, 0.07, 0]]];
const eyes = (x, y, z, r = 0.02) => SIDES.map((s) => [ball(r), COAL, [x, y, z * s]]);
/** ส่วนที่ขยับได้: at = จุดหมุน · side = ซ้าย/ขวา · beat = จังหวะก้าว (1/-1 สลับกัน) · raise = มุมยกแขนตอนตกใจ */
const limb = (at, parts, { side = 1, beat = side, raise = 0 } = {}) => ({ at, parts, side, beat, raise });

function reindeer(color) {
  const fur = 0x9a6236, pale = 0xe6c9a0, horn = 0xe9d3a6;
  const body = [
    [pill(0.12, 0.22), fur, [-0.05, 0.38, 0], [0, 0, HALF_PI]],
    [cyl(0.137, 0.137, 0.2), color, [-0.07, 0.385, 0], [0, 0, HALF_PI]],
    ...[-0.17, 0.03].map((x) => [torus(0.135, 0.014), GOLD, [x, 0.385, 0], [0, HALF_PI, 0]]),
    [ball(0.05), SNOW, [-0.29, 0.45, 0]],
  ];
  const head = [
    [cyl(0.055, 0.08, 0.24), fur, [0.15, 0.51, 0], [0, 0, -0.45]],
    [torus(0.07, 0.03), color, [0.15, 0.52, 0], [HALF_PI, -0.45, 0]],
    [ball(0.095), fur, [0.24, 0.66, 0], [0, 0, -0.2], [1.25, 0.95, 0.9]],
    [ball(0.06), pale, [0.34, 0.625, 0]], [ball(0.026), COAL, [0.395, 0.645, 0]],
    ...eyes(0.3, 0.7, 0.06, 0.017),
    ...SIDES.flatMap((s) => [
      [ball(0.04), fur, [0.17, 0.72, 0.11 * s], [0.5 * s, 0, 0], [0.6, 0.6, 1.4]],
      [tube([[0.2, 0.73, 0.04 * s], [0.13, 0.84, 0.13 * s], [0.13, 0.95, 0.19 * s], [0.2, 1.04, 0.18 * s]], 0.018), horn],
      [tube([[0.13, 0.84, 0.13 * s], [0.2, 0.89, 0.16 * s], [0.25, 0.96, 0.15 * s]], 0.014), horn],
      [tube([[0.13, 0.93, 0.18 * s], [0.07, 0.99, 0.24 * s], [0.07, 1.05, 0.25 * s]], 0.013), horn],
    ]),
  ];
  const legs = [-0.17, 0.08].flatMap((x) => SIDES.map((s) => limb([x, 0.32, 0.07 * s], [
    [cyl(0.032, 0.025, 0.24), fur, [x, 0.2, 0.07 * s]], [cyl(0.03, 0.032, 0.05), COAL, [x, 0.1, 0.07 * s]]],
  { side: s, beat: x < 0 ? s : -s })));
  return { body, legs, head: [limb([0.12, 0.45, 0], head)] };
}
function snowman(color) {
  const body = [
    [ball(0.22), SNOW, [0, 0.27, 0]], [ball(0.16), SNOW, [0, 0.53, 0]], [ball(0.125), SNOW, [0, 0.74, 0]],
    [cone(0.035, 0.18, 10), 0xff8a2a, [0.2, 0.74, 0], [0, 0, -HALF_PI]], ...eyes(0.11, 0.785, 0.045),
    ...[0.47, 0.54, 0.6].map((y) => [ball(0.02), COAL, [0.155, y, 0]]),
    [torus(0.115, 0.04), color, [0, 0.64, 0], [HALF_PI, 0, 0]], [box(0.05, 0.2, 0.08, 0.02), color, [0.15, 0.54, 0.08], [0, 0, 0.15]],
    [cyl(0.17, 0.17, 0.025), color, [0, 0.835, 0]], [cyl(0.115, 0.105, 0.18), color, [0, 0.93, 0]],
    [cyl(0.112, 0.112, 0.045), GOLD, [0, 0.87, 0]],
  ];
  return {
    body,
    arms: SIDES.map((s) => limb([0, 0.56, 0.13 * s], [
      [tube([[0, 0.56, 0.13 * s], [0.03, 0.62, 0.24 * s], [0.04, 0.7, 0.32 * s]], 0.014), WOOD],
      [tube([[0.03, 0.64, 0.27 * s], [0.07, 0.68, 0.29 * s], [0.1, 0.7, 0.3 * s]], 0.01), WOOD]], { side: s, raise: 0.4 })),
  };
}
function sleigh(color) {
  const shell = [[-0.32, 0.2], [0.22, 0.2], [0.33, 0.27], [0.38, 0.4], [0.35, 0.48], [0.29, 0.47], [0.27, 0.38], [0.18, 0.34],
    [-0.08, 0.34], [-0.16, 0.42], [-0.2, 0.6], [-0.3, 0.66], [-0.38, 0.6]];
  const rim = shell.slice(4).map(([x, y]) => [x, y]);
  const body = [
    [extrude(shell, 0.36), color],
    ...SIDES.flatMap((s) => [
      [tube(rim.map(([x, y]) => [x, y, 0.18 * s]), 0.018), GOLD],
      [tube([[-0.38, 0.11, 0.15 * s], [0.24, 0.11, 0.15 * s], [0.4, 0.15, 0.15 * s], [0.47, 0.27, 0.15 * s], [0.4, 0.32, 0.15 * s]], 0.02), GOLD],
      ...[-0.22, 0.14].map((x) => [cyl(0.014, 0.014, 0.12), GOLD, [x, 0.16, 0.15 * s]])]),
    [box(0.05, 0.2, 0.3, 0.02), SNOW, [-0.17, 0.5, 0], [0, 0, 0.2]],
    [ball(0.14), RED, [-0.02, 0.45, -0.02], [0, 0, 0], [1, 1.05, 1]], [cone(0.07, 0.12, 10), RED, [-0.02, 0.61, -0.02], [Math.PI, 0, 0]],
    [torus(0.045, 0.016), GOLD, [-0.02, 0.575, -0.02], [HALF_PI, 0, 0]],
    [box(0.13, 0.13, 0.13, 0.01), SNOW, [0.16, 0.42, 0.07], [0, 0.4, 0]], [box(0.035, 0.137, 0.137, 0.005), RED, [0.16, 0.42, 0.07], [0, 0.4, 0]],
    [box(0.1, 0.17, 0.1, 0.01), GOLD, [0.14, 0.43, -0.1], [0, -0.3, 0]],
  ];
  return { body };
}
function gingerbread(color) {
  const flat = [0.55, 1, 1], ring = (r, pos, rot) => [torus(r, 0.014), SNOW, pos, rot, flat];
  const body = [
    [ball(0.17), COOKIE, [0, 0.74, 0], [0, 0, 0], flat], [pill(0.125, 0.14), COOKIE, [0, 0.45, 0], [0, 0, 0], flat],
    ...SIDES.flatMap((s) => [
      // หน้าและกระดุมมีทั้งสองด้าน มองจากหลังก็ยังรู้ว่าเป็นคุกกี้
      ...eyes(0.085 * s, 0.77, 0.055, 0.021),
      [torus(0.065, 0.012, Math.PI), SNOW, [0.087 * s, 0.725, 0], [0, HALF_PI, Math.PI]],
      ...[0.38, 0.47].map((y) => [ball(0.028), color, [0.068 * s, y, 0]]),
      [cone(0.055, 0.1, 12), color, [0.07, 0.585, 0.045 * s], [HALF_PI * s * -1, 0, 0]],
    ]),
    [new THREE.SphereGeometry(0.178, 20, 10, 0, Math.PI * 2, 0, HALF_PI * 0.8), color, [0, 0.76, 0], [0, 0, 0], [0.72, 1.05, 1]],
    ring(0.168, [0, 0.815, 0], [HALF_PI, 0, 0]), [ball(0.05), SNOW, [0, 0.97, 0]],
  ];
  return {
    body,
    arms: SIDES.map((s) => limb([0, 0.51, 0.12 * s], [
      [pill(0.062, 0.15), COOKIE, [0, 0.54, 0.19 * s], [1.15 * s, 0, 0]],
      [torus(0.063, 0.013), SNOW, [0, 0.565, 0.245 * s], [1.15 * s + HALF_PI, 0, 0]]], { side: s, raise: 0.8 })),
    legs: SIDES.map((s) => limb([0, 0.32, 0.07 * s], [
      [pill(0.072, 0.13), COOKIE, [0, 0.22, 0.085 * s], [-0.2 * s, 0, 0]],
      [torus(0.073, 0.013), SNOW, [0, 0.16, 0.097 * s], [HALF_PI - 0.2 * s, 0, 0]]], { side: s })),
  };
}
function penguin(color) {
  const back = 0x222a3d, feet = 0xff9a2a;
  const body = [
    [ball(0.2), back, [0, 0.36, 0], [0, 0, 0], [1, 1.35, 1]], [ball(0.165), SNOW, [0.065, 0.34, 0], [0, 0, 0], [0.9, 1.3, 1]],
    [ball(0.14), back, [0.01, 0.69, 0]], ...eyes(0.135, 0.72, 0.05),
    ...SIDES.map((s) => [ball(0.045), SNOW, [0.105, 0.715, 0.045 * s]]),
    [cone(0.045, 0.12, 10), feet, [0.18, 0.675, 0], [0, 0, -HALF_PI]],
    [torus(0.125, 0.038), color, [0, 0.58, 0], [HALF_PI, 0, 0]], [box(0.05, 0.18, 0.07, 0.02), color, [0.17, 0.48, 0.07], [0, 0, 0.2]],
    [cone(0.1, 0.18, 16), color, [-0.01, 0.89, 0]], [ball(0.035), SNOW, [-0.01, 0.99, 0]], [torus(0.095, 0.022), SNOW, [-0.01, 0.805, 0], [HALF_PI, 0, 0]],
  ];
  return {
    body,
    arms: SIDES.map((s) => limb([0, 0.51, 0.17 * s],
      [[ball(0.07), back, [0, 0.4, 0.21 * s], [-0.35 * s, 0, 0], [0.8, 2, 0.45]]], { side: s, raise: 1.7 })),
    legs: SIDES.map((s) => limb([0.02, 0.2, 0.09 * s],
      [[ball(0.06), feet, [0.08, 0.1, 0.09 * s], [0, 0, 0], [1.4, 0.45, 1]]], { side: s })),
  };
}
function santa(color) {
  const skin = 0xf2c09a;
  const body = [
    [ball(0.13), skin, [0, 0.68, 0]], ...eyes(0.12, 0.71, 0.045),
    [ball(0.028), 0xe88a7a, [0.135, 0.67, 0]],
    [ball(0.1), SNOW, [0.07, 0.58, 0], [0, 0, 0], [0.8, 1.1, 1.2]],
    [torus(0.11, 0.032), SNOW, [0, 0.765, 0], [HALF_PI, 0, 0]],
    [cone(0.115, 0.22, 18), RED, [-0.02, 0.89, 0], [0, 0, 0.25]], [ball(0.04), SNOW, [-0.05, 1.0, 0]],
  ];
  const belly = [
    [ball(0.2), RED, [0, 0.36, 0], [0, 0, 0], [1, 1.15, 1]],
    [torus(0.195, 0.025), color, [0, 0.34, 0], [HALF_PI, 0, 0]], [box(0.03, 0.07, 0.07, 0.008), GOLD, [0.215, 0.34, 0]],
  ];
  return {
    body,
    belly: [limb([0, 0.36, 0], belly)],
    arms: SIDES.map((s) => limb([0, 0.54, 0.15 * s], [
      [pill(0.055, 0.16), RED, [0, 0.46, 0.2 * s], [0.6 * s * -1, 0, 0]], [ball(0.045), color, [0, 0.35, 0.27 * s]]], { side: s, raise: 1.9 })),
    legs: SIDES.map((s) => limb([0, 0.28, 0.08 * s], [[box(0.13, 0.08, 0.09, 0.03), COAL, [0.02, 0.12, 0.08 * s]]], { side: s })),
  };
}
const TOKENS = [reindeer, snowman, sleigh, gingerbread, penguin, santa];

// ---------- ท่าเดิน ----------
const swing = (parts = [], axis, wave, size) => parts.forEach((m) => { m.rotation[axis] = wave * m.userData.beat * size; });
const squash = (figure, amount) => figure.scale.set(1 - amount * 0.6, 1 + amount, 1 - amount * 0.6);
/** beat = มุมของรอบก้าว (หนึ่งรอบ = ก้าวซ้ายและขวา) · size = ความแรงของท่า 0–1 */
const GAITS = [
  (figure, { legs, head }, beat, size) => {
    swing(legs, "z", Math.sin(beat), 0.6 * size);
    head[0].rotation.z = Math.sin(beat * 2) * 0.13 * size;
    figure.position.y = Math.abs(Math.sin(beat)) * 0.05 * size;
  },
  (figure, { arms }, beat, size) => {
    const jump = Math.abs(Math.sin(beat));
    figure.position.y = jump * 0.16 * size;
    squash(figure, (jump - 0.45) * 0.3 * size);
    arms.forEach((m) => { m.rotation.x = -m.userData.side * jump * 0.5 * size; });
  },
  (figure, _, beat, size) => {
    figure.rotation.z = (0.1 + Math.sin(beat) * 0.03) * size;
    figure.rotation.x = Math.sin(beat / 2) * 0.05 * size;
    figure.position.y = 0.045 * size;
  },
  (figure, { arms, legs }, beat, size) => {
    swing(legs, "z", Math.sin(beat), 0.7 * size);
    arms.forEach((m) => { m.rotation.y = -Math.sin(beat) * 0.6 * size; });
    figure.rotation.x = Math.cos(beat) * 0.11 * size;
    figure.position.y = Math.abs(Math.cos(beat)) * 0.05 * size;
  },
  (figure, { arms, legs }, beat, size) => {
    figure.rotation.x = Math.sin(beat) * 0.2 * size;
    figure.rotation.y = Math.cos(beat) * 0.16 * size;
    legs.forEach((m) => { m.position.y = m.userData.rest.y + Math.max(0, Math.sin(beat) * -m.userData.side) * 0.09 * size; });
    arms.forEach((m) => { m.rotation.x = -m.userData.side * (0.5 + Math.sin(beat * 2) * 0.35) * size; });
  },
  (figure, { arms, legs, belly }, beat, size) => {
    const bounce = Math.sin(beat * 2);
    swing(legs, "z", Math.sin(beat), 0.75 * size);
    swing(arms, "z", Math.sin(beat) * -1, 0.8 * size);
    belly[0].scale.set(1 + bounce * 0.05 * size, 1 - bounce * 0.07 * size, 1 + bounce * 0.05 * size);
    figure.rotation.x = Math.sin(beat) * 0.06 * size;
    figure.position.y = Math.abs(Math.cos(beat)) * 0.06 * size;
  },
];
function tokenModel({ id, character }) {
  const g = new THREE.Group(), figure = new THREE.Group(), { body, ...groups } = TOKENS[character](COLORS[id]);
  const part = (name, parts, at = [0, 0, 0]) =>
    mesh(once(`token${id}-${character}-${name}`, () => sculpt(parts).translate(...at.map((n) => -n))), painted, ...at);
  const limbs = Object.fromEntries(Object.entries(groups).map(([name, list]) => [name, list.map((l, i) => {
    const m = part(name + i, l.parts, l.at);
    m.userData = { side: l.side, beat: l.beat, raise: l.raise, rest: m.position.clone() };
    return m;
  })]));
  figure.add(part("body", body), ...Object.values(limbs).flat());
  g.add(part("stand", stand(COLORS[id])), figure);
  g.rotation.y = IDLE_YAW;
  const rest = () => {
    [figure, ...Object.values(limbs).flat()].forEach((m) => { m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); });
    figure.position.set(0, 0, 0);
    Object.values(limbs).flat().forEach((m) => m.position.copy(m.userData.rest));
  };
  g.userData = {
    rest,
    stride: (beat, size) => GAITS[character](figure, limbs, beat, size),
    startle(beat, size) {
      GAITS[character](figure, limbs, beat, size);
      figure.rotation.z = 0.35 * size;
      (limbs.arms || []).forEach((m) => { m.rotation.x = -m.userData.side * (m.userData.raise + Math.sin(beat) * 0.3) * size; });
    },
  };
  return g;
}

// ---------- สิ่งปลูกสร้าง ----------
function house() {
  const body = once("house", () => sculpt([
    [extrude([[-0.085, 0], [0.085, 0], [0.085, 0.12], [0, 0.21], [-0.085, 0.12]], 0.19), COOKIE],
    ...SIDES.flatMap((s) => [
      [box(0.145, 0.018, 0.23, 0.006), 0x7a4220, [0.056 * s, 0.168, 0], [0, 0, -0.81 * s]],
      [box(0.135, 0.026, 0.235, 0.01), SNOW, [0.05 * s, 0.188, 0], [0, 0, -0.81 * s]],
      ...[-0.07, 0, 0.07].map((z, i) => [ball(0.015), i === 1 ? GREEN : RED, [0.07 * s, 0.19, z]]),
      [cyl(0.011, 0.011, 0.12), RED, [0.083 * s, 0.06, 0.1]], [cyl(0.0115, 0.0115, 0.03), SNOW, [0.083 * s, 0.07, 0.1]],
    ]),
    [box(0.19, 0.02, 0.21, 0.008), SNOW, [0, 0.008, 0]],
    [box(0.05, 0.075, 0.012, 0.004), RED, [0, 0.045, 0.097]], [ball(0.006), GOLD, [0.014, 0.045, 0.105]],
    [box(0.035, 0.09, 0.035, 0.004), 0x8a4a2a, [0.05, 0.215, -0.05]], [ball(0.024), SNOW, [0.05, 0.262, -0.05], [0, 0, 0], [1, 0.6, 1]],
  ]));
  const windows = once("houseGlow", () => sculpt([
    [cyl(0.018, 0.018, 0.2), 0xffffff, [0, 0.135, 0], [HALF_PI, 0, 0]],
    [box(0.176, 0.04, 0.045, 0.004), 0xffffff, [0, 0.075, 0]],
  ]));
  const g = new THREE.Group();
  g.add(mesh(body, painted), mesh(windows, glow));
  return g;
}
function hotel() {
  const body = once("hotel", () => sculpt([
    [box(0.74, 0.03, 0.3, 0.01), SNOW, [0, 0.015, 0]],
    [box(0.66, 0.27, 0.2, 0.012), RED, [0, 0.165, 0]],
    [box(0.7, 0.035, 0.24, 0.012), SNOW, [0, 0.315, 0]],
    [box(0.3, 0.08, 0.18, 0.01), RED, [0, 0.365, 0]], [box(0.34, 0.03, 0.22, 0.012), SNOW, [0, 0.415, 0]],
    [box(0.16, 0.02, 0.07, 0.006), GREEN, [0, 0.115, 0.125]],
    [ball(0.035), GOLD, [0, 0.465, 0]],
    ...SIDES.map((s) => [cyl(0.008, 0.008, 0.1), GOLD, [0.07 * s, 0.06, 0.15]]),
  ]));
  const lit = once("hotelGlow", () => sculpt([
    [box(0.09, 0.09, 0.02, 0.006), 0xffffff, [0, 0.055, 0.095]],
    [box(0.18, 0.04, 0.02, 0.006), 0xffffff, [0, 0.365, 0.09]],
    ...[-0.24, -0.12, 0.12, 0.24].flatMap((x) => [0.09, 0.21].map((y) => [box(0.055, 0.065, 0.02, 0.004), 0xffffff, [x, y, 0.095]])),
    ...[-0.06, 0.06].map((x) => [box(0.055, 0.065, 0.02, 0.004), 0xffffff, [x, 0.21, 0.095]]),
  ]));
  const g = new THREE.Group();
  g.add(mesh(body, painted), mesh(lit, glow));
  return g;
}

const trophy = (metal = GOLD) => once("trophy" + metal, () => sculpt([
  [cyl(0.26, 0.12, 0.34), metal, [0, 0.42, 0]], [cyl(0.29, 0.27, 0.05), metal, [0, 0.6, 0]],
  [cyl(0.04, 0.06, 0.16), metal, [0, 0.18, 0]], [cyl(0.17, 0.2, 0.1), metal, [0, 0.05, 0]],
  ...SIDES.map((x) => [new THREE.TorusGeometry(0.12, 0.028, 10, 24), metal, [0.27 * x, 0.45, 0]]),
]));

// ---------- ของตกแต่ง ----------
function starGeometry(r, depth) {
  return extrude(Array.from({ length: 10 }, (_, i) => {
    const a = HALF_PI + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r;
    return [Math.cos(a) * d, Math.sin(a) * d];
  }), depth);
}
const pineLayers = (r, h, layers) => Array.from({ length: layers }, (_, i) => {
  const k = 1 - i / (layers + 0.4), lh = (h / layers) * 1.55, y = 0.2 + (i * h * 0.8) / layers + lh / 2;
  return [[cone(r * k, lh, 18), i % 2 ? 0x1c7044 : 0x175c39, [0, y, 0]],
    [cone(r * k * 0.62, lh * 0.6, 18), SNOW, [0, y + lh * 0.215, 0]]];
}).flat();
function gift(x, z, size, paper, ribbon, yaw) {
  const at = (geo, color, y, dx = 0) => [geo, color, [x + dx * Math.cos(yaw), y, z - dx * Math.sin(yaw)], [0, yaw, 0]];
  return [at(box(size, size * 0.8, size, 0.02), paper, size * 0.4), at(box(size * 0.2, size * 0.82, size * 1.03, 0.01), ribbon, size * 0.4),
    at(box(size * 1.03, size * 0.82, size * 0.2, 0.01), ribbon, size * 0.4),
    ...SIDES.map((s) => at(torus(size * 0.13, size * 0.04), ribbon, size * 0.9, size * 0.14 * s))];
}
/** หลอดไฟสีเดียวกันรวมเป็น InstancedMesh เดียว */
function bulbs(points, r) {
  return BULBS.map((hex, c) => {
    const mine = points.filter((_, i) => i % BULBS.length === c);
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: hex, transparent: true }), mine.length);
    mine.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p)));
    m.computeBoundingSphere();
    return m;
  });
}
function blink(strings, now) {
  strings.forEach((m, i) => {
    const k = CALM ? 1 : 0.62 + 0.38 * Math.sin(now / 420 + (i * Math.PI) / 2);
    m.material.color.setHex(BULBS[i % BULBS.length]).multiplyScalar(k);
  });
}
function pineTrees(spots, y) {
  const trees = new THREE.InstancedMesh(sculpt([[cyl(0.1, 0.13, 0.4), WOOD, [0, 0.2, 0]], ...pineLayers(0.62, 1.5, 3)]), painted, spots.length);
  spots.forEach(([x, z, k], i) => trees.setMatrixAt(i, new THREE.Matrix4().makeScale(k, k, k).setPosition(x, y, z)));
  trees.castShadow = true;
  trees.computeBoundingSphere();
  return trees;
}
function christmasTree() {
  const g = new THREE.Group();
  g.position.set(TREE.x, 0.02, TREE.z);
  const wood = painted.clone();
  const gold = glow.clone();
  [wood, gold].forEach((m) => { m.transparent = true; });
  g.add(mesh(sculpt([
    [cyl(0.13, 0.16, 0.4), WOOD, [0, 0.2, 0]], [ball(1), SNOW, [0, 0, 0], [0, 0, 0], [1.05, 0.1, 1.05]],
    ...pineLayers(TREE.radius * 0.92, 1.95, 4),
  ]), wood));
  const spiral = Array.from({ length: 56 }, (_, i) => {
    const k = i / 56, a = k * Math.PI * 11, r = TREE.radius * (0.84 - 0.74 * k);
    return [Math.cos(a) * r, 0.36 + k * 1.72, Math.sin(a) * r];
  });
  const lights = bulbs(spiral, 0.05);
  const star = mesh(starGeometry(0.22, 0.07), gold, 0, 2.34);
  star.castShadow = false;
  g.add(star, ...lights);
  return { group: g, star, lights, materials: [wood, gold, ...lights.map((l) => l.material)] };
}
function snowfall() {
  const spread = (n) => (Math.random() - 0.5) * n;
  const positions = new Float32Array(SNOWFLAKES * 3).map((_, i) => (i % 3 === 1 ? Math.random() * SNOW_TOP : spread(SNOW_AREA)));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dot = canvasTexture(32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, "#ffff"); g.addColorStop(1, "#fff0");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  });
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false }));
  points.frustumCulled = false;
  const fall = (seconds, now) => {
    if (CALM) return;
    for (let i = 0; i < SNOWFLAKES; i++) {
      const y = positions[i * 3 + 1] - seconds * (0.7 + (i % 7) * 0.09);
      positions[i * 3 + 1] = y < 0 ? y + SNOW_TOP : y;
      positions[i * 3] += Math.sin(now / 1100 + i) * seconds * 0.22;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { points, fall };
}
function starrySky() {
  const positions = Array.from({ length: 350 }, () => {
    const a = Math.random() * Math.PI * 2, up = 0.02 + Math.random() * 0.75, flat = Math.sqrt(1 - up * up);
    return [Math.cos(a) * flat * 90, up * 90, Math.sin(a) * flat * 90];
  }).flat();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 2, sizeAttenuation: false }));
}

/** หมู่บ้านรอบกระดาน: ลานหิมะ ต้นสน บ้านขนมปังขิง โคมไฟ */
function surroundings(scene) {
  const groundTex = canvasTexture(512, 512, (ctx) => {
    const g = ctx.createRadialGradient(256, 256, 60, 256, 256, 254);
    g.addColorStop(0, "#a9bfe8"); g.addColorStop(0.36, "#7f9bd0"); g.addColorStop(0.7, "rgba(48,72,130,.92)"); g.addColorStop(1, "rgba(20,34,74,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  });
  const ground = mesh(new THREE.CircleGeometry(26, 48), mat(0xffffff, { map: groundTex, transparent: true, roughness: 1, metalness: 0 }), 0, -0.26);
  ground.rotation.x = -HALF_PI;
  ground.castShadow = false;
  const pines = [[-8.6, -7.4, 1.5], [-10.4, -4.2, 1.9], [-8.9, 0.6, 1.2], [-10.8, 3.8, 1.6], [-9, 7.6, 1.3], [8.7, -7.6, 1.6], [10.6, -3.6, 1.8],
    [8.9, 1.6, 1.2], [10.6, 5, 1.7], [9.2, 8.2, 1.2], [-5, -9.2, 1.7], [5.2, -9, 1.5]];
  const forest = pineTrees(pines, -0.26);
  const drifts = mesh(sculpt([[-9.4, 5.6, 1.6], [9.6, -5.6, 1.8], [-7.6, -9.4, 1.9], [2.8, -9.4, 1.6], [9.8, 3.2, 1.3], [-9.9, -1.8, 1.5]]
    .map(([x, z, r]) => [ball(1), 0xa9c0ea, [x, -0.26, z], [0, 0, 0], [r, 0.4, r * 0.75]])), painted);
  const lamps = [[-7, -7], [7, -7], [-7, 7], [7, 7]];
  const posts = mesh(sculpt(lamps.flatMap(([x, z]) => [[cyl(0.05, 0.08, 1.3), COAL, [x, 0.38, z]], [cone(0.2, 0.16, 8), COAL, [x, 1.36, z]],
    [cone(0.17, 0.1, 8), SNOW, [x, 1.42, z]], [torus(0.09, 0.035), GREEN, [x, 0.92, z], [HALF_PI, 0, 0]]])), painted);
  const flames = mesh(sculpt(lamps.map(([x, z]) => [ball(0.14), 0xffffff, [x, 1.18, z]])), glow);
  flames.castShadow = false;
  scene.add(ground, forest, drifts, posts, flames, starrySky());
  [[-7.9, -4.9, 6, 0.9], [-2.2, -9.4, 7, 0.1], [8.1, -1.2, 6, -1.2], [-8.4, 3.2, 5.5, 1.4], [7.6, -9.6, 6, -0.5]].forEach(([x, z, k, yaw]) => {
    const h = house(); h.position.set(x, -0.27, z); h.scale.setScalar(k); h.rotation.y = yaw; scene.add(h);
  });
}

// ลำดับหน้าของกล่อง: +x -x +y -y +z -z
const FACES = [3, 4, 1, 6, 2, 5];
const UPRIGHT = { 1: [0, 0], 6: [Math.PI, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0] };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function die(color) {
  const materials = FACES.map((n) => mat(0xffffff, { roughness: 0.3, metalness: 0, map: canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#ffffff";
    PIPS[n].forEach((p) => {
      ctx.beginPath(); ctx.arc(32 + (p % 3) * 32, 32 + Math.floor(p / 3) * 32, n === 1 ? 17 : 12, 0, Math.PI * 2); ctx.fill();
    });
  }) }));
  const m = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.75, 0.75, 4, 0.11), materials);
  m.castShadow = true;
  return m;
}
const faceUp = (n, yaw) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(UPRIGHT[n][0], 0, UPRIGHT[n][1])));

function santaHost() {
  const model = tokenModel({ id: 0, character: 5 });
  model.children[0].visible = false;
  return model;
}
const KIT = { THREE, RED, GREEN, WOOD, COAL, SIDES, painted, glow, mat, once, mesh, box, cyl, ball, pill, cone, torus, tube, extrude, sculpt, starGeometry, pineLayers, house, santa: santaHost };
const PROPS = createProps(KIT);

// ---------- ฉาก ----------
const SHORE = LAKE_RADIUS + 1.35;
const floeIce = mat(0xcfeaff, { roughness: 0.25, metalness: 0.05 });
function floe(i) {
  const shape = new THREE.Shape(Array.from({ length: 11 }, (_, k) => {
    const a = (k / 11) * Math.PI * 2, wobble = 1 + Math.sin(i * 7.3 + k * 2.9) * 0.06;
    const w = 0.56 / Math.max(Math.abs(Math.cos(a)), 0.62), d = 0.9 / Math.max(Math.abs(Math.sin(a)), 0.72);
    return new THREE.Vector2(Math.cos(a) * w * wobble, Math.sin(a) * d * wobble);
  }));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  const m = mesh(geo.rotateX(-Math.PI / 2), floeIce, 0, -0.13);
  return m;
}
const crackTexture = () => once("crack", () => canvasTexture(256, 416, (ctx) => {
  ctx.strokeStyle = "#ff8a1f"; ctx.lineWidth = 16; ctx.strokeRect(8, 8, 240, 400);
  const lines = [[[128, 190], [96, 120], [120, 70], [84, 0]], [[128, 190], [190, 150], [206, 90], [256, 62]], [[128, 190], [170, 262], [150, 330], [196, 416]],
    [[128, 190], [60, 226], [44, 300], [0, 330]], [[96, 120], [40, 110], [0, 140]], [[170, 262], [222, 270], [256, 250]]];
  [["#ffffff", 15], ["#0d3a66", 8]].forEach(([color, width]) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round";
    lines.forEach((points) => { ctx.beginPath(); points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); });
  });
}));
function crackMark() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.88, CORNER - 0.04), once("crackPaint", () => new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, depthWrite: false })));
  m.rotation.x = -Math.PI / 2;
  m.position.y = TOP / 2 + 0.006;
  m.visible = false;
  return m;
}
function frozenLake() {
  const g = new THREE.Group();
  const water = mesh(new THREE.CircleGeometry(SHORE, 72), mat(0x0f4f7d, { roughness: 0.12, metalness: 0.35 }), 0, 0.03);
  water.rotation.x = -Math.PI / 2;
  water.castShadow = false;
  const bank = mesh(new THREE.TorusGeometry(SHORE + 0.12, 0.2, 10, 72), mat(SNOW, { roughness: 0.9 }), 0, 0);
  bank.rotation.x = -Math.PI / 2;
  const ice = canvasTexture(1024, 1024, (ctx) => {
    const shade = ctx.createRadialGradient(512, 480, 60, 512, 512, 520);
    shade.addColorStop(0, "#5fa9dc"); shade.addColorStop(0.75, "#2b6aa8"); shade.addColorStop(1, "#d9f0ff");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = "#ffffff55";
    [[250, 330, 60], [780, 330, 66], [180, 560, 44], [850, 570, 48], [400, 150, 36], [640, 150, 40]].forEach((f) => snowflake(ctx, ...f));
    ctx.lineWidth = 3;
    [[120, 420, 300, 700, 260, 840], [900, 440, 720, 640, 790, 830], [420, 40, 500, 200, 470, 300]].forEach(([a, b, c, d, e, f]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); ctx.stroke(); });
    ctx.textAlign = "center"; ctx.fillStyle = "#fff3c4"; ctx.shadowColor = "#0a2c52"; ctx.shadowBlur = 16;
    fitText(ctx, "ทะเลสาบน้ำแข็ง", 512, 850, 600, 96, 800);
    ctx.fillStyle = "#ffffff"; ctx.font = `600 30px ${FONT}`; ctx.fillText("FROZEN LAKE", 512, 905);
  });
  const island = mesh(new THREE.CylinderGeometry(4.35, 4.5, 0.1, 40), [floeIce, mat(0xffffff, { map: ice, roughness: 0.4 }), floeIce], 0, 0.05);
  island.rotation.y = Math.PI / 2;
  island.castShadow = false;
  g.add(water, bank, island);
  g.visible = false;
  return g;
}

function create(container, onPick) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, minDistance: 5, maxDistance: 45, maxPolarAngle: Math.PI * 0.46, autoRotateSpeed: 0.6 });

  // แสงจันทร์ + ไฟอุ่นดวงเดียวข้างต้นคริสต์มาส ที่เหลือใช้วัสดุเรืองแสง
  scene.add(new THREE.AmbientLight(0xa9c0ff, 1), new THREE.HemisphereLight(0xdde8ff, 0x2a3558, 0.7));
  const moon = new THREE.DirectionalLight(0xfff3e2, 2);
  moon.position.set(7, 14, 6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
  moon.shadow.radius = 4; moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.02;
  const warm = new THREE.PointLight(0xffb45a, 9, 8);
  warm.position.set(0, 2.2, 0.6);
  scene.add(moon, warm);

  // ฐานกระดานและลานน้ำแข็งกลาง
  surroundings(scene);
  const base = mesh(box(FULL_HALF * 2 + 0.5, 0.25, FULL_HALF * 2 + 0.5, 0.1), mat(0x9c1c2e, { roughness: 0.4 }), 0, -0.12);
  scene.add(base);
  const centerTex = canvasTexture(1024, 1024, (ctx) => {
    const g = ctx.createRadialGradient(512, 480, 60, 512, 512, 720);
    g.addColorStop(0, "#3d74b4"); g.addColorStop(1, "#122a5a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = "#ffffff50";
    [[170, 200, 70], [860, 190, 85], [130, 560, 55], [900, 580, 60], [330, 110, 38], [700, 100, 42], [260, 400, 30], [770, 400, 34]]
      .forEach((f) => snowflake(ctx, ...f));
    [["#c8283c", 34, 14], ["#f2c14e", 56, 6]].forEach(([color, m, width]) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.strokeRect(m, m, 1024 - 2 * m, 1024 - 2 * m);
    });
    ctx.textAlign = "center"; ctx.fillStyle = "#ffe08a"; ctx.shadowColor = "#0a1838"; ctx.shadowBlur = 14;
    fitText(ctx, "หมู่บ้านคริสต์มาส", 512, 885, 820, 104, 800);
    ctx.fillStyle = "#ffffff"; ctx.font = `600 32px ${FONT}`; ctx.fillText("CHRISTMAS VILLAGE", 512, 942);
  });
  const plate = mesh(new THREE.PlaneGeometry(9, 9), mat(0xffffff, { map: centerTex, roughness: 0.55 }), 0, 0.02);
  plate.rotation.x = -Math.PI / 2;
  plate.castShadow = false;
  scene.add(plate);

  // ต้นคริสต์มาสอยู่ครึ่งหลังของลาน ครึ่งหน้าเว้นไว้ให้ลูกเต๋า
  const tree = christmasTree(), snow = snowfall();
  const gifts = mesh(sculpt([
    ...gift(-1.45, -0.75, 0.5, RED, GOLD, 0.3), ...gift(1.4, -0.7, 0.46, GREEN, SNOW, -0.35), ...gift(-1.95, -1.35, 0.36, 0x3a7bd5, SNOW, -0.2),
    ...gift(1.95, -1.4, 0.42, GOLD, RED, 0.5), ...gift(-1.2, -2.05, 0.4, SNOW, RED, 0.6), ...gift(1.25, -2.1, 0.34, 0x8d4ad0, GOLD, 0.1),
  ]), painted);
  const woods = pineTrees([
    ...[-3.1, -2.6, -2, -1.35, 1.35, 2, 2.6, 3.1].map((x, i) => [x, -1.15 - (i % 2) * 0.35, 0.42 + (i % 3) * 0.07]),
    ...[-3.15, -2.55, -1.95, 1.95, 2.55, 3.15].map((x, i) => [x, 1.2 + (i % 2) * 0.3, 0.27 + (i % 2) * 0.08]),
  ], 0.02);
  scene.add(tree.group, snow.points, gifts, woods);

  const lake = frozenLake();
  scene.add(lake);

  // ช่องและไฟขอบ สร้างใหม่เมื่อเปลี่ยนขนาดกระดาน
  const side = mat(0xe4eefb);
  const dice = [die("#cf1f35"), die("#12843f")];
  dice.forEach((d, i) => { d.position.set(i ? 0.7 : -0.7, 0.4, 1.2); scene.add(d); });
  const diceSpot = new THREE.Vector3(0, 0.4, 1.4), trunk = new THREE.Vector3(TREE.x, TREE.height * 0.35, TREE.z);
  let board = null, tiles = [], rimLights = [], diceZ = 1.2;
  function buildBoard(next) {
    board = next;
    round = next === Game.LAKE;
    OUTER = next.find((t) => t.paths)?.paths[1] ?? next.length;
    PER = OUTER / 4;
    HALF = round ? LAKE_RADIUS + CORNER / 2 : CORNER + (PER - 1) / 2;
    lake.visible = round;
    base.visible = plate.visible = !round;
    tiles.forEach((t) => { scene.remove(t.tile); t.top.map.dispose(); setFlag(t); });
    if (rimLights.length) scene.remove(...rimLights);
    const grow = (HALF * 2 + 0.5) / (FULL_HALF * 2 + 0.5);
    base.scale.set(grow, 1, grow);
    plate.scale.setScalar((HALF - CORNER) / (FULL_HALF - CORNER));
    const lane = OUTER < next.length, back = lane ? -1.15 : 0;
    tree.group.scale.setScalar(HALF < FULL_HALF ? 0.75 : 1);
    tree.group.position.z = TREE.z + back;
    gifts.position.z = back;
    woods.visible = lane;
    diceZ = lane ? 1.75 : 1.2;
    dice.forEach((d) => { d.position.z = diceZ; });
    trunk.z = TREE.z + back;
    diceSpot.z = diceZ + 0.2;
    const edge = HALF + 0.17, along = Array.from({ length: 24 }, (_, i) => -edge + (i * edge) / 12);
    rimLights = bulbs(round ? Array.from({ length: 72 }, (_, i) => [Math.sin((i * Math.PI) / 36) * SHORE, 0.16, Math.cos((i * Math.PI) / 36) * SHORE]) : [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([c, d]) => along.map((a) => [a * c + edge * d, 0.05, a * d - edge * c])), 0.06);
    scene.add(...rimLights);
    tiles = next.map((t, i) => {
      const p = place(i);
      const top = mat(0xffffff, { map: tileTexture(t, p), roughness: 0.65, metalness: 0 });
      const tile = mesh(slab(p.corner ? CORNER - 0.04 : round ? 0.88 : 0.96, TOP, CORNER - 0.04), [side, top], p.x, TOP / 2, p.z);
      tile.rotation.order = "YXZ";
      tile.rotation.y = p.rot;
      tile.userData.pos = i;
      const owner = mesh(box(p.corner ? 1 : 0.8, 0.1, 0.16), mat(0xffffff, { metalness: 0.4 }), 0, TOP / 2 + 0.04, CORNER / 2 + 0.1);
      owner.visible = false;
      const buildings = new THREE.Group();
      buildings.position.set(0, TOP / 2, -0.59);
      buildings.scale.set(1.2, 1.7, 1.45);
      tile.add(owner, buildings);
      let crack = null;
      if (round) {
        crack = crackMark();
        tile.add(floe(i), crack);
      }
      const prop = PROPS[t.type]?.() ?? null;
      if (prop) {
        prop.size = p.corner ? 0.92 : 0.62;
        prop.item.position.set(0, TOP / 2, p.corner ? -0.36 : -0.48);
        prop.item.rotation.y = prop.yaw - p.rot;
        prop.item.scale.setScalar(prop.size);
        prop.idle(i * 370);
        tile.add(prop.item);
      }
      scene.add(tile);
      return { tile, top, owner, buildings, crack, prop, flag: null, level: 0 };
    });
  }
  buildBoard(Game.BOARD);

  const ring = (color) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 40), new THREE.MeshBasicMaterial({ color }));
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const turnRing = ring(0xffd35a), pickRing = ring(0x7ee8ff);

  // ---------- แอนิเมชัน ----------
  const tweens = new Set();
  function finish(t) { t.fn(1); tweens.delete(t); t.done(); }
  function tween(ms, fn) {
    return new Promise((done) => {
      const t = { start: performance.now(), ms, fn, done };
      // แท็บที่ซ่อนอยู่ไม่มีเฟรมให้วาด ข้ามไปผลสุดท้ายเลย
      if (document.hidden) finish(t); else tweens.add(t);
    });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) [...tweens].forEach(finish); });
  const elastic = (p) => (p === 1 ? 1 : 1 - Math.pow(2, -8 * p) * Math.cos(p * 11));

  // ---------- กล้อง ----------
  let follow = true, followed = null, pace = 1;
  const homeTarget = new THREE.Vector3(0, 0, 1.3);
  /** จอแนวตั้งมองจากมุมสูงกว่า · width/height คือระยะที่กระดานพอดีด้านนั้น */
  const PORTRAIT = { up: 14.4, back: 7.4, width: 1.14, height: 0.9 };
  let inset = { top: 0, bottom: 0 };
  const homePosition = () => {
    const board = Math.max(0.8, HALF / FULL_HALF);
    if (inset.top || inset.bottom) {
      const { clientWidth: w, clientHeight: h } = container;
      const k = Math.max(PORTRAIT.width * h / w, PORTRAIT.height * h / (h - inset.top - inset.bottom)) * board;
      return new THREE.Vector3(0, PORTRAIT.up * k, PORTRAIT.back * k).add(homeTarget);
    }
    const k = Math.max(1, 1.45 / camera.aspect) * board;
    return new THREE.Vector3(0, 12.4 * k, 10.6 * k).add(homeTarget);
  };
  controls.addEventListener("start", () => { follow = false; controls.autoRotate = false; });
  function resetCamera() {
    follow = true;
    const from = camera.position.clone(), look = controls.target.clone(), to = homePosition();
    return tween(600 * pace, (p) => {
      const e = p * (2 - p);
      camera.position.lerpVectors(from, to, e);
      controls.target.lerpVectors(look, homeTarget, e);
    });
  }
  function trackCamera() {
    if (!follow || !followed) return;
    const p = followed.position;
    const target = new THREE.Vector3(p.x * 0.75, 0, p.z * 0.75);
    const offset = new THREE.Vector3(p.x * 0.12, 8, 7.5);
    controls.target.lerp(target, 0.08);
    camera.position.lerp(target.add(offset), 0.06);
  }

  // ---------- หมาก ----------
  let tokens = [], shown = null, queue = Promise.resolve(), pending = 0, skipping = false, tokenScale = 1.15;
  function spot(state, id, pos) {
    const p = place(pos);
    const here = state.players.filter((q) => !q.bankrupt && q.pos === pos).map((q) => q.id);
    const n = Math.max(0, here.indexOf(id));
    const dx = here.length > 1 ? (n % 2 ? 0.23 : -0.23) : 0;
    const rows = Math.ceil(here.length / 2);
    const dz = (rows > 1 ? (Math.floor(n / 2) - (rows - 1) / 2) * 0.4 : 0) + STAND_Z - (rows > 2 ? 0.14 : 0);
    return new THREE.Vector3(dx, TOP, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rot).add(new THREE.Vector3(p.x, 0, p.z));
  }
  /** จุดที่เดินผ่านช่อง ถ้ามีคนยืนอยู่ให้เบี่ยงไปขอบนอก */
  function passing(state, id, pos) {
    const crowded = state.players.some((q) => q.id !== id && !q.bankrupt && q.pos === pos);
    if (!crowded || state.players[id].pos === pos) return spot(state, id, pos);
    const p = place(pos);
    return new THREE.Vector3(0, TOP, 0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rot).add(new THREE.Vector3(p.x, 0, p.z));
  }
  const heading = (from, to) => Math.atan2(from.z - to.z, to.x - from.x);
  const turned = (from, to, p) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * p;
  const SNOW_PUFF = { count: 3, paint: puffSnow, spread: 0.24, rise: 0.13, size: 0.6, ms: 420, floor: TOP + 0.03 };
  const WATER_SPLASH = { count: 16, paint: mat(0xa9dcff, { roughness: 0.2 }), spread: 0.55, rise: 1.1, size: 1, ms: 800, floor: 0.05 };
  function snowPuff({ x, z }, { count, paint, spread, rise, size: scale, ms, floor } = SNOW_PUFF) {
    const bits = Array.from({ length: count }, () => {
      const bit = new THREE.Mesh(PUFF, paint), angle = Math.random() * Math.PI * 2;
      scene.add(bit);
      return { bit, dx: Math.cos(angle) * spread, dz: Math.sin(angle) * spread, big: scale + Math.random() * 0.6 };
    });
    tween(ms, (p) => bits.forEach(({ bit, dx, dz, big }) => {
      bit.position.set(x + dx * (0.7 + p), floor + Math.sin(Math.PI * p) * rise * (big / (scale + 0.3)), z + dz * (0.7 + p));
      bit.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * (0.2 + 0.8 * p)) * big));
    })).then(() => scene.remove(...bits.map((b) => b.bit)));
  }
  const PAPERS = [RED, GOLD, GREEN, 0x5ab4ff, 0xb15cff].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const PAPER = new THREE.PlaneGeometry(0.09, 0.06);
  function paperBurst({ x, z }) {
    const bits = Array.from({ length: 20 }, (_, i) => {
      const item = new THREE.Mesh(PAPER, PAPERS[i % PAPERS.length]), angle = Math.random() * Math.PI * 2, far = 0.3 + Math.random() * 0.7;
      scene.add(item);
      return { item, dx: Math.cos(angle) * far, dz: Math.sin(angle) * far, up: 1 + Math.random() * 0.9, turn: Math.random() * 9 };
    });
    tween(LAND_MS * pace, (p) => bits.forEach(({ item, dx, dz, up, turn }) => {
      item.position.set(x + dx * p, TOP + 0.4 + up * 4 * p * (1 - p) - p * 0.4, z + dz * p);
      item.rotation.set(p * 12 + turn, p * 9, turn);
      item.scale.setScalar(1 - p * p * 0.8);
    })).then(() => scene.remove(...bits.map((b) => b.item)));
  }
  function landOn(pos) {
    const { tile, prop } = tiles[pos];
    if (CALM) return;
    if (tile.position.y === TOP / 2) {
      tween(240 * pace, (p) => { tile.position.y = p === 1 ? TOP / 2 : TOP / 2 - Math.sin(Math.PI * p) * 0.09; });
    }
    if (!prop || prop.busy) return;
    prop.busy = true;
    if (prop.confetti) paperBurst(tile.position);
    const lift = prop.size > 0.9 ? 0 : 0.45;
    tween(LAND_MS * pace, (p) => {
      prop.land(p, performance.now());
      prop.item.position.y = TOP / 2 + Math.sin(Math.PI * p) * lift;
    }).then(() => { prop.item.position.y = TOP / 2; prop.busy = false; });
  }
  function setFlag(tile, color, animate) {
    if (tile.flag?.color === color) return;
    if (tile.flag) { tile.tile.remove(tile.flag.item); tile.flag.dispose(); }
    tile.flag = null;
    if (color === undefined) return;
    const flag = tile.flag = createFlag(KIT, color), rot = tile.tile.rotation.y;
    flag.item.position.set(-0.34, TOP / 2 + 0.05, CORNER / 2 + 0.1);
    flag.item.rotation.y = (Math.sin(rot) < -0.5 ? Math.PI : 0) - rot;
    flag.wave(0);
    tile.tile.add(flag.item);
    if (animate) tween(900, (p) => flag.item.scale.setScalar(Math.max(0.01, elastic(p))));
  }
  async function stroll(token, stops, stepMs, landed) {
    if (!stops.length) return;
    const points = [token.position.clone(), ...stops], yaws = [token.rotation.y];
    stops.forEach((to, i) => yaws.push(points[i].distanceTo(to) > 0.05 ? heading(points[i], to) : yaws[i]));
    let reached = 0, stepped = 0;
    await tween(stops.length * stepMs, (p) => {
      const way = p * stops.length, leg = Math.min(stops.length - 1, Math.floor(way)), along = way - leg;
      token.position.lerpVectors(points[leg], points[leg + 1], along);
      if (round && points[leg].distanceTo(points[leg + 1]) > GAP) token.position.y += Math.sin(Math.PI * along) * 0.6;
      token.rotation.y = turned(yaws[leg], yaws[leg + 1], THREE.MathUtils.smoothstep(along, 0, 0.5));
      if (Math.floor(way) > reached) { reached = Math.floor(way); window.dispatchEvent(new Event("token-hop")); }
      if (CALM) return;
      const beat = (way * stepMs * Math.PI * 2) / STRIDE_MS;
      token.userData.stride(beat, Math.min(1, way * 3, (stops.length - way) * 3));
      if (Math.floor(beat / Math.PI) > stepped) { stepped = Math.floor(beat / Math.PI); snowPuff(token.position); }
    });
    token.userData.rest();
    landed?.();
    if (CALM) return;
    snowPuff(token.position);
    await tween(240 * pace, (p) => {
      const dip = Math.sin(Math.PI * 2 * p) * (1 - p) * 0.16;
      token.scale.set(tokenScale * (1 + dip), tokenScale * (1 - dip), tokenScale * (1 + dip));
    });
  }
  async function fling(token, to, ms, height) {
    const from = token.position.clone(), yaw = token.rotation.y, goal = heading(from, to);
    await tween(ms, (p) => {
      token.position.lerpVectors(from, to, p);
      token.position.y += Math.sin(Math.PI * p) * height;
      token.rotation.y = turned(yaw, goal, Math.min(1, p * 5));
      if (!CALM) token.userData.startle((p * ms * Math.PI * 2) / 180, Math.min(1, p * 8, (1 - p) * 8));
    });
    token.userData.rest();
    if (!CALM) snowPuff(to);
  }
  async function walk(state, id, from, path) {
    const token = tokens[id], { pos: to, inJail } = state.players[id];
    const last = path.at(-1) ?? from;
    followed = token;
    const steps = (list) => stroll(token, list.map((pos) => passing(state, id, pos)), list.length > 14 ? 110 : STEP_MS * pace, () => landOn(list.at(-1)));
    await steps(path);
    if (last === to) return;
    if (inJail && board[to].type === "jail") return fling(token, spot(state, id, to), 800 * pace, 3).then(() => landOn(to));
    if (board[last].slip === to) return fling(token, spot(state, id, to), 900 * pace, 0.15);
    if (state.sunk?.includes(last)) return;
    await steps(Array.from({ length: (to - last + OUTER) % OUTER }, (_, n) => (last + n + 1) % OUTER).filter((pos) => tiles[pos].tile.visible));
  }
  const COIN = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18), NOTE = new THREE.BoxGeometry(0.36, 0.012, 0.18);
  const cash = {
    coin: mat(GOLD, { emissive: GOLD, emissiveIntensity: 0.25 }),
    notes: [0x5fbf7f, 0x6fa8dc, 0xd98cb3].map((color) => mat(color, { roughness: 0.8, metalness: 0 })),
  };
  function moneyRain(center) {
    const group = new THREE.Group();
    const pieces = Array.from({ length: 90 }, (_, i) => {
      const coin = i % 5 < 2, item = new THREE.Mesh(coin ? COIN : NOTE, coin ? cash.coin : cash.notes[i % 3]);
      const angle = Math.random() * Math.PI * 2, reach = 0.2 + Math.sqrt(Math.random()) * 0.75;
      item.castShadow = true;
      group.add(item);
      return {
        item, coin, delay: Math.random() * 0.45, height: 3 + Math.random() * 1.5, yaw: Math.random() * 6.3, spin: 4 + Math.random() * 6,
        x: center.x + Math.cos(angle) * reach, z: center.z + Math.sin(angle) * reach,
        floor: TOP + 0.02 + Math.random() * 0.22 * (1 - reach),
      };
    });
    const fall = (p) => pieces.forEach((m) => {
      const drop = Math.min(1, Math.max(0, (p - m.delay) / 0.35)), left = 1 - drop;
      const bounce = Math.min(1, Math.max(0, (p - m.delay - 0.35) / 0.18));
      m.item.visible = p >= m.delay;
      m.item.position.set(
        m.x + (m.coin ? 0 : Math.sin(drop * m.spin) * 0.3 * left),
        m.floor + m.height * (1 - (m.coin ? drop * drop : drop)) + Math.sin(Math.PI * bounce) * (m.coin ? 0.35 : 0.05),
        m.z);
      m.item.rotation.set(left * m.spin * 2, m.yaw + drop * 2, left * m.spin);
    });
    return { group, fall };
  }
  const SPARKS = [0xff3b5c, 0xffc21a, 0x1fae5b, 0x2f7bff, 0xb14dff, 0xff7a1a];
  const sparkDot = () => once("spark", () => {
    const c = Object.assign(document.createElement("canvas"), { width: 32, height: 32 }), pen = c.getContext("2d");
    pen.fillStyle = "#fff"; pen.arc(16, 16, 15, 0, Math.PI * 2); pen.fill();
    return new THREE.CanvasTexture(c);
  });
  function firework(center, i) {
    const count = 80, at = new Float32Array(count * 3), geo = new THREE.BufferGeometry();
    const rays = Array.from({ length: count }, () => new THREE.Vector3().randomDirection().multiplyScalar(0.9 + Math.random() * 0.8));
    geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: SPARKS[i % SPARKS.length], map: sparkDot(), size: 0.21, transparent: true, depthWrite: false }));
    points.frustumCulled = false;
    points.position.copy(center).add(new THREE.Vector3((i % 2 ? 1 : -1) * (1 + Math.random() * 1.4), 1.1 + Math.random() * 1.3, -1 + Math.random()));
    const start = 0.06 + i * 0.09;
    const burst = (p) => {
      const u = Math.min(1, Math.max(0, (p - start) / 0.28)), reach = 1 - (1 - u) ** 3;
      points.visible = u > 0 && u < 1;
      points.material.opacity = Math.min(1, 2 - 2 * u);
      rays.forEach((r, n) => { at[n * 3] = r.x * reach; at[n * 3 + 1] = r.y * reach - u * u * 0.5; at[n * 3 + 2] = r.z * reach; });
      geo.attributes.position.needsUpdate = true;
    };
    return { points, burst, dispose() { geo.dispose(); points.material.dispose(); } };
  }
  function confetti(center) {
    const paper = SPARKS.map((color) => mat(color, { roughness: 0.8, metalness: 0 }));
    const group = new THREE.Group();
    const bits = Array.from({ length: 90 }, (_, i) => {
      const item = new THREE.Mesh(NOTE, paper[i % paper.length]);
      item.scale.set(0.35, 1, 0.45);
      group.add(item);
      return { item, x: center.x + (Math.random() - 0.5) * 5, z: center.z + (Math.random() - 0.5) * 3.4, lag: Math.random(), pace: 1 + Math.random(), spin: 6 + Math.random() * 12 };
    });
    const flutter = (p) => bits.forEach((b) => {
      const way = p * b.pace * 2 - b.lag;
      b.item.visible = way > 0;
      b.item.position.set(b.x + Math.sin(way * 7) * 0.15, TOP + 4.2 * (1 - (((way % 1) + 1) % 1)), b.z);
      b.item.rotation.set(way * b.spin, way * 4, 0);
    });
    return { group, flutter };
  }
  let dancer = null;
  async function celebrate(state) {
    if (CALM || document.hidden || shown?.version !== state.version) return;
    const token = tokens[state.winner], center = token.position.clone(), yaw = token.rotation.y;
    const back = [camera.position.clone(), controls.target.clone()], k = Math.max(1, 1.1 / camera.aspect);
    const cup = mesh(trophy(), mat(GOLD, { emissive: GOLD, emissiveIntensity: 0.3 }));
    const rockets = Array.from({ length: 8 }, (_, i) => firework(center, i)), paper = confetti(center);
    const props = [cup, paper.group, ...rockets.map((r) => r.points)];
    const pose = (p) => {
      const grow = Math.min(1, p / 0.12), arrive = Math.min(1, Math.max(0, (p - 0.1) / 0.3));
      const hopping = Math.abs(Math.sin(p * Math.PI * 6)) * 0.45 * grow;
      token.position.y = center.y + hopping;
      token.scale.setScalar(tokenScale * (1 + 0.5 * grow));
      token.rotation.y = yaw + p * p * (3 - 2 * p) * Math.PI * 6;
      cup.position.set(center.x, center.y + 1.75 + (1 - arrive) ** 2 * 4 + hopping * 0.5, center.z);
      cup.rotation.y = p * 9;
      rockets.forEach((r) => r.burst(p));
      paper.flutter(p);
    };
    dancer = token;
    followed = null;
    turnRing.visible = marker.visible = false;
    pose(0);
    scene.add(...props);
    await moveCamera(new THREE.Vector3(0, 4 * k, 5.4 * k).add(center), center.clone().setY(1.3), 700);
    await tween(4200, pose);
    scene.remove(...props);
    rockets.forEach((r) => r.dispose());
    dancer = null;
    settle(state, false);
    if (follow) await resetCamera();
    else await moveCamera(back[0], back[1], 450);
  }
  async function goBroke(state, id) {
    const token = tokens[id], center = spot(state, id, state.players[id].pos);
    const k = Math.max(1, 1.1 / camera.aspect), rain = moneyRain(center);
    followed = null;
    turnRing.visible = marker.visible = false;
    token.position.copy(center);
    token.visible = true;
    rain.fall(0);
    scene.add(rain.group);
    await moveCamera(new THREE.Vector3(0, 4.6 * k, 3.4 * k).add(center), center.clone().setY(0.5), 600);
    window.dispatchEvent(new Event("money-fall"));
    await tween(2700, (p) => {
      rain.fall(p);
      const tip = Math.min(1, Math.max(0, (p - 0.5) / 0.18)), sink = Math.max(0, (p - 0.74) / 0.26);
      token.rotation.z = (tip * tip * Math.PI) / 2;
      token.position.y = center.y + 0.12 * tip - sink * 0.8;
      token.scale.setScalar(tokenScale * (1 - sink * 0.6));
    });
    token.visible = false;
    await tween(500, () => {});
    scene.remove(rain.group);
  }
  function moveCamera(position, target, ms) {
    const from = camera.position.clone(), look = controls.target.clone();
    return tween(ms, (p) => {
      const e = p * (2 - p);
      camera.position.lerpVectors(from, position, e);
      controls.target.lerpVectors(look, target, e);
    });
  }
  /** ซูมเข้าหาลูกเต๋ากลางจอ โชว์แต้มรวมครู่หนึ่ง แล้วคืนฉากเดิม */
  async function showRoll(values) {
    const back = [camera.position.clone(), controls.target.clone()];
    const look = new THREE.Vector3(0, 0.6, diceZ + 0.3), k = Math.max(1, 1.1 / camera.aspect);
    moveCamera(new THREE.Vector3(0, 7.6 * k, 6.5 * k).add(look), look, 450 * pace);
    dice.forEach((d) => d.scale.setScalar(1.15));
    await rollDice(values);
    window.dispatchEvent(new CustomEvent("dice-result", { detail: values }));
    await tween(1100 * pace, () => {});
    window.dispatchEvent(new CustomEvent("dice-result", { detail: null }));
    dice.forEach((d) => { d.scale.setScalar(1); d.position.y = 0.4; });
    if (!follow) await moveCamera(back[0], back[1], 450 * pace); // ผู้เล่นหมุนกล้องไว้เอง คืนมุมเดิม
  }
  function rollDice(values) {
    return Promise.all(dice.map((d, i) => {
      const end = new THREE.Vector3((i ? 0.8 : -0.8) + Math.random() * 0.3 - 0.15, 0.6, diceZ + 0.1 + Math.random() * 0.3);
      const start = new THREE.Vector3(end.x + 3.5, 3.5, end.z + 1.2); // เข้าจากด้านหน้า ไม่ผ่านต้นไม้
      const final = faceUp(values[i], Math.random() * Math.PI * 2);
      const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const spin = new THREE.Quaternion();
      return tween(1300 * pace, (p) => {
        const e = 1 - Math.pow(1 - p, 3);
        d.position.lerpVectors(start, end, e);
        d.position.y = end.y + Math.abs(Math.cos(p * Math.PI * 3.5)) * 3 * Math.pow(1 - p, 2);
        d.quaternion.copy(final).premultiply(spin.setFromAxisAngle(axis, (1 - e) * 14));
      });
    }));
  }

  function setBuildings(tile, level, animate) {
    if (tile.level === level) return;
    const grew = level > tile.level;
    tile.level = level;
    tile.buildings.clear();
    const items = level === Game.HOTEL ? [hotel()] : Array.from({ length: level }, (_, i) => {
      const h = house(); h.position.x = (i - (level - 1) / 2) * 0.22; return h;
    });
    items.forEach((m) => tile.buildings.add(m));
    const fresh = items[items.length - 1];
    if (animate && grew && fresh) tween(900, (p) => fresh.scale.setScalar(Math.max(0.01, elastic(p))));
  }

  function setFloes(state) {
    tiles.forEach(({ tile, crack }, i) => {
      if (!crack) return;
      tile.visible = !state.sunk.includes(i);
      crack.visible = state.cracked.includes(i);
      tile.position.y = TOP / 2;
      tile.rotation.x = tile.rotation.z = 0;
    });
  }
  async function sinkFloes(state) {
    const sinking = (state.sunk || []).filter((pos) => tiles[pos].tile.visible);
    if (!sinking.length || CALM || document.hidden) return;
    const wet = state.players.filter((p) => !p.bankrupt && sinking.some((pos) => Math.hypot(tokens[p.id].position.x - place(pos).x, tokens[p.id].position.z - place(pos).z) < 0.75));
    followed = null;
    turnRing.visible = marker.visible = false;
    if (follow) await resetCamera();
    window.dispatchEvent(new Event("floe-sink"));
    let splashed = false;
    await tween(1900, (p) => {
      const shake = p < 0.35 ? Math.sin(p * 130) * 0.05 : 0, fall = Math.max(0, (p - 0.35) / 0.65);
      const depth = fall * fall * 1.1;
      sinking.forEach((pos, n) => {
        const { tile } = tiles[pos];
        tile.rotation.z = shake + fall * (n % 2 ? 0.55 : -0.55);
        tile.rotation.x = fall * 0.35;
        tile.position.y = TOP / 2 - depth;
      });
      wet.forEach(({ id }) => {
        tokens[id].position.y = TOP - depth;
        tokens[id].userData.startle(p * 60, Math.min(1, p * 4));
      });
      if (p > 0.6 && !splashed) { splashed = true; sinking.forEach((pos) => snowPuff(place(pos), WATER_SPLASH)); }
    });
    sinking.forEach((pos) => { tiles[pos].tile.visible = false; });
    await Promise.all(wet.map(({ id, pos }) => fling(tokens[id], spot(state, id, pos), 800, 1.3)));
  }
  function settle(state, animate) {
    setFloes(state);
    tiles.forEach((tile, i) => {
      const o = state.owner[i];
      tile.owner.visible = o !== undefined;
      if (o !== undefined) tile.owner.material.color.setHex(COLORS[o]);
      setFlag(tile, COLORS[o], animate);
      tile.top.color.setHex(state.mortgaged[i] ? 0x777777 : 0xffffff);
      setBuildings(tile, state.houses[i] || 0, animate);
    });
    state.players.forEach((p) => {
      tokens[p.id].visible = !p.bankrupt;
      tokens[p.id].position.copy(spot(state, p.id, p.pos));
      tokens[p.id].scale.setScalar(tokenScale);
    });
    const p = state.players[state.turn];
    turnRing.visible = state.phase !== "over";
    turnRing.position.copy(spot(state, p.id, p.pos)).setY(TOP + 0.05);
    turnRing.material.color.setHex(COLORS[p.id]);
  }

  const marker = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, depthWrite: false }));
  marker.visible = false;
  marker.onBeforeRender = () => { marker.material.opacity = 0.4 + 0.25 * Math.sin(performance.now() / 160); };
  scene.add(marker);
  function markLanding(pos) {
    const p = place(pos);
    marker.position.set(p.x, TOP + 0.02, p.z);
    marker.rotation.y = p.rot;
    marker.scale.set(p.corner ? CORNER : 1, 1, CORNER);
    marker.visible = true;
    window.dispatchEvent(new CustomEvent("landed", { detail: pos }));
  }

  async function play(state, brisk) {
    pace = brisk ? BRISK : 1;
    const resized = Game.boardOf(state) !== board;
    if (resized) { buildBoard(Game.boardOf(state)); pickRing.visible = false; }
    const fresh = resized || !shown || state.version < shown.version || state.players.length !== shown.players.length;
    if (fresh) {
      tokens.forEach((t) => scene.remove(t));
      marker.visible = false;
      tokenScale = state.players.length > 4 ? 0.85 : 1.15;
      tokens = state.players.map((p) => { const t = tokenModel(p); scene.add(t); return t; });
      controls.autoRotate = false;
      settle(state, false);
      dice.forEach((d, i) => d.quaternion.copy(faceUp(state.dice[i], i ? 0.3 : -0.2)));
      shown = state;
      return resetCamera();
    }
    const before = shown;
    shown = state;
    // ถ้าสถานะค้างคิวเยอะ (บอทเล่นเร็ว) ข้ามแอนิเมชันเพื่อให้ตามทัน
    if (pending <= 2 && !skipping) {
      const rolled = state.rollSeq !== before.rollSeq;
      const trip = state.walk && state.walk.seq !== before.walk?.seq ? state.walk : { by: before.turn, path: [] };
      if (rolled) {
        marker.visible = false;
        await showRoll(state.dice);
      }
      if (rolled || trip.path.length) markLanding(trip.path.at(-1) ?? state.players[before.turn].pos);
      turnRing.visible = false;
      for (const p of state.players) {
        const from = before.players[p.id].pos, path = trip.by === p.id ? trip.path : [];
        if (from !== p.pos || path.length) await walk(state, p.id, from, path);
      }
      if (rolled && follow && followed === null) await resetCamera(); // ทอยแล้วไม่ได้เดิน
    } else dice.forEach((d, i) => d.quaternion.copy(faceUp(state.dice[i], i)));
    const moved = followed !== null;
    if (pending <= 2 && !skipping) await sinkFloes(state);
    const fallen = CALM || document.hidden ? [] : state.players.filter((p) => p.bankrupt && !before.players[p.id].bankrupt);
    const back = [camera.position.clone(), controls.target.clone()];
    for (const p of fallen) await goBroke(state, p.id);
    settle(state, true);
    followed = null;
    if ((moved || fallen.length) && follow) await resetCamera();
    else if (fallen.length) await moveCamera(back[0], back[1], 450);
  }

  // ---------- บรรยากาศ ----------
  const sight = new THREE.Line3(), nearest = new THREE.Vector3();
  /** ผู้เล่นหมุนกล้องไปหลังต้นไม้ได้ ถ้าต้นไม้บังลูกเต๋าให้จางลง */
  function fadeTree() {
    sight.set(camera.position, diceSpot).closestPointToPoint(trunk, true, nearest);
    const goal = nearest.distanceTo(trunk) < TREE.radius * 1.35 ? 0.22 : 1;
    const opacity = THREE.MathUtils.lerp(tree.materials[0].opacity, goal, 0.12);
    tree.materials.forEach((m) => { m.opacity = opacity; m.depthWrite = opacity > 0.9; });
  }
  function faceCamera(token) {
    if (token === followed || token === dancer) return;
    const turn = IDLE_YAW - token.rotation.y;
    token.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.1;
  }
  let last = performance.now();
  function ambience(now) {
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    snow.fall(seconds, now);
    blink(tree.lights, now);
    blink(rimLights, now);
    if (!CALM) tree.star.rotation.y = Math.sin(now / 1400) * 0.5;
    fadeTree();
    tokens.forEach(faceCamera);
    if (!CALM) tiles.forEach(({ tile, prop, flag }, i) => {
      if (!tile.visible) return;
      if (prop && !prop.busy) prop.idle(now + i * 370);
      flag?.wave(now);
    });
    if (round && !CALM) tiles.forEach(({ tile, crack }, i) => { if (crack?.visible && tile.position.y === TOP / 2) tile.rotation.z = Math.sin(now / 90 + i) * 0.018; });
  }

  // ---------- วาด ----------
  let detail = 1;
  const sharpness = (w, h) => {
    const best = Math.min(window.devicePixelRatio, 2, Math.max(1, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))));
    return Math.max(Math.min(1, best), best * detail);
  };
  const size = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setPixelRatio(sharpness(w, h));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    if (inset.top || inset.bottom) camera.setViewOffset(w, h, 0, (inset.bottom - inset.top) / 2, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", size);
  size();
  camera.position.copy(homePosition());
  controls.target.copy(homeTarget);
  controls.autoRotate = true;

  function warmUp() {
    const samples = new THREE.Group(), changed = [];
    samples.add(...Object.values(PROPS).map((make) => make().item), createFlag(KIT, RED).item, crackMark(),
      mesh(PUFF, puffSnow), mesh(PAPER, PAPERS[0]), mesh(COIN, cash.coin));
    scene.add(samples);
    scene.traverse((o) => {
      changed.push([o, o.visible, o.frustumCulled]);
      o.visible = true; o.frustumCulled = false;
    });
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    changed.forEach(([o, visible, culled]) => { o.visible = visible; o.frustumCulled = culled; });
    scene.remove(samples);
    renderer.clear();
  }
  warmUp();

  let shadowAt = 0, watch = { from: 0, frames: 0 };
  function easeLoad(now) {
    if (now - watch.last > 250 || !watch.from) watch = { from: now, frames: 0 };
    watch.last = now;
    if (++watch.frames < 90) return;
    const slow = (now - watch.from) / watch.frames > SLOW_FRAME_MS;
    watch = { from: now, frames: 0, last: now };
    if (slow && detail > 0.5) { detail -= 0.25; size(); }
  }
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    easeLoad(now);
    if (now - shadowAt > (tweens.size ? SHADOW_MS.moving : SHADOW_MS.still)) { shadowAt = now; renderer.shadowMap.needsUpdate = true; }
    [...tweens].forEach((t) => {
      const p = Math.min(1, (now - t.start) / t.ms);
      if (p === 1) finish(t); else t.fn(p);
    });
    trackCamera();
    controls.update();
    ambience(now);
    renderer.render(scene, camera);
  });

  // กดช่องเพื่อดูโฉนด (แยกจากการลากหมุนกล้อง)
  const ray = new THREE.Raycaster();
  let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(tiles.map((t) => t.tile).filter((t) => t.visible), false)[0];
    if (hit) onPick(hit.object.userData.pos);
  });

  return {
    resetCamera,
    /** พื้นที่ขอบบนล่าง (px) ที่ HUD บังอยู่ กระดานจะอยู่กลางส่วนที่เหลือ */
    setInsets(top, bottom) {
      if (inset.top === top && inset.bottom === bottom) return;
      inset = { top, bottom };
      size();
      if (follow && !followed) resetCamera();
    },
    skipScenes(on) { skipping = on; },
    select(pos) {
      pickRing.visible = pos !== null;
      if (pos !== null) pickRing.position.set(place(pos).x, TOP + 0.03, place(pos).z);
    },
    celebrate(state) {
      queue = queue.then(() => celebrate(state)).catch((e) => console.error("ฉากผู้ชนะผิดพลาด", e));
      return queue;
    },
    /** คืน promise ที่จบเมื่อฉากแสดงถึง state นี้แล้ว · brisk เล่นฉากเร็วแบบตาบอท · lead คือสิ่งที่ต้องแสดงจบก่อนเริ่มฉาก */
    update(state, brisk, lead) {
      pending += 1;
      queue = queue.then(lead).then(() => play(state, brisk)).catch((e) => console.error("ฉาก 3D ผิดพลาด", e)).then(() => { pending -= 1; });
      return queue;
    },
  };
}

window.Scene3D = { create };
export { THREE, TOKENS, IDLE_YAW, RED, GREEN, WOOD, COAL, SIDES, painted, mesh, box, cyl, ball, pill, cone, torus, tube, extrude, sculpt, starGeometry, pineLayers, gift, house, hotel, trophy, die };
