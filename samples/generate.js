#!/usr/bin/env node
/* Makes the sample backups in this folder.
   Run from the repo:   node samples/generate.js [YYYY-MM-DD]
   The date is "today" (default: the real today). Plans in progress are logged up to
   the day before, so running it again moves the samples to the current date.
   Exercises and workouts are read from index.html, so the samples match the app. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const { EX, W } = new Function(html.slice(html.indexOf('const EX={'), html.indexOf('const LABEL=')) + ';return{EX,W}')();

/* ---------- dates (UTC, so time zones and clock changes can't shift a day) */
const pad = n => String(n).padStart(2, '0');
const P = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const K = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const add = (k, n) => { const d = P(k); d.setUTCDate(d.getUTCDate() + n); return K(d); };
const diff = (a, b) => Math.round((P(b) - P(a)) / 864e5);
const wd = k => P(k).getUTCDay();
const weekOf = (k, ws) => add(k, -((wd(k) - ws + 7) % 7));
const now = new Date();
const TODAY = process.argv[2] || now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
if (!/^\d{4}-\d\d-\d\d$/.test(TODAY)) { console.error('Give the date as YYYY-MM-DD'); process.exit(1); }
/* saved around midday UTC, so the day is the same in almost every time zone */
const at = (k, rng) => P(k).getTime() + (11 + Math.floor(rng() * 3)) * 36e5 + Math.floor(rng() * 60) * 6e4;

/* ---------- the plan, laid out the same way the app does it */
const FB3 = w => w % 2 ? 'B W A W B C R' : 'A W B W A C R', UL4 = () => 'U1 L1 C U2 L2 I R';
const PROG = { mix: (w, c) => w < c.sw - 1 ? FB3(w) : UL4(), fb3: FB3, fb2: () => 'A W C W B W R', ul4: UL4 };
function arrange(pattern, ws, rest) {
  const parts = pattern.split(' ').filter(x => x !== 'R'), ro = (rest - ws + 7) % 7, out = [];
  for (let o = 0; o < 7; o++) out.push(o === ro ? 'R' : parts[o - (o > ro ? 1 : 0)]);
  return out;
}
function layout(c) {
  const ws = c.ws ?? wd(c.start), rest = c.rest ?? (ws + 6) % 7, W0 = weekOf(c.start, ws);
  const n = diff(c.start, c.end) + 1, weeks = Math.ceil((diff(W0, c.end) + 1) / 7), plan = {};
  for (let i = 0; i < n; i++) { const k = add(c.start, i), j = diff(W0, k); plan[k] = arrange(PROG[c.program](Math.floor(j / 7), c), ws, rest)[j % 7]; }
  const restIn = w => add(W0, w * 7 + (rest - ws + 7) % 7);
  let mid = null;
  if (c.program === 'mix' && c.sw > 1) mid = restIn(c.sw - 2); else if (weeks >= 4) mid = restIn(Math.floor(weeks / 2) - 1);
  if (mid && mid < c.start) mid = null;
  let fin = c.end;
  for (let i = 0; i < 7; i++) { const k = add(c.end, -i); if (k < c.start) break; if (!W[plan[k]]) { fin = k; break; } }
  const tdays = [];
  if (mid && mid < fin) { plan[mid] = 'T'; tdays.push(mid); }
  if (n >= 14) { plan[fin] = 'T'; tdays.push(fin); }
  return { plan, tdays, W0, ws };
}

/* ---------- a small, repeatable random number generator */
const rngOf = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (rng, a) => a[Math.floor(rng() * a.length)];
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

