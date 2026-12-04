let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.7rem;justify-content:space-between;gap:0.42rem;">
      <div>
        <div style="font-size:var(--fs-notes);font-weight:700;color:var(--accent-primary);">Atmosphere Over India (3,000 × 3,000 × 20 km)</div>
        <div style="font-size:0.82rem;color:var(--text-secondary);">5 physical unknowns per cell (T, p, u, v, w)</div>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.32rem;">
        <button type="button" class="btn active gr-btn" data-res="1" style="justify-content:space-between;padding:0.42rem 0.65rem;">
          <span>1× Baseline (10×10×1 km)</span><span class="mono">9M unknowns</span>
        </button>
        <button type="button" class="btn gr-btn" data-res="2" style="justify-content:space-between;padding:0.42rem 0.65rem;">
          <span>2× Finer (5×5×0.5 km)</span><span class="mono">72M unknowns (8×)</span>
        </button>
        <button type="button" class="btn gr-btn" data-res="4" style="justify-content:space-between;padding:0.42rem 0.65rem;">
          <span>4× Finer (2.5×2.5×0.25 km)</span><span class="mono">576M unknowns (64×)</span>
        </button>
      </div>

      <div class="card" style="padding:0.55rem 0.7rem;background:#f8f9fa;border:1px solid #dadce0;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.28rem;">
          <span style="font-size:0.78rem;font-weight:700;color:var(--text-primary);text-transform:uppercase;letter-spacing:0.04em;">How We Get These Numbers</span>
          <span class="mono badge" id="gr-jump-badge" style="font-size:0.74rem;">1× Baseline</span>
        </div>
        <div class="mono" id="gr-breakdown" style="font-size:0.78rem;line-height:1.45;color:var(--text-primary);">
          <div>N<sub>x</sub> = 3000 / 10 = <b>300</b>, N<sub>y</sub> = 3000 / 10 = <b>300</b>, N<sub>z</sub> = 20 / 1 = <b>20</b></div>
          <div>N<sub>cells</sub> = 300 × 300 × 20 = <b style="color:var(--accent-primary);">1,800,000 (1.8M)</b></div>
          <div>Unknowns = 1.8M × 5 scalars = <b style="color:var(--accent-red);">9,000,000 (9M)</b></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.55rem;">
        <div class="card" style="padding:0.45rem;text-align:center;">
          <div style="font-size:0.76rem;color:var(--text-secondary);">3D Grid Cells</div>
          <div class="mono" id="gr-cells" style="font-size:1.15rem;font-weight:700;color:var(--accent-primary);">1.8M</div>
        </div>
        <div class="card" style="padding:0.45rem;text-align:center;background:var(--bg-tint-red);border-color:#f6aea9;">
          <div style="font-size:0.76rem;color:var(--accent-red);font-weight:700;">Time-Stepped Compute</div>
          <div class="mono" id="gr-compute" style="font-size:1.15rem;font-weight:700;color:var(--accent-red);">1×</div>
        </div>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.75rem;">
      <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);text-align:center;">Unknowns Explosion: 9M → 72M → 576M</div>
      <div class="canvas-wrap">
        <canvas id="gr-canvas"></canvas>
      </div>
    </div>
  `;

  const cellsEl = container.querySelector('#gr-cells');
  const compEl = container.querySelector('#gr-compute');
  const breakdownEl = container.querySelector('#gr-breakdown');
  const jumpBadgeEl = container.querySelector('#gr-jump-badge');
  const canvas = container.querySelector('#gr-canvas');
  const ctx = canvas.getContext('2d');

  let activeFactor = 1;
  const revealed = new Set([1]);
  let width = 0, height = 0, dpr = 1;

  function updateBreakdown(f) {
    const dx = 10 / f;
    const dz = 1 / f;
    const nx = 300 * f;
    const ny = 300 * f;
    const nz = 20 * f;
    const cells = nx * ny * nz;
    const cellsM = cells / 1e6;
    const unknownsM = cellsM * 5;
    const unknownsCount = cells * 5;
    const compMult = Math.pow(f, 4);
    const spaceMult = Math.pow(f, 3);

    cellsEl.textContent = `${cellsM.toFixed(1)}M`;
    compEl.textContent = `${compMult}×`;

    if (f === 1) {
      jumpBadgeEl.textContent = '1× Baseline';
      jumpBadgeEl.style.background = '#e8f0fe';
      jumpBadgeEl.style.color = '#1a73e8';
    } else if (f === 2) {
      jumpBadgeEl.textContent = '(2×)³ = 8× Unknowns';
      jumpBadgeEl.style.background = '#fef7e0';
      jumpBadgeEl.style.color = '#b06000';
    } else {
      jumpBadgeEl.textContent = '(4×)³ = 64× Unknowns';
      jumpBadgeEl.style.background = '#fce8e6';
      jumpBadgeEl.style.color = '#c5221f';
    }

    breakdownEl.innerHTML = `
      <div>N<sub>x</sub> = 3000 / ${dx} = <b>${nx.toLocaleString()}</b>, N<sub>y</sub> = 3000 / ${dx} = <b>${ny.toLocaleString()}</b>, N<sub>z</sub> = 20 / ${dz} = <b>${nz}</b></div>
      <div>N<sub>cells</sub> = ${nx.toLocaleString()} × ${ny.toLocaleString()} × ${nz} = <b style="color:var(--accent-primary);">${cells.toLocaleString()} (${cellsM.toFixed(1)}M)</b></div>
      <div>Unknowns = ${cellsM.toFixed(1)}M × 5 = <b style="color:var(--accent-red);">${unknownsCount.toLocaleString()} (${unknownsM.toFixed(0)}M • ${spaceMult}×)</b></div>
    `;
  }

  function drawChart() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const padL = 56, padR = 20, padT = 26, padB = 38;
    const w = width - padL - padR, h = Math.max(60, height - padT - padB);

    ctx.strokeStyle = '#5f6368';
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + h); ctx.lineTo(padL + w, padT + h); ctx.stroke();

    const bars = [
      { f: 1, label: '1× (9M)', val: 9, color: '#1a73e8' },
      { f: 2, label: '2× (72M)', val: 72, color: '#e37400' },
      { f: 4, label: '4× (576M)', val: 576, color: '#d93025' }
    ];
    const barW = w / 5;

    bars.forEach((b, i) => {
      const bx = padL + (i + 0.5) * (w / 3) - barW / 2;
      const bh = (b.val / 620) * h;
      const isShown = revealed.has(b.f);
      ctx.fillStyle = isShown ? (b.f === activeFactor ? b.color : `${b.color}aa`) : `${b.color}1f`;
      ctx.fillRect(bx, padT + h - bh, barW, bh);

      ctx.font = '700 13px "DM Sans", sans-serif';
      ctx.fillStyle = isShown ? '#202124' : '#9aa0a6';
      ctx.textAlign = 'center';
      ctx.fillText(isShown ? b.label : `${b.f}× (?)`, bx + barW / 2, padT + h + 20);
      ctx.fillText(isShown ? `${b.val}M` : '?', bx + barW / 2, padT + h - bh - 6);
    });
  }

  container.querySelectorAll('.gr-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.gr-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeFactor = parseInt(btn.dataset.res, 10);
      revealed.add(activeFactor);
      updateBreakdown(activeFactor);
      drawChart();
    });
  });

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = Math.max(200, Math.floor(rect.width));
    height = Math.max(120, Math.floor(rect.height));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawChart();
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  updateBreakdown(1);
  resize();
}

export function unmount() {
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
