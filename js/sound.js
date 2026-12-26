/* Small synthesised sound effects. No audio files. */
window.TuraifSound = (function () {
  var ac = null, out = null, wind = null, on = true;
  function start() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ac) {
      ac = new AC();
      out = ac.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ac.destination);
      // desert wind: looped noise through a slow-moving filter
      var len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), v = 0;
      for (var i = 0; i < len; i++) { v = v * 0.98 + (Math.random() * 2 - 1) * 0.02; d[i] = v * 3; }
      for (var k = 0; k < 4000; k++) { var m = k / 4000; d[len - 4000 + k] = d[len - 4000 + k] * (1 - m) + d[k] * m; }
      wind = ac.createBufferSource(); wind.buffer = buf; wind.loop = true;
      var f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7; g.gain.value = 0.16;
      lfo.frequency.value = 0.09; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency);
      wind.connect(f); f.connect(g); g.connect(out); wind.start(); lfo.start();
    }
    if (ac.state === 'suspended') ac.resume();
  }
  function tone(type, f0, f1, dur, vol, delay) {
    if (!ac || !on) return;
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  var fx = {
    jump: function () { tone('triangle', 240, 420, 0.14, 0.18); },
    dash: function () { tone('sawtooth', 320, 90, 0.16, 0.08); },
    swing: function () { tone('triangle', 520, 180, 0.09, 0.1); },
    hit: function () { tone('square', 170, 60, 0.12, 0.14); },
    hurt: function () { tone('sawtooth', 200, 70, 0.25, 0.16); },
    date: function () { tone('sine', 660, 660, 0.09, 0.16); tone('sine', 880, 880, 0.14, 0.14, 0.07); },
    rest: function () { [294, 370, 440].forEach(function (f, i) { tone('sine', f, f, 0.5, 0.14, i * 0.14); }); },
    memory: function () { [294, 311, 370, 440, 587].forEach(function (f, i) { tone('triangle', f, f, 0.6, 0.12, i * 0.13); }); },
    slam: function () { tone('sine', 110, 32, 0.45, 0.4); },
    down: function () { [440, 370, 311, 294, 220].forEach(function (f, i) { tone('triangle', f, f, 0.7, 0.13, i * 0.17); }); }
  };
  return {
    start: start,
    play: function (n) { if (fx[n]) fx[n](); },
    suspend: function () { if (ac && ac.state === 'running') ac.suspend(); },
    toggle: function () { on = !on; if (out) out.gain.value = on ? 0.5 : 0; return on; },
    isOn: function () { return on; }
  };
})();
