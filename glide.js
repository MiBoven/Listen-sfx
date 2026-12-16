'use strict';
/* =====================================================================
   Listen — Chord Glide
   Type chord names (or tap an idea). Five voices (bass + four upper
   voices) slide smoothly from chord to chord, each to the nearest note
   of the next chord. Shown as a piano roll with glowing glide lines.
   Uses helpers from app.js (SR, clamp, mtof, SVF, polyblep, panGains,
   newBuf, trimTailSilence, normalizeBuf, playBuf …).
   ===================================================================== */

const GL_SOUNDS = ['Pad', 'Strings', 'Glass', 'Choir', 'Chip'];
const GL_SECS = [1.5, 2.5, 3.5, 5];
const GL_GLIDES = [['Short', 0.12], ['Medium', 0.3], ['Long', 0.55], ['Always', 0.95]];
const GL_SPACES = [['Dry', null], ['Room', { size: 30, mix: 25 }], ['Hall', { size: 75, mix: 40 }]];
const GL_COLORS = ['#ffd43b', '#ff5d73', '#ff8fd8', '#7cc4ff', '#ffffff']; // bass → top voice
const GL_IDEAS = [
  ['Epic', 'Bm F#7 A E G D Em F#7'],
  ['Hopeful', 'C G Am F'],
  ['Dreamy', 'Fmaj7 Em7 Dm7 Cmaj7'],
  ['Sad', 'Am F C G'],
  ['Mystery', 'Cm Ab Fm G7'],
  ['Space', 'Dsus2 Bbmaj7 Fadd9 C'],
];
const GL_TYPES = { ...CHORD_TYPES, '': [0, 4, 7], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10],
  '7sus4': [0, 5, 7, 10], 5: [0, 7] };
const GL_UP = 4, GL_LO = 55, GL_HI = 81; // four upper voices between G3 and A5
const GL_RELEASE = 1.5;

function glNewData() {
  return { name: 'Chord glide', chords: GL_IDEAS[0][1], sound: 0, sec: 3.5, glide: 1, fan: true, space: 2, edits: [] };
}

