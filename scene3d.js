/* ฉาก 3D: กระดาน โมเดล แอนิเมชัน กล้อง · อ่าน state อย่างเดียว ไม่แก้กติกา */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const Game = window.Game;
const COLORS = [0xff5a3c, 0x2f9bff, 0x21c07a, 0xb15cff];
const CORNER = 1.6, HALF = CORNER + 4.5, TOP = 0.24;
const ICONS = { go: "➜", station: "🚉", utility: "💡", chance: "❓", fund: "🎁", tax: "💸", jail: "⛓", park: "🅿", gotojail: "👮" };
const FONT = '"Noto Sans Thai", "Sukhumvit Set", system-ui, sans-serif';

// ---------- ตำแหน่งช่อง ----------
function place(i) {
  const side = Math.floor(i / 10), k = i % 10, d = HALF - CORNER / 2;
  const along = k === 0 ? d : 4.5 - (k - 0.5);
  const [x, z] = [[along, d], [-d, along], [-along, -d], [d, -along]][side];
  return { x, z, rot: [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], corner: k === 0 };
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
function tileTexture(t, corner) {
  return canvasTexture(corner ? 416 : 256, 416, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#fffdf6"); bg.addColorStop(1, "#e9e3d2");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#2a3b4d"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#15202b";
    if (t.type === "street") {
      ctx.fillStyle = Game.GROUPS[t.group].color; ctx.fillRect(6, 6, w - 12, 96);
      ctx.fillStyle = "#15202b";
    } else {
      ctx.font = `110px ${FONT}`; ctx.fillText(ICONS[t.type], w / 2, corner ? 150 : 110);
    }
    fitText(ctx, t.name, w / 2, 250, w - 24, 46);
    const value = t.price || t.amount;
    if (value) fitText(ctx, "฿" + value, w / 2, 355, w - 24, 52, 800);
  });
}

// ---------- โมเดล ----------
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
const cyl = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 24);
const ball = (r) => new THREE.SphereGeometry(r, 20, 14);

function tokenModel(id) {
  const g = new THREE.Group();
  const main = mat(COLORS[id], { metalness: 0.55, roughness: 0.28 });
  const dark = mat(0x1b222c), light = mat(0xf2f4f8, { metalness: 0.4 });
  if (id === 0) { // รถ
    g.add(mesh(box(0.62, 0.16, 0.34, 0.07), main, 0, 0.17), mesh(box(0.32, 0.16, 0.3, 0.07), light, -0.04, 0.3));
    [-0.2, 0.2].forEach((x) => [-0.18, 0.18].forEach((z) => {
      const w = mesh(cyl(0.09, 0.09, 0.07), dark, x, 0.09, z); w.rotation.x = Math.PI / 2; g.add(w);
    }));
  } else if (id === 1) { // หมวกทรงสูง
    g.add(mesh(cyl(0.3, 0.3, 0.05), main, 0, 0.03), mesh(cyl(0.2, 0.18, 0.4), main, 0, 0.25),
      mesh(cyl(0.192, 0.19, 0.08), light, 0, 0.11));
  } else if (id === 2) { // เรือใบ
    const hull = mesh(cyl(0.3, 0.17, 0.18), main, 0, 0.11); hull.scale.z = 0.55;
    const sail = mesh(new THREE.ConeGeometry(0.2, 0.42, 3), light, 0.04, 0.48); sail.scale.z = 0.15;
    g.add(hull, mesh(cyl(0.018, 0.018, 0.55), dark, -0.06, 0.45), sail);
  } else { // สุนัข
    g.add(mesh(box(0.4, 0.2, 0.22, 0.09), main, -0.03, 0.24), mesh(box(0.2, 0.2, 0.2, 0.08), main, 0.2, 0.42),
      mesh(box(0.13, 0.09, 0.12), light, 0.32, 0.39), mesh(ball(0.03), dark, 0.39, 0.41));
    [-0.08, 0.08].forEach((z) => g.add(mesh(box(0.06, 0.13, 0.05), dark, 0.16, 0.55, z)));
    [-0.16, 0.1].forEach((x) => [-0.07, 0.07].forEach((z) => g.add(mesh(cyl(0.04, 0.04, 0.16), main, x, 0.08, z))));
    const tail = mesh(cyl(0.025, 0.04, 0.22), main, -0.27, 0.38); tail.rotation.z = 0.8; g.add(tail);
  }
  g.scale.setScalar(1.15);
  return g;
}

