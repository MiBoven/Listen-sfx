'use strict';
/* =====================================================================
   Listen — Loop Station
   A piano roll with bars and beats (like a DAW pattern editor). Up to
   four parts play together in an endless loop: instruments, drums, any
   sound (Workshop sounds, My Sounds, clips) played on notes like a
   sampler, or a Chord Glide fitted to the loop's tempo.
   The loop lives in the project (project.loop, part of undo/redo) and can
   be added to the track as a clip that repeats it 1–8 times.
   Uses helpers from app.js (renderNote, NOTE_TAIL, TRACK_COLORS, playback,
   history) and glide.js (GlFilt, glSize).
   ===================================================================== */

const LP_SOUNDS = [
  { n: 'E-piano', inst: 0 }, { n: 'Bell', inst: 1 }, { n: 'Pluck', inst: 2 }, { n: 'Organ', inst: 3 }, { n: 'Pad', inst: 4 },
  { n: 'Chip', inst: 5 }, { n: 'Bass', kind: 'bass' }, { n: 'Slide lead', kind: 'slide' }, { n: 'Drums', kind: 'drums' },
  { n: 'Sound (Workshop, My Sounds …)', kind: 'sample' }, { n: 'Chord glide', kind: 'glide' },
  // recorded instruments (folder in /instruments); new sounds are only ever added at the end, projects store the index
  ...[['piano', 'Piano'], ['guitar-acoustic', 'Acoustic guitar'], ['guitar-nylon', 'Nylon guitar'], ['guitar-electric', 'Electric guitar'],
    ['bass-electric', 'Electric bass'], ['contrabass', 'Contrabass'], ['harp', 'Harp'], ['xylophone', 'Xylophone'], ['violin', 'Violin'],
    ['cello', 'Cello'], ['flute', 'Flute'], ['clarinet', 'Clarinet'], ['saxophone', 'Saxophone'], ['bassoon', 'Bassoon'], ['trumpet', 'Trumpet'],
    ['french-horn', 'French horn'], ['trombone', 'Trombone'], ['tuba', 'Tuba'], ['organ', 'Pipe organ'], ['harmonium', 'Harmonium']]
    .map(([real, n]) => ({ n, kind: 'real', real })),
];
const LP_SAMPLE = 9, LP_GLIDE = 10, LP_ROOT = 60; // a sound plays unchanged on C4
const LP_FITS = [['Fit loop', 0], ['½ bar', 2], ['1 bar', 4], ['2 bars', 8]]; // beats per chord (0 = spread over the loop)
const LP_DRUMS = [['Crash', 49], ['Open hat', 46], ['Closed hat', 42], ['Clap', 39], ['Snare', 38], ['Rim', 37], ['Tom', 45], ['Kick', 36]];
const LP_BARS = [1, 2, 4, 8], LP_GRIDS = [[1, '¼'], [2, '⅛'], [4, '1/16']], LP_REPS = [1, 2, 4, 8];
const LP_BPM_MIN = 10, LP_BPM_MAX = 400;
const LP_BPMS = [[60, 'slow'], [70, 'ballad'], [80, ''], [90, 'hip-hop'], [100, ''], [110, ''], [120, 'pop'], [128, 'house'], [140, 'trap, dubstep'], [150, ''], [160, ''], [174, 'drum & bass']];
const LP_LO = 24, LP_HI = 96, LP_ROW = 14, LP_DROW = 30, LP_RULER = 22, LP_MAX_PARTS = 4;
const lpKind = (p) => LP_SOUNDS[p.sound].kind || 'inst';
const lpIsDrums = (p) => lpKind(p) === 'drums';
const lpPartName = (p) => (lpKind(p) === 'sample' && p.sample ? p.sample.name : lpKind(p) === 'glide' ? 'Chord glide' : LP_SOUNDS[p.sound].n);

function lpNewPart(sound) { return { id: uid(), sound, vol: 80, mute: false, notes: [] }; }
function lpNew() { return { bpm: 100, bars: 2, grid: 4, parts: [lpNewPart(0)], active: 0 }; }
function lpData() { project.loop ||= lpNew(); return project.loop; }

