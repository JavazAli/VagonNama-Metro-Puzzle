/*
 * Builds js/data.js from the published CSV files, so no research number is typed by hand.
 *   node tools/build-data.js path/to/peak_results
 * Learning-curve days that are not in learning.csv come from js/simulation.js with the same seed (611, 160 hours).
 */
'use strict';
const fs = require('fs'), path = require('path');
const Sim = require('../js/simulation.js');
const src = process.argv[2];
if (!src) { console.error('usage: node tools/build-data.js path/to/peak_results'); process.exit(2); }
const csv = f => {
  const l = fs.readFileSync(path.join(src, f), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/), h = l[0].split(',');
  return l.slice(1).map(x => { const v = x.split(','), o = {}; h.forEach((k, i) => { o[k] = v[i] !== '' && !isNaN(v[i]) ? +v[i] : v[i]; }); return o; });
};
const r3 = x => Math.round(x * 1000) / 1000;
const pairs = csv('study/comparisons.csv'), summary = csv('study/summary.csv'), scen = csv('study/scenarios.csv'),
  robust = csv('study/robustness.csv'), learn = csv('learning.csv');
const S = {}, P = {};
summary.forEach(r => { S[r.name + '|' + r.policy] = r; });
pairs.forEach(r => { P[r.name + '|' + r.base + '|' + r.policy] = r; });
const cfg = {}; scen.forEach(r => { cfg[r.name] = r; });

const gain = (n, b, p) => { const r = P[n + '|' + b + '|' + p]; return { gain: r3(r.gain), low: r3(r.low), high: r3(r.high), pct: r3(r.relative_pct || 0), cat: r.category, worse: r3(r.worse_pct) }; };
const KEEP = ['miss_events', 'first_misses', 'minimum', 'unused', 'public_unused', 'special_unused', 'moves', 'walk_total_sec',
  'target_excess', 'blocked', 'access_blocked', 'eligible_offers', 'peak_queue', 'restricted_misses', 'eligible_misses', 'restricted_new',
  'miss_near', 'miss_exit', 'miss_quiet', 'move_near', 'move_exit', 'move_quiet', 'passenger_minutes'];
const pol = (n, p) => { const o = {}; KEEP.forEach(k => { o[k] = r3(S[n + '|' + p][k]); }); return o; };
const entry = n => ({ id: n, reps: cfg[n].reps, seed: cfg[n].seed, off: pol(n, 'off'), queue: pol(n, 'queue'), forecast: pol(n, 'forecast'),
  dq: gain(n, 'off', 'queue'), df: gain(n, 'off', 'forecast'), dqf: gain(n, 'queue', 'forecast') });

const used = ['ref_180_uniform', 'ref_120_uniform', 'ref_240_uniform', 'ref_full', 'ref_180_uneven', 't2_d6', 't10_d6'];
scen.forEach(r => { if (!['reference', 'combined', 'interaction', 'learning'].includes(r.group)) used.push(r.name); });
const scenarios = {}; used.forEach(n => { scenarios[n] = entry(n); });

const combined = scen.filter(r => r.group === 'combined').map(r => ({
  id: r.name, quiet: Math.round(r.quiet * 100), understood: Math.round(r.attention * 100), n: r.n, capacity: r.capacity, shape: r.shape,
  late: Math.round(r.late * 100), limit: r.limit,
  q: gain(r.name, 'off', 'queue'), f: gain(r.name, 'off', 'forecast'), qf: gain(r.name, 'queue', 'forecast') }));

const days = [];
for (let d = 1; d <= 30; d++) {
  const z = Math.exp(-(d - 1) / 5), notice = .65 - .5 * z, error = .2 * z;
  const run = Sim.run({ notice, error }), pub = learn.find(r => r.day === d);
  if (pub && Math.abs(pub.miss_events - run.queue.outcome) > 1e-9) throw new Error('learning day ' + d + ' does not match learning.csv');
  days.push({ day: d, notice: r3(notice), error: r3(error), understood: r3(notice * (1 - error)), miss: r3(run.queue.outcome),
    gain: r3(run.queue.gain), low: r3(run.queue.low), high: r3(run.queue.high), offers: r3(run.mean[1].eligible_offers),
    moves: r3(run.mean[1].moves), published: !!pub });
}

const out = {
  meta: {
    generatedBy: 'tools/build-data.js', unit: 'missed boarding events per simulated hour (six trains)',
    sources: { main: 'peak_results/study/comparisons.csv + summary.csv, scenario ref_180_uniform (160 hours, seed 611)',
      sensitivity: 'peak_results/study, 500 paired hours per scenario, seed 20261228',
      learning: 'peak_results/learning.csv (days 1, 4, 6, 11, 30); other days: js/simulation.js, same seed and 160 hours' },
    uncertainty: 'low/high = mean ± 1.96 standard errors of paired hourly differences; simulation noise only', threshold: 5 },
  scenarios, combined, learning: days,
  robustness: robust.map(r => ({ base: r.base, policy: r.policy, n: r.scenarios, positive: r.positive, neutral: r.neutral, negative: r.negative,
    improved: r.improved, worse: r.worse, zero: r.zero, average: r3(r.average), min: r3(r.minimum), max: r3(r.maximum) })),
  // Largest extra load the simple sign put on receiving queues in one hour (combined design), and the same case with occupancy data
  over: (() => { const a = scen.filter(r => r.group === 'combined').map(r => r.name).sort((x, y) => S[y + '|queue'].target_excess - S[x + '|queue'].target_excess)[0]; return { id: a, simple: r3(S[a + '|queue'].target_excess), forecast: r3(S[a + '|forecast'].target_excess) }; })(),
  // Fieldwork aggregates: field CSV (five counts) and survey CSV (ten interviews). Raw interview notes are not published here.
  story: { hour: Sim.run({}).typical, unevenHour: Sim.run({ shape: 'uneven' }).typical, rule: 'hour closest to the 160-hour averages' },
  field: { date: '۶ دی ۱۴۰۵', station: 'مرزداران، خط ۶', time: '۱۶:۰۳ تا ۱۶:۴۰',
    counts: [[11, 11, 22], [25, 9, 5], [15, 9, 16], [13, 9, 20], [11, 8, 21]], times: ['۱۶:۰۳', '۱۶:۱۵', '۱۶:۲۳', '۱۶:۳۱', '۱۶:۴۰'],
    interviews: 10, willingToWalk: 8 }
};
const banner = '/* Generated by tools/build-data.js from the study CSV files. Do not edit by hand. */\n';
fs.writeFileSync(path.join(__dirname, '..', 'js', 'data.js'), banner + 'window.METRO_DATA = ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(scenarios).length, 'scenarios,', combined.length, 'combined,', days.length, 'days');
