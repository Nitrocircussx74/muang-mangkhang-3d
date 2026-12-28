import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const ORIGIN = "https://game.example";
const iceServers = [{ urls: ["turn:relay.example:3478"], username: "u", credential: "c" }];
const env = (allowed = true) => ({ ALLOWED_ORIGIN: ORIGIN, TURN_KEY_ID: "fake-id", TURN_KEY_API_TOKEN: "fake-token", LIMITER: { limit: async () => ({ success: allowed }) } });
const ask = (init = {}) => new Request("https://worker.example/", { headers: { Origin: ORIGIN }, ...init });

function fakeCloudflare(t, response) {
  const fake = t.mock.method(globalThis, "fetch", async () => response);
  t.mock.method(console, "error", () => {});
  return fake.mock;
}

test("เว็บเกมขอได้ และรหัสหลักไม่หลุดไปในคำตอบ", async (t) => {
  const calls = fakeCloudflare(t, Response.json({ iceServers }, { status: 201 }));
  const res = await worker.fetch(ask(), env());
  const text = await res.text();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.deepEqual(JSON.parse(text), { iceServers });
  assert.ok(!text.includes("fake-token"));
  const [url, init] = calls.calls[0].arguments;
  assert.ok(url.endsWith("/fake-id/credentials/generate-ice-servers"));
  assert.equal(init.headers.Authorization, "Bearer fake-token");
});

for (const [name, request, allowed, status] of [
  ["เว็บอื่น", ask({ headers: { Origin: "https://evil.example" } }), true, 403],
  ["ไม่มี Origin", ask({ headers: {} }), true, 403],
  ["ไม่ใช่ GET", ask({ method: "POST" }), true, 405],
  ["ถี่เกิน", ask(), false, 429],
]) test(`${name} ได้ ${status} และไม่เรียก Cloudflare`, async (t) => {
  const calls = fakeCloudflare(t, Response.json({ iceServers }));
  assert.equal((await worker.fetch(request, env(allowed))).status, status);
  assert.equal(calls.callCount(), 0);
});

test("Cloudflare ล่ม ได้ 502", async (t) => {
  fakeCloudflare(t, new Response("no", { status: 401 }));
  assert.equal((await worker.fetch(ask(), env())).status, 502);
});
