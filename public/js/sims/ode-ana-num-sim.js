let timerId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const anaHost = container.querySelector('#sec3-s04-ana') || container;
  const numHost = container.querySelector('#sec3-s04-num') || container;

  anaHost.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span class="badge">Analytical Solution: Integration</span>
      <span class="mono badge" id="ana-readout" style="background:#ffffff;border:1px solid var(--border-color);">t = 2.40 → y = 2.40</span>
    </div>
    <div class="eq-stage" style="background:#ffffff;padding:0.3rem 0.6rem;">
      $$\\frac{dy}{dt} = 1 \\;\\xrightarrow{\\text{Integrate}}\\; y(t) = t + C$$
    </div>
    <div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:0.65rem;">
      <div class="slider-group">
        <div class="slider-label"><span>Probe Time t</span><span class="mono" id="ana-t-val">2.40</span></div>
        <input type="range" id="ana-t-sl" min="0" max="5" step="0.1" value="2.4" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Constant C</span><span class="mono" id="ana-c-val">0</span></div>
        <input type="range" id="ana-c-sl" min="-1" max="2" step="1" value="0" />
      </div>
    </div>
    <div class="canvas-wrap" style="min-height:140px;">
      <canvas id="ana-canvas"></canvas>
    </div>
  `;

  numHost.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span class="badge badge-green">Numerical Solution: Stepping Forward</span>
      <div style="display:flex;gap:0.3rem;">
        <button type="button" class="btn btn-primary" id="num-next">Next Step (tₙ→tₙ₊₁)</button>
        <button type="button" class="btn" id="num-auto">Auto Play</button>
        <button type="button" class="btn" id="num-reset">Reset</button>
      </div>
    </div>
    <div class="eq-stage" style="border-left-color:var(--accent-green);background:#ffffff;padding:0.25rem 0.6rem;font-size:0.9em;">
      $$\\frac{dy}{dt} \\approx \\frac{\\Delta y}{\\Delta t} \\implies \\Delta y \\approx f(t,y)\\,\\Delta t \\implies y_{n+1} = y_n + \\Delta y$$
    </div>
    <div style="font-size:0.84rem;color:var(--text-secondary);">
      Use known values to compute the next one by one: $t_1$, then $t_2$, $t_3$, and so on.
    </div>
    <div style="display:grid;grid-template-columns:1fr 0.85fr;gap:0.5rem;align-items:stretch;flex:1;min-height:0;">
      <div style="display:flex;flex-direction:column;gap:0.35rem;min-height:0;">
        <div class="card mono" id="num-arith" style="padding:0.4rem 0.6rem;font-size:0.82rem;background:var(--bg-tint-green);border-color:#a8dab5;color:var(--text-primary);">
          Step 0: Start at t₀ = 0, y₀ = 0
        </div>
        <div class="canvas-wrap" style="min-height:110px;">
          <canvas id="num-step-canvas"></canvas>
        </div>
      </div>
      <div class="card" style="padding:0.45rem;overflow-y:auto;font-size:0.82rem;">
        <table style="width:100%;border-collapse:collapse;text-align:center;" class="mono">
          <thead><tr style="border-bottom:1px solid var(--border-color);color:var(--text-secondary);"><th>n</th><th>tₙ</th><th>yₙ</th></tr></thead>
          <tbody id="num-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(container, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      throwOnError: false
    });
  }

  const anaCanvas = anaHost.querySelector('#ana-canvas');
  const aCtx = anaCanvas.getContext('2d');
  const slT = anaHost.querySelector('#ana-t-sl');
  const slC = anaHost.querySelector('#ana-c-sl');
  const vT = anaHost.querySelector('#ana-t-val');
  const vC = anaHost.querySelector('#ana-c-val');
  const anaRead = anaHost.querySelector('#ana-readout');

  const numCanvas = numHost.querySelector('#num-step-canvas');
  const nCtx = numCanvas.getContext('2d');
  const arithBox = numHost.querySelector('#num-arith');
  const tbody = numHost.querySelector('#num-tbody');

  let probeT = 2.4, constC = 0;
  let numStep = 0;
  let autoPlay = false;

  function drawAna() {
    const rect = anaCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    anaCanvas.width = Math.floor(w * dpr); anaCanvas.height = Math.floor(h * dpr);
    aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    aCtx.fillStyle = '#ffffff'; aCtx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const padL = 42, padR = 16, padT = 14, padB = 30;
    const pw = w - padL - padR, ph = Math.max(50, h - padT - padB);
    const toPx = (t, y) => [padL + (t / 5) * pw, padT + ph - ((y - (-1)) / 8) * ph];

    const [, y0] = toPx(0, 0);
    aCtx.strokeStyle = '#dadce0';
    aCtx.beginPath(); aCtx.moveTo(padL, y0); aCtx.lineTo(padL + pw, y0); aCtx.stroke();
    aCtx.strokeStyle = '#5f6368';
    aCtx.beginPath(); aCtx.moveTo(padL, padT); aCtx.lineTo(padL, padT + ph); aCtx.stroke();

    const [x1, y1] = toPx(0, constC);
    const [x2, y2] = toPx(5, 5 + constC);
    aCtx.strokeStyle = '#1a73e8'; aCtx.lineWidth = 3.2;
    aCtx.beginPath(); aCtx.moveTo(x1, y1); aCtx.lineTo(x2, y2); aCtx.stroke();

    const yVal = probeT + constC;
    const [px, py] = toPx(probeT, yVal);
    aCtx.save(); aCtx.strokeStyle = '#9aa0a6'; aCtx.setLineDash([4, 4]);
    aCtx.beginPath(); aCtx.moveTo(px, py); aCtx.lineTo(px, padT + ph); aCtx.stroke();
    aCtx.restore();

    aCtx.beginPath(); aCtx.arc(px, py, 7, 0, Math.PI * 2);
    aCtx.fillStyle = '#1a73e8'; aCtx.fill();
    aCtx.strokeStyle = '#ffffff'; aCtx.lineWidth = 2; aCtx.stroke();

    aCtx.font = '600 13px "Roboto", sans-serif'; aCtx.fillStyle = '#202124'; aCtx.textAlign = 'center';
    aCtx.fillText('Time t (0 → 5)', padL + pw / 2, padT + ph + 22);
  }

  function drawNum() {
    // Update table & arithmetic box
    tbody.innerHTML = '';
    for (let i = 0; i <= numStep; i++) {
      tbody.innerHTML += `<tr style="border-bottom:1px solid #f1f3f4;"><td>${i}</td><td>${i}</td><td><strong>${i}</strong></td></tr>`;
    }
    if (numStep === 0) {
      arithBox.textContent = 'Step 0: Start at t₀ = 0, y₀ = 0';
    } else {
      arithBox.textContent = `Step ${numStep}: y_${numStep} = y_${numStep - 1} + (1)(1) = ${numStep - 1} + 1 = ${numStep}`;
    }

    const rect = numCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    numCanvas.width = Math.floor(w * dpr); numCanvas.height = Math.floor(h * dpr);
    nCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    nCtx.fillStyle = '#ffffff'; nCtx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const padL = 36, padR = 14, padT = 14, padB = 28;
    const pw = w - padL - padR, ph = Math.max(40, h - padT - padB);
    const toPx = (t, y) => [padL + (t / 5) * pw, padT + ph - (y / 5.5) * ph];

    nCtx.strokeStyle = '#5f6368';
    nCtx.beginPath(); nCtx.moveTo(padL, padT); nCtx.lineTo(padL, padT + ph); nCtx.lineTo(padL + pw, padT + ph); nCtx.stroke();

    for (let i = 0; i < numStep; i++) {
      const [x1, y1] = toPx(i, i);
      const [x2, y2] = toPx(i + 1, i + 1);
      // Horizontal dt bracket + vertical dy rise
      nCtx.strokeStyle = '#e37400'; nCtx.lineWidth = 1.6;
      nCtx.beginPath(); nCtx.moveTo(x1, y1); nCtx.lineTo(x2, y1); nCtx.lineTo(x2, y2); nCtx.stroke();
      // Connecting segment
      nCtx.strokeStyle = '#188038'; nCtx.lineWidth = 2.4;
      nCtx.beginPath(); nCtx.moveTo(x1, y1); nCtx.lineTo(x2, y2); nCtx.stroke();
    }

    for (let i = 0; i <= numStep; i++) {
      const [px, py] = toPx(i, i);
      nCtx.beginPath(); nCtx.arc(px, py, 5.5, 0, Math.PI * 2);
      nCtx.fillStyle = i === numStep ? '#d93025' : '#188038';
      nCtx.fill();
    }

    nCtx.font = '600 12px "Roboto", sans-serif'; nCtx.fillStyle = '#202124'; nCtx.textAlign = 'center';
    nCtx.fillText('Discrete Steps tₙ (Δt = 1)', padL + pw / 2, padT + ph + 20);
  }

  function syncAna() {
    probeT = parseFloat(slT.value);
    constC = parseInt(slC.value, 10);
    vT.textContent = probeT.toFixed(2);
    vC.textContent = String(constC);
    const y = probeT + constC;
    anaRead.textContent = `t = ${probeT.toFixed(2)} → y = ${y.toFixed(2)}`;
    drawAna();
  }

  slT.addEventListener('input', syncAna);
  slC.addEventListener('input', syncAna);

  numHost.querySelector('#num-next').addEventListener('click', () => {
    if (numStep < 5) numStep++;
    drawNum();
  });
  numHost.querySelector('#num-reset').addEventListener('click', () => {
    numStep = 0; autoPlay = false;
    numHost.querySelector('#num-auto').textContent = 'Auto Play';
    drawNum();
  });
  numHost.querySelector('#num-auto').addEventListener('click', (e) => {
    autoPlay = !autoPlay;
    e.target.textContent = autoPlay ? 'Pause' : 'Auto Play';
  });

  timerId = setInterval(() => {
    if (autoPlay) {
      numStep = numStep < 5 ? numStep + 1 : 0;
      drawNum();
    }
  }, 900);

  resizeObserver = new ResizeObserver(() => { drawAna(); drawNum(); });
  resizeObserver.observe(container);
  syncAna();
  drawNum();
}

export function unmount() {
  if (timerId) clearInterval(timerId);
  timerId = null;
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const a = container.querySelector('#sec3-s04-ana');
    const n = container.querySelector('#sec3-s04-num');
    if (a) a.innerHTML = '';
    if (n) n.innerHTML = '';
  }
  container = null;
}
