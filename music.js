/* Música de fondo: dos temas deep house chill hechos en el navegador (Web Audio).
   No baja ningún archivo, no tiene copyright de terceros y arranca apagada. */
(function () {
  const btn = document.getElementById("musica");
  if (!btn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { btn.hidden = true; return; }

  let ctx, master, rev, dly, noise, playing = false, timer = 0;
  let step = 0, nextT = 0, song = 0, loops = 0;

  const VOL = .2; // bajito de entrada
  const KEY = "tw-musica-apagada";
  const store = { get() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } },
                  set(v) { try { v ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch (e) {} } };
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // Dos temas: acordes (notas MIDI), bajo (raíz), bpm y ritmo de los acordes (16avos)
  const SONGS = [
    { name: "Atardecer en Béccar", bpm: 118,
      chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [50, 53, 57, 60, 64], [52, 55, 59, 62, 66]],
      bass: [33, 29, 26, 28],
      stab: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      lead: [69, 72, 76, 74, 72, 69, 67, 64], leadOn: [0, 6, 10, 14] },
    { name: "Marea", bpm: 121,
      chords: [[60, 63, 67, 70, 74], [56, 60, 63, 67, 70], [53, 56, 60, 63, 67], [55, 58, 62, 65, 69]],
      bass: [36, 32, 29, 31],
      stab: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
      lead: [75, 72, 70, 67, 70, 72, 67, 63], leadOn: [2, 7, 11] }
  ];

  function setup() {
    ctx = new AC();
    ctx.onstatechange = () => { draw(); if (playing && ctx.state !== "running") arm(); };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(comp); comp.connect(ctx.destination);

    // reverb con impulso de ruido
    rev = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir;
    const revG = ctx.createGain(); revG.gain.value = .35; rev.connect(revG); revG.connect(master);

    // delay
    dly = ctx.createDelay(2);
    const fb = ctx.createGain(); fb.gain.value = .32;
    const dlf = ctx.createBiquadFilter(); dlf.type = "lowpass"; dlf.frequency.value = 2200;
    dly.connect(dlf); dlf.connect(fb); fb.connect(dly);
    const dG = ctx.createGain(); dG.gain.value = .3; dlf.connect(dG); dG.connect(master);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
    env(g, t, .004, .9, .42); o.connect(g); g.connect(master); o.start(t); o.stop(t + .5);
  }

  function hat(t, v, open) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "highpass"; f.frequency.value = open ? 7000 : 9000;
    env(g, t, .002, v, open ? .16 : .035); s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * .5); s.stop(t + .25);
  }

  function clap(t) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = 1600; f.Q.value = .8;
    g.gain.setValueAtTime(0.0001, t);
    [0, .012, .024].forEach(o => { g.gain.linearRampToValueAtTime(.22, t + o + .002); g.gain.linearRampToValueAtTime(.05, t + o + .01); });
    g.gain.exponentialRampToValueAtTime(0.0001, t + .2);
    s.connect(f); f.connect(g); g.connect(master); g.connect(rev); s.start(t); s.stop(t + .25);
  }

  function stab(t, notes, dur) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "lowpass"; f.Q.value = 3;
    f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(380, t + dur);
    env(g, t, .006, .07, dur);
    notes.forEach(n => [-7, 7].forEach(det => {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = midi(n); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + .05);
    }));
    f.connect(g); g.connect(master); g.connect(dly); g.connect(rev);
  }

  function pad(t, notes, dur) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.035, t + dur * .4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    notes.forEach(n => { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = midi(n + 12); o.connect(f); o.start(t); o.stop(t + dur + .05); });
    f.connect(g); g.connect(rev); g.connect(master);
  }

  function bass(t, n, dur) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o2.type = "triangle"; o.frequency.value = o2.frequency.value = midi(n);
    const g2 = ctx.createGain(); g2.gain.value = .25; o2.connect(g2); g2.connect(g);
    env(g, t, .01, .38, dur); o.connect(g); g.connect(master);
    o.start(t); o2.start(t); o.stop(t + dur + .05); o2.stop(t + dur + .05);
  }

  function pluck(t, n) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = "square"; o.frequency.value = midi(n);
    f.type = "lowpass"; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(500, t + .3);
    env(g, t, .004, .045, .35); o.connect(f); f.connect(g); g.connect(dly); g.connect(rev); g.connect(master);
    o.start(t); o.stop(t + .4);
  }

  // 16 compases por vuelta: 4 de intro suave, 12 completos. Cada tema da 2 vueltas y pasa al otro.
  function play(t) {
    const S = SONGS[song], s16 = step % 16, bar = Math.floor(step / 16) % 16, ch = Math.floor(bar / 2) % 4;
    const full = bar >= 4, sixteenth = 60 / S.bpm / 4;
    if (s16 === 0 && bar % 2 === 0) pad(t, S.chords[ch], sixteenth * 32);
    if (full && s16 % 4 === 0 && bar !== 15) kick(t);
    if (s16 % 4 === 2) hat(t, .13, true);
    else if (full) hat(t, s16 % 2 ? .03 : .05, false);
    if (full && (s16 === 4 || s16 === 12)) clap(t);
    if (S.stab[s16]) stab(t, S.chords[ch], sixteenth * 2.2);
    if (full && (s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14)) bass(t, S.bass[ch] + (s16 === 14 && bar % 2 ? 12 : 0), sixteenth * 1.6);
    if (bar >= 8 && S.leadOn.includes(s16)) pluck(t, S.lead[(bar * 3 + s16) % S.lead.length]);
  }

  function tick() {
    while (nextT < ctx.currentTime + .15) {
      play(nextT);
      const S = SONGS[song];
      dly.delayTime.setValueAtTime(60 / S.bpm * .75, nextT);
      nextT += 60 / S.bpm / 4;
      step++;
      if (step % 256 === 0 && ++loops >= 2) { loops = 0; song = (song + 1) % SONGS.length; step = 0; }
    }
  }

  // iPhone: con el botón de silencio puesto, Safari calla el Web Audio. Pedimos sesión de
  // "reproducción" y hacemos sonar un <audio> mudo en el mismo toque, así el audio sale igual.
  let mute = null;
  function silentWav() {
    const n = 4000, b = new ArrayBuffer(44 + n), v = new DataView(b);
    const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, "data"); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  function unlockIOS() {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    try {
      if (!mute) { mute = document.createElement("audio"); mute.src = silentWav(); mute.loop = true; mute.setAttribute("playsinline", ""); mute.preload = "auto"; }
      const p = mute.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  function start() {
    if (!ctx) setup();
    unlockIOS();
    const r = ctx.resume(); if (r && r.catch) r.catch(() => {});
    nextT = ctx.currentTime + .08;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(VOL, ctx.currentTime + 2.5);
    clearInterval(timer); timer = setInterval(tick, 25); tick();
    playing = true; draw();
  }

  function stop() {
    playing = false; draw();
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + .4);
    setTimeout(() => { if (!playing) { clearInterval(timer); ctx.suspend(); if (mute) mute.pause(); } }, 450);
  }

  function draw() {
    // el botón solo se ve prendido si el audio de verdad está sonando
    const on = playing && !!ctx && ctx.state === "running";
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Apagar la música" : "Poner música");
    btn.title = on ? "Sonando: " + SONGS[song].name : "Poner música";
  }

  btn.addEventListener("click", () => {
    disarm();
    if (playing && ctx && ctx.state === "running") { stop(); store.set(true); }
    else { store.set(false); start(); setTimeout(() => { if (playing && ctx.state !== "running") arm(); }, 300); }
  });
  // arranca sola con el primer toque, clic o tecla del visitante (los navegadores no dejan antes),
  // salvo que la haya apagado antes en este navegador
  const EV = ["pointerup", "touchend", "click", "keydown"];
  function first(e) {
    if (btn.contains(e.target)) return;
    if (!playing) start(); else if (ctx.state !== "running") { unlockIOS(); const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }
    // en algunos celus el primer evento no alcanza: seguimos escuchando hasta que el audio corre
    setTimeout(() => { if (ctx && ctx.state === "running") disarm(); }, 60);
  }
  function disarm() { EV.forEach(t => document.removeEventListener(t, first, true)); }
  function arm() { EV.forEach(t => document.addEventListener(t, first, true)); }
  if (!store.get()) arm();
  // al cambiar de pestaña o bloquear el celu, la música se pausa y vuelve sola
  let wasOn = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { wasOn = playing; if (playing) stop(); }
    else if (wasOn) start();
  });
  draw();
})();
