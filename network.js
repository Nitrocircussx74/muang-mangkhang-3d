/* PeerJS + ห้อง · Host ถือ state จริง เครื่องเพื่อนส่งได้แค่ "คำสั่ง" แล้วรับภาพรวมกลับ */
(function () {
  "use strict";

  const PREFIX = "muangmk3d-", MAX_SEATS = 6;
  const PING_MS = 3000, TIMEOUT_MS = 15000, BOT_MS = 900, ANIM_MS = 4000, FALL_MS = 7000, AUTO_MS = 8000, AUTO_PHASES = ["takeover", "end", "fork"], STEP_MS = 230, RETRY_MS = 3000, MAX_RETRY = 30;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const randomText = (n) =>
    Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => ALPHABET[x % ALPHABET.length]).join("");
  const cleanName = (name) => String(name || "").trim().slice(0, 16) || "ผู้เล่น";
  const cleanCode = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  const CHAT_LENGTH = 120, CHAT_KEEP = 50, CHAT_BURST = 5, CHAT_WINDOW_MS = 10000;
  const cleanChat = (text) => (typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, CHAT_LENGTH) : "");
  /** คืน false เมื่อส่งเกิน CHAT_BURST ข้อความใน CHAT_WINDOW_MS */
  function chatLimiter() {
    let sent = [];
    return () => {
      const recent = sent.filter((at) => Date.now() - at < CHAT_WINDOW_MS), allowed = recent.length < CHAT_BURST;
      sent = allowed ? [...recent, Date.now()] : recent;
      return allowed;
    };
  }

  const store = {
    get(area, key) { try { return JSON.parse(window[area].getItem(key)); } catch (e) { return null; } },
    set(area, key, value) {
      try { window[area].setItem(key, JSON.stringify(value)); }
      catch (e) { console.warn("บันทึกในเบราว์เซอร์ไม่ได้", e); }
    },
  };

  const hasHostRecord = (code) => !!store.get("localStorage", "mm3_host_" + code);
  const isHostTab = (code) => !!store.get("sessionStorage", "mm3_ishost_" + code);

  // ---------- Host ----------
  function createHost({ code, name, onView, onStatus, onChat }) {
    const resumed = !!code;
    const roomCode = code || randomText(6);
    const key = "mm3_host_" + roomCode;
    const saved = resumed ? store.get("localStorage", key) : null;
    // seats[0] = host เสมอ · token ไม่เคยถูกส่งให้เครื่องอื่น
    let seats = saved ? saved.seats.map((s, i) => ({ ...s, connected: i === 0 }))
      : [{ name: cleanName(name), token: randomText(20), bot: false, connected: true }];
    let game = saved ? saved.game : null;
    let maxRounds = saved ? saved.maxRounds : 0;
    let turnLimit = saved?.turnLimit || 0;
    let deadline = 0, clockKey = "", clockTimer = null, sceneMs = 0;
    const links = new Map(); // conn -> { token, seen }
    let peer = null, botTimer = null, retries = 0, closed = false;
    let chat = [];
    const limiters = new Map(); // token -> ตัวจำกัดความถี่แชต

    const seatOf = (token) => seats.findIndex((s) => s.token === token);
    const view = (you) => ({
      code: roomCode, you, isHost: you === 0, maxRounds,
      timeLeft: deadline ? Math.max(0, deadline - Date.now()) : null,
      seats: seats.map(({ name: n, bot, connected, character }) => ({ name: n, bot, connected, character })),
      game: game && { ...game, decks: undefined }, // ไม่เปิดลำดับการ์ดให้ใครเห็น
    });

    function send(conn, msg) {
      if (conn.open) conn.send(msg);
    }
    function sync() {
      armClock();
      store.set("localStorage", key, { seats, game, maxRounds, turnLimit });
      links.forEach((link, conn) => {
        const i = seatOf(link.token);
        if (i >= 0) send(conn, { t: "view", view: view(i) });
      });
      onView(view(0));
      scheduleBot();
    }
    // นับใหม่เฉพาะเมื่อถึงการตัดสินใจใหม่ การสร้างหรือจำนองระหว่างนั้นไม่ต่อเวลา
    function armClock() {
      clearTimeout(clockTimer);
      const id = game ? Game.actor(game) : null;
      const auto = !!game && AUTO_PHASES.includes(game.phase);
      if ((!turnLimit && !auto) || id === null || seats[id].bot) { deadline = 0; clockKey = ""; return; }
      const next = [id, game.phase, game.rollSeq, game.auction?.bid, game.auction?.bidders.length].join(":");
      if (next !== clockKey) { clockKey = next; deadline = Date.now() + (auto ? AUTO_MS + sceneMs : turnLimit * 1000 + ANIM_MS) + fallTime(); }
      clockTimer = setTimeout(() => act(id, Game.timeoutAction(game)), Math.max(BOT_MS, deadline - Date.now()));
    }
    const fallTime = () => (game.events || []).filter((e) => e.kind === "bankrupt").length * FALL_MS;
    function scheduleBot() {
      clearTimeout(botTimer);
      if (!game) return;
      const id = Game.actor(game);
      if (id === null || !seats[id].bot) return;
      botTimer = setTimeout(() => act(id, Game.botAction(game)), BOT_MS + fallTime());
    }
    function sceneTime(before, after) {
      const steps = after.walk && after.walk.seq !== before.walk?.seq ? after.walk.path.length : 0;
      return (before.rollSeq === after.rollSeq ? 0 : ANIM_MS) + steps * STEP_MS;
    }
    function act(id, action) {
      const result = Game.apply(game, id, action);
      if (!result.ok) return false;
      sceneMs = sceneTime(game, result.state);
      game = result.state;
      sync();
      return true;
    }

    function choose(i, character) {
      if (game || !seats[i] || !Number.isInteger(character) || character < 0 || character > 5) return;
      if (seats.some((s, n) => n !== i && s.character === character)) return;
      seats[i].character = character;
      sync();
    }

    /** ชื่อซ้ำกับที่นั่งอื่นให้เติมเลขต่อท้าย */
    function uniqueName(wanted, self) {
      let unique = wanted;
      for (let n = 2; seats.some((s, i) => i !== self && s.name === unique); n++) unique = wanted.slice(0, 13) + " " + n;
      return unique;
    }
    // เปลี่ยนได้เฉพาะห้องรอ เพราะเกมที่เริ่มแล้วใช้ชื่อเดิมตอนต่อกลับเข้ามา
    function rename(i, name) {
      const wanted = String(name || "").trim().slice(0, 16);
      if (game || !seats[i] || !wanted) return;
      seats[i].name = uniqueName(wanted, i);
      sync();
    }

    function talk(i, raw) {
      const text = cleanChat(raw), { token, name: from } = seats[i];
      if (!limiters.has(token)) limiters.set(token, chatLimiter());
      if (!text || !limiters.get(token)()) return false;
      const item = { id: Math.max(Date.now(), (chat.at(-1)?.id ?? 0) + 1), seat: i, name: from, text };
      chat = [...chat, item].slice(-CHAT_KEEP);
      links.forEach((_, conn) => send(conn, { t: "chat", items: [item] }));
      onChat([item]);
      return true;
    }

    function hello(conn, msg) {
      let i = typeof msg.token === "string" ? seatOf(msg.token) : -1;
      // token จาก localStorage ของแท็บอื่นที่ยังเล่นอยู่ = คนใหม่ ไม่ใช่การรีเฟรช
      if (i === 0 || (i > 0 && !msg.sameTab && seats[i].connected)) i = -1;
      if (i < 0) {
        const wanted = cleanName(msg.name);
        if (game) i = seats.findIndex((s, n) => n > 0 && !s.connected && s.name === wanted);
        else if (seats.length < MAX_SEATS) {
          i = seats.push({ name: uniqueName(wanted, -1), token: randomText(20), bot: false, connected: true }) - 1;
        }
        if (i < 0) {
          send(conn, { t: "reject", reason: game ? "เกมเริ่มแล้ว (ถ้าเคยอยู่ในห้อง ให้ใช้ชื่อเดิม)" : "ห้องเต็มแล้ว (สูงสุด 6 คน)" });
          return;
        }
      }
      links.forEach((link, other) => {
        if (other !== conn && link.token === seats[i].token) { links.delete(other); other.close(); }
      });
      links.set(conn, { token: seats[i].token, seen: Date.now() });
      seats[i].connected = true;
      seats[i].bot = false;
      send(conn, { t: "welcome", token: seats[i].token });
      if (chat.length) send(conn, { t: "chat", items: chat, history: true });
      sync();
    }

    function drop(conn) {
      const link = links.get(conn);
      if (!link) return;
      links.delete(conn);
      const i = seatOf(link.token);
      if (i > 0) { seats[i].connected = false; sync(); }
    }

    function onData(conn, msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "hello") return hello(conn, msg);
      const link = links.get(conn);
      if (!link) return;
      link.seen = Date.now();
      if (msg.t === "ping") return send(conn, { t: "pong" });
      const i = seatOf(link.token);
      if (msg.t === "pick" && i >= 0) return choose(i, msg.character);
      if (msg.t === "rename" && i >= 0) return rename(i, msg.name);
      if (msg.t === "chat" && i >= 0) return talk(i, msg.text);
      // v ต้องตรง กันคำสั่งซ้ำ/คำสั่งค้างจากภาพเก่า
      if (msg.t === "action" && game && i >= 0 && msg.v === game.version) act(i, msg.action);
    }

    function open() {
      peer = new Peer(PREFIX + roomCode);
      peer.on("open", () => {
        retries = 0;
        store.set("sessionStorage", "mm3_ishost_" + roomCode, true);
        onStatus("online", "ห้องออนไลน์");
        sync();
      });
      peer.on("connection", (conn) => {
        conn.on("data", (msg) => onData(conn, msg));
        conn.on("close", () => drop(conn));
        conn.on("error", () => drop(conn));
      });
      peer.on("disconnected", () => {
        onStatus("offline", "หลุดจากเซิร์ฟเวอร์จับคู่ กำลังต่อใหม่");
        setTimeout(() => { if (!closed && !peer.destroyed) peer.reconnect(); }, RETRY_MS);
      });
      peer.on("error", (err) => {
        // หลังรีเฟรช รหัสเดิมอาจยังไม่ถูกปล่อย ต้องรอแล้วลองใหม่
        if (err.type === "unavailable-id" && retries < MAX_RETRY) {
          retries += 1;
          onStatus("offline", "รอเปิดห้องเดิมอีกครั้ง (" + retries + ")");
          peer.destroy();
          setTimeout(open, RETRY_MS);
        } else onStatus("error", "เชื่อมต่อไม่ได้: " + err.type);
      });
    }

    const watchdog = setInterval(() => {
      links.forEach((link, conn) => {
        if (Date.now() - link.seen > TIMEOUT_MS) { drop(conn); conn.close(); }
      });
    }, PING_MS);

    open();

    return {
      action: (action) => game && act(0, action),
      pick: (character) => choose(0, character),
      rename: (name) => rename(0, name),
      chat: (text) => talk(0, text),
      start(rounds, limit, size) {
        if (game && game.phase !== "over") return;
        seats = seats.filter((s) => s.connected || s.bot);
        if (seats.length < 2) return onView(view(0));
        maxRounds = rounds;
        turnLimit = limit;
        clockKey = "";
        game = Game.createGame(seats.map((s) => s.name), { maxRounds, size, characters: seats.map((s) => s.character) });
        sync();
      },
      takeover(i) {
        if (game && i > 0 && seats[i] && !seats[i].connected) { seats[i].bot = true; sync(); }
      },
      kick(i) { // เฉพาะในห้องรอ
        if (!game && i > 0 && seats[i] && !seats[i].connected) { seats.splice(i, 1); sync(); }
      },
      close() { closed = true; clearInterval(watchdog); clearTimeout(botTimer); clearTimeout(clockTimer); if (peer) peer.destroy(); },
    };
  }

  // ---------- ผู้ร่วมเล่น ----------
  function joinRoom({ code, name, onView, onStatus, onChat }) {
    const key = "mm3_token_" + code;
    const allowChat = chatLimiter();
    let peer = null, conn = null, lastSeen = Date.now(), version = 0, closed = false, retryTimer = null;

    function retry(text) {
      if (closed || retryTimer) return;
      onStatus("offline", text);
      retryTimer = setTimeout(() => { retryTimer = null; connect(); }, RETRY_MS);
    }
    function connect() {
      const old = peer;
      peer = null; // ให้ event close ของตัวเก่าไม่สั่งต่อใหม่ซ้อน
      if (old) old.destroy();
      const current = new Peer();
      peer = current;
      lastSeen = Date.now();
      current.on("open", () => {
        const c = current.connect(PREFIX + code, { reliable: true });
        conn = c;
        c.on("open", () => {
          const sameTab = store.get("sessionStorage", key);
          c.send({ t: "hello", name: cleanName(name), token: sameTab || store.get("localStorage", key), sameTab: !!sameTab });
        });
        c.on("data", onData);
        c.on("close", () => { if (peer === current) retry("หลุดจาก Host กำลังต่อใหม่"); });
      });
      current.on("error", (err) => {
        if (peer !== current) return;
        retry(err.type === "peer-unavailable" ? "ยังไม่พบห้อง " + code + " กำลังลองใหม่" : "เชื่อมต่อไม่ได้ (" + err.type + ") กำลังลองใหม่");
      });
    }
    function onData(msg) {
      lastSeen = Date.now();
      if (msg.t === "welcome") {
        store.set("sessionStorage", key, msg.token);
        store.set("localStorage", key, msg.token);
        onStatus("online", "เชื่อมต่อกับ Host แล้ว");
      } else if (msg.t === "view") {
        version = msg.view.game ? msg.view.game.version : 0;
        onView(msg.view);
      } else if (msg.t === "chat") onChat(msg.items, !!msg.history);
      else if (msg.t === "reject") {
        closed = true;
        onStatus("error", msg.reason);
        peer.destroy();
      }
    }

    const heartbeat = setInterval(() => {
      if (closed) return;
      if (conn && conn.open) conn.send({ t: "ping" });
      if (Date.now() - lastSeen > TIMEOUT_MS) retry("Host ไม่ตอบ กำลังต่อใหม่");
    }, PING_MS);

    onStatus("offline", "กำลังเชื่อมต่อ");
    connect();

    return {
      action(action) { if (conn && conn.open) conn.send({ t: "action", action, v: version }); },
      pick(character) { if (conn && conn.open) conn.send({ t: "pick", character }); },
      chat(text) {
        if (!conn?.open || !cleanChat(text) || !allowChat()) return false;
        conn.send({ t: "chat", text: cleanChat(text) });
        return true;
      },
      rename(next) { if (conn && conn.open) conn.send({ t: "rename", name: next }); },
      close() { closed = true; clearInterval(heartbeat); clearTimeout(retryTimer); if (peer) peer.destroy(); },
    };
  }

  window.Net = { CHAT_LENGTH, AUTO_MS, AUTO_PHASES, createHost, joinRoom, cleanCode, cleanName, hasHostRecord, isHostTab };
})();