/* ---------- Sound ---------- */
function lpDrum(m, off, L, R, amp, rnd) {
  const len = Math.round((m === 49 ? 1.6 : m === 46 ? 0.5 : m === 36 || m === 45 ? 0.6 : 0.3) * SR), n = Math.min(len, L.length - off);
  const f = new GlFilt();
  if (m === 39) f.set(1300, 1.8); else if (m === 42 || m === 46 || m === 49) f.set(m === 49 ? 5000 : 7000, 0.7); else f.set(4000, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, w = rnd() * 2 - 1;
    let y;
    switch (m) {
      case 36: { const fr = 45 + 110 * Math.exp(-t / 0.035); ph += fr / SR; y = Math.sin(TAU * ph) * Math.exp(-t / 0.28) * 1.1 + w * 0.15 * Math.exp(-t / 0.004); break; }
      case 45: { const fr = 95 + 60 * Math.exp(-t / 0.05); ph += fr / SR; y = Math.sin(TAU * ph) * Math.exp(-t / 0.2) * 0.9; break; }
      case 38: { ph += 185 / SR; f.run(w); y = Math.sin(TAU * ph) * 0.5 * Math.exp(-t / 0.06) + (w - f.lp) * 0.6 * Math.exp(-t / 0.13); break; }
      case 37: { ph += 1700 / SR; y = (Math.sin(TAU * ph) * 0.5 + w * 0.3) * Math.exp(-t / 0.012); break; }
      case 39: { f.run(w); const burst = t < 0.03 ? Math.exp(-((t * 1000) % 10) / 3) : Math.exp(-(t - 0.03) / 0.12); y = f.bp * 1.6 * burst; break; }
      default: { f.run(w); y = (w - f.lp) * (m === 42 ? Math.exp(-t / 0.035) : m === 46 ? Math.exp(-t / 0.22) : Math.exp(-t / 0.55)) * (m === 49 ? 0.5 : 0.45); }
    }
    y *= amp; L[off + i] += y; R[off + i] += y;
  }
}
function lpBass(f, len, off, L, R, amp) {
  const rel = Math.round(0.04 * SR), n = Math.min(len + rel, L.length - off), fl = new GlFilt();
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 31) === 0) fl.set(250 + 1400 * Math.exp(-t / 0.12), 0.9);
    const dt = f / SR; p1 += dt; if (p1 >= 1) p1 -= 1; p2 += dt * 0.5; if (p2 >= 1) p2 -= 1;
    let y = fl.run(2 * p1 - 1 - polyblep(p1, dt)) * 0.7 + Math.sin(TAU * p2) * 0.5;
    y *= Math.min(1, i / (0.004 * SR)) * (0.75 + 0.25 * Math.exp(-t / 0.15)) * (i > len ? (n - i) / rel : 1) * amp;
    L[off + i] += y; R[off + i] += y;
  }
}
// Monophonic lead: notes that touch or overlap slide into each other (like slide notes in a DAW).
function lpSlide(notes, spb, n, L, R, amp) {
  const ns = notes.map((x) => ({ a: x.s * spb, e: (x.s + x.l) * spb, m: x.m })).sort((x, y) => x.a - y.a);
  if (!ns.length) return;
  const fl = new GlFilt(), det = [0.996, 1.004], ph = [0, 0.5], slideT = Math.min(0.12, spb / 3);
  let j = -1, m = ns[0].m, g = 0, f = mtof(m);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 31) === 0) {
      while (j + 1 < ns.length && ns[j + 1].a <= t) j++;
      const cur = ns[j], prev = ns[j - 1];
      if (cur) {
        const u = clamp((t - cur.a) / slideT, 0, 1);
        m = prev && prev.e >= cur.a - 0.01 ? prev.m + (cur.m - prev.m) * u * u * (3 - 2 * u) : cur.m;
      }
      f = mtof(m); fl.set(clamp(f * 5, 600, 3500), 1.1);
    }
    const on = ns[j] && t < ns[j].e ? 1 : 0;
    g += (on - g) * (on ? 0.004 : 0.0015);
    if (g < 1e-4 && !on) continue;
    let x = 0;
    for (let k = 0; k < 2; k++) { const dt = f * det[k] / SR; ph[k] += dt; if (ph[k] >= 1) ph[k] -= 1; x += 2 * ph[k] - 1 - polyblep(ph[k], dt); }
    const y = fl.run(x * 0.5) * g * amp;
    L[i] += y; R[i] += y;
  }
}
// A part's sound as a buffer (rendered once and cached): any clip source, with its effects and trim.
const lpSampleCache = new Map();
async function lpSampleBuf(sm) {
  const k = JSON.stringify(sm);
  if (lpSampleCache.has(k)) return lpSampleCache.get(k);
  let b = await getSource({ src: sm.src });
  if (sm.chain && sm.chain.some((x) => x.on)) b = await applyChain(b, sm.chain);
  if (sm.trim && (sm.trim.a || sm.trim.b != null)) b = sliceBuf(b, sm.trim.a || 0, sm.trim.b ?? bufLen(b) / SR);
  if (lpSampleCache.size > 12) lpSampleCache.delete(lpSampleCache.keys().next().value);
  lpSampleCache.set(k, b);
  return b;
}
// Plays a sound at a note: other notes than C4 change its pitch (and length, like a sampler).
// len = null plays it to the end, otherwise it stops with the note.
function lpSampleNote(sb, m, len, off, L, R, amp) {
  const rate = Math.pow(2, (m - LP_ROOT) / 12), srcN = bufLen(sb), full = Math.floor((srcN - 2) / rate);
  const rel = Math.round(0.03 * SR), n = Math.min(len == null ? full : Math.min(full, len + rel), L.length - off);
  for (let i = 0; i < n; i++) {
    const pos = i * rate, j = pos | 0, f = pos - j;
    const g = amp * (len != null && i > len ? 1 - (i - len) / rel : 1);
    L[off + i] += (sb.L[j] + (sb.L[j + 1] - sb.L[j]) * f) * g;
    R[off + i] += (sb.R[j] + (sb.R[j + 1] - sb.R[j]) * f) * g;
  }
}
/* ---------- Recorded instruments ---------- */
// Samples from tonejs-instruments by Nicholaus P. Brosowsky (CC BY 3.0): every third semitone or so, shortened, mono MP3.
// Loaded on first use; the service worker keeps them for offline use.
let lpRealIndex = null;
const lpRealSets = new Map(); // folder → Promise<{ sus, notes: [{ m, x }] }>
const LP_HOLD = 8; // seconds a held instrument can sound (its recording is looped)
function lpRealLoad(name) {
  if (!lpRealSets.has(name)) {
    const job = (async () => {
      const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return r; };
      lpRealIndex ||= get('/instruments/index.json').then((r) => r.json()).catch((e) => { lpRealIndex = null; throw e; });
      const info = (await lpRealIndex)[name], ctx = new OfflineAudioContext(1, 1, SR);
      const notes = await Promise.all(info.notes.map(async (m) => {
        const ab = await ctx.decodeAudioData(await (await get(`/instruments/${name}/${m}.mp3`)).arrayBuffer());
        let x = ab.getChannelData(0), pk = 0;
        for (const v of x) pk = Math.max(pk, Math.abs(v));
        let on = 0; while (on < x.length - 1 && Math.abs(x[on]) < pk * 0.003) on++; // skip the encoder's lead-in
        x = x.subarray(Math.max(0, on - 24));
        return { m, x: info.sus ? lpHold(x) : x };
      }));
      return { sus: info.sus, notes };
    })();
    job.catch(() => lpRealSets.delete(name)); // try again next time (e.g. back online)
    lpRealSets.set(name, job);
  }
  return lpRealSets.get(name);
}
// Held instruments: repeat the steady middle of the recording with crossfades, so long notes keep sounding.
function lpHold(x) {
  const a = Math.round(x.length * 0.4), b = Math.round(x.length * 0.72), cf = Math.min(Math.round(0.08 * SR), (b - a) >> 2);
  if (b - a < 4 * cf || cf < 16) return x;
  const N = LP_HOLD * SR, out = new Float32Array(N);
  out.set(x.subarray(0, b));
  let w = b;
  while (w < N) {
    for (let j = 0; j < cf && w - cf + j < N; j++) { const t = j / cf; out[w - cf + j] = out[w - cf + j] * Math.cos(t * Math.PI / 2) + x[a + j] * Math.sin(t * Math.PI / 2); }
    const seg = x.subarray(a + cf, b), m = Math.min(seg.length, N - w);
    out.set(seg.subarray(0, m), w); w += m;
  }
  return out;
}
async function lpRealGet(S) {
  try {
    const known = lpRealSets.has(S.real);
    if (!known) showStatus(`Loading ${S.n}…`, 0);
    const set = await lpRealLoad(S.real);
    if (!known) hideStatus();
    return set;
  } catch (e) { showStatus(`Could not load the ${S.n} recordings. Are you offline?`); return null; }
}
// One note from the nearest recorded note, played faster or slower. Plucked and struck instruments ring out
// after the note (piano, guitar …); held ones (strings, winds) stop with it.
function lpRealNote(set, m, len, off, L, R, amp) {
  let s = set.notes[0];
  for (const x of set.notes) if (Math.abs(x.m - m) < Math.abs(s.m - m)) s = x;
  const rate = Math.pow(2, (m - s.m) / 12), x = s.x, rel = Math.round((set.sus ? 0.12 : 0.3) * SR);
  const n = Math.min(Math.floor((x.length - 2) / rate), len + rel, L.length - off);
  for (let i = 0; i < n; i++) {
    const pos = i * rate, j = pos | 0, f = pos - j;
    const y = (x[j] + (x[j + 1] - x[j]) * f) * amp * (i > len ? 1 - (i - len) / rel : 1);
    L[off + i] += y; R[off + i] += y;
  }
}

