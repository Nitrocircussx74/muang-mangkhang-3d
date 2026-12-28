const test = require("node:test");
const assert = require("node:assert/strict");
const Game = require("./game-logic.js");
const BotHard = require("./bot-hard.js");

const SAFE = ["go", "jail"];
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const dice = (...faces) => () => (faces.shift() - 1) / 6 + 0.01;
const lake = (set, names = ["a", "b", "c"]) => {
  const s = Game.createGame(names, { size: "lake" }, () => 0.5);
  set?.(s);
  return s;
};
const board = Game.boardOf(lake());
const streets = (group) => board.map((t, i) => (t.group === group ? i : -1)).filter((i) => i >= 0);
const [A, B] = streets(3);
/** คนสุดท้ายของรอบกดจบตา แล้วขึ้นรอบ round */
const intoRound = (round, set, names) => {
  const s = lake((g) => { g.round = round - 1; g.turn = g.players.length - 1; g.phase = "end"; g.landed = true; set?.(g); }, names);
  const result = Game.apply(s, s.turn, { type: "endTurn" }, seeded(round));
  assert.ok(result.ok);
  return result.state;
};

test("ทะเลสาบมี 32 แผ่น ทุกสีมีอย่างน้อย 2 แผ่น", () => {
  assert.equal(board.length, 32);
  for (let g = 0; g < 8; g++) assert.ok(streets(g).length >= 2, "สี " + g);
  assert.equal(board[0].type, "go");
});

for (const [round, cracked, sunk] of [[5, 0, 0], [6, 2, 0], [7, 2, 0], [8, 2, 2], [9, 2, 2], [10, 2, 4], [22, 2, 16], [24, 0, 18], [40, 0, 18]]) {
  test(`รอบ ${round}: ร้าว ${cracked} จม ${sunk}`, () => {
    let s = lake();
    for (let r = 2; r <= round; r++) {
      s = { ...s, round: r - 1, turn: 2, phase: "end", landed: true };
      s = Game.apply(s, 2, { type: "endTurn" }, seeded(r)).state;
      s.debts = []; s.phase = "roll";
    }
    assert.deepEqual([s.cracked.length, s.sunk.length], [cracked, sunk]);
    assert.equal(new Set([...s.cracked, ...s.sunk]).size, cracked + sunk);
    assert.ok([...s.cracked, ...s.sunk].every((pos) => !SAFE.includes(board[pos].type)));
  });
}
test("แผ่นที่เตือนไว้คือแผ่นที่จม และขึ้นตาใหม่ในรอบเดิมไม่จมซ้ำ", () => {
  const s = intoRound(8, (g) => { g.cracked = [A, B]; });
  assert.deepEqual(s.sunk, [A, B]);
  const again = Game.apply({ ...s, phase: "end", landed: true }, 0, { type: "endTurn" }, seeded(1)).state;
  assert.deepEqual([again.sunk, again.cracked], [s.sunk, s.cracked]);
});
test("กระดานอื่นไม่ละลาย", () => {
  const s = Game.createGame(["a", "b"], { size: "large" });
  Object.assign(s, { round: 11, turn: 1, phase: "end", landed: true });
  const next = Game.apply(s, 1, { type: "endTurn" }).state;
  assert.deepEqual([next.round, next.sunk, next.cracked], [12, [], []]);
});

