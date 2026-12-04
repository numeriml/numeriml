let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.65rem 0.85rem;justify-content:space-between;gap:0.4rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.35rem;">
        <div style="display:flex;gap:0.3rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="vm-s1" style="padding:0.28em 0.55em;font-size:0.85em;">1. Substitute Points</button>
          <button type="button" class="btn" id="vm-s2" style="padding:0.28em 0.55em;font-size:0.85em;">2. Build Matrix A</button>
          <button type="button" class="btn" id="vm-s3" style="padding:0.28em 0.55em;font-size:0.85em;">3. Solve Aa = b</button>
        </div>
        <div style="display:flex;gap:0.3rem;">
          <button type="button" class="btn" id="vm-shuffle" style="padding:0.28em 0.5em;font-size:0.85em;">Shuffle</button>
          <button type="button" class="btn" id="vm-reset" style="padding:0.28em 0.5em;font-size:0.85em;">Reset</button>
        </div>
      </div>

      <!-- Step 1: Substituted Equations -->
      <div id="vm-eqs-box" class="card" style="padding:0.45em 0.65em;background:#f8f9fa;display:flex;flex-direction:column;gap:0.22em;">
        <div style="font-size:0.82em;font-weight:700;color:var(--text-secondary);text-transform:uppercase;">Step 1 • Substitute (xᵢ, yᵢ) into a₀ + a₁x + a₂x² = y</div>
        <div class="mono" id="vm-eq-lines" style="font-size:0.95em;line-height:1.45;color:var(--text-primary);"></div>
      </div>

      <!-- Step 2: Vandermonde Matrix Aa = b -->
      <div id="vm-mat-box" class="card" style="padding:0.45em 0.65em;opacity:0.3;transition:opacity 0.2s;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25em;">
          <span style="font-size:0.82em;font-weight:700;color:var(--accent-primary);text-transform:uppercase;">Step 2 • Vandermonde Matrix A · a = b</span>
          <span class="mono" style="font-size:0.8em;color:var(--text-secondary);">Row = Point • Col = [1, x, x²]</span>
        </div>
        <div id="vm-mat-grid" style="display:flex;align-items:center;justify-content:center;gap:0.45em;"></div>
      </div>

      <!-- Step 3: Solved Polynomial -->
      <div id="vm-sol-box" class="card" style="padding:0.45em 0.7em;background:#e6f4ea;border-color:#a8dab5;opacity:0.3;transition:opacity 0.2s;display:flex;justify-content:space-between;align-items:center;gap:0.4em;flex-wrap:wrap;">
        <span style="font-size:0.84em;font-weight:700;color:#188038;text-transform:uppercase;">Step 3 • Solved</span>
        <span class="mono" id="vm-sol-text" style="font-size:1em;font-weight:700;color:#137333;">p(x) = 1.0 + 1.0x + 1.0x²</span>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.65rem 0.85rem;gap:0.35rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:1em;font-weight:700;color:var(--text-primary);">Fitted Parabola p(x)</span>
        <span class="badge" style="font-size:0.84em;">Drag any red dot vertically!</span>
      </div>
      <div class="canvas-wrap">
        <canvas id="vm-canvas"></canvas>
      </div>
    </div>
  `;

  const eqLinesEl = container.querySelector('#vm-eq-lines');
  const matBox = container.querySelector('#vm-mat-box');
  const matGrid = container.querySelector('#vm-mat-grid');
  const solBox = container.querySelector('#vm-sol-box');
  const solText = container.querySelector('#vm-sol-text');
  const canvas = container.querySelector('#vm-canvas');
  const ctx = canvas.getContext('2d');

  const btnS1 = container.querySelector('#vm-s1');
  const btnS2 = container.querySelector('#vm-s2');
  const btnS3 = container.querySelector('#vm-s3');

  let pts = [
    { x: 0, y: 1 },
    { x: 1, y: 3 },
    { x: 2, y: 7 }
  ];
  let step = 1;
  let dragIdx = -1;

  function solve3x3(A, b) {
    const M = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < 3; col++) {
      let piv = col;
      for (let r = col + 1; r < 3; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      }
      [M[col], M[piv]] = [M[piv], M[col]];
      const div = M[col][col] || 1e-9;
      for (let j = col; j < 4; j++) M[col][j] /= div;
      for (let r = 0; r < 3; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let j = col; j < 4; j++) M[r][j] -= factor * M[col][j];
      }
    }
    return [M[0][3], M[1][3], M[2][3]];
  }

  function getSystem() {
    const A = pts.map((p) => [1, p.x, p.x * p.x]);
    const b = pts.map((p) => p.y);
    const a = solve3x3(A, b);
    return { A, b, a };
  }

  function fmtNum(v) {
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  }

  function renderDOM() {
    const { A, b, a } = getSystem();

    [btnS1, btnS2, btnS3].forEach((btn, idx) => {
      btn.classList.toggle('btn-primary', step === idx + 1);
      btn.classList.toggle('active', step >= idx + 1);
    });

    eqLinesEl.innerHTML = pts.map((p, i) => `
      <div>
        <span style="color:#d93025;font-weight:700;">Pt ${i + 1} (${p.x}, ${fmtNum(p.y)}):</span>
        1·a₀ + ${p.x}·a₁ + ${p.x * p.x}·a₂ = <b>${fmtNum(p.y)}</b>
      </div>
    `).join('');

    matBox.style.opacity = step >= 2 ? '1' : '0.3';
    matGrid.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.2em;">
        <div style="display:grid;grid-template-columns:3.6em repeat(3, 2.7em);gap:0.2em;text-align:center;font-size:0.78em;font-weight:700;color:var(--text-secondary);" class="mono">
          <span></span><span>1 (a₀)</span><span>x (a₁)</span><span>x² (a₂)</span>
        </div>
        ${A.map((row, r) => `
          <div style="display:grid;grid-template-columns:3.6em repeat(3, 2.7em);gap:0.2em;align-items:center;">
            <span class="mono" style="font-size:0.78em;color:#d93025;font-weight:700;">(${pts[r].x},${fmtNum(pts[r].y)})</span>
            ${row.map((val) => `
              <div class="mono" style="height:1.85em;display:flex;align-items:center;justify-content:center;border-radius:5px;border:1px solid #aecbfa;background:#e8f0fe;font-size:0.92em;font-weight:700;color:#174ea6;">${val}</div>
            `).join('')}
          </div>
        `).join('')}
      </div>
      <span class="mono" style="font-weight:700;margin-top:1.1em;">·</span>
      <div style="display:flex;flex-direction:column;gap:0.2em;margin-top:1.1em;">
        ${['a₀', 'a₁', 'a₂'].map((v) => `
          <div class="mono" style="width:2.1em;height:1.85em;display:flex;align-items:center;justify-content:center;border-radius:5px;border:1px solid #dadce0;background:#ffffff;font-size:0.9em;font-weight:700;color:#202124;">${v}</div>
        `).join('')}
      </div>
      <span class="mono" style="font-weight:700;margin-top:1.1em;">=</span>
      <div style="display:flex;flex-direction:column;gap:0.2em;margin-top:1.1em;">
        ${b.map((v) => `
          <div class="mono" style="width:2.7em;height:1.85em;display:flex;align-items:center;justify-content:center;border-radius:5px;border:1px solid #f6aea9;background:#fce8e6;font-size:0.92em;font-weight:700;color:#c5221f;">${fmtNum(v)}</div>
        `).join('')}
      </div>
    `;

    solBox.style.opacity = step >= 3 ? '1' : '0.3';
    const [a0, a1, a2] = a;
    const s1 = a1 >= 0 ? `+ ${Math.abs(a1).toFixed(2)}x` : `− ${Math.abs(a1).toFixed(2)}x`;
    const s2 = a2 >= 0 ? `+ ${Math.abs(a2).toFixed(2)}x²` : `− ${Math.abs(a2).toFixed(2)}x²`;
    solText.textContent = `a = [${a0.toFixed(2)}, ${a1.toFixed(2)}, ${a2.toFixed(2)}]ᵀ  ⇒  p(x) = ${a0.toFixed(2)} ${s1} ${s2}`;
  }

  function getPlotTransform(w, h) {
    const padL = 44, padR = 18, padT = 18, padB = 34;
    const pw = Math.max(40, w - padL - padR);
    const ph = Math.max(40, h - padT - padB);
    const xMin = -0.5, xMax = 2.5;
    const yMin = -2, yMax = 10;
    const toPx = (x, y) => [
      padL + ((x - xMin) / (xMax - xMin)) * pw,
      padT + ph - ((y - yMin) / (yMax - yMin)) * ph
    ];
    const toWorldY = (py) => yMin + ((padT + ph - py) / ph) * (yMax - yMin);
    return { padL, padR, padT, padB, pw, ph, xMin, xMax, yMin, yMax, toPx, toWorldY };
  }

  function drawPlot() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const { padL, padT, pw, ph, xMin, xMax, toPx } = getPlotTransform(w, h);
    const { a } = getSystem();

    // Grid
    ctx.strokeStyle = '#f1f3f4';
    ctx.lineWidth = 1;
    for (let y = -2; y <= 10; y += 2) {
      const [, gy] = toPx(0, y);
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + pw, gy); ctx.stroke();
      ctx.font = '600 14px "Roboto Mono", monospace';
      ctx.fillStyle = '#5f6368';
      ctx.textAlign = 'right';
      ctx.fillText(String(y), padL - 8, gy + 5);
    }
    for (let x = 0; x <= 2; x += 1) {
      const [gx] = toPx(x, 0);
      ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, padT + ph); ctx.stroke();
      ctx.font = '600 14px "Roboto Mono", monospace';
      ctx.fillStyle = '#5f6368';
      ctx.textAlign = 'center';
      ctx.fillText(String(x), gx, padT + ph + 18);
    }

    // Axes
    const [ax0, ay0] = toPx(0, 0);
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(padL, ay0); ctx.lineTo(padL + pw, ay0);
    ctx.moveTo(ax0, padT); ctx.lineTo(ax0, padT + ph);
    ctx.stroke();

    ctx.font = '700 15px "DM Sans", sans-serif';
    ctx.fillStyle = '#5f6368';
    ctx.textAlign = 'center';
    ctx.fillText('x', padL + pw / 2, padT + ph + 32);

    // Fitted parabola (visible when step >= 3)
    if (step >= 3) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, pw, ph);
      ctx.clip();

      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const x = xMin + (i / 100) * (xMax - xMin);
        const y = a[0] + a[1] * x + a[2] * x * x;
        const [px, py] = toPx(x, y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Data points
    pts.forEach((p, idx) => {
      const [px, py] = toPx(p.x, p.y);
      ctx.beginPath();
      ctx.arc(px, py, dragIdx === idx ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = '#d93025';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '700 15px "Roboto Mono", monospace';
      ctx.fillStyle = '#c5221f';
      ctx.textAlign = 'left';
      ctx.fillText(`(${p.x}, ${fmtNum(p.y)})`, px + 12, py - 8);
    });
  }

  function updateAll() {
    renderDOM();
    drawPlot();
  }

  btnS1.addEventListener('click', () => { step = 1; updateAll(); });
  btnS2.addEventListener('click', () => { step = 2; updateAll(); });
  btnS3.addEventListener('click', () => { step = 3; updateAll(); });

  container.querySelector('#vm-shuffle').addEventListener('click', () => {
    pts = [
      { x: 0, y: Math.round((Math.random() * 4 + 0.5) * 2) / 2 },
      { x: 1, y: Math.round((Math.random() * 5 + 1) * 2) / 2 },
      { x: 2, y: Math.round((Math.random() * 6 + 2) * 2) / 2 }
    ];
    step = 3;
    updateAll();
  });

  container.querySelector('#vm-reset').addEventListener('click', () => {
    pts = [{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 7 }];
    step = 1;
    updateAll();
  });

  // Vertical point dragging
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const { toPx } = getPlotTransform(rect.width, rect.height);
    dragIdx = -1;
    pts.forEach((p, idx) => {
      const [px, py] = toPx(p.x, p.y);
      if (Math.hypot(mx - px, my - py) < 18) dragIdx = idx;
    });
    if (dragIdx >= 0) canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (dragIdx < 0) return;
    const rect = canvas.getBoundingClientRect();
    const my = e.clientY - rect.top;
    const { toWorldY } = getPlotTransform(rect.width, rect.height);
    pts[dragIdx].y = Math.max(-1.5, Math.min(9.5, Math.round(toWorldY(my) * 4) / 4));
    if (step < 3) step = 3;
    updateAll();
  });

  canvas.addEventListener('pointerup', () => { dragIdx = -1; });
  canvas.addEventListener('pointercancel', () => { dragIdx = -1; });

  resizeObserver = new ResizeObserver(drawPlot);
  resizeObserver.observe(canvas.parentElement);
  updateAll();
}

export function unmount() {
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