// The Chord Glide of a part, fitted to the loop: chords change on the beat, the last glides back into the first.
function lpGlideData(D, p) {
  const beats = D.bars * 4, n = Math.max(0.25, glPlan({ ...p.glide, loop: true }).units); // Am*2 counts twice
  const bpc = (p.fit || 0) === 0 ? beats / n : p.fit;
  return { ...p.glide, sec: bpc * 60 / D.bpm, loop: true, fan: false };
}
const lpGlideCache = new Map();
async function lpGlideBuf(G) {
  const k = JSON.stringify(G);
  if (!lpGlideCache.has(k)) { if (lpGlideCache.size > 8) lpGlideCache.delete(lpGlideCache.keys().next().value); lpGlideCache.set(k, await renderGlide(G)); }
  return lpGlideCache.get(k);
}

// Renders the loop. seamless: one cycle that can loop without a gap (tails of the end wrap to the start);
// otherwise `reps` cycles followed by the natural ring-out.
async function lpRender(D, reps = 1, seamless = false) {
  const spb = 60 / D.bpm, beats = D.bars * 4, cyc = Math.round(beats * spb * SR);
  const copies = seamless ? 2 : reps, n = cyc * copies + (seamless ? 0 : Math.round(2.5 * SR));
  const b = newBuf(n), rnd = mulberry32(4242);
  for (const p of D.parts) {
    const S = LP_SOUNDS[p.sound], amp = (p.vol / 100) * 0.4, all = [];
    if (p.mute) continue;
    if (S.kind === 'glide') { // a seamless glide cycle, repeated over the whole loop
      if (!p.glide) continue;
      const gb = await lpGlideBuf(lpGlideData(D, p)), gn = bufLen(gb), end = cyc * copies, fade = Math.round(0.4 * SR);
      if (gn < 2) continue;
      for (let i = 0; i < end; i++) {
        const g = amp * 0.9 * (!seamless && i > end - fade ? (end - i) / fade : 1);
        b.L[i] += gb.L[i % gn] * g; b.R[i] += gb.R[i % gn] * g;
      }
      continue;
    }
    if (!p.notes.length) continue;
    const sb = S.kind === 'sample' ? (p.sample ? await lpSampleBuf(p.sample) : null) : null;
    if (S.kind === 'sample' && !sb) continue;
    const rs = S.kind === 'real' ? await lpRealGet(S) : null;
    if (S.kind === 'real' && !rs) continue;
    for (let r = 0; r < copies; r++) p.notes.forEach((x) => { if (x.s < beats) all.push({ ...x, s: x.s + r * beats }); });
    if (S.kind === 'slide') { lpSlide(all, spb, n, b.L, b.R, amp); continue; }
    for (const x of all) {
      const off = Math.round(x.s * spb * SR), len = Math.max(1, Math.round(x.l * spb * SR));
      if (off >= n) continue;
      if (S.kind === 'drums') lpDrum(x.m, off, b.L, b.R, amp * 1.3, rnd);
      else if (S.kind === 'sample') lpSampleNote(sb, x.m, p.gate ? len : null, off, b.L, b.R, amp * 1.1);
      else if (S.kind === 'real') lpRealNote(rs, x.m, len, off, b.L, b.R, amp * 1.2);
      else if (S.kind === 'bass') lpBass(mtof(x.m), len, off, b.L, b.R, amp);
      else { // instruments of the Workshop, with a short release so notes end without a click
        const rel = Math.round(0.12 * SR), tmp = newBuf(len + rel);
        renderNote(S.inst, mtof(x.m), len + rel, 0, tmp.L, tmp.R, 1, 1, amp * 0.8, () => 1, rnd);
        for (let i = 0; i < rel; i++) { const w = 1 - i / rel; tmp.L[len + i] *= w; tmp.R[len + i] *= w; }
        const m = Math.min(len + rel, n - off);
        for (let i = 0; i < m; i++) { b.L[off + i] += tmp.L[i]; b.R[off + i] += tmp.R[i]; }
      }
    }
  }
  let out = b;
  if (seamless) out = { L: b.L.slice(cyc, 2 * cyc), R: b.R.slice(cyc, 2 * cyc) };
  else out = trimTailSilence(out);
  const pk = peakOf(out); if (pk > 0.95) scaleBuf(out, 0.95 / pk); // fixed level, only kept from clipping
  return out;
}

/* =====================================================================
   Editor
   ===================================================================== */
const lp = { vx: 0, vy: null, pos: 0, play: null, buf: null, key: '', drag: null, len: 1, clipId: null, restartT: null };

