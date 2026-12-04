/**
 * Quarter-Car Suspension Physics & Benchmark Evaluator (Zero DOM Dependencies)
 * Governing ODE: m * x'' + c * x' + k * x = 0
 */

export const T_END = 3.0;
export const G_ACCEL = 9.81;

export const SCENARIOS = [
  {
    id: 'S1',
    title: 'S1 • Solo Pothole Hit',
    shortTitle: 'S1: Solo Pothole',
    mass: 300,
    x0: 0.0,
    v0: -1.5,
    maxDipCm: 12.0,
    settleTime: 1.5,
    settleTolCm: 1.5,
    maxG: 1.80,
    desc: 'm = 300 kg, v₀ = −1.5 m/s • Max dip ≤ 12 cm, settled ≤ 1.5 cm after 1.5 s'
  },
  {
    id: 'S2',
    title: 'S2 • Family Trip (5 Loaded)',
    shortTitle: 'S2: Family Trip (450 kg)',
    mass: 450,
    x0: 0.0,
    v0: -1.5,
    maxDipCm: 15.0,
    settleTime: 2.0,
    settleTolCm: 2.0,
    maxG: 1.80,
    desc: 'm = 450 kg, v₀ = −1.5 m/s • Max dip ≤ 15 cm, settled ≤ 2.0 cm after 2.0 s'
  },
  {
    id: 'S3',
    title: 'S3 • Passenger Comfort',
    shortTitle: 'S3: Comfort (g-Jolt)',
    mass: 300,
    x0: 0.0,
    v0: -1.5,
    maxDipCm: 12.0,
    settleTime: 1.5,
    settleTolCm: 1.5,
    maxG: 1.80,
    maxGCurb: 1.20,
    desc: 'Peak jolt ≤ 1.80g (Pothole) & ≤ 1.20g (Curb Drop)'
  },
  {
    id: 'S4',
    title: 'S4 • Fast Curb Recovery',
    shortTitle: 'S4: Curb Recovery',
    mass: 300,
    x0: 0.12,
    v0: 0.0,
    maxDipCm: 14.0,
    settleTime: 1.2,
    settleTolCm: 1.0,
    maxG: 1.20,
    desc: 'm = 300 kg, x₀ = 12 cm • Settled ≤ 1.0 cm for all t ≥ 1.2 s'
  }
];

export function simulateODE({
  m,
  k,
  c,
  x0,
  v0,
  dt = 0.01,
  solver = 'rk4',
  useDamping = true,
  useSpring = true,
  tEnd = T_END
}) {
  const cEff = useDamping ? c : 0;
  const kEff = useSpring ? k : 0;
  const accel = (px, pv) => -(cEff * pv + kEff * px) / m;

  const numSteps = Math.max(1, Math.round(tEnd / dt));
  const evalsPerStep = solver === 'euler' ? 1 : solver === 'rk2' ? 2 : 4;
  const computeCost = numSteps * evalsPerStep;

  let t = 0;
  let x = x0;
  let v = v0;
  let a = accel(x, v);

  const times = [t];
  const xs = [x];
  const vs = [v];
  const as = [a];

  let unstable = false;

  for (let i = 0; i < numSteps; i++) {
    if (solver === 'euler') {
      const a0 = accel(x, v);
      const xNext = x + dt * v;
      const vNext = v + dt * a0;
      x = xNext;
      v = vNext;
    } else if (solver === 'rk2') {
      const k1x = v;
      const k1v = accel(x, v);
      const k2x = v + dt * k1v;
      const k2v = accel(x + dt * k1x, v + dt * k1v);
      x += 0.5 * dt * (k1x + k2x);
      v += 0.5 * dt * (k1v + k2v);
    } else {
      const k1x = v;
      const k1v = accel(x, v);
      const k2x = v + 0.5 * dt * k1v;
      const k2v = accel(x + 0.5 * dt * k1x, v + 0.5 * dt * k1v);
      const k3x = v + 0.5 * dt * k2v;
      const k3v = accel(x + 0.5 * dt * k2x, v + 0.5 * dt * k2v);
      const k4x = v + dt * k3v;
      const k4v = accel(x + dt * k3x, v + dt * k3v);
      x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    }

    t = (i + 1) * dt;
    a = accel(x, v);

    if (!Number.isFinite(x) || !Number.isFinite(v) || !Number.isFinite(a) || Math.abs(x) > 5.0) {
      unstable = true;
      times.push(t);
      xs.push(Math.max(-5.0, Math.min(5.0, Number.isFinite(x) ? x : 5.0)));
      vs.push(Number.isFinite(v) ? v : 0);
      as.push(Number.isFinite(a) ? a : 0);
      break;
    }

    times.push(t);
    xs.push(x);
    vs.push(v);
    as.push(a);
  }

  let maxAbsX = 0;
  let maxAbsA = 0;
  for (let i = 0; i < times.length; i++) {
    const ax = Math.abs(xs[i]);
    const aa = Math.abs(as[i]);
    if (ax > maxAbsX) maxAbsX = ax;
    if (aa > maxAbsA) maxAbsA = aa;
  }

  return {
    times,
    xs,
    vs,
    as,
    unstable,
    computeCost,
    maxDipCm: maxAbsX * 100,
    peakG: maxAbsA / G_ACCEL
  };
}

