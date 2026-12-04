let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const lhs = container.querySelector('#sec3-s02-lhs') || container;
  const rhs = container.querySelector('#sec3-s02-rhs') || container;

  lhs.innerHTML = `
    <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);text-align:center;">
      Concept: Known Point x → Predict Next Point x + h
    </div>
    <div class="canvas-wrap">
      <canvas id="tay-concept-canvas"></canvas>
    </div>
  `;

  rhs.innerHTML = `
    <div class="sim-controls" style="gap:0.35rem;">
      <div style="display:flex;gap:0.3rem;">
        <button type="button" class="btn active tay-fn" data-fn="sin">sin(x)</button>
        <button type="button" class="btn tay-fn" data-fn="exp">e^x</button>
        <button type="button" class="btn tay-fn" data-fn="cos">cos(x)</button>
        <button type="button" class="btn tay-fn" data-fn="poly">x³ − 2x</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
      <div class="slider-group">
        <div class="slider-label"><span>Expansion Order</span><span class="mono" id="tay-ord-val">Order 1</span></div>
        <input type="range" id="tay-ord" min="0" max="7" step="1" value="1" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Probe Step h</span><span class="mono" id="tay-h-val">1.50</span></div>
        <input type="range" id="tay-h" min="-3" max="3" step="0.1" value="1.5" />
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.4rem;">
      <div class="card-white" style="padding:0.3rem 0.5rem;text-align:center;">
        <div style="font-size:0.75rem;color:var(--text-secondary);">True f(h)</div>
        <div class="mono" id="tay-true" style="font-weight:700;color:var(--accent-primary);">—</div>
      </div>
      <div class="card-white" style="padding:0.3rem 0.5rem;text-align:center;">
        <div style="font-size:0.75rem;color:var(--text-secondary);">Taylor P_n(h)</div>
        <div class="mono" id="tay-approx" style="font-weight:700;color:var(--accent-red);">—</div>
      </div>
      <div class="card-white" style="padding:0.3rem 0.5rem;text-align:center;">
        <div style="font-size:0.75rem;color:var(--text-secondary);">Abs Error</div>
        <div class="mono" id="tay-err" style="font-weight:700;color:var(--accent-amber);">—</div>
      </div>
    </div>
    <div class="canvas-wrap" style="min-height:110px;">
      <canvas id="tay-plot-canvas"></canvas>
    </div>
  `;

  const cCanvas = lhs.querySelector('#tay-concept-canvas');
  const pCanvas = rhs.querySelector('#tay-plot-canvas');
  const cCtx = cCanvas.getContext('2d');
  const pCtx = pCanvas.getContext('2d');

  const ordSl = rhs.querySelector('#tay-ord');
  const hSl = rhs.querySelector('#tay-h');
  const ordVal = rhs.querySelector('#tay-ord-val');
  const hVal = rhs.querySelector('#tay-h-val');
  const outTrue = rhs.querySelector('#tay-true');
  const outApprox = rhs.querySelector('#tay-approx');
  const outErr = rhs.querySelector('#tay-err');

  const fns = {
    sin: {
      f: (x) => Math.sin(x),
      derivs0: [0, 1, 0, -1, 0, 1, 0, -1]
    },
    exp: {
      f: (x) => Math.exp(x),
      derivs0: [1, 1, 1, 1, 1, 1, 1, 1]
    },
    cos: {
      f: (x) => Math.cos(x),
      derivs0: [1, 0, -1, 0, 1, 0, -1, 0]
    },
    poly: {
      f: (x) => x * x * x - 2 * x,
      derivs0: [0, -2, 0, 6, 0, 0, 0, 0]
    }
  };

  let curFn = 'sin';
  let order = 1;
  let probeH = 1.5;

  function evalTaylor(fnKey, x, n) {
    const d = fns[fnKey].derivs0;
    let sum = 0, fact = 1, pow = 1;
    for (let k = 0; k <= n; k++) {
      if (k > 0) { fact *= k; pow *= x; }
      sum += (d[k] / fact) * pow;
    }
    return sum;
  }

  function drawConcept() {
    const rect = cCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    cCanvas.width = Math.floor(w * dpr);
    cCanvas.height = Math.floor(h * dpr);
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cCtx.fillStyle = '#ffffff';
    cCtx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const padL = 44, padR = 24, padT = 22, padB = 38;
    const pw = w - padL - padR, ph = h - padT - padB;

    cCtx.strokeStyle = '#5f6368';
    cCtx.lineWidth = 1.5;
    cCtx.beginPath(); cCtx.moveTo(padL, padT); cCtx.lineTo(padL, padT + ph); cCtx.lineTo(padL + pw, padT + ph); cCtx.stroke();

    const f = (u) => 0.25 + 0.52 * Math.sin(u * 2.1 + 0.3);
    cCtx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const px = padL + u * pw;
      const py = padT + ph - f(u) * ph;
      if (i === 0) cCtx.moveTo(px, py); else cCtx.lineTo(px, py);
    }
    cCtx.strokeStyle = '#1a73e8';
    cCtx.lineWidth = 3;
    cCtx.stroke();

    const ux = 0.32, uh = 0.68;
    const x1 = padL + ux * pw, y1 = padT + ph - f(ux) * ph;
    const x2 = padL + uh * pw, y2 = padT + ph - f(uh) * ph;

    // Dashed verticals + h bracket
    cCtx.save();
    cCtx.strokeStyle = '#9aa0a6';
    cCtx.setLineDash([5, 4]);
    cCtx.beginPath(); cCtx.moveTo(x1, y1); cCtx.lineTo(x1, padT + ph); cCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(x2, y2); cCtx.lineTo(x2, padT + ph); cCtx.stroke();
    cCtx.restore();

    // Tangent line from x
    const slope = (f(ux + 0.01) - f(ux - 0.01)) / 0.02;
    const yTan = padT + ph - (f(ux) + slope * (uh - ux)) * ph;
    cCtx.strokeStyle = '#e37400';
    cCtx.lineWidth = 2.2;
    cCtx.beginPath(); cCtx.moveTo(x1, y1); cCtx.lineTo(x2, yTan); cCtx.stroke();

    // Dots
    cCtx.beginPath(); cCtx.arc(x1, y1, 6, 0, Math.PI * 2); cCtx.fillStyle = '#1a73e8'; cCtx.fill();
    cCtx.beginPath(); cCtx.arc(x2, y2, 6, 0, Math.PI * 2); cCtx.fillStyle = '#188038'; cCtx.fill();

    cCtx.font = '700 14px "DM Sans", sans-serif';
    cCtx.fillStyle = '#202124'; cCtx.textAlign = 'center';
    cCtx.fillText('x', x1, padT + ph + 18);
    cCtx.fillText('x + h', x2, padT + ph + 18);
    cCtx.fillStyle = '#e37400';
    cCtx.fillText('← step h →', (x1 + x2) / 2, padT + ph + 32);
    cCtx.fillStyle = '#188038';
    cCtx.fillText('Where is f going?', x2 - 12, y2 - 12);
  }

  function drawPlot() {
    const trueVal = fns[curFn].f(probeH);
    const approxVal = evalTaylor(curFn, probeH, order);
    const errVal = Math.abs(trueVal - approxVal);

    outTrue.textContent = trueVal.toFixed(3);
    outApprox.textContent = approxVal.toFixed(3);
    outErr.textContent = errVal.toFixed(3);

    const rect = pCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    pCanvas.width = Math.floor(w * dpr);
    pCanvas.height = Math.floor(h * dpr);
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const padL = 42, padR = 14, padT = 14, padB = 26;
    const pw = w - padL - padR, ph = Math.max(50, h - padT - padB);
    const toPx = (x, y) => [
      padL + ((x - (-4)) / 8) * pw,
      padT + ph - ((Math.max(-4, Math.min(4, y)) - (-4)) / 8) * ph
    ];

    const [, yZero] = toPx(0, 0);
    const [xZero] = toPx(0, 0);
    pCtx.strokeStyle = '#dadce0';
    pCtx.beginPath(); pCtx.moveTo(padL, yZero); pCtx.lineTo(padL + pw, yZero); pCtx.stroke();
    pCtx.beginPath(); pCtx.moveTo(xZero, padT); pCtx.lineTo(xZero, padT + ph); pCtx.stroke();

    pCtx.save();
    pCtx.beginPath(); pCtx.rect(padL, padT, pw, ph); pCtx.clip();

    // True curve (solid blue)
    pCtx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const x = -4 + (i / 100) * 8;
      const [px, py] = toPx(x, fns[curFn].f(x));
      if (i === 0) pCtx.moveTo(px, py); else pCtx.lineTo(px, py);
    }
    pCtx.strokeStyle = '#1a73e8';
    pCtx.lineWidth = 2.8;
    pCtx.stroke();

    // Taylor curve (dashed red)
    pCtx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const x = -4 + (i / 100) * 8;
      const [px, py] = toPx(x, evalTaylor(curFn, x, order));
      if (i === 0) pCtx.moveTo(px, py); else pCtx.lineTo(px, py);
    }
    pCtx.strokeStyle = '#d93025';
    pCtx.lineWidth = 2.4;
    pCtx.setLineDash([6, 4]);
    pCtx.stroke();
    pCtx.setLineDash([]);

    // Probe markers
    const [hx, hyT] = toPx(probeH, trueVal);
    const [, hyA] = toPx(probeH, approxVal);
    pCtx.beginPath(); pCtx.arc(hx, hyT, 5, 0, Math.PI * 2); pCtx.fillStyle = '#1a73e8'; pCtx.fill();
    pCtx.beginPath(); pCtx.arc(hx, hyA, 5, 0, Math.PI * 2); pCtx.fillStyle = '#d93025'; pCtx.fill();

    pCtx.restore();
  }

  function sync() {
    order = parseInt(ordSl.value, 10);
    probeH = parseFloat(hSl.value);
    ordVal.textContent = `Order ${order}`;
    hVal.textContent = probeH.toFixed(2);
    drawPlot();
  }

  rhs.querySelectorAll('.tay-fn').forEach((btn) => {
    btn.addEventListener('click', () => {
      rhs.querySelectorAll('.tay-fn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      curFn = btn.dataset.fn;
      drawPlot();
    });
  });

  ordSl.addEventListener('input', sync);
  hSl.addEventListener('input', sync);

  function onResize() { drawConcept(); drawPlot(); }
  resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);
  sync();
  drawConcept();
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const l = container.querySelector('#sec3-s02-lhs');
    const r = container.querySelector('#sec3-s02-rhs');
    if (l) l.innerHTML = '';
    if (r) r.innerHTML = '';
  }
  container = null;
}
