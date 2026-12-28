const test = require("node:test");
const assert = require("node:assert/strict");
const Game = require("./game-logic.js");
const BotHard = require("./bot-hard.js");

const dice = (...faces) => () => (faces.shift() - 1) / 6 + 0.01;
const table = (set) => {
  const s = Game.createGame(["a", "b", "c"], {}, () => 0.5);
  set?.(s, s.players[0]);
  return s;
};
const act = (s, action, rng) => {
  const result = Game.apply(s, 0, action, rng);
  assert.ok(result.ok, "ปฏิเสธ " + JSON.stringify(action));
  return result.state;
};
const storm = (set) => table((s, p) => { p.pos = 10; p.inJail = true; set?.(s, p); });
const [ROLL, PAY, BLANKET] = [{ type: "roll" }, { type: "payJail" }, { type: "useCard" }];
const LAND_PRICE = Game.BOARD[3].price;

test("เงินไม่พอซื้อที่ดิน จบตาเองและไม่เปิดประมูล", () => {
  const s = act(table((_, p) => { p.cash = LAND_PRICE - 1; }), ROLL, dice(1, 2));
  assert.deepEqual([s.turn, s.phase, s.auction, s.owner[3], s.players[0].cash], [1, "roll", null, undefined, LAND_PRICE - 1]);
  assert.ok(s.events.some((e) => e.kind === "nocash" && e.text.includes("เงินไม่พอซื้อ")));
});
test("เงินไม่พอซื้อแต่ทอยเบิ้ล ยังได้ทอยต่อ", () => {
  const s = act(table((_, p) => { p.cash = 10; p.pos = 2; }), ROLL, dice(2, 2));
  assert.deepEqual([s.turn, s.phase], [0, "roll"]);
});
test("เงินพอดีราคา ยังเลือกได้ และไม่ซื้อแล้วเปิดประมูล", () => {
  const s = act(table((_, p) => { p.cash = LAND_PRICE; }), ROLL, dice(1, 2));
  assert.equal(s.phase, "buy");
  assert.equal(act(s, { type: "decline" }).phase, "auction");
});

test("ติดพายุ ทอยไม่ได้จนกว่าจะจ่าย จ่ายแล้วทอยเดินได้ตานั้น", () => {
  const s = storm();
  assert.ok(!Game.apply(s, 0, ROLL).ok);
  const paid = act(s, PAY);
  assert.deepEqual([paid.turn, paid.phase, paid.players[0].cash, paid.players[0].inJail], [0, "roll", 1450, false]);
  assert.equal(act(paid, ROLL, dice(1, 2)).players[0].pos, 13);
  assert.ok(!Game.apply(paid, 0, PAY).ok);
});
test("ผ้าห่มวิเศษใช้แทนเงินได้", () => {
  const s = act(storm((_, p) => { p.jailCards = 1; }), BLANKET);
  assert.deepEqual([s.players[0].cash, s.players[0].jailCards, Game.can(s, 0, ROLL)], [1500, 0, true]);
});
test("เงินไม่ถึงค่าปรับ จำนองมาจ่ายแล้วยังได้ทอย", () => {
  const owing = act(storm((s, p) => { p.cash = 10; s.owner[39] = 0; }), PAY);
  assert.equal(owing.phase, "debt");
  const s = act(owing, { type: "mortgage", pos: 39 });
  assert.deepEqual([s.turn, s.phase, s.players[0].inJail, s.players[0].cash], [0, "roll", false, 160]);
});
test("ไม่มีเงินและไม่มีอะไรขาย จ่ายแล้วล้มละลาย", () => {
  const s = act(storm((_, p) => { p.cash = 10; p.loan = { due: 240, left: 5 }; }), PAY);
  assert.deepEqual([s.players[0].bankrupt, s.turn], [true, 1]);
});
test("แค่แวะผิง ไม่ต้องจ่าย", () => {
  const s = table((_, p) => { p.pos = 10; });
  assert.ok(Game.can(s, 0, ROLL) && !Game.can(s, 0, PAY));
});

for (const [name, set, wanted] of [
  ["มีผ้าห่ม ใช้ก่อน", (_, p) => { p.jailCards = 1; }, BLANKET],
  ["มีเงิน จ่าย", null, PAY],
  ["ขายของได้ จ่าย", (s, p) => { p.cash = 10; s.owner[39] = 0; }, PAY],
  ["เหลือแค่กู้ ให้กู้ก่อนล้มละลาย", (_, p) => { p.cash = 10; }, { type: "borrow", amount: 200 }],
]) test("หมดเวลาตอนติดพายุ: " + name, () => assert.deepEqual(Game.timeoutAction(storm(set)), wanted));

for (const [name, think] of [["ปกติ", Game.botAction], ["เก่ง", BotHard.action]])
  for (const cash of [10, 60, 350, 1500]) test(`บอท${name}เงิน ${cash} ออกจากพายุแล้วได้ทอย`, () => {
    let s = storm((_, p) => { p.cash = cash; });
    for (let i = 0; i < 12 && s.rollSeq === 0; i++) s = act(s, think(s), () => 0.3);
    assert.equal(s.rollSeq, 1);
    assert.ok(!s.players[0].bankrupt);
  });