function settledMaxCm(sim, tAfter) {
  let maxCm = 0;
  for (let i = 0; i < sim.times.length; i++) {
    if (sim.times[i] >= tAfter) {
      const cm = Math.abs(sim.xs[i]) * 100;
      if (cm > maxCm) maxCm = cm;
    }
  }
  return maxCm;
}

function interpAt(times, vals, targetT) {
  if (times.length === 0) return 0;
  if (targetT <= times[0]) return vals[0];
  if (targetT >= times[times.length - 1]) return vals[vals.length - 1];
  let lo = 0;
  let hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= targetT) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo] || 1e-9;
  const u = (targetT - times[lo]) / span;
  return vals[lo] + u * (vals[hi] - vals[lo]);
}

const REFERENCE_CACHE = {};
export function getReferenceProfile(scenarioId) {
  if (REFERENCE_CACHE[scenarioId]) return REFERENCE_CACHE[scenarioId];
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const ref = simulateODE({
    m: sc.mass,
    k: 18000,
    c: 3000,
    x0: sc.x0,
    v0: sc.v0,
    dt: 0.005,
    solver: 'rk4',
    useDamping: true,
    useSpring: true
  });
  REFERENCE_CACHE[scenarioId] = ref;
  return ref;
}

export function evaluateBenchmarks({
  k,
  c,
  mOverride = null,
  benchmarkMode = true,
  dt = 0.01,
  solver = 'rk4',
  useDamping = true,
  useSpring = true
}) {
  const simS1 = simulateODE({
    m: benchmarkMode ? 300 : (mOverride ?? 300),
    k, c, x0: 0.0, v0: -1.5, dt, solver, useDamping, useSpring
  });
  const simS2 = simulateODE({
    m: benchmarkMode ? 450 : (mOverride ?? 450),
    k, c, x0: 0.0, v0: -1.5, dt, solver, useDamping, useSpring
  });
  const simS4 = simulateODE({
    m: benchmarkMode ? 300 : (mOverride ?? 300),
    k, c, x0: 0.12, v0: 0.0, dt, solver, useDamping, useSpring
  });

  const s1Settled = settledMaxCm(simS1, 1.5);
  const s2Settled = settledMaxCm(simS2, 2.0);
  const s4Settled = settledMaxCm(simS4, 1.2);

  function buildHint(scId, sim, settledCm, tolCm, dipLimitCm) {
    if (sim.unstable) return 'Solver blew up! Shrink Δt or switch to RK4.';
    if (!useSpring) return 'Spring disabled! Car collapses with no restoring force.';
    if (!useDamping && (scId !== 'S3')) return 'No damping! Car bounces endlessly.';
    if (scId === 'S3') {
      if (simS1.peakG > 1.80 || simS4.peakG > 1.20) {
        return 'Too stiff or over-damped! Lower k or c to soften jolt.';
      }
      return 'Smooth comfort within ISO g-limits!';
    }
    if (dipLimitCm && sim.maxDipCm > dipLimitCm) {
      return `Bottomed out (${sim.maxDipCm.toFixed(1)} cm)! Increase k or c.`;
    }
    if (settledCm > tolCm) {
      return c < 1400
        ? `Bouncing too long (${settledCm.toFixed(1)} cm)! Increase damping c.`
        : `Slow recovery (${settledCm.toFixed(1)} cm)! Increase k or tune c.`;
    }
    return 'Passed within safe corridor!';
  }

  const s1Pass = !simS1.unstable && simS1.maxDipCm <= 12.0 && s1Settled <= 1.5;
  const s2Pass = !simS2.unstable && simS2.maxDipCm <= 15.0 && s2Settled <= 2.0;
  const s3Pass = !simS1.unstable && !simS4.unstable && simS1.peakG <= 1.80 && simS4.peakG <= 1.20;
  const s4Pass = !simS4.unstable && s4Settled <= 1.0;

  const results = [
    {
      scenario: SCENARIOS[0],
      sim: simS1,
      ref: getReferenceProfile('S1'),
      settledCm: s1Settled,
      passed: s1Pass,
      hint: buildHint('S1', simS1, s1Settled, 1.5, 12.0),
      metricText: `Dip ${simS1.maxDipCm.toFixed(1)} cm • Settle ${s1Settled.toFixed(1)} cm`
    },
    {
      scenario: SCENARIOS[1],
      sim: simS2,
      ref: getReferenceProfile('S2'),
      settledCm: s2Settled,
      passed: s2Pass,
      hint: buildHint('S2', simS2, s2Settled, 2.0, 15.0),
      metricText: `Dip ${simS2.maxDipCm.toFixed(1)} cm • Settle ${s2Settled.toFixed(1)} cm`
    },
    {
      scenario: SCENARIOS[2],
      sim: simS1,
      ref: getReferenceProfile('S1'),
      settledCm: s1Settled,
      passed: s3Pass,
      peakGS4: simS4.peakG,
      hint: buildHint('S3', simS1, s1Settled, 1.5, null),
      metricText: `Pothole ${simS1.peakG.toFixed(2)}g • Curb ${simS4.peakG.toFixed(2)}g`
    },
    {
      scenario: SCENARIOS[3],
      sim: simS4,
      ref: getReferenceProfile('S4'),
      settledCm: s4Settled,
      passed: s4Pass,
      hint: buildHint('S4', simS4, s4Settled, 1.0, null),
      metricText: `Settle @1.2s: ${s4Settled.toFixed(1)} cm • Peak ${simS4.peakG.toFixed(2)}g`
    }
  ];

  const passedCount = results.filter((r) => r.passed).length;
  const anyUnstable = simS1.unstable || simS2.unstable || simS4.unstable;

  // Compute RMSE vs reference over S1, S2, S4
  let rmseSum = 0;
  [
    { sim: simS1, ref: results[0].ref },
    { sim: simS2, ref: results[1].ref },
    { sim: simS4, ref: results[3].ref }
  ].forEach(({ sim, ref }) => {
    let sq = 0;
    const samples = 30;
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * T_END;
      const diffCm = (interpAt(sim.times, sim.xs, t) - interpAt(ref.times, ref.xs, t)) * 100;
      sq += diffCm * diffCm;
    }
    rmseSum += Math.sqrt(sq / (samples + 1));
  });
  const avgRmseCm = rmseSum / 3;

  let score = 0;
  if (!anyUnstable) {
    const passPts = passedCount * 18; // up to 72
    const rmsePts = Math.max(0, 18 - avgRmseCm * 3.5);
    const comfortPts = Math.max(0, 10 - Math.max(0, simS1.peakG - 1.2) * 8);
    score = Math.round(Math.max(0, Math.min(100, passPts + rmsePts + comfortPts)));
  }

  return {
    results,
    passedCount,
    anyUnstable,
    computeCost: simS1.computeCost,
    avgRmseCm,
    score
  };
}
