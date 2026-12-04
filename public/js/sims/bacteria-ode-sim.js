let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const petriHost = container.querySelector('#sec1-s10-petri-panel');
  const solverHost = container.querySelector('#sec1-s10-solver-panel');

  const petriHTML = `
      <!-- LEFT PANEL: Fixed Hidden Ground-Truth Lab Experiment -->
        <div class="sim-controls">
          <span class="badge badge-green">Real Lab Experiment (Ground Truth)</span>
          <button class="btn" id="btn-replay-lab" type="button">Replay Lab Experiment</button>
        </div>
        <div class="canvas-wrap" style="background:#f8f9fa;">
          <canvas id="lab-petri-canvas"></canvas>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:var(--fs-notes);color:var(--text-secondary);">
          <span class="mono" id="lab-time">t = 0.0 hrs</span>
          <span class="mono" id="lab-pop">Measured: 10 ×10⁶ cells</span>
        </div>
  `;

  const solverHTML = `
      <!-- RIGHT PANEL: Live RK4 Numerical Solver -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.55rem;flex-shrink:0;">
          <div style="background:#f8f9fa;padding:0.4rem 0.55rem;border-radius:6px;border:1px solid #dadce0;">
            <label style="display:flex;align-items:center;gap:0.35rem;font-size:var(--fs-notes);font-weight:700;color:#188038;cursor:pointer;">
              <input type="checkbox" id="chk-r" checked /> Growth (+rP)
            </label>
            <div class="slider-group" style="margin-top:0.25rem;">
              <div class="slider-label"><span>r</span><span class="mono" id="val-r">0.45</span></div>
              <input type="range" id="sl-r" min="0.1" max="1.0" step="0.02" value="0.45" />
            </div>
          </div>

          <div style="background:#f8f9fa;padding:0.4rem 0.55rem;border-radius:6px;border:1px solid #dadce0;">
            <label style="display:flex;align-items:center;gap:0.35rem;font-size:var(--fs-notes);font-weight:700;color:#e37400;cursor:pointer;">
              <input type="checkbox" id="chk-k" /> Crowding (-rP²/K)
            </label>
            <div class="slider-group" style="margin-top:0.25rem;">
              <div class="slider-label"><span>K</span><span class="mono" id="val-k">85</span></div>
              <input type="range" id="sl-k" min="30" max="140" step="5" value="85" disabled />
            </div>
          </div>

          <div style="background:#f8f9fa;padding:0.4rem 0.55rem;border-radius:6px;border:1px solid #dadce0;">
            <label style="display:flex;align-items:center;gap:0.35rem;font-size:var(--fs-notes);font-weight:700;color:#d93025;cursor:pointer;">
              <input type="checkbox" id="chk-d" /> Death (-dP)
            </label>
            <div class="slider-group" style="margin-top:0.25rem;">
              <div class="slider-label"><span>d</span><span class="mono" id="val-d">0.08</span></div>
              <input type="range" id="sl-d" min="0.0" max="0.35" step="0.01" value="0.08" disabled />
            </div>
          </div>
        </div>

        <div class="sim-controls">
          <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Your RK4 Model vs. Lab Data</span>
          <span class="badge badge-amber" id="rmse-badge">Fit Error (RMSE): —</span>
        </div>

        <div class="canvas-wrap" style="min-height:140px;">
          <canvas id="ode-plot-canvas"></canvas>
        </div>
  `;

  if (petriHost && solverHost) {
    petriHost.innerHTML = petriHTML;
    solverHost.innerHTML = solverHTML;
  } else {
    container.innerHTML = `<div class="grid-45-55" style="height:100%;min-height:0;gap:1.25rem;"><div class="card-white sim-panel" style="padding:0.85rem;">${petriHTML}</div><div class="card-white sim-panel" style="padding:0.85rem;gap:0.55rem;">${solverHTML}</div></div>`;
  }

  const petriCanvas = container.querySelector('#lab-petri-canvas');
  const plotCanvas = container.querySelector('#ode-plot-canvas');
  const pCtx = petriCanvas.getContext('2d');
  const cCtx = plotCanvas.getContext('2d');

  const btnReplay = container.querySelector('#btn-replay-lab');
  const labTimeEl = container.querySelector('#lab-time');
  const labPopEl = container.querySelector('#lab-pop');

  const chkR = container.querySelector('#chk-r');
  const chkK = container.querySelector('#chk-k');
  const chkD = container.querySelector('#chk-d');
  const slR = container.querySelector('#sl-r');
  const slK = container.querySelector('#sl-k');
  const slD = container.querySelector('#sl-d');
  const valR = container.querySelector('#val-r');
  const valK = container.querySelector('#val-k');
  const valD = container.querySelector('#val-d');
  const rmseBadge = container.querySelector('#rmse-badge');

  // === DECOUPLED GROUND TRUTH (Completely unaffected by RHS sliders) ===
  const P0 = 10;
  const R_TRUE = 0.58;
  const K_TRUE = 85;
  const D_TRUE = 0.08;

  function rk4Integrate(Pinit, tMax, dt, derivFn) {
    const pts = [{ t: 0, P: Pinit }];
    let P = Pinit;
    const steps = Math.round(tMax / dt);
    for (let i = 1; i <= steps; i++) {
      const k1 = derivFn(P);
      const k2 = derivFn(P + 0.5 * dt * k1);
      const k3 = derivFn(P + 0.5 * dt * k2);
      const k4 = derivFn(P + dt * k3);
      P = Math.max(0, Math.min(500, P + (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4)));
      pts.push({ t: i * dt, P });
    }
    return pts;
  }

  const trueTrajectory = rk4Integrate(P0, 24, 0.25, (P) => R_TRUE * P - (R_TRUE / K_TRUE) * P * P - D_TRUE * P);

  // Fixed noisy lab measurements (RMSE can never hit 0.000)
  const labSampleTimes = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
  const fixedNoise = [0.8, -1.9, 2.3, -2.8, 3.1, -2.4, 2.9, -3.2, 2.1, -2.5, 2.7, -1.8, 2.2];
  const labData = labSampleTimes.map((tVal, idx) => {
    const match = trueTrajectory.find((pt) => Math.abs(pt.t - tVal) < 0.01);
    return { t: tVal, P: Math.max(1, match.P + fixedNoise[idx]) };
  });

  // Petri-dish playback state
  let labClock = 0;
  const microbes = Array.from({ length: 120 }, () => ({
    ang: Math.random() * Math.PI * 2,
    rad: 0.1 + Math.random() * 0.78,
    phase: Math.random() * Math.PI * 2
  }));

  btnReplay.addEventListener('click', () => { labClock = 0; });

  // === RHS SOLVER STATE ===
  let useR = true, useK = false, useD = false;
  let r = 0.45, K = 85, d = 0.08;

  function updateEquationHighlight() {
    const eqEl = document.getElementById('sec1-bacteria-ode-math');
    if (!eqEl || typeof window.katex === 'undefined') return;
    const cR = useR ? '#188038' : '#dadce0';
    const cK = useK ? '#e37400' : '#dadce0';
    const cD = useD ? '#d93025' : '#dadce0';
    const tex = `\\frac{dP}{dt} = \\color{${cR}}{r\\,P} \\;-\\; \\color{${cK}}{\\frac{r}{K}\\,P^2} \\;-\\; \\color{${cD}}{d\\,P}`;
    window.katex.render(tex, eqEl, { displayMode: true, throwOnError: false });
  }

  function syncControls() {
    useR = chkR.checked;
    useK = chkK.checked;
    useD = chkD.checked;
    slR.disabled = !useR;
    slK.disabled = !useK;
    slD.disabled = !useD;
    r = parseFloat(slR.value);
    K = parseFloat(slK.value);
    d = parseFloat(slD.value);
    valR.textContent = r.toFixed(2);
    valK.textContent = K.toFixed(0);
    valD.textContent = d.toFixed(2);
    updateEquationHighlight();
  }

  [chkR, chkK, chkD, slR, slK, slD].forEach((el) => el.addEventListener('input', syncControls));

  let pw = 0, ph = 0, cw = 0, ch = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const pr = petriCanvas.parentElement.getBoundingClientRect();
    pw = pr.width; ph = pr.height;
    petriCanvas.width = Math.floor(pw * dpr);
    petriCanvas.height = Math.floor(ph * dpr);
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cr = plotCanvas.parentElement.getBoundingClientRect();
    cw = cr.width; ch = cr.height;
    plotCanvas.width = Math.floor(cw * dpr);
    plotCanvas.height = Math.floor(ch * dpr);
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    // Advance fixed lab experiment clock
    if (labClock < 24) labClock = Math.min(24, labClock + 0.08);
    const labIdx = Math.min(trueTrajectory.length - 1, Math.floor(labClock / 0.25));
    const currentLabP = trueTrajectory[labIdx].P;
    labTimeEl.textContent = `t = ${labClock.toFixed(1)} hrs`;
    labPopEl.textContent = `Measured: ${currentLabP.toFixed(1)} ×10⁶ cells`;

    // 1. Draw Fixed Lab Petri Dish
    pCtx.fillStyle = '#f8f9fa';
    pCtx.fillRect(0, 0, pw, ph);
    if (pw > 0 && ph > 0) {
      const cx = pw / 2, cy = ph / 2;
      const dishR = Math.min(pw, ph) * 0.43;

      pCtx.beginPath();
      pCtx.arc(cx, cy, dishR, 0, Math.PI * 2);
      pCtx.fillStyle = '#ffffff';
      pCtx.fill();
      pCtx.strokeStyle = '#bdc1c6';
      pCtx.lineWidth = 2;
      pCtx.stroke();

      const visibleCells = Math.min(microbes.length, Math.round((currentLabP / 90) * microbes.length));
      for (let i = 0; i < visibleCells; i++) {
        const m = microbes[i];
        m.phase += 0.04;
        const mx = cx + Math.cos(m.ang) * m.rad * (dishR - 10);
        const my = cy + Math.sin(m.ang) * m.rad * (dishR - 10);
        const cellR = 3.5 + 0.8 * Math.sin(m.phase);

        pCtx.beginPath();
        pCtx.arc(mx, my, cellR, 0, Math.PI * 2);
        pCtx.fillStyle = 'rgba(24, 128, 56, 0.78)';
        pCtx.fill();
      }
    }

    // 2. Integrate RHS Model via RK4 & Plot
    const modelTraj = rk4Integrate(P0, 24, 0.25, (P) => {
      const g = useR ? r * P : 0;
      const c = useK ? (r / K) * P * P : 0;
      const de = useD ? d * P : 0;
      return g - c - de;
    });

    cCtx.fillStyle = '#ffffff';
    cCtx.fillRect(0, 0, cw, ch);

    if (cw > 0 && ch > 0) {
      const padL = 62, padR = 18, padT = 18, padB = 40;
      const w = cw - padL - padR;
      const h = Math.max(60, ch - padT - padB);
      const maxP = 120;

      // Y-axis ticks (0, 40, 80, 120)
      cCtx.font = '500 13px "Roboto Mono", monospace';
      cCtx.textAlign = 'right';
      [0, 40, 80, 120].forEach((val) => {
        const py = padT + h - (val / maxP) * h;
        cCtx.strokeStyle = val === 0 ? '#5f6368' : '#e8eaed';
        cCtx.beginPath();
        cCtx.moveTo(padL, py);
        cCtx.lineTo(padL + w, py);
        cCtx.stroke();
        cCtx.fillStyle = '#5f6368';
        cCtx.fillText(`${val}`, padL - 8, py + 4);
      });

      cCtx.strokeStyle = '#5f6368';
      cCtx.beginPath();
      cCtx.moveTo(padL, padT);
      cCtx.lineTo(padL, padT + h);
      cCtx.stroke();

      cCtx.save();
      cCtx.translate(16, padT + h / 2);
      cCtx.rotate(-Math.PI / 2);
      cCtx.textAlign = 'center';
      cCtx.font = '600 13px "Roboto", sans-serif';
      cCtx.fillStyle = '#202124';
      cCtx.fillText('Population P (×10⁶ cells)', 0, 0);
      cCtx.restore();

      // X-axis ticks (0..24)
      cCtx.font = '500 13px "Roboto Mono", monospace';
      cCtx.textAlign = 'center';
      [0, 6, 12, 18, 24].forEach((hr) => {
        const px = padL + (hr / 24) * w;
        cCtx.fillStyle = '#5f6368';
        cCtx.fillText(`${hr}`, px, padT + h + 16);
      });
      cCtx.font = '600 13px "Roboto", sans-serif';
      cCtx.fillStyle = '#202124';
      cCtx.fillText('Time t (hours)', padL + w / 2, padT + h + 34);

      // Clip plot area so exponential blow-up stays inside axes
      cCtx.save();
      cCtx.beginPath();
      cCtx.rect(padL, padT, w, h);
      cCtx.clip();

      // RK4 Prediction Curve (Blue Solid)
      cCtx.beginPath();
      modelTraj.forEach((pt, idx) => {
        const px = padL + (pt.t / 24) * w;
        const py = padT + h - (pt.P / maxP) * h;
        if (idx === 0) cCtx.moveTo(px, py);
        else cCtx.lineTo(px, py);
      });
      cCtx.strokeStyle = '#1a73e8';
      cCtx.lineWidth = 2.8;
      cCtx.stroke();
      cCtx.restore();

      // Noisy Lab Measurements (Red Dots) & RMSE
      let sqErr = 0;
      labData.forEach((pt) => {
        const match = modelTraj.find((m) => Math.abs(m.t - pt.t) < 0.01);
        sqErr += Math.pow((match ? match.P : 0) - pt.P, 2);
        const px = padL + (pt.t / 24) * w;
        const py = padT + h - (pt.P / maxP) * h;
        cCtx.beginPath();
        cCtx.arc(px, py, 4.2, 0, Math.PI * 2);
        cCtx.fillStyle = '#d93025';
        cCtx.fill();
      });

      const rmse = Math.sqrt(sqErr / labData.length);
      rmseBadge.textContent = `Fit Error (RMSE): ${rmse.toFixed(2)}`;
      rmseBadge.className = rmse < 5.0 ? 'badge badge-green' : 'badge badge-amber';

      // Legend
      cCtx.font = '600 13px "Roboto", sans-serif';
      cCtx.textAlign = 'left';
      cCtx.fillStyle = '#1a73e8';
      cCtx.fillText('— RK4 Model Prediction', padL + 10, padT + 14);
      cCtx.fillStyle = '#d93025';
      cCtx.fillText('● Noisy Lab Measurements', padL + 10, padT + 32);
    }

    rafId = requestAnimationFrame(draw);
  }

  syncControls();
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  draw();
}

export function unmount() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const petriHost = container.querySelector('#sec1-s10-petri-panel');
    const solverHost = container.querySelector('#sec1-s10-solver-panel');
    if (petriHost && solverHost) {
      petriHost.innerHTML = '';
      solverHost.innerHTML = '';
    } else {
      container.innerHTML = '';
    }
  }
  container = null;
}
