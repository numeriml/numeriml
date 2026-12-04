let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.7rem;justify-content:space-between;gap:0.35rem;">
      <div style="display:flex;justify-content:center;">
        <svg viewBox="0 0 320 75" style="width:100%;max-height:72px;height:auto;" role="img" aria-label="Series RLC Circuit">
          <rect x="20" y="14" width="280" height="48" rx="6" fill="none" stroke="#202124" stroke-width="2" />
          <rect x="65" y="4" width="46" height="20" rx="3" fill="#fef7e0" stroke="#e37400" stroke-width="1.8" />
          <text x="88" y="18" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="700" fill="#e37400">R</text>
          <rect x="145" y="4" width="46" height="20" rx="3" fill="#e8f0fe" stroke="#1a73e8" stroke-width="1.8" />
          <text x="168" y="18" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="700" fill="#1a73e8">L</text>
          <rect x="225" y="4" width="46" height="20" rx="3" fill="#e6f4ea" stroke="#188038" stroke-width="1.8" />
          <text x="248" y="18" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="700" fill="#188038">C</text>
          <text x="160" y="57" text-anchor="middle" font-family="Roboto Mono, monospace" font-size="11" fill="#5f6368" id="rlc-svg-i">I(t) →</text>
        </svg>
      </div>

      <div class="slider-group">
        <div class="slider-label"><span>Initial Voltage V_C(0)</span><span class="mono" id="rlc-vv0">10 V</span></div>
        <input type="range" id="rlc-v0" min="1" max="12" step="1" value="10" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Resistance R</span><span class="mono" id="rlc-vr">0.8 Ω</span></div>
        <input type="range" id="rlc-r" min="0" max="6" step="0.2" value="0.8" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Inductance L</span><span class="mono" id="rlc-vl">1.0 H</span></div>
        <input type="range" id="rlc-l" min="0.5" max="4" step="0.25" value="1" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Capacitance C</span><span class="mono" id="rlc-vc">0.25 F</span></div>
        <input type="range" id="rlc-c" min="0.1" max="1" step="0.05" value="0.25" />
      </div>

      <div class="sim-controls">
        <span class="badge badge-green" id="rlc-regime">Underdamped</span>
        <div style="display:flex;gap:0.35rem;">
          <button type="button" class="btn" id="rlc-play">Pause</button>
          <button type="button" class="btn btn-primary" id="rlc-reset">Restart</button>
        </div>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.7rem;gap:0.4rem;">
      <div class="sim-controls">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">
          <span style="color:var(--accent-primary);">Vc(t) (V)</span> &amp; <span style="color:var(--accent-amber);">I(t) (A)</span>
        </span>
        <span class="mono badge" id="rlc-t">t = 0.00 s</span>
      </div>
      <div class="canvas-wrap">
        <canvas id="rlc-canvas"></canvas>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#rlc-canvas');
  const ctx = canvas.getContext('2d');

  const slV0 = container.querySelector('#rlc-v0');
  const slR = container.querySelector('#rlc-r');
  const slL = container.querySelector('#rlc-l');
  const slC = container.querySelector('#rlc-c');
  const oV0 = container.querySelector('#rlc-vv0');
  const oR = container.querySelector('#rlc-vr');
  const oL = container.querySelector('#rlc-vl');
  const oC = container.querySelector('#rlc-vc');
  const regimeEl = container.querySelector('#rlc-regime');
  const tEl = container.querySelector('#rlc-t');
  const playBtn = container.querySelector('#rlc-play');
  const resetBtn = container.querySelector('#rlc-reset');

  let R = 0.8, L = 1.0, C = 0.25, q = 2.5, I = 0, simT = 0;
  let paused = false;
  let history = [];
  const dt = 0.01;
  let lastTs = performance.now();

  function resetSim() {
    const v0 = parseFloat(slV0.value);
    R = parseFloat(slR.value);
    L = parseFloat(slL.value);
    C = parseFloat(slC.value);
    q = v0 * C;
    I = 0;
    simT = 0;
    history = [{ t: 0, vc: v0, i: 0 }];

    oV0.textContent = `${v0} V`;
    oR.textContent = `${R.toFixed(1)} Ω`;
    oL.textContent = `${L.toFixed(2)} H`;
    oC.textContent = `${C.toFixed(2)} F`;

    const critR = 2 * Math.sqrt(L / C);
    if (R === 0) {
      regimeEl.textContent = 'Undamped';
      regimeEl.className = 'badge';
    } else if (R < critR - 0.1) {
      regimeEl.textContent = 'Underdamped';
      regimeEl.className = 'badge badge-green';
    } else if (Math.abs(R - critR) <= 0.1) {
      regimeEl.textContent = 'Critically Damped';
      regimeEl.className = 'badge badge-amber';
    } else {
      regimeEl.textContent = 'Overdamped';
      regimeEl.className = 'badge badge-red';
    }
  }

  function rk4Step() {
    const f = (pq, pI) => [pI, -(R / L) * pI - pq / (L * C)];
    const [k1q, k1i] = f(q, I);
    const [k2q, k2i] = f(q + 0.5 * dt * k1q, I + 0.5 * dt * k1i);
    const [k3q, k3i] = f(q + 0.5 * dt * k2q, I + 0.5 * dt * k2i);
    const [k4q, k4i] = f(q + dt * k3q, I + dt * k3i);
    q += (dt / 6) * (k1q + 2 * k2q + 2 * k3q + k4q);
    I += (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i);
    simT += dt;
    history.push({ t: simT, vc: q / C, i: I });
    if (history.length > 1000) history.shift();
  }

  [slV0, slR, slL, slC].forEach((el) => el.addEventListener('input', resetSim));
  resetBtn.addEventListener('click', resetSim);
  playBtn.addEventListener('click', () => {
    paused = !paused;
    playBtn.textContent = paused ? 'Play' : 'Pause';
  });

  let width = 0, height = 0, dpr = 1;
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width; height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const elapsed = Math.min(0.04, (now - lastTs) / 1000);
    lastTs = now;
    if (!paused) {
      const subSteps = Math.max(1, Math.round(elapsed / dt));
      for (let s = 0; s < subSteps; s++) rk4Step();
    }
    tEl.textContent = `t = ${simT.toFixed(2)} s`;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width > 0 && height > 0) {
      const padL = 46, padR = 14, padT = 16, padB = 30;
      const pw = width - padL - padR, ph = Math.max(50, height - padT - padB);
      const midY = padT + ph / 2;

      ctx.strokeStyle = '#dadce0';
      ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(padL + pw, midY); ctx.stroke();
      ctx.strokeStyle = '#5f6368';
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.stroke();

      ctx.font = '600 12px "Roboto", sans-serif';
      ctx.fillStyle = '#5f6368';
      ctx.textAlign = 'center';
      ctx.fillText('Time t (s)', padL + pw / 2, padT + ph + 22);

      const tMax = Math.max(10, simT);
      const tMin = Math.max(0, tMax - 10);

      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, pw, ph);
      ctx.clip();

      const drawCurve = (key, scale, color) => {
        ctx.beginPath();
        let started = false;
        for (const pt of history) {
          if (pt.t < tMin) continue;
          const px = padL + ((pt.t - tMin) / 10) * pw;
          const py = midY - (pt[key] / scale) * (ph * 0.44);
          if (!started) { ctx.moveTo(px, py); started = true; }
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      };

      drawCurve('vc', 13, '#1a73e8');
      drawCurve('i', 8, '#e37400');
      ctx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  resetSim();
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  resize();
  rafId = requestAnimationFrame(draw);
}

export function unmount() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) container.innerHTML = '';
  container = null;
}
