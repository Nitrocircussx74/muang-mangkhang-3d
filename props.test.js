const test = require("node:test"), assert = require("node:assert"), path = require("node:path"), { pathToFileURL } = require("node:url");
const Game = require("./game-logic.js");

test("ช่องพิเศษทุกแบบในทุกแผนที่มีของ 3D ตั้งบนช่อง", async () => {
  const { createProps } = await import(pathToFileURL(path.join(__dirname, "props.js")));
  const props = createProps({});
  const types = new Set(Object.values(Game.BOARDS).flat().map((t) => t.type).filter((type) => type !== "street"));
  assert.ok(types.size > 9);
  assert.deepStrictEqual([...types].filter((type) => !props[type]), []);
});