/* ---------- Chords ---------- */
function glParseChord(tok) {
  const m = tok.replace(/♯/g, '#').replace(/♭/g, 'b')
    .match(/^([A-Ha-h])(#|b|is|es)?(maj9|maj7|maj|min|m7b5|m7|m6|m9|m|M|7sus4|7|6|9|add9|sus2|sus4|sus|dim7|dim|aug|5)?(?:\/([A-Ha-h])(#|b)?)?$/);
  if (!m) return null;
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
  const acc = (a) => (a === '#' || a === 'is' ? 1 : a === 'b' || a === 'es' ? -1 : 0);
  const root = (PC[m[1].toUpperCase()] + acc(m[2]) + 12) % 12;
  const ivs = GL_TYPES[m[3] || ''];
  const bass = m[4] ? (PC[m[4].toUpperCase()] + acc(m[5]) + 12) % 12 : root;
  return { root, bass, pcs: ivs.map((i) => (root + i) % 12), ivs, label: tok.replace(/#/g, '♯').replace(/(?<=^[A-Ha-h])b/, '♭') };
}
function glTokens(text) { return text.split(/[\s,;|]+/).filter(Boolean).slice(0, 32); }

// Four upper notes for a chord: all chord tones (fifth dropped first if there are too many),
// close together, and as little movement as possible from the previous chord.
function glVoiceUpper(ch, prev) {
  let req = [...new Set(ch.pcs)];
  if (req.length > GL_UP) req = req.filter((pc) => pc !== (ch.root + 7) % 12);
  req = req.slice(0, GL_UP);
  const third = ch.ivs.find((i) => i === 3 || i === 4);
  const cand = [];
  for (let m = GL_LO; m <= GL_HI; m++) if (ch.pcs.includes(m % 12)) cand.push(m);
  let best = null, bestCost = Infinity;
  const pick = [];
  const strict = (s) => s.every((v, i) => !i || v - s[i - 1] <= 9) && s[s.length - 1] - s[0] <= 19;
  const tryAll = (relax) => {
    const rec = (start) => {
      if (pick.length === GL_UP) {
        if (!req.every((pc) => pick.some((v) => v % 12 === pc)) || (!relax && !strict(pick))) return;
        let cost = 0;
        for (let i = 0; i < GL_UP; i++) cost += Math.abs(pick[i] - prev[i]);
        if (third != null) cost += 0.6 * (pick.filter((v) => v % 12 === (ch.root + third) % 12).length - 1); // prefer doubling the root
        cost += 0.08 * Math.abs(pick.reduce((a, b) => a + b, 0) / GL_UP - 66); // don't drift away
        if (cost < bestCost) { bestCost = cost; best = pick.slice(); }
        return;
      }
      for (let i = start; i < cand.length; i++) { pick.push(cand[i]); rec(i + 1); pick.pop(); }
    };
    rec(0);
  };
  tryAll(false);
  if (!best) tryAll(true);
  return best || prev.slice();
}
function glNearest(pc, near, lo, hi) {
  let best = null;
  for (let m = lo; m <= hi; m++) if (m % 12 === pc && (best == null || Math.abs(m - near) < Math.abs(best - near))) best = m;
  return best;
}

// Everything the renderer and the piano roll need: notes per voice and chord, and the timing.
function glPlan(D) {
  const toks = glTokens(D.chords), chords = [], bad = [];
  toks.forEach((t) => { const c = glParseChord(t); if (c) chords.push({ ...c, tok: t }); else bad.push(t); });
  const notes = [[], [], [], [], []]; // [voice][chord] midi; voice 0 = bass
  let prevUp = [59, 63, 66, 71], prevBass = 43;
  chords.forEach((c, k) => {
    let bass = glNearest(c.bass, prevBass, 36, 52), up = glVoiceUpper(c, prevUp);
    const all = [bass, ...up];
    for (const e of D.edits || []) if (e.k === k && e.tok === c.tok) all[e.v] = e.m;
    all.forEach((m, v) => notes[v].push(m));
    prevBass = all[0]; prevUp = all.slice(1);
  });
  const sec = D.sec, intro = chords.length && D.fan ? Math.max(2, sec) : 0;
  const start = chords.length ? Math.max(...notes.map((n) => n[0])) + 12 : 72;
  const total = intro + chords.length * sec + GL_RELEASE;
  return { chords, bad, notes, sec, intro, start, total, gl: Math.min(0.95, GL_GLIDES[D.glide][1]) * sec };
}
// Pitch path of one voice as segments { t0, t1, m0, m1 }; glides end exactly when the next chord starts.
function glPath(P, v) {
  const segs = [], N = P.chords.length, n = P.notes[v];
  if (!N) return segs;
  if (P.intro) segs.push({ t0: 0, t1: P.intro, m0: P.start, m1: n[0], fan: true });
  for (let k = 0; k < N; k++) {
    const t = P.intro + k * P.sec, end = k === N - 1 ? P.total : t + P.sec;
    if (k < N - 1 && n[k + 1] !== n[k]) {
      segs.push({ t0: t, t1: end - P.gl, m0: n[k], m1: n[k] });
      segs.push({ t0: end - P.gl, t1: end, m0: n[k], m1: n[k + 1] });
    } else segs.push({ t0: t, t1: end, m0: n[k], m1: n[k] });
  }
  return segs;
}
function glEase(u, fan) { u = clamp(u, 0, 1); return fan ? u * u * u * (u * (u * 6 - 15) + 10) : u * u * (3 - 2 * u); }
function glMidiAt(segs, t) {
  for (const s of segs) if (t < s.t1 || s === segs[segs.length - 1]) return s.m0 + (s.m1 - s.m0) * glEase((t - s.t0) / Math.max(1e-6, s.t1 - s.t0), s.fan);
  return 60;
}

/* ---------- Sound ---------- */
// Renders one voice into L/R. midiFn(i) gives the (fractional) note at sample i.
// Simple state-variable filter with coefficients set per block (cheaper than SVF.run per sample).
class GlFilt {
  constructor() { this.ic1 = 0; this.ic2 = 0; this.lp = 0; this.bp = 0; this.set(1000, 0.7); }
  set(f, q) {
    const g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR); this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x) {
    const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; this.bp = v1; this.lp = v2;
    return v2;
  }
}
const sinT = (p) => Math.sin(TAU * p);
function glVoice(sound, midiFn, n, L, R, gain, pan, bass, seed) {
  const rnd = mulberry32(seed);
  const det = (sound === 0 ? [-9, 0, 9] : sound === 1 ? [-5, 5] : sound === 3 ? [-6, 6] : [0]).map((c) => Math.pow(2, c / 1200));
  const nd = det.length, ph = det.map(() => rnd()), dts = new Float64Array(nd);
  const f1 = new GlFilt(), f2 = new GlFilt(), f3 = new GlFilt();
  f1.set(750, 5); f2.set(1150, 6); f3.set(2700, 7); // choir formants ("ah")
  const [gl, gr] = panGains(pan);
  const att = Math.round((sound === 4 ? 0.01 : 0.35) * SR), rel = Math.round(GL_RELEASE * SR);
  let p2 = rnd(), p3 = rnd(), ps = 0, f = 220, shimmer = 1;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) { // pitch, filters and modulation once per 32 samples
      const t = i / SR;
      let m = midiFn(i);
      if (sound === 1 || sound === 3) m += Math.sin(TAU * 5.2 * t + seed) * 0.11 * Math.min(1, t / 1.5); // vibrato
      f = mtof(m);
      for (let j = 0; j < nd; j++) dts[j] = f * det[j] / SR;
      if (sound === 0) f1.set(clamp(f * 3, 500, 1800), 0.8);
      else if (sound === 1) f1.set(clamp(f * 6, 900, 4000), 0.7);
      shimmer = 0.85 + 0.15 * Math.sin(TAU * 3.7 * t + seed);
    }
    let x = 0;
    for (let j = 0; j < nd; j++) {
      const dt = dts[j];
      let p = ph[j] + dt; if (p >= 1) p -= 1; ph[j] = p;
      if (sound === 4) { const q = p + 0.5 >= 1 ? p - 0.5 : p + 0.5; x += (p < 0.5 ? 1 : -1) + polyblep(p, dt) - polyblep(q, dt); }
      else if (sound === 2) x += sinT(p);
      else x += 2 * p - 1 - polyblep(p, dt);
    }
    x /= nd;
    if (sound === 0 || sound === 1) x = f1.run(x);
    else if (sound === 2) { // glass: sine with soft upper partials and a gentle shimmer
      p2 += 2 * f / SR; if (p2 >= 1) p2 -= 1; p3 += 4.01 * f / SR; if (p3 >= 1) p3 -= 1;
      x = (x + 0.35 * sinT(p2) + 0.12 * sinT(p3)) * shimmer;
    } else if (sound === 3) { f1.run(x); f2.run(x); f3.run(x); x = f1.bp * 1.4 + f2.bp * 0.9 + f3.bp * 0.35 + f1.lp * 0.25; }
    else x *= 0.45; // chip
    if (bass && sound !== 4) { ps += f * 0.5 / SR; if (ps >= 1) ps -= 1; x += 0.7 * sinT(ps); } // sub octave
    let env = i < att ? i / att : 1;
    if (i > n - rel) env *= (n - i) / rel;
    x *= env * gain;
    L[i] += x * gl; R[i] += x * gr;
  }
}
// Fast stereo reverb (Freeverb style: 8 damped combs + 4 allpasses per side). Adds a tail.
function glReverb(b, size, mix) {
  const tail = Math.round((1 + size * 3) * SR), n = bufLen(b), N = n + tail, out = newBuf(N);
  const sc = SR / 44100, fb = 0.7 + size * 0.26, damp = 0.3, wet = mix, dry = 1 - mix * 0.5;
  const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], APS = [556, 441, 341, 225];
  [[out.L, 0], [out.R, 23]].forEach(([o, spread]) => {
    const combs = COMBS.map((d) => ({ buf: new Float32Array(Math.round((d + spread) * sc)), i: 0, f: 0 }));
    const aps = APS.map((d) => ({ buf: new Float32Array(Math.round((d + spread) * sc)), i: 0 }));
    for (let i = 0; i < N; i++) {
      const inp = i < n ? (b.L[i] + b.R[i]) * 0.015 : 0;
      let y = 0;
      for (const c of combs) {
        const v = c.buf[c.i]; y += v;
        c.f = v * (1 - damp) + c.f * damp;
        c.buf[c.i] = inp + c.f * fb; if (++c.i >= c.buf.length) c.i = 0;
      }
      for (const a of aps) {
        const v = a.buf[a.i]; a.buf[a.i] = y + v * 0.5; y = v - y; if (++a.i >= a.buf.length) a.i = 0;
      }
      o[i] = y * wet * 3;
    }
  });
  for (let i = 0; i < n; i++) { out.L[i] += b.L[i] * dry; out.R[i] += b.R[i] * dry; }
  return trimTailSilence(out);
}
async function renderGlide(D) {
  const P = glPlan(D), n = Math.max(1, Math.round(P.total * SR)), b = newBuf(n);
  if (!P.chords.length) return b;
  const pans = [0, -0.5, 0.2, -0.2, 0.5];
  for (let v = 0; v < 5; v++) {
    const segs = glPath(P, v);
    glVoice(D.sound, (i) => glMidiAt(segs, i / SR), n, b.L, b.R, v ? 0.17 : 0.22, pans[v], v === 0, 1000 + v * 77);
  }
  const sp = GL_SPACES[D.space][1];
  const out = sp ? glReverb(b, sp.size / 100, sp.mix / 100) : b;
  return normalizeBuf(fadeEdges(out, 0.005, 0.05), 0.89);
}
function glNoteBuf(sound, m) { // short preview while dragging a note
  const n = Math.round(0.6 * SR), b = newBuf(n);
  glVoice(sound, () => m, n, b.L, b.R, 0.5, 0, false, 5);
  return fadeEdges(b, 0.005, 0.25);
}