test("ที่ดินจม คืนเต็มราคา บ้านครึ่งราคา และคืนบ้านให้ธนาคาร", () => {
  const s = intoRound(8, (g) => {
    g.cracked = [A, B]; g.owner = { [A]: 0, [B]: 1 }; g.houses = { [A]: 2, [B]: 4 }; g.signs = { [A]: 1 };
    g.houseBank = 30; g.hotelBank = 11;
  });
  const { cost } = Game.GROUPS[3];
  assert.equal(s.players[0].cash, 1500 + board[A].price + cost);
  assert.equal(s.players[1].cash, 1500 + board[B].price + 2 * cost);
  assert.deepEqual([s.owner, s.houses, s.houseBank, s.hotelBank, s.signs], [{}, {}, 32, 12, {}]);
});
test("ที่ติดจำนองจม คืนครึ่งราคา", () => {
  const s = intoRound(8, (g) => { g.cracked = [A]; g.owner = { [A]: 0 }; g.mortgaged = { [A]: true }; });
  assert.deepEqual([s.players[0].cash, s.mortgaged], [1500 + board[A].price / 2, {}]);
});
test("ชุดสีนับเฉพาะแผ่นที่เหลือ", () => {
  const s = lake((g) => { g.owner = { [A]: 0 }; });
  const before = Game.rent(s, A, 7);
  assert.equal(Game.rent({ ...s, sunk: [B] }, A, 7), before * 2);
});

test("ยืนบนแผ่นที่จม จ่าย 50 แล้วขึ้นแผ่นถัดไปที่ยังอยู่ ไม่จ่ายค่าผ่านทาง", () => {
  const s = intoRound(8, (g) => { g.cracked = [A, A + 1]; g.players[0].pos = A; g.players[1].pos = A + 1; g.owner = { [A + 2]: 2 }; });
  assert.deepEqual(s.players.map((p) => p.cash), [1450, 1450, 1500]);
  assert.deepEqual([s.players[0].pos, s.players[1].pos], [A + 2, A + 2]);
  assert.deepEqual([s.phase, s.turn], ["roll", 0]);
  assert.equal(s.events.filter((e) => e.kind === "splash").length, 2);
});
test("ตกน้ำแผ่นสุดท้ายแล้วขึ้นที่จุดเริ่ม ได้เงินครบรอบ", () => {
  const s = intoRound(8, (g) => { g.cracked = [31]; g.players[1].pos = 31; });
  assert.deepEqual([s.players[1].pos, s.players[1].cash, s.players[1].laps], [0, 1500 + 200 - 50, 1]);
});
test("ตกน้ำแต่เงินไม่พอ คนอื่นใช้หนี้ก่อน แล้วเกมไปต่อ แม้เจ้าของตาล้มละลาย", () => {
  let s = intoRound(8, (g) => {
    g.cracked = [A, B]; g.players[0].pos = A; g.players[1].pos = B; g.players[0].cash = 10; g.players[1].cash = 20; g.owner = { 1: 1 };
  });
  assert.deepEqual([s.phase, Game.actor(s)], ["debt", 1]);
  s = Game.apply(s, 1, { type: "mortgage", pos: 1 }).state;
  assert.deepEqual([s.phase, s.turn, s.players[0].bankrupt], ["roll", 1, true]);
});

test("เดินข้ามแผ่นที่จม", () => {
  const s = lake((g) => { g.sunk = [1, 2, 4]; });
  const next = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state;
  assert.deepEqual([next.players[0].pos, next.walk.path], [6, [3, 5, 6]]);
  assert.equal(Game.ahead(s, 0, 3), 6);
});
test("แผ่นที่จมซื้อ สร้าง จำนองไม่ได้", () => {
  const s = lake((g) => { g.sunk = [A]; g.phase = "buy"; g.players[0].pos = A; });
  assert.ok(!Game.can(s, 0, { type: "buy" }));
});
test("ห้องที่เซฟไว้ก่อนมีทะเลสาบ ยังเล่นต่อได้", () => {
  const s = Game.createGame(["a", "b"], { size: "small" });
  delete s.sunk; delete s.cracked;
  const next = Game.apply(s, 0, { type: "roll" }, dice(1, 3));
  assert.ok(next.ok);
  assert.equal(next.state.players[0].pos, 4);
});

