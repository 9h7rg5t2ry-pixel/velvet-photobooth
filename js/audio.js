/* Velvet Booth — Synthesized Web Audio Tactile Soundscape (Zero External Assets) */
(function () {
  window.VB = window.VB || {};

  var ctx = null;
  var muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function noiseBuffer(audioCtx, duration) {
    var size = Math.floor(audioCtx.sampleRate * duration);
    var buffer = audioCtx.createBuffer(1, size, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < size; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function playClick() {
    var ac = ensureCtx();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  function playCurtain() {
    var ac = ensureCtx();
    if (!ac) return;
    var t = ac.currentTime;
    var src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 0.72);
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, t);
    filter.frequency.exponentialRampToValueAtTime(1100, t + 0.35);
    filter.frequency.exponentialRampToValueAtTime(280, t + 0.7);
    filter.Q.value = 1.4;
    var gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
  }

  function playTick(isFinal) {
    var ac = ensureCtx();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinal ? 920 : 540, t);
    osc.frequency.exponentialRampToValueAtTime(isFinal ? 680 : 380, t + 0.09);
    gain.gain.setValueAtTime(isFinal ? 0.14 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  function playShutter() {
    var ac = ensureCtx();
    if (!ac) return;
    var t = ac.currentTime;
    // Mechanical curtain snap
    var snap = ac.createBufferSource();
    snap.buffer = noiseBuffer(ac, 0.14);
    var hp = ac.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1800, t);
    hp.Q.value = 0.9;
    var g1 = ac.createGain();
    g1.gain.setValueAtTime(0.28, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    snap.connect(hp);
    hp.connect(g1);
    g1.connect(ac.destination);
    snap.start(t);

    // Secondary mirror slap
    var slap = ac.createOscillator();
    var g2 = ac.createGain();
    slap.type = 'triangle';
    slap.frequency.setValueAtTime(210, t + 0.055);
    slap.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    g2.gain.setValueAtTime(0.16, t + 0.055);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    slap.connect(g2);
    g2.connect(ac.destination);
    slap.start(t + 0.055);
    slap.stop(t + 0.16);
  }

  function playPrinter(durationMs) {
    var ac = ensureCtx();
    if (!ac) return;
    var dur = Math.min((durationMs || 2800) / 1000, 4.0);
    var t = ac.currentTime;
    var steps = Math.floor(dur / 0.14);
    for (var i = 0; i < steps; i++) {
      var st = t + i * 0.14;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92 + (i % 2) * 8, st);
      var lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.032, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ac.destination);
      osc.start(st);
      osc.stop(st + 0.12);
    }
  }

  function playEnvelopeOpen() {
    var ac = ensureCtx();
    if (!ac) return;
    var t = ac.currentTime;
    // Soft paper rustle + warm chime
    var src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 0.36);
    var bp = ac.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.setValueAtTime(900, t);
    var g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(bp);
    bp.connect(g);
    g.connect(ac.destination);
    src.start(t);

    var notes = [523.25, 659.25, 783.99];
    notes.forEach(function (freq, idx) {
      var o = ac.createOscillator();
      var ng = ac.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      ng.gain.setValueAtTime(0.001, t + 0.12 + idx * 0.08);
      ng.gain.linearRampToValueAtTime(0.06, t + 0.18 + idx * 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.9 + idx * 0.08);
      o.connect(ng);
      ng.connect(ac.destination);
      o.start(t + 0.12 + idx * 0.08);
      o.stop(t + 0.95 + idx * 0.08);
    });
  }

  window.VB.Audio = {
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      if (!muted) playClick();
      return muted;
    },
    playClick: playClick,
    playCurtain: playCurtain,
    playTick: playTick,
    playShutter: playShutter,
    playPrinter: playPrinter,
    playEnvelopeOpen: playEnvelopeOpen,
  };
})();