/* =====================================================================
   Editor (full screen, like the Sound Workshop)
   ===================================================================== */
const gl = { data: null, clipId: null, plan: null, buf: null, key: '', pos: 0, play: null, drag: null, dirty: false };
const glKey = () => JSON.stringify([gl.data.chords, gl.data.sound, gl.data.sec, gl.data.glide, gl.data.fan, gl.data.space, gl.data.edits]);

function openGlide(data, clipId) {
  stopPlayback();
  gl.data = data; gl.clipId = clipId; gl.pos = 0; gl.play = null; gl.dirty = false;
  gl.data.edits ||= [];
  $('glUse').textContent = clipId ? 'Update clip' : 'Add to track';
  $('glName').value = data.name; $('glChords').value = data.chords;
  $('glIdeas').innerHTML = GL_IDEAS.map(([n], i) => `<button class="chip" data-i="${i}">${n}</button>`).join('') + '<button class="chip" data-i="r">🎲 Random</button>';
  $('glide').hidden = false; document.body.classList.add('ws-open'); $('glide').scrollTop = 0;
  glRefresh();
}
function closeGlide(force) {
  if (!force && gl.dirty && !confirm('Close Chord Glide and discard your changes?')) return;
  stopPlayback(); $('glide').hidden = true; document.body.classList.remove('ws-open');
}
function glSegments() {
  const set = (id, labels, cur) => { $(id).innerHTML = labels.map((l, i) => `<button data-v="${i}" class="${i === cur ? 'active' : ''}">${l}</button>`).join(''); };
  set('glSound', GL_SOUNDS, gl.data.sound);
  set('glSec', GL_SECS.map((s) => s + ' s'), GL_SECS.indexOf(gl.data.sec));
  set('glGlide', GL_GLIDES.map((g) => g[0]), gl.data.glide);
  set('glFan', ['Fan out', 'Straight'], gl.data.fan ? 0 : 1);
  set('glSpace', GL_SPACES.map((s) => s[0]), gl.data.space);
}
function glRefresh() {
  gl.plan = glPlan(gl.data);
  const P = gl.plan;
  $('glInfo').textContent = P.chords.length
    ? `${P.chords.length} chord${P.chords.length === 1 ? '' : 's'} · ${P.total.toFixed(1)} s` + (P.bad.length ? ` · not understood: ${P.bad.join(' ')}` : '')
    : 'Type a few chord names, for example: Am F C G';
  $('glInfo').classList.toggle('warn', !!P.bad.length || !P.chords.length);
  $('glPlay').disabled = $('glUse').disabled = $('glSave').disabled = !P.chords.length;
  glSegments(); glDraw();
}
function glChanged(stop = true) {
  gl.dirty = true;
  if (stop && gl.play) stopPlayback();
  gl.pos = Math.min(gl.pos, glPlan(gl.data).total);
  glRefresh();
}
async function glBuffer() {
  const k = glKey();
  if (gl.key !== k || !gl.buf) { showStatus('Rendering…', 0); gl.buf = await renderGlide(gl.data); gl.key = k; hideStatus(); }
  return gl.buf;
}
async function glStart(from) {
  if (!gl.plan.chords.length) return;
  const b = await glBuffer(), dur = bufLen(b) / SR;
  if (from == null) from = gl.pos >= dur - 0.05 ? 0 : gl.pos;
  playBuf(sliceBuf(b, from, dur), { onEnd: (stopped) => { const p = gl.play; gl.play = null; if (!stopped && p) gl.pos = 0; glButtons(); glOverlay(); } });
  gl.play = { from, t0: player.t0, dur: dur - from };
  glButtons(); requestAnimationFrame(glTick);
}
function glCurPos() { return gl.play ? gl.play.from + clamp(actx.currentTime - gl.play.t0, 0, gl.play.dur) : gl.pos; }
function glTick() { glOverlay(); if (gl.play) requestAnimationFrame(glTick); }
function glButtons() { $('glPlay').textContent = gl.play ? '❚❚' : '▶'; }