function lpGeom() {
  const cv = $('lpRoll'), W = cv.clientWidth, H = cv.clientHeight, D = lpData(), part = D.parts[D.active];
  const drums = lpIsDrums(part), KB = drums ? 78 : 40, beats = D.bars * 4;
  const beatW = Math.max((W - KB) / beats, 44), contentW = beats * beatW;
  const viewH = H - LP_RULER, glide = lpKind(part) === 'glide' && part.glide;
  const gms = glide ? glPlan({ ...part.glide, loop: true }).notes.flat() : [];
  // a Chord glide part gets rows small enough to show all its voices at once
  const rowH = drums ? Math.max(LP_DROW, Math.floor(viewH / LP_DRUMS.length))
    : gms.length ? clamp(Math.floor(viewH / (Math.max(...gms) - Math.min(...gms) + 5)), 5, LP_ROW) : LP_ROW;
  const rows = drums ? LP_DRUMS.length : LP_HI - LP_LO + 1, contentH = rows * rowH;
  lp.vx = clamp(lp.vx, 0, Math.max(0, contentW - (W - KB)));
  if (lp.vy == null || lp.vyRow !== rowH) { // first time (or new row size): centre on the notes or on C4
    const ms = glide ? gms : part.notes.map((x) => x.m);
    const mid = ms.length ? (Math.min(...ms) + Math.max(...ms)) / 2 : 62;
    lp.vy = (LP_HI - mid + 0.5) * rowH - viewH / 2; lp.vyRow = rowH;
  }
  const vy = drums ? 0 : clamp(lp.vy, 0, Math.max(0, contentH - viewH));
  if (!drums) lp.vy = vy;
  const rowOf = (m) => (drums ? LP_DRUMS.findIndex((d) => d[1] === m) : LP_HI - m);
  return { W, H, KB, beats, beatW, rowH, rows, drums, part, D, vy,
    x: (b) => KB + b * beatW - lp.vx, b: (x) => (x - KB + lp.vx) / beatW,
    y: (m) => LP_RULER + rowOf(m) * rowH - vy, m: (y) => { const r = Math.floor((y - LP_RULER + vy) / rowH); return drums ? (LP_DRUMS[r] || [])[1] : LP_HI - r; } };
}
function lpDraw() {
  const cv = $('lpRoll'); if (!cv || !cv.clientWidth || $('loopCard').hidden) return;
  const c = glSize(cv), G = lpGeom(), D = G.D, step = 1 / D.grid;
  c.clearRect(0, 0, G.W, G.H);
  c.save(); c.beginPath(); c.rect(G.KB, LP_RULER, G.W - G.KB, G.H - LP_RULER); c.clip();
  // rows
  for (let r = 0; r < G.rows; r++) {
    const y = LP_RULER + r * G.rowH - G.vy; if (y > G.H || y + G.rowH < LP_RULER) continue;
    const m = G.drums ? LP_DRUMS[r][1] : LP_HI - r;
    c.fillStyle = !G.drums && glBlack(m) ? '#262d35' : r % 2 && G.drums ? '#2a323b' : '#2f3741'; c.fillRect(G.KB, y, G.W, G.rowH);
    c.fillStyle = !G.drums && m % 12 === 0 ? '#4a5462' : '#232a31'; c.fillRect(G.KB, y + G.rowH - 1, G.W, 1);
  }
  // grid lines: steps, beats, bars
  for (let b = 0; b <= G.beats + 1e-6; b += step) {
    const x = Math.round(G.x(b)); if (x < G.KB - 1 || x > G.W) continue;
    const bar = Math.abs(b % 4) < 1e-6, beat = Math.abs(b % 1) < 1e-6;
    c.fillStyle = bar ? '#6b7686' : beat ? '#46505d' : '#353e49'; c.fillRect(x, LP_RULER, bar ? 2 : 1, G.H);
  }
  if (lpKind(G.part) === 'sample') { c.fillStyle = 'rgba(79,140,255,.16)'; c.fillRect(G.KB, G.y(LP_ROOT), G.W, G.rowH); } // C4 = original pitch
  // ghost notes of the other parts
  D.parts.forEach((p, pi) => {
    if (pi === D.active || lpIsDrums(p) !== G.drums) return;
    if (lpKind(p) === 'glide') { lpGlideLines(c, G, p, false); return; }
    c.fillStyle = 'rgba(200,210,225,.16)';
    p.notes.forEach((x) => { const y = G.y(x.m); if (y < -50) return; c.fillRect(G.x(x.s) + 1, y + 2, Math.max(3, x.l * G.beatW - 2), G.rowH - 4); });
  });
  if (lpKind(G.part) === 'glide') lpGlideLines(c, G, G.part, true);
  // notes of the active part
  const col = TRACK_COLORS[D.parts.indexOf(G.part) % TRACK_COLORS.length];
  c.font = '600 9px -apple-system, Segoe UI, Roboto, sans-serif'; c.textBaseline = 'middle';
  G.part.notes.forEach((x) => {
    const x0 = G.x(x.s) + 1, w = G.drums ? Math.max(8, step * G.beatW - 2) : Math.max(4, x.l * G.beatW - 2), y = G.y(x.m) + 1, h = G.rowH - 2;
    if (x0 > G.W || x0 + w < G.KB) return;
    c.fillStyle = col; c.globalAlpha = 0.9; lpRound(c, x0, y, w, h, 3); c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x0 + 1, y + 1, w - 2, 1);
    if (!G.drums && w > 24) { c.fillStyle = '#10151b'; c.fillText(midiName(x.m), x0 + 4, y + h / 2 + 0.5); }
    if (!G.drums && w > 14) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 + w - 4, y + 3, 2, h - 6); } // resize grip
  });
  c.restore();
  // ruler: bar numbers
  c.fillStyle = '#1b2026'; c.fillRect(0, 0, G.W, LP_RULER);
  c.font = '600 11px -apple-system, Segoe UI, Roboto, sans-serif'; c.textBaseline = 'middle';
  for (let b = 0; b < G.beats; b++) {
    const x = G.x(b); if (x < G.KB - 30 || x > G.W) continue;
    if (b % 4 === 0) { c.fillStyle = '#c9d1db'; c.fillText(String(b / 4 + 1), x + 4, LP_RULER / 2 + 1); c.fillStyle = '#6b7686'; c.fillRect(Math.round(x), 4, 1, LP_RULER - 4); }
    else { c.fillStyle = '#46505d'; c.fillRect(Math.round(x), LP_RULER - 6, 1, 6); }
  }
  c.fillStyle = '#7fd18b'; c.fillRect(G.KB, LP_RULER - 3, Math.min(G.W, G.x(G.beats)) - G.KB, 3); // loop range
  if (lpKind(G.part) === 'glide' && G.part.glide) { // chord names where they start
    const P = glPlan(lpGlideData(D, G.part)), bps = D.bpm / 60, cyc = P.cycle * bps;
    c.font = '700 10px -apple-system, Segoe UI, Roboto, sans-serif';
    for (let r = 0; cyc > 0 && r * cyc < G.beats - 1e-6; r++) P.starts.forEach((st, k) => {
      const b = r * cyc + st * bps, x = G.x(b); if (b >= G.beats - 1e-6 || x < G.KB - 20 || x > G.W) return;
      c.fillStyle = '#ffd43b'; c.fillText(P.chords[k].label, x + (b % 4 ? 4 : 16), LP_RULER / 2 + 1);
    });
  }
  // keyboard / drum names
  c.save(); c.beginPath(); c.rect(0, LP_RULER, G.KB, G.H - LP_RULER); c.clip();
  for (let r = 0; r < G.rows; r++) {
    const y = LP_RULER + r * G.rowH - G.vy; if (y > G.H || y + G.rowH < LP_RULER) continue;
    if (G.drums) {
      c.fillStyle = r % 2 ? '#20262d' : '#252c34'; c.fillRect(0, y, G.KB, G.rowH);
      c.fillStyle = '#d6dbe2'; c.font = '600 11px -apple-system, Segoe UI, Roboto, sans-serif'; c.fillText(LP_DRUMS[r][0], 8, y + G.rowH / 2);
    } else {
      const m = LP_HI - r;
      c.fillStyle = glBlack(m) ? '#15181c' : '#eceae6'; c.fillRect(0, y, glBlack(m) ? G.KB * 0.62 : G.KB, G.rowH);
      if (glBlack(m)) { c.fillStyle = '#eceae6'; c.fillRect(G.KB * 0.62, y, G.KB * 0.38, G.rowH); c.fillStyle = '#9a9a96'; c.fillRect(G.KB * 0.62, y + G.rowH / 2, G.KB * 0.38, 0.5); }
      if (!glBlack(m) && !glBlack(m + 1)) { c.fillStyle = '#9a9a96'; c.fillRect(0, y, G.KB, 0.5); }
      if (m % 12 === 0) { c.fillStyle = '#56565a'; c.font = '600 9px sans-serif'; c.textAlign = 'right'; c.fillText(midiName(m), G.KB - 3, y + G.rowH / 2); c.textAlign = 'left'; }
    }
  }
  c.restore();
  c.fillStyle = '#0e1013'; c.fillRect(G.KB - 1, LP_RULER, 1, G.H);
  lpOverlay();
}
// The voices of a Chord Glide part as glowing lines over the bars (faint when it isn't the active part).
function lpGlideLines(c, G, p, active) {
  if (!p.glide) return;
  const P = glPlan(lpGlideData(G.D, p)); if (!P.chords.length) return;
  const spb = 60 / G.D.bpm, x0 = Math.max(G.KB, G.x(0)), x1 = Math.min(G.W, G.x(G.beats));
  P.notes.forEach((n, v) => {
    const segs = glPath(P, v), col = glColor(v, P.notes.length);
    c.beginPath();
    for (let x = x0; x <= x1; x += 2) {
      const t = (G.b(x) * spb) % P.cycle, y = G.y(glMidiAt(segs, t)) + G.rowH / 2;
      x === x0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.strokeStyle = col; c.lineJoin = 'round';
    if (active) { c.shadowColor = col; c.globalAlpha = 0.35; c.lineWidth = 5; c.shadowBlur = 12; c.stroke(); c.globalAlpha = 1; c.lineWidth = 1.8; c.shadowBlur = 5; c.stroke(); c.shadowBlur = 0; }
    else { c.globalAlpha = 0.28; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1; }
  });
}
function lpRound(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function lpOverlay() {
  const cv = $('lpOver'); if (!cv || !cv.clientWidth || $('loopCard').hidden) return;
  const c = glSize(cv), G = lpGeom(), spb = 60 / G.D.bpm, t = lpCur(), b = t / spb;
  c.clearRect(0, 0, G.W, G.H);
  const beat = Math.floor(b), frac = b - beat;
  $('lpTime').textContent = `${Math.floor(beat / 4) + 1}.${(beat % 4) + 1}` + (frac > 0.01 && !lp.play ? '.' + Math.floor(frac * G.D.grid + 1) : '');
  const x = G.x(b); if (x < G.KB || x > G.W) return;
  c.fillStyle = 'rgba(255, 212, 59, .22)'; c.fillRect(x - 3, LP_RULER, 6, G.H);
  c.fillStyle = '#ffd43b'; c.fillRect(x - 1, 0, 2, G.H);
  c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + 6, 0); c.lineTo(x, 9); c.closePath(); c.fill();
}

/* ---------- Playback (endless loop) ---------- */
const lpKey = () => JSON.stringify([lpData().bpm, lpData().bars, lpData().parts.map((p) => [p.sound, p.vol, p.mute, p.notes, p.sample, p.glide, p.fit, p.gate])]);
async function lpBuffer() {
  const k = lpKey();
  if (k !== lp.key || !lp.buf) {
    const slow = lpData().parts.some((p) => !p.mute && (lpKind(p) === 'glide' || lpKind(p) === 'sample'));
    if (slow) showStatus('Rendering…', 0);
    try { lp.buf = await lpRender(lpData(), 1, true); lp.key = k; } finally { if (slow) hideStatus(); }
  }
  return lp.buf;
}
function lpCycle() { const D = lpData(); return D.bars * 4 * 60 / D.bpm; }
function lpCur() {
  if (!lp.play) return lp.pos;
  return (lp.play.from + Math.max(0, actx.currentTime - lp.play.t0)) % lp.play.dur;
}
let lpStartTok = 0;
async function lpStart(from = lp.pos) {
  const tok = ++lpStartTok, b = await lpBuffer();
  if (tok !== lpStartTok) return; // a newer start is on its way
  const dur = bufLen(b) / SR, ctx = getCtx();
  stopPlayback();
  const src = ctx.createBufferSource(); src.buffer = toAudioBuffer(ctx, b); src.loop = true; src.connect(ctx.destination);
  from = clamp(from, 0, dur - 0.001);
  const t0 = ctx.currentTime + 0.03; src.start(t0, from);
  player = { src, t0, dur, offset: null, loop: true, onEnd: () => { lp.play = null; lpButtons(); lpOverlay(); } };
  lp.play = { t0, from, dur };
  lpButtons(); requestAnimationFrame(lpTick);
}
function lpTick() { if (!lp.play) return; lpOverlay(); requestAnimationFrame(lpTick); }
function lpButtons() { $('lpPlay').textContent = lp.play ? '❚❚' : '▶'; }
function lpPause() { if (!lp.play) return; lp.pos = lpCur(); stopPlayback(); }
// After an edit: hear it right away when the loop is playing
function lpLive() {
  if (!lp.play) return;
  clearTimeout(lp.restartT);
  lp.restartT = setTimeout(() => { if (lp.play) lpStart(lpCur()); }, 120);
}
async function lpPreview(part, m) {
  const D = lpData(), S = LP_SOUNDS[part.sound];
  if (lp.play || S.kind === 'glide') return; // the loop is playing: don't interrupt it
  const one = { bpm: D.bpm, bars: 1, grid: D.grid, parts: [{ ...part, mute: false, notes: [{ s: 0, l: S.kind === 'slide' || S.kind === 'bass' ? 0.5 : 1, m }] }] };
  const b = await lpRender(one, 1, false);
  if (!lp.play) playBuf(sliceBuf(b, 0, Math.min(bufLen(b) / SR, S.kind === 'sample' ? 4 : S.kind === 'real' ? 2.5 : 1.5)));
}

/* ---------- Editing ---------- */
function lpChanged() { scheduleSave(); lpDraw(); lpLive(); }
function lpHitNote(G, bx, m) {
  const step = 1 / G.D.grid;
  for (let i = G.part.notes.length - 1; i >= 0; i--) {
    const x = G.part.notes[i], l = G.drums ? step : x.l;
    if (x.m === m && bx >= x.s && bx < x.s + l) return x;
  }
  return null;
}
function lpPointer() {
  const cv = $('lpOver');
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pt(e), G = lpGeom(), step = 1 / G.D.grid;
    cv.setPointerCapture(e.pointerId);
    if (y < LP_RULER) { lp.drag = { kind: 'seek' }; lpSeek(x); return; }
    if (x < G.KB) { const m = G.m(y); if (m != null) lpPreview(G.part, m); lp.drag = null; return; }
    const bx = G.b(x), m = G.m(y), hit = m != null && lpKind(G.part) !== 'glide' ? lpHitNote(G, bx, m) : null;
    if (hit) {
      const right = G.x(hit.s + hit.l);
      const resize = !G.drums && x > right - Math.max(8, Math.min(16, hit.l * G.beatW * 0.3));
      lp.drag = { kind: resize ? 'resize' : 'move', note: hit, grab: bx - hit.s, x0: x, y0: y, moved: false, pushed: false };
    } else lp.drag = { kind: 'empty', x0: x, y0: y, vx0: lp.vx, vy0: lp.vy, bx: Math.floor(bx / step) * step, m, moved: false };
  });
  cv.addEventListener('pointermove', (e) => {
    const d = lp.drag; if (!d) return;
    const [x, y] = pt(e), G = lpGeom(), step = 1 / G.D.grid;
    if (d.kind === 'seek') return lpSeek(x);
    if (Math.hypot(x - d.x0, y - d.y0) > 6) d.moved = true;
    if (!d.moved) return;
    if (d.kind === 'empty') { lp.vx = d.vx0 - (x - d.x0); lp.vy = d.vy0 - (y - d.y0); lpDraw(); return; } // pan
    const n = d.note;
    if (d.kind === 'move') {
      const s = clamp(Math.round((G.b(x) - d.grab) / step) * step, 0, G.beats - (G.drums ? step : n.l)), m = G.m(clamp(y, LP_RULER, G.H - 1));
      if (m == null || (s === n.s && m === n.m)) return;
      if (!d.pushed) { pushHistory(); d.pushed = true; }
      const pitch = m !== n.m; n.s = s; n.m = m;
      if (pitch) lpPreview(G.part, m);
    } else {
      const l = clamp(Math.ceil((G.b(x) - n.s) / step - 1e-6) * step, step, G.beats - n.s);
      if (l === n.l) return;
      if (!d.pushed) { pushHistory(); d.pushed = true; }
      n.l = l;
    }
    lpChanged();
  });
  const up = () => {
    const d = lp.drag; lp.drag = null;
    if (!d || d.kind === 'seek') return;
    const G = lpGeom(), part = G.part;
    if (d.moved) { if (d.note && !G.drums) lp.len = d.note.l; return; } // new notes get the last used length
    if (d.kind === 'move' || d.kind === 'resize') { // tap on a note removes it
      pushHistory(); part.notes.splice(part.notes.indexOf(d.note), 1); lpChanged(); return;
    }
    if (d.m == null || d.bx >= G.beats || lpKind(part) === 'glide') return;
    const step = 1 / G.D.grid, l = G.drums ? step : Math.min(Math.max(step, lp.len), G.beats - d.bx);
    pushHistory(); part.notes.push({ s: d.bx, l, m: d.m }); lpPreview(part, d.m); lpChanged();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => (lp.drag = null));
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dx = e.shiftKey ? e.deltaY : e.deltaX, dy = e.shiftKey ? 0 : e.deltaY;
    lp.vx += dx; lp.vy += dy; lpDraw();
  }, { passive: false });
}
function lpSeek(x) {
  const G = lpGeom(), t = clamp(G.b(x), 0, G.beats - 1e-3) * 60 / G.D.bpm;
  if (lp.play) lpStart(t); else { lp.pos = t; lpOverlay(); }
}

