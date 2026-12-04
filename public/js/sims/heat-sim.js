let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="sim-controls" style="gap:0.4rem;">
      <div style="display:flex;gap:0.3rem;align-items:center;flex-wrap:wrap;">
        <span style="font-size:0.9rem;font-weight:600;color:var(--text-secondary);">Source:</span>
        <button class="btn src-btn" data-pos="0.25" type="button">Left (25%)</button>
        <button class="btn active src-btn" data-pos="0.50" type="button">Center (50%)</button>
        <button class="btn src-btn" data-pos="0.75" type="button">Right (75%)</button>
      </div>
      <div style="display:flex;gap:0.35rem;align-items:center;">
        <select id="mat-select" class="btn" aria-label="Material diffusivity">
          <option value="0.40" selected>Copper (High α)</option>
          <option value="0.16">Steel (Med α)</option>
          <option value="0.04">Glass (Low α)</option>
        </select>
        <button class="btn btn-primary" id="btn-reset-heat" type="button">Replay</button>
      </div>
    </div>
    <div class="canvas-wrap">
      <canvas id="heat-canvas"></canvas>
    </div>
  `;

  const canvas = container.querySelector('#heat-canvas');
  const ctx = canvas.getContext('2d');
  const matSelect = container.querySelector('#mat-select');
  const btnReset = container.querySelector('#btn-reset-heat');
  const srcBtns = container.querySelectorAll('.src-btn');

  const N = 120;
  let T = new Float64Array(N);
  let Tnext = new Float64Array(N);
  let sourcePos = 0.50;
  let alpha = 0.40;
  let simTime = 0;
  let snapshots = [];
  let width = 0, height = 0, dpr = 1;

  const snapTargets = [
    { t: 0.0, label: 't = 0s', color: '#d93025' },
    { t: 1.0, label: 't = 1s', color: '#e37400' },
    { t: 2.0, label: 't = 2s', color: '#188038' },
    { t: 5.0, label: 't = 5s', color: '#5f6368' }
  ];

  function initSpike() {
    simTime = 0;
    snapshots = [];
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1);
      const d = x - sourcePos;
      T[i] = 100 * Math.exp(-90 * d * d);
    }
    T[0] = 0;
    T[N - 1] = 0;
    snapshots.push({ label: 't = 0s', color: '#d93025', data: Float64Array.from(T) });
  }

  srcBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      srcBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sourcePos = parseFloat(btn.dataset.pos);
      initSpike();
    });
  });

  matSelect.addEventListener('change', () => {
    alpha = parseFloat(matSelect.value);
    initSpike();
  });

  btnReset.addEventListener('click', initSpike);

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function tempToLightColor(deg) {
    const v = Math.max(0, Math.min(1, deg / 100));
    if (v < 0.5) {
      const u = v * 2;
      const r = Math.round(232 + (253 - 232) * u);
      const g = Math.round(240 + (216 - 240) * u);
      const b = Math.round(254 + (53 - 254) * u);
      return `rgb(${r},${g},${b})`;
    } else {
      const u = (v - 0.5) * 2;
      const r = Math.round(253 + (217 - 253) * u);
      const g = Math.round(216 + (48 - 216) * u);
      const b = Math.round(53 + (37 - 53) * u);
      return `rgb(${r},${g},${b})`;
    }
  }

  function stepPDE() {
    const dt = 0.035;
    for (let s = 0; s < 2; s++) {
      for (let i = 1; i < N - 1; i++) {
        Tnext[i] = T[i] + alpha * (T[i + 1] - 2 * T[i] + T[i - 1]);
      }
      Tnext[0] = 0;
      Tnext[N - 1] = 0;
      const tmp = T;
      T = Tnext;
      Tnext = tmp;
    }
    simTime += dt;

    for (const target of snapTargets) {
      if (target.t > 0 && simTime >= target.t && !snapshots.some((s) => s.label === target.label)) {
        snapshots.push({ label: target.label, color: target.color, data: Float64Array.from(T) });
      }
    }
  }

  function draw() {
    if (simTime < 8.0) stepPDE();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      const padLeft = 68;
      const padRight = 24;
      const padTop = 28;
      const barH = 24;
      const plotW = width - padLeft - padRight;

      ctx.font = '700 15px "DM Sans", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.textAlign = 'left';
      ctx.fillText('1D Metal Rod (0 – 100 °C)', padLeft, padTop - 8);

      const cellW = plotW / N;
      for (let i = 0; i < N; i++) {
        ctx.fillStyle = tempToLightColor(T[i]);
        ctx.fillRect(padLeft + i * cellW, padTop, cellW + 0.6, barH);
      }
      ctx.strokeStyle = '#bdc1c6';
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, plotW, barH);

      const plotTop = padTop + barH + 30;
      const plotBottom = height - 48;
      const plotH = Math.max(70, plotBottom - plotTop);

      ctx.font = '500 14px "Roboto Mono", monospace';
      ctx.textAlign = 'right';
      [0, 50, 100].forEach((val) => {
        const py = plotTop + plotH - (val / 100) * plotH;
        ctx.strokeStyle = val === 0 ? '#5f6368' : '#e8eaed';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, py);
        ctx.lineTo(padLeft + plotW, py);
        ctx.stroke();

        ctx.fillStyle = '#5f6368';
        ctx.fillText(`${val}`, padLeft - 10, py + 5);
      });

      ctx.strokeStyle = '#5f6368';
      ctx.beginPath();
      ctx.moveTo(padLeft, plotTop);
      ctx.lineTo(padLeft, plotTop + plotH);
      ctx.stroke();

      ctx.save();
      ctx.translate(18, plotTop + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.font = '600 15px "Roboto", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.fillText('Temperature T (°C)', 0, 0);
      ctx.restore();

      ctx.font = '500 14px "Roboto Mono", monospace';
      ctx.textAlign = 'center';
      [0, 2.5, 5, 7.5, 10].forEach((cm) => {
        const px = padLeft + (cm / 10) * plotW;
        ctx.fillStyle = '#5f6368';
        ctx.fillText(`${cm}`, px, plotTop + plotH + 18);
      });
      ctx.font = '600 15px "Roboto", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.fillText('Position along rod x (cm)', padLeft + plotW / 2, plotTop + plotH + 40);

      snapshots.forEach((snap) => {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const px = padLeft + (i / (N - 1)) * plotW;
          const py = plotTop + plotH - (snap.data[i] / 100) * plotH;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = snap.color;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.restore();
      });

      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const px = padLeft + (i / (N - 1)) * plotW;
        const py = plotTop + plotH - (T[i] / 100) * plotH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = 3;
      ctx.stroke();

      let lx = padLeft + plotW - 10;
      let ly = plotTop + 14;
      ctx.font = '700 14px "Roboto", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1a73e8';
      ctx.fillText(`Live (t=${simTime.toFixed(1)}s)`, lx, ly);
      snapshots.forEach((snap, idx) => {
        ctx.fillStyle = snap.color;
        ctx.fillText(snap.label, lx, ly + (idx + 1) * 18);
      });
    }

    rafId = requestAnimationFrame(draw);
  }

  initSpike();
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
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
