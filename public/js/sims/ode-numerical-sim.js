let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.75rem;">
      <div class="canvas-wrap">
        <canvas id="num-canvas"></canvas>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.75rem;justify-content:space-between;gap:0.45rem;">
      <div style="display:flex;flex-direction:column;gap:0.3rem;">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">ODE Problem (Analytical Derivatives):</span>
        <select id="num-ode" class="btn" style="width:100%;justify-content:flex-start;">
          <option value="decay" selected>y' = −y  (Exact: e⁻ᵗ, y'' = +y)</option>
          <option value="cos">y' = cos(t)  (Exact: sin(t), y'' = −sin(t))</option>
          <option value="grow">y' = 0.5y  (Exact: e⁰·⁵ᵗ, y'' = 0.25y)</option>
        </select>
      </div>

      <div class="slider-group">
        <div class="slider-label"><span>Step Size h</span><span class="mono" id="num-h-val">0.50</span></div>
        <input type="range" id="num-h" min="0.1" max="1.0" step="0.05" value="0.5" />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.3rem;font-size:0.84rem;">
        <label style="cursor:pointer;"><input type="checkbox" id="chk-exact" checked /> Exact Curve</label>
        <label style="cursor:pointer;color:var(--accent-amber);font-weight:600;"><input type="checkbox" id="chk-euler" checked /> 1st-Order Euler</label>
        <label style="cursor:pointer;color:var(--accent-green);font-weight:600;"><input type="checkbox" id="chk-tay2" checked /> 2nd-Order Taylor (y'')</label>
        <label style="cursor:pointer;color:#7b1fa2;font-weight:600;"><input type="checkbox" id="chk-single" checked /> Single-Pt Taylor @ t₀</label>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.55rem;">
        <div class="card-white" style="padding:0.65rem 0.85rem;border-top:3px solid var(--accent-amber);">
          <div style="font-size:0.82rem;font-weight:700;color:var(--accent-amber);">1st-Order Euler</div>
          <div class="mono" id="num-c1-steps" style="font-size:0.85rem;margin-top:0.15rem;">12 steps • 12 ops</div>
          <div class="mono" id="num-c1-err" style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin-top:0.15rem;">Err: —</div>
        </div>
        <div class="card-white" style="padding:0.65rem 0.85rem;border-top:3px solid var(--accent-green);">
          <div style="font-size:0.82rem;font-weight:700;color:var(--accent-green);">2nd-Order Taylor (y'')</div>
          <div class="mono" id="num-c2-steps" style="font-size:0.85rem;margin-top:0.15rem;">12 steps • 24 ops</div>
          <div class="mono" id="num-c2-err" style="font-size:0.95rem;font-weight:700;color:var(--text-primary);margin-top:0.15rem;">Err: —</div>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#num-canvas');
  const ctx = canvas.getContext('2d');
  const odeSel = container.querySelector('#num-ode');
  const hSl = container.querySelector('#num-h');
  const hVal = container.querySelector('#num-h-val');
  const chkEx = container.querySelector('#chk-exact');
  const chkEu = container.querySelector('#chk-euler');
  const chkT2 = container.querySelector('#chk-tay2');
  const chkSg = container.querySelector('#chk-single');
  const c1Steps = container.querySelector('#num-c1-steps');
  const c1Err = container.querySelector('#num-c1-err');
  const c2Steps = container.querySelector('#num-c2-steps');
  const c2Err = container.querySelector('#num-c2-err');

  // Exact analytical derivatives y'(t, y) and y''(t, y)
  const odes = {
    decay: {
      y0: 1,
      yp: (t, y) => -y,
      ypp: (t, y) => y,
      exact: (t) => Math.exp(-t),
      yRange: [-0.2, 1.2]
    },
    cos: {
      y0: 0,
      yp: (t) => Math.cos(t),
      ypp: (t) => -Math.sin(t),
      exact: (t) => Math.sin(t),
      yRange: [-1.4, 1.4]
    },
    grow: {
      y0: 1,
      yp: (t, y) => 0.5 * y,
      ypp: (t, y) => 0.25 * y,
      exact: (t) => Math.exp(0.5 * t),
      yRange: [0, 22]
    }
  };

  let width = 0, height = 0, dpr = 1;

  function solve() {
    const prob = odes[odeSel.value];
    const h = parseFloat(hSl.value);
    hVal.textContent = h.toFixed(2);
    const Tmax = 6.0;
    const steps = Math.ceil(Tmax / h);

    const euPts = [{ t: 0, y: prob.y0 }];
    const t2Pts = [{ t: 0, y: prob.y0 }];
    let ye = prob.y0, yt = prob.y0;
    let maxEu = 0, maxT2 = 0;

    for (let i = 1; i <= steps; i++) {
      const tPrev = (i - 1) * h;
      const tCur = Math.min(Tmax, i * h);
      const dt = tCur - tPrev;

      ye = ye + dt * prob.yp(tPrev, ye);
      yt = yt + dt * prob.yp(tPrev, yt) + 0.5 * dt * dt * prob.ypp(tPrev, yt);

      euPts.push({ t: tCur, y: ye });
      t2Pts.push({ t: tCur, y: yt });
      maxEu = Math.max(maxEu, Math.abs(ye - prob.exact(tCur)));
      maxT2 = Math.max(maxT2, Math.abs(yt - prob.exact(tCur)));
    }

    c1Steps.textContent = `${steps} steps • ${steps} ops`;
    c1Err.textContent = `Max Err: ${maxEu.toFixed(4)}`;
    c2Steps.textContent = `${steps} steps • ${steps * 2} ops`;
    c2Err.textContent = `Max Err: ${maxT2.toFixed(4)}`;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const padL = 46, padR = 16, padT = 18, padB = 34;
    const w = width - padL - padR, ph = Math.max(60, height - padT - padB);
    const [yMin, yMax] = prob.yRange;
    const toPx = (t, y) => [
      padL + (t / Tmax) * w,
      padT + ph - ((y - yMin) / (yMax - yMin)) * ph
    ];

    ctx.strokeStyle = '#5f6368';
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + w, padT + ph); ctx.stroke();

    ctx.font = '600 13px "Roboto", sans-serif';
    ctx.fillStyle = '#202124';
    ctx.textAlign = 'center';
    ctx.fillText('Time t (0 → 6 s)', padL + w / 2, padT + ph + 26);

    ctx.save();
    ctx.beginPath(); ctx.rect(padL, padT, w, ph); ctx.clip();

    if (chkEx.checked) {
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const t = (i / 100) * Tmax;
        const [px, py] = toPx(t, prob.exact(t));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#202124'; ctx.lineWidth = 2.6; ctx.stroke();
    }

    // Single-point Taylor polynomial expanded from t0 = 0
    if (chkSg.checked) {
      const yp0 = prob.yp(0, prob.y0);
      const ypp0 = prob.ypp(0, prob.y0);
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const dt = (i / 40) * Math.min(Tmax, h * 3);
        const yTay = prob.y0 + yp0 * dt + 0.5 * ypp0 * dt * dt;
        const [px, py] = toPx(dt, yTay);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#7b1fa2'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]); ctx.stroke();
      ctx.restore();
    }

    const drawDots = (pts, color) => {
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const [px, py] = toPx(p.t, p.y);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
      pts.forEach((p) => {
        const [px, py] = toPx(p.t, p.y);
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
      });
    };

    if (chkEu.checked) drawDots(euPts, '#e37400');
    if (chkT2.checked) drawDots(t2Pts, '#188038');
    ctx.restore();
  }

  [odeSel, hSl, chkEx, chkEu, chkT2, chkSg].forEach((el) => el.addEventListener('input', solve));

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width; height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    solve();
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  solve();
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) container.innerHTML = '';
  container = null;
}