/* ---------- Controls ---------- */
function lpRefresh() {
  if (!project || $('loopCard').hidden) return;
  const D = lpData(); D.active = clamp(D.active, 0, D.parts.length - 1);
  const part = D.parts[D.active];
  $('lpBpm').value = D.bpm;
  $('lpBpmPick').innerHTML = `<option value="">${LP_BPMS.some(([v]) => v === D.bpm) ? 'Common tempos' : D.bpm + ' BPM (own)'}</option>`
    + LP_BPMS.map(([v, l]) => `<option value="${v}">${v} BPM${l ? ' · ' + esc(l) : ''}</option>`).join('');
  $('lpBpmPick').value = LP_BPMS.some(([v]) => v === D.bpm) ? D.bpm : '';
  const seg = (id, items, cur) => { $(id).innerHTML = items.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'active' : ''}">${l}</button>`).join(''); };
  seg('lpBars', LP_BARS.map((b) => [b, b + (b === 1 ? ' bar' : ' bars')]), D.bars);
  seg('lpGrid', LP_GRIDS, D.grid);
  $('lpParts').innerHTML = D.parts.map((p, i) => `<button class="chip lp-part${i === D.active ? ' active' : ''}${p.mute ? ' muted' : ''}" data-i="${i}" style="--pc:${TRACK_COLORS[i % TRACK_COLORS.length]}">${i + 1} · ${esc(lpPartName(p))}${p.notes.length ? ' · ' + p.notes.length : ''}</button>`).join('')
    + (D.parts.length < LP_MAX_PARTS ? '<button class="chip" data-i="add">＋ Part</button>' : '');
  const opts = (f) => LP_SOUNDS.map((s, i) => (f(s) ? `<option value="${i}">${s.n}</option>` : '')).join('');
  $('lpSound').innerHTML = `<optgroup label="Synth">${opts((s) => !s.kind || s.kind === 'bass' || s.kind === 'slide' || s.kind === 'drums')}</optgroup>`
    + `<optgroup label="Recorded instruments">${opts((s) => s.kind === 'real')}</optgroup>`
    + `<optgroup label="More">${opts((s) => s.kind === 'sample' || s.kind === 'glide')}</optgroup>`;
  $('lpSound').value = part.sound;
  $('lpVol').value = part.vol; $('lpMute').classList.toggle('active', part.mute); $('lpMute').textContent = part.mute ? 'Muted' : 'Mute';
  $('lpDelPart').disabled = D.parts.length < 2;
  const has = D.parts.some((p) => p.notes.length || (lpKind(p) === 'glide' && p.glide));
  $('lpAdd').disabled = !has;
  const editing = lp.clipId && getClip(lp.clipId);
  $('lpAdd').textContent = editing ? 'Update clip' : 'Add to track';
  // extra controls for sound and chord glide parts
  const kind = lpKind(part);
  $('lpExtra').hidden = kind !== 'sample' && kind !== 'glide';
  $('lpExtraName').textContent = kind === 'sample' ? (part.sample ? '🔊 ' + part.sample.name : 'No sound chosen') : kind === 'glide' && part.glide ? '🎹 ' + part.glide.chords : '';
  $('lpChoose').hidden = kind !== 'sample';
  $('lpEdit').hidden = !(kind === 'glide' || (kind === 'sample' && part.sample && part.sample.src.kind === 'design'));
  $('lpEdit').textContent = kind === 'glide' ? 'Edit chords' : 'Edit in Workshop';
  $('lpFitRow').hidden = kind !== 'glide'; $('lpGateRow').hidden = kind !== 'sample';
  if (kind === 'glide') seg('lpFit', LP_FITS.map(([l, v]) => [v, l]), part.fit || 0);
  if (kind === 'sample') seg('lpGate', [[0, 'Whole sound'], [1, 'Note length']], part.gate ? 1 : 0);
  $('lpClear').hidden = kind === 'glide';
  $('lpHint').textContent = lpIsDrums(part) ? 'Tap a cell to place a hit, tap it again to remove it. Drag empty space to scroll.'
    : kind === 'glide' ? 'The chords follow the loop: tempo and bars come from the Loop station, the last chord glides back into the first. Tap “Edit chords” to change them.'
    : (kind === 'sample' ? 'The sound plays on every note: C4 (marked) plays it as it is, higher or lower notes change its pitch. ' : '')
      + 'Tap the grid to place a note, tap a note to remove it. Drag a note to move it, drag its right edge to make it longer. Drag empty space to scroll.';
  lpButtons(); lpDraw();
  if (lp.play && lpKey() !== lp.key) lpLive(); // e.g. after undo
}
(function lpInit() {
  lpPointer();
  $('lpPlay').addEventListener('click', () => (lp.play ? lpPause() : lpStart()));
  $('lpStop').addEventListener('click', () => { stopPlayback(); lp.pos = 0; lpOverlay(); });
  const setBpm = (raw) => {
    const v = clamp(Math.round(+raw) || 100, LP_BPM_MIN, LP_BPM_MAX), D = lpData();
    if (v !== D.bpm) { pushHistory(); D.bpm = v; lp.pos = 0; }
    scheduleSave(); lpRefresh(); // redraws and restarts playback when the tempo changed
  };
  $('lpBpm').addEventListener('change', () => setBpm($('lpBpm').value));
  $('lpBpmPick').addEventListener('change', () => { if ($('lpBpmPick').value) setBpm($('lpBpmPick').value); });
  $('lpBars').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = lpData(), v = +b.dataset.v; if (v === D.bars) return;
    pushHistory(); D.bars = v; lp.pos = Math.min(lp.pos, lpCycle() - 0.001); lpRefresh(); lpChanged();
  });
  $('lpGrid').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; lpData().grid = +b.dataset.v; scheduleSave(); lpRefresh(); });
  $('lpParts').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = lpData();
    if (b.dataset.i === 'add') { pushHistory(); D.parts.push(lpNewPart(D.parts.some(lpIsDrums) ? 6 : 8)); D.active = D.parts.length - 1; }
    else D.active = +b.dataset.i;
    lp.vy = null; scheduleSave(); lpRefresh();
  });
  $('lpSound').addEventListener('change', () => {
    const D = lpData(), p = D.parts[D.active], v = +$('lpSound').value, wasDrums = lpIsDrums(p);
    if (v === LP_SAMPLE) { $('lpSound').value = p.sound; lpChooseSound(p); return; } // changes only once a sound is chosen
    if (v === LP_GLIDE) { $('lpSound').value = p.sound; lpEditGlide(p, true); return; }
    pushHistory(); p.sound = v;
    if (LP_SOUNDS[v].kind === 'real') lpRealGet(LP_SOUNDS[v]).then((set) => set && lpPreview(p, p.notes.length ? p.notes[0].m : 60)); // load now, let it be heard
    if (wasDrums !== lpIsDrums(p)) { p.notes = []; lp.vy = null; } // drum hits and notes don't translate into each other
    lpRefresh(); lpChanged();
  });
  $('lpVol').addEventListener('change', () => { const D = lpData(); pushHistory(); D.parts[D.active].vol = +$('lpVol').value; lpChanged(); });
  $('lpMute').addEventListener('click', () => { const D = lpData(), p = D.parts[D.active]; pushHistory(); p.mute = !p.mute; lpRefresh(); lpChanged(); });
  $('lpClear').addEventListener('click', () => { const D = lpData(), p = D.parts[D.active]; if (!p.notes.length) return; pushHistory(); p.notes = []; lpRefresh(); lpChanged(); });
  $('lpDelPart').addEventListener('click', () => {
    const D = lpData(); if (D.parts.length < 2) return;
    if (D.parts[D.active].notes.length && !confirm('Delete this part and its notes?')) return;
    pushHistory(); D.parts.splice(D.active, 1); D.active = Math.max(0, D.active - 1); lpRefresh(); lpChanged();
  });
  $('lpChoose').addEventListener('click', () => { const D = lpData(); lpChooseSound(D.parts[D.active]); });
  $('lpEdit').addEventListener('click', () => {
    const D = lpData(), p = D.parts[D.active];
    if (lpKind(p) === 'glide') lpEditGlide(p, false);
    else if (p.sample && p.sample.src.kind === 'design') { lpPause(); openWorkshop(deepCopy(p.sample.src.design), null, p.id); }
  });
  $('lpFit').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = lpData(), p = D.parts[D.active];
    if ((p.fit || 0) === +b.dataset.v) return;
    pushHistory(); p.fit = +b.dataset.v; lpRefresh(); lpChanged();
  });
  $('lpGate').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = lpData(), p = D.parts[D.active];
    if (!!p.gate === (b.dataset.v === '1')) return;
    pushHistory(); p.gate = b.dataset.v === '1'; lpRefresh(); lpChanged();
  });
  lpPickInit();
  $('lpAdd').addEventListener('click', async () => {
    const reps = +$('lpReps').value, loop = deepCopy(lpData()), name = 'Loop · ' + loop.bpm + ' BPM';
    const src = { kind: 'loop', loop, reps };
    lpPause(); stopPlayback();
    const c = lp.clipId && getClip(lp.clipId);
    lp.clipId = null;
    setProjectMode('track');
    if (c) { pushHistory(); c.src = src; c.name = name; c.trim = { a: 0, b: null }; commit(); showStatus('Clip updated'); }
    else { await addClipAndAdvance({ name, src }); showStatus('Added to the track'); }
  });
  window.addEventListener('resize', () => lpDraw());
})();
// Open a loop clip in the Loop Station (replaces the loop being edited; undo brings it back)
function editLoopClip(c) {
  pushHistory();
  project.loop = deepCopy(c.src.loop); project.loop.active = 0;
  lp.clipId = c.id; lp.vy = null; lp.pos = 0;
  $('lpReps').value = String(c.src.reps || 1);
  setProjectMode('loop'); scheduleSave();
}

