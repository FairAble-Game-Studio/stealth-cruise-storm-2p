
// ===================== AUDIO (Web Audio, fully local) =====================
const SFX = (() => {
  let ac = null, master = null, rainGain = null, noiseBuf = null;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
      const n = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, n, ac.sampleRate); const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.4;
      rainGain = ac.createGain(); rainGain.gain.value = 0.0;
      src.connect(bp); bp.connect(rainGain); rainGain.connect(master); src.start();
    } catch (e) { ac = null; }
  }
  function tone(f, dur, type, vol, f2, delay) {
    if (!ac) return; const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, freq, type, delay) {
    if (!ac) return; const t0 = ac.currentTime + (delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq || 400, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, (freq || 400) * 0.25), t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol || 0.5, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  return {
    init,
    rain(v) { if (rainGain && ac) rainGain.gain.setTargetAtTime(v, ac.currentTime, 0.3); },
    thunder(near) { noise(2.6, near ? 0.9 : 0.45, near ? 220 : 120); tone(45, 2.2, 'sine', near ? 0.5 : 0.25, 28); },
    horn() { tone(110, 1.4, 'sawtooth', 0.25, 104); tone(165, 1.4, 'sawtooth', 0.18, 156); tone(220, 1.4, 'square', 0.06, 208); },
    cloak(on) { if (on) { tone(300, 0.7, 'sine', 0.25, 1400); tone(450, 0.7, 'triangle', 0.12, 1800, 0.05); } else { tone(1200, 0.6, 'sine', 0.22, 260); } },
    aa() { noise(0.07, 0.35, 2400, 'highpass'); tone(180, 0.06, 'square', 0.08, 90); },
    sam() { noise(0.8, 0.4, 1800); tone(600, 0.6, 'sawtooth', 0.1, 200); },
    boom() { noise(0.7, 0.7, 600); tone(90, 0.5, 'sine', 0.4, 30); },
    splash() { noise(0.9, 0.6, 900); },
    alarm() { tone(880, 0.18, 'square', 0.15); tone(660, 0.18, 'square', 0.15, null, 0.2); tone(880, 0.18, 'square', 0.15, null, 0.4); },
    coin() { tone(1200, 0.12, 'sine', 0.2); tone(1800, 0.18, 'sine', 0.18, null, 0.08); },
    supply() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, null, i * 0.09)); },
    flare() { noise(0.5, 0.3, 3000, 'highpass'); tone(900, 0.4, 'sine', 0.1, 300); },
    hit() { noise(0.3, 0.5, 500); tone(70, 0.3, 'sine', 0.3, 40); },
    win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.25, null, i * 0.16)); },
    lose() { [400, 350, 300, 220].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.18, null, i * 0.25)); },
  };
})();
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => SFX.init(), { passive: true }));
