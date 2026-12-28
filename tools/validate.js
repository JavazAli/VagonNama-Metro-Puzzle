/*
 * Checks js/simulation.js against the published study.
 *   node tools/validate.js                     quick: means of 16 reference + 14 study scenarios
 *   node tools/validate.js path/to/raw.csv.gz  full: every hour, policy and metric of all 337 scenarios
 * raw.csv.gz (59 MB) is in the original research bundle, not in this website.
 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'), readline = require('readline');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const Sim = require('../js/simulation.js');

function csv(file) {
  const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/), head = lines[0].split(',');
  return lines.slice(1).map(l => { const v = l.split(','), o = {}; head.forEach((k, i) => { o[k] = v[i]; }); return o; });
}
const data = f => path.join(__dirname, '..', 'data', f);
function toScenario(r) {
  return Sim.scenario({ shares: [+r.near, +r.exit, +r.quiet], n: +r.n, capacity: +r.capacity, shape: r.shape, entry: +r.entry,
    eligibility: +r.eligibility, late: +r.late, limit: +r.limit, notice: +r.notice, error: +r.error, a: +r.a, b: +r.b, c: +r.c,
    quality: +r.quality, reps: +r.reps, seed: +r.seed });
}
const scenarios = csv(data('scenarios.csv'));

if (!isMainThread) fullShard(workerData).then(r => parentPort.postMessage(r));
else if (process.argv[2]) full(process.argv[2]);
else quick();

function quick() {
  const pairs = csv(data('comparisons.csv')), names = ['q33', 'q70', 'q90', 'near', 'exit', 'm0', 'm65', 'late_0.45', 'limit_60',
    'eligibility_0.2', 'd240_140_uniform', 'd180_210_uneven', 'uneven_0.9', 'c0.5_q70'];
  let bad = 0, count = 0;
  for (const s of scenarios.filter(r => r.group === 'reference' || names.includes(r.name))) {
    const got = Sim.run(toScenario(s));
    for (const [policy, res] of [['queue', got.queue], ['forecast', got.forecast]]) {
      const want = pairs.find(p => p.name === s.name && p.base === 'off' && p.policy === policy);
      for (const [k, v] of [['baseline', res.baseline], ['outcome', res.outcome], ['low', res.low], ['high', res.high]]) {
        count++; if (Math.abs(v - want[k]) > 1e-9) { bad++; console.log('MISMATCH', s.name, policy, k, v, want[k]); }
      }
    }
  }
  console.log(`${count} published means and interval limits compared, ${bad} mismatches.`);
  process.exitCode = bad ? 1 : 0;
}

async function full(file) {
  const t = Date.now(), n = Math.max(1, Math.min(os.cpus().length - 2, 10));
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => {
    const w = new Worker(__filename, { workerData: { file: path.resolve(file), i, n } }); w.on('message', ok); w.on('error', no);
  })));
  const sum = k => parts.reduce((a, p) => a + p[k], 0);
  console.log(`${sum('scenarios')} scenarios, ${sum('rows')} hourly rows, ${sum('values')} values compared.`);
  console.log(`${sum('bad')} differ by more than 1e-9 (relative). Largest relative difference ${Math.max(...parts.map(p => p.worst)).toExponential(2)}.`);
  parts.flatMap(p => p.examples).slice(0, 10).forEach(e => console.log(e));
  console.log(`${((Date.now() - t) / 1000).toFixed(0)} s on ${n} workers`);
  process.exitCode = sum('bad') ? 1 : 0;
}

async function fullShard({ file, i, n }) {
  // Scenarios with the same passengers are kept together so inputs are generated once.
  const order = scenarios.slice().sort((a, b) => a.seed - b.seed || a.reps - b.reps || a.n - b.n);
  const mine = new Map(order.slice(Math.floor(i * order.length / n), Math.floor((i + 1) * order.length / n)).map(s => [s.name, s]));
  const out = { scenarios: 0, rows: 0, values: 0, bad: 0, worst: 0, examples: [] };
  let name = null, sc = null, hours = null, inputs = null;
  const rl = readline.createInterface({ input: fs.createReadStream(file).pipe(zlib.createGunzip({ chunkSize: 1 << 20 })) });
  let first = true;
  for await (const line of rl) {
    if (first) { first = false; if (line !== ['name', 'hour', 'policy', ...Sim.METRICS].join(',')) throw new Error('unexpected header'); continue; }
    const key = line.slice(0, line.indexOf(','));
    if (!mine.has(key)) continue;
    if (key !== name) { name = key; sc = toScenario(mine.get(key)); inputs = Sim.inputsFor(sc); hours = {}; out.scenarios++; }
    const v = line.split(','), h = v[1] - 1, p = Sim.POLICIES.indexOf(v[2]);
    const row = p === 0 ? (hours[h] = Sim.simulateHour(sc, inputs, h, false)) : hours[h] || (hours[h] = Sim.simulateHour(sc, inputs, h, false));
    out.rows++;
    for (let m = 0; m < Sim.METRICS.length; m++) {
      const want = +v[m + 3], got = row[p][m], d = Math.abs(want - got) / Math.max(1, Math.abs(want));
      out.values++; if (d > out.worst) out.worst = d;
      if (d > 1e-9) { out.bad++; if (out.examples.length < 3) out.examples.push(`${key} h${h + 1} ${v[2]} ${Sim.METRICS[m]}: ${want} vs ${got}`); }
    }
  }
  return out;
}
