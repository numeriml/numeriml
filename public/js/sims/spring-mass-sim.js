let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.62rem 0.75rem;justify-content:space-between;gap:0.28rem;">
      <div class="slider-group" style="gap:0.12rem;">
        <div class="slider-label"><span>Initial Displacement x(0)</span><span class="mono" id="sm-vx0">1.5 m</span></div>
        <input type="range" id="sm-x0" min="-2" max="2" step="0.1" value="1.5" />
        <div style="font-size:0.78em;color:var(--text-secondary);line-height:1.25;">How far you pull/compress the mass before release</div>
      </div>
      <div class="slider-group" style="gap:0.12rem;">
        <div class="slider-label"><span>Initial Velocity v(0)</span><span class="mono" id="sm-vv0">0.0 m/s</span></div>
        <input type="range" id="sm-v0" min="-3" max="3" step="0.2" value="0" />
        <div style="font-size:0.78em;color:var(--text-secondary);line-height:1.25;">Starting push or kick speed at t = 0</div>
      </div>
      <div class="slider-group" style="gap:0.12rem;">
        <div class="slider-label"><span>Mass m</span><span class="mono" id="sm-vm">1.0 kg</span></div>
        <input type="range" id="sm-m" min="0.5" max="5" step="0.5" value="1" />
        <div style="font-size:0.78em;color:var(--text-secondary);line-height:1.25;">Inertia — heavier mass oscillates more slowly</div>
      </div>
      <div class="slider-group" style="gap:0.12rem;">
        <div class="slider-label"><span>Spring Stiffness k</span><span class="mono" id="sm-vk">4.0 N/m</span></div>
        <input type="range" id="sm-k" min="1" max="20" step="0.5" value="4" />
        <div style="font-size:0.78em;color:var(--text-secondary);line-height:1.25;">Restoring force — stiffer spring snaps back faster</div>
      </div>
      <div class="slider-group" style="gap:0.12rem;">
        <div class="slider-label"><span>Damping c (Dashpot)</span><span class="mono" id="sm-vc">0.4 N·s/m</span></div>
        <input type="range" id="sm-c" min="0" max="6" step="0.1" value="0.4" />
        <div style="font-size:0.78em;color:var(--text-secondary);line-height:1.25;">Friction/shock absorber — drains energy over time</div>
      </div>

      <div class="sim-controls" style="flex-wrap:wrap;gap:0.35rem;padding-top:0.2rem;">
        <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
          <span class="mono badge" id="sm-regime" style="font-weight:700;">Underdamped</span>
          <span class="mono badge" id="sm-omega">ω₀ = 2.00 • c_crit = 4.0</span>
        </div>
        <div style="display:flex;gap:0.35rem;">
          <button type="button" class="btn" id="sm-play">Pause</button>
          <button type="button" class="btn btn-primary" id="sm-reset">Restart</button>
        </div>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.7rem;gap:0.45rem;">
      <div class="sim-controls">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Damped Oscillator &amp; Displacement x(t)</span>
        <span class="mono badge" id="sm-t">t = 0.00 s</span>
      </div>
      <div class="canvas-wrap" style="flex:0.55;min-height:80px;background:#f8f9fa;">
        <canvas id="sm-spring-canvas"></canvas>
      </div>
      <div class="canvas-wrap" style="flex:1;min-height:95px;">
        <canvas id="sm-wave-canvas"></canvas>
      </div>
    </div>
  `;

  const sCanvas = container.querySelector('#sm-spring-canvas');
  const wCanvas = container.querySelector('#sm-wave-canvas');
  const sCtx = sCanvas.getContext('2d');
  const wCtx = wCanvas.getContext('2d');

  const slX0 = container.querySelector('#sm-x0');
  const slV0 = container.querySelector('#sm-v0');
  const slM = container.querySelector('#sm-m');
  const slK = container.querySelector('#sm-k');
  const slC = container.querySelector('#sm-c');
  const vX0 = container.querySelector('#sm-vx0');
  const vV0 = container.querySelector('#sm-vv0');
  const vM = container.querySelector('#sm-vm');
  const vK = container.querySelector('#sm-vk');
  const vC = container.querySelector('#sm-vc');
  const regimeEl = container.querySelector('#sm-regime');
  const omegaEl = container.querySelector('#sm-omega');
  const tEl = container.querySelector('#sm-t');
  const playBtn = container.querySelector('#sm-play');
  const resetBtn = container.querySelector('#sm-reset');

  let m = 1.0, k = 4.0, c = 0.4, x = 1.5, v = 0.0, simT = 0;
  let paused = false;
  let history = [{ t: 0, x: 1.5 }];
  const dt = 0.01;
  let lastTs = performance.now();

  function updateRegimeBadge() {
    const cCrit = 2 * Math.sqrt(k * m);
    const w0 = Math.sqrt(k / m);
    omegaEl.textContent = `ω₀=${w0.toFixed(2)} • c_crit=${cCrit.toFixed(2)}`;

    if (c === 0) {
      regimeEl.textContent = 'Undamped';
      regimeEl.style.background = '#e8f0fe';
      regimeEl.style.color = '#1a73e8';
    } else if (Math.abs(c - cCrit) < 0.15) {
      regimeEl.textContent = 'Critically Damped';
      regimeEl.style.background = '#e6f4ea';
      regimeEl.style.color = '#188038';
    } else if (c < cCrit) {
      regimeEl.textContent = 'Underdamped';
      regimeEl.style.background = '#fef7e0';
      regimeEl.style.color = '#b06000';
    } else {
      regimeEl.textContent = 'Overdamped';
      regimeEl.style.background = '#fce8e6';
      regimeEl.style.color = '#c5221f';
    }
  }

  function resetSim() {
    x = parseFloat(slX0.value);
    v = parseFloat(slV0.value);
    m = parseFloat(slM.value);
    k = parseFloat(slK.value);
    c = parseFloat(slC.value);
    simT = 0;
    history = [{ t: 0, x }];

    vX0.textContent = `${x.toFixed(1)} m`;
    vV0.textContent = `${v.toFixed(1)} m/s`;
    vM.textContent = `${m.toFixed(1)} kg`;
    vK.textContent = `${k.toFixed(1)} N/m`;
    vC.textContent = `${c.toFixed(1)} N·s/m`;
    updateRegimeBadge();
  }

  function rk4Step() {
    // dx/dt = v, dv/dt = -(c*v + k*x) / m
    const f = (px, pv) => [pv, -(c * pv + k * px) / m];
    const [k1x, k1v] = f(x, v);
    const [k2x, k2v] = f(x + 0.5 * dt * k1x, v + 0.5 * dt * k1v);
    const [k3x, k3v] = f(x + 0.5 * dt * k2x, v + 0.5 * dt * k2v);
    const [k4x, k4v] = f(x + dt * k3x, v + dt * k3v);
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    simT += dt;
    history.push({ t: simT, x });
    if (history.length > 1000) history.shift();
  }

  [slX0, slV0, slM, slK, slC].forEach((el) => el.addEventListener('input', resetSim));
  resetBtn.addEventListener('click', resetSim);
  playBtn.addEventListener('click', () => {
    paused = !paused;
    playBtn.textContent = paused ? 'Play' : 'Pause';
  });

  let sw = 0, sh = 0, ww = 0, wh = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const sr = sCanvas.parentElement.getBoundingClientRect();
    sw = sr.width; sh = sr.height;
    sCanvas.width = Math.floor(sw * dpr); sCanvas.height = Math.floor(sh * dpr);
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const wr = wCanvas.parentElement.getBoundingClientRect();
    ww = wr.width; wh = wr.height;
    wCanvas.width = Math.floor(ww * dpr); wCanvas.height = Math.floor(wh * dpr);
    wCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const elapsed = Math.min(0.04, (now - lastTs) / 1000);
    lastTs = now;
    if (!paused) {
      const subSteps = Math.max(1, Math.round(elapsed / dt));
      for (let i = 0; i < subSteps; i++) rk4Step();
    }
    tEl.textContent = `t = ${simT.toFixed(2)} s`;

    // 1. Spring + Dashpot + Mass Visual
    sCtx.fillStyle = '#f8f9fa';
    sCtx.fillRect(0, 0, sw, sh);
    if (sw > 0 && sh > 0) {
      const cy = sh / 2;
      const wallX = 24;
      const eqX = sw * 0.62;
      const clampedX = Math.max(-2.3, Math.min(2.3, x));
      const ampPx = Math.max(14, (eqX - wallX - 64) / 6.9);
      const massX = eqX + clampedX * ampPx;
      const massLeft = massX - 24;

      // Wall
      sCtx.fillStyle = '#5f6368';
      sCtx.fillRect(wallX - 8, cy - 36, 8, 72);

      // Equilibrium dashed line
      sCtx.save();
      sCtx.strokeStyle = '#bdc1c6';
      sCtx.setLineDash([4, 4]);
      sCtx.beginPath(); sCtx.moveTo(eqX, 8); sCtx.lineTo(eqX, sh - 8); sCtx.stroke();
      sCtx.restore();

      // Top Branch: Zig-zag Coil Spring (k)
      const springY = cy - 14;
      sCtx.strokeStyle = '#202124';
      sCtx.lineWidth = 2.1;
      sCtx.beginPath();
      sCtx.moveTo(wallX, springY);
      const coils = 10;
      for (let i = 1; i <= coils; i++) {
        const cx = wallX + (i / (coils + 1)) * (massLeft - wallX);
        const oy = i % 2 === 0 ? -9 : 9;
        sCtx.lineTo(cx, springY + oy);
      }
      sCtx.lineTo(massLeft, springY);
      sCtx.stroke();

      // Bottom Branch: Dashpot / Damper Cylinder (c)
      const dampY = cy + 16;
      const cylStart = wallX + 14;
      const cylLen = 4.6 * ampPx + 16;
      const pistonX = cylStart + 8 + (clampedX + 2.3) * ampPx;
      sCtx.strokeStyle = c > 0 ? '#e37400' : '#9aa0a6';
      sCtx.lineWidth = 2;
      // Rod from wall to cylinder
      sCtx.beginPath();
      sCtx.moveTo(wallX, dampY);
      sCtx.lineTo(cylStart, dampY);
      sCtx.stroke();
      // Open-right cylinder housing
      sCtx.fillStyle = c > 0 ? 'rgba(227, 116, 0, 0.14)' : 'rgba(154, 160, 166, 0.1)';
      sCtx.fillRect(cylStart, dampY - 8, cylLen, 16);
      sCtx.beginPath();
      sCtx.moveTo(cylStart + cylLen, dampY - 8);
      sCtx.lineTo(cylStart, dampY - 8);
      sCtx.lineTo(cylStart, dampY + 8);
      sCtx.lineTo(cylStart + cylLen, dampY + 8);
      sCtx.stroke();
      // Piston plate & rod to mass
      sCtx.beginPath();
      sCtx.moveTo(pistonX, dampY - 6);
      sCtx.lineTo(pistonX, dampY + 6);
      sCtx.moveTo(pistonX, dampY);
      sCtx.lineTo(massLeft, dampY);
      sCtx.stroke();

      // Mass block
      sCtx.fillStyle = '#1a73e8';
      sCtx.fillRect(massLeft, cy - 26, 48, 52);
      sCtx.font = '700 13px "DM Sans", sans-serif';
      sCtx.fillStyle = '#ffffff';
      sCtx.textAlign = 'center';
      sCtx.fillText(`${m.toFixed(1)}kg`, massX, cy + 5);
    }

    // 2. Waveform Plot
    wCtx.fillStyle = '#ffffff';
    wCtx.fillRect(0, 0, ww, wh);
    if (ww > 0 && wh > 0) {
      const padL = 46, padR = 14, padT = 14, padB = 28;
      const pw = ww - padL - padR, ph = Math.max(40, wh - padT - padB);
      const midY = padT + ph / 2;

      wCtx.strokeStyle = '#dadce0';
      wCtx.beginPath(); wCtx.moveTo(padL, midY); wCtx.lineTo(padL + pw, midY); wCtx.stroke();
      wCtx.strokeStyle = '#5f6368';
      wCtx.beginPath(); wCtx.moveTo(padL, padT); wCtx.lineTo(padL, padT + ph); wCtx.stroke();

      wCtx.font = '600 12px "Roboto", sans-serif';
      wCtx.fillStyle = '#5f6368';
      wCtx.textAlign = 'center';
      wCtx.fillText('Time t (s)', padL + pw / 2, padT + ph + 20);

      const tMax = Math.max(10, simT);
      const tMin = Math.max(0, tMax - 10);

      wCtx.save();
      wCtx.beginPath();
      wCtx.rect(padL, padT, pw, ph);
      wCtx.clip();

      wCtx.beginPath();
      let started = false;
      for (const pt of history) {
        if (pt.t < tMin) continue;
        const px = padL + ((pt.t - tMin) / 10) * pw;
        const py = midY - (pt.x / 2.6) * (ph * 0.45);
        if (!started) { wCtx.moveTo(px, py); started = true; }
        else wCtx.lineTo(px, py);
      }
      wCtx.strokeStyle = '#1a73e8';
      wCtx.lineWidth = 2.6;
      wCtx.stroke();
      wCtx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  resetSim();
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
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
