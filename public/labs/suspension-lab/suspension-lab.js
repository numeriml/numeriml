import { evaluateBenchmarks, SCENARIOS, G_ACCEL, T_END } from './solver.js';

let resizeObserver = null;
let rafId = null;
let hostEl = null;

function interpAt(times, vals, targetT) {
  if (!times || times.length === 0) return 0;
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

export function mount(containerEl, options = {}) {
  hostEl = containerEl.querySelector('#lab1-sim-slide-03') || containerEl;

  const state = {
    useDamping: false,
    useSpring: true,
    solver: 'euler',
    dt: 0.12,
    k: 12000,
    c: 1000,
    activeScenarioId: 'S1',
    playing: false,
    animT: 0,
    speed: 1.0,
    stale: false,
    scenarioStatus: { S1: 'READY', S2: 'READY', S3: 'READY', S4: 'READY' }
  };

  hostEl.innerHTML = `
    <div class="lab-susp-root">
      <!-- LEFT: Tight Top-Aligned Control Rack -->
      <div class="lab-susp-rack">
        <!-- Step 1: Enlarged Governing Equation -->
        <div class="lab-susp-step">
          <div class="lab-susp-step-title">Step 1 • Assemble Governing Equation</div>
          <div class="lab-susp-eqbar">
            <span class="lab-susp-term is-locked" title="Inertia is always active">✓ m·x''</span>
            <span>+</span>
            <button type="button" class="lab-susp-term is-off" id="ls-term-c">✗ c·x'</button>
            <span>+</span>
            <button type="button" class="lab-susp-term" id="ls-term-k">✓ k·x</button>
            <span>= 0</span>
          </div>
        </div>

        <!-- Step 2: Numerical Solver & Step Size -->
        <div class="lab-susp-step">
          <div class="lab-susp-step-title">Step 2 • Numerical Solver &amp; Step Size</div>
          <div class="lab-susp-pills">
            <button type="button" class="lab-susp-pill active" data-solver="euler">Forward Euler</button>
            <button type="button" class="lab-susp-pill" data-solver="rk2">RK2</button>
            <button type="button" class="lab-susp-pill" data-solver="rk4">RK4</button>
          </div>
          <div class="lab-susp-slider-row">
            <div class="lab-susp-slider-lbl">
              <span>Step Size Δt</span>
              <span class="mono" id="ls-dt-val">0.120 s</span>
            </div>
            <input type="range" id="ls-dt" min="0.005" max="0.15" step="0.005" value="0.12" />
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;flex-wrap:wrap;">
            <span class="mono" id="ls-cost" style="font-size:0.78rem;font-weight:700;color:#5f6368;">Compute Cost: 25 evals</span>
            <span class="lab-susp-badge fail" id="ls-unstable-pill" style="display:none;">NUMERICAL INSTABILITY!</span>
          </div>
        </div>

        <!-- Step 3: Clean 2-Slider Tuning -->
        <div class="lab-susp-step">
          <div class="lab-susp-step-title">Step 3 • Suspension Parameters</div>
          <div class="lab-susp-slider-row">
            <div class="lab-susp-slider-lbl">
              <span>Spring Stiffness k</span>
              <span class="mono" id="ls-k-val">12,000 N/m</span>
            </div>
            <input type="range" id="ls-k" min="4000" max="40000" step="500" value="12000" />
          </div>
          <div class="lab-susp-slider-row">
            <div class="lab-susp-slider-lbl">
              <span>Damping c</span>
              <span class="mono" id="ls-c-val">1,000 N·s/m (OFF)</span>
            </div>
            <input type="range" id="ls-c" min="200" max="7000" step="100" value="1000" disabled />
          </div>
        </div>

        <!-- Step 4: Scenario Selector + 4-Row Clickable List -->
        <div class="lab-susp-step">
          <div class="lab-susp-step-title">Step 4 • Road Benchmark Scenarios</div>
          <select id="lab-scenario-select" class="lab-susp-select" aria-label="Select road scenario">
            <option value="S1">S1: Solo Pothole (300 kg)</option>
            <option value="S2">S2: Family Trip (450 kg)</option>
            <option value="S3">S3: Passenger Comfort (Pothole + Curb)</option>
            <option value="S4">S4: Fast Curb Recovery (300 kg)</option>
          </select>
          <div class="lab-susp-sc-list">
            ${SCENARIOS.map((sc) => `
              <div class="lab-susp-sc-row ${sc.id === 'S1' ? 'active' : ''}" data-sc-row="${sc.id}">
                <span style="font-weight:700;color:#202124;">${sc.shortTitle}</span>
                <div style="display:flex;align-items:center;gap:0.35rem;">
                  <span class="mono" style="font-size:0.74rem;color:#5f6368;">${sc.mass} kg</span>
                  <span class="lab-susp-badge ready" id="ls-row-status-${sc.id}">READY</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Bottom Action Bar -->
        <div style="display:grid;grid-template-columns:1.25fr 1fr 0.7fr 1.1fr;gap:0.35rem;flex-shrink:0;">
          <button type="button" class="lab-susp-pill active" id="ls-run">▶ Run Scenario</button>
          <button type="button" class="lab-susp-pill" id="ls-test-all">Test All 4</button>
          <button type="button" class="lab-susp-pill" id="ls-reset">Reset</button>
          <button type="button" class="lab-susp-pill active" id="ls-submit" style="background:#188038;border-color:#188038;">Submit Design</button>
        </div>
      </div>

      <!-- RIGHT: 3-Band Animated Test Rig & Progressive Plot -->
      <div class="lab-susp-dash">
        <!-- Band A: Compact Telemetry Header -->
        <div class="lab-susp-band-a">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">
            <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
              <strong id="ls-active-title" style="font-family:var(--font-display,sans-serif);font-size:0.95rem;">S1 • Solo Pothole Hit</strong>
              <span class="lab-susp-badge ready" id="ls-active-badge">READY</span>
              <span class="lab-susp-badge ready" id="ls-pass-badge">Passed: 0 / 4</span>
              <span class="lab-susp-badge warn" id="ls-score-badge">Score: -- / 100</span>
            </div>
          </div>
          <div class="lab-susp-gauge-wrap">
            <span class="mono" id="ls-gtxt" style="font-weight:700;min-width:110px;">Peak Jolt: — g</span>
            <div class="lab-susp-gauge-track"><div class="lab-susp-gauge-fill" id="ls-gbar" style="width:0%;"></div></div>
            <span id="ls-hint" style="font-weight:600;color:#5f6368;">Click ▶ Run Scenario to test current settings.</span>
          </div>
        </div>

        <!-- Band B: Live Quarter-Car Suspension & Tyre Animation -->
        <div class="lab-susp-band-b">
          <canvas id="ls-rig-canvas"></canvas>
          <div class="lab-susp-playback">
            <span class="mono" id="ls-clock" style="font-size:0.8rem;font-weight:700;color:#202124;">t = 0.00 / 3.00 s</span>
            <div style="display:flex;gap:0.3rem;align-items:center;">
              <button type="button" class="lab-susp-pill" id="ls-play-pause" style="flex:none;padding:0.18rem 0.55rem;">Play</button>
              <button type="button" class="lab-susp-pill" id="ls-replay" style="flex:none;padding:0.18rem 0.55rem;">Replay</button>
              <button type="button" class="lab-susp-pill" id="ls-speed" style="flex:none;padding:0.18rem 0.5rem;">1×</button>
            </div>
          </div>
        </div>

        <!-- Band C: Side-by-Side Progressive Plots -->
        <div class="lab-susp-band-c">
          <div class="lab-susp-plot-box">
            <div class="lab-susp-plot-title">Displacement x(t) [cm]</div>
            <canvas id="ls-plot-disp"></canvas>
          </div>
          <div class="lab-susp-plot-box">
            <div class="lab-susp-plot-title">Passenger Jolt a(t) [g]</div>
            <canvas id="ls-plot-jolt"></canvas>
          </div>
          <div class="lab-susp-stale" id="ls-stale-banner" style="display:none;">Settings changed — Click ▶ Run Scenario to test</div>
        </div>
      </div>

      <!-- Dismissible Result Summary Modal -->
      <div class="lab-susp-modal" id="ls-modal" style="display:none;">
        <div class="lab-susp-modal-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="font-family:var(--font-display,sans-serif);font-size:1.25rem;margin:0;" id="ls-modal-title">Design Submitted</h3>
            <button type="button" class="lab-susp-pill" id="ls-modal-close" style="flex:none;padding:0.2rem 0.6rem;">✕</button>
          </div>
          <div id="ls-modal-body" style="font-size:0.92rem;line-height:1.5;color:#202124;"></div>
          <pre id="ls-modal-json" class="mono" style="background:#f8f9fa;border:1px solid #dadce0;border-radius:8px;padding:0.65rem;font-size:0.76rem;max-height:160px;overflow:auto;"></pre>
          <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
            <button type="button" class="lab-susp-pill active" id="ls-copy-json" style="flex:none;padding:0.35rem 0.9rem;">Copy Result JSON</button>
          </div>
        </div>
      </div>
    </div>
  `;

  let currentEval = null;
  let lastReport = null;
  let lastTs = performance.now();

  const rigCanvas = hostEl.querySelector('#ls-rig-canvas');
  const plotDispCanvas = hostEl.querySelector('#ls-plot-disp');
  const plotJoltCanvas = hostEl.querySelector('#ls-plot-jolt');

  function getActiveResult() {
    if (!currentEval) return null;
    return currentEval.results.find((r) => r.scenario.id === state.activeScenarioId) || currentEval.results[0];
  }

  function runSimulation(testAll = false) {
    currentEval = evaluateBenchmarks({
      k: state.k,
      c: state.c,
      benchmarkMode: true,
      dt: state.dt,
      solver: state.solver,
      useDamping: state.useDamping,
      useSpring: state.useSpring
    });
    state.stale = false;
    hostEl.querySelector('#ls-stale-banner').style.display = 'none';

    if (testAll) {
      currentEval.results.forEach((r) => {
        state.scenarioStatus[r.scenario.id] = r.sim.unstable ? 'FAIL' : (r.passed ? 'PASS' : 'FAIL');
      });
    } else {
      const activeRes = getActiveResult();
      state.scenarioStatus[state.activeScenarioId] = activeRes.sim.unstable ? 'FAIL' : (activeRes.passed ? 'PASS' : 'FAIL');
    }

    state.animT = 0;
    state.playing = true;
    syncControlUI();
    drawFrame();
  }

  function syncControlUI() {
    const termC = hostEl.querySelector('#ls-term-c');
    const termK = hostEl.querySelector('#ls-term-k');
    termC.textContent = state.useDamping ? "✓ c·x'" : "✗ c·x'";
    termC.classList.toggle('is-off', !state.useDamping);
    termK.textContent = state.useSpring ? '✓ k·x' : '✗ k·x';
    termK.classList.toggle('is-off', !state.useSpring);

    hostEl.querySelector('#ls-dt-val').textContent = `${state.dt.toFixed(3)} s`;
    hostEl.querySelector('#ls-k-val').textContent = `${state.k.toLocaleString()} N/m`;
    const cSl = hostEl.querySelector('#ls-c');
    cSl.disabled = !state.useDamping;
    hostEl.querySelector('#ls-c-val').textContent = state.useDamping
      ? `${state.c.toLocaleString()} N·s/m`
      : `${state.c.toLocaleString()} N·s/m (OFF)`;

    const evalsPerStep = state.solver === 'euler' ? 1 : state.solver === 'rk2' ? 2 : 4;
    const cost = Math.max(1, Math.round(T_END / state.dt)) * evalsPerStep;
    hostEl.querySelector('#ls-cost').textContent = `Compute Cost: ${cost.toLocaleString()} evals`;

    hostEl.querySelector('#lab-scenario-select').value = state.activeScenarioId;
    hostEl.querySelectorAll('[data-sc-row]').forEach((row) => {
      row.classList.toggle('active', row.dataset.scRow === state.activeScenarioId);
    });

    SCENARIOS.forEach((sc) => {
      const st = state.scenarioStatus[sc.id];
      const badge = hostEl.querySelector(`#ls-row-status-${sc.id}`);
      badge.textContent = st;
      badge.className = `lab-susp-badge ${st === 'PASS' ? 'pass' : st === 'FAIL' ? 'fail' : 'ready'}`;
    });

    const activeRes = getActiveResult();
    const sc = SCENARIOS.find((s) => s.id === state.activeScenarioId) || SCENARIOS[0];
    hostEl.querySelector('#ls-active-title').textContent = sc.title;

    if (currentEval && activeRes) {
      hostEl.querySelector('#ls-unstable-pill').style.display = currentEval.anyUnstable ? 'inline-block' : 'none';
      const ab = hostEl.querySelector('#ls-active-badge');
      ab.textContent = activeRes.sim.unstable ? 'UNSTABLE' : (activeRes.passed ? 'PASS' : 'FAIL');
      ab.className = `lab-susp-badge ${activeRes.passed ? 'pass' : 'fail'}`;

      const passCount = Object.values(state.scenarioStatus).filter((v) => v === 'PASS').length;
      const pb = hostEl.querySelector('#ls-pass-badge');
      pb.textContent = passCount === 4 ? 'Passed: 4 / 4 ALL PASS!' : `Passed: ${passCount} / 4`;
      pb.className = `lab-susp-badge ${passCount === 4 ? 'pass' : 'fail'}`;

      const sb = hostEl.querySelector('#ls-score-badge');
      sb.textContent = `Score: ${currentEval.score} / 100`;
      sb.className = `lab-susp-badge ${currentEval.score >= 85 ? 'pass' : currentEval.score >= 50 ? 'warn' : 'fail'}`;

      const gPeak = activeRes.sim.peakG;
      hostEl.querySelector('#ls-gtxt').textContent = `Peak Jolt: ${gPeak.toFixed(2)} g`;
      const gBar = hostEl.querySelector('#ls-gbar');
      gBar.style.width = `${Math.min(100, (gPeak / 2.5) * 100)}%`;
      gBar.style.backgroundColor = gPeak <= sc.maxG ? '#188038' : '#d93025';

      const hintEl = hostEl.querySelector('#ls-hint');
      hintEl.textContent = activeRes.hint;
      hintEl.style.color = activeRes.passed ? '#188038' : '#c5221f';
    }

    hostEl.querySelector('#ls-play-pause').textContent = state.playing ? 'Pause' : 'Play';
    hostEl.querySelector('#ls-clock').textContent = `t = ${state.animT.toFixed(2)} / ${T_END.toFixed(2)} s`;
  }

  function drawRig(activeRes) {
    const rect = rigCanvas.parentElement.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (w <= 20 || h <= 20) return;

    const dpr = window.devicePixelRatio || 1;
    rigCanvas.width = w * dpr;
    rigCanvas.height = h * dpr;
    const ctx = rigCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const sc = SCENARIOS.find((s) => s.id === state.activeScenarioId) || SCENARIOS[0];
    const xMeters = activeRes ? interpAt(activeRes.sim.times, activeRes.sim.xs, state.animT) : sc.x0;
    const clampedX = Math.max(-0.22, Math.min(0.22, xMeters));
    const unstable = activeRes ? activeRes.sim.unstable : false;

    const cx = w * 0.5;
    const roadY = h - 52;
    const wheelR = Math.min(24, h * 0.12);
    const wheelY = roadY - wheelR;

    // 1. Scrolling Asphalt Road Surface
    ctx.fillStyle = '#3c4043';
    ctx.fillRect(0, roadY, w, h - roadY);
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, roadY); ctx.lineTo(w, roadY); ctx.stroke();

    // Pothole or Curb Drop scrolling right-to-left
    const eventX = cx + (0.15 - state.animT) * 180;
    if (sc.id === 'S1' || sc.id === 'S2') {
      // Pothole depression
      if (eventX > -80 && eventX < w + 80) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(eventX, roadY + 4, 34, 10, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#202124';
        ctx.stroke();
      }
    } else {
      // Curb step-down
      if (eventX > -40 && eventX < w + 40) {
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, roadY - 12, Math.max(0, eventX), 12);
      }
    }

    // 2. Rotating Circular Tyre (1:1 uniform circle)
    ctx.save();
    ctx.translate(cx, wheelY);
    ctx.rotate(state.animT * 8);
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = '#202124';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, wheelR * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#e8eaed';
    ctx.fill();
    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * wheelR * 0.55, Math.sin(a) * wheelR * 0.55);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Car Body Chassis (Equilibrium + Live Displacement)
    const eqBodyY = Math.max(44, wheelY - 88);
    const pxPerMeter = 220;
    const bodyY = eqBodyY - clampedX * pxPerMeter;
    const bodyW = 156;
    const bodyH = 42;

    // Equilibrium dashed line
    ctx.save();
    ctx.strokeStyle = '#bdc1c6';
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(cx - 120, eqBodyY); ctx.lineTo(cx + 120, eqBodyY); ctx.stroke();
    ctx.restore();
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.fillStyle = '#5f6368';
    ctx.textAlign = 'left';
    ctx.fillText('Equilibrium (x=0)', cx + 126, eqBodyY + 4);

    // Strut anchor points
    const topStrutY = bodyY + bodyH / 2;
    const botStrutY = wheelY - wheelR * 0.4;
    const springX = cx - 28;
    const dampX = cx + 28;

    // Left Strut: Zig-zag Coil Spring (k)
    if (state.useSpring) {
      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = Math.max(1.8, Math.min(4.2, state.k / 9000));
      ctx.beginPath();
      ctx.moveTo(springX, botStrutY);
      const coils = 7;
      for (let i = 1; i <= coils; i++) {
        const sy = botStrutY + (i / (coils + 1)) * (topStrutY - botStrutY);
        const ox = i % 2 === 0 ? -10 : 10;
        ctx.lineTo(springX + ox, sy);
      }
      ctx.lineTo(springX, topStrutY);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(springX, botStrutY); ctx.lineTo(springX, topStrutY); ctx.stroke();
      ctx.restore();
      ctx.font = '700 10px "DM Sans", sans-serif';
      ctx.fillStyle = '#d93025';
      ctx.textAlign = 'right';
      ctx.fillText('NO SPRING', springX - 8, (topStrutY + botStrutY) / 2);
    }

    // Right Strut: Hydraulic Damper (c)
    if (state.useDamping) {
      const midY = (topStrutY + botStrutY) / 2;
      ctx.strokeStyle = '#e37400';
      ctx.lineWidth = 2.2;
      ctx.fillStyle = 'rgba(227, 116, 0, 0.16)';
      ctx.fillRect(dampX - 8, midY, 16, botStrutY - midY);
      ctx.strokeRect(dampX - 8, midY, 16, botStrutY - midY);
      ctx.beginPath();
      ctx.moveTo(dampX, topStrutY);
      ctx.lineTo(dampX, midY + 8);
      ctx.moveTo(dampX - 6, midY + 8);
      ctx.lineTo(dampX + 6, midY + 8);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(dampX, botStrutY); ctx.lineTo(dampX, topStrutY); ctx.stroke();
      ctx.restore();
      ctx.font = '700 10px "DM Sans", sans-serif';
      ctx.fillStyle = '#d93025';
      ctx.textAlign = 'left';
      ctx.fillText('NO DAMPER', dampX + 8, (topStrutY + botStrutY) / 2);
    }

    // Car Body Block
    ctx.fillStyle = unstable ? '#fce8e6' : '#e8f0fe';
    ctx.strokeStyle = unstable ? '#d93025' : '#1a73e8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(cx - bodyW / 2, bodyY - bodyH / 2, bodyW, bodyH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 13px "DM Sans", sans-serif';
    ctx.fillStyle = unstable ? '#c5221f' : '#174ea6';
    ctx.textAlign = 'center';
    const massLabel = sc.mass === 450 ? '450 kg (5 Loaded)' : '300 kg (Solo)';
    ctx.fillText(massLabel, cx, bodyY + 5);

    if (unstable) {
      ctx.font = '700 14px "DM Sans", sans-serif';
      ctx.fillStyle = '#d93025';
      ctx.fillText('SOLVER EXPLODED!', cx, 22);
    } else if (Math.abs(xMeters * 100) > sc.maxDipCm) {
      ctx.font = '700 13px "DM Sans", sans-serif';
      ctx.fillStyle = '#d93025';
      ctx.fillText('BOTTOM OUT!', cx, 22);
    }
  }

  function drawPlot(canvas, activeRes, mode) {
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height) - 18;
    if (w <= 20 || h <= 20) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const padL = 52, padR = 14, padT = 12, padB = 30;
    const pw = Math.max(40, w - padL - padR);
    const ph = Math.max(40, h - padT - padB);

    const sc = SCENARIOS.find((s) => s.id === state.activeScenarioId) || SCENARIOS[0];
    const isDisp = mode === 'disp';
    const yMax = isDisp ? 20 : 2.5;
    const yMin = isDisp ? -20 : -2.5;
    const toPx = (t, val) => [
      padL + (t / T_END) * pw,
      padT + ph - ((val - yMin) / (yMax - yMin)) * ph
    ];

    // 1. Shaded Green Safe Corridor
    if (isDisp) {
      const [, yTop] = toPx(0, sc.maxDipCm);
      const [, yBot] = toPx(0, -sc.maxDipCm);
      ctx.fillStyle = 'rgba(24, 128, 56, 0.08)';
      ctx.fillRect(padL, yTop, pw, yBot - yTop);

      const [sx] = toPx(sc.settleTime, 0);
      const [, stTop] = toPx(0, sc.settleTolCm);
      const [, stBot] = toPx(0, -sc.settleTolCm);
      ctx.fillStyle = 'rgba(24, 128, 56, 0.20)';
      ctx.fillRect(sx, stTop, padL + pw - sx, stBot - stTop);
      ctx.strokeStyle = 'rgba(24, 128, 56, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx, stTop, padL + pw - sx, stBot - stTop);
    } else {
      const [, yTop] = toPx(0, sc.maxG);
      const [, yBot] = toPx(0, -sc.maxG);
      ctx.fillStyle = 'rgba(24, 128, 56, 0.12)';
      ctx.fillRect(padL, yTop, pw, yBot - yTop);
    }

    // Axes
    const [, zeroY] = toPx(0, 0);
    ctx.strokeStyle = '#dadce0';
    ctx.beginPath(); ctx.moveTo(padL, zeroY); ctx.lineTo(padL + pw, zeroY); ctx.stroke();

    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + pw, padT + ph); ctx.stroke();

    ctx.font = '600 13px "Roboto Mono", monospace';
    ctx.fillStyle = '#5f6368';
    ctx.textAlign = 'right';
    ctx.fillText(isDisp ? '+20 cm' : '+2.5 g', padL - 8, padT + 12);
    ctx.fillText('0', padL - 8, zeroY + 4);
    ctx.fillText(isDisp ? '-20 cm' : '-2.5 g', padL - 8, padT + ph);

    ctx.textAlign = 'center';
    ctx.fillText('0.0 s', padL, padT + ph + 22);
    ctx.fillText('1.5 s', padL + pw * 0.5, padT + ph + 22);
    ctx.fillText('3.0 s', padL + pw - 10, padT + ph + 22);

    if (!activeRes) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, pw, ph);
    ctx.clip();

    // 2. Dashed Grey Ideal Reference Curve
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 2;
    for (let i = 0; i < activeRes.ref.times.length; i++) {
      const val = isDisp ? activeRes.ref.xs[i] * 100 : activeRes.ref.as[i] / G_ACCEL;
      const [px, py] = toPx(activeRes.ref.times[i], val);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Progressive Student Simulated Curve (0 to animT)
    ctx.beginPath();
    ctx.strokeStyle = activeRes.passed ? '#1a73e8' : '#d93025';
    ctx.lineWidth = 2.8;
    if (state.stale) ctx.globalAlpha = 0.35;

    let lastPx = padL;
    let lastPy = zeroY;
    for (let i = 0; i < activeRes.sim.times.length; i++) {
      const t = activeRes.sim.times[i];
      if (t > state.animT) break;
      const val = isDisp ? activeRes.sim.xs[i] * 100 : activeRes.sim.as[i] / G_ACCEL;
      const [px, py] = toPx(t, val);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      lastPx = px;
      lastPy = py;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Vertical time hairline + moving dot
    const [nowX] = toPx(state.animT, 0);
    ctx.strokeStyle = 'rgba(26, 115, 232, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(nowX, padT); ctx.lineTo(nowX, padT + ph); ctx.stroke();

    ctx.beginPath();
    ctx.arc(lastPx, lastPy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = activeRes.passed ? '#1a73e8' : '#d93025';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.restore();
  }

  function drawFrame() {
    const activeRes = getActiveResult();
    drawRig(activeRes);
    drawPlot(plotDispCanvas, activeRes, 'disp');
    drawPlot(plotJoltCanvas, activeRes, 'jolt');
  }

  function tick(now) {
    const dtFrame = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (state.playing && currentEval) {
      state.animT += dtFrame * state.speed;
      if (state.animT >= T_END) {
        state.animT = T_END;
        state.playing = false;
        syncControlUI();
      } else {
        hostEl.querySelector('#ls-clock').textContent = `t = ${state.animT.toFixed(2)} / ${T_END.toFixed(2)} s`;
      }
      drawFrame();
    }
    rafId = requestAnimationFrame(tick);
  }

  function markStale() {
    state.stale = true;
    state.playing = false;
    hostEl.querySelector('#ls-stale-banner').style.display = 'block';
    syncControlUI();
    drawFrame();
  }

  // Event Listeners
  hostEl.querySelector('#ls-term-c').addEventListener('click', () => { state.useDamping = !state.useDamping; markStale(); });
  hostEl.querySelector('#ls-term-k').addEventListener('click', () => { state.useSpring = !state.useSpring; markStale(); });

  hostEl.querySelectorAll('[data-solver]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.solver = btn.dataset.solver;
      hostEl.querySelectorAll('[data-solver]').forEach((b) => b.classList.toggle('active', b === btn));
      markStale();
    });
  });

  const dtSl = hostEl.querySelector('#ls-dt');
  const kSl = hostEl.querySelector('#ls-k');
  const cSl = hostEl.querySelector('#ls-c');

  dtSl.addEventListener('input', () => { state.dt = parseFloat(dtSl.value); markStale(); });
  kSl.addEventListener('input', () => { state.k = parseInt(kSl.value, 10); markStale(); });
  cSl.addEventListener('input', () => { state.c = parseInt(cSl.value, 10); markStale(); });

  hostEl.querySelector('#lab-scenario-select').addEventListener('change', (e) => {
    state.activeScenarioId = e.target.value;
    runSimulation(false);
  });

  hostEl.querySelectorAll('[data-sc-row]').forEach((row) => {
    row.addEventListener('click', () => {
      state.activeScenarioId = row.dataset.scRow;
      runSimulation(false);
    });
  });

  hostEl.querySelector('#ls-run').addEventListener('click', () => runSimulation(false));
  hostEl.querySelector('#ls-test-all').addEventListener('click', () => runSimulation(true));

  hostEl.querySelector('#ls-play-pause').addEventListener('click', () => {
    if (!currentEval) { runSimulation(false); return; }
    if (state.animT >= T_END) state.animT = 0;
    state.playing = !state.playing;
    syncControlUI();
  });

  hostEl.querySelector('#ls-replay').addEventListener('click', () => {
    if (!currentEval) { runSimulation(false); return; }
    state.animT = 0;
    state.playing = true;
    syncControlUI();
  });

  hostEl.querySelector('#ls-speed').addEventListener('click', (e) => {
    state.speed = state.speed === 1.0 ? 0.5 : 1.0;
    e.target.textContent = `${state.speed}×`;
  });

  hostEl.querySelector('#ls-reset').addEventListener('click', () => {
    state.useDamping = false;
    state.useSpring = true;
    state.solver = 'euler';
    state.dt = 0.12;
    state.k = 12000;
    state.c = 1000;
    state.activeScenarioId = 'S1';
    state.playing = false;
    state.animT = 0;
    state.stale = false;
    state.scenarioStatus = { S1: 'READY', S2: 'READY', S3: 'READY', S4: 'READY' };
    currentEval = null;

    dtSl.value = '0.12';
    kSl.value = '12000';
    cSl.value = '1000';
    hostEl.querySelectorAll('[data-solver]').forEach((b) => b.classList.toggle('active', b.dataset.solver === 'euler'));
    hostEl.querySelector('#ls-stale-banner').style.display = 'none';
    syncControlUI();
    drawFrame();
  });

  // Submit Design & onComplete callback
  const modal = hostEl.querySelector('#ls-modal');
  hostEl.querySelector('#ls-submit').addEventListener('click', () => {
    if (!currentEval) runSimulation(true);
    const passCount = Object.values(state.scenarioStatus).filter((v) => v === 'PASS').length;
    lastReport = {
      labId: 'suspension-lab',
      passed: passCount,
      total: 4,
      score: currentEval.score,
      params: {
        k: state.k,
        c: state.c,
        useDamping: state.useDamping,
        useSpring: state.useSpring
      },
      solver: state.solver,
      dt: state.dt,
      computeCost: currentEval.computeCost,
      timestamp: new Date().toISOString()
    };

    if (typeof options.onComplete === 'function') {
      options.onComplete(lastReport);
    }

    hostEl.querySelector('#ls-modal-title').textContent =
      passCount === 4 ? 'Design Accepted (4/4 Passed!)' : `Design Evaluated (${passCount}/4 Passed)`;
    hostEl.querySelector('#ls-modal-body').innerHTML = `
      <strong>Score:</strong> ${currentEval.score} / 100 &nbsp;|&nbsp;
      <strong>Solver:</strong> ${state.solver.toUpperCase()} (Δt = ${state.dt.toFixed(3)} s) &nbsp;|&nbsp;
      <strong>k = ${state.k.toLocaleString()} N/m, c = ${state.c.toLocaleString()} N·s/m</strong>
    `;
    hostEl.querySelector('#ls-modal-json').textContent = JSON.stringify(lastReport, null, 2);
    modal.style.display = 'flex';
  });

  hostEl.querySelector('#ls-modal-close').addEventListener('click', () => { modal.style.display = 'none'; });
  hostEl.querySelector('#ls-copy-json').addEventListener('click', async () => {
    if (!lastReport) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2));
      const btn = hostEl.querySelector('#ls-copy-json');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy Result JSON'; }, 1400);
    } catch (_) {}
  });

  resizeObserver = new ResizeObserver(drawFrame);
  resizeObserver.observe(hostEl);
  syncControlUI();
  drawFrame();
  rafId = requestAnimationFrame(tick);
}

export function unmount() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
  if (hostEl) { hostEl.innerHTML = ''; hostEl = null; }
}