/* ---------- Piano roll ---------- */
const GL_KB = 38, GL_RULER = 22;
function glGeom() {
  const cv = $('glRoll'), W = cv.clientWidth, H = cv.clientHeight, P = gl.plan;
  let lo = 127, hi = 0;
  P.notes.forEach((n) => n.forEach((m) => { lo = Math.min(lo, m); hi = Math.max(hi, m); }));
  if (P.intro) hi = Math.max(hi, P.start);
  if (lo > hi) { lo = 40; hi = 76; }
  lo -= 2; hi += 2;
  const rowH = (H - GL_RULER) / (hi - lo + 1), span = W - GL_KB - 6;
  return { W, H, lo, hi, rowH, x: (t) => GL_KB + 2 + (t / Math.max(0.1, P.total)) * span, t: (x) => clamp((x - GL_KB - 2) / span, 0, 1) * P.total,
    y: (m) => GL_RULER + (hi - m + 0.5) * rowH, m: (y) => hi + 0.5 - (y - GL_RULER) / rowH };
}
function glSize(cv) {
  const dpr = window.devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return c;
}
const glBlack = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
const glName = (m) => midiName(m).replace('#', '♯');
function glDraw() {
  const cv = $('glRoll'); if (!cv.clientWidth) return;
  const c = glSize(cv), G = glGeom(), P = gl.plan;
  c.clearRect(0, 0, G.W, G.H);
  // note rows
  for (let m = G.lo; m <= G.hi; m++) {
    const y = G.y(m) - G.rowH / 2;
    c.fillStyle = glBlack(m) ? '#232931' : '#2c333d'; c.fillRect(GL_KB, y, G.W - GL_KB, G.rowH);
    c.fillStyle = m % 12 === 0 ? '#46505e' : '#20252c'; c.fillRect(GL_KB, y + G.rowH - 1, G.W - GL_KB, 1);
  }
  // beat and chord lines
  P.chords.forEach((ch, k) => {
    const t0 = P.intro + k * P.sec;
    for (let b = 1; b < 4; b++) { c.fillStyle = '#353d49'; c.fillRect(Math.round(G.x(t0 + b * P.sec / 4)), GL_RULER, 1, G.H); }
    c.fillStyle = '#56616f'; c.fillRect(Math.round(G.x(t0)), GL_RULER, 1, G.H);
  });
  // ruler with chord names
  c.fillStyle = '#1b2026'; c.fillRect(0, 0, G.W, GL_RULER);
  c.font = '600 12px -apple-system, Segoe UI, Roboto, sans-serif'; c.textBaseline = 'middle';
  P.chords.forEach((ch, k) => { const x = G.x(P.intro + k * P.sec); c.fillStyle = '#56616f'; c.fillRect(Math.round(x), 4, 1, GL_RULER - 4); c.fillStyle = '#e6e9ee'; c.fillText(ch.label, x + 4, GL_RULER / 2 + 1); });
  // keyboard
  for (let m = G.lo; m <= G.hi; m++) {
    const y = G.y(m) - G.rowH / 2;
    c.fillStyle = glBlack(m) ? '#15181c' : '#eceae6'; c.fillRect(0, y, glBlack(m) ? GL_KB * 0.62 : GL_KB, G.rowH);
    if (!glBlack(m)) { c.fillStyle = '#9a9a96'; c.fillRect(0, y + G.rowH - 0.5, GL_KB, 0.5); }
    if (m % 12 === 0 && G.rowH >= 6) { c.fillStyle = '#56565a'; c.font = '600 9px sans-serif'; c.textAlign = 'right'; c.fillText(glName(m), GL_KB - 3, G.y(m)); c.textAlign = 'left'; }
  }
  c.fillStyle = '#0e1013'; c.fillRect(GL_KB - 1, GL_RULER, 1, G.H);
  // held notes as piano-roll blocks
  P.notes.forEach((n, v) => {
    const segs = glPath(P, v), col = GL_COLORS[v];
    segs.forEach((s) => {
      if (s.m0 !== s.m1 || s.t1 - s.t0 < 0.05) return;
      const x0 = G.x(s.t0) + 1, x1 = G.x(s.t1) - 1, y = G.y(s.m0) - G.rowH / 2 + 1;
      c.globalAlpha = 0.22; c.fillStyle = col; c.fillRect(x0, y, x1 - x0, G.rowH - 2);
      c.globalAlpha = 0.55; c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, G.rowH - 3);
      c.globalAlpha = 1;
    });
  });
  // glowing glide lines
  P.notes.forEach((n, v) => {
    if (!n.length) return;
    const segs = glPath(P, v), col = GL_COLORS[v];
    c.beginPath();
    for (let x = G.x(0); x <= G.x(P.total); x += 2) { const y = G.y(glMidiAt(segs, G.t(x))); x === G.x(0) ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.strokeStyle = col; c.shadowColor = col; c.lineJoin = 'round';
    c.globalAlpha = 0.35; c.lineWidth = 5; c.shadowBlur = 14; c.stroke();
    c.globalAlpha = 1; c.lineWidth = 1.8; c.shadowBlur = 6; c.stroke();
    c.shadowBlur = 0;
    // dots where a chord starts (drag them to change a note)
    n.forEach((m, k) => {
      const x = G.x(P.intro + k * P.sec), y = G.y(m), edited = (gl.data.edits || []).some((e) => e.k === k && e.v === v && e.tok === P.chords[k].tok);
      c.beginPath(); c.arc(x, y, 3.6, 0, TAU); c.fillStyle = edited ? '#fff' : col; c.fill();
      if (edited) { c.strokeStyle = col; c.lineWidth = 1.5; c.stroke(); }
    });
  });
  glOverlay();
}
function glOverlay() {
  const cv = $('glOver'); if (!cv.clientWidth || !gl.plan) return;
  const c = glSize(cv), G = glGeom(), P = gl.plan, t = glCurPos();
  c.clearRect(0, 0, G.W, G.H);
  $('glTime').textContent = fmtTime(t);
  const k = Math.floor((t - P.intro) / P.sec);
  $('glChord').textContent = P.chords.length ? (t < P.intro ? '…' : P.chords[clamp(k, 0, P.chords.length - 1)].label) : '';
  if (!P.chords.length) return;
  const x = G.x(t);
  // playhead
  c.fillStyle = 'rgba(255, 212, 59, .25)'; c.fillRect(x - 3, GL_RULER, 6, G.H);
  c.fillStyle = '#ffd43b'; c.fillRect(x - 1, 0, 2, G.H);
  c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + 6, 0); c.lineTo(x, 8); c.closePath(); c.fill();
  // sounding notes: glowing dots with names and lit keys
  c.font = '700 10px -apple-system, Segoe UI, Roboto, sans-serif'; c.textBaseline = 'middle';
  P.notes.forEach((n, v) => {
    const m = glMidiAt(glPath(P, v), t), y = G.y(m), col = GL_COLORS[v], r = Math.round(m);
    c.fillStyle = '#ff9f43'; c.globalAlpha = 0.85; c.fillRect(0, G.y(r) - G.rowH / 2, glBlack(r) ? GL_KB * 0.62 : GL_KB, G.rowH); c.globalAlpha = 1;
    c.shadowColor = col; c.shadowBlur = 14; c.fillStyle = col; c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.fill();
    c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill();
    if (gl.play || gl.pos > 0) { c.fillStyle = col; c.fillText(glName(r), x + 7, y - 7); }
  });
}