/* ---------- lifting: weights go up once every set hits the top of the rep range */
const EXTRA_START = { calfstand: 90, cablecrunch: 40, fly: 50, facepull: 30, ohext: 30, hipthrust: 95, legext: 50, calfseat: 45 };
const KG_STEP = { 5: 2, 10: 5, 15: 5 };
const newItem = (id, sets) => { const t = EX[id].t; return t === 't' ? [id, sets || 2, '30–60 s', 30] : t === 'bw' ? [id, sets || 3, '10–15', 15] : [id, sets || 3, '10–12', 12]; };
function lifter(s, rng) {
  const st = {};
  const step = d => d.t === 'u' || s.cfg.wu === 'lb' ? d.step : KG_STEP[d.step] || 2.5;
  function first(id) {
    const d = EX[id], base = d.start ?? EXTRA_START[id] ?? 50, m = s.strength;
    if (d.t === 'u') return Math.max(1, base + Math.round((m - 1) * 4));
    const lbStep = d.step, lb = d.t === 'a' ? Math.max(0, Math.round(base / m / lbStep) * lbStep) : Math.max(lbStep, Math.round(base * m / lbStep) * lbStep);
    if (s.cfg.wu === 'lb') return lb;
    const k = step(d);
    return d.t === 'a' ? Math.max(0, Math.round(lb * .4536 / k) * k) : Math.max(k, Math.round(lb * .4536 / k) * k);
  }
  return function sets(item) {
    const [id, n, , top] = item, d = EX[id];
    const x = st[id] = st[id] || { w: d.t === 't' || d.t === 'bw' ? null : first(id), cap: top - 2 + rng() * 2, sec: s.hold, r: Math.min(top, 15) - 4 + rng() * 2 };
    const out = [];
    if (d.t === 't') { for (let i = 0; i < n; i++) out.push([null, Math.round(x.sec - i * (2 + rng() * 4))]); x.sec += 1 + rng() * 2.5; return out; }
    if (d.t === 'bw') { for (let i = 0; i < n; i++) out.push([null, Math.max(3, Math.min(top, Math.round(x.r - i * (1 + rng()))))]); x.r += .6 + rng() * .6; return out; }
    for (let i = 0; i < n; i++) out.push([x.w, Math.max(Math.max(3, top - 8), Math.min(top, Math.floor(x.cap - i * 1.2 + rng() - .5)))]);
    if (out.every(v => v[1] >= top)) { x.w = d.t === 'a' ? Math.max(0, x.w - step(d)) : x.w + step(d); x.cap = top - 1.5 - rng(); }
    else x.cap += .7 + rng() * .9;
    return out;
  };
}