for (const [name, bot] of [["ปกติ", Game.botAction], ["เก่ง", BotHard.action]]) {
  test("บอท" + name + "ไม่ลงทุนบนแผ่นที่ร้าว", () => {
    const base = lake((g) => { g.players[0].pos = A; g.landed = true; });
    const at = (change) => bot({ ...structuredClone(base), ...change });
    assert.equal(at({ phase: "buy" }).type, "buy");
    assert.equal(at({ phase: "buy", cracked: [A] }).type, "decline");
    assert.equal(at({ phase: "end", owner: { [A]: 0 } }).type, "build");
    assert.equal(at({ phase: "end", owner: { [A]: 0 }, cracked: [A] }).type, "endTurn");
    assert.equal(at({ phase: "auction", cracked: [A], auction: { pos: A, bid: 0, leader: null, bidders: [0, 1], index: 0 } }).type, "pass");
    assert.equal(at({ phase: "takeover", offer: A, owner: { [A]: 1 }, houses: { [A]: 3 }, players: base.players.map((p) => ({ ...p, cash: 9000 })), cracked: [A] }).type, "skip");
  });
}

test("บอทเล่นทะเลสาบ 200 เกม: จบทุกเกม เงินไม่ติดลบ ของไม่ค้างบนแผ่นที่จม", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rng = seeded(seed * 31);
    let g = Game.createGame(["a", "b", "c", "d", "e", "f"].slice(0, 2 + (seed % 5)), { size: "lake" }, rng);
    for (let step = 0; step < 8000 && g.phase !== "over"; step++) {
      const id = Game.actor(g), result = Game.apply(g, id, (id % 2 ? BotHard.action : Game.botAction)(g), rng);
      assert.ok(result.ok, "seed " + seed);
      g = result.state;
      const built = Object.values(g.houses);
      assert.ok(g.players.every((p) => p.cash >= 0 && Number.isInteger(p.cash) && (p.bankrupt || !g.sunk.includes(p.pos))), "seed " + seed);
      assert.ok(g.sunk.every((pos) => [g.owner, g.houses, g.mortgaged, g.signs].every((held) => held[pos] === undefined)), "seed " + seed);
      assert.equal(g.houseBank + built.filter((n) => n < 4).reduce((a, b) => a + b, 0), 32);
      assert.equal(g.hotelBank + built.filter((n) => n === 4).length, 12);
    }
    assert.equal(g.phase, "over", "ไม่จบ seed " + seed);
  }
});

test("บอกรอบที่แผ่นร้าวจะจมได้ตรงกับที่จมจริง", () => {
  let s = Game.createGame(["A", "B"], { size: "lake" });
  for (let turn = 0; turn < 60 && s.round < 16; turn++) {
    const before = s, expected = Game.sinkRound(s);
    s = Game.apply({ ...s, phase: "end", again: false, debts: [], players: s.players.map((p) => ({ ...p, pos: 0, cash: 9999 })) }, s.turn, { type: "endTurn" }).state;
    if (s.sunk.length > before.sunk.length) assert.equal(s.round, expected);
  }
  assert.ok(s.sunk.length >= 8);
});

test("ทุกครั้งที่มีแผ่นร้าวใหม่ต้องแจ้งเตือน และบอกเฉพาะแผ่นที่ร้าวใหม่", () => {
  let s = Game.createGame(["A", "B"], { size: "lake" }), warnings = 0;
  for (let turn = 0; turn < 60 && s.round < 16; turn++) {
    const before = s;
    s = Game.apply({ ...s, phase: "end", again: false, debts: [], players: s.players.map((p) => ({ ...p, pos: 0, cash: 9999 })) }, s.turn, { type: "endTurn" }).state;
    const fresh = s.cracked.filter((pos) => !before.cracked.includes(pos)), notice = s.events.filter((e) => e.kind === "crack");
    assert.equal(notice.length, fresh.length ? 1 : 0, "รอบ " + s.round);
    if (!fresh.length) continue;
    warnings++;
    assert.ok(notice[0].text.endsWith(": " + fresh.map((pos) => Game.LAKE[pos].name).join(", ")));
  }
  assert.equal(warnings, 6);
});
