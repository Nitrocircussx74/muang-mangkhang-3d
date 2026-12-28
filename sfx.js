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
    turn: [[1046, 0, 0.3, "triangle", 2.6], [1318, 0.22, 0.3, "triangle", 2.6], [1568, 0.44, 0.7, "triangle", 2.8], [3136, 0.44, 0.5, "sine", 0.8]],
    win: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1046, 0.45, 0.5]],
  };
  SOUNDS.loan = SOUNDS.buy;
  SOUNDS.item = SOUNDS.shield = SOUNDS.card;
  SOUNDS.snow = [[900, 0, 0.12, "triangle"], [500, 0.1, 0.14, "triangle"], [140, 0.26, 0.2, "square", 0.8]];
  SOUNDS.bankrupt = SOUNDS.lost = SOUNDS.jail;
  SOUNDS.chat = [[1175, 0, 0.07, "sine", 0.7], [1568, 0.07, 0.12, "sine", 0.7]];
  SOUNDS.slip = [[1400, 0, 0.08, "square", 0.5], [900, 0.1, 0.16, "triangle"], [500, 0.24, 0.3, "triangle"]];
  SOUNDS.crack = [[2100, 0, 0.04, "square", 0.6], [1500, 0.07, 0.04, "square", 0.6], [2400, 0.2, 0.05, "square", 0.5]];
  SOUNDS.floe = [...SOUNDS.crack, [1700, 0.4, 0.05, "square", 0.6], [420, 1.1, 0.18, "triangle"], [260, 1.24, 0.24, "triangle"], [140, 1.42, 0.4, "triangle"]];
  SOUNDS.splash = SOUNDS.pay;
  SOUNDS.refund = SOUNDS.gain;
  SOUNDS.fanfare = [[523, 0, 0.16], [523, 0.17, 0.12], [523, 0.3, 0.12], [698, 0.43, 0.4], [659, 0.85, 0.16], [698, 1.02, 0.16], [784, 1.19, 0.4], [880, 1.62, 0.16],
    [988, 1.79, 0.16], [1046, 1.96, 1.1], [659, 1.96, 1.1, "triangle", 0.7], [784, 1.96, 1.1, "triangle", 0.7], [262, 1.96, 1.1, "triangle"]];
  SOUNDS.coins = Array.from({ length: 14 }, (_, i) => [1900 + ((i * 7) % 5) * 260, 0.35 + i * 0.09, 0.09, "triangle", 0.5]);

  const NOTE = {
    F2: 87, G2: 98, A2: 110, C3: 131, D3: 147, E3: 165,
    C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047,
  };
  // หนึ่งห้อง = [เบส, ทำนอง 8 จังหวะ] · "-" คือเงียบ
  const BARS = [
    ["C3", "E5 - G5 - C6 - G5 -"], ["A2", "A5 - G5 E5 - - C5 -"], ["F2", "F5 - A5 - C6 - A5 -"], ["G2", "G5 - - B5 D5 - - -"],
    ["C3", "E5 E5 G5 - E5 - C5 -"], ["E3", "B5 - G5 - E5 - G5 -"], ["F2", "A5 - F5 A5 - C6 A5 -"], ["G2", "G5 - D5 - G5 - - -"],
    ["A2", "C6 - - A5 E5 - A5 -"], ["E3", "G5 - B5 - G5 E5 - -"], ["F2", "F5 G5 A5 - F5 - C5 -"], ["C3", "E5 - G5 - E5 - - -"],
    ["D3", "D5 - F5 - A5 - F5 -"], ["G2", "B5 - A5 - G5 - D5 -"], ["C3", "C6 - G5 E5 - G5 C6 -"], ["G2", "D5 - E5 - D5 - - -"],
  ];
  const BEAT = 0.25;

  const DUCKED = 0.25;
  let ctx = null, timer = null, band = null, musicLevel = 1;
  const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { console.warn("จำค่าเสียงไม่ได้", e); } };
  const state = { sound: read("mm_sound", "1") === "1", music: read("mm_music", "1") === "1" };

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
    BARS.forEach(([bass, melody], bar) => {
      const start = bar * 8 * BEAT;
      melody.split(" ").forEach((n, i) => { if (NOTE[n]) tone(NOTE[n], start + i * BEAT, BEAT * 1.7, "sine", 0.28, band); });
      [0, 4].forEach((i) => tone(NOTE[bass], start + i * BEAT, BEAT * 3.5, "triangle", 0.45, band));
      [2, 6].forEach((i) => tone(NOTE[bass] * 3, start + i * BEAT, BEAT * 1.2, "triangle", 0.12, band));
      for (let i = 0; i < 8; i++) tone(i % 2 ? 5200 : 4600, start + i * BEAT, 0.05, "square", 0.025, band); // กระดิ่งเลื่อน
    });
  }
  function syncMusic() {
    const wanted = state.music && ctx;
    if (wanted && !timer) {
      band = ctx.createGain();
      band.gain.value = musicLevel;
      band.connect(ctx.destination);
      loop();
      timer = setInterval(loop, BARS.length * 8 * BEAT * 1000);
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
      // เสียงถึงตาต้องดังแม้อยู่แท็บอื่น เสียงอื่นเงียบตอนซ่อนแท็บ
      const alert = name === "turn";
      if (!state.sound || !ctx || (document.hidden && !alert)) return;
      if (alert) {
        ctx.resume();
        if (band) { // หรี่เพลงให้กระดิ่งเด่น
          band.gain.cancelScheduledValues(ctx.currentTime);
          band.gain.setValueAtTime(0.2, ctx.currentTime);
          band.gain.linearRampToValueAtTime(musicLevel, ctx.currentTime + 1.8);
        }
      }
      (SOUNDS[name] || []).forEach((args) => tone(...args));
    },
    duck(on) {
      const next = on ? DUCKED : 1;
      if (next === musicLevel) return;
      musicLevel = next;
      if (!band) return;
      band.gain.cancelScheduledValues(ctx.currentTime);
      band.gain.setTargetAtTime(musicLevel, ctx.currentTime, on ? 0.08 : 0.5);
    },
    toggle(key) {
      state[key] = !state[key];
      write("mm_" + key, state[key] ? "1" : "0");
      unlock();
    },
  };
  document.addEventListener("pointerdown", unlock);
})();
