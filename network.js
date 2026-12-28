/* PeerJS + ห้อง · Host ถือ state จริง เครื่องเพื่อนส่งได้แค่ "คำสั่ง" แล้วรับภาพรวมกลับ */
(function network() {
  "use strict";

  const PREFIX = "muangmk3d-", MAX_SEATS = 6;
  const PING_MS = 3000, TIMEOUT_MS = 15000, FALL_MS = 7000, AUTO_MS = 8000, AUTO_PHASES = ["takeover", "end", "fork"], MELT_MS = 3500, RETRY_MS = 3000, MAX_RETRY = 30, FAST_BOT_MS = 250;
  const PACE = { person: { think: 900, roll: 4000, step: 300 }, bot: { think: 500, roll: 2600, step: 180 } };
  const BOT_NAMES = ["เอลฟ์จิ๋ว", "ลุงหิมะ", "กวางแดง", "ป้าคุกกี้", "กวินน้อย"], BOT_LEVELS = ["normal", "hard"], CHARACTERS = 6;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const randomText = (n) =>
    Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => ALPHABET[x % ALPHABET.length]).join("");
  const cleanName = (name) => String(name || "").trim().slice(0, 16) || "ผู้เล่น";
  const cleanCode = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  /** ลายนิ้วมือของโค้ดกติกาและโปรโตคอล เครื่องที่ค่าไม่ตรงกันคือเปิดเว็บคนละรุ่น */
  function fingerprint(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(36);
  }
  const BUILD = fingerprint(Game.source() + String(network));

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

  const ICE_URL = "", ICE_WAIT_MS = 4000, ICE_KEEP_MS = 3600000;
  let ice = null;
  /** คืน undefined เมื่อขอไม่ได้ เพื่อให้ PeerJS ใช้ค่าตั้งต้นและยังต่อตรงได้ */
  async function peerOptions() {
    if (!ICE_URL) return undefined;
    if (ice && Date.now() - ice.at < ICE_KEEP_MS) return ice.options;
    try {
      const res = await fetch(ICE_URL, { signal: AbortSignal.timeout(ICE_WAIT_MS) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const { iceServers } = await res.json();
      if (!Array.isArray(iceServers) || !iceServers.length) throw new Error("ไม่มี iceServers");
      ice = { at: Date.now(), options: { config: { iceServers } } };
      return ice.options;
    } catch (err) {
      console.warn("ขอเซิร์ฟเวอร์ตัวกลางไม่ได้ จะต่อตรงอย่างเดียว", err);
      return undefined;
    }
  }

  const hasHostRecord = (code) => !!store.get("localStorage", "mm3_host_" + code);
  const isHostTab = (code) => !!store.get("sessionStorage", "mm3_ishost_" + code);

  // ---------- Host ----------
  function createHost({ code, name, bots = 0, onView, onStatus, onChat, onVoice }) {
    const resumed = !!code;
    const roomCode = code || randomText(6);
    const key = "mm3_host_" + roomCode;
    const saved = resumed ? store.get("localStorage", key) : null;
    // seats[0] = host เสมอ · token ไม่เคยถูกส่งให้เครื่องอื่น
    let seats = saved ? saved.seats.map((s, i) => ({ ...s, connected: i === 0 }))
      : [{ name: cleanName(name), token: randomText(20), bot: false, connected: true }];
    let game = saved ? saved.game : null;
    let maxRounds = saved ? saved.maxRounds : 0;
    let size = saved?.size || game?.size || "large";
    let turnLimit = saved?.turnLimit || 0;
    let botLevel = saved?.botLevel || "normal", fast = false;
    let deadline = 0, clockKey = "", clockTimer = null, sceneMs = 0, brisk = false;
    const links = new Map(); // conn -> { token, seen }
    let peer = null, botTimer = null, retries = 0, closed = false;
    let chat = [];
    const mics = new Set(), calls = new Map();
    let talking = new Set(), hostMic = null, stopHearing = null, voiceSent = "";
    const mixer = Voice.createMixer((now) => { talking = now; syncVoice(); });
    const limiters = new Map(); // token -> ตัวจำกัดความถี่แชต

    const seatOf = (token) => seats.findIndex((s) => s.token === token);
    const onlyBotsLeft = () => !!game && game.phase !== "over" && game.players.every((p) => p.bankrupt || seats[p.id].bot);
    const view = (you) => ({
      code: roomCode, you, isHost: you === 0, size, maxRounds, botLevel, fast, brisk, onlyBotsLeft: onlyBotsLeft(),
      timeLeft: deadline ? Math.max(0, deadline - Date.now()) : null,
      seats: seats.map(({ name: n, bot, robot, connected, character, stale }) => ({ name: n, bot, robot, connected, character, stale: !!stale && connected })),
      game: game && { ...game, decks: undefined }, // ไม่เปิดลำดับการ์ดให้ใครเห็น
    });

    function send(conn, msg) {
      if (conn.open) conn.send(msg);
    }
    const voiceView = (you) => ({
      mics: seats.map((s) => mics.has(s.token)),
      talking: seats.map((s) => mics.has(s.token) && talking.has(s.token)),
      muted: seats.map((s) => mixer.isMuted(seats[you].token, s.token)),
    });
    function syncVoice() {
      links.forEach((link, conn) => {
        const i = seatOf(link.token);
        if (i < 0) return;
        const voice = voiceView(i), text = JSON.stringify(voice);
        if (text === link.voice) return;
        link.voice = text;
        send(conn, { t: "voice", voice });
      });
      const voice = voiceView(0), text = JSON.stringify(voice);
      if (text === voiceSent) return;
      voiceSent = text;
      onVoice(voice);
    }
    function setMic(token, on) {
      if (on) mics.add(token); else mics.delete(token);
      if (on && !stopHearing) stopHearing = Voice.listen(mixer.addEar(seats[0].token));
      syncVoice();
    }
    async function hostMicrophone(on) {
      if (on === !!hostMic) return;
      if (on) {
        const stream = await Voice.openMic();
        if (closed) return Voice.closeMic(stream);
        hostMic = stream;
        mixer.addVoice(seats[0].token, stream);
      } else {
        mixer.removeVoice(seats[0].token);
        Voice.closeMic(hostMic);
        hostMic = null;
      }
      setMic(seats[0].token, on);
    }
    function hangUp(token) {
      const call = calls.get(token);
      calls.delete(token);
      mixer.removeVoice(token);
      mixer.removeEar(token);
      call?.close();
    }
    function onCall(call) {
      const token = [...links].find(([conn]) => conn.peer === call.peer)?.[1].token;
      if (!token) return call.close();
      hangUp(token);
      calls.set(token, call);
      call.on("stream", (stream) => { if (calls.get(token) === call) mixer.addVoice(token, stream); });
      call.on("close", () => { if (calls.get(token) === call) hangUp(token); });
      call.on("error", (err) => console.warn("สายเสียงผิดพลาด", err));
      call.answer(mixer.addEar(token));
    }
    function mute(i, target, on) {
      if (!seats[i] || !seats[target] || i === target) return;
      mixer.mute(seats[i].token, seats[target].token, !!on);
      syncVoice();
    }

    function sync() {
      armClock();
      store.set("localStorage", key, { seats, game, size, maxRounds, turnLimit, botLevel });
      links.forEach((link, conn) => {
        const i = seatOf(link.token);
        if (i >= 0) send(conn, { t: "view", view: view(i) });
      });
      onView(view(0));
      syncVoice();
      scheduleBot();
    }
    // นับใหม่เฉพาะเมื่อถึงการตัดสินใจใหม่ การสร้างหรือจำนองระหว่างนั้นไม่ต่อเวลา
    function armClock() {
      clearTimeout(clockTimer);
      const id = game ? Game.actor(game) : null;
      const auto = !!game && AUTO_PHASES.includes(game.phase);
      if ((!turnLimit && !auto) || id === null || seats[id].bot) { deadline = 0; clockKey = ""; return; }
      const next = [id, game.phase, game.rollSeq, game.auction?.bid, game.auction?.bidders.length].join(":");
      if (next !== clockKey) { clockKey = next; deadline = Date.now() + (auto ? AUTO_MS + sceneMs : turnLimit * 1000 + PACE.person.roll) + fallTime(); }
      clockTimer = setTimeout(() => act(id, Game.timeoutAction(game)), Math.max(PACE.person.think, deadline - Date.now()));
    }
    const fallTime = () => (game.events || []).filter((e) => e.kind === "bankrupt").length * FALL_MS;
    function scheduleBot() {
      clearTimeout(botTimer);
      if (!game) return;
      const id = Game.actor(game);
      if (id === null || !seats[id].bot) return;
      const think = seats[id].robot && botLevel === "hard" ? BotHard.action : Game.botAction;
      const pause = fast && onlyBotsLeft() ? FAST_BOT_MS : Math.max(PACE.bot.think, sceneMs);
      botTimer = setTimeout(() => act(id, think(game)), pause + fallTime());
    }
    function sceneTime(before, after, pace) {
      const steps = after.walk && after.walk.seq !== before.walk?.seq ? after.walk.path.length : 0;
      const melting = after.events.some((e) => e.kind === "melt");
      return (before.rollSeq === after.rollSeq ? 0 : pace.roll) + steps * pace.step + (melting ? MELT_MS : 0);
    }
    function act(id, action) {
      const result = Game.apply(game, id, action);
      if (!result.ok) return false;
      brisk = seats[id].bot;
      sceneMs = sceneTime(game, result.state, brisk ? PACE.bot : PACE.person);
      game = result.state;
      sync();
      return true;
    }

    const freeCharacter = () => Array.from({ length: CHARACTERS }, (_, c) => c).find((c) => !seats.some((s) => s.character === c));
    /** ตัวละครที่บอทถืออยู่ คนเลือกได้ บอทย้ายไปใช้ตัวอื่น */
    function choose(i, character) {
      if (game || !seats[i] || !Number.isInteger(character) || character < 0 || character >= CHARACTERS) return;
      const holder = seats.findIndex((s, n) => n !== i && s.character === character);
      if (holder >= 0 && !seats[holder].robot) return;
      seats = seats.map((s, n) => (n === i ? { ...s, character } : n === holder ? { ...s, character: undefined } : s));
      if (holder >= 0) seats[holder].character = freeCharacter();
      sync();
    }

    function seatBot() {
      if (game || seats.length >= MAX_SEATS) return false;
      const name = BOT_NAMES.find((n) => !seats.some((s) => s.name === n)) ?? uniqueName(BOT_NAMES[0], -1);
      seats = [...seats, { name, token: randomText(20), bot: true, robot: true, connected: false, character: freeCharacter() }];
      return true;
    }
    function dropLastBot() {
      const last = seats.findLastIndex((s) => s.robot);
      if (last > 0) seats = seats.filter((_, n) => n !== last);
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
        if (game) i = seats.findIndex((s, n) => n > 0 && !s.connected && !s.robot && s.name === wanted);
        else {
          if (seats.length >= MAX_SEATS) dropLastBot();
          if (seats.length < MAX_SEATS) i = seats.push({ name: uniqueName(wanted, -1), token: randomText(20), bot: false, connected: true }) - 1;
        }
        if (i < 0) {
          send(conn, { t: "reject", reason: game ? "เกมเริ่มแล้ว (ถ้าเคยอยู่ในห้อง ให้ใช้ชื่อเดิม)" : "ห้องเต็มแล้ว (สูงสุด 6 คน)" });
          return;
        }
      }
      links.forEach((link, other) => {
        if (other !== conn && link.token === seats[i].token) { links.delete(other); other.close(); }
      });
      mics.delete(seats[i].token);
      hangUp(seats[i].token);
      links.set(conn, { token: seats[i].token, seen: Date.now() });
      seats[i].connected = true;
      seats[i].bot = false;
      seats[i].stale = msg.build !== BUILD;
      send(conn, { t: "welcome", token: seats[i].token, build: BUILD });
      if (chat.length) send(conn, { t: "chat", items: chat, history: true });
      sync();
    }

    function drop(conn) {
      const link = links.get(conn);
      if (!link) return;
      links.delete(conn);
      mics.delete(link.token);
      hangUp(link.token);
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
      if (msg.t === "mic" && i >= 0) return setMic(link.token, !!msg.on);
      if (msg.t === "mute" && i >= 0) return mute(i, msg.seat, msg.on);
      // v ต้องตรง กันคำสั่งซ้ำ/คำสั่งค้างจากภาพเก่า
      if (msg.t === "action" && game && i >= 0 && msg.v === game.version) act(i, msg.action);
    }

    async function open() {
      const options = await peerOptions();
      if (closed) return;
      peer = new Peer(PREFIX + roomCode, options);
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
      peer.on("call", onCall);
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

    if (!saved) for (let n = 0; n < bots; n++) seatBot();
    open();

    return {
      action: (action) => game && act(0, action),
      pick: (character) => choose(0, character),
      rename: (name) => rename(0, name),
      chat: (text) => talk(0, text),
      mic: hostMicrophone,
      mute: (seat, on) => mute(0, seat, on),
      start(rounds, limit) {
        if (game && game.phase !== "over") return;
        seats = seats.filter((s) => s.connected || s.bot);
        if (seats.length < 2) return onView(view(0));
        maxRounds = rounds;
        turnLimit = limit;
        clockKey = "";
        fast = false;
        sceneMs = 0;
        brisk = false;
        game = Game.createGame(seats.map((s) => s.name), { maxRounds, size, characters: seats.map((s) => s.character) });
        sync();
      },
      takeover(i) {
        if (game && i > 0 && seats[i] && !seats[i].connected) { seats[i].bot = true; sync(); }
      },
      kick(i) { // เฉพาะในห้องรอ
        if (!game && i > 0 && seats[i] && !seats[i].connected) { seats.splice(i, 1); sync(); }
      },
      addBot() { if (seatBot()) sync(); },
      setSize(next) { if (!game && Object.hasOwn(Game.BOARDS, next)) { size = next; sync(); } },
      setBotLevel(level) { if (!game && BOT_LEVELS.includes(level)) { botLevel = level; sync(); } },
      setFast(on) { if (onlyBotsLeft()) { fast = !!on; sync(); } },
      close() { closed = true; clearInterval(watchdog); clearTimeout(botTimer); clearTimeout(clockTimer); Voice.closeMic(hostMic); stopHearing?.(); mixer.close(); if (peer) peer.destroy(); },
    };
  }

  // ---------- ผู้ร่วมเล่น ----------
  function joinRoom({ code, name, onView, onStatus, onChat, onVoice, onStale }) {
    const key = "mm3_token_" + code;
    const allowChat = chatLimiter();
    let peer = null, conn = null, lastSeen = Date.now(), version = 0, closed = false, retryTimer = null;

    let line = null, call = null, mic = null, stopHearing = null, voiceWanted = false, joined = false, attempt = 0;

    function endCall() {
      const old = call;
      call = null;
      stopHearing?.();
      stopHearing = null;
      old?.close();
    }
    function callHostWhenVoiceNeeded() {
      if (closed || call || !joined || !conn?.open || !(mic || voiceWanted)) return;
      line ??= Voice.createLine();
      const current = peer.call(PREFIX + code, line.stream);
      if (!current) return;
      call = current;
      current.on("stream", (stream) => {
        if (call !== current) return;
        stopHearing?.();
        stopHearing = Voice.listen(stream);
      });
      current.on("close", () => {
        if (call !== current) return;
        endCall();
        setTimeout(callHostWhenVoiceNeeded, RETRY_MS);
      });
      current.on("error", (err) => console.warn("สายเสียงผิดพลาด", err));
    }
    async function microphone(on) {
      if (on === !!mic) return;
      if (on) {
        const stream = await Voice.openMic();
        if (closed) return Voice.closeMic(stream);
        mic = stream;
        line ??= Voice.createLine();
        line.plug(stream);
        callHostWhenVoiceNeeded();
      } else {
        line.unplug();
        Voice.closeMic(mic);
        mic = null;
      }
      if (conn?.open) conn.send({ t: "mic", on });
    }

    const PROBLEMS = {
      missing: "ไม่พบห้อง " + code,
      blocked: "เจอห้องแล้ว แต่ต่อถึงเครื่อง Host ไม่ได้",
      silent: "Host ไม่ตอบ",
      lost: "หลุดจาก Host",
      signal: "ต่อเซิร์ฟเวอร์จับคู่ไม่ได้",
    };
    function retry(problem) {
      if (closed || retryTimer) return;
      onStatus("offline", PROBLEMS[problem] + " กำลังลองใหม่", problem);
      retryTimer = setTimeout(() => { retryTimer = null; connect(); }, RETRY_MS);
    }
    function silentProblem() {
      if (joined) return "lost";
      if (!peer?.open) return "signal";
      return conn && !conn.open && conn.peerConnection?.remoteDescription ? "blocked" : "silent";
    }
    async function connect() {
      const old = peer, turn = ++attempt;
      joined = false;
      endCall();
      peer = null; // ให้ event close ของตัวเก่าไม่สั่งต่อใหม่ซ้อน
      conn = null;
      if (old) old.destroy();
      lastSeen = Date.now();
      const options = await peerOptions();
      if (closed || turn !== attempt) return;
      const current = new Peer(undefined, options);
      peer = current;
      lastSeen = Date.now();
      current.on("open", () => {
        const c = current.connect(PREFIX + code, { reliable: true });
        conn = c;
        c.on("open", () => {
          const sameTab = store.get("sessionStorage", key);
          c.send({ t: "hello", build: BUILD, name: cleanName(name), token: sameTab || store.get("localStorage", key), sameTab: !!sameTab });
        });
        c.on("data", onData);
        c.on("error", (err) => {
          console.warn("สายถึง Host ผิดพลาด", err);
          if (peer === current) retry(!joined && err.type === "negotiation-failed" ? "blocked" : "lost");
        });
        c.on("close", () => { if (peer === current) retry("lost"); });
      });
      current.on("error", (err) => {
        if (peer !== current) return;
        console.warn("PeerJS ผิดพลาด", err);
        retry(err.type === "peer-unavailable" ? "missing" : "signal");
      });
    }
    function onData(msg) {
      lastSeen = Date.now();
      if (msg.t === "welcome") {
        store.set("sessionStorage", key, msg.token);
        store.set("localStorage", key, msg.token);
        onStatus("online", "เชื่อมต่อกับ Host แล้ว");
        joined = true;
        onStale(msg.build !== BUILD);
        if (mic) conn.send({ t: "mic", on: true });
        callHostWhenVoiceNeeded();
      } else if (msg.t === "view") {
        version = msg.view.game ? msg.view.game.version : 0;
        onView(msg.view);
      } else if (msg.t === "voice") {
        voiceWanted = msg.voice.mics.some(Boolean);
        onVoice(msg.voice);
        callHostWhenVoiceNeeded();
      } else if (msg.t === "chat") onChat(msg.items, !!msg.history);
      else if (msg.t === "reject") {
        closed = true;
        onStatus("error", msg.reason, "rejected");
        endCall();
        Voice.closeMic(mic);
        mic = null;
        peer.destroy();
      }
    }

    const heartbeat = setInterval(() => {
      if (closed) return;
      if (conn && conn.open) conn.send({ t: "ping" });
      if (Date.now() - lastSeen > TIMEOUT_MS) retry(silentProblem());
    }, PING_MS);

    function reconnect() {
      closed = false;
      clearTimeout(retryTimer);
      retryTimer = null;
      onStatus("offline", "กำลังต่อเข้าห้อง", "connecting");
      connect();
    }
    reconnect();

    return {
      reconnect,
      action(action) { if (conn && conn.open) conn.send({ t: "action", action, v: version }); },
      pick(character) { if (conn && conn.open) conn.send({ t: "pick", character }); },
      mic: microphone,
      mute(seat, on) { if (conn?.open) conn.send({ t: "mute", seat, on }); },
      chat(text) {
        if (!conn?.open || !cleanChat(text) || !allowChat()) return false;
        conn.send({ t: "chat", text: cleanChat(text) });
        return true;
      },
      rename(next) { if (conn && conn.open) conn.send({ t: "rename", name: next }); },
      close() { closed = true; clearInterval(heartbeat); clearTimeout(retryTimer); endCall(); Voice.closeMic(mic); if (peer) peer.destroy(); },
    };
  }

  window.Net = { MAX_SEATS, CHAT_LENGTH, AUTO_MS, AUTO_PHASES, createHost, joinRoom, cleanCode, cleanName, hasHostRecord, isHostTab };
})();