/* ---------- one sample */
function make(s) {
  const rng = rngOf(s.seed), c = { key: 'settings', kind: 'settings', ...s.cfg, savedAt: at(add(s.cfg.start, -1), rng) };
  const { plan, tdays, W0, ws } = layout(c), lift = lifter(s, rng), store = { settings: c };
  const last = s.finished ? c.end : add(TODAY, -1), spd = s.speed;
  const walk = (k, min, inc) => ({ key: k, kind: 'cardio', du: c.du, min, inc, dist: r2(min * spd * (1 - (inc || 0) * .012) / 60), savedAt: at(k, rng) });
  const doLift = (k, w, list) => {
    const ex = {}; for (const it of list) ex[it[0]] = lift(it);
    const warm = pick(rng, [6, 7, 7, 8]), full = rng() < .8;
    store[k] = { key: k, kind: 'lift', u: c.wu, du: c.du, w, list: list.map(x => x.slice()), ex, warm, warmInc: full ? pick(rng, [3, 4, 4, 5]) : null, warmDist: full ? r2(warm * spd / 60) : null, savedAt: at(k, rng) };
  };
  // fitness tests: start, then each test day
  const cols = [c.start, ...tdays], tv = {};
  for (const [id, v0] of Object.entries(s.body)) tv[id] = cols.map((k, i) => {
    if (k > last) return null;
    const wks = diff(c.start, k) / 7, v = v0 + s.rate[id] * wks + (i ? (rng() - .5) * Math.abs(s.rate[id]) * 2 : 0);
    return id === 'walk' ? r2(v) : id === 'weight' || id === 'waist' ? r1(v) : Math.round(v);
  });
  store.tests = { key: 'tests', kind: 'tests', v: tv, bu: c.bu, du: c.du, savedAt: at(cols.filter(k => k <= last).pop(), rng) };

  for (let k = c.start; k <= last; k = add(k, 1)) {
    const code = plan[k], week = Math.floor(diff(W0, k) / 7), ev = s.events?.[diff(c.start, k)];
    if (ev === 'none') continue;
    if (ev === 'skip') { store[k] = { key: k, kind: 'skip', savedAt: at(k, rng) }; continue; }
    if (ev?.lift) { doLift(k, ev.lift, ev.list || s.list(ev.lift, week)); continue; }
    if (ev === 'cardio') { store[k] = { ...walk(k, 35, null), code: W[code] ? 'C' : code, inc: null, dist: null }; continue; }
    if (W[code]) {
      if (rng() < s.skip) { if (rng() < .5) store[k] = { key: k, kind: 'skip', savedAt: at(k, rng) }; continue; }
      doLift(k, code, s.list(code, week));
    } else if (code === 'T') {
      store[k] = { ...walk(k, 20, 1), code: 'T' };
    } else if (code !== 'R' && rng() < s.cardio) {
      if (code === 'W') store[k] = { ...walk(k, pick(rng, s.walkMin), pick(rng, [2, 3, 4, 4, 5, 6])), code };
      else if (code === 'I') store[k] = { key: k, kind: 'cardio', du: c.du, code, min: 26, inc: null, dist: null, savedAt: at(k, rng) };
      else store[k] = rng() < .5 ? { ...walk(k, pick(rng, [35, 40]), pick(rng, [8, 10, 12])), code } : { key: k, kind: 'cardio', du: c.du, code, min: pick(rng, [35, 40]), inc: null, dist: null, savedAt: at(k, rng) };
    }
  }
  // order: settings, tests, then the days
  const out = { settings: store.settings, tests: store.tests };
  for (const k of Object.keys(store).filter(k => /^\d/.test(k)).sort()) out[k] = store[k];
  return s.legacy ? s.legacy(out) : { app: 'gymlog', v: 2, store: out };
}

