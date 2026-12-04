let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const ctrlHost = container.querySelector('#sec2-s05-controls') || container;
  const canvasHost = container.querySelector('#sec2-s05-canvas-panel') || container;

  const normals = [
    { label: 'x₁ = [1, 0]ᵀ → [2, 1]ᵀ (26.6°)', v: [1, 0] },
    { label: 'x₂ = [0, 1]ᵀ → [1, 2]ᵀ (−26.6°)', v: [0, 1] },
    { label: 'x₃ = [2, −1]ᵀ → [3, 0]ᵀ (26.6°)', v: [2, -1] }
  ];

  const eigens = [
    { label: 'v₁ = [1, 1]ᵀ → [3, 3]ᵀ = 3v₁ (λ₁ = 3)', v: [1, 1], lam: 3 },
    { label: 'v₂ = [−1, 1]ᵀ → [−1, 1]ᵀ = 1v₂ (λ₂ = 1)', v: [-1, 1], lam: 1 }
  ];

  ctrlHost.innerHTML = `
    <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Normal Vectors (Watch Them Rotate!):</div>
    <div style="display:flex;flex-direction:column;gap:0.35rem;">
      ${normals.map((n, i) => `<button type="button" class="btn mono eig-vec-btn ${i === 0 ? 'active' : ''}" data-type="n" data-idx="${i}" style="justify-content:flex-start;">${n.label}</button>`).join('')}
    </div>

    <button type="button" class="btn btn-primary" id="btn-reveal-eigs" style="margin-top:0.25rem;">✨ Reveal Eigenvectors (2 Special Vectors)</button>
    <div id="eig-special-box" style="display:none;flex-direction:column;gap:0.35rem;">
      ${eigens.map((e, i) => `<button type="button" class="btn mono eig-vec-btn" data-type="e" data-idx="${i}" style="justify-content:flex-start;border-color:var(--accent-green);color:var(--accent-green);background:var(--bg-tint-green);">${e.label}</button>`).join('')}
    </div>
  `;

  canvasHost.innerHTML = `
    <div style="display:flex;justify-content:center;flex-shrink:0;">
      <span class="badge badge-amber" id="eig-status-badge">Rotated by 26.6° — NOT an Eigenvector</span>
    </div>
    <div class="canvas-wrap">
      <canvas id="eig-canvas"></canvas>
    </div>
    <div style="font-size:0.88rem;color:var(--text-secondary);text-align:center;">
      <strong style="color:var(--accent-red);">Red = Input x</strong> &nbsp;•&nbsp; <strong style="color:var(--accent-primary);">Blue = Output Ax</strong>
    </div>
  `;

  const canvas = canvasHost.querySelector('#eig-canvas');
  const ctx = canvas.getContext('2d');
  const badge = canvasHost.querySelector('#eig-status-badge');
  const specialBox = ctrlHost.querySelector('#eig-special-box');
  const revealBtn = ctrlHost.querySelector('#btn-reveal-eigs');

  const A = [[2, 1], [1, 2]];
  let curV = [1, 0];
  let isEigen = false;
  let eigenLam = null;
  let animT = 1;

  function selectVec(v, eigFlag, lam) {
    curV = v;
    isEigen = eigFlag;
    eigenLam = lam;
    animT = 0;

    if (isEigen) {
      badge.textContent = `0° Rotation! Stretched by λ = ${lam} — EIGENVECTOR`;
      badge.className = 'badge badge-green';
    } else {
      const b0 = A[0][0] * v[0] + A[0][1] * v[1];
      const b1 = A[1][0] * v[0] + A[1][1] * v[1];
      let deg = ((Math.atan2(b1, b0) - Math.atan2(v[1], v[0])) * 180) / Math.PI;
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;
      badge.textContent = `Rotated by ${deg.toFixed(1)}° — NOT an Eigenvector`;
      badge.className = 'badge badge-amber';
    }
  }

  ctrlHost.querySelectorAll('.eig-vec-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctrlHost.querySelectorAll('.eig-vec-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const idx = parseInt(btn.dataset.idx, 10);
      if (btn.dataset.type === 'n') selectVec(normals[idx].v, false, null);
      else selectVec(eigens[idx].v, true, eigens[idx].lam);
    });
  });

  revealBtn.addEventListener('click', () => {
    specialBox.style.display = 'flex';
    revealBtn.style.display = 'none';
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

      for (let g = -4; g <= 4; g++) {
        const gx = cx + g * ppu;
        const gy = cy - g * ppu;
        ctx.strokeStyle = g === 0 ? '#5f6368' : '#f1f3f4';
        ctx.lineWidth = g === 0 ? 1.8 : 1;
        ctx.beginPath(); ctx.moveTo(gx, pad); ctx.lineTo(gx, height - pad); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad, gy); ctx.lineTo(width - pad, gy); ctx.stroke();
      }

      if (isEigen) {
        const norm = Math.hypot(curV[0], curV[1]) || 1;
        const ux = curV[0] / norm, uy = curV[1] / norm;
        ctx.save();
        ctx.strokeStyle = 'rgba(24, 128, 56, 0.55)';
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - ux * 5 * ppu, cy + uy * 5 * ppu);
        ctx.lineTo(cx + ux * 5 * ppu, cy - uy * 5 * ppu);
        ctx.stroke();
        ctx.restore();
      }

      const b0 = A[0][0] * curV[0] + A[0][1] * curV[1];
      const b1 = A[1][0] * curV[0] + A[1][1] * curV[1];
      const curB0 = curV[0] + (b0 - curV[0]) * animT;
      const curB1 = curV[1] + (b1 - curV[1]) * animT;

      drawArrow(cx, cy, cx + curB0 * ppu, cy - curB1 * ppu, '#1a73e8', isEigen ? `Av = ${eigenLam}v` : 'Ax', arrW);
      drawArrow(cx, cy, cx + curV[0] * ppu, cy - curV[1] * ppu, '#d93025', isEigen ? 'v' : 'x', arrW);
    }

    rafId = requestAnimationFrame(draw);
  }

  selectVec(normals[0].v, false, null);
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
    const c = container.querySelector('#sec2-s05-controls');
    const p = container.querySelector('#sec2-s05-canvas-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
