// node test.js
const assert = require("assert");
const Game = require("./game-logic.js");
const BotHard = require("./bot-hard.js");

function seeded(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const dice = (...faces) => () => (faces.shift() - 1) / 6 + 0.01;
const fresh = () => Game.createGame(["a", "b", "c"], {}, seeded(1));
const passed = (g) => g.turn === 1 && g.phase === "roll";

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
assert(s.players[0].inJail && passed(s));

// เงินไม่พอ: ไม่ติดลบ และล้มละลายได้เมื่อหาเงินไม่พอจริง
s = fresh();
s.players[0].cash = 10;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state; // ภาษี 200
assert.strictEqual(s.players[0].cash, 0);
assert(s.players[0].bankrupt && s.turn === 1); // ไม่มีอะไรขาย = ล้มละลายอัตโนมัติ

// ยังหาเงินได้พอ = ไม่ล้มละลาย จำนองแล้วจ่ายเอง
s = fresh();
s.players[0].cash = 10; s.owner[39] = 0;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state;
assert(s.phase === "debt" && !s.players[0].bankrupt);
assert.deepStrictEqual(Game.timeoutAction(s), { type: "mortgage", pos: 39 });
s = Game.apply(s, 0, { type: "mortgage", pos: 39 }).state;
assert(passed(s) && s.players[0].cash === 10);

// ประมูล
s = Game.apply(fresh(), 0, { type: "roll" }, dice(1, 2)).state;
s = Game.apply(s, 0, { type: "decline" }).state;
assert(!Game.apply(s, 0, { type: "bid", amount: 9999 }).ok);
s = Game.apply(s, 0, { type: "bid", amount: 10 }).state;
s = Game.apply(s, 1, { type: "pass" }).state;
s = Game.apply(s, 2, { type: "pass" }).state;
assert.strictEqual(s.owner[3], 0);
assert.strictEqual(s.players[0].cash, 1490);

// สร้างบ้านได้โดยไม่ต้องครบสี และขายได้แม้สีเดียวกันมีเจ้าของอื่นสร้างไว้
s = Game.apply(fresh(), 0, { type: "roll" }, dice(1, 2)).state;
s = Game.apply(s, 0, { type: "buy" }).state;
assert(s.turn === 1 && s.phase === "roll"); // ซื้อแล้วจบตาเอง
s.turn = 0; s.phase = "end"; s.landed = true;
s = Game.apply(s, 0, { type: "build", pos: 3 }).state;
assert.strictEqual(s.houses[3], 1);
assert(passed(s)); // สร้างแล้วจบตาเอง
Object.assign(s, { turn: 0, phase: "end", landed: true });
assert(!Game.can(s, 0, { type: "build", pos: 1 })); // สร้างได้แค่ช่องที่ยืน
s.owner[1] = 1; s.houses[1] = 3;
assert(!Game.can(s, 0, { type: "build", pos: 1 }));
assert(Game.can(s, 0, { type: "sell", pos: 3 }));
s.houses[3] = 0;
assert(Game.can(s, 0, { type: "mortgage", pos: 3 }));

// คืนโรงแรมตอนบ้านในธนาคารไม่พอ ต้องไม่ไปขายของคนอื่น
s.houses[3] = 4; s.houses[1] = 2; s.houseBank = 0;
const before = s.players[0].cash;
s = Game.apply(s, 0, { type: "sell", pos: 3 }).state;
assert.strictEqual(s.houses[1], 2);
assert.strictEqual(s.houses[3], undefined);
assert.strictEqual(s.players[0].cash, before + 100);

// ค่าผ่านทาง x2 ทุก 2 รอบ สูงสุด x8
s = fresh();
s.owner[3] = 1;
[[1, 1], [2, 1], [3, 2], [4, 2], [5, 4], [6, 4], [7, 8], [30, 8]].forEach(([round, rate]) => {
  s.round = round;
  assert.strictEqual(Game.tollRate(s), rate, "รอบ " + round);
  assert.strictEqual(Game.rent(s, 3, 3), Game.BOARD[3].rents[0] * rate, "ค่าเช่ารอบ " + round);
});

// สร้างได้ตาละหนึ่งอย่าง นับรวมเบิ้ล และรีเซ็ตเมื่อถึงตาใหม่
s = fresh();
s.owner[1] = 0; s.owner[3] = 0;
assert(!Game.can(s, 0, { type: "build", pos: 1 })); // ยังไม่ได้ทอย
s.players[0].pos = 1; s.landed = true;
s = Game.apply(s, 0, { type: "build", pos: 1 }).state;
assert(!Game.can(s, 0, { type: "build", pos: 3 }));
assert(Game.can(s, 0, { type: "sell", pos: 1 }));
s = Game.apply(s, 0, { type: "roll" }, dice(5, 5)).state; // เบิ้ล ยังตาเดิม
assert(!Game.can(s, 0, { type: "build", pos: 3 }));
s.phase = "end"; s.again = false;
s = Game.apply(s, 0, { type: "endTurn" }).state;
s.turn = 0; s.phase = "roll";
s = fresh();
assert.strictEqual(s.built, false);

// 6 คน และตัวละครไม่ซ้ำ
const six = ["a", "b", "c", "d", "e", "f"];
const chars = (picks) => Game.createGame(six, { characters: picks }, seeded(1)).players.map((p) => p.character);
assert.deepStrictEqual(chars([]), [0, 1, 2, 3, 4, 5]);
assert.deepStrictEqual(chars([5, null, 0, 5, 99, null]), [5, 1, 0, 2, 3, 4]);
assert.throws(() => Game.createGame([...six, "g"]));

// เหตุการณ์ของแต่ละคำสั่ง
const kinds = (g) => g.events.map((e) => e.kind);
s = Game.apply(fresh(), 0, { type: "roll" }, dice(1, 2)).state;
s = Game.apply(s, 0, { type: "buy" }).state;
assert.deepStrictEqual(kinds(s), ["buy"]);
s = fresh();
s.owner[3] = 1; s.round = 3;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state;
assert.deepStrictEqual(kinds(s), ["pay"]);
assert(s.events[0].text.includes("x2"));
s = Game.apply(s, 0, { type: "skip" }).state;
assert(passed(s));
assert.deepStrictEqual(s.events, []);
s = fresh(); s.players[0].pos = 12;
s = Game.apply(s, 0, { type: "roll" }, dice(2, 3)).state; // ถุงเท้าซานต้า
assert(kinds(s).includes("card"));

// กล่องของขวัญ
const atGift = () => Game.apply(fresh(), 0, { type: "roll" }, dice(3, 4)).state;
const box = (i) => () => (i + 0.5) / Game.GIFTS.length;
s = atGift();
assert(s.phase === "gift" && !Game.can(s, 0, { type: "endTurn" }) && !Game.can(s, 1, { type: "spin" }));
assert.deepStrictEqual(Game.timeoutAction(s), { type: "spin" });
assert.deepStrictEqual(Game.botAction(s), { type: "spin" });
Game.GIFTS.forEach((gift, i) => {
  const g = Game.apply(atGift(), 0, { type: "spin" }, box(i)).state;
  assert.strictEqual(g.players[0].cash, 1500 + (gift.gain || 0) - (gift.pay || 0), gift.label);
  assert.strictEqual(g.players[0].jailCards, gift.jailCard ? 1 : 0);
  assert.deepStrictEqual(g.gift, { seq: 1, index: i, by: 0 });
  assert(passed(g));
  assert(!Game.can(g, 0, { type: "spin" }));
});
s = Game.apply(fresh(), 0, { type: "roll" }, () => 0.99).state; // ไม่ใช่ช่องของขวัญ
assert(!Game.can(s, 0, { type: "spin" }));
s = atGift(); s.again = true;
assert.strictEqual(Game.apply(s, 0, { type: "spin" }, box(0)).state.phase, "roll"); // เบิ้ลยังได้ทอยต่อ
s = atGift(); s.players[0].cash = 10;
assert(Game.apply(s, 0, { type: "spin" }, box(7)).state.players[0].bankrupt);
s = atGift(); s.players[0].cash = 10; s.owner[39] = 0;
s = Game.apply(s, 0, { type: "spin" }, box(7)).state;
assert(s.phase === "debt" && !s.players[0].bankrupt);

// เงินครบรอบ 200 → 600
assert.deepStrictEqual([0, 1, 2, 3, 4, 9, undefined].map(Game.salaryFor), [200, 300, 400, 500, 600, 600, 200]);
s = fresh(); s.players[0].pos = 38; s.players[0].laps = 1; s.owner[1] = 0;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state;
assert(s.players[0].cash === 1800 && s.players[0].laps === 2);

// หมดเวลา: เกมกดค่าที่ปลอดภัยให้
s = fresh();
assert.deepStrictEqual(Game.timeoutAction(s), { type: "roll" });
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state;
assert.deepStrictEqual(Game.timeoutAction(s), { type: "decline" });
s = Game.apply(s, 0, Game.timeoutAction(s)).state;
assert.deepStrictEqual(Game.timeoutAction(s), { type: "pass" });
s = fresh(); s.phase = "end";
assert.deepStrictEqual(Game.timeoutAction(s), { type: "endTurn" });
// ทอยเบิ้ลแล้วซื้อ ยังได้ทอยต่อ
s = Game.apply(fresh(), 0, { type: "roll" }, dice(3, 3)).state;
s = Game.apply(s, 0, { type: "buy" }).state;
assert(s.turn === 0 && s.phase === "roll");

// บ้านสูงสุด 3 หลัง ครั้งที่ 4 เป็นโรงแรม ตาละครั้ง
s = fresh(); s.owner[1] = 0; s.players[0].pos = 1; s.landed = true;
for (let n = 1; n <= 4; n++) {
  s.built = false;
  s = Game.apply(s, 0, { type: "build", pos: 1 }).state;
  assert.strictEqual(s.houses[1], n);
  assert(!Game.can(s, 0, { type: "build", pos: 1 }));
}
assert(s.houseBank === 32 && s.hotelBank === 11 && s.events[0].text.includes("โรงแรม"));
s.built = false;
assert(!Game.can(s, 0, { type: "build", pos: 1 }));
assert.strictEqual(Game.rent(s, 1, 3), Game.BOARD[1].rents[4]);
s = Game.apply(s, 0, { type: "sell", pos: 1 }).state;
assert(s.houses[1] === 3 && s.houseBank === 29 && s.hotelBank === 12);
s.houses[1] = 5; // ค่าจากห้องที่เซฟไว้ก่อนอัปเดต
assert.strictEqual(Game.rent(s, 1, 3), Game.BOARD[1].rents[4]);

// ซื้อต่อ: จ่ายค่าเช่าแล้วซื้อได้ในราคา 2 เท่าของที่ดินรวมบ้าน
const visit = (set) => { const g = fresh(); g.owner[3] = 1; set?.(g); return Game.apply(g, 0, { type: "roll" }, dice(1, 2)).state; };
s = visit((g) => { g.houses[3] = 2; });
const toll = Game.BOARD[3].rents[2], price = (70 + 2 * 50) * 2;
assert(s.phase === "takeover" && s.offer === 3 && Game.takeoverPrice(s, 3) === price);
assert(!Game.can(s, 0, { type: "endTurn" }) && !Game.can(s, 1, { type: "takeover" }));
assert.deepStrictEqual(Game.timeoutAction(s), { type: "skip" });
let t = Game.apply(s, 0, { type: "takeover" }).state;
assert(t.owner[3] === 0 && t.houses[3] === 2 && t.turn === 1 && t.offer === null);
assert.strictEqual(t.players[0].cash, 1500 - toll - price);
assert.strictEqual(t.players[1].cash, 1500 + toll + price);
t = Game.apply(s, 0, { type: "skip" }).state;
assert(t.owner[3] === 1 && passed(t) && t.offer === null);
assert(passed(visit((g) => { g.houses[3] = 4; }))); // มีโรงแรม
assert(passed(visit((g) => { g.mortgaged[3] = true; })));
assert(passed(visit((g) => { g.players[0].cash = 100; }))); // เงินไม่พอซื้อ
s = visit((g) => { g.players[0].cash = 0; g.owner[39] = 0; }); // ติดหนี้ก่อน จ่ายครบแล้วค่อยถาม
assert.strictEqual(s.phase, "debt");
s = Game.apply(s, 0, { type: "mortgage", pos: 39 }).state;
assert(s.phase === "takeover" && Game.can(s, 0, { type: "takeover" }));
s = Game.apply(fresh(), 0, { type: "roll" }, dice(1, 2)).state; // ที่ว่างไม่ใช่การซื้อต่อ
assert(s.phase === "buy" && !Game.can(s, 0, { type: "takeover" }));

// ลงที่ว่างครั้งแรกซื้อพร้อมบ้านได้ นับเป็นการสร้างของตานั้น
const homestead = { type: "buy", house: true };
const vacant = (faces, set) => { const g = fresh(); set?.(g); return Game.apply(g, 0, { type: "roll" }, dice(...faces)).state; };
s = Game.apply(vacant([1, 2]), 0, homestead).state;
assert(s.owner[3] === 0 && s.houses[3] === 1 && s.houseBank === 31 && s.players[0].cash === 1500 - 70 - 50 && passed(s));
assert(kinds(s).includes("build"));
s = Game.apply(vacant([3, 3]), 0, homestead).state; // เบิ้ล: ทอยต่อได้แต่สร้างเพิ่มไม่ได้
assert(s.turn === 0 && s.phase === "roll" && !Game.can(s, 0, { type: "build", pos: 6 }));
assert(!Game.can(vacant([1, 2], (g) => { g.players[0].cash = 119; }), 0, homestead));
assert(Game.can(vacant([1, 2], (g) => { g.players[0].cash = 119; }), 0, { type: "buy" }));
assert(!Game.can(vacant([1, 2], (g) => { g.houseBank = 0; }), 0, homestead));
assert(!Game.can(vacant([1, 2], (g) => { g.built = true; }), 0, homestead));
assert(!Game.can(vacant([1, 4]), 0, homestead)); // สถานีสร้างบ้านไม่ได้
assert.deepStrictEqual(Game.botAction(vacant([1, 2])), homestead);
assert.deepStrictEqual(Game.botAction(vacant([1, 2], (g) => { g.players[0].cash = 400; })), { type: "buy" });

// กระดานหมู่บ้าน 28 ช่อง
const village = () => Game.createGame(["a", "b"], { size: "small" }, seeded(1));
const board = Game.boardOf(village());
assert(board.length === 28 && Game.boardOf(fresh()).length === 40);
assert.deepStrictEqual([0, 7, 14, 21].map((i) => board[i].type), ["go", "jail", "park", "gotojail"]);
Game.GROUPS.slice(0, 8).forEach((_, g) => assert.strictEqual(board.filter((t) => t.group === g).length, 2, "สี " + g));
s = village(); s.players[0].pos = 26; s.owner[1] = 1;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state; // วนครบรอบ
assert(s.players[0].pos === 1 && s.players[0].laps === 1);
s = village(); s.players[0].pos = 18;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 2)).state; // ช่องติดพายุ
assert(s.players[0].inJail && s.players[0].pos === 7);
s = village(); s.owner[1] = 1; s.owner[3] = 1;
assert.strictEqual(Game.rent(s, 1, 3), board[1].rents[0] * 2);
assert(!Game.can(s, 0, { type: "mortgage", pos: 39 }));

