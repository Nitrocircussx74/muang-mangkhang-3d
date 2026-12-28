const H = Math.PI / 2, GOLD = 0xffb81f, STEEL = 0x9aa8bd, SNOW = 0xf6faff, SUN = 0xffcf3f, FROST = 0xdfe8f7;
const bump = (p) => Math.sin(Math.PI * p);

/**
 * คืน type ของช่อง → ฟังก์ชันสร้างของ { item, yaw, idle(now), land(p, now), confetti }
 * idle ต้องตั้งทุกค่าที่ land แตะกลับที่เดิม · land รับ p 0–1 และจบที่ท่าพัก
 */
export function createProps(kit) {
  const { THREE, RED, GREEN, WOOD, COAL, SIDES, painted, glow, mat, once, mesh, box, cyl, ball, pill, cone, torus, tube, extrude, sculpt, starGeometry, pineLayers, house, santa } = kit;
  const solid = (key, parts) => mesh(once("prop-" + key, () => sculpt(parts())), painted);
  const group = (...items) => { const g = new THREE.Group(); g.add(...items); return g; };
  const at = (item, x, y, z, yaw = 0, k = 1) => { item.position.set(x, y, z); item.rotation.y = yaw; item.scale.setScalar(k); return item; };

  function drift({ n, color, size, from: [x, y, z], travel, sway = 0.05, period = 2400, opacity = 0.75, spread = 0 }) {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity, depthWrite: false });
    const cloud = new THREE.InstancedMesh(once("prop-dot", () => new THREE.SphereGeometry(1, 8, 6)), paint, n);
    cloud.frustumCulled = false;
    const place = new THREE.Matrix4();
    let clock = 0, last = 0;
    const flow = (now, speed = 1, big = 1) => {
      clock += Math.min(100, now - last) * speed;
      last = now;
      for (let i = 0; i < n; i++) {
        const p = (clock / period + i / n) % 1, k = size * big * bump(0.12 + p * 0.86) * (travel > 0 ? 0.6 + p : 1);
        place.makeScale(k, k, k).setPosition(x + Math.sin(i * 2.4) * spread + Math.sin(clock / 500 + i * 2) * sway * p, y + travel * p * big, z + Math.cos(i * 2.4) * spread);
        cloud.setMatrixAt(i, place);
      }
      cloud.instanceMatrix.needsUpdate = true;
    };
    return { cloud, flow };
  }

  return {
    station() {
      const loco = solid("loco", () => [
        [box(0.86, 0.08, 0.3), COAL, [0, 0.17, 0]], [cyl(0.15, 0.15, 0.48), RED, [0.13, 0.36, 0], [0, 0, H]], [cyl(0.155, 0.155, 0.05), GOLD, [0.2, 0.36, 0], [0, 0, H]],
        [cyl(0.12, 0.12, 0.03), GOLD, [0.38, 0.36, 0], [0, 0, H]], [box(0.28, 0.42, 0.34), GREEN, [-0.26, 0.42, 0]], [box(0.15, 0.15, 0.36, 0.01), 0xffe9a8, [-0.26, 0.48, 0]],
        [box(0.36, 0.05, 0.42), 0xffffff, [-0.26, 0.65, 0]], [cyl(0.075, 0.045, 0.2), COAL, [0.26, 0.58, 0]],
        ...SIDES.flatMap((s) => [-0.28, 0.02, 0.28].map((x) => [cyl(0.12, 0.12, 0.05), GOLD, [x, 0.12, 0.18 * s], [H, 0, 0]])),
        [extrude([[0, 0], [0.16, 0], [0, 0.18]], 0.28), RED, [0.42, 0.06, 0]],
      ]);
      const smoke = drift({ n: 4, color: FROST, size: 0.09, from: [0.26, 0.72, 0], travel: 0.6, sway: 0.12 });
      return {
        item: group(loco, smoke.cloud), yaw: 0.35,
        idle(now) { loco.position.set(0, Math.abs(Math.sin(now / 160)) * 0.012, 0); loco.rotation.z = 0; smoke.flow(now); },
        land(p, now) { loco.position.x = Math.sin(p * Math.PI * 2) * 0.22; loco.rotation.z = Math.sin(p * 40) * 0.05 * (1 - p); smoke.flow(now, 2.5, 1 + bump(p) * 0.9); },
      };
    },
    utility() {
      const paint = mat(SUN, { emissive: 0xffa51f, emissiveIntensity: 0.8 });
      const lamp = group(mesh(ball(0.3), paint, 0, 0.62, 0), solid("lamp", () => [[cone(0.25, 0.34, 24), SUN, [0, 0.34, 0], [Math.PI, 0, 0]],
        ...[0.24, 0.17, 0.1].map((y) => [torus(0.13, 0.04), STEEL, [0, y, 0], [H, 0, 0]]), [cyl(0.14, 0.16, 0.1), COAL, [0, 0.05, 0]]]));
      return {
        item: group(lamp), yaw: 0,
        idle(now) { paint.emissiveIntensity = 0.75 + Math.sin(now / 500) * 0.45; lamp.scale.setScalar(1); },
        land(p) { paint.emissiveIntensity = 1.4 + Math.sin(p * Math.PI * 8) * 1.2; lamp.scale.setScalar(1 + bump(p) * 0.25); },
      };
    },
    chance() {
      const bottom = solid("giftBox", () => [[box(0.62, 0.4, 0.62, 0.02), RED, [0, 0.2, 0]], [box(0.13, 0.41, 0.64, 0.01), GOLD, [0, 0.2, 0]], [box(0.64, 0.41, 0.13, 0.01), GOLD, [0, 0.2, 0]]]);
      const lid = solid("giftLid", () => [[box(0.7, 0.13, 0.7, 0.02), 0xdd3a4e, [0, 0, 0]], [box(0.14, 0.14, 0.715, 0.01), GOLD, [0, 0, 0]], [box(0.715, 0.14, 0.14, 0.01), GOLD, [0, 0, 0]],
        ...SIDES.map((s) => [torus(0.1, 0.032), GOLD, [0.11 * s, 0.13, 0]])]);
      const star = new THREE.Mesh(once("prop-star", () => starGeometry(0.2, 0.07)), glow);
      return {
        item: group(bottom, lid, star), yaw: 0.5, confetti: true,
        idle(now) {
          const knock = Math.max(0, Math.sin(now / 900)) ** 12;
          lid.position.y = 0.44 + knock * 0.07;
          lid.rotation.z = Math.sin(now / 45) * 0.06 * knock;
          star.visible = false;
        },
        land(p, now) {
          lid.position.y = 0.44 + bump(p) * 0.95;
          lid.rotation.z = p * Math.PI * 2;
          star.visible = p < 0.97;
          star.position.y = 0.25 + bump(p) * 0.55;
          star.rotation.y = now / 130;
        },
      };
    },
    fund() {
      const sock = solid("sock", () => [[pill(0.15, 0.36), RED, [-0.06, -0.28, 0]], [pill(0.14, 0.2), RED, [0.11, -0.5, 0], [0, 0, H - 0.2]], [ball(0.145), GREEN, [0.25, -0.52, 0]], [ball(0.142), GREEN, [-0.08, -0.5, 0]],
        [cyl(0.2, 0.2, 0.15), 0xffffff, [-0.06, -0.02, 0]]]);
      sock.position.y = 0.84;
      const rack = solid("rack", () => [...SIDES.flatMap((s) => [[cyl(0.03, 0.035, 0.95), WOOD, [0.4 * s, 0.47, -0.05]], [ball(0.055), SNOW, [0.4 * s, 0.96, -0.05]]]), [cyl(0.028, 0.028, 0.86), WOOD, [0, 0.93, -0.05], [0, 0, H]]]);
      return {
        item: group(rack, sock), yaw: 0.1, confetti: true,
        idle(now) { sock.rotation.z = Math.sin(now / 700) * 0.09; },
        land(p) { sock.rotation.z = Math.sin(p * 22) * 0.7 * (1 - p); },
      };
    },
    tax() {
      const logs = solid("campfire", () => [...[[-0.1, 0.15, 0.5], [0.1, 0.15, -0.5], [0, 0.24, H]].map(([x, y, yaw]) => [cyl(0.09, 0.09, 0.74), 0x8a5a34, [x, y, 0], [H, 0, yaw]]),
        ...Array.from({ length: 8 }, (_, i) => [ball(0.09), STEEL, [Math.cos(i * 0.785) * 0.4, 0.05, Math.sin(i * 0.785) * 0.4]])]);
      const flames = [[0.2, 0.62, 0xff5a1f], [0.13, 0.42, SUN]].map(([r, h, color]) => {
        const m = new THREE.Mesh(once("prop-flame" + h, () => cone(r, h, 9).translate(0, h / 2, 0)), once("prop-flamePaint" + h, () => new THREE.MeshBasicMaterial({ color })));
        m.position.y = 0.2;
        return m;
      });
      const sparks = drift({ n: 5, color: 0xffb04a, size: 0.028, from: [0, 0.5, 0], travel: 0.7, spread: 0.12, period: 1500, opacity: 1 });
      const burn = (now, k) => flames.forEach((m, i) => { m.scale.set(k, k * (1 + Math.sin(now / 90 + i * 2) * 0.16), k); m.rotation.set(0, now / 260, Math.sin(now / 150 + i) * 0.1); });
      return {
        item: group(logs, ...flames, sparks.cloud), yaw: 0,
        idle(now) { burn(now, 1); sparks.flow(now); },
        land(p, now) { burn(now, 1 + bump(p) * 0.9); sparks.flow(now, 2, 1.5); },
      };
    },
    go() {
      const host = santa(), home = at(house(), 0.36, 0, -0.12, 0.2, 3.4), smoke = drift({ n: 3, color: FROST, size: 0.07, from: [0.5, 0.95, -0.28], travel: 0.6 });
      at(host, -0.32, 0, 0.1, 0.3 - H, 1.05);
      return {
        item: group(home, host, smoke.cloud), yaw: 0, confetti: true,
        idle(now) { host.position.y = 0; host.userData.stride(now / 330, 0.25); smoke.flow(now); },
        land(p, now) { host.position.y = Math.abs(Math.sin(p * 9)) * 0.25 * (1 - p); host.userData.stride(now / 90, 1); smoke.flow(now); },
      };
    },
    jail() {
      const cloud = solid("cloud", () => [[ball(0.24), 0xa9c3e6, [-0.3, 0, 0]], [ball(0.32), 0xc3d7f2, [0.02, 0.1, 0]], [ball(0.24), 0xa9c3e6, [0.33, 0, 0]], [pill(0.17, 0.5), 0x9ab7de, [0.02, -0.08, 0], [0, 0, H]]]);
      const pile = solid("pile", () => [[ball(0.5), SNOW, [0, 0, 0], [0, 0, 0], [1, 0.18, 0.6]]]);
      const flakes = drift({ n: 12, color: 0xffffff, size: 0.035, from: [0, 0.72, 0], travel: -0.72, spread: 0.34, period: 1700, opacity: 1 });
      return {
        item: group(cloud, pile, flakes.cloud), yaw: 0,
        idle(now) { cloud.position.set(Math.sin(now / 1300) * 0.06, 0.88 + Math.sin(now / 800) * 0.03, 0); flakes.flow(now); },
        land(p, now) { cloud.position.x = Math.sin(p * 45) * 0.08 * (1 - p); flakes.flow(now, 3); },
      };
    },
    park() {
      const cup = solid("cup", () => [[cyl(0.3, 0.26, 0.5), RED, [0, 0.25, 0]], [cyl(0.262, 0.262, 0.02), 0x5a321c, [0, 0.5, 0]], [torus(0.285, 0.03), 0xffffff, [0, 0.5, 0], [H, 0, 0]],
        [torus(0.15, 0.045), RED, [0.34, 0.26, 0]], [torus(0.285, 0.03), 0xffffff, [0, 0.2, 0], [H, 0, 0]]]);
      const sweets = [[-0.09, 0.05], [0.1, -0.05], [0.02, 0.13]].map(([x, z]) => at(solid("sweet", () => [[box(0.12, 0.1, 0.12), 0xffffff]]), x, 0.54, z));
      const steam = drift({ n: 5, color: 0xffffff, size: 0.06, from: [0, 0.6, 0], travel: 0.65, spread: 0.1, sway: 0.16, opacity: 0.5 });
      return {
        item: group(cup, ...sweets, steam.cloud), yaw: -0.25,
        idle(now) { cup.rotation.z = 0; sweets.forEach((m, i) => { m.position.y = 0.53 + Math.sin(now / 420 + i * 2) * 0.016; m.rotation.y = now / 2600 + i; }); steam.flow(now); },
        land(p, now) { cup.rotation.z = Math.sin(p * 20) * 0.13 * (1 - p); sweets.forEach((m, i) => { m.position.y = 0.54 + Math.abs(Math.sin(p * 7 + i)) * 0.35 * (1 - p); }); steam.flow(now, 2, 1.4); },
      };
    },
    gotojail() {
      const rings = [[0.4, 0.95], [0.34, 0.77], [0.27, 0.6], [0.2, 0.44], [0.14, 0.29], [0.08, 0.15]].map(([r, y], i) => at(solid("ring" + i, () => [
        [torus(r, 0.075 - i * 0.006), i % 2 ? 0x6fa9e0 : 0xa7cdf2, [0, 0, 0], [H + 0.16, 0, 0]], [ball(0.05), 0xffffff, [r + 0.07, 0, 0]]]), 0, y, 0));
      const whirl = (now, wide) => rings.forEach((m, i) => {
        m.rotation.y = now / (130 + i * 14);
        m.position.x = Math.sin(now / 420 + i * 0.7) * 0.05 * wide;
        m.position.z = Math.cos(now / 420 + i * 0.7) * 0.05 * wide;
        m.scale.setScalar(0.9 + wide * 0.1);
      });
      return { item: group(...rings), yaw: 0, idle(now) { whirl(now, 1); }, land(p, now) { whirl(now, 1 + bump(p) * 3); } };
    },
    fork() {
      const arrow = (key, y, dir, color) => at(solid(key, () => [[extrude([[-0.3, 0], [0.3, 0], [0.46, 0.12], [0.3, 0.24], [-0.3, 0.24]].map(([x, h]) => [x * dir, h - 0.12]), 0.07), color, [0, 0, 0.06]]]), 0, y, 0);
      const post = solid("post", () => [[cyl(0.05, 0.06, 1), WOOD, [0, 0.5, 0]], [ball(0.24), 0xffffff, [0, 0, 0], [0, 0, 0], [1.3, 0.45, 1]], [cone(0.09, 0.1, 12), 0xffffff, [0, 1.04, 0]]]);
      const arrows = [arrow("arrowRight", 0.8, 1, GREEN), arrow("arrowLeft", 0.5, -1, RED)];
      return {
        item: group(post, ...arrows), yaw: 0.25,
        idle(now) { arrows.forEach((m, i) => { m.rotation.set(0, 0, Math.sin(now / 600 + i * 2) * 0.06); }); },
        land(p) { arrows.forEach((m, i) => { m.rotation.y = p * Math.PI * 2 * (i ? -1 : 1); }); },
      };
    },
    exit() {
      const gate = solid("gate", () => [...SIDES.flatMap((s) => [[cyl(0.07, 0.08, 0.72), WOOD, [0.36 * s, 0.36, 0]], [torus(0.09, 0.03), GREEN, [0.36 * s, 0.5, 0.08]], [ball(0.03), RED, [0.36 * s, 0.41, 0.1]], [ball(0.13), 0xffffff, [0.4 * s, 0, 0.05], [0, 0, 0], [1.2, 0.5, 1]]]),
        [torus(0.36, 0.06, Math.PI), 0x8a5a34, [0, 0.72, 0]], [torus(0.36, 0.04, Math.PI), 0xffffff, [0, 0.77, 0]]]);
      const star = new THREE.Mesh(once("prop-gateStar", () => starGeometry(0.13, 0.06)), glow);
      return {
        item: group(gate, star), yaw: 0.2,
        idle(now) { star.position.y = 1.2; star.scale.setScalar(1); star.rotation.y = Math.sin(now / 700) * 0.6; },
        land(p, now) { star.position.y = 1.2 + bump(p) * 0.3; star.scale.setScalar(1 + bump(p) * 0.8); star.rotation.y = now / 120; },
      };
    },
    wolf() {
      const FUR = 0x7f8ba0, head = solid("wolf", () => [
        [ball(0.34), FUR, [0, 0, 0], [0, 0, 0], [1.05, 0.95, 0.9]], [ball(0.2), 0xe8eef7, [0, -0.12, 0.24], [0, 0, 0], [1, 0.75, 1.3]], [ball(0.065), COAL, [0, -0.05, 0.5]],
        ...SIDES.flatMap((s) => [[cone(0.12, 0.3, 4), FUR, [0.21 * s, 0.38, 0], [0, 0, -0.15 * s]], [cone(0.07, 0.19, 4), 0xf0a9b4, [0.21 * s, 0.36, 0.05], [0, 0, -0.15 * s]],
          [ball(0.055), SUN, [0.14 * s, 0.09, 0.27]], [ball(0.028), COAL, [0.14 * s, 0.09, 0.32]], [cone(0.17, 0.3, 5), 0x9aa6ba, [0.32 * s, -0.15, 0], [0, 0, s * 2.3]], [cone(0.026, 0.08, 8), 0xffffff, [0.06 * s, -0.24, 0.42], [Math.PI, 0, 0]]])]);
      const drifted = solid("wolfSnow", () => [[ball(0.45), SNOW, [0, 0, 0], [0, 0, 0], [1, 0.3, 0.75]]]);
      return {
        item: group(head, drifted), yaw: 0.2,
        idle(now) { head.position.set(0, 0.42 + Math.sin(now / 900) * 0.03, 0); head.rotation.set(0, Math.sin(now / 1500) * 0.35, 0); },
        land(p) { head.position.y = 0.42 + bump(p) * 0.3; head.rotation.x = -bump(p) * 0.9; },
      };
    },
    chest() {
      const base = solid("chest", () => [[box(0.8, 0.36, 0.5), 0x8a4f25, [0, 0.18, 0]], ...[-0.32, 0.32].map((x) => [box(0.09, 0.38, 0.53, 0.01), GOLD, [x, 0.18, 0]]), [box(0.15, 0.17, 0.05), GOLD, [0, 0.27, 0.26]],
        [ball(0.32), GOLD, [0, 0.33, 0], [0, 0, 0], [1.1, 0.4, 0.68]]]);
      const lid = solid("chestLid", () => [[box(0.82, 0.16, 0.52), 0xa0602f, [0, 0.08, 0.26]], ...[-0.32, 0.32].map((x) => [box(0.09, 0.18, 0.54, 0.01), GOLD, [x, 0.08, 0.26]])]);
      lid.position.set(0, 0.36, -0.26);
      return {
        item: group(base, lid), yaw: 0.3, confetti: true,
        idle(now) { lid.rotation.x = -0.35 - Math.sin(now / 900) * 0.12; },
        land(p) { lid.rotation.x = -0.35 - bump(p) * 1.5; },
      };
    },
    ice() {
      const cube = mesh(box(0.62, 0.62, 0.62, 0.08), once("prop-icePaint", () => mat(0xa9dcff, { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8 })), 0, 0.31, 0);
      const heart = solid("iceHeart", () => [[box(0.4, 0.4, 0.4, 0.05), 0xe8f6ff, [0, 0.31, 0]], [box(0.46, 0.02, 0.46, 0.01), 0xffffff, [0, 0.63, 0]]]);
      const block = group(cube, heart);
      return {
        item: group(block), yaw: 0.5,
        idle(now) { block.position.x = 0; block.rotation.y = Math.sin(now / 1400) * 0.15; },
        land(p) { block.position.x = Math.sin(p * Math.PI * 2) * 0.2; block.rotation.y = p * Math.PI * 2; },
      };
    },
    lost() {
      const trees = [[-0.22, 0, 0.75], [0.22, -0.08, 0.9]].map(([x, z, k]) => at(solid("pine", () => [[cyl(0.07, 0.09, 0.25), WOOD, [0, 0.12, 0]], ...pineLayers(0.36, 0.95, 3)]), x, 0, z, 0, k));
      return {
        item: group(...trees), yaw: 0,
        idle(now) { trees.forEach((m, i) => { m.rotation.z = Math.sin(now / 900 + i * 2) * 0.05; }); },
        land(p) { trees.forEach((m, i) => { m.rotation.z = Math.sin(p * 24 + i) * 0.28 * (1 - p); }); },
      };
    },
  };
}

export function createFlag({ THREE, once, mesh, painted, mat, sculpt, cyl, ball }, color) {
  const cloth = new THREE.PlaneGeometry(0.28, 0.18, 8, 1).translate(0.14, 0, 0), spots = cloth.attributes.position;
  const sheet = mesh(cloth, mat(color, { side: THREE.DoubleSide, roughness: 0.8, metalness: 0 }), 0.012, 0.47, 0);
  const pole = mesh(once("flagPole", () => sculpt([[cyl(0.015, 0.018, 0.58), 0xe8eef7, [0, 0.29, 0]], [ball(0.03), GOLD, [0, 0.59, 0]]])), painted);
  const item = new THREE.Group();
  item.add(pole, sheet);
  return {
    item, color,
    wave(now) {
      for (let i = 0; i < spots.count; i++) spots.setZ(i, Math.sin(now / 170 - spots.getX(i) * 18) * spots.getX(i) * 0.18);
      spots.needsUpdate = true;
    },
    dispose() { cloth.dispose(); sheet.material.dispose(); },
  };
}
