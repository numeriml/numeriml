let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const ctrlHost = container.querySelector('#sec2-s07-ctrl-panel') || container;
  const canvasHost = container.querySelector('#sec2-s07-canvas-panel') || container;

  ctrlHost.innerHTML = `
    <div class="eq-stage" style="background:#ffffff;padding:0.4rem 0.6rem;font-size:0.88em;">
      $$\\boldsymbol{\\sigma} = \\begin{bmatrix} \\sigma_x & \\tau_{xy} \\\\ \\tau_{xy} & \\sigma_y \\end{bmatrix} \\;\\xrightarrow{\\theta_p}\\; \\boldsymbol{\\sigma}_p = \\begin{bmatrix} \\sigma_1 & 0 \\\\ 0 & \\sigma_2 \\end{bmatrix}$$
    </div>

    <div style="display:flex;flex-direction:column;gap:0.4rem;">
      <div class="slider-group">
        <div class="slider-label"><span>Normal Stress σ_x</span><span class="mono" id="ps-vx">90 MPa</span></div>
        <input type="range" id="ps-sx" min="0" max="120" step="5" value="90" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Normal Stress σ_y</span><span class="mono" id="ps-vy">30 MPa</span></div>
        <input type="range" id="ps-sy" min="0" max="120" step="5" value="30" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Shear Stress τ_xy</span><span class="mono" id="ps-vxy">40 MPa</span></div>
        <input type="range" id="ps-txy" min="-60" max="60" step="5" value="40" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Cut Plane Angle θ</span><span class="mono" id="ps-vth">0.0°</span></div>
        <input type="range" id="ps-th" min="-90" max="90" step="0.5" value="0" />
      </div>
    </div>

    <div style="display:flex;gap:0.5rem;">
      <button class="btn btn-primary" id="btn-snap-eig" type="button" style="flex:1;">Snap to Eigenvector Plane (θp)</button>
      <button class="btn" id="btn-ps-reset" type="button">Reset</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.4rem;">
      <div class="card" style="padding:0.35rem 0.5rem;text-align:center;">
        <div style="font-size:0.78rem;color:var(--text-secondary);">σ_n (Normal)</div>
        <div class="mono" id="ps-sn" style="font-weight:700;color:var(--accent-primary);">90.0</div>
      </div>
      <div class="card" style="padding:0.35rem 0.5rem;text-align:center;">
        <div style="font-size:0.78rem;color:var(--text-secondary);">σ_t (Ortho)</div>
        <div class="mono" id="ps-st" style="font-weight:700;color:var(--text-primary);">30.0</div>
      </div>
      <div class="card" id="ps-tau-card" style="padding:0.35rem 0.5rem;text-align:center;">
        <div style="font-size:0.78rem;color:var(--text-secondary);">τ_nt (Shear)</div>
        <div class="mono" id="ps-tau" style="font-weight:700;color:var(--accent-red);">40.0</div>
      </div>
    </div>
  `;

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(ctrlHost, {
      delimiters: [{ left: '$$', right: '$$', display: true }],
      throwOnError: false
    });
  }

  canvasHost.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
      <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Fixed 2D Bar + Rotating Cut Plane</span>
      <span class="badge badge-red" id="ps-badge">SHEAR PRESENT</span>
    </div>
    <div class="canvas-wrap">
      <canvas id="stress-canvas"></canvas>
    </div>
  `;

  const canvas = canvasHost.querySelector('#stress-canvas');
  const ctx = canvas.getContext('2d');
  const slSx = ctrlHost.querySelector('#ps-sx');
  const slSy = ctrlHost.querySelector('#ps-sy');
  const slTxy = ctrlHost.querySelector('#ps-txy');
  const slTh = ctrlHost.querySelector('#ps-th');
  const vSx = ctrlHost.querySelector('#ps-vx');
  const vSy = ctrlHost.querySelector('#ps-vy');
  const vTxy = ctrlHost.querySelector('#ps-vxy');
  const vTh = ctrlHost.querySelector('#ps-vth');
  const outSn = ctrlHost.querySelector('#ps-sn');
  const outSt = ctrlHost.querySelector('#ps-st');
  const outTau = ctrlHost.querySelector('#ps-tau');
  const tauCard = ctrlHost.querySelector('#ps-tau-card');
  const badge = canvasHost.querySelector('#ps-badge');

  let sx = 90, sy = 30, txy = 40, thDeg = 0;
  let width = 0, height = 0, dpr = 1;

  function drawArrow(x1, y1, x2, y2, color, lw = 3.2, label = '') {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 10 * Math.cos(ang - 0.38), y2 - 10 * Math.sin(ang - 0.38));
    ctx.lineTo(x2 - 10 * Math.cos(ang + 0.38), y2 - 10 * Math.sin(ang + 0.38));
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = '700 14px "DM Sans", sans-serif';
      ctx.fillText(label, x2 + 8 * Math.cos(ang), y2 + 8 * Math.sin(ang));
    }
    ctx.restore();
  }

  function render() {
    const th = (thDeg * Math.PI) / 180;
    const avg = (sx + sy) / 2;
    const diff = (sx - sy) / 2;
    const sn = avg + diff * Math.cos(2 * th) + txy * Math.sin(2 * th);
    const st = avg - diff * Math.cos(2 * th) - txy * Math.sin(2 * th);
    const tau = -diff * Math.sin(2 * th) + txy * Math.cos(2 * th);
    const thetaP = 0.5 * Math.atan2(2 * txy, sx - sy);

    outSn.textContent = `${sn.toFixed(1)} MPa`;
    outSt.textContent = `${st.toFixed(1)} MPa`;
    outTau.textContent = `${Math.abs(tau) < 0.05 ? '0.0' : tau.toFixed(1)} MPa`;

    if (Math.abs(tau) < 0.15) {
      badge.textContent = '0.0 MPa — PRINCIPAL PLANE!';
      badge.className = 'badge badge-green';
      outTau.style.color = 'var(--accent-green)';
      tauCard.style.background = 'var(--bg-tint-green)';
    } else {
      badge.textContent = 'SHEAR PRESENT';
      badge.className = 'badge badge-red';
      outTau.style.color = 'var(--accent-red)';
      tauCard.style.background = '';
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const cx = width / 2, cy = height / 2;
    const unit = Math.min(width, height) * 0.25;

    // 1. FIXED Horizontal 2D Bar (never rotates!)
    ctx.fillStyle = '#f8f9fa';
    ctx.strokeStyle = '#202124';
    ctx.lineWidth = 2.5;
    ctx.fillRect(cx - unit, cy - unit, unit * 2, unit * 2);
    ctx.strokeRect(cx - unit, cy - unit, unit * 2, unit * 2);

    // External fixed loads (subtle)
    drawArrow(cx + unit, cy, cx + unit + 32, cy, 'rgba(26,115,232,0.45)', 2);
    drawArrow(cx - unit, cy, cx - unit - 32, cy, 'rgba(26,115,232,0.45)', 2);
    drawArrow(cx, cy - unit, cx, cy - unit - 26, 'rgba(26,115,232,0.45)', 2);
    drawArrow(cx, cy + unit, cx, cy + unit + 26, 'rgba(26,115,232,0.45)', 2);

    // 2. Subtle Green Principal Axis Reference (θp)
    ctx.save();
    ctx.strokeStyle = 'rgba(24, 128, 56, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    const px = -Math.sin(thetaP) * unit * 0.95;
    const py = -Math.cos(thetaP) * unit * 0.95;
    ctx.beginPath();
    ctx.moveTo(cx - px, cy - py);
    ctx.lineTo(cx + px, cy + py);
    ctx.stroke();
    ctx.restore();

    // 3. Rotating Dotted Cut-Plane Line (controlled by θ)
    const tx = -Math.sin(th), ty = -Math.cos(th); // tangent along cut plane
    const nx = Math.cos(th), ny = -Math.sin(th); // normal to cut plane
    ctx.save();
    ctx.strokeStyle = '#202124';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(cx - tx * unit * 1.15, cy - ty * unit * 1.15);
    ctx.lineTo(cx + tx * unit * 1.15, cy + ty * unit * 1.15);
    ctx.stroke();
    ctx.restore();

    // 4. Thick Resultant Arrows on Cut Plane: σ_n (blue) & τ_nt (red)
    const cs = getComputedStyle(document.documentElement);
    const arrW = parseFloat(cs.getPropertyValue('--arrow-width')) || 4;
    const arrS = parseFloat(cs.getPropertyValue('--arrow-scale')) || 1.25;

    const nLen = Math.max(18, Math.abs(sn) * 0.55 * arrS);
    const nSign = sn >= 0 ? 1 : -1;
    drawArrow(cx, cy, cx + nx * nLen * nSign, cy + ny * nLen * nSign, '#1a73e8', arrW + 0.5, 'σ_n');

    if (Math.abs(tau) >= 0.15) {
      const tLen = Math.max(16, Math.abs(tau) * 0.85 * arrS);
      const tSign = tau >= 0 ? 1 : -1;
      drawArrow(cx, cy, cx + tx * tLen * tSign, cy + ty * tLen * tSign, '#d93025', arrW + 0.5, 'τ_nt');
    }
  }

  function sync() {
    sx = parseFloat(slSx.value);
    sy = parseFloat(slSy.value);
    txy = parseFloat(slTxy.value);
    thDeg = parseFloat(slTh.value);
    vSx.textContent = `${sx} MPa`;
    vSy.textContent = `${sy} MPa`;
    vTxy.textContent = `${txy} MPa`;
    vTh.textContent = `${thDeg.toFixed(1)}°`;
    render();
  }

  [slSx, slSy, slTxy, slTh].forEach((el) => el.addEventListener('input', sync));
  ctrlHost.querySelector('#btn-snap-eig').addEventListener('click', () => {
    const thetaP = (0.5 * Math.atan2(2 * txy, sx - sy) * 180) / Math.PI;
    slTh.value = thetaP.toFixed(1);
    sync();
  });
  ctrlHost.querySelector('#btn-ps-reset').addEventListener('click', () => {
    slSx.value = 90; slSy.value = 30; slTxy.value = 40; slTh.value = 0;
    sync();
  });

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  sync();
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const c = container.querySelector('#sec2-s07-ctrl-panel');
    const p = container.querySelector('#sec2-s07-canvas-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