// ล้มละลาย: บอกว่าใครต้องจ่ายใคร เท่าไร ค่าอะไร และหาได้สูงสุดเท่าไร
const fall = (g) => g.events.find((e) => e.kind === "bankrupt");
s = visit((g) => { g.players[0].cash = 5; g.owner[1] = 0; g.owner[3] = 1; g.houses[3] = 4; });
assert.deepStrictEqual({ ...fall(s), text: "" },
  { kind: "bankrupt", text: "", by: 0, to: 1, amount: Game.BOARD[3].rents[4], raised: 5 + Game.BOARD[1].price / 2, reason: fall(s).reason });
assert(fall(s).reason.includes(Game.BOARD[3].name));
assert(s.owner[1] === 1 && s.players[0].bankrupt && passed(s));
s = fresh(); s.players[0].cash = 10;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state;
assert(fall(s).to === null && fall(s).amount === 200 && fall(s).raised === 10 && fall(s).reason);
s = Game.createGame(["a", "b"], {}, seeded(1)); s.players[0].cash = 10;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state;
assert.deepStrictEqual(kinds(s).slice(-2), ["bankrupt", "win"]);

// ผู้ชนะ: สาเหตุและอันดับ คนล้มทีหลังอยู่เหนือคนล้มก่อน
const victory = (g) => g.events.find((e) => e.kind === "win");
s = fresh();
Object.assign(s.players[1], { bankrupt: true, cash: 0, out: 1 }); s.players[0].cash = 10; s.owner[1] = 2;
s = Game.apply(s, 0, { type: "roll" }, dice(1, 3)).state;
assert(victory(s).by === 2 && victory(s).why === "last");
assert.deepStrictEqual(victory(s).ranking, [{ id: 2, worth: 1500 + Game.BOARD[1].price }, { id: 0, worth: 0 }, { id: 1, worth: 0 }]);
s = Game.createGame(["a", "b", "c"], { maxRounds: 1 }, seeded(1));
Object.assign(s, { turn: 2, phase: "end" }); s.players[1].cash = 1800; s.players[2].cash = 1600;
s = Game.apply(s, 2, { type: "endTurn" }).state;
assert(s.phase === "over" && victory(s).by === 1 && victory(s).why === "worth");
assert.deepStrictEqual(victory(s).ranking.map((r) => r.id), [1, 2, 0]);

