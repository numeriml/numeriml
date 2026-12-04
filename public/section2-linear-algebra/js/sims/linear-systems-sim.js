let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const casesHost = container.querySelector('#s02-cases-panel') || container;
  const plotHost = container.querySelector('#s02-plot-panel') || container;

  const cases = [
    {
      id: 0,
      title: 'Case 1 — Unique Solution',
      badge: 'det(A) ≠ 0',
      badgeCls: 'badge-green',
      eq1: [1, 2, 5],
      eq2: [3, -2, -1],
      insight: 'Independent constraints → lines cross at one exact point (1, 2).'
    },
    {
      id: 1,
      title: 'Case 2 — Infinite Solutions',
      badge: 'det(A) = 0',
      badgeCls: 'badge-amber',
      eq1: [1, 2, 5],
      eq2: [2, 4, 10],
      insight: 'Row 2 is 2 × Row 1 (redundant info) → identical overlapping lines.'
    },
    {
      id: 2,
      title: 'Case 3 — No Solution',
      badge: 'det(A) = 0',
      badgeCls: 'badge-red',
      eq1: [1, 2, 5],
      eq2: [2, 4, 9],
      insight: 'LHS doubled, RHS did not → parallel lines that never meet.'
    }
  ];

  let activeCase = 0;
  let b1 = 5, b2 = -1;
  let animT = 0;

  casesHost.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:0.5rem;">
      ${cases.map((c, idx) => `
        <button type="button" class="case-btn card" data-case="${idx}" style="text-align:left;cursor:pointer;padding:0.6rem 0.85rem;border:2px solid ${idx === 0 ? 'var(--accent-primary)' : 'var(--border-color)'};background:${idx === 0 ? 'var(--bg-tint-blue)' : '#ffffff'};">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:var(--fs-notes);color:var(--text-primary);">${c.title}</strong>
            <span class="badge ${c.badgeCls}" style="font-size:0.8rem;">${c.badge}</span>
          </div>
          <div class="mono" style="font-size:0.85rem;color:var(--text-primary);margin-top:0.2rem;">
            ${c.eq1[0]}x ${c.eq1[1] >= 0 ? '+' : '−'} ${Math.abs(c.eq1[1])}y = ${c.eq1[2]} &nbsp;|&nbsp; ${c.eq2[0]}x ${c.eq2[1] >= 0 ? '+' : '−'} ${Math.abs(c.eq2[1])}y = ${c.eq2[2]}
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.15rem;">${c.insight}</div>
        </button>
      `).join('')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;padding-top:0.35rem;border-top:1px solid var(--border-color);">
      <div class="slider-group">
        <div class="slider-label"><span>Tweak RHS b₁</span><span class="mono" id="ls-b1-val">5.0</span></div>
        <input type="range" id="ls-b1" min="-2" max="10" step="0.5" value="5" />
      </div>
      <div class="slider-group">
        <div class="slider-label"><span>Tweak RHS b₂</span><span class="mono" id="ls-b2-val">-1.0</span></div>
        <input type="range" id="ls-b2" min="-6" max="12" step="0.5" value="-1" />
      </div>
    </div>
  `;

  plotHost.innerHTML = `
    <div class="canvas-wrap">
      <canvas id="ls-canvas"></canvas>
    </div>
    <div id="ls-readout" class="mono" style="font-size:0.88rem;color:var(--text-primary);background:#ffffff;padding:0.45rem 0.75rem;border-radius:8px;border:1px solid var(--border-color);text-align:center;">
      A = [[1, 2], [3, -2]] • det(A) = -8 ≠ 0 • Solution: (1.00, 2.00)
    </div>
  `;

  const canvas = plotHost.querySelector('#ls-canvas');
  const ctx = canvas.getContext('2d');
  const readoutEl = plotHost.querySelector('#ls-readout');
  const slB1 = casesHost.querySelector('#ls-b1');
  const slB2 = casesHost.querySelector('#ls-b2');
  const valB1 = casesHost.querySelector('#ls-b1-val');
  const valB2 = casesHost.querySelector('#ls-b2-val');
  const caseBtns = casesHost.querySelectorAll('.case-btn');

  function selectCase(idx) {
    activeCase = idx;
    const c = cases[idx];
    b1 = c.eq1[2];
    b2 = c.eq2[2];
    slB1.value = b1;
    slB2.value = b2;
    valB1.textContent = b1.toFixed(1);
    valB2.textContent = b2.toFixed(1);
    animT = 0;

    caseBtns.forEach((b, i) => {
      b.style.borderColor = i === idx ? 'var(--accent-primary)' : 'var(--border-color)';
      b.style.background = i === idx ? 'var(--bg-tint-blue)' : '#ffffff';
    });
  }

  caseBtns.forEach((btn) => {
    btn.addEventListener('click', () => selectCase(parseInt(btn.dataset.case, 10)));
  });

  slB1.addEventListener('input', () => {
    b1 = parseFloat(slB1.value);
    valB1.textContent = b1.toFixed(1);
  });
  slB2.addEventListener('input', () => {
    b2 = parseFloat(slB2.value);
    valB2.textContent = b2.toFixed(1);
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

  function toPx(x, y, padL, padT, w, h) {
    const px = padL + ((x - (-3)) / 8) * w;
    const py = padT + h - ((y - (-3)) / 8) * h;
    return [px, py];
  }

  function drawLine(a, b, c, color, dashed, progress, padL, padT, w, h) {
    const pts = [];
    for (let x = -3; x <= 5; x += 0.25) {
      const y = (c - a * x) / b;
      pts.push([x, y]);
    }
    const maxIdx = Math.max(1, Math.floor((pts.length - 1) * progress));
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= maxIdx; i++) {
      const [px, py] = toPx(pts[i][0], pts[i][1], padL, padT, w, h);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (animT < 1) animT = Math.min(1, animT + 0.045);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      const padL = 46, padR = 20, padT = 18, padB = 38;
      const w = width - padL - padR;
      const h = Math.max(80, height - padT - padB);

      // Grid & axes (-3 to 5)
      ctx.font = '500 13px "Roboto Mono", monospace';
      for (let v = -3; v <= 5; v++) {
        const [gx] = toPx(v, 0, padL, padT, w, h);
        const [, gy] = toPx(0, v, padL, padT, w, h);

        ctx.strokeStyle = v === 0 ? '#5f6368' : '#e8eaed';
        ctx.lineWidth = v === 0 ? 1.8 : 1;
        ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, padT + h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + w, gy); ctx.stroke();

        ctx.fillStyle = '#5f6368';
        ctx.textAlign = 'center';
        ctx.fillText(String(v), gx, padT + h + 16);
        ctx.textAlign = 'right';
        ctx.fillText(String(v), padL - 8, gy + 4);
      }

      ctx.font = '700 14px "DM Sans", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.textAlign = 'center';
      ctx.fillText('x', padL + w - 10, padT + h + 32);
      ctx.fillText('y', 16, padT + 14);

      const c = cases[activeCase];
      const [a1, b1c] = c.eq1;
      const [a2, b2c] = c.eq2;
      const det = a1 * b2c - a2 * b1c;

      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, w, h);
      ctx.clip();

      drawLine(a1, b1c, b1, '#1a73e8', false, animT, padL, padT, w, h);
      const isSame = det === 0 && Math.abs(b1 * a2 - b2 * a1) < 1e-6;
      drawLine(a2, b2c, b2, '#e37400', isSame, animT, padL, padT, w, h);

      if (Math.abs(det) > 1e-6 && animT > 0.85) {
        const ix = (b1 * b2c - b2 * b1c) / det;
        const iy = (a1 * b2 - a2 * b1) / det;
        const [px, py] = toPx(ix, iy, padL, padT, w, h);

        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#188038';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '700 14px "Roboto Mono", monospace';
        ctx.fillStyle = '#188038';
        ctx.textAlign = 'left';
        ctx.fillText(`(${ix.toFixed(1)}, ${iy.toFixed(1)})`, px + 10, py - 8);
        readoutEl.textContent = `A = [[${a1}, ${b1c}], [${a2}, ${b2c}]] • det(A) = ${det} ≠ 0 • Solution: (${ix.toFixed(2)}, ${iy.toFixed(2)})`;
      } else if (det === 0) {
        if (isSame) {
          readoutEl.textContent = `A = [[${a1}, ${b1c}], [${a2}, ${b2c}]] • det(A) = 0 • Infinite Solutions (Coincident Lines)`;
        } else {
          // Parallel gap indicator
          const [p1x, p1y] = toPx(1, (b1 - a1) / b1c, padL, padT, w, h);
          const [p2x, p2y] = toPx(1, (b2 - a2) / b2c, padL, padT, w, h);
          ctx.strokeStyle = '#d93025';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.lineTo(p2x, p2y);
          ctx.stroke();
          readoutEl.textContent = `A = [[${a1}, ${b1c}], [${a2}, ${b2c}]] • det(A) = 0 • No Solution (Parallel Gap)`;
        }
      }
      ctx.restore();
    }

    rafId = requestAnimationFrame(draw);
  }

  selectCase(0);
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
    const c = container.querySelector('#s02-cases-panel');
    const p = container.querySelector('#s02-plot-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