/* ---------- Sound and Chord Glide parts ---------- */
const lpPartById = (id) => (project && project.loop ? project.loop.parts.find((p) => p.id === id) : null);
function esc(t) { return String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]); }

// Turn a part into a sound part (or give it another sound). Keeps its notes; a fresh part gets one note on C4.
function lpSetSample(part, sample, edit) {
  pushHistory();
  if (lpKind(part) === 'drums' || lpKind(part) === 'glide') part.notes = [];
  part.sound = LP_SAMPLE; part.sample = sample;
  if (!part.notes.length) part.notes.push({ s: 0, l: 1, m: LP_ROOT });
  lp.vy = null; scheduleSave(); lpRefresh(); lpLive();
  if (edit && sample.src.kind === 'design') { lpPause(); openWorkshop(deepCopy(sample.src.design), null, part.id); }
}
// Called by the Sound Workshop ("Update loop part")
function lpUpdateSampleFromWorkshop(partId, design) {
  const part = lpPartById(partId); if (!part) return false;
  pushHistory(); part.sound = LP_SAMPLE; part.sample = { name: design.name, src: { kind: 'design', design } };
  if (!part.notes.length) part.notes.push({ s: 0, l: 1, m: LP_ROOT });
  scheduleSave(); lpRefresh(); lpLive(); return true;
}
// Open the part's chords in Chord Glide; the editor previews them at the loop's tempo.
function lpEditGlide(part, make) {
  lpPause();
  const D = lpData(), data = make || !part.glide ? { ...glNewData(), chords: GL_IDEAS[1][1] } : deepCopy(part.glide);
  const fitted = lpGlideData(D, { ...part, glide: data });
  openGlide({ ...data, sec: fitted.sec, loop: true, fan: false }, null, { partId: part.id, bpm: D.bpm, beats: D.bars * 4, fit: make ? 0 : part.fit || 0 });
}
// Called by Chord Glide ("Update loop part")
function lpUpdateGlide(partId, data) {
  const part = lpPartById(partId); if (!part) return false;
  pushHistory();
  if (lpKind(part) !== 'glide') { part.sound = LP_GLIDE; part.notes = []; part.fit = 0; }
  part.glide = data; lp.vy = null;
  scheduleSave(); lpRefresh(); lpLive(); return true;
}