// ซื้อคืนที่ดินติดจำนอง: เจ้าของเท่านั้น ในตาตัวเอง ราคาจำนอง +10%
s = fresh(); s.owner[3] = 0; s.mortgaged[3] = true;
assert(!Game.can(s, 1, { type: "redeem", pos: 3 }) && Game.redeemCost(s, 3) === 39);
t = Game.apply(s, 0, { type: "redeem", pos: 3 }).state;
assert(t.players[0].cash === 1461 && !t.mortgaged[3] && t.phase === "roll" && t.turn === 0);
assert(kinds(t).includes("buy") && t.events[0].text.includes("ซื้อคืน"));
assert(!Game.can(t, 0, { type: "redeem", pos: 3 }));
s.players[0].cash = 38;
assert(!Game.can(s, 0, { type: "redeem", pos: 3 }));

// กระดานป่าสน: 32 ช่องรอบนอก + 7 ช่องในป่า
const forest = (pos, set) => {
  const g = Game.createGame(["a", "b", "c"], { size: "forest" }, seeded(1));
  g.players[0].pos = pos; set?.(g);
  return g;
};
const rollAt = (pos, faces, set) => Game.apply(forest(pos, set), 0, { type: "roll" }, dice(...faces)).state;
const take = (g, to) => Game.apply(g, 0, { type: "path", to }).state;
const pines = Game.boardOf(forest(0));
assert.strictEqual(pines.length, 39);
assert.deepStrictEqual([0, 8, 12, 16, 24, 28].map((i) => pines[i].type), ["go", "jail", "fork", "park", "gotojail", "exit"]);
assert.deepStrictEqual([32, 35, 36, 38].map((i) => pines[i].type), ["wolf", "chest", "ice", "lost"]);
Game.GROUPS.forEach((_, g) => assert.strictEqual(pines.filter((x) => x.group === g).length, 2, "สีป่า " + g));
// เดินถึงทางแยกแล้วยังเหลือก้าว = ต้องเลือกก่อน
s = rollAt(9, [2, 4]);
assert(s.phase === "fork" && s.players[0].pos === 12 && s.steps === 3);
assert.deepStrictEqual(s.walk, { seq: 1, by: 0, path: [10, 11, 12] });
assert(!Game.can(s, 1, { type: "path", to: 13 }) && !Game.can(s, 0, { type: "path", to: 14 }) && !Game.can(s, 0, { type: "endTurn" }));
assert.deepStrictEqual(Game.timeoutAction(s), { type: "path", to: 13 });
t = take(s, 13);
assert(t.players[0].pos === 15 && t.phase === "buy" && t.steps === 0);
assert.deepStrictEqual(t.walk, { seq: 2, by: 0, path: [13, 14, 15] });
t = take(s, 32);
assert(t.players[0].pos === 34 && t.phase === "buy");
// ตกทางแยกพอดี = จบตา แล้วเลือกตอนทอยครั้งหน้า
s = rollAt(9, [1, 2]);
assert(s.players[0].pos === 12 && passed(s));
s = rollAt(12, [1, 2]);
assert(s.phase === "fork" && s.steps === 3 && s.walk.path.length === 0);
// บอทเข้าป่าเมื่อเงินพอรับความเสี่ยง
assert.deepStrictEqual(Game.botAction(s), { type: "path", to: 32 });
s.players[0].cash = 150;
assert.deepStrictEqual(Game.botAction(s), { type: "path", to: 13 });
// ออกจากป่าไม่ได้เงินเดือน และไม่ผ่านทางแยกซ้ำ
s = rollAt(37, [1, 2]);
assert(s.players[0].pos === 29 && s.players[0].laps === 0 && s.players[0].cash === 1500);
assert.deepStrictEqual(s.walk.path, [38, 28, 29]);
s = rollAt(30, [1, 2], (g) => { g.owner[1] = 0; });
assert(s.players[0].pos === 1 && s.players[0].laps === 1 && s.players[0].cash === 1700);
s = rollAt(30, [1, 1]);
assert(s.players[0].pos === 0 && s.players[0].laps === 1);
s = rollAt(25, [1, 2]);
assert(s.players[0].pos === 28 && passed(s) && s.players[0].cash === 1500);
// ลัดป่าแล้วรอบนั้นรับเงินครบรอบครึ่งเดียว รอบถัดไปกลับเป็นปกติ
s = take(rollAt(12, [1, 2]), 32);
assert(s.players[0].shortcut && Game.nextSalary(s.players[0]) === 100);
s = rollAt(30, [1, 1], (g) => { g.players[0].shortcut = true; });
assert(s.players[0].cash === 1600 && !s.players[0].shortcut && Game.nextSalary(s.players[0]) === 300);
s = rollAt(33, [1, 2], (g) => { g.players[0].shortcut = true; }); // ไหลกลับทางแยก = ยังไม่ได้ลัด
assert(!s.players[0].shortcut);
// ช่องพิเศษในป่า
s = take(rollAt(10, [1, 2]), 32); // หมาป่า
assert(s.players[0].cash === 1400 && kinds(s).includes("pay") && passed(s));
s = rollAt(32, [1, 2]); // หีบสมบัติ
assert(s.players[0].cash === 1650 && kinds(s).includes("gain") && passed(s));
s = rollAt(33, [1, 2]); // น้ำแข็งแตก ไหลกลับทางแยก
assert(s.players[0].pos === 12 && kinds(s).includes("slip") && passed(s) && s.walk.path.at(-1) === 36);
s = rollAt(35, [1, 2]); // หลงป่า หยุด 1 ตา
assert(s.players[0].skip === 1 && kinds(s).includes("lost") && passed(s));
s.turn = 2; s.phase = "end";
s = Game.apply(s, 2, { type: "endTurn" }).state;
assert(s.turn === 1 && s.round === 2 && s.players[0].skip === 0 && kinds(s).includes("lost"));
s.turn = 2; s.phase = "end";
assert.strictEqual(Game.apply(s, 2, { type: "endTurn" }).state.turn, 0);
s = rollAt(36, [1, 1]); // ทอยเบิ้ลแล้วหลงป่า ไม่ได้ทอยต่อ
assert(passed(s) && s.players[0].skip === 1);
// ทอยเบิ้ลแล้วเจอทางแยก เลือกเสร็จยังได้ทอยต่อ
s = take(rollAt(8, [3, 3]), 32);
assert(s.players[0].pos === 33 && s.phase === "gift" && s.again);
// ออกจากพายุรอบที่ 3 แล้วเจอทางแยก
s = rollAt(8, [2, 3], (g) => { g.players[0].inJail = true; g.players[0].jailTries = 2; });
assert(s.phase === "fork" && s.steps === 1 && s.players[0].cash === 1450);
// ติดพายุส่งไปช่อง 8
s = rollAt(21, [1, 2]);
assert(s.players[0].inJail && s.players[0].pos === 8);

