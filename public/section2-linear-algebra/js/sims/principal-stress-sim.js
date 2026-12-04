let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const host = container.querySelector('#s07-sim-panel') || container;

  host.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;flex-shrink:0;">
      <div class="slider-group">
        <div class="slider-label"><span>σ_x (MPa)</span><span class="mono" id="ps-vx">60</span></div>
        <input type="range" id="ps-sx" min="-80" max="100" step="5" value="60" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>σ_y (MPa)</span><span class="mono" id="ps-vy">20</span></div>
        <input type="range" id="ps-sy" min="-80" max="100" step="5" value="20" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>τ_xy (MPa)</span><span class="mono" id="ps-vxy">35</span></div>
        <input type="range" id="ps-txy" min="-60" max="60" step="5" value="35" />
      </div>
    </div>

    <div class="sim-controls">
      <div class="slider-group" style="flex:1;min-width:160px;">
        <div class="slider-label"><span>Element Rotation θ</span><span class="mono" id="ps-vth">0°</span></div>
        <input type="range" id="ps-th" min="-90" max="90" step="0.5" value="0" />
      </div>
      <button class="btn btn-primary" id="btn-snap-eig" type="button">Snap to Eigenvector Plane (θp)</button>
    </div>

    <div class="canvas-wrap">
      <canvas id="stress-canvas"></canvas>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
      <span class="mono" id="ps-readout" style="font-size:0.85rem;color:var(--text-primary);">σ_x'=60.0, σ_y'=20.0, τ'=35.0 MPa</span>
      <span class="badge badge-red" id="ps-badge">SHEAR PRESENT</span>
    </div>
  `;

  const canvas = host.querySelector('#stress-canvas');
  const ctx = canvas.getContext('2d');
  const slSx = host.querySelector('#ps-sx');
  const slSy = host.querySelector('#ps-sy');
  const slTxy = host.querySelector('#ps-txy');
  const slTh = host.querySelector('#ps-th');
  const vSx = host.querySelector('#ps-vx');
  const vSy = host.querySelector('#ps-vy');
  const vTxy = host.querySelector('#ps-vxy');
  const vTh = host.querySelector('#ps-vth');
  const readout = host.querySelector('#ps-readout');
  const badge = host.querySelector('#ps-badge');

  let sx = 60, sy = 20, txy = 35, thDeg = 0;
  let width = 0, height = 0, dpr = 1;

  function drawArrow(x1, y1, x2, y2, color, lw = 2.4) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 8 * Math.cos(ang - 0.4), y2 - 8 * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - 8 * Math.cos(ang + 0.4), y2 - 8 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function render() {
    const th = (thDeg * Math.PI) / 180;
    const avg = (sx + sy) / 2;
    const diff = (sx - sy) / 2;
    const sxp = avg + diff * Math.cos(2 * th) + txy * Math.sin(2 * th);
    const syp = avg - diff * Math.cos(2 * th) - txy * Math.sin(2 * th);
    const txyp = -diff * Math.sin(2 * th) + txy * Math.cos(2 * th);

    readout.textContent = `σ_x'=${sxp.toFixed(1)}, σ_y'=${syp.toFixed(1)}, τ'=${Math.abs(txyp) < 0.05 ? '0.0' : txyp.toFixed(1)} MPa`;
    if (Math.abs(txyp) < 0.15) {
      badge.textContent = 'PURE TENSION — PRINCIPAL PLANE!';
      badge.className = 'badge badge-green';
    } else {
      badge.textContent = 'SHEAR PRESENT';
      badge.className = 'badge badge-red';
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const cx = width / 2, cy = height / 2;
    const boxR = Math.min(width, height) * 0.22;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-th);

    // Rotated 2D stress square
    ctx.fillStyle = Math.abs(txyp) < 0.15 ? '#e6f4ea' : '#f8f9fa';
    ctx.strokeStyle = Math.abs(txyp) < 0.15 ? '#188038' : '#202124';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-boxR, -boxR, boxR * 2, boxR * 2);
    ctx.strokeRect(-boxR, -boxR, boxR * 2, boxR * 2);

    // Normal stress arrows (blue)
    const lenX = Math.max(12, Math.abs(sxp) * 0.45);
    if (sxp >= 0) {
      drawArrow(boxR, 0, boxR + lenX, 0, '#1a73e8');
      drawArrow(-boxR, 0, -boxR - lenX, 0, '#1a73e8');
    } else {
      drawArrow(boxR + lenX, 0, boxR, 0, '#1a73e8');
      drawArrow(-boxR - lenX, 0, -boxR, 0, '#1a73e8');
    }

    const lenY = Math.max(12, Math.abs(syp) * 0.45);
    if (syp >= 0) {
      drawArrow(0, -boxR, 0, -boxR - lenY, '#1a73e8');
      drawArrow(0, boxR, 0, boxR + lenY, '#1a73e8');
    } else {
      drawArrow(0, -boxR - lenY, 0, -boxR, '#1a73e8');
      drawArrow(0, boxR + lenY, 0, boxR, '#1a73e8');
    }

    // Shear arrows (red) — shrink to 0 at principal plane
    if (Math.abs(txyp) >= 0.15) {
      const sLen = Math.min(boxR * 0.85, Math.abs(txyp) * 0.7);
      const dir = txyp > 0 ? 1 : -1;
      drawArrow(boxR + 8, dir * sLen * 0.5, boxR + 8, -dir * sLen * 0.5, '#d93025', 2.2);
      drawArrow(-boxR - 8, -dir * sLen * 0.5, -boxR - 8, dir * sLen * 0.5, '#d93025', 2.2);
      drawArrow(-dir * sLen * 0.5, -boxR - 8, dir * sLen * 0.5, -boxR - 8, '#d93025', 2.2);
      drawArrow(dir * sLen * 0.5, boxR + 8, -dir * sLen * 0.5, boxR + 8, '#d93025', 2.2);
    }

    ctx.restore();
  }

  function sync() {
    sx = parseFloat(slSx.value);
    sy = parseFloat(slSy.value);
    txy = parseFloat(slTxy.value);
    thDeg = parseFloat(slTh.value);
    vSx.textContent = sx;
    vSy.textContent = sy;
    vTxy.textContent = txy;
    vTh.textContent = `${thDeg.toFixed(1)}°`;
    render();
  }

  [slSx, slSy, slTxy, slTh].forEach((el) => el.addEventListener('input', sync));

  host.querySelector('#btn-snap-eig').addEventListener('click', () => {
    const thetaP = (0.5 * Math.atan2(2 * txy, sx - sy) * 180) / Math.PI;
    slTh.value = thetaP.toFixed(1);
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
    const host = container.querySelector('#s07-sim-panel');
    if (host) host.innerHTML = '';
  }
  container = null;
}