function house() {
  const g = new THREE.Group();
  const roof = mesh(new THREE.ConeGeometry(0.14, 0.12, 4), mat(0x14764a), 0, 0.2);
  roof.rotation.y = Math.PI / 4;
  g.add(mesh(box(0.17, 0.14, 0.2), mat(0x35d07f), 0, 0.07), roof);
  return g;
}
function hotel() {
  const g = new THREE.Group();
  g.add(mesh(box(0.56, 0.36, 0.26), mat(0xe63950), 0, 0.18), mesh(box(0.62, 0.06, 0.3), mat(0x8d1c2c), 0, 0.39),
    mesh(box(0.2, 0.14, 0.18), mat(0xffd36b), 0, 0.49));
  const glass = mat(0xfff2b0, { emissive: 0xffd35a, emissiveIntensity: 0.7 });
  [-0.18, -0.06, 0.06, 0.18].forEach((x) => [0.11, 0.25].forEach((y) =>
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.07, 0.275), glass, x, y))));
  return g;
}

// ลำดับหน้าของกล่อง: +x -x +y -y +z -z
const FACES = [3, 4, 1, 6, 2, 5];
const UPRIGHT = { 1: [0, 0], 6: [Math.PI, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0] };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function die() {
  const materials = FACES.map((n) => mat(0xffffff, { roughness: 0.25, map: canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#fbfbff"; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = n === 1 ? "#e0324b" : "#1a2433";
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

// ---------- ฉาก ----------
function create(container, onPick) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, minDistance: 5, maxDistance: 45, maxPolarAngle: Math.PI * 0.46, autoRotateSpeed: 0.6 });

  scene.add(new THREE.AmbientLight(0xbfd4ff, 0.9), new THREE.HemisphereLight(0xffffff, 0x223044, 0.5));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(7, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
  scene.add(sun);

  // โต๊ะ ฐานกระดาน และลานกลาง
  scene.add(mesh(cyl(13, 13.4, 0.6), mat(0x15233b, { roughness: 0.8 }), 0, -0.55));
  scene.add(mesh(box(HALF * 2 + 0.5, 0.25, HALF * 2 + 0.5, 0.1), mat(0x0e3f3a, { metalness: 0.4 }), 0, -0.12));
  const centerTex = canvasTexture(1024, 1024, (ctx) => {
    const g = ctx.createRadialGradient(512, 512, 60, 512, 512, 720);
    g.addColorStop(0, "#1f7a68"); g.addColorStop(1, "#0d3b39");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = "#d9b45a"; ctx.lineWidth = 8;
    [40, 64].forEach((m) => ctx.strokeRect(m, m, 1024 - 2 * m, 1024 - 2 * m));
    ctx.textAlign = "center"; ctx.fillStyle = "#f6d88a";
    ctx.font = `800 110px ${FONT}`; ctx.fillText("เมืองมั่งคั่ง", 512, 250);
    ctx.font = `600 40px ${FONT}`; ctx.fillText("MUANG MANG KHANG", 512, 320);
  });
  const plate = mesh(new THREE.PlaneGeometry(9, 9), mat(0xffffff, { map: centerTex, roughness: 0.7 }), 0, 0.02);
  plate.rotation.x = -Math.PI / 2;
  plate.castShadow = false;
  scene.add(plate);

  // ช่อง 40 ช่อง
  const side = mat(0xc9bfa4);
  const tiles = Game.BOARD.map((t, i) => {
    const p = place(i);
    const top = mat(0xffffff, { map: tileTexture(t, p.corner), roughness: 0.65, metalness: 0 });
    const tile = mesh(new THREE.BoxGeometry(p.corner ? CORNER - 0.04 : 0.96, TOP, CORNER - 0.04),
      [side, side, top, side, side, side], p.x, TOP / 2, p.z);
    tile.rotation.y = p.rot;
    tile.userData.pos = i;
    const owner = mesh(box(p.corner ? 1 : 0.8, 0.1, 0.16), mat(0xffffff, { metalness: 0.4 }), 0, TOP / 2 + 0.04, CORNER / 2 + 0.1);
    owner.visible = false;
    const buildings = new THREE.Group();
    buildings.position.set(0, TOP / 2, -0.59);
    tile.add(owner, buildings);
    scene.add(tile);
    return { tile, top, owner, buildings, level: 0 };
  });

  const ring = (color) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 40), new THREE.MeshBasicMaterial({ color }));
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const turnRing = ring(0xffd35a), pickRing = ring(0x7ee8ff);
  const dice = [die(), die()];
  dice.forEach((d, i) => { d.position.set(i ? 0.7 : -0.7, 0.4, 1.2); scene.add(d); });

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
  let follow = true, followed = null;
  const homeTarget = new THREE.Vector3(0, 0, 1.3);
  const homePosition = () => {
    const k = Math.max(1, 1.45 / camera.aspect);
    return new THREE.Vector3(0, 12.4 * k, 10.6 * k).add(homeTarget);
  };
  controls.addEventListener("start", () => { follow = false; controls.autoRotate = false; });
  function resetCamera() {
    follow = true;
    const from = camera.position.clone(), look = controls.target.clone(), to = homePosition();
    return tween(600, (p) => {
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
  let tokens = [], shown = null, queue = Promise.resolve(), pending = 0;
  function spot(state, id, pos) {
    const p = place(pos);
    const here = state.players.filter((q) => !q.bankrupt && q.pos === pos).map((q) => q.id);
    const n = Math.max(0, here.indexOf(id));
    const dx = here.length > 1 ? (n % 2 ? 0.23 : -0.23) : 0;
    const dz = (here.length > 2 ? (n > 1 ? 0.3 : -0.22) : 0) + 0.12;
    return new THREE.Vector3(dx, TOP, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rot).add(new THREE.Vector3(p.x, 0, p.z));
  }
  function hop(token, to, ms, height) {
    const from = token.position.clone();
    const dir = to.clone().sub(from);
    if (dir.lengthSq() > 0.05) token.rotation.y = Math.atan2(-dir.z, dir.x);
    return tween(ms, (p) => {
      token.position.lerpVectors(from, to, p);
      token.position.y += Math.sin(Math.PI * p) * height;
      const squash = p > 0.8 ? Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.18 : 0;
      token.scale.set(1.15 + squash, 1.15 - squash, 1.15 + squash);
    });
  }
  async function walk(state, id, from, to) {
    const token = tokens[id], forward = (to - from + 40) % 40;
    const jailed = state.players[id].inJail && to === 10;
    followed = token;
    if (jailed) return hop(token, spot(state, id, to), 800, 3);
    const back = forward === 37;
    const steps = back ? 3 : forward, ms = steps > 14 ? 110 : 230;
    for (let n = 1; n <= steps; n++) {
      const pos = (from + (back ? -n : n) + 40) % 40;
      await hop(token, spot(state, id, pos), ms, 0.55);
    }
  }
  function rollDice(values) {
    return Promise.all(dice.map((d, i) => {
      const end = new THREE.Vector3((i ? 0.75 : -0.75) + Math.random() * 0.4 - 0.2, 0.4, 1 + Math.random() * 0.9);
      const start = new THREE.Vector3(end.x + 3.5, 3.5, end.z - 2.5);
      const final = faceUp(values[i], Math.random() * Math.PI * 2);
      const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const spin = new THREE.Quaternion();
      return tween(1300, (p) => {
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
    const items = level === 5 ? [hotel()] : Array.from({ length: level }, (_, i) => {
      const h = house(); h.position.x = (i - (level - 1) / 2) * 0.22; return h;
    });
    items.forEach((m) => tile.buildings.add(m));
    const fresh = items[items.length - 1];
    if (animate && grew && fresh) tween(900, (p) => fresh.scale.setScalar(Math.max(0.01, elastic(p))));
  }

  function settle(state, animate) {
    tiles.forEach((tile, i) => {
      const o = state.owner[i];
      tile.owner.visible = o !== undefined;
      if (o !== undefined) tile.owner.material.color.setHex(COLORS[o]);
      tile.top.color.setHex(state.mortgaged[i] ? 0x777777 : 0xffffff);
      setBuildings(tile, state.houses[i] || 0, animate);
    });
    state.players.forEach((p) => {
      tokens[p.id].visible = !p.bankrupt;
      tokens[p.id].position.copy(spot(state, p.id, p.pos));
      tokens[p.id].scale.setScalar(1.15);
    });
    const p = state.players[state.turn];
    turnRing.visible = state.phase !== "over";
    turnRing.position.copy(spot(state, p.id, p.pos)).setY(TOP + 0.05);
    turnRing.material.color.setHex(COLORS[p.id]);
  }

  async function play(state) {
    const fresh = !shown || state.version < shown.version || state.players.length !== shown.players.length;
    if (fresh) {
      tokens.forEach((t) => scene.remove(t));
      tokens = state.players.map((p) => { const t = tokenModel(p.id); scene.add(t); return t; });
      controls.autoRotate = false;
      settle(state, false);
      dice.forEach((d, i) => d.quaternion.copy(faceUp(state.dice[i], i ? 0.3 : -0.2)));
      shown = state;
      return resetCamera();
    }
    const before = shown;
    shown = state;
    // ถ้าสถานะค้างคิวเยอะ (บอทเล่นเร็ว) ข้ามแอนิเมชันเพื่อให้ตามทัน
    if (pending <= 2) {
      if (state.rollSeq !== before.rollSeq) await rollDice(state.dice);
      turnRing.visible = false;
      for (const p of state.players) {
        const from = before.players[p.id].pos;
        if (!p.bankrupt && from !== p.pos) await walk(state, p.id, from, p.pos);
      }
    } else dice.forEach((d, i) => d.quaternion.copy(faceUp(state.dice[i], i)));
    const moved = followed !== null;
    settle(state, true);
    followed = null;
    if (moved && follow) await resetCamera();
  }

  // ---------- วาด ----------
  const size = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", size);
  size();
  camera.position.copy(homePosition());
  controls.target.copy(homeTarget);
  controls.autoRotate = true;

  renderer.setAnimationLoop(() => {
    const now = performance.now();
    [...tweens].forEach((t) => {
      const p = Math.min(1, (now - t.start) / t.ms);
      if (p === 1) finish(t); else t.fn(p);
    });
    trackCamera();
    controls.update();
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
    const hit = ray.intersectObjects(tiles.map((t) => t.tile), false)[0];
    if (hit) onPick(hit.object.userData.pos);
  });

  return {
    resetCamera,
    select(pos) {
      pickRing.visible = pos !== null;
      if (pos !== null) pickRing.position.set(place(pos).x, TOP + 0.03, place(pos).z);
    },
    /** คืน promise ที่จบเมื่อฉากแสดงถึง state นี้แล้ว */
    update(state) {
      pending += 1;
      queue = queue.then(() => play(state)).catch((e) => console.error("ฉาก 3D ผิดพลาด", e)).then(() => { pending -= 1; });
      return queue;
    },
  };
}

window.Scene3D = { create };