// กู้เงิน: ก่อนทอยเท่านั้น ทีละก้อน คืนก่อนได้
const with0 = (set) => { const g = fresh(); set?.(g); return g; };
const borrow = { type: "borrow", amount: 500 };
s = Game.apply(fresh(), 0, borrow).state;
assert(s.players[0].cash === 2000 && s.turn === 0 && s.phase === "roll" && kinds(s).includes("loan"));
assert.deepStrictEqual(s.players[0].loan, { due: 600, left: 8 });
assert.strictEqual(Game.netWorth(s, 0), 1400);
assert(!Game.can(s, 0, borrow) && !Game.can(s, 1, borrow) && !Game.can(fresh(), 0, { type: "borrow", amount: 300 }));
assert(!Game.can(with0((g) => { g.landed = true; }), 0, borrow));
t = Game.apply(s, 0, { type: "repay" }).state;
assert(t.players[0].cash === 1400 && t.players[0].loan === null && !Game.can(t, 0, { type: "repay" }));
assert(!Game.can(with0((g) => { g.players[0].cash = 599; g.players[0].loan = { due: 600, left: 3 }; }), 0, { type: "repay" }));
// ได้เล่นครบ 8 ตาก่อนถูกหัก จ่ายแล้วยังได้ทอยตานั้น
const turnTo0 = (g) => { Object.assign(g, { turn: 2, phase: "end" }); return Game.apply(g, 2, { type: "endTurn" }).state; };
for (let n = 7; n >= 1; n--) { s = turnTo0(s); assert(s.players[0].loan.left === n && s.players[0].cash === 2000); }
s = turnTo0(s);
assert(s.players[0].cash === 1400 && !s.players[0].loan && s.turn === 0 && s.phase === "roll" && Game.can(s, 0, { type: "roll" }));
// ครบกำหนดแต่เงินไม่พอ: จำนองแล้วได้ทอยต่อ ไม่มีอะไรขาย = ล้มละลาย
const overdue = (set) => turnTo0(with0((g) => { g.players[0].cash = 100; g.players[0].loan = { due: 240, left: 1 }; set?.(g); }));
s = overdue((g) => { g.owner[39] = 0; });
assert(s.phase === "debt" && Game.actor(s) === 0);
s = Game.apply(s, 0, { type: "mortgage", pos: 39 }).state;
assert(s.phase === "roll" && s.turn === 0 && s.players[0].cash === 60);
s = overdue();
assert(s.players[0].bankrupt && passed(s) && fall(s).reason.includes("เงินกู้") && fall(s).to === null);