/* ---------- "Choose a sound" dialog ---------- */
const lpPick = { part: null };
function lpChooseSound(part) {
  lpPause(); lpPick.part = part;
  const lib = $('lpPickLib'), clips = $('lpPickClips');
  lib.innerHTML = '<p class="hint">Loading…</p>';
  idb('library', 'readonly', (st) => st.getAll()).then((list) => {
    list.sort((a, b) => b.created - a.created); lib.innerHTML = '';
    if (!list.length) lib.innerHTML = '<p class="hint">Nothing saved yet.</p>';
    list.forEach((it) => lib.appendChild(lpPickRow(it.name, it.blob ? 'Audio' : it.src.kind === 'glide' ? 'Chord glide' : it.src.kind === 'loop' ? 'Loop' : 'Workshop sound', () => renderLibItem(it), async () => {
      const src = it.blob ? { kind: 'asset', assetId: await storeAsset(it.blob, it.name) } : deepCopy(it.src);
      return { name: it.name, src, chain: deepCopy(it.chain || []), trim: deepCopy(it.trim || null) };
    })));
  });
  clips.innerHTML = '';
  const cl = project.clips.filter((c) => c.src.kind !== 'loop');
  if (!cl.length) clips.innerHTML = '<p class="hint">No clips on the track yet.</p>';
  cl.forEach((c) => clips.appendChild(lpPickRow(c.name, clipDur(c).toFixed(2) + ' s', async () => { await renderClip(c); return clipBuf(c); }, async () => ({ name: c.name, src: deepCopy(c.src), chain: deepCopy(c.chain), trim: deepCopy(c.trim) }))));
  openModal('lpPickModal');
}
function lpPickRow(name, info, preview, make) {
  const row = document.createElement('div'); row.className = 'proj';
  row.innerHTML = '<button data-a="play" title="Play">▶</button><div class="info"><b></b><small></small></div><button data-a="use">Use</button>';
  row.querySelector('b').textContent = name; row.querySelector('small').textContent = info;
  row.querySelector('[data-a=play]').addEventListener('click', async () => { try { playBuf(await preview()); } catch (e) { showStatus('Could not play this sound'); } });
  const use = async () => { const sm = await make(); closeModal('lpPickModal'); lpSetSample(lpPick.part, sm, false); };
  row.querySelector('.info').addEventListener('click', use); row.querySelector('[data-a=use]').addEventListener('click', use);
  return row;
}
function lpPickInit() {
  const th = $('lpPickTheme'), pr = $('lpPickPreset');
  th.innerHTML = THEMES.map((t, i) => `<option value="${i}">${t.name}</option>`).join('');
  const fill = () => { pr.innerHTML = THEMES[+th.value].presets.map((p, i) => `<option value="${i}">${p.name}</option>`).join(''); };
  fill(); th.addEventListener('change', fill);
  const preset = () => { const P = THEMES[+th.value].presets[+pr.value]; return { name: P.name, src: { kind: 'design', design: newDesign(P.name, withIds(deepCopy(P.layers))) } }; };
  $('lpPickPrev').addEventListener('click', async () => playBuf(await lpSampleBuf(preset())));
  $('lpPickUse').addEventListener('click', () => { closeModal('lpPickModal'); lpSetSample(lpPick.part, preset(), false); });
  $('lpPickEdit').addEventListener('click', () => { closeModal('lpPickModal'); lpSetSample(lpPick.part, preset(), true); });
  $('lpPickNew').addEventListener('click', () => {
    closeModal('lpPickModal');
    lpSetSample(lpPick.part, { name: 'My sound', src: { kind: 'design', design: newDesign('My sound', [{ ...layerDefaults(T_SINE), id: uid() }]) } }, true);
  });
}
// "＋ Loop" in the Sound Workshop / Chord Glide: the sound becomes a new part of the Loop station.
function lpAddPart(part) {
  const D = lpData();
  if (D.parts.length >= LP_MAX_PARTS) { showStatus('The Loop station already has ' + LP_MAX_PARTS + ' parts'); return false; }
  pushHistory(); D.parts.push(part); D.active = D.parts.length - 1; lp.vy = null; scheduleSave();
  return true;
}
function lpAddSamplePart(design) {
  const p = { ...lpNewPart(LP_SAMPLE), sample: { name: design.name, src: { kind: 'design', design } }, notes: [{ s: 0, l: 1, m: LP_ROOT }] };
  return lpAddPart(p);
}
function lpAddGlidePart(glide) { return lpAddPart({ ...lpNewPart(LP_GLIDE), glide, fit: 0 }); }
