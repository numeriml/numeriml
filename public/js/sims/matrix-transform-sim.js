let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const ctrlHost = container.querySelector('#sec2-s03-controls') || container;
  const plotHost = container.querySelector('#sec2-s03-plot-panel') || container;

  ctrlHost.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;">
      <button type="button" class="btn active" id="mt-spd">SPD A = [[2,1],[1,2]]</button>
      <button type="button" class="btn" id="mt-sys2">Slide 2 A = [[1,2],[3,-2]]</button>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-around;gap:0.75rem;background:var(--bg-surface);padding:0.6rem;border-radius:10px;border:1px solid var(--border-color);">
      <div style="display:flex;align-items:center;gap:0.4rem;">
        <span class="mono" style="font-weight:700;">A =</span>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.3rem;width:118px;">
          <input type="number" step="0.5" id="mt-a00" value="2" class="btn mono" style="width:100%;padding:0.25rem;" />
          <input type="number" step="0.5" id="mt-a01" value="1" class="btn mono" style="width:100%;padding:0.25rem;" />
          <input type="number" step="0.5" id="mt-a10" value="1" class="btn mono" style="width:100%;padding:0.25rem;" />
          <input type="number" step="0.5" id="mt-a11" value="2" class="btn mono" style="width:100%;padding:0.25rem;" />
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:0.4rem;">
        <span class="mono" style="font-weight:700;color:var(--accent-red);">x =</span>
        <div style="display:flex;flex-direction:column;gap:0.3rem;width:62px;">
          <input type="number" step="0.5" id="mt-x0" value="1" class="btn mono" style="width:100%;padding:0.25rem;" />
          <input type="number" step="0.5" id="mt-x1" value="0" class="btn mono" style="width:100%;padding:0.25rem;" />
        </div>
      </div>
    </div>

    <div class="card mono" id="mt-readout" style="padding:0.45rem 0.75rem;font-size:0.9rem;text-align:center;color:var(--text-primary);">
      b = Ax = [2.0, 1.0]ᵀ • Δθ = 26.6° • Scale = 2.24×
    </div>
  `;

  plotHost.innerHTML = `
    <div class="canvas-wrap">
      <canvas id="mt-canvas"></canvas>
    </div>
    <div style="font-size:0.88rem;color:var(--text-secondary);text-align:center;">
      <strong style="color:var(--accent-red);">Red = Input x</strong> &nbsp;•&nbsp; <strong style="color:var(--accent-primary);">Blue = Output b = Ax</strong>
    </div>
  `;

  const canvas = plotHost.querySelector('#mt-canvas');
  const ctx = canvas.getContext('2d');
  const readout = ctrlHost.querySelector('#mt-readout');
  const aInputs = ['mt-a00', 'mt-a01', 'mt-a10', 'mt-a11'].map((id) => ctrlHost.querySelector(`#${id}`));
  const xInputs = ['mt-x0', 'mt-x1'].map((id) => ctrlHost.querySelector(`#${id}`));

  let A = [[2, 1], [1, 2]];
  let x = [1, 0];
  let animT = 1;

  function sync() {
    A = [
      [parseFloat(aInputs[0].value) || 0, parseFloat(aInputs[1].value) || 0],
      [parseFloat(aInputs[2].value) || 0, parseFloat(aInputs[3].value) || 0]
    ];
    x = [parseFloat(xInputs[0].value) || 0, parseFloat(xInputs[1].value) || 0];
    const b0 = A[0][0] * x[0] + A[0][1] * x[1];
    const b1 = A[1][0] * x[0] + A[1][1] * x[1];
    const normX = Math.hypot(x[0], x[1]) || 1;
    const normB = Math.hypot(b0, b1);
    const thX = Math.atan2(x[1], x[0]);
    const thB = Math.atan2(b1, b0);
    let dTh = ((thB - thX) * 180) / Math.PI;
    if (dTh > 180) dTh -= 360;
    if (dTh < -180) dTh += 360;

    readout.textContent = `b = Ax = [${b0.toFixed(1)}, ${b1.toFixed(1)}]ᵀ • Δθ = ${dTh.toFixed(1)}° • Scale = ${(normB / normX).toFixed(2)}×`;
    animT = 0;
  }

  [...aInputs, ...xInputs].forEach((inp) => inp.addEventListener('input', sync));

  ctrlHost.querySelector('#mt-spd').addEventListener('click', (e) => {
    e.target.classList.add('active');
    ctrlHost.querySelector('#mt-sys2').classList.remove('active');
    [2, 1, 1, 2].forEach((v, i) => { aInputs[i].value = v; });
    sync();
  });

  ctrlHost.querySelector('#mt-sys2').addEventListener('click', (e) => {
    e.target.classList.add('active');
    ctrlHost.querySelector('#mt-spd').classList.remove('active');
    [1, 2, 3, -2].forEach((v, i) => { aInputs[i].value = v; });
    sync();
  });

  let width = 0, height = 0, dpr = 1;
  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawArrow(x1, y1, x2, y2, color, label, lw = 4) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 11 + lw * 1.1;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.36), y2 - head * Math.sin(ang - 0.36));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.36), y2 - head * Math.sin(ang + 0.36));
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 16px "DM Sans", sans-serif';
    ctx.fillText(label, x2 + 12 * Math.cos(ang), y2 + 12 * Math.sin(ang) - 6);
    ctx.restore();
  }

  function draw() {
    if (animT < 1) animT = Math.min(1, animT + 0.05);

    const cs = getComputedStyle(document.documentElement);
    const arrW = parseFloat(cs.getPropertyValue('--arrow-width')) || 4;
    const arrS = parseFloat(cs.getPropertyValue('--arrow-scale')) || 1.25;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      const pad = 34;
      const plotW = Math.max(80, width - pad * 2);
      const plotH = Math.max(80, height - pad * 2);
      const ppu = (Math.min(plotW, plotH) / 8) * arrS;
      const cx = width / 2;
      const cy = height / 2;

      ctx.font = '500 13px "Roboto Mono", monospace';
      for (let g = -4; g <= 4; g++) {
        const gx = cx + g * ppu;
        const gy = cy - g * ppu;
        ctx.strokeStyle = g === 0 ? '#5f6368' : '#f1f3f4';
        ctx.lineWidth = g === 0 ? 1.8 : 1;
        ctx.beginPath(); ctx.moveTo(gx, pad); ctx.lineTo(gx, height - pad); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad, gy); ctx.lineTo(width - pad, gy); ctx.stroke();
      }

      const b0 = A[0][0] * x[0] + A[0][1] * x[1];
      const b1 = A[1][0] * x[0] + A[1][1] * x[1];
      const curB0 = x[0] + (b0 - x[0]) * animT;
      const curB1 = x[1] + (b1 - x[1]) * animT;

      drawArrow(cx, cy, cx + x[0] * ppu, cy - x[1] * ppu, '#d93025', 'x', arrW);
      drawArrow(cx, cy, cx + curB0 * ppu, cy - curB1 * ppu, '#1a73e8', 'b = Ax', arrW);
    }

    rafId = requestAnimationFrame(draw);
  }

  sync();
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
  if (container) {
    const c = container.querySelector('#sec2-s03-controls');
    const p = container.querySelector('#sec2-s03-plot-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
