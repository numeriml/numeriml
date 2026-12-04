let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="grid-45-55" style="height:100%;min-height:0;gap:1.1rem;">
      <div class="card-white sim-panel" style="padding:0.75rem;">
        <div class="sim-controls" style="gap:0.35rem;">
          <button class="btn ctrl-pre" data-re="0.4" data-im="0" type="button">Unstable (+0.4, 0)</button>
          <button class="btn ctrl-pre" data-re="0" data-im="4" type="button">Oscillation (0, 4)</button>
          <button class="btn active ctrl-pre" data-re="-0.5" data-im="5" type="button">RLC (-0.5, 5)</button>
          <button class="btn ctrl-pre" data-re="-2.0" data-im="0" type="button">Damped (-2, 0)</button>
        </div>
        <div class="canvas-wrap">
          <canvas id="pole-canvas"></canvas>
        </div>
        <div class="mono" id="pole-readout" style="font-size:0.85rem;text-align:center;color:var(--text-primary);">
          λ = -0.50 ± 5.00i • Drag pole in complex plane
        </div>
      </div>

      <div class="card-white sim-panel" style="padding:0.75rem;gap:0.5rem;">
        <div class="sim-controls">
          <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Rocket Attitude &amp; Time Response</span>
          <span class="badge badge-green" id="stab-badge">STABLE CONVERGENCE</span>
        </div>
        <div class="canvas-wrap" style="flex:0.55;min-height:80px;background:#f8f9fa;">
          <canvas id="rocket-canvas"></canvas>
        </div>
        <div class="canvas-wrap" style="flex:1;min-height:100px;">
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
  const stabBadge = container.querySelector('#stab-badge');

  let sigma = -0.5, omega = 5.0;
  let simT = 0;
  let dragging = false;

  function updateReadout() {
    readout.textContent = `λ = ${sigma.toFixed(2)} ± ${Math.abs(omega).toFixed(2)}i • Drag pole in complex plane`;
    if (sigma > 0.05) {
      stabBadge.textContent = 'UNSTABLE BLOW-UP';
      stabBadge.className = 'badge badge-red';
    } else if (Math.abs(sigma) <= 0.05) {
      stabBadge.textContent = 'MARGINALLY STABLE';
      stabBadge.className = 'badge badge-amber';
    } else {
      stabBadge.textContent = 'STABLE CONVERGENCE';
      stabBadge.className = 'badge badge-green';
    }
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
    // Re: [-3, +1.5], Im: [-8, +8]
    sigma = Math.max(-3, Math.min(1.5, -3 + (mx / pw) * 4.5));
    omega = Math.max(-8, Math.min(8, 8 - (my / ph) * 16));
    updateReadout();
  }

  poleCanvas.addEventListener('pointerdown', (e) => { dragging = true; updatePoleFromPointer(e); });
  window.addEventListener('pointermove', (e) => { if (dragging) updatePoleFromPointer(e); });
  window.addEventListener('pointerup', () => { dragging = false; });

  function draw() {
    simT = (simT + 0.03) % 8.0;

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

      pCtx.font = '700 12px "DM Sans", sans-serif';
      pCtx.fillStyle = '#188038';
      pCtx.fillText('Stable Zone (Re < 0)', 10, 18);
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

    // 2. Hovering Rocket / Pendulum
    rkCtx.fillStyle = '#f8f9fa';
    rkCtx.fillRect(0, 0, rkw, rkh);
    if (rkw > 0 && rkh > 0) {
      const val = Math.exp(sigma * simT) * Math.cos(omega * simT);
      const tilt = Math.max(-1.1, Math.min(1.1, val * 0.45));
      const cx = rkw / 2, cy = rkh * 0.78;

      rkCtx.save();
      rkCtx.translate(cx, cy);
      rkCtx.rotate(tilt);

      // Rocket body
      rkCtx.fillStyle = '#1a73e8';
      rkCtx.fillRect(-10, -48, 20, 44);
      rkCtx.beginPath();
      rkCtx.moveTo(-10, -48);
      rkCtx.lineTo(0, -64);
      rkCtx.lineTo(10, -48);
      rkCtx.closePath();
      rkCtx.fillStyle = '#d93025';
      rkCtx.fill();

      // Thruster flame
      rkCtx.beginPath();
      rkCtx.moveTo(-6, -4);
      rkCtx.lineTo(0, 10 + Math.random() * 6);
      rkCtx.lineTo(6, -4);
      rkCtx.closePath();
      rkCtx.fillStyle = '#e37400';
      rkCtx.fill();
      rkCtx.restore();
    }

    // 3. Time Response Plot
    rsCtx.fillStyle = '#ffffff';
    rsCtx.fillRect(0, 0, rsw, rsh);
    if (rsw > 0 && rsh > 0) {
      const padL = 48, padR = 14, padT = 14, padB = 30;
      const w = rsw - padL - padR;
      const h = Math.max(50, rsh - padT - padB);
      const midY = padT + h / 2;

      rsCtx.strokeStyle = '#dadce0';
      rsCtx.beginPath(); rsCtx.moveTo(padL, midY); rsCtx.lineTo(padL + w, midY); rsCtx.stroke();
      rsCtx.strokeStyle = '#5f6368';
      rsCtx.beginPath(); rsCtx.moveTo(padL, padT); rsCtx.lineTo(padL, padT + h); rsCtx.stroke();

      rsCtx.font = '600 12px "Roboto", sans-serif';
      rsCtx.fillStyle = '#202124';
      rsCtx.textAlign = 'center';
      rsCtx.fillText('Time t (sec)', padL + w / 2, padT + h + 22);

      rsCtx.save();
      rsCtx.beginPath();
      rsCtx.rect(padL, padT, w, h);
      rsCtx.clip();

      rsCtx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * 8;
        const raw = Math.exp(sigma * t) * Math.cos(omega * t);
        const clamped = Math.max(-2.2, Math.min(2.2, raw));
        const px = padL + (t / 8) * w;
        const py = midY - (clamped / 2.2) * (h * 0.45);
        if (i === 0) rsCtx.moveTo(px, py);
        else rsCtx.lineTo(px, py);
      }
      rsCtx.strokeStyle = sigma > 0.05 ? '#d93025' : '#1a73e8';
      rsCtx.lineWidth = 2.5;
      rsCtx.stroke();
      rsCtx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  updateReadout();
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
  if (container) container.innerHTML = '';
  container = null;
}