// ร้านค้า: ตาละชิ้น ถือได้ 3 ชิ้น
const shop = (item) => ({ type: "shop", item });
s = Game.apply(fresh(), 0, shop("snow")).state;
assert(s.players[0].cash === 1400 && s.players[0].items[0] === "snow" && !Game.can(s, 0, shop("shield")));
assert(!Game.can(fresh(), 0, shop("gold")) && !Game.can(fresh(), 0, shop("toString")) && !Game.can(fresh(), 1, shop("snow")));
assert(!Game.can(with0((g) => { g.players[0].items = ["snow", "snow", "dice"]; }), 0, shop("snow")));
assert(!Game.can(with0((g) => { g.players[0].cash = 99; }), 0, shop("snow")));
assert.deepStrictEqual([1, 3, 5, 7].map((round) => Game.itemPrice({ round }, "shield")), [150, 300, 600, 1200]);
assert.strictEqual(Game.itemPrice({ round: 7 }, "dice"), 200);
assert(!Game.can(with0((g) => { g.landed = true; }), 0, shop("snow")));
// ลูกหิมะ: หยุด 1 ตา แล้วต้องได้เล่นก่อนถึงโดนซ้ำ
const snow = { type: "useSnow", target: 1 };
assert(!Game.can(s, 0, { type: "useSnow", target: 0 }) && !Game.can(s, 0, { type: "useSnow", target: "1" }) && !Game.can(s, 0, { type: "useSnow" }));
s = Game.apply(s, 0, snow).state;
assert(s.players[1].skip === 1 && s.players[0].items.length === 0 && s.phase === "roll");
s.phase = "end"; s = Game.apply(s, 0, { type: "endTurn" }).state;
assert(s.turn === 2 && s.players[1].skip === 0 && s.events.some((e) => e.kind === "snow"));
s.players[2].items = ["snow"];
assert(!Game.can(s, 2, snow));
Object.assign(s, { turn: 0, phase: "end" }); s = Game.apply(s, 0, { type: "endTurn" }).state;
assert(s.turn === 1 && !s.players[1].snowed);
// ลูกเต๋าวิเศษ: เดินตามที่เลือก ไม่ใช่เบิ้ล ใช้ตอนติดพายุไม่ได้
const magic = (total, set) => Game.apply(with0((g) => { g.players[0].items = ["dice"]; set?.(g); }), 0, { type: "useDice", total });
for (let n = 2; n <= 12; n++) {
  s = magic(n).state;
  assert(s.dice[0] + s.dice[1] === n && s.dice.every((d) => d >= 1 && d <= 6) && !s.again && s.walk.path.length === n && s.rollSeq === 1);
}
assert(!magic(1).ok && !magic(13).ok && !magic(2.5).ok && !magic(5, (g) => { g.players[0].inJail = true; }).ok);
// ป้าย x2: ครั้งเดียว ติดซ้ำไม่ได้ เฉพาะที่ของตัวเองที่ไม่ติดจำนอง
const signAt = (set) => Game.apply(with0((g) => { g.players[0].items = ["sign", "sign"]; g.owner[3] = 0; set?.(g); }), 0, { type: "useSign", pos: 3 });
assert(!signAt((g) => { g.owner[3] = 1; }).ok && !signAt((g) => { g.mortgaged[3] = true; }).ok);
s = signAt().state;
assert(Game.rent(s, 3, 3) === Game.BOARD[3].rents[0] * 2 && !Game.can(s, 0, { type: "useSign", pos: 3 }));
s = visit((g) => { g.signs = { 3: true }; });
assert(s.players[1].cash === 1500 + Game.BOARD[3].rents[0] * 2 && !Game.hasSign(s, 3) && s.events[0].text.includes("ป้าย x2"));
// บัตรฟรีค่าผ่านทาง: ใช้เองเฉพาะตั้งแต่ 100
s = visit((g) => { g.houses[3] = 3; g.players[0].items = ["shield"]; });
assert(s.players[0].cash === 1500 && s.players[1].cash === 1500 && s.players[0].items.length === 0 && s.phase === "takeover" && kinds(s).includes("shield"));
s = visit((g) => { g.players[0].items = ["shield"]; });
assert(s.players[0].items.length === 1 && s.players[1].cash > 1500);
// ห้องที่เซฟไว้ก่อนมีร้านค้า
s = fresh(); delete s.signs; s.players.forEach((p) => { delete p.items; delete p.loan; delete p.snowed; }); s.owner[3] = 1;
assert(Game.apply(s, 0, { type: "roll" }, dice(1, 2)).ok && Game.apply(s, 0, shop("sign")).ok && Game.apply(s, 0, borrow).ok);

