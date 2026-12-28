const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const Game = require("./game-logic.js");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const names = (text) => [...text.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
const icons = read("icons.js"), page = read("index.html"), scene = read("scene3d.js");
const art = names(icons.match(/const ART = \[([^\]]*)\]/)[1]);
const lines = [...icons.match(/const LINES = \{([\s\S]*?)\n  \};/)[1].matchAll(/^    (\w+):/gm)].map((m) => m[1]);

test("ของขวัญ ไอเทม และช่องกระดานใช้ภาพที่มีอยู่จริง", () => {
  const used = [...Game.GIFTS, ...Object.values(Game.ITEMS)].map((x) => x.icon);
  const tiles = names(scene.match(/const ICONS = \{([^}]*)\}/)[1]);
  assert.deepStrictEqual([...used, ...tiles].filter((name) => !art.includes(name)), []);
});

test("ไอคอนทุกตัวที่หน้าเว็บเรียกมีอยู่จริง", () => {
  const called = (fn, attr) => [...page.matchAll(new RegExp(`\\b${fn}\\("(\\w+)"|data-${attr}="(\\w+)"`, "g"))].map((m) => m[1] ?? m[2]);
  assert.ok(called("line", "ico").length > 20);
  assert.deepStrictEqual(called("line", "ico").filter((name) => !lines.includes(name)), []);
  assert.deepStrictEqual(called("art", "art").filter((name) => !art.includes(name)), []);
});

test("ไม่มี emoji ในหน้าเว็บ กติกา และข้อความในเกม", () => {
  const files = fs.readdirSync(__dirname).filter((f) => /\.(js|css|html)$/.test(f));
  const found = files.filter((f) => /\p{Extended_Pictographic}/u.test(read(f)));
  assert.deepStrictEqual(found, []);
});
