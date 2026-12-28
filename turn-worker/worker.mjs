const TTL_SECONDS = 43200;
const API = "https://rtc.live.cloudflare.com/v1/turn/keys/";

export default {
  async fetch(request, env) {
    if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return new Response("forbidden", { status: 403 });
    const headers = { "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN, "Vary": "Origin", "Cache-Control": "no-store" };
    if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers });

    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await env.LIMITER.limit({ key: ip });
    if (!success) return new Response("too many requests", { status: 429, headers });

    const res = await fetch(`${API}${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: TTL_SECONDS }),
    });
    if (!res.ok) {
      console.error("Cloudflare TURN ตอบ", res.status);
      return new Response("turn unavailable", { status: 502, headers });
    }
    const { iceServers } = await res.json();
    return Response.json({ iceServers }, { headers });
  },
};
