'use strict';
/* =====================================================================
   Listen — Chord Glide
   Type chord names (or tap an idea). Five voices (bass + four upper
   voices) slide smoothly from chord to chord, each to the nearest note
   of the next chord. Shown as a piano roll with glowing glide lines.
   Uses helpers from app.js (SR, clamp, mtof, SVF, polyblep, panGains,
   newBuf, trimTailSilence, normalizeBuf, playBuf …).
   ===================================================================== */

const GL_SOUNDS = ['Pad', 'Strings', 'Glass', 'Choir', 'Chip', 'Organ', 'Brass', 'Supersaw', 'Flute', 'Soft', 'Dark', 'Ooh', 'Voice'];
const GL_VOICES = [2, 3, 4, 5, 6, 7, 8]; // keys held at once (bass + upper voices)
const GL_RND = [0, 2, 3, 4, 5, 6, 8, 12, 16]; // chords for 🎲 Random (0 = varied)
const GL_SECS = [0.1, 0.2, 0.4, 0.8, 1.5, 2.5, 3.5, 5]; // short ones for calls and animal sounds
const GL_GLIDES = [['Short', 0.12], ['Medium', 0.3], ['Long', 0.55], ['Always', 0.95]];
const GL_SPACES = [['Dry', null], ['Room', { size: 30, mix: 25 }], ['Hall', { size: 75, mix: 40 }]];
// Voices and animals: whole settings, not just chords. Melody mode, the Voice sound and *n lengths do most of the work.
const GL_CALLS = [
  ['🐺 Wolf', { mode: 'melody', chords: 'A3 E4*3 D4 G3*2', sound: 12, vowels: 'u o u u', size: 1, sec: 0.8, glide: 2, artic: 0, space: 2, end: 0, fan: false }],
  ['🐱 Cat', { mode: 'melody', chords: 'G5 C6*1.5 F5*2', sound: 12, vowels: 'i a u', size: 0, sec: 0.2, glide: 3, artic: 0, space: 1, end: 1, fan: false }],
  ['🐮 Cow', { mode: 'melody', chords: 'A2*0.5 B2*2 F2*2', sound: 12, vowels: 'm u u', size: 3, sec: 0.4, glide: 2, artic: 0, space: 1, end: 1, fan: false }],
  ['🐋 Whale', { mode: 'melody', chords: 'C3*2 G3*3 E3*2 A2*3', sound: 12, vowels: 'u o a u', size: 3, sec: 1.5, glide: 2, artic: 0, space: 2, end: 0, fan: false }],
  ['🦉 Owl', { mode: 'melody', chords: 'D5 A4 A4*2', sound: 12, vowels: 'u', size: 0, sec: 0.4, glide: 0, artic: 2, space: 1, end: 1, fan: false }],
  ['🐒 Monkey', { mode: 'melody', chords: 'C5 G5 C5 G5 C6 G6*2', sound: 12, vowels: 'u u u a a a', size: 0, sec: 0.2, glide: 1, artic: 1, space: 1, end: 1, fan: false }],
  ['🐦 Bird', { mode: 'melody', chords: 'E6 B6 G6 C7 E6*0.5 B6*0.5 E7*2', sound: 2, sec: 0.1, glide: 2, artic: 2, space: 1, end: 1, fan: false }],
  ['😮‍💨 Sigh', { mode: 'melody', chords: 'D5 A4*3', sound: 12, vowels: 'a o', size: 1, sec: 0.4, glide: 3, artic: 0, space: 1, end: 1, fan: false }],
  ['🎵 Hum', { mode: 'melody', chords: 'C4*2 E4 G4 E4 C4*3', sound: 12, vowels: 'm', size: 1, sec: 0.4, glide: 0, artic: 0, space: 1, end: 0, fan: false }],
  ['👻 Ghost choir', { mode: 'chords', chords: 'Am F Dm E', sound: 12, vowels: 'u a o u', size: 1, voices: 5, sec: 3.5, glide: 2, artic: 0, space: 2, end: 0, fan: true, fanChord: false, from: '' }],
];
const GL_ARTICS = ['Connected', 'Syllables', 'Separate'];
const GL_COLORS = ['#ffd43b', '#ff5d73', '#ff8fd8', '#7cc4ff', '#7dffb0', '#ffb36b', '#b59cff']; // bass → … ; the top voice is white
const glColor = (v, n) => (v === n - 1 ? '#ffffff' : GL_COLORS[v % GL_COLORS.length]);
const GL_IDEAS = [
  ['Epic', 'Dm Bb F C Gm Bb A7'],
  ['Hopeful', 'C G Am F'],
  ['Dreamy', 'Fmaj7 Em7 Dm7 Cmaj7'],
  ['Sad', 'Am F C G'],
  ['Mystery', 'Cm Ab Fm G7'],
  ['Space', 'Dsus2 Bbmaj7 Fadd9 C'],
];
const GL_TYPES = { ...CHORD_TYPES, '': [0, 4, 7], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10],
  '7sus4': [0, 5, 7, 10], 5: [0, 7] };
const GL_LO = 55, GL_HI = 81; // upper voices between G3 and A5 (wider with more voices)
const GL_ENDS = [['Long', 1.5], ['Short', 0.35], ['Cut', 0]]; // release time in seconds
const GL_DEF_UP = [59, 63, 66, 71], GL_DEF_BASS = 43;

