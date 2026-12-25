/* เสียงและเพลงสังเคราะห์ด้วย WebAudio · ทำนองแต่งเองสำหรับเกมนี้ */
(function () {
  "use strict";

  const SOUNDS = { // [ความถี่, เริ่มที่วินาที, ยาว, รูปคลื่น, ความดัง]
    dice: [[180, 0, 0.05, "square"], [240, 0.09, 0.05, "square"], [160, 0.19, 0.05, "square"], [210, 0.3, 0.07, "square"]],
    hop: [[520, 0, 0.06, "triangle", 0.5]],
    gain: [[660, 0, 0.1], [880, 0.09, 0.12], [1320, 0.18, 0.2]],
    pay: [[440, 0, 0.12, "triangle"], [330, 0.11, 0.14, "triangle"], [220, 0.23, 0.25, "triangle"]],
    buy: [[523, 0, 0.1], [784, 0.1, 0.2]],
    build: [[200, 0, 0.06, "square"], [200, 0.13, 0.06, "square"], [600, 0.27, 0.18]],
    card: [[988, 0, 0.09], [1175, 0.08, 0.09], [1568, 0.16, 0.22]],
    jail: [[300, 0, 0.3, "sawtooth", 0.4], [200, 0.25, 0.4, "sawtooth", 0.4]],
    turn: [[784, 0, 0.14], [1046, 0.14, 0.26]],
    win: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1046, 0.45, 0.5]],
  };
  SOUNDS.bankrupt = SOUNDS.jail;

  const NOTE = { C: 262, D: 294, E: 330, F: 349, G: 392, A: 440, B: 494, c: 523, d: 587, e: 659, "-": 0 };
  const TUNE = "G-ceG-A-G-e---F-AcF-G-E-C---D-FAd-c-B-G---c-e-d-B-c-------";
  const BEAT = 0.2;

  let ctx = null, timer = null, band = null;
  const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { console.warn("จำค่าเสียงไม่ได้", e); } };
  const state = { sound: read("mm_sound", "1") === "1", music: read("mm_music", "0") === "1" };

  function tone(freq, at, length, type = "sine", volume = 1, out = ctx.destination) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), start = ctx.currentTime + at;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12 * volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  function loop() {
    [...TUNE].forEach((n, i) => { if (NOTE[n]) tone(NOTE[n], i * BEAT, BEAT * 1.8, "sine", 0.3, band); });
  }
  function syncMusic() {
    const wanted = state.music && ctx;
    if (wanted && !timer) {
      band = ctx.createGain();
      band.connect(ctx.destination);
      loop();
      timer = setInterval(loop, TUNE.length * BEAT * 1000);
    }
    if (!wanted && timer) { clearInterval(timer); timer = null; band.disconnect(); } // ตัดโน้ตที่ตั้งคิวไว้แล้วด้วย
  }
  // เบราว์เซอร์ยอมให้มีเสียงหลังผู้ใช้คลิกแล้วเท่านั้น
  function unlock() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    syncMusic();
  }

  window.Sfx = {
    state,
    unlock,
    play(name) {
      if (!state.sound || !ctx || document.hidden) return;
      (SOUNDS[name] || []).forEach((args) => tone(...args));
    },
    toggle(key) {
      state[key] = !state[key];
      write("mm_" + key, state[key] ? "1" : "0");
      unlock();
    },
  };
  document.addEventListener("pointerdown", unlock);
})();
