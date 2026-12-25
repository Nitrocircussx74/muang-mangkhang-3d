// node test.js
const assert = require("assert");
const Game = require("./game-logic.js");

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const dice = (...faces) => () => (faces.shift() - 1) / 6 + 0.01;
const fresh = () => Game.createGame(["a", "b", "c"], {}, seeded(1));

// กดข้ามเฟส / ไม่ใช่ตาตัวเอง
let s = fresh();
assert(!Game.apply(s, 1, { type: "roll" }).ok);
assert(!Game.apply(s, 0, { type: "endTurn" }).ok);
assert(!Game.apply(s, 0, { type: "buy" }).ok);

// ทอยแล้วซื้อ
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state;
assert.strictEqual(s.phase, "buy");
s = Game.apply(s, 0, { type: "buy" }).state;
assert.strictEqual(s.players[0].cash, 1430);

// เบิ้ล 3 ครั้งเข้าคุก
s = fresh();
s.doubles = 2;
s = Game.apply(s, 0, { type: "roll" }, dice(2, 2)).state;
assert(s.players[0].inJail && s.phase === "end");

// เงินไม่พอ: ไม่ติดลบ และล้มละลายได้เมื่อหาเงินไม่พอจริง
s = fresh();
s.players[0].cash = 10;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state; // ภาษี 200
assert.strictEqual(s.phase, "debt");
assert.strictEqual(s.players[0].cash, 10);
s = Game.apply(s, 0, { type: "bankrupt" }).state;
assert(s.players[0].bankrupt && s.turn === 1);

// ประมูล
s = Game.apply(fresh(), 0, { type: "roll" }, dice(1, 2)).state;
s = Game.apply(s, 0, { type: "decline" }).state;
assert(!Game.apply(s, 0, { type: "bid", amount: 9999 }).ok);
s = Game.apply(s, 0, { type: "bid", amount: 10 }).state;
s = Game.apply(s, 1, { type: "pass" }).state;
s = Game.apply(s, 2, { type: "pass" }).state;
assert.strictEqual(s.owner[3], 0);
assert.strictEqual(s.players[0].cash, 1490);

// บอทเล่นกันเอง + กดมั่ว: เกมต้องไม่ค้าง เงินไม่ติดลบ บ้านไม่หาย
let finished = 0;
for (let seed = 1; seed <= 600; seed++) {
  const rng = seeded(seed);
  const names = ["a", "b", "c", "d"].slice(0, 2 + (seed % 3));
  let g = Game.createGame(names, { maxRounds: seed % 2 ? 60 : 0 }, rng);
  for (let step = 0; step < 6000 && g.phase !== "over"; step++) {
    const id = Game.actor(g);
    let action = Game.botAction(g);
    if (rng() < 0.3) { // สุ่ม action จัดการทรัพย์สิน
      const types = ["build", "sell", "mortgage", "redeem"];
      const random = { type: types[Math.floor(rng() * 4)], pos: Math.floor(rng() * 40) };
      if (Game.can(g, id, random)) action = random;
    }
    const result = Game.apply(g, id, action, rng);
    assert(result.ok, `seed ${seed}: ${g.phase} ปฏิเสธ ${JSON.stringify(action)}`);
    g = result.state;
    g.players.forEach((p) => assert(p.cash >= 0 && Number.isInteger(p.cash), `seed ${seed} cash ${p.cash}`));
    const built = Object.values(g.houses);
    assert.strictEqual(g.houseBank + built.filter((n) => n < 5).reduce((a, b) => a + b, 0), 32, "houses " + seed);
    assert.strictEqual(g.hotelBank + built.filter((n) => n === 5).length, 12, "hotels " + seed);
    assert(Object.values(g.owner).every((o) => !g.players[o].bankrupt), "owner " + seed);
  }
  if (g.phase === "over") finished++;
  else assert(seed % 2 === 0, "เกมจำกัดรอบต้องจบ seed " + seed);
}
console.log("ผ่านทั้งหมด · เกมที่จบ", finished, "/ 600");
