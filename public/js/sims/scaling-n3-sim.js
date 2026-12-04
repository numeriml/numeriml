let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const calcHost = container.querySelector('#sec2-s13-calc') || container;
  const chartHost = container.querySelector('#sec2-s13-chart-panel') || container;

  calcHost.innerHTML = `
    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
      <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Unknowns N:</span>
      <button class="btn n3-btn" data-n="1000" type="button">1k</button>
      <button class="btn n3-btn" data-n="10000" type="button">10k</button>
      <button class="btn n3-btn" data-n="50000" type="button">50k</button>
      <button class="btn n3-btn" data-n="100000" type="button">100k</button>
      <button class="btn active n3-btn" data-n="1000000" type="button">1M</button>
    </div>

    <div class="slider-group">
      <div class="slider-label"><span>N (1 Laptop Core @ 20 GFLOP/s FP64)</span><span class="mono" id="n3-val">1,000,000</span></div>
      <input type="range" id="n3-sl" min="3" max="6" step="0.05" value="6" />
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.7rem;">
      <div class="card" style="background:var(--bg-tint-red);border-color:#f6aea9;border-top:4px solid var(--accent-red);padding:0.75rem;">
        <div style="font-size:0.85rem;font-weight:700;color:var(--accent-red);">Solve Time</div>
        <div class="mono" id="n3-time" style="font-size:clamp(1.4rem,2.2vw,2rem);font-weight:700;color:var(--text-primary);margin-top:0.2rem;">1.06 Years</div>
      </div>
      <div class="card" style="background:var(--bg-tint-amber);border-color:#fdd663;border-top:4px solid var(--accent-amber);padding:0.75rem;">
        <div style="font-size:0.85rem;font-weight:700;color:var(--accent-amber);">RAM Required (8N²)</div>
        <div class="mono" id="n3-ram" style="font-size:clamp(1.4rem,2.2vw,2rem);font-weight:700;color:var(--text-primary);margin-top:0.2rem;">8.0 TB</div>
      </div>
    </div>

    <div class="card mono" id="n3-flops" style="padding:0.45rem 0.75rem;font-size:0.88rem;text-align:center;color:var(--text-secondary);">
      Operations (⅔ N³): 6.67 × 10^17 FLOPs
    </div>
  `;

  chartHost.innerHTML = `
    <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);text-align:center;">O(N³) Solve Time vs. Number of Unknowns N</div>
    <div class="canvas-wrap">
      <canvas id="n3-canvas"></canvas>
    </div>
  `;

  const sl = calcHost.querySelector('#n3-sl');
  const valEl = calcHost.querySelector('#n3-val');
  const timeEl = calcHost.querySelector('#n3-time');
  const ramEl = calcHost.querySelector('#n3-ram');
  const flopsEl = calcHost.querySelector('#n3-flops');
  const btns = calcHost.querySelectorAll('.n3-btn');
  const canvas = chartHost.querySelector('#n3-canvas');
  const ctx = canvas.getContext('2d');

  let curN = 1000000;
  let width = 0, height = 0, dpr = 1;

  function formatTime(sec) {
    if (sec >= 31536000) return `${(sec / 31536000).toFixed(2)} Years`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(1)} Days`;
    if (sec >= 3600) return `${(sec / 3600).toFixed(2)} hrs`;
    return `${sec.toFixed(2)} sec`;
  }

  function formatBytes(b) {
    if (b >= 1e12) return `${(b / 1e12).toFixed(1)} TB`;
    if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`;
    if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`;
    return `${(b / 1e3).toFixed(1)} KB`;
  }

  function formatSci(num) {
    const exp = Math.floor(Math.log10(num));
    return `${(num / Math.pow(10, exp)).toFixed(2)} × 10^${exp}`;
  }

  function drawChart() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const padL = 64, padR = 24, padT = 22, padB = 42;
    const w = width - padL - padR;
    const h = Math.max(60, height - padT - padB);

    // Log-log plot: x = log10(N) in [3..6], y = log10(sec) in [-2..8]
    const toPx = (n) => {
      const lx = Math.log10(n);
      const sec = ((2 / 3) * Math.pow(n, 3)) / 20e9;
      const ly = Math.max(-2, Math.min(8, Math.log10(sec)));
      return [
        padL + ((lx - 3) / 3) * w,
        padT + h - ((ly - (-2)) / 10) * h
      ];
    };

    // Axes
    ctx.strokeStyle = '#5f6368';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + h); ctx.lineTo(padL + w, padT + h); ctx.stroke();

    ctx.font = '600 14px "Roboto", sans-serif';
    ctx.fillStyle = '#202124';
    ctx.textAlign = 'center';
    ctx.fillText('Unknowns N', padL + w / 2, padT + h + 34);

    ctx.font = '500 13px "Roboto Mono", monospace';
    [1000, 10000, 100000, 1000000].forEach((n, i) => {
      const [px] = toPx(n);
      ctx.fillStyle = '#5f6368';
      ctx.fillText(['1k', '10k', '100k', '1M'][i], px, padT + h + 16);
    });

    // O(N^3) Curve
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const n = Math.pow(10, 3 + (i / 60) * 3);
      const [px, py] = toPx(n);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#d93025';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Milestone Callouts
    [
      { n: 10000, label: '10k → 33s' },
      { n: 100000, label: '100k → 9.3h' },
      { n: 1000000, label: '1M → 1.06y' }
    ].forEach((m) => {
      const [px, py] = toPx(m.n);
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#202124'; ctx.fill();
      ctx.font = '700 13px "Roboto Mono", monospace';
      ctx.fillStyle = '#202124';
      ctx.textAlign = m.n === 1000000 ? 'right' : 'left';
      ctx.fillText(m.label, px + (m.n === 1000000 ? -8 : 8), py - 8);
    });

    // Live Highlight Marker
    const [cx, cy] = toPx(curN);
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#1a73e8'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  }

  function update(N) {
    curN = N;
    valEl.textContent = Math.round(N).toLocaleString('en-US');
    const flops = (2 / 3) * Math.pow(N, 3);
    const sec = flops / 20e9;
    const ram = 8 * N * N;
    timeEl.textContent = formatTime(sec);
    ramEl.textContent = formatBytes(ram);
    flopsEl.textContent = `Operations (⅔ N³): ${formatSci(flops)} FLOPs`;
    drawChart();
  }

  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const N = parseInt(btn.dataset.n, 10);
      sl.value = Math.log10(N);
      update(N);
    });
  });

  sl.addEventListener('input', () => {
    btns.forEach((b) => b.classList.remove('active'));
    update(Math.pow(10, parseFloat(sl.value)));
  });

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawChart();
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  update(1000000);
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const c = container.querySelector('#sec2-s13-calc');
    const p = container.querySelector('#sec2-s13-chart-panel');
    if (c) c.innerHTML = '';
    if (p) p.innerHTML = '';
  }
  container = null;
}
