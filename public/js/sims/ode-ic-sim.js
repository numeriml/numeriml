let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const lhs = container.querySelector('#sec3-s05-lhs') || container;
  const rhs = container.querySelector('#sec3-s05-rhs') || container;

  lhs.innerHTML = `
    <ul class="keynote-list" id="sec3-s05-bullets" style="line-height: 1.7; display: flex; flex-direction: column; gap: 1.15rem;">
      <li>Integrating $\\frac{dy}{dt} = 1$ gave $y(t) = t + C$—an <strong>infinite family</strong> of parallel curves!</li>
      <li>Without knowing <strong>where we start</strong> ($y(0) = y_0$), the ODE has infinitely many valid answers.</li>
      <li><strong>Golden Rule:</strong> An ODE produces a <strong>unique physical solution ONLY when paired with an Initial Condition</strong>.</li>
    </ul>

    <div style="display:flex;flex-direction:column;gap:0.55rem;padding-top:0.5rem;border-top:1px solid var(--border-color);">
      <div style="display:flex;gap:0.4rem;">
        <button type="button" class="btn active ic-ode" data-ode="line">dy/dt = 1 (Lines)</button>
        <button type="button" class="btn ic-ode" data-ode="decay">dy/dt = −0.5y (Decay)</button>
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Initial Condition y(0) = C</span><span class="mono" id="ic-val">1.0</span></div>
        <input type="range" id="ic-sl" min="-3" max="5" step="0.5" value="1" />
      </div>
    </div>
  `;

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(lhs, {
      delimiters: [{ left: '$', right: '$', display: false }],
      throwOnError: false
    });
  }

  rhs.innerHTML = `
    <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);text-align:center;">Solution Family vs. Unique Pinned Curve</div>
    <div class="canvas-wrap">
      <canvas id="ic-canvas"></canvas>
    </div>
  `;

  const canvas = rhs.querySelector('#ic-canvas');
  const ctx = canvas.getContext('2d');
  const sl = lhs.querySelector('#ic-sl');
  const valEl = lhs.querySelector('#ic-val');

  let odeType = 'line';
  let y0 = 1.0;
  let width = 0, height = 0, dpr = 1;

  function evalSol(t, c) {
    return odeType === 'line' ? t + c : c * Math.exp(-0.5 * t);
  }

  function draw() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const padL = 46, padR = 16, padT = 16, padB = 34;
    const w = width - padL - padR, h = Math.max(60, height - padT - padB);
    const toPx = (t, y) => [
      padL + (t / 6) * w,
      padT + h - ((y - (-4)) / 12) * h
    ];

    // Axes
    const [, yZero] = toPx(0, 0);
    ctx.strokeStyle = '#dadce0';
    ctx.beginPath(); ctx.moveTo(padL, yZero); ctx.lineTo(padL + w, yZero); ctx.stroke();
    ctx.strokeStyle = '#5f6368';
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + h); ctx.stroke();

    ctx.font = '600 13px "Roboto", sans-serif';
    ctx.fillStyle = '#202124';
    ctx.textAlign = 'center';
    ctx.fillText('Time t', padL + w / 2, padT + h + 26);

    ctx.save();
    ctx.beginPath(); ctx.rect(padL, padT, w, h); ctx.clip();

    // Background family curves
    [-3, -2, -1, 0, 1, 2, 3, 4, 5].forEach((c) => {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = (i / 60) * 6;
        const [px, py] = toPx(t, evalSol(t, c));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#dadce0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Selected highlighted blue curve
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * 6;
      const [px, py] = toPx(t, evalSol(t, y0));
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#1a73e8';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Glowing Red Initial Condition Pin at (0, y0)
    const [ix, iy] = toPx(0, y0);
    ctx.beginPath(); ctx.arc(ix + 3, iy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#d93025'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();

    ctx.font = '700 14px "Roboto Mono", monospace';
    ctx.fillStyle = '#d93025';
    ctx.textAlign = 'left';
    ctx.fillText(`IC (0, ${y0.toFixed(1)})`, ix + 14, iy + 4);
    ctx.restore();
  }

  sl.addEventListener('input', () => {
    y0 = parseFloat(sl.value);
    valEl.textContent = y0.toFixed(1);
    draw();
  });

  lhs.querySelectorAll('.ic-ode').forEach((btn) => {
    btn.addEventListener('click', () => {
      lhs.querySelectorAll('.ic-ode').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      odeType = btn.dataset.ode;
      draw();
    });
  });

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width; height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  resize();
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const l = container.querySelector('#sec3-s05-lhs');
    const r = container.querySelector('#sec3-s05-rhs');
    if (l) l.innerHTML = '';
    if (r) r.innerHTML = '';
  }
  container = null;
}
