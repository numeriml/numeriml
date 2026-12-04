let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.7rem 0.85rem;justify-content:space-between;gap:0.45rem;">
      <div style="display:flex;flex-direction:column;gap:0.35rem;">
        <div class="slider-label">
          <span style="font-weight:700;color:var(--text-primary);">Grid Points N</span>
          <span class="mono badge" id="ft-n-badge" style="font-weight:700;">N = 5</span>
        </div>
        <input type="range" id="ft-n-sl" min="5" max="50" step="1" value="5" />
        <div style="display:flex;gap:0.35rem;">
          <button type="button" class="btn active ft-preset" data-n="5" style="flex:1;padding:0.28rem;">N = 5</button>
          <button type="button" class="btn ft-preset" data-n="10" style="flex:1;padding:0.28rem;">N = 10</button>
          <button type="button" class="btn ft-preset" data-n="25" style="flex:1;padding:0.28rem;">N = 25</button>
          <button type="button" class="btn ft-preset" data-n="50" style="flex:1;padding:0.28rem;">N = 50</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.2rem;flex:1;min-height:95px;">
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;">Matrix Spy-Plot (N × N Tridiagonal Structure)</div>
        <div class="canvas-wrap" style="background:#f8f9fa;">
          <canvas id="ft-spy-canvas"></canvas>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:0.45rem;">
        <div class="card" style="padding:0.45rem;text-align:center;">
          <div style="font-size:0.74rem;color:var(--text-secondary);">Matrix Size</div>
          <div class="mono" id="ft-mat-size" style="font-size:0.95rem;font-weight:700;color:var(--accent-primary);">5×5 (25)</div>
        </div>
        <div class="card" style="padding:0.45rem;text-align:center;background:#fef7e0;border-color:#fdd663;">
          <div style="font-size:0.74rem;color:#b06000;">Max Temp Error</div>
          <div class="mono" id="ft-err" style="font-size:0.95rem;font-weight:700;color:#b06000;">4.30 °C</div>
        </div>
        <div class="card" style="padding:0.45rem;text-align:center;background:var(--bg-tint-red);border-color:#f6aea9;">
          <div style="font-size:0.74rem;color:var(--accent-red);">Dense Solve Cost</div>
          <div class="mono" id="ft-cost" style="font-size:0.95rem;font-weight:700;color:var(--accent-red);">1×</div>
        </div>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.7rem 0.85rem;gap:0.35rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Temperature Profile Along Rod</span>
        <span class="mono" style="font-size:0.78rem;color:var(--text-secondary);">
          <span style="color:#1a73e8;font-weight:700;">— FDM</span> &nbsp; <span style="color:#3c4043;font-weight:700;">-- Exact</span>
        </span>
      </div>
      <div class="canvas-wrap">
        <canvas id="ft-plot-canvas"></canvas>
      </div>
    </div>
  `;

  const nSl = container.querySelector('#ft-n-sl');
  const nBadge = container.querySelector('#ft-n-badge');
  const matSizeEl = container.querySelector('#ft-mat-size');
  const errEl = container.querySelector('#ft-err');
  const costEl = container.querySelector('#ft-cost');
  const spyCanvas = container.querySelector('#ft-spy-canvas');
  const plotCanvas = container.querySelector('#ft-plot-canvas');
  const spyCtx = spyCanvas.getContext('2d');
  const plotCtx = plotCanvas.getContext('2d');

  let N = 5;

  function exactT(x) {
    return 20 + (800 / (Math.PI * Math.PI)) * Math.sin(Math.PI * x);
  }

  function solveFDM(nPts) {
    const h = 1 / (nPts - 1);
    const xs = Array.from({ length: nPts }, (_, i) => i * h);
    const T = new Array(nPts).fill(20);
    const m = nPts - 2;
    if (m <= 0) return { xs, T, maxErr: 0 };

    // Thomas algorithm for tridiagonal system: -T_{i-1} + 2 T_i - T_{i+1} = h^2 * 800 sin(pi x_i)
    const a = new Array(m).fill(-1);
    const b = new Array(m).fill(2);
    const c = new Array(m).fill(-1);
    const d = new Array(m).fill(0);

    for (let i = 0; i < m; i++) {
      const xi = xs[i + 1];
      d[i] = h * h * 800 * Math.sin(Math.PI * xi);
    }
    d[0] += 20;
    d[m - 1] += 20;

    for (let i = 1; i < m; i++) {
      const w = a[i] / b[i - 1];
      b[i] -= w * c[i - 1];
      d[i] -= w * d[i - 1];
    }

    const sol = new Array(m).fill(0);
    sol[m - 1] = d[m - 1] / b[m - 1];
    for (let i = m - 2; i >= 0; i--) {
      sol[i] = (d[i] - c[i] * sol[i + 1]) / b[i];
    }

    for (let i = 0; i < m; i++) T[i + 1] = sol[i];

    let maxErr = 0;
    for (let i = 0; i < nPts; i++) {
      const err = Math.abs(T[i] - exactT(xs[i]));
      if (err > maxErr) maxErr = err;
    }
    return { xs, T, maxErr };
  }

  function drawAll() {
    const { xs, T, maxErr } = solveFDM(N);
    nBadge.textContent = `N = ${N}`;
    matSizeEl.textContent = `${N}×${N} (${(N * N).toLocaleString()})`;
    errEl.textContent = `${maxErr.toFixed(2)} °C`;
    const costMult = Math.pow(N / 5, 3);
    costEl.textContent = `${costMult >= 10 ? Math.round(costMult).toLocaleString() : costMult.toFixed(1)}×`;

    // 1. Spy plot
    const sr = spyCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const sw = sr.width, sh = sr.height;
    spyCanvas.width = Math.floor(sw * dpr); spyCanvas.height = Math.floor(sh * dpr);
    spyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spyCtx.fillStyle = '#f8f9fa';
    spyCtx.fillRect(0, 0, sw, sh);

    if (sw > 0 && sh > 0) {
      const side = Math.min(sw - 16, sh - 16);
      const ox = (sw - side) / 2;
      const oy = (sh - side) / 2;
      spyCtx.fillStyle = '#ffffff';
      spyCtx.fillRect(ox, oy, side, side);
      spyCtx.strokeStyle = '#dadce0';
      spyCtx.strokeRect(ox, oy, side, side);

      const cell = side / N;
      const dotR = Math.max(1.4, Math.min(5, cell * 0.34));
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const isBC = (i === 0 && j === 0) || (i === N - 1 && j === N - 1);
          const isDiag = i > 0 && i < N - 1 && i === j;
          const isOff = i > 0 && i < N - 1 && Math.abs(i - j) === 1;
          if (!isBC && !isDiag && !isOff) continue;

          spyCtx.fillStyle = isBC ? '#188038' : isDiag ? '#d93025' : '#1a73e8';
          spyCtx.beginPath();
          spyCtx.arc(ox + (j + 0.5) * cell, oy + (i + 0.5) * cell, dotR, 0, Math.PI * 2);
          spyCtx.fill();
        }
      }
    }

    // 2. Temperature profile plot
    const pr = plotCanvas.parentElement.getBoundingClientRect();
    const pw = pr.width, ph = pr.height;
    plotCanvas.width = Math.floor(pw * dpr); plotCanvas.height = Math.floor(ph * dpr);
    plotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    plotCtx.fillStyle = '#ffffff';
    plotCtx.fillRect(0, 0, pw, ph);

    if (pw > 0 && ph > 0) {
      const padL = 52, padR = 18, padT = 18, padB = 38;
      const gw = pw - padL - padR, gh = Math.max(60, ph - padT - padB);
      const toPx = (x, temp) => [padL + x * gw, padT + gh - ((temp - 10) / 100) * gh];

      // Grid
      plotCtx.strokeStyle = '#f1f3f4';
      plotCtx.lineWidth = 1;
      [20, 40, 60, 80, 100].forEach((tVal) => {
        const [, gy] = toPx(0, tVal);
        plotCtx.beginPath(); plotCtx.moveTo(padL, gy); plotCtx.lineTo(padL + gw, gy); plotCtx.stroke();
        plotCtx.font = '600 11.5px "Roboto Mono", monospace';
        plotCtx.fillStyle = '#5f6368';
        plotCtx.textAlign = 'right';
        plotCtx.fillText(`${tVal}°`, padL - 6, gy + 4);
      });

      // Axes
      plotCtx.strokeStyle = '#5f6368';
      plotCtx.lineWidth = 1.4;
      plotCtx.beginPath(); plotCtx.moveTo(padL, padT); plotCtx.lineTo(padL, padT + gh); plotCtx.lineTo(padL + gw, padT + gh); plotCtx.stroke();

      plotCtx.font = '600 12px "DM Sans", sans-serif';
      plotCtx.fillStyle = '#5f6368';
      plotCtx.textAlign = 'center';
      plotCtx.fillText('Position x (m)', padL + gw / 2, padT + gh + 28);

      // Exact curve (dashed charcoal)
      plotCtx.save();
      plotCtx.setLineDash([6, 4]);
      plotCtx.strokeStyle = '#3c4043';
      plotCtx.lineWidth = 2.2;
      plotCtx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const x = i / 100;
        const [px, py] = toPx(x, exactT(x));
        if (i === 0) plotCtx.moveTo(px, py); else plotCtx.lineTo(px, py);
      }
      plotCtx.stroke();
      plotCtx.restore();

      // FDM curve (solid blue + nodes)
      plotCtx.strokeStyle = '#1a73e8';
      plotCtx.lineWidth = 2.6;
      plotCtx.beginPath();
      xs.forEach((x, i) => {
        const [px, py] = toPx(x, T[i]);
        if (i === 0) plotCtx.moveTo(px, py); else plotCtx.lineTo(px, py);
      });
      plotCtx.stroke();

      if (N <= 30) {
        xs.forEach((x, i) => {
          const [px, py] = toPx(x, T[i]);
          plotCtx.beginPath();
          plotCtx.arc(px, py, N <= 10 ? 5 : 3.2, 0, Math.PI * 2);
          plotCtx.fillStyle = (i === 0 || i === N - 1) ? '#d93025' : '#1a73e8';
          plotCtx.fill();
          plotCtx.strokeStyle = '#ffffff';
          plotCtx.lineWidth = 1.3;
          plotCtx.stroke();
        });
      }
    }
  }

  function setN(newN) {
    N = newN;
    nSl.value = String(N);
    container.querySelectorAll('.ft-preset').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.n, 10) === N);
    });
    drawAll();
  }

  nSl.addEventListener('input', () => setN(parseInt(nSl.value, 10)));
  container.querySelectorAll('.ft-preset').forEach((btn) => {
    btn.addEventListener('click', () => setN(parseInt(btn.dataset.n, 10)));
  });

  resizeObserver = new ResizeObserver(drawAll);
  resizeObserver.observe(container);
  setN(5);
}

export function unmount() {
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