// Drag a note dot (or its block) up/down to change it; tap anywhere else to move the playhead.
function glHit(px, py) {
  const G = glGeom(), P = gl.plan;
  let best = null, bd = 1e9;
  P.notes.forEach((n, v) => n.forEach((m, k) => {
    const x0 = G.x(P.intro + k * P.sec), x1 = Math.max(x0 + 8, G.x(P.intro + (k + 1) * P.sec - P.gl)), y = G.y(m);
    const dx = px < x0 - 8 ? x0 - 8 - px : px > x1 ? px - x1 : 0, dy = Math.abs(py - y);
    if (dx === 0 && dy <= Math.max(7, G.rowH * 0.75) && dy < bd) { bd = dy; best = { k, v, m }; }
  }));
  return best;
}
function glPointer() {
  const cv = $('glOver');
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pt(e), h = gl.plan.chords.length && x > GL_KB ? glHit(x, y) : null;
    cv.setPointerCapture(e.pointerId);
    if (h) { gl.drag = { ...h, y0: y, m0: h.m }; return; }
    gl.drag = { seek: true }; glSeek(x);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!gl.drag) return;
    const [x, y] = pt(e);
    if (gl.drag.seek) return glSeek(x);
    const G = glGeom(), m = clamp(Math.round(gl.drag.m0 + (gl.drag.y0 - y) / G.rowH), 24, 96);
    if (m === gl.drag.m) return;
    gl.drag.m = m;
    const { k, v } = gl.drag, tok = gl.plan.chords[k].tok;
    gl.data.edits = gl.data.edits.filter((e2) => !(e2.k === k && e2.v === v));
    gl.data.edits.push({ k, v, m, tok });
    glChanged(); playBuf(glNoteBuf(gl.data.sound, m));
  });
  const up = () => { gl.drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function glSeek(x) {
  const t = glGeom().t(x);
  if (gl.play) { glStart(t); return; }
  gl.pos = t; glOverlay();
}

/* ---------- Random progression ---------- */
function glRandom() {
  const FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const minor = Math.random() < 0.5, key = Math.floor(Math.random() * 12);
  const names = [1, 3, 5, 8, 10].includes(key) || (minor ? [0, 2, 5, 7].includes(key) : key === 5) ? FL : SH;
  // [semitones above the key, quality]
  const deg = minor ? [[0, 'm'], [5, 'm'], [7, '7'], [8, ''], [3, ''], [10, ''], [7, 'm']] : [[0, ''], [7, ''], [9, 'm'], [5, ''], [2, 'm'], [4, 'm'], [7, '7']];
  const len = 4 + 2 * Math.floor(Math.random() * 3), out = [deg[0]];
  while (out.length < len - 1) { const d = deg[1 + Math.floor(Math.random() * (deg.length - 1))]; if (d !== out[out.length - 1]) out.push(d); }
  out.push(minor ? deg[2] : Math.random() < 0.5 ? deg[1] : deg[3]);
  return out.map(([s, q]) => names[(key + s) % 12] + q).join(' ');
}

/* ---------- Wiring ---------- */
(function glInit() {
  $('glideBtn').addEventListener('click', () => openGlide(glNewData(), null));
  $('glClose').addEventListener('click', () => closeGlide());
  $('glName').addEventListener('input', () => { gl.data.name = $('glName').value; gl.dirty = true; });
  $('glChords').addEventListener('input', () => { gl.data.chords = $('glChords').value; glChanged(); });
  $('glIdeas').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    gl.data.chords = b.dataset.i === 'r' ? glRandom() : GL_IDEAS[+b.dataset.i][1];
    $('glChords').value = gl.data.chords; gl.pos = 0; glChanged(); glStart(0);
  });
  const seg = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; fn(+b.dataset.v); glChanged(); });
  seg('glSound', (v) => (gl.data.sound = v));
  seg('glSec', (v) => (gl.data.sec = GL_SECS[v]));
  seg('glGlide', (v) => (gl.data.glide = v));
  seg('glFan', (v) => (gl.data.fan = v === 0));
  seg('glSpace', (v) => (gl.data.space = v));
  $('glPlay').addEventListener('click', () => { if (gl.play) { const t = glCurPos(); stopPlayback(); gl.pos = t; glOverlay(); } else glStart(); });
  $('glStop').addEventListener('click', () => { stopPlayback(); gl.pos = 0; glOverlay(); });
  $('glReset').addEventListener('click', () => { if (!gl.data.edits.length) return showStatus('No notes moved yet'); gl.data.edits = []; glChanged(); });
  $('glUse').addEventListener('click', async () => {
    gl.data.name = $('glName').value.trim() || 'Chord glide';
    const src = { kind: 'glide', glide: deepCopy(gl.data) };
    if (gl.clipId && getClip(gl.clipId)) {
      const c = getClip(gl.clipId); pushHistory();
      c.src = src; c.name = gl.data.name; c.trim = { a: 0, b: null };
      closeGlide(true); commit(); showStatus('Clip updated');
    } else { closeGlide(true); await addClipAndAdvance({ name: gl.data.name, src }); showStatus('Added to the track'); }
  });
  $('glSave').addEventListener('click', async () => {
    const name = await askText('Save to My Sounds', $('glName').value.trim() || 'Chord glide'); if (!name) return;
    const glide = deepCopy(gl.data); glide.name = name;
    await libPut({ name, src: { kind: 'glide', glide }, chain: [], trim: { a: 0, b: null } });
    gl.dirty = false; showStatus('Saved to My Sounds');
  });
  glPointer();
  window.addEventListener('resize', () => { if (!$('glide').hidden) glDraw(); });
})();
