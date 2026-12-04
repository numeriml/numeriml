let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const canvasHost = container.querySelector('#s06-canvas-panel') || container;
  const ctrlHost = container.querySelector('#s06-controls-panel') || container;

  canvasHost.innerHTML = `
    <div class="canvas-wrap">
      <canvas id="eig-canvas"></canvas>
    </div>
    <div style="font-size:0.85rem;color:var(--text-secondary);text-align:center;">
      Drag on canvas to spin <strong>Test Vector x</strong> (amber) and watch <strong>Ax</strong> (red) align on green eigen-lines!
    </div>
  `;

  ctrlHost.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:0.45rem;">
      <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Presets:</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;">
        <button class="btn active eig-pre" data-m="2,0,0,0.5" type="button">Pure Stretch</button>
        <button class="btn eig-pre" data-m="2,1,1,2" type="button">Shear + Stretch</button>
        <button class="btn eig-pre" data-m="1,1,0,1" type="button">Horizontal Shear</button>
        <button class="btn eig-pre" data-m="0.71,-0.71,0.71,0.71" type="button">Rotation 45°</button>
      </div>
    </div>

    <div style="display:flex;align-items:center;gap:0.75rem;justify-content:center;">
      <span class="mono" style="font-weight:700;font-size:1.1rem;">A =</span>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem;width:140px;">
        <input type="number" step="0.1" id="m00" value="2" class="btn mono" style="width:100%;padding:0.3rem;" />
        <input type="number" step="0.1" id="m01" value="0" class="btn mono" style="width:100%;padding:0.3rem;" />
        <input type="number" step="0.1" id="m10" value="0" class="btn mono" style="width:100%;padding:0.3rem;" />
        <input type="number" step="0.1" id="m11" value="0.5" class="btn mono" style="width:100%;padding:0.3rem;" />
      </div>
    </div>

    <div style="display:flex;gap:0.5rem;">
      <button class="btn btn-primary" id="btn-eig-anim" type="button" style="flex:1;">Animate Transform</button>
      <button class="btn" id="btn-eig-reset" type="button">Reset</button>
    </div>

    <div class="card-white mono" id="eig-readout" style="font-size:0.85rem;padding:0.6rem;text-align:center;">
      λ₁ = 2.00, λ₂ = 0.50
    </div>
  `;

  const canvas = canvasHost.querySelector('#eig-canvas');
  const ctx = canvas.getContext('2d');
  const readout = ctrlHost.querySelector('#eig-readout');
  const inputs = ['m00', 'm01', 'm10', 'm11'].map((id) => ctrlHost.querySelector(`#${id}`));

  let A = [[2, 0], [0, 0.5]];
  let t = 1;
  let animating = false;
  let testAngle = Math.PI / 5;
  let dragging = false;

  function computeEigen(M) {
    const a = M[0][0], b = M[0][1], c = M[1][0], d = M[1][1];
    const tr = a + d;
    const det = a * d - b * c;
    const disc = tr * tr - 4 * det;
    if (disc < -1e-6) return { complex: true, tr, det };

    const s = Math.sqrt(Math.max(0, disc));
    const l1 = (tr + s) / 2;
    const l2 = (tr - s) / 2;

    function getVec(lam) {
      if (Math.abs(b) > 1e-6) return normalize([b, lam - a]);
      if (Math.abs(c) > 1e-6) return normalize([lam - d, c]);
      if (Math.abs(a - lam) < 1e-6 && Math.abs(d - lam) > 1e-6) return [1, 0];
      if (Math.abs(d - lam) < 1e-6 && Math.abs(a - lam) > 1e-6) return [0, 1];
      return [1, 0];
    }

    function normalize(v) {
      const n = Math.hypot(v[0], v[1]) || 1;
      return [v[0] / n, v[1] / n];
    }

    const v1 = getVec(l1);
    const v2 = Math.abs(l1 - l2) < 1e-5 && Math.abs(b) + Math.abs(c) > 1e-5 ? null : getVec(l2);
    return { complex: false, l1, l2, v1, v2 };
  }

  function updateMatrixFromInputs() {
    A = [
      [parseFloat(inputs[0].value) || 0, parseFloat(inputs[1].value) || 0],
      [parseFloat(inputs[2].value) || 0, parseFloat(inputs[3].value) || 0]
    ];
    const eig = computeEigen(A);
    if (eig.complex) {
      readout.textContent = 'Complex eigenvalues — EVERY vector rotates!';
      readout.style.color = 'var(--accent-red)';
    } else if (!eig.v2) {
      readout.textContent = `Repeated λ = ${eig.l1.toFixed(2)} (1 eigen-direction)`;
      readout.style.color = 'var(--accent-amber)';
    } else {
      readout.textContent = `λ₁ = ${eig.l1.toFixed(2)}, λ₂ = ${eig.l2.toFixed(2)}`;
      readout.style.color = 'var(--accent-green)';
    }
  }

  ctrlHost.querySelectorAll('.eig-pre').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctrlHost.querySelectorAll('.eig-pre').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const vals = btn.dataset.m.split(',').map(Number);
      vals.forEach((v, i) => { inputs[i].value = v; });
      updateMatrixFromInputs();
      t = 0;
      animating = true;
    });
  });

  inputs.forEach((inp) => inp.addEventListener('input', updateMatrixFromInputs));
  ctrlHost.querySelector('#btn-eig-anim').addEventListener('click', () => { t = 0; animating = true; });
  ctrlHost.querySelector('#btn-eig-reset').addEventListener('click', () => { t = 0; animating = false; });

  canvas.addEventListener('pointerdown', (e) => { dragging = true; updateAngle(e); });
  window.addEventListener('pointermove', (e) => { if (dragging) updateAngle(e); });
  window.addEventListener('pointerup', () => { dragging = false; });

  let width = 0, height = 0, dpr = 1;
  function updateAngle(e) {
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - rect.left) - width / 2;
    const dy = height / 2 - (e.clientY - rect.top);
    testAngle = Math.atan2(dy, dx);
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawArrow(x1, y1, x2, y2, color, lw = 2.5) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 10 * Math.cos(ang - 0.35), y2 - 10 * Math.sin(ang - 0.35));
    ctx.lineTo(x2 - 10 * Math.cos(ang + 0.35), y2 - 10 * Math.sin(ang + 0.35));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (animating) {
      t = Math.min(1, t + 0.025);
      if (t >= 1) animating = false;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      const cx = width / 2, cy = height / 2;
      const scale = Math.min(width, height) / 6.2;
      const M = [
        [1 + (A[0][0] - 1) * t, A[0][1] * t],
        [A[1][0] * t, 1 + (A[1][1] - 1) * t]
      ];
      const mapPt = (x, y) => [
        cx + (M[0][0] * x + M[0][1] * y) * scale,
        cy - (M[1][0] * x + M[1][1] * y) * scale
      ];

      // Faded original grid
      ctx.strokeStyle = '#f1f3f4';
      ctx.lineWidth = 1;
      for (let g = -3; g <= 3; g++) {
        ctx.beginPath(); ctx.moveTo(cx + g * scale, 0); ctx.lineTo(cx + g * scale, height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, cy - g * scale); ctx.lineTo(width, cy - g * scale); ctx.stroke();
      }

      // Transformed blue grid
      ctx.strokeStyle = 'rgba(26, 115, 232, 0.25)';
      ctx.lineWidth = 1.3;
      for (let g = -3; g <= 3; g++) {
        const [x1, y1] = mapPt(g, -3);
        const [x2, y2] = mapPt(g, 3);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        const [x3, y3] = mapPt(-3, g);
        const [x4, y4] = mapPt(3, g);
        ctx.beginPath(); ctx.moveTo(x3, y3); ctx.lineTo(x4, y4); ctx.stroke();
      }

      // Eigen-lines (green dashed)
      const eig = computeEigen(A);
      if (!eig.complex) {
        [eig.v1, eig.v2].forEach((v, idx) => {
          if (!v) return;
          ctx.save();
          ctx.strokeStyle = 'rgba(24, 128, 56, 0.45)';
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx - v[0] * 4 * scale, cy + v[1] * 4 * scale);
          ctx.lineTo(cx + v[0] * 4 * scale, cy - v[1] * 4 * scale);
          ctx.stroke();
          ctx.restore();

          const lam = idx === 0 ? eig.l1 : eig.l2;
          const [ex, ey] = mapPt(v[0], v[1]);
          drawArrow(cx, cy, ex, ey, '#188038', 2.8);
          ctx.font = '700 13px "Roboto Mono", monospace';
          ctx.fillStyle = '#188038';
          ctx.fillText(`λ=${lam.toFixed(1)}`, ex + 8, ey - 6);
        });
      }

      // Test vector x (amber) & Ax (red)
      const vx = Math.cos(testAngle), vy = Math.sin(testAngle);
      drawArrow(cx, cy, cx + vx * scale, cy - vy * scale, '#e37400', 2.8);
      const [ax, ay] = mapPt(vx, vy);
      drawArrow(cx, cy, ax, ay, '#d93025', 2.8);
    }

    rafId = requestAnimationFrame(draw);
  }

  updateMatrixFromInputs();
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
    const c = container.querySelector('#s06-canvas-panel');
    const p = container.querySelector('#s06-controls-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
