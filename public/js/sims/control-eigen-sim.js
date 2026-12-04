let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="grid-50-50" style="height:100%;min-height:0;">
      <div class="card-white sim-panel" style="padding:0.75rem;">
        <div class="sim-controls" style="gap:0.35rem;">
          <button class="btn active ctrl-pre" data-re="-1.0" data-im="0" type="button">Decay (λ = −1)</button>
          <button class="btn ctrl-pre" data-re="0.5" data-im="0" type="button">Unstable (λ = +0.5)</button>
          <button class="btn ctrl-pre" data-re="-0.4" data-im="4" type="button">RLC (−0.4 ± 4i)</button>
          <button class="btn ctrl-pre" data-re="0" data-im="4" type="button">Oscillation (±4i)</button>
        </div>
        <div class="canvas-wrap">
          <canvas id="pole-canvas"></canvas>
        </div>
        <div class="mono" id="pole-readout" style="font-size:0.85rem;text-align:center;color:var(--text-primary);">
          λ = −1.00 • Drag pole in complex plane
        </div>
      </div>

      <div class="card-white sim-panel" style="padding:0.75rem;gap:0.45rem;">
        <div class="sim-controls" style="gap:0.4rem;">
          <span class="badge" id="ctrl-time-badge">t = 0.00 s</span>
          <div style="display:flex;align-items:center;gap:0.35rem;flex:1;max-width:170px;">
            <span style="font-size:0.8rem;color:var(--text-secondary);">Speed</span>
            <input type="range" id="ctrl-speed" min="0.2" max="2.0" step="0.1" value="0.6" />
            <span class="mono" id="ctrl-speed-val" style="font-size:0.8rem;">0.6×</span>
          </div>
          <div style="display:flex;gap:0.3rem;">
            <button class="btn" id="ctrl-play" type="button">Pause</button>
            <button class="btn btn-primary" id="ctrl-restart" type="button">Restart</button>
          </div>
        </div>

        <div class="canvas-wrap" style="flex:0.45;min-height:70px;background:#f8f9fa;">
          <canvas id="rocket-canvas"></canvas>
        </div>
        <div class="canvas-wrap" style="flex:1;min-height:95px;">
          <canvas id="resp-canvas"></canvas>
        </div>
      </div>
    </div>
  `;

  const poleCanvas = container.querySelector('#pole-canvas');
  const rocketCanvas = container.querySelector('#rocket-canvas');
  const respCanvas = container.querySelector('#resp-canvas');
  const pCtx = poleCanvas.getContext('2d');
  const rkCtx = rocketCanvas.getContext('2d');
  const rsCtx = respCanvas.getContext('2d');

  const readout = container.querySelector('#pole-readout');
  const timeBadge = container.querySelector('#ctrl-time-badge');
  const speedSl = container.querySelector('#ctrl-speed');
  const speedVal = container.querySelector('#ctrl-speed-val');
  const playBtn = container.querySelector('#ctrl-play');
  const restartBtn = container.querySelector('#ctrl-restart');

  let sigma = -1.0, omega = 0.0;
  let simT = 0;
  let speed = 0.6;
  let paused = false;
  let dragging = false;
  let lastTs = performance.now();

  function updateReadout() {
    readout.textContent = Math.abs(omega) < 0.05
      ? `λ = ${sigma.toFixed(2)} • Drag pole in complex plane`
      : `λ = ${sigma.toFixed(2)} ± ${Math.abs(omega).toFixed(2)}i • Drag pole`;
  }

  container.querySelectorAll('.ctrl-pre').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.ctrl-pre').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sigma = parseFloat(btn.dataset.re);
      omega = parseFloat(btn.dataset.im);
      simT = 0;
      updateReadout();
    });
  });

  speedSl.addEventListener('input', () => {
    speed = parseFloat(speedSl.value);
    speedVal.textContent = `${speed.toFixed(1)}×`;
  });

  playBtn.addEventListener('click', () => {
    paused = !paused;
    playBtn.textContent = paused ? 'Play' : 'Pause';
  });

  restartBtn.addEventListener('click', () => {
    simT = 0;
    paused = false;
    playBtn.textContent = 'Pause';
  });

  let pw = 0, ph = 0, rkw = 0, rkh = 0, rsw = 0, rsh = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    [
      [poleCanvas, pCtx, (w, h) => { pw = w; ph = h; }],
      [rocketCanvas, rkCtx, (w, h) => { rkw = w; rkh = h; }],
      [respCanvas, rsCtx, (w, h) => { rsw = w; rsh = h; }]
    ].forEach(([c, ctx, set]) => {
      const r = c.parentElement.getBoundingClientRect();
      set(r.width, r.height);
      c.width = Math.floor(r.width * dpr);
      c.height = Math.floor(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }

  function updatePoleFromPointer(e) {
    const rect = poleCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    sigma = Math.max(-3, Math.min(1.5, -3 + (mx / pw) * 4.5));
    omega = Math.max(-8, Math.min(8, 8 - (my / ph) * 16));
    updateReadout();
  }

  poleCanvas.addEventListener('pointerdown', (e) => { dragging = true; updatePoleFromPointer(e); });
  window.addEventListener('pointermove', (e) => { if (dragging) updatePoleFromPointer(e); });
  window.addEventListener('pointerup', () => { dragging = false; });

  function draw(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!paused) {
      simT += dt * speed * 1.4;
      if (simT > 8.0) simT = 0;
    }
    timeBadge.textContent = `t = ${simT.toFixed(2)} s`;

    // 1. Complex Plane
    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(0, 0, pw, ph);
    if (pw > 0 && ph > 0) {
      const xZero = ((0 - (-3)) / 4.5) * pw;
      const yZero = ph / 2;

      pCtx.fillStyle = 'rgba(24, 128, 56, 0.08)';
      pCtx.fillRect(0, 0, xZero, ph);
      pCtx.fillStyle = 'rgba(217, 48, 37, 0.08)';
      pCtx.fillRect(xZero, 0, pw - xZero, ph);

      pCtx.strokeStyle = '#5f6368';
      pCtx.lineWidth = 1.5;
      pCtx.beginPath(); pCtx.moveTo(xZero, 0); pCtx.lineTo(xZero, ph); pCtx.stroke();
      pCtx.beginPath(); pCtx.moveTo(0, yZero); pCtx.lineTo(pw, yZero); pCtx.stroke();

      pCtx.font = '700 13px "DM Sans", sans-serif';
      pCtx.fillStyle = '#188038';
      pCtx.fillText('Stable (Re < 0)', 10, 18);
      pCtx.fillStyle = '#d93025';
      pCtx.fillText('Unstable (Re > 0)', xZero + 8, 18);

      const px = ((sigma - (-3)) / 4.5) * pw;
      const py1 = ((8 - omega) / 16) * ph;
      const py2 = ((8 + omega) / 16) * ph;

      [py1, py2].forEach((py, idx) => {
        if (idx === 1 && Math.abs(omega) < 0.05) return;
        pCtx.beginPath();
        pCtx.arc(px, py, 7.5, 0, Math.PI * 2);
        pCtx.fillStyle = sigma > 0.05 ? '#d93025' : '#1a73e8';
        pCtx.fill();
        pCtx.strokeStyle = '#ffffff';
        pCtx.lineWidth = 2;
        pCtx.stroke();
      });
    }

    // 2. Hovering Rocket
    rkCtx.fillStyle = '#f8f9fa';
    rkCtx.fillRect(0, 0, rkw, rkh);
    if (rkw > 0 && rkh > 0) {
      const val = Math.exp(sigma * simT) * Math.cos(omega * simT);
      const tilt = Math.max(-1.15, Math.min(1.15, val * 0.45));
      const cx = rkw / 2, cy = rkh * 0.78;

      rkCtx.save();
      rkCtx.translate(cx, cy);
      rkCtx.rotate(tilt);
      rkCtx.fillStyle = '#1a73e8';
      rkCtx.fillRect(-9, -42, 18, 38);
      rkCtx.beginPath();
      rkCtx.moveTo(-9, -42); rkCtx.lineTo(0, -56); rkCtx.lineTo(9, -42);
      rkCtx.closePath();
      rkCtx.fillStyle = '#d93025';
      rkCtx.fill();
      rkCtx.beginPath();
      rkCtx.moveTo(-5, -4); rkCtx.lineTo(0, 8 + Math.random() * 5); rkCtx.lineTo(5, -4);
      rkCtx.closePath();
      rkCtx.fillStyle = '#e37400';
      rkCtx.fill();
      rkCtx.restore();
    }

    // 3. Live Tracing Time-Response Plot
    rsCtx.fillStyle = '#ffffff';
    rsCtx.fillRect(0, 0, rsw, rsh);
    if (rsw > 0 && rsh > 0) {
      const padL = 48, padR = 14, padT = 24, padB = 28;
      const w = rsw - padL - padR;
      const h = Math.max(40, rsh - padT - padB);
      const midY = padT + h / 2;

      const eqStr = Math.abs(omega) < 0.05
        ? `y(t) = e^(${sigma.toFixed(1)}t)`
        : `y(t) = e^(${sigma.toFixed(1)}t) cos(${Math.abs(omega).toFixed(1)}t)`;
      rsCtx.font = '700 13px "Roboto Mono", monospace';
      rsCtx.fillStyle = '#202124';
      rsCtx.textAlign = 'left';
      rsCtx.fillText(eqStr, padL, 15);

      rsCtx.strokeStyle = '#dadce0';
      rsCtx.beginPath(); rsCtx.moveTo(padL, midY); rsCtx.lineTo(padL + w, midY); rsCtx.stroke();
      rsCtx.strokeStyle = '#5f6368';
      rsCtx.beginPath(); rsCtx.moveTo(padL, padT); rsCtx.lineTo(padL, padT + h); rsCtx.stroke();

      rsCtx.font = '600 12px "Roboto", sans-serif';
      rsCtx.fillStyle = '#5f6368';
      rsCtx.textAlign = 'center';
      rsCtx.fillText('Time t (0 → 8 sec)', padL + w / 2, padT + h + 21);

      rsCtx.save();
      rsCtx.beginPath();
      rsCtx.rect(padL, padT, w, h);
      rsCtx.clip();

      // Trace up to simT
      const maxSteps = Math.max(1, Math.floor((simT / 8) * 140));
      rsCtx.beginPath();
      let lastX = padL, lastY = midY;
      for (let i = 0; i <= maxSteps; i++) {
        const t = (i / 140) * 8;
        const raw = Math.exp(sigma * t) * Math.cos(omega * t);
        const clamped = Math.max(-2.2, Math.min(2.2, raw));
        const px = padL + (t / 8) * w;
        const py = midY - (clamped / 2.2) * (h * 0.44);
        if (i === 0) rsCtx.moveTo(px, py);
        else rsCtx.lineTo(px, py);
        lastX = px;
        lastY = py;
      }
      rsCtx.strokeStyle = sigma > 0.05 ? '#d93025' : '#1a73e8';
      rsCtx.lineWidth = 2.6;
      rsCtx.stroke();

      // Glowing moving tracer dot
      rsCtx.beginPath();
      rsCtx.arc(lastX, lastY, 5.5, 0, Math.PI * 2);
      rsCtx.fillStyle = sigma > 0.05 ? '#d93025' : '#188038';
      rsCtx.fill();
      rsCtx.strokeStyle = '#ffffff';
      rsCtx.lineWidth = 1.5;
      rsCtx.stroke();

      rsCtx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  updateReadout();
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
