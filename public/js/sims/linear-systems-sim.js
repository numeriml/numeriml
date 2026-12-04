let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const casesHost = container.querySelector('#sec2-s02-cases-panel') || container;
  const plotHost = container.querySelector('#sec2-s02-plot-panel') || container;

  const systems = [
    {
      id: 0,
      label: 'System A',
      eq1Tex: '1x + 2y = 5',
      eq2Tex: '3x - 2y = -1',
      eq1: [1, 2, 5],
      eq2: [3, -2, -1],
      answer: 'Unique Solution — (1, 2)',
      badgeCls: 'badge-green',
      insight: 'Independent equations → lines cross at one exact point (1, 2).'
    },
    {
      id: 1,
      label: 'System B',
      eq1Tex: '1x + 2y = 5',
      eq2Tex: '2x + 4y = 10',
      eq1: [1, 2, 5],
      eq2: [2, 4, 10],
      answer: 'Infinite Solutions',
      badgeCls: 'badge-amber',
      insight: 'Identical overlapping lines — Row 2 is 2 × Row 1 (repeated info).'
    },
    {
      id: 2,
      label: 'System C',
      eq1Tex: '1x + 2y = 5',
      eq2Tex: '2x + 4y = 9',
      eq1: [1, 2, 5],
      eq2: [2, 4, 9],
      answer: 'No Solution',
      badgeCls: 'badge-red',
      insight: 'Parallel lines — LHS doubled, RHS did not (contradiction).'
    }
  ];

  let selectedIdx = null;
  const revealed = [false, false, false];
  let animT = 0;

  casesHost.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;">
      <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Predict the geometry before revealing:</span>
      <button type="button" class="btn" id="quiz-toggle-all">Reveal All / Reset Quiz</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:0.65rem;flex:1;justify-content:center;">
      ${systems.map((s, idx) => `
        <div class="quiz-card card" data-idx="${idx}" style="cursor:pointer;padding:0.75rem 1rem;border:2px solid var(--border-color);background:#ffffff;display:flex;flex-direction:column;gap:0.35rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:var(--fs-notes);color:var(--accent-primary);">${s.label}</strong>
            <button type="button" class="btn btn-primary reveal-btn" data-idx="${idx}" style="padding:0.25rem 0.65rem;font-size:0.82rem;">Reveal Answer</button>
          </div>
          <div class="quiz-eq" style="font-size:1.15rem;color:var(--text-primary);text-align:center;">
            $$\\begin{aligned} ${s.eq1Tex} \\\\ ${s.eq2Tex} \\end{aligned}$$
          </div>
          <div class="quiz-ans" data-idx="${idx}" style="display:none;padding-top:0.25rem;border-top:1px solid var(--border-color);">
            <span class="badge ${s.badgeCls}" style="font-size:0.82rem;">${s.answer}</span>
            <div style="font-size:0.88rem;color:var(--text-secondary);margin-top:0.2rem;">${s.insight}</div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(casesHost, {
      delimiters: [{ left: '$$', right: '$$', display: true }],
      throwOnError: false
    });
  }

  plotHost.innerHTML = `
    <div class="canvas-wrap">
      <canvas id="ls-canvas"></canvas>
    </div>
    <div id="ls-readout" class="mono" style="font-size:var(--fs-notes);color:var(--text-secondary);background:#ffffff;padding:0.4rem 0.75rem;border-radius:8px;border:1px solid var(--border-color);text-align:center;">
      Select a system &amp; click Reveal to plot
    </div>
  `;

  const canvas = plotHost.querySelector('#ls-canvas');
  const ctx = canvas.getContext('2d');
  const readoutEl = plotHost.querySelector('#ls-readout');
  const cards = casesHost.querySelectorAll('.quiz-card');

  function syncUI() {
    cards.forEach((card, i) => {
      const isSel = selectedIdx === i;
      card.style.borderColor = isSel ? 'var(--accent-primary)' : 'var(--border-color)';
      card.style.background = isSel ? 'var(--bg-tint-blue)' : '#ffffff';
      const ansEl = card.querySelector('.quiz-ans');
      const revBtn = card.querySelector('.reveal-btn');
      ansEl.style.display = revealed[i] ? 'block' : 'none';
      revBtn.textContent = revealed[i] ? 'Revealed' : 'Reveal Answer';
      revBtn.disabled = revealed[i];
    });

    if (selectedIdx === null || !revealed[selectedIdx]) {
      readoutEl.textContent = 'Select a system & click Reveal to plot';
    } else {
      const s = systems[selectedIdx];
      const det = s.eq1[0] * s.eq2[1] - s.eq2[0] * s.eq1[1];
      readoutEl.textContent = `${s.label} • det(A) = ${det} • ${s.answer}`;
    }
  }

  cards.forEach((card) => {
    const idx = parseInt(card.dataset.idx, 10);
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('reveal-btn')) return;
      selectedIdx = idx;
      animT = 0;
      syncUI();
    });
  });

  casesHost.querySelectorAll('.reveal-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.idx, 10);
      selectedIdx = idx;
      revealed[idx] = true;
      animT = 0;
      syncUI();
    });
  });

  casesHost.querySelector('#quiz-toggle-all').addEventListener('click', () => {
    const allOpen = revealed.every(Boolean);
    for (let i = 0; i < 3; i++) revealed[i] = !allOpen;
    if (allOpen) selectedIdx = null;
    else if (selectedIdx === null) selectedIdx = 0;
    animT = 0;
    syncUI();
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

  function draw() {
    if (selectedIdx !== null && revealed[selectedIdx] && animT < 1) {
      animT = Math.min(1, animT + 0.05);
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      const pad = 42;
      const plotW = Math.max(80, width - pad * 2);
      const plotH = Math.max(80, height - pad * 2);
      // Isotropic 1:1 scale
      const worldSpan = 8; // -3 to +5 (or centered around x=1, y=1)
      const ppu = Math.min(plotW, plotH) / worldSpan;
      const cx = width / 2 - 1 * ppu;
      const cy = height / 2 + 1 * ppu;
      const toPx = (x, y) => [cx + x * ppu, cy - y * ppu];

      // Grid & ticks
      ctx.font = '500 14px "Roboto Mono", monospace';
      for (let v = -4; v <= 6; v++) {
        const [gx] = toPx(v, 0);
        const [, gy] = toPx(0, v);
        if (gx >= pad - 4 && gx <= width - pad + 4) {
          ctx.strokeStyle = v === 0 ? '#5f6368' : '#e8eaed';
          ctx.lineWidth = v === 0 ? 1.8 : 1;
          ctx.beginPath(); ctx.moveTo(gx, pad); ctx.lineTo(gx, height - pad); ctx.stroke();
          ctx.fillStyle = '#5f6368';
          ctx.textAlign = 'center';
          ctx.fillText(String(v), gx, height - pad + 18);
        }
        if (gy >= pad - 4 && gy <= height - pad + 4) {
          ctx.strokeStyle = v === 0 ? '#5f6368' : '#e8eaed';
          ctx.lineWidth = v === 0 ? 1.8 : 1;
          ctx.beginPath(); ctx.moveTo(pad, gy); ctx.lineTo(width - pad, gy); ctx.stroke();
          ctx.fillStyle = '#5f6368';
          ctx.textAlign = 'right';
          ctx.fillText(String(v), pad - 8, gy + 5);
        }
      }

      if (selectedIdx === null || !revealed[selectedIdx]) {
        ctx.font = '600 15px "DM Sans", sans-serif';
        ctx.fillStyle = '#5f6368';
        ctx.textAlign = 'center';
        ctx.fillText('Select a system & click Reveal Answer', width / 2, height / 2 - 8);
      } else {
        const s = systems[selectedIdx];
        const drawLine = (eq, color, dashed) => {
          const [a, b, c] = eq;
          const x1 = -4, x2 = -4 + 10 * animT;
          const y1 = (c - a * x1) / b;
          const y2 = (c - a * x2) / b;
          const [px1, py1] = toPx(x1, y1);
          const [px2, py2] = toPx(x2, y2);
          ctx.save();
          ctx.beginPath();
          ctx.rect(pad, pad, plotW, plotH);
          ctx.clip();
          ctx.beginPath();
          ctx.moveTo(px1, py1);
          ctx.lineTo(px2, py2);
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          if (dashed) ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.restore();
        };

        drawLine(s.eq1, '#1a73e8', false);
        drawLine(s.eq2, '#e37400', selectedIdx === 1);

        if (selectedIdx === 0 && animT > 0.85) {
          const [ix, iy] = toPx(1, 2);
          ctx.beginPath();
          ctx.arc(ix, iy, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#188038';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.font = '700 15px "Roboto Mono", monospace';
          ctx.fillStyle = '#188038';
          ctx.textAlign = 'left';
          ctx.fillText('(1, 2)', ix + 10, iy - 8);
        }
      }
    }

    rafId = requestAnimationFrame(draw);
  }

  syncUI();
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
    const c = container.querySelector('#sec2-s02-cases-panel');
    const p = container.querySelector('#sec2-s02-plot-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