// บอทเก่ง
s = fresh(); s.phase = "buy"; s.players[0].pos = 1;
assert.deepStrictEqual(BotHard.action(s), homestead);
s.players[0].cash = 40;
assert.deepStrictEqual(BotHard.action(s), { type: "decline" });
const debtor = fresh(); debtor.owner = { 1: 0, 39: 0 }; debtor.houses = { 39: 2 }; debtor.players[0].cash = 0;
debtor.phase = "debt"; debtor.debts = [{ from: 0, to: 1, amount: 25, reason: "ทดสอบ" }];
assert.deepStrictEqual(BotHard.action(debtor), { type: "mortgage", pos: 1 });
const frozen = JSON.stringify(debtor); BotHard.action(debtor); assert.strictEqual(JSON.stringify(debtor), frozen);
{
  let hardWins = 0;
  const DUELS = 120;
  for (let seed = 1; seed <= DUELS; seed++) {
    const rng = seeded(seed * 7919), hardSeat = seed % 4;
    let g = Game.createGame(["a", "b", "c", "d"], { size: ["large", "small", "forest"][seed % 3] }, rng);
    for (let step = 0; step < 9000 && g.phase !== "over"; step++) {
      const id = Game.actor(g);
      g = Game.apply(g, id, (id === hardSeat ? BotHard.action : Game.botAction)(g), rng).state;
    }
    if (g.winner === hardSeat) hardWins++;
  }
  assert(hardWins / DUELS > 0.33, "บอทเก่งต้องชนะเกินส่วนแบ่ง 25% ชัดเจน ได้ " + hardWins);
}

