(function () {
  "use strict";

  const TALK_LEVEL = 0.02, TALK_HOLD_MS = 500, METER_MS = 150;
  const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
  let ctx = null;
  const blocked = new Set();

  function context() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  // เบราว์เซอร์อาจไม่ยอมเล่นเสียงจนกว่าจะมีการกด (เช่นหลังรีเฟรช)
  ["pointerdown", "keydown"].forEach((type) => document.addEventListener(type, () => {
    if (ctx) context();
    blocked.forEach((play) => play());
  }));

  function listen(stream, muted = false) {
    const el = new Audio();
    let stopped = false;
    const play = () => el.play().then(() => blocked.delete(play), () => { if (!stopped) blocked.add(play); });
    el.muted = muted;
    el.srcObject = stream;
    play();
    return () => { stopped = true; blocked.delete(play); el.pause(); el.srcObject = null; };
  }

  async function openMic() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
    return navigator.mediaDevices.getUserMedia(MIC);
  }
  const closeMic = (stream) => stream?.getTracks().forEach((track) => track.stop());

  function createLine() {
    const out = context().createMediaStreamDestination();
    let source = null;
    const unplug = () => { source?.disconnect(); source = null; };
    return {
      stream: out.stream,
      unplug,
      plug(stream) { unplug(); source = context().createMediaStreamSource(stream); source.connect(out); },
    };
  }

  function createMixer(onTalk) {
    const voices = new Map(), ears = new Map(), mutes = new Map(), heard = new Map();
    let talking = "", timer = null;
    const isMuted = (ear, voice) => !!mutes.get(ear)?.has(voice);

    function link(voice, ear) {
      if (voice === ear) return;
      const { source, gains } = voices.get(voice), gain = context().createGain();
      gain.gain.value = isMuted(ear, voice) ? 0 : 1;
      source.connect(gain).connect(ears.get(ear));
      gains.set(ear, gain);
    }
    function measure() {
      voices.forEach(({ meter, samples }, id) => {
        meter.getFloatTimeDomainData(samples);
        const level = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
        if (level > TALK_LEVEL) heard.set(id, Date.now());
      });
      const now = [...heard].filter(([, at]) => Date.now() - at < TALK_HOLD_MS).map(([id]) => id);
      if (now.join() === talking) return;
      talking = now.join();
      onTalk(new Set(now));
    }
    function removeVoice(id) {
      const voice = voices.get(id);
      if (!voice) return;
      voice.source.disconnect();
      voice.gains.forEach((gain) => gain.disconnect());
      voice.stop();
      voices.delete(id);
      heard.delete(id);
    }
    function removeEar(id) {
      voices.forEach(({ gains }) => { gains.get(id)?.disconnect(); gains.delete(id); });
      ears.delete(id);
    }
    return {
      isMuted, removeVoice, removeEar,
      addVoice(id, stream) {
        removeVoice(id);
        const source = context().createMediaStreamSource(stream), meter = context().createAnalyser();
        meter.fftSize = 1024;
        source.connect(meter);
        // Chrome ไม่ส่งเสียง WebRTC เข้า WebAudio ถ้าไม่มี <audio> รับสายนั้นอยู่ด้วย
        voices.set(id, { source, meter, samples: new Float32Array(meter.fftSize), gains: new Map(), stop: listen(stream, true) });
        ears.forEach((_, ear) => link(id, ear));
        timer ??= setInterval(measure, METER_MS);
      },
      addEar(id) {
        removeEar(id);
        const out = context().createMediaStreamDestination();
        ears.set(id, out);
        voices.forEach((_, voice) => link(voice, id));
        return out.stream;
      },
      mute(ear, voice, on) {
        const next = new Set(mutes.get(ear));
        if (on) next.add(voice); else next.delete(voice);
        mutes.set(ear, next);
        const gain = voices.get(voice)?.gains.get(ear);
        if (gain) gain.gain.value = on ? 0 : 1;
      },
      close() {
        clearInterval(timer);
        [...voices.keys()].forEach(removeVoice);
        ears.clear();
      },
    };
  }

  window.Voice = { listen, openMic, closeMic, createLine, createMixer };
})();