// Fields added later (from, end, loop in 0.7.0, voices in 0.9.0) are optional, so older glides keep sounding the same.
function glNewData() {
  return { name: 'Chord glide', chords: GL_IDEAS[0][1], sound: 0, sec: 3.5, glide: 1, fan: true, fanChord: false, from: '', end: 0, loop: false, space: 2, voices: 5,
    mode: 'chords', vowels: 'a', size: 1, artic: 0, real: '', edits: [] };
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

// Upper notes for a chord (four by default): all chord tones (fifth dropped first, then the root, if
// there are too many), close together, and as little movement as possible from the previous chord.
function glVoiceUpper(ch, prev, up = 4) {
  let req = [...new Set(ch.pcs)];
  if (req.length > up) req = req.filter((pc) => pc !== (ch.root + 7) % 12);
  if (req.length > up) req = [...req.filter((pc) => pc !== ch.root), ch.root]; // the bass already has the root
  req = req.slice(0, up);
  const third = ch.ivs.find((i) => i === 3 || i === 4), wide = Math.max(0, up - 4);
  const cand = [];
  for (let m = GL_LO - 3 * wide; m <= GL_HI + 3 * wide; m++) if (ch.pcs.includes(m % 12)) cand.push(m);
  let best = null, bestCost = Infinity;
  const pick = [];
  const strict = (s) => s.every((v, i) => !i || v - s[i - 1] <= 9) && s[s.length - 1] - s[0] <= 19 + 5 * wide;
  const tryAll = (relax) => {
    const rec = (start) => {
      if (pick.length === up) {
        if (!req.every((pc) => pick.some((v) => v % 12 === pc)) || (!relax && !strict(pick))) return;
        let cost = 0;
        for (let i = 0; i < up; i++) cost += Math.abs(pick[i] - prev[i]);
        if (third != null) cost += 0.6 * (pick.filter((v) => v % 12 === (ch.root + third) % 12).length - 1); // prefer doubling the root
        cost += 0.08 * Math.abs(pick.reduce((a, b) => a + b, 0) / up - 66); // don't drift away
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
// Starting point for the voice leading: the classic four voices, or an even spread for other counts.
function glDefUp(up) { return up === 4 ? GL_DEF_UP : Array.from({ length: up }, (_, i) => Math.round(66 + (i - (up - 1) / 2) * 4)); }
const glVoiceCount = (D) => (GL_VOICES.includes(D.voices) ? D.voices : 5);
// A note with octave (C6, G2, F#4); C6 is the note here, not the sixth chord.
function glParseNote(t) {
  const nm = (t || '').trim().replace(/♯/g, '#').replace(/♭/g, 'b').match(/^([A-Ha-h])(#|b|is|es)?(-?\d)$/);
  if (!nm) return null;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 }[nm[1].toUpperCase()] + (nm[2] === '#' || nm[2] === 'is' ? 1 : nm[2] ? -1 : 0);
  return clamp((+nm[3] + 1) * 12 + pc, 24, 108);
}
// "Am*2" or "E4*1.5": the chord or note lasts that many times the length per chord (default 1).
function glSplitWeight(t) {
  const m = t.match(/^(.+?)[*×](\d+(?:[.,]\d+)?)$/);
  return m ? [m[1], clamp(parseFloat(m[2].replace(',', '.')) || 1, 0.25, 8)] : [t, 1];
}
// Where "Fan out" starts: a note with octave (C6, G2) → all voices on that note; or a chord (Am, F#7) → voiced like any chord.
function glFromNotes(text, chord, N = 5) {
  const t = (text || '').trim().replace(/♯/g, '#').replace(/♭/g, 'b');
  if (!t) return null;
  if (chord) { const c = glParseChord(t); return c ? [glNearest(c.bass, GL_DEF_BASS, 36, 52), ...glVoiceUpper(c, glDefUp(N - 1), N - 1)] : null; }
  const m = glParseNote(t);
  return m == null ? null : Array(N).fill(m);
}
function glNearest(pc, near, lo, hi) {
  let best = null;
  for (let m = lo; m <= hi; m++) if (m % 12 === pc && (best == null || Math.abs(m - near) < Math.abs(best - near))) best = m;
  return best;
}

// Everything the renderer and the piano roll need: notes per voice and chord, and the timing.
// Melody mode: the tokens are single notes (A3 E4*2 C4) played by one voice.
function glPlan(D) {
  const melody = D.mode === 'melody', toks = glTokens(D.chords), chords = [], bad = [];
  toks.forEach((t0) => {
    const [t, w] = glSplitWeight(t0);
    if (melody) { const m = glParseNote(t); if (m != null) chords.push({ tok: t0, w, midi: m, label: midiName(m).replace('#', '♯') }); else bad.push(t0); }
    else { const c = glParseChord(t); if (c) chords.push({ ...c, tok: t0, w }); else bad.push(t0); }
  });
  const N = melody ? 1 : glVoiceCount(D), notes = Array.from({ length: N }, () => []); // [voice][chord] midi; voice 0 = bass
  const loop = !!D.loop && chords.length > 0, fan = !loop && !!D.fan, fanChord = !melody && !!D.fanChord;
  const from = fan ? glFromNotes(D.from, fanChord, N) : null, fromBad = fan && !!(D.from || '').trim() && !from;
  const fromChord = fanChord && !!from;
  let prevUp = fromChord ? from.slice(1) : glDefUp(N - 1), prevBass = fromChord ? from[0] : GL_DEF_BASS;
  chords.forEach((c, k) => {
    const all = melody ? [c.midi] : [glNearest(c.bass, prevBass, 36, 52), ...glVoiceUpper(c, prevUp, N - 1)];
    for (const e of D.edits || []) if (e.k === k && e.tok === c.tok && e.v < N) all[e.v] = e.m;
    all.forEach((m, v) => notes[v].push(m));
    prevBass = all[0]; prevUp = all.slice(1);
  });
  const sec = D.sec, intro = chords.length && fan ? Math.max(2, sec) : 0, gf = Math.min(0.95, GL_GLIDES[D.glide][1]);
  const starts = [], lens = [], gls = [];
  let t = intro;
  for (const c of chords) { starts.push(t); lens.push(c.w * sec); gls.push(gf * c.w * sec); t += c.w * sec; }
  const auto = chords.length ? Math.max(...notes.map((n) => n[0])) + 12 : 72; // default: one octave above the top voice
  const startNotes = from || Array(N).fill(auto);
  const rel = loop ? 0 : GL_ENDS[D.end || 0][1], cycle = t - intro, units = chords.reduce((a, c) => a + c.w, 0);
  const total = intro + cycle + rel;
  return { chords, bad, notes, sec, intro, startNotes, fromBad, loop, rel, cycle, total, units, starts, lens, gls, melody, gl: gf * sec };
}
// Index of the chord that sounds at time t (0 during the fan-out).
function glChordAt(P, t) {
  let k = 0;
  while (k < P.starts.length - 1 && t >= P.starts[k + 1]) k++;
  return k;
}
// Pitch path of one voice as segments { t0, t1, m0, m1 }; glides end exactly when the next chord starts.
function glPath(P, v) {
  const segs = [], N = P.chords.length, n = P.notes[v];
  if (!N) return segs;
  if (P.intro) segs.push({ t0: 0, t1: P.intro, m0: P.startNotes[v], m1: n[0], fan: true });
  for (let k = 0; k < N; k++) {
    const t = P.starts[k], last = k === N - 1, gl = P.gls[k];
    const end = last && !P.loop ? P.total : t + P.lens[k];
    const next = last ? (P.loop ? n[0] : null) : n[k + 1]; // in a loop the last chord glides back into the first
    if (next != null && next !== n[k]) {
      segs.push({ t0: t, t1: end - gl, m0: n[k], m1: n[k] });
      segs.push({ t0: end - gl, t1: end, m0: n[k], m1: next });
    } else segs.push({ t0: t, t1: end, m0: n[k], m1: n[k] });
  }
  return segs;
}
// Where the vowel is at time t: chord index plus how far the glide to the next chord has come (0..1).
function glMorphAt(P, t) {
  const N = P.chords.length;
  if (!N || t < P.intro) return [0, 0, 0];
  const k = glChordAt(P, t), hasNext = k < N - 1 || P.loop, gs = P.starts[k] + P.lens[k] - P.gls[k];
  const u = hasNext && t > gs ? glEase((t - gs) / Math.max(1e-6, P.gls[k]), false) : 0;
  return [k, k < N - 1 ? k + 1 : 0, u];
}
// Volume of a note at time t: Connected (always 1), Syllables (dips between notes) or Separate (gaps).
function glAmpAt(P, t, artic) {
  if (!artic || !P.chords.length || t < P.intro) return 1;
  const k = glChordAt(P, t), u = t - P.starts[k], L = P.lens[k], open = k === P.chords.length - 1 && !P.loop; // the last note fades with the end setting
  if (artic === 1) {
    const a = Math.min(0.05, L * 0.2), r = Math.min(0.15, L * 0.3);
    const env = Math.min(1, u / a) * (open || u < L - r ? 1 : Math.max(0, (L - u) / r));
    return 0.1 + 0.9 * env;
  }
  const a = Math.min(0.02, L * 0.1);
  return Math.min(1, u / a) * (open ? 1 : clamp((0.85 * L - u) / (0.15 * L), 0, 1));
}

/* ---------- Voice: vowels ---------- */
// Formants [F1, F2, F3 in Hz, level of F2, level of F3] of sung vowels; m and n hum.
const GL_VOWELS = {
  a: [730, 1150, 2700, 0.55, 0.25], e: [450, 1900, 2600, 0.45, 0.3], i: [300, 2250, 3000, 0.3, 0.25], o: [470, 850, 2500, 0.6, 0.15],
  u: [330, 750, 2400, 0.4, 0.1], 'ä': [600, 1700, 2550, 0.5, 0.25], 'ö': [420, 1450, 2300, 0.45, 0.2], 'ü': [300, 1700, 2200, 0.35, 0.2],
  m: [260, 1000, 2300, 0.08, 0.03], n: [280, 1400, 2500, 0.06, 0.04],
};
const GL_SIZES = [['Small', 1.3], ['Medium', 1], ['Big', 0.82], ['Giant', 0.68]]; // formants scaled: cat … whale
// "mi-a-u" or "i a u" → ['m', 'i', 'a', 'u']; letters that are no vowel are skipped.
function glParseVowels(text) {
  const t = (text || '').toLowerCase().replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü').replace(/y/g, 'ü');
  const out = [...t].filter((ch) => GL_VOWELS[ch]);
  return out.length ? out : ['a'];
}
// Formants at time t: the vowel of the current note, morphing into the next one while the pitch glides.
function glVowelFn(P, D) {
  const V = glParseVowels(D.vowels), sz = (GL_SIZES[D.size] || GL_SIZES[1])[1];
  return (t) => {
    const [k, k2, u] = glMorphAt(P, t), a = GL_VOWELS[V[k % V.length]], b = GL_VOWELS[V[k2 % V.length]];
    return a.map((x, i) => (x + (b[i] - x) * u) * (i < 3 ? sz : 1));
  };
}

function glEase(u, fan) { u = clamp(u, 0, 1); return fan ? u * u * u * (u * (u * 6 - 15) + 10) : u * u * (3 - 2 * u); }
function glMidiAt(segs, t) {
  for (const s of segs) if (t < s.t1 || s === segs[segs.length - 1]) return s.m0 + (s.m1 - s.m0) * glEase((t - s.t0) / Math.max(1e-6, s.t1 - s.t0), s.fan);
  return 60;
}

/* ---------- Sound ---------- */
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
// Renders one voice into L/R. midiFn(i) gives the (fractional) note at sample i; att/rel are fade in/out in seconds.
// Sounds: 0 Pad, 1 Strings, 2 Glass, 3 Choir, 4 Chip, 5 Organ, 6 Brass, 7 Supersaw, 8 Flute, 9 Soft, 10 Dark, 11 Ooh, 12 Voice (vowels)
const GL_VOICE = 12;
const GL_DETUNE = { 0: [-9, 0, 9], 1: [-5, 5], 3: [-6, 6], 6: [-7, 7], 7: [-24, -12, 0, 12, 24], 9: [-4, 4], 10: [-8, 8], 11: [-6, 6] }; // cents
const GL_VIB = { 1: 0.11, 3: 0.11, 6: 0.07, 8: 0.13, 11: 0.11, 12: 0.16 }; // vibrato depth in semitones
const glAttack = (sound) => (sound === 4 ? 0.01 : sound === 5 ? 0.02 : sound === 12 ? 0.06 : sound === 8 ? 0.2 : 0.35);
// ext (optional): amp(i) → volume of the note at sample i; vowel(i) → formants for the Voice sound.
function glVoice(sound, midiFn, n, L, R, gain, pan, bass, seed, att = glAttack(sound), rel = 1.5, ext = null) {
  const rnd = mulberry32(seed);
  const det = (GL_DETUNE[sound] || [0]).map((c) => Math.pow(2, c / 1200));
  const nd = det.length, ph = det.map(() => rnd()), dts = new Float64Array(nd), vib = GL_VIB[sound] || 0;
  const wave = sound === 4 || sound === 10 ? 'square' : sound === 2 || sound === 5 || sound === 8 ? 'sine' : sound === 9 ? 'tri' : 'saw';
  const f1 = new GlFilt(), f2 = new GlFilt(), f3 = new GlFilt();
  if (sound === 11) { f1.set(330, 5); f2.set(820, 6); f3.set(2300, 7); } // "oo" formants
  else { f1.set(750, 5); f2.set(1150, 6); f3.set(2700, 7); } // choir formants ("ah")
  const [gl, gr] = panGains(pan);
  att = Math.max(1, Math.round(att * SR)); rel = Math.max(1, Math.round(Math.max(0.005, rel) * SR));
  let p2 = rnd(), p3 = rnd(), ps = 0, f = 220, shimmer = 1, amp = 1, ampS = ext && ext.amp ? ext.amp(0) : 1;
  let tilt = 0, tiltC = 0.1, fa2 = 0.55, fa3 = 0.25; // Voice: glottal tilt and formant levels
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) { // pitch, filters and modulation once per 32 samples
      const t = i / SR;
      let m = midiFn(i);
      if (vib) m += Math.sin(TAU * 5.2 * t + seed) * vib * Math.min(1, t / 1.5); // vibrato
      if (sound === GL_VOICE) m += 0.05 * Math.sin(TAU * 1.3 * t + seed) + 0.03 * Math.sin(TAU * 2.9 * t + 2 * seed); // a living voice never holds still
      if (ext && ext.amp) amp = ext.amp(i);
      if (sound === GL_VOICE) {
        const v = ext && ext.vowel ? ext.vowel(i) : GL_VOWELS.a, F1 = Math.max(v[0], mtof(m) * 1.08); // high notes: F1 follows the pitch, as singers do
        f1.set(F1, clamp(F1 / 90, 2, 12)); f2.set(v[1], clamp(v[1] / 110, 3, 16)); f3.set(v[2], clamp(v[2] / 150, 4, 18));
        fa2 = v[3]; fa3 = v[4];
      }
      f = mtof(m);
      for (let j = 0; j < nd; j++) dts[j] = f * det[j] / SR;
      if (sound === 0) f1.set(clamp(f * 3, 500, 1800), 0.8);
      else if (sound === 1) f1.set(clamp(f * 6, 900, 4000), 0.7);
      else if (sound === 6) f1.set(clamp(f * (3 + 1.5 * Math.sin(TAU * 0.3 * t + seed)), 500, 5000), 1.3); // breathing brass
      else if (sound === 7) f1.set(clamp(f * 8, 1500, 9000), 0.6);
      else if (sound === 8) f2.set(clamp(f * 2, 200, 9000), 3); // breath noise around the tone
      else if (sound === 10) f1.set(clamp(f * 1.6 * (1 + 0.3 * Math.sin(TAU * 0.15 * t + seed)), 150, 1200), 2.2);
      if (sound === GL_VOICE) tiltC = 1 - Math.exp(-TAU * clamp(f * 4, 500, 4000) / SR);
      shimmer = sound === 5 ? 0.9 + 0.1 * Math.sin(TAU * 6.4 * t + seed) : 0.85 + 0.15 * Math.sin(TAU * 3.7 * t + seed);
    }
    let x = 0;
    for (let j = 0; j < nd; j++) {
      const dt = dts[j];
      let p = ph[j] + dt; if (p >= 1) p -= 1; ph[j] = p;
      if (wave === 'square') { const q = p + 0.5 >= 1 ? p - 0.5 : p + 0.5; x += (p < 0.5 ? 1 : -1) + polyblep(p, dt) - polyblep(q, dt); }
      else if (wave === 'sine') x += sinT(p);
      else if (wave === 'tri') x += 4 * Math.abs(p - 0.5) - 1;
      else x += 2 * p - 1 - polyblep(p, dt);
    }
    x /= nd;
    if (sound === 0 || sound === 1 || sound === 7 || sound === 10) x = f1.run(x);
    else if (sound === 2) { // glass: sine with soft upper partials and a gentle shimmer
      p2 += 2 * f / SR; if (p2 >= 1) p2 -= 1; p3 += 4.01 * f / SR; if (p3 >= 1) p3 -= 1;
      x = (x + 0.35 * sinT(p2) + 0.12 * sinT(p3)) * shimmer;
    } else if (sound === 3 || sound === 11) { f1.run(x); f2.run(x); f3.run(x); x = sound === 3 ? f1.bp * 1.4 + f2.bp * 0.9 + f3.bp * 0.35 + f1.lp * 0.25 : f1.bp * 1.5 + f2.bp * 0.55 + f3.bp * 0.12 + f1.lp * 0.4; }
    else if (sound === 5) { const p = ph[0]; x = (x + 0.55 * sinT(2 * p) + 0.4 * sinT(3 * p) + 0.25 * sinT(4 * p) + 0.12 * sinT(6 * p)) * 0.45 * shimmer; } // organ drawbars, light tremolo
    else if (sound === 6) x = Math.tanh(f1.run(x) * 1.8) * 0.7;
    else if (sound === 8) { f2.run(rnd() * 2 - 1); x = (x + 0.2 * sinT(2 * ph[0]) + f2.bp * 0.5) * 0.75; }
    else if (sound === 9) x *= 0.8;
    else if (sound === GL_VOICE) { // vocal folds (softened saw + breath) through three vowel resonances
      tilt += (x - tilt) * tiltC;
      const e = tilt + (rnd() * 2 - 1) * 0.12;
      f1.run(e); f2.run(e); f3.run(e);
      x = (f1.bp * f1.k + f2.bp * f2.k * fa2 + f3.bp * f3.k * fa3) * 1.6;
    } else x *= 0.45; // chip
    if (bass && sound !== 4 && sound !== GL_VOICE) { ps += f * 0.5 / SR; if (ps >= 1) ps -= 1; x += 0.7 * sinT(ps); } // sub octave
    let env = i < att ? i / att : 1;
    if (i > n - rel) env *= (n - i) / rel;
    if (ext && ext.amp) { ampS += (amp - ampS) * 0.03; env *= ampS; } // smoothed volume per note
    x *= env * gain;
    L[i] += x * gl; R[i] += x * gr;
  }
}
// Fast stereo reverb (Freeverb style: 8 damped combs + 4 allpasses per side). Adds a tail.
function glReverb(b, size, mix, trim = true) {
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
  return trim ? trimTailSilence(out) : out;
}
// Stereo place of a voice: the bass in the middle, upper voices spread left and right.
function glPan(v, N) {
  if (N === 5) return [0, -0.5, 0.2, -0.2, 0.5][v];
  if (!v || N < 3) return 0;
  const i = v - 1, up = N - 1;
  return (i % 2 ? 1 : -1) * (0.2 + 0.35 * i / (up - 1));
}
/* ---------- Recorded instruments ---------- */
// One gliding voice from recordings (D.real). Held instruments (strings, winds, organs) slide their recording
// and hand over to the next recorded note when the pitch gets closer to it, with a short crossfade.
// Plucked and struck ones (piano, guitars, harp) strike again on every chord and bend while they ring.
function glVoiceReal(set, midiFn, tAt, P, n, L, R, gain, pan, att, rel, ext) {
  const [gl, gr] = panGains(pan), XF = Math.round((set.sus ? 0.06 : 0.03) * SR);
  att = Math.max(1, Math.round(att * SR)); rel = Math.max(1, Math.round(Math.max(0.005, rel) * SR));
  const near = (m) => { let s = set.notes[0]; for (const x of set.notes) if (Math.abs(x.m - m) < Math.abs(s.m - m)) s = x; return s; };
  const read = (r) => {
    const x = r.s.x;
    if (r.pos >= x.length - 2) { if (!r.s.P) return 0; r.pos -= r.s.P * Math.ceil((r.pos - (x.length - 2)) / r.s.P); } // held: play on endlessly
    const j = r.pos | 0, y = x[j] + (x[j + 1] - x[j]) * (r.pos - j);
    r.pos += r.rate;
    return y;
  };
  let cur = null, old = null, fade = 0, lastK = null, amp = 1, ampS = ext && ext.amp ? ext.amp(0) : 1;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const m = midiFn(i);
      if (set.sus) {
        const s = near(m);
        if (!cur) cur = { s, pos: 0 };
        else if (s !== cur.s && !old && Math.abs(m - s.m) + 0.7 < Math.abs(m - cur.s.m)) { old = cur; cur = { s, pos: s.S }; fade = XF; } // hand over (with a little hysteresis)
      } else {
        const t = tAt(i), k = t < P.intro ? -1 : glChordAt(P, t);
        if (k !== lastK) { lastK = k; if (cur) { old = cur; fade = XF; } cur = { s: near(m), pos: 0 }; } // strike again
      }
      cur.rate = Math.pow(2, (m - cur.s.m) / 12);
      if (old) old.rate = Math.pow(2, (m - old.s.m) / 12);
      if (ext && ext.amp) amp = ext.amp(i);
    }
    let y = read(cur);
    if (old) {
      const w = fade / XF, yo = read(old);
      y = set.sus ? y * Math.sin((1 - w) * Math.PI / 2) + yo * Math.sin(w * Math.PI / 2) : y + yo * w; // a new strike comes in at once
      if (--fade <= 0) old = null;
    }
    let env = i < att ? i / att : 1;
    if (i > n - rel) env *= (n - i) / rel;
    if (ext && ext.amp) { ampS += (amp - ampS) * 0.03; env *= ampS; }
    y *= env * gain;
    L[i] += y * gl; R[i] += y * gr;
  }
}
const glRealName = (D) => (D.real && REAL_INSTS.some((r) => r[0] === D.real) ? D.real : '');

async function renderGlide(D) {
  const P = glPlan(D), N = P.notes.length, sp = GL_SPACES[D.space][1], ug = 0.17 * Math.sqrt(4 / Math.max(1, N - 1));
  if (!P.chords.length) return newBuf(1);
  const real = glRealName(D) ? await realGet(glRealName(D)) : null; // null: plays the synth sound instead
  const vowel = !real && D.sound === GL_VOICE ? glVowelFn(P, D) : null, artic = D.artic || 0;
  const voices = (b, n, midiAt, att, rel) => {
    const ext = vowel || artic ? { amp: artic ? (i) => glAmpAt(P, midiAt(i), artic) : null, vowel: vowel ? (i) => vowel(midiAt(i)) : null } : null;
    for (let v = 0; v < N; v++) {
      const segs = glPath(P, v), g = P.melody ? 0.3 : v ? ug : 0.22, midi = (i) => glMidiAt(segs, midiAt(i));
      if (real) glVoiceReal(real, midi, midiAt, P, n, b.L, b.R, g * 1.3, glPan(v, N), real.sus ? Math.min(att, 0.05) : 0.003, rel, ext);
      else glVoice(D.sound, midi, n, b.L, b.R, g, glPan(v, N), v === 0 && !P.melody, 1000 + v * 77, att, rel, ext);
    }
  };
  if (P.loop) {
    // Seamless loop: render two cycles (plus a little), keep the second one (it already carries the
    // reverb tail of the first) and crossfade its start with what follows it.
    const cyc = Math.max(1, Math.round(P.cycle * SR)), x = Math.min(cyc >> 1, Math.round(0.05 * SR)), n = 2 * cyc + x;
    let b = newBuf(n);
    voices(b, n, (i) => (i % cyc) / SR, 0.01, 0);
    if (sp) b = glReverb(b, sp.size / 100, sp.mix / 100, false);
    const out = newBuf(cyc);
    for (const [o, a] of [[out.L, b.L], [out.R, b.R]]) {
      for (let i = 0; i < cyc; i++) o[i] = a[cyc + i];
      for (let i = 0; i < x; i++) { const w = i / x; o[i] = a[cyc + i] * w + a[2 * cyc + i] * (1 - w); }
    }
    return normalizeBuf(out, 0.89);
  }
  const n = Math.max(1, Math.round(P.total * SR)), end = D.end || 0;
  let b = newBuf(n);
  voices(b, n, (i) => i / SR, glAttack(D.sound), P.rel);
  if (sp) {
    b = glReverb(b, sp.size / 100, sp.mix / 100);
    if (end === 1) b = sliceBuf(b, 0, Math.min(bufLen(b) / SR, P.total + 0.8)); // short: only a little hall after the end
    if (end === 2) b = sliceBuf(b, 0, P.total); // cut: stop right at the end of the last chord
  }
  return normalizeBuf(fadeEdges(b, 0.005, end === 2 ? 0.01 : end === 1 ? 0.3 : 0.05), 0.89);
}
function glNoteBuf(D, m) { // short preview while dragging a note
  const n = Math.round(0.6 * SR), b = newBuf(n), set = REAL_READY.get(glRealName(D));
  if (set) realNote(set, mtof(m), n - Math.round(0.25 * SR), Math.round(0.25 * SR), 0, b.L, b.R, 1, 1, 0.6);
  else glVoice(D.sound, () => m, n, b.L, b.R, 0.5, 0, false, 5, 0.01, 0.25);
  return fadeEdges(b, 0.005, 0.25);
}

/* =====================================================================
   Editor (full screen, like the Sound Workshop)
   ===================================================================== */
const gl = { data: null, clipId: null, plan: null, buf: null, key: '', pos: 0, play: null, drag: null, dirty: false, undo: [], redo: [], typing: false };
const glKey = () => JSON.stringify([gl.data.chords, gl.data.sound, gl.data.sec, gl.data.glide, gl.data.fan, gl.data.fanChord, gl.data.from, gl.data.end, gl.data.loop, gl.data.space, gl.data.voices, gl.data.mode, gl.data.vowels, gl.data.size, gl.data.artic, gl.data.real, gl.data.edits]);

// part: opened from a Chord glide part of the Loop station { partId, bpm, beats, fit }: timing follows the loop
function openGlide(data, clipId, part = null) {
  stopPlayback();
  gl.data = { ...glNewData(), ...data }; gl.clipId = clipId; gl.part = part; gl.pos = 0; gl.play = null; gl.dirty = false; gl.undo = []; gl.redo = [];
  gl.data.edits ||= [];
  $('glUse').textContent = part ? 'Update loop part' : clipId ? 'Update clip' : 'Add to track';
  $('glLoopAdd').hidden = !!part;
  $('glIdeas').innerHTML = GL_IDEAS.map(([n], i) => `<button class="chip" data-i="${i}">${n}</button>`).join('') + '<span class="gl-rnd"><button class="chip" data-i="r">🎲 Random</button><select id="glRndN" title="How many chords 🎲 Random makes">'
    + GL_RND.map((v) => `<option value="${v}"${v === glRndN() ? ' selected' : ''}>${v ? v + ' chords' : 'Any number'}</option>`).join('') + '</select></span>';
  $('glCalls').innerHTML = GL_CALLS.map(([n], i) => `<button class="chip" data-i="${i}">${n}</button>`).join('');
  $('glide').hidden = false; document.body.classList.add('ws-open'); $('glide').scrollTop = 0;
  navOpenTool('glide');
  glInputs(); glRefresh();
}
// Returns false when the user keeps the editor open.
function closeGlide(force) {
  if ($('glide').hidden) return true;
  if (!force && gl.dirty && !confirm('Close Chord Glide and discard your changes?')) return false;
  stopPlayback(); $('glide').hidden = true; document.body.classList.remove('ws-open');
  return true;
}
function glInputs() { $('glName').value = gl.data.name; $('glChords').value = gl.data.chords; $('glFrom').value = gl.data.from || ''; $('glVowels').value = gl.data.vowels || ''; }

/* ---------- Undo / redo (own history, like the Sound Workshop) ---------- */
function glPush() {
  gl.undo.push(JSON.stringify(gl.data)); while (gl.undo.length > settings.undo) gl.undo.shift();
  gl.redo = []; glUndoButtons();
}
function glUndoButtons() { $('glUndo').disabled = !gl.undo.length; $('glRedo').disabled = !gl.redo.length; }
function glUndo(redo) {
  const from = redo ? gl.redo : gl.undo, to = redo ? gl.undo : gl.redo;
  if (!from.length) return;
  to.push(JSON.stringify(gl.data)); gl.data = JSON.parse(from.pop()); gl.typing = false;
  glInputs(); glChanged();
}

function glSegments() {
  const set = (id, labels, cur) => { $(id).innerHTML = labels.map((l, i) => `<button data-v="${i}" class="${i === cur ? 'active' : ''}">${l}</button>`).join(''); };
  const D = gl.data;
  const real = glRealName(D);
  set('glSound', GL_SOUNDS, real ? -1 : D.sound); // a recorded instrument replaces the synth sound
  $('glReal').value = real;
  set('glVoices', GL_VOICES, GL_VOICES.indexOf(glVoiceCount(D)));
  set('glMode', ['Chords', 'Melody (single notes)'], D.mode === 'melody' ? 1 : 0);
  set('glVSize', GL_SIZES.map((z) => z[0]), D.size ?? 1);
  set('glArtic', GL_ARTICS, D.artic || 0);
  const mel = D.mode === 'melody';
  $('glVoicesBox').hidden = mel; $('glVoiceBox').hidden = D.sound !== GL_VOICE || !!real;
  $('glChordsLbl').textContent = mel ? 'Notes' : 'Chords'; $('glSecLbl').textContent = mel ? 'Length per note' : 'Length per chord';
  $('glChords').placeholder = mel ? 'A3 E4*2 C4' : 'Am F C G';
  set('glSec', GL_SECS.map((s) => s + ' s'), GL_SECS.indexOf(D.sec));
  set('glGlide', GL_GLIDES.map((g) => g[0]), D.glide);
  set('glLoop', ['Off', 'Loop'], D.loop ? 1 : 0);
  set('glFan', ['From a note', 'From a chord', 'Straight'], !D.fan ? 2 : D.fanChord ? 1 : 0);
  set('glEnd', GL_ENDS.map((e) => e[0]), D.end || 0);
  set('glSpace', GL_SPACES.map((s) => s[0]), D.space);
  $('glStartBox').hidden = $('glEndBox').hidden = !!D.loop;
  $('glTimeBox').hidden = $('glTimeBox2').hidden = !!gl.part;
  $('glPartHint').hidden = !gl.part;
  if (gl.part) $('glPartHint').textContent = `Part of the Loop station: tempo (${gl.part.bpm} BPM) and chord length come from there, and the last chord glides back into the first.`;
  $('glFromRow').hidden = !D.fan;
  if (mel) $('glFan').children[1].disabled = true; // a single voice starts from a note
  $('glFrom').placeholder = D.fanChord ? 'A chord, e.g. Am or F#7' : 'Auto (an octave above), or e.g. C6';
  $('glLoopHint').hidden = !D.loop || !!gl.part;
}
function glRefresh() {
  if (gl.part) { // chords spread over the loop (or a fixed length per chord), always looping
    const n = Math.max(0.25, glPlan({ ...gl.data, loop: true }).units), Q = gl.part;
    Object.assign(gl.data, { loop: true, fan: false, sec: (Q.fit ? Q.fit : Q.beats / n) * 60 / Q.bpm });
  }
  gl.plan = glPlan(gl.data);
  const P = gl.plan, warn = [];
  if (P.bad.length) warn.push('not understood: ' + P.bad.join(' '));
  if (P.fromBad) warn.push('start "' + gl.data.from.trim() + '" not understood');
  $('glInfo').textContent = P.chords.length
    ? `${P.chords.length} ${P.melody ? 'note' : 'chord'}${P.chords.length === 1 ? '' : 's'} · ${(P.loop ? P.cycle : P.total).toFixed(1)} s${P.loop ? ' loop' : ''}` + (warn.length ? ' · ' + warn.join(' · ') : '')
    : gl.data.mode === 'melody' ? 'Type a few notes with their octave, for example: A3 E4*2 C4' : 'Type a few chord names, for example: Am F C G';
  $('glInfo').classList.toggle('warn', !!warn.length || !P.chords.length);
  $('glPlay').disabled = $('glUse').disabled = $('glSave').disabled = !P.chords.length;
  glSegments(); glUndoButtons(); glDraw();
}
function glChanged(stop = true) {
  gl.dirty = true;
  if (stop && gl.play) stopPlayback();
  const P = glPlan(gl.data);
  gl.pos = Math.min(gl.pos, P.loop ? P.cycle : P.total);
  glRefresh();
}
async function glBuffer() {
  const k = glKey();
  if (gl.key !== k || !gl.buf) { showStatus('Rendering…', 0); gl.buf = await renderGlide(gl.data); gl.key = k; hideStatus(); }
  return gl.buf;
}
async function glStart(from) {
  if (!gl.plan.chords.length) return;
  const b = await glBuffer(), dur = bufLen(b) / SR, loop = gl.plan.loop;
  if (from == null) from = !loop && gl.pos >= dur - 0.05 ? 0 : gl.pos;
  from = clamp(from, 0, Math.max(0, dur - 0.01));
  // a loop plays endlessly; starting in the middle uses a rotated copy so the loop stays seamless
  const src = loop ? (from > 0 ? { L: Float32Array.from([...b.L.subarray(Math.round(from * SR)), ...b.L.subarray(0, Math.round(from * SR))]),
    R: Float32Array.from([...b.R.subarray(Math.round(from * SR)), ...b.R.subarray(0, Math.round(from * SR))]) } : b) : sliceBuf(b, from, dur);
  playBuf(src, { loop, onEnd: (stopped) => { const p = gl.play; gl.play = null; if (!stopped && p) gl.pos = 0; glButtons(); glOverlay(); } });
  gl.play = { from, t0: player.t0, dur: loop ? dur : dur - from, loop };
  glButtons(); requestAnimationFrame(glTick);
}
function glCurPos() {
  if (!gl.play) return gl.pos;
  const e = Math.max(0, actx.currentTime - gl.play.t0);
  return gl.play.loop ? (gl.play.from + e) % gl.play.dur : gl.play.from + Math.min(e, gl.play.dur);
}
function glTick() { glOverlay(); if (gl.play) requestAnimationFrame(glTick); }
function glButtons() { $('glPlay').textContent = gl.play ? '❚❚' : '▶'; }

/* ---------- Piano roll ---------- */
const GL_KB = 38, GL_RULER = 22;
function glGeom() {
  const cv = $('glRoll'), W = cv.clientWidth, H = cv.clientHeight, P = gl.plan;
  let lo = 127, hi = 0;
  P.notes.forEach((n) => n.forEach((m) => { lo = Math.min(lo, m); hi = Math.max(hi, m); }));
  if (P.intro) P.startNotes.forEach((m) => { lo = Math.min(lo, m); hi = Math.max(hi, m); });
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
    const t0 = P.starts[k];
    for (let b = 1; b < 4; b++) { c.fillStyle = '#353d49'; c.fillRect(Math.round(G.x(t0 + b * P.lens[k] / 4)), GL_RULER, 1, G.H); }
    c.fillStyle = '#56616f'; c.fillRect(Math.round(G.x(t0)), GL_RULER, 1, G.H);
  });
  // ruler with chord names
  c.fillStyle = '#1b2026'; c.fillRect(0, 0, G.W, GL_RULER);
  c.font = '600 12px -apple-system, Segoe UI, Roboto, sans-serif'; c.textBaseline = 'middle';
  P.chords.forEach((ch, k) => { const x = G.x(P.starts[k]); c.fillStyle = '#56616f'; c.fillRect(Math.round(x), 4, 1, GL_RULER - 4); c.fillStyle = '#e6e9ee'; c.fillText(ch.label, x + 4, GL_RULER / 2 + 1); });
  if (P.loop) { c.fillStyle = '#ffd43b'; c.textAlign = 'right'; c.fillText('↻ ' + P.chords[0].label, G.W - 4, GL_RULER / 2 + 1); c.textAlign = 'left'; }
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
    const segs = glPath(P, v), col = glColor(v, P.notes.length);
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
    const segs = glPath(P, v), col = glColor(v, P.notes.length);
    c.beginPath();
    for (let x = G.x(0); x <= G.x(P.total); x += 2) { const y = G.y(glMidiAt(segs, G.t(x))); x === G.x(0) ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.strokeStyle = col; c.shadowColor = col; c.lineJoin = 'round';
    c.globalAlpha = 0.35; c.lineWidth = 5; c.shadowBlur = 14; c.stroke();
    c.globalAlpha = 1; c.lineWidth = 1.8; c.shadowBlur = 6; c.stroke();
    c.shadowBlur = 0;
    // dots where a chord starts (drag them to change a note)
    n.forEach((m, k) => {
      const x = G.x(P.starts[k]), y = G.y(m), edited = (gl.data.edits || []).some((e) => e.k === k && e.v === v && e.tok === P.chords[k].tok);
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
  const k = glChordAt(P, t);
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
    const m = glMidiAt(glPath(P, v), t), y = G.y(m), col = glColor(v, P.notes.length), r = Math.round(m);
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
    const x0 = G.x(P.starts[k]), x1 = Math.max(x0 + 8, G.x(P.starts[k] + P.lens[k] - P.gls[k])), y = G.y(m);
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
    if (h) { gl.drag = { ...h, y0: y, m0: h.m, pushed: false }; return; }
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
    if (!gl.drag.pushed) { glPush(); gl.drag.pushed = true; }
    gl.data.edits = gl.data.edits.filter((e2) => !(e2.k === k && e2.v === v));
    gl.data.edits.push({ k, v, m, tok });
    glChanged(); playBuf(glNoteBuf(gl.data, m));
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
// How many chords 🎲 Random makes is a preference of this device, not part of a glide.
function glRndN() { const v = +localStorage.getItem('listen-glRndN'); return GL_RND.includes(v) ? v : 0; }
function glRandom(count = 0) {
  const FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const minor = Math.random() < 0.5, key = Math.floor(Math.random() * 12);
  const names = [1, 3, 5, 8, 10].includes(key) || (minor ? [0, 2, 5, 7].includes(key) : key === 5) ? FL : SH;
  // [semitones above the key, quality]
  const deg = minor ? [[0, 'm'], [5, 'm'], [7, '7'], [8, ''], [3, ''], [10, ''], [7, 'm']] : [[0, ''], [7, ''], [9, 'm'], [5, ''], [2, 'm'], [4, 'm'], [7, '7']];
  const len = count || 4 + 2 * Math.floor(Math.random() * 3), out = [deg[0]];
  const last = minor ? deg[2] : Math.random() < 0.5 ? deg[1] : deg[3]; // ends on a chord that leads home
  while (out.length < len - 1) {
    const d = deg[1 + Math.floor(Math.random() * (deg.length - 1))];
    if (d !== out[out.length - 1] && !(out.length === len - 2 && d === last)) out.push(d); // no chord twice in a row
  }
  if (len > 1) out.push(last);
  return out.map(([s, q]) => names[(key + s) % 12] + q).join(' ');
}

/* ---------- Wiring ---------- */
(function glInit() {
  $('glideBtn').addEventListener('click', () => openGlide(glNewData(), null));
  $('glClose').addEventListener('click', () => navCloseTool('glide'));
  $('glUndo').addEventListener('click', () => glUndo(false));
  $('glRedo').addEventListener('click', () => glUndo(true));
  // typing: one undo step per editing session of a field
  const typed = (id, key, render) => {
    $(id).addEventListener('focus', () => (gl.typing = false));
    $(id).addEventListener('input', () => {
      if (!gl.typing) { glPush(); gl.typing = true; }
      gl.data[key] = $(id).value;
      if (render) glChanged(); else { gl.dirty = true; glUndoButtons(); }
    });
  };
  typed('glName', 'name', false); typed('glChords', 'chords', true); typed('glFrom', 'from', true); typed('glVowels', 'vowels', true);
  $('glIdeas').addEventListener('change', (e) => { if (e.target.id === 'glRndN') localStorage.setItem('listen-glRndN', e.target.value); });
  $('glIdeas').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    glPush();
    gl.data.chords = b.dataset.i === 'r' ? glRandom(glRndN()) : GL_IDEAS[+b.dataset.i][1];
    if (gl.data.mode === 'melody' && gl.data.sec < 1.5 && !gl.part) gl.data.sec = 3.5; // coming from an animal sound
    gl.data.mode = 'chords';
    glInputs(); gl.pos = 0; glChanged(); glStart(0);
  });
  $('glCalls').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const [name, preset] = GL_CALLS[+b.dataset.i];
    glPush();
    const keep = gl.part ? { loop: true } : { loop: false }; // a loop part keeps looping
    Object.assign(gl.data, { voices: 5, vowels: 'a', size: 1, from: '', fanChord: false, real: '' }, preset, keep, { edits: [], name: name.replace(/^\S+\s/, '') });
    glInputs(); gl.pos = 0; glChanged(); glStart(0);
  });
  const seg = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; glPush(); fn(+b.dataset.v); glChanged(); });
  seg('glSound', (v) => { gl.data.sound = v; gl.data.real = ''; });
  $('glReal').innerHTML = '<option value="">—</option>' + REAL_INSTS.map(([k, n]) => `<option value="${k}">🎙 ${n}</option>`).join('');
  $('glReal').addEventListener('change', () => {
    glPush(); gl.data.real = $('glReal').value; glChanged();
    if (gl.data.real) realGet(gl.data.real); // load now, so playing starts right away
  });
  seg('glVoices', (v) => (gl.data.voices = GL_VOICES[v]));
  seg('glMode', (v) => (gl.data.mode = v ? 'melody' : 'chords'));
  seg('glVSize', (v) => (gl.data.size = v));
  seg('glArtic', (v) => (gl.data.artic = v));
  seg('glSec', (v) => (gl.data.sec = GL_SECS[v]));
  seg('glGlide', (v) => (gl.data.glide = v));
  seg('glLoop', (v) => (gl.data.loop = v === 1));
  seg('glFan', (v) => { gl.data.fan = v < 2; gl.data.fanChord = v === 1; });
  seg('glEnd', (v) => (gl.data.end = v));
  seg('glSpace', (v) => (gl.data.space = v));
  $('glPlay').addEventListener('click', () => { if (gl.play) { const t = glCurPos(); stopPlayback(); gl.pos = t; glOverlay(); } else glStart(); });
  $('glStop').addEventListener('click', () => { stopPlayback(); gl.pos = 0; glOverlay(); });
  $('glReset').addEventListener('click', () => { if (!gl.data.edits.length) return showStatus('No notes moved yet'); glPush(); gl.data.edits = []; glChanged(); });
  $('glUse').addEventListener('click', async () => {
    gl.data.name = $('glName').value.trim() || 'Chord glide';
    const src = { kind: 'glide', glide: deepCopy(gl.data) };
    if (gl.part) {
      const ok = lpUpdateGlide(gl.part.partId, deepCopy(gl.data));
      navCloseTool('glide', true); showStatus(ok ? 'Loop part updated' : 'The loop part no longer exists');
    } else if (gl.clipId && getClip(gl.clipId)) {
      const c = getClip(gl.clipId); pushHistory();
      c.src = src; c.name = gl.data.name; c.trim = { a: 0, b: null };
      navCloseTool('glide', true); commit(); showStatus('Clip updated');
    } else { navCloseTool('glide', true); await addClipAndAdvance({ name: gl.data.name, src }); showStatus('Added to the track'); }
  });
  $('glLoopAdd').addEventListener('click', () => {
    gl.data.name = $('glName').value.trim() || 'Chord glide';
    if (!lpAddGlidePart(deepCopy(gl.data))) return;
    navCloseTool('glide', true); setProjectMode('loop'); showStatus('Added to the Loop station, fitted to its tempo');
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