// บอทเล่นกันเอง + กดมั่ว: เกมต้องไม่ค้าง เงินไม่ติดลบ บ้านไม่หาย
let finished = 0;
for (let seed = 1; seed <= 600; seed++) {
  const rng = seeded(seed);
  const names = ["a", "b", "c", "d", "e", "f"].slice(0, 2 + (seed % 5));
  let g = Game.createGame(names, { maxRounds: seed % 2 ? 60 : 0, size: ["large", "small", "forest"][seed % 3] }, rng);
  for (let step = 0; step < 6000 && g.phase !== "over"; step++) {
    const id = Game.actor(g);
    let action = (id % 2 ? BotHard.action : Game.botAction)(g);
    if (g.phase === "fork" && rng() < 0.5) action = { type: "path", to: 13 };
    if (rng() < 0.3) { // สุ่ม action จัดการทรัพย์สิน
      const types = ["build", "sell", "mortgage", "redeem"];
      const random = { type: types[Math.floor(rng() * 4)], pos: Math.floor(rng() * Game.boardOf(g).length) };
      const odd = [{ type: "borrow", amount: rng() < 0.5 ? 200 : 500 }, { type: "repay" }, { type: "shop", item: Object.keys(Game.ITEMS)[Math.floor(rng() * 4)] },
        { type: "useDice", total: 2 + Math.floor(rng() * 11) }, { type: "useSnow", target: Math.floor(rng() * names.length) }, { ...random, type: "useSign" }][Math.floor(rng() * 6)];
      if (Game.can(g, id, random)) action = random;
      else if (Game.can(g, id, odd)) action = odd;
    }
    const result = Game.apply(g, id, action, rng);
    assert(result.ok, `seed ${seed}: ${g.phase} ปฏิเสธ ${JSON.stringify(action)}`);
    g = result.state;
    g.players.forEach((p) => assert(p.cash >= 0 && Number.isInteger(p.cash), `seed ${seed} cash ${p.cash}`));
    g.players.forEach((p) => assert(p.items.length <= 3 && (!p.loan || p.loan.left > 0), "ไอเทมหรือหนี้ผิด seed " + seed));
    const built = Object.values(g.houses);
    assert.strictEqual(g.houseBank + built.filter((n) => n < 4).reduce((a, b) => a + b, 0), 32, "houses " + seed);
    assert.strictEqual(g.hotelBank + built.filter((n) => n === 4).length, 12, "hotels " + seed);
    assert(Object.values(g.owner).every((o) => !g.players[o].bankrupt), "owner " + seed);
  }
  if (g.phase === "over") finished++;
  else assert(seed % 2 === 0, "เกมจำกัดรอบต้องจบ seed " + seed);
}
console.log("ผ่านทั้งหมด · เกมที่จบ", finished, "/ 600");