/* ---------- the samples */
const base = (code, week) => W[code].items;
const mon = weekOf(TODAY, 1), sun = weekOf(TODAY, 0);
const SAMPLES = [
  { file: '1-starter-mixed-units.json', seed: 11,
    cfg: { start: add(mon, -21), end: add(mon, -21 + 83), program: 'mix', sw: 4, ws: 1, rest: 0, wu: 'lb', du: 'km', bu: 'met' },
    strength: 1, hold: 42, speed: 5.6, walkMin: [40, 40, 35], skip: .08, cardio: .85, list: base,
    body: { weight: 88.4, waist: 97, push: 9, squat: 36, plank: 45, walk: 1.3, rhr: 75 },
    rate: { weight: -.35, waist: -.45, push: 1, squat: 1.2, plank: 4, walk: .06, rhr: -.5 },
    events: { 6: 'skip', 11: 'cardio' } },              // a skipped rest day; cardio on a lifting day
  { file: '2-four-days-metric.json', seed: 22,
    cfg: { start: add(sun, -42), end: add(sun, -42 + 83), program: 'ul4', sw: 4, ws: 0, rest: 6, wu: 'kg', du: 'km', bu: 'met' },
    strength: 1.7, hold: 70, speed: 6, walkMin: [30, 35], skip: .05, cardio: .75,
    list: (code, week) => {                             // swapped and added exercises
      let l = W[code].items.map(x => x.slice());
      if (code === 'L1' && week >= 1) l = l.map(x => x[0] === 'goblet' ? ['bbsquat', x[1], x[2], x[3]] : x);
      if (code === 'U1' && week >= 2) l = l.concat([newItem('facepull')]);
      return l;
    },
    body: { weight: 81.2, waist: 86, push: 24, squat: 44, plank: 75, walk: 1.55, rhr: 62 },
    rate: { weight: -.1, waist: -.2, push: .8, squat: .8, plank: 4, walk: .03, rhr: -.25 } },
  { file: '3-two-days-imperial.json', seed: 33,
    cfg: { start: add(mon, -13), end: add(mon, -13 + 89), program: 'fb2', sw: 4, ws: 1, rest: 3, wu: 'lb', du: 'mi', bu: 'imp' },
    strength: .9, hold: 28, speed: 3.2, walkMin: [30, 30, 35], skip: .1, cardio: .6, list: base,
    body: { weight: 212.6, waist: 42.5, push: 5, squat: 18, plank: 28, walk: .68, rhr: 81 },
    rate: { weight: -.9, waist: -.25, push: .7, squat: 1, plank: 3, walk: .02, rhr: -.4 },
    events: {
      4: 'none', 5: { lift: 'B' },                      // missed Saturday's workout, did it on Sunday
      6: { lift: 'X', list: [newItem('pushup'), newItem('lunge'), newItem('dbrow'), newItem('plank')] }, // own workout instead of A
      11: 'none', 12: 'skip'
    } },
  { file: '4-finished-plan.json', seed: 44, finished: true,
    cfg: { start: add(mon, -133), end: add(mon, -133 + 83), program: 'fb3', sw: 4, ws: 1, rest: 0, wu: 'lb', du: 'mi', bu: 'imp' },
    strength: 1, hold: 50, speed: 3.4, walkMin: [30, 35, 40], skip: .08, cardio: .8, list: base,
    body: { weight: 176.2, waist: 36.5, push: 14, squat: 30, plank: 50, walk: .8, rhr: 72 },
    rate: { weight: -.6, waist: -.15, push: 1, squat: 1.2, plank: 4, walk: .025, rhr: -.4 } },
  { file: '5-old-format.json', seed: 55,
    cfg: { start: add(TODAY, -20), end: add(TODAY, -20 + 55), program: 'mix', sw: 4, wu: 'kg', du: 'km', bu: 'met' },
    strength: 1.1, hold: 60, speed: 5.8, walkMin: [30, 35], skip: .1, cardio: .8, list: base,
    body: { weight: 74, waist: 84, push: 18, squat: 38, plank: 60, walk: 1.2, rhr: 68 },
    rate: { weight: -.2, waist: -.2, push: .8, squat: 1, plank: 3, walk: .03, rhr: -.3 },
    // how backups looked before units were added: one kg/lb switch, no units on entries,
    // no week start or rest day, no walk incline or distance, walk test in metres
    legacy: st => {
      const s = st.settings, out = { settings: { key: 'settings', kind: 'settings', start: s.start, end: s.end, program: s.program, sw: s.sw, units: 'kg', savedAt: s.savedAt } };
      out.tests = { key: 'tests', kind: 'tests', v: { ...st.tests.v, walk: st.tests.v.walk.map(x => x == null ? null : Math.round(x * 1000)) }, savedAt: st.tests.savedAt };
      for (const [k, e] of Object.entries(st)) {
        if (e.kind === 'lift') out[k] = { key: k, kind: 'lift', w: e.w, ex: e.ex, warm: e.warm, savedAt: e.savedAt };
        else if (e.kind === 'cardio') out[k] = { key: k, kind: 'cardio', code: e.code, min: e.min, savedAt: e.savedAt };
        else if (e.kind === 'skip') out[k] = e;
      }
      return { app: 'gymlog', v: 1, store: out };
    } }
];

for (const s of SAMPLES) {
  const data = make(s), file = path.join(__dirname, s.file);
  fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
  const days = Object.values(data.store).filter(e => /^\d/.test(e.key));
  const count = kind => days.filter(e => e.kind === kind).length;
  console.log(`${s.file}: ${data.store.settings.start} to ${data.store.settings.end}, ${count('lift')} workouts, ${count('cardio')} cardio, ${count('skip')} skipped`);
}
