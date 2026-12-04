let timerId = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const lhs = container.querySelector('#sec2-s10b-lhs') || container;
  const rhs = container.querySelector('#sec2-s10b-rhs') || container;

  // Only 2 Mystery Kernels: Box Blur & Edge Detector
  const kernels = [
    {
      id: 'blur',
      mystery: 'Mystery Kernel 1',
      name: 'Box Blur (Smoothing)',
      m: [[1/9, 1/9, 1/9], [1/9, 1/9, 1/9], [1/9, 1/9, 1/9]],
      disp: [['1/9', '1/9', '1/9'], ['1/9', '1/9', '1/9'], ['1/9', '1/9', '1/9']]
    },
    {
      id: 'edge',
      mystery: 'Mystery Kernel 2',
      name: 'Edge Detector (Laplacian)',
      m: [[-1, -1, -1], [-1, 8, -1], [-1, -1, -1]],
      disp: [['-1', '-1', '-1'], ['-1', '8', '-1'], ['-1', '-1', '-1']]
    }
  ];

  // 7x7 input patch
  const patch = [
    [20, 20, 20, 200, 200, 200, 200],
    [20, 20, 20, 200, 200, 200, 200],
    [20, 20, 20, 200, 220, 220, 200],
    [20, 20, 20, 200, 220, 220, 200],
    [20, 20, 20, 200, 200, 200, 200],
    [20, 20, 20, 200, 200, 200, 200],
    [20, 20, 20, 200, 200, 200, 200]
  ];

  let activeK = 0;
  let namesRevealed = false;
  let kernelRevealed = false;
  let stepIdx = 0; // 0..24
  let playing = true;

  lhs.innerHTML = `
    <div class="sim-controls">
      <div style="display:flex;gap:0.35rem;">
        <button type="button" class="btn" id="ck-step">Step</button>
        <button type="button" class="btn btn-primary" id="ck-play">Pause</button>
      </div>
      <span class="mono badge" id="ck-sum">Dot Product = —</span>
    </div>
    <div style="display:grid;grid-template-columns:1.2fr auto 0.65fr auto 0.9fr;align-items:center;gap:0.5rem;flex:1;min-height:0;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.3rem;">
        <span style="font-size:0.88em;font-weight:700;color:var(--text-secondary);">7×7 Input Pixels</span>
        <div id="ck-in-grid" style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;width:100%;max-width:265px;"></div>
      </div>
      <span style="font-size:1.3em;font-weight:700;color:var(--accent-primary);">*</span>
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.3rem;">
        <span style="font-size:0.88em;font-weight:700;color:var(--accent-amber);">3×3 Kernel</span>
        <div id="ck-kern-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:3px;width:100%;max-width:125px;"></div>
      </div>
      <span style="font-size:1.3em;font-weight:700;color:var(--accent-green);">=</span>
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.3rem;">
        <span style="font-size:0.88em;font-weight:700;color:var(--accent-green);">5×5 Output</span>
        <div id="ck-out-grid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:2px;width:100%;max-width:195px;"></div>
      </div>
    </div>
  `;

  rhs.innerHTML = `
    <div class="sim-controls" style="gap:0.35rem;">
      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;" id="ck-k-btns"></div>
      <div style="display:flex;gap:0.35rem;">
        <button type="button" class="btn" id="ck-reveal-names" style="font-size:0.82em;padding:0.28em 0.55em;">Reveal Kernel Name</button>
        <button type="button" class="btn" id="ck-reveal-kern" style="font-size:0.82em;padding:0.28em 0.55em;">Reveal 3×3 Kernel</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;align-items:center;">
      <div class="card-white" style="padding:0.45rem;display:flex;flex-direction:column;align-items:center;gap:0.25rem;">
        <span style="font-size:0.85em;font-weight:700;color:var(--text-primary);">Input Image (80×80)</span>
        <canvas id="ck-orig" width="80" height="80" style="width:170px;height:170px;aspect-ratio:1/1;image-rendering:pixelated;border-radius:6px;display:block;"></canvas>
      </div>
      <div class="card-white" style="padding:0.45rem;display:flex;flex-direction:column;align-items:center;gap:0.25rem;">
        <span style="font-size:0.85em;font-weight:700;color:var(--accent-primary);">Convolved Output</span>
        <canvas id="ck-out" width="80" height="80" style="width:170px;height:170px;aspect-ratio:1/1;image-rendering:pixelated;border-radius:6px;display:block;"></canvas>
      </div>
    </div>

    <div class="card-white" style="padding:0.5rem 0.75rem;display:flex;align-items:center;justify-content:space-around;gap:0.5rem;flex:1;min-height:0;">
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.2rem;">
        <span style="font-size:0.82em;font-weight:700;color:var(--text-secondary);">Live 5×5 Image Patch</span>
        <div id="ck-real-patch" style="display:grid;grid-template-columns:repeat(5,1fr);gap:2px;width:168px;"></div>
      </div>
      <span style="font-size:1.25em;font-weight:700;color:var(--accent-primary);">*</span>
      <div style="display:flex;flex-direction:column;align-items:center;gap:0.2rem;">
        <span style="font-size:0.82em;font-weight:700;color:var(--accent-amber);">3×3 Kernel</span>
        <div id="ck-real-kern" style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px;width:110px;"></div>
      </div>
      <span style="font-size:1.25em;font-weight:700;color:var(--accent-green);">=</span>
      <div style="text-align:center;">
        <div style="font-size:0.82em;font-weight:700;color:var(--text-secondary);">Output Pixel</div>
        <div class="mono" id="ck-real-out" style="font-size:1.35em;font-weight:700;color:var(--accent-green);">—</div>
      </div>
    </div>
  `;

  const inGrid = lhs.querySelector('#ck-in-grid');
  const kernGrid = lhs.querySelector('#ck-kern-grid');
  const outGrid = lhs.querySelector('#ck-out-grid');
  const sumBadge = lhs.querySelector('#ck-sum');
  const kBtnsHost = rhs.querySelector('#ck-k-btns');
  const revNameBtn = rhs.querySelector('#ck-reveal-names');
  const revKernBtn = rhs.querySelector('#ck-reveal-kern');
  const realPatchEl = rhs.querySelector('#ck-real-patch');
  const realKernEl = rhs.querySelector('#ck-real-kern');
  const realOutEl = rhs.querySelector('#ck-real-out');

  const origCanvas = rhs.querySelector('#ck-orig');
  const outCanvas = rhs.querySelector('#ck-out');
  const oCtx = origCanvas.getContext('2d');
  const outCtx = outCanvas.getContext('2d');

  const N = 80;
  let grayImg = new Float64Array(N * N);

  function renderKernelButtons() {
    kBtnsHost.innerHTML = kernels.map((k, i) => `
      <button type="button" class="btn ck-sel ${i === activeK ? 'active' : ''}" data-k="${i}" style="font-size:0.78rem;padding:0.28rem 0.5rem;">
        ${namesRevealed ? k.name : k.mystery}
      </button>
    `).join('');
    kBtnsHost.querySelectorAll('.ck-sel').forEach((b) => {
      b.addEventListener('click', () => {
        activeK = parseInt(b.dataset.k, 10);
        stepIdx = 0;
        renderKernelButtons();
        renderPatchGrids();
        applyImageConvolution();
      });
    });
  }

  function renderPatchGrids() {
    const kr = Math.floor(stepIdx / 5);
    const kc = stepIdx % 5;
    const K = kernels[activeK];

    // 7x7 input
    inGrid.innerHTML = '';
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const v = patch[r][c];
        const inWin = r >= kr && r < kr + 3 && c >= kc && c < kc + 3;
        const cell = document.createElement('div');
        cell.style.cssText = `aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-family:"Roboto Mono",monospace;font-size:12px;background:rgb(${v},${v},${v});color:${v > 120 ? '#202124' : '#ffffff'};border:${inWin ? '2px solid #1a73e8' : '1px solid #dadce0'};`;
        cell.textContent = v;
        inGrid.appendChild(cell);
      }
    }

    // 3x3 kernel (masked as ? until Reveal 3x3 Kernel clicked)
    kernGrid.innerHTML = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cell = document.createElement('div');
        cell.style.cssText = 'aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-family:"Roboto Mono",monospace;font-size:13px;font-weight:700;background:#fef7e0;color:#e37400;border:1px solid #fdd663;border-radius:3px;';
        cell.textContent = kernelRevealed ? K.disp[r][c] : '?';
        kernGrid.appendChild(cell);
      }
    }

    // 5x5 output
    outGrid.innerHTML = '';
    let activeVal = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const idx = r * 5 + c;
        let sum = 0;
        for (let dr = 0; dr < 3; dr++) {
          for (let dc = 0; dc < 3; dc++) sum += patch[r + dr][c + dc] * K.m[dr][dc];
        }
        const clamped = Math.max(0, Math.min(255, Math.round(sum)));
        if (idx === stepIdx) activeVal = clamped;
        const cell = document.createElement('div');
        const filled = idx <= stepIdx;
        cell.style.cssText = `aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-family:"Roboto Mono",monospace;font-size:12px;background:${filled ? `rgb(${clamped},${clamped},${clamped})` : '#f1f3f4'};color:${filled ? (clamped > 120 ? '#202124' : '#ffffff') : '#9aa0a6'};border:${idx === stepIdx ? '2px solid #188038' : '1px solid #dadce0'};`;
        cell.textContent = filled ? clamped : '·';
        outGrid.appendChild(cell);
      }
    }
    sumBadge.textContent = `Out[${kr},${kc}] = ${activeVal}`;

    // Real 5x5 grayscale patch from center of 80x80 image (rows 32..36, cols 34..38)
    const r0 = 32, c0 = 34;
    const subStep = stepIdx % 9; // 3x3 sliding window inside 5x5
    const sr = Math.floor(subStep / 3), sc = subStep % 3;
    realPatchEl.innerHTML = '';
    let realSum = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const val = Math.round(grayImg[(r0 + r) * N + (c0 + c)] || 0);
        const inW = r >= sr && r < sr + 3 && c >= sc && c < sc + 3;
        if (inW) realSum += val * K.m[r - sr][c - sc];
        const cell = document.createElement('div');
        cell.style.cssText = `aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-family:"Roboto Mono",monospace;font-size:11px;background:rgb(${val},${val},${val});color:${val > 120 ? '#202124' : '#ffffff'};border:${inW ? '2px solid #1a73e8' : '1px solid #dadce0'};`;
        cell.textContent = val;
        realPatchEl.appendChild(cell);
      }
    }
    realKernEl.innerHTML = '';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const kCell = document.createElement('div');
        kCell.style.cssText = 'aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-family:"Roboto Mono",monospace;font-size:12px;font-weight:700;background:#fef7e0;color:#e37400;border:1px solid #fdd663;border-radius:3px;';
        kCell.textContent = kernelRevealed ? K.disp[r][c] : '?';
        realKernEl.appendChild(kCell);
      }
    }
    realOutEl.textContent = Math.max(0, Math.min(255, Math.round(realSum)));
  }

  function applyImageConvolution() {
    const K = kernels[activeK].m;
    const imgData = outCtx.createImageData(N, N);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        let sum = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = Math.max(0, Math.min(N - 1, r + dr));
            const cc = Math.max(0, Math.min(N - 1, c + dc));
            sum += grayImg[rr * N + cc] * K[dr + 1][dc + 1];
          }
        }
        const v = Math.max(0, Math.min(255, Math.round(sum)));
        const i = (r * N + c) * 4;
        imgData.data[i] = v; imgData.data[i + 1] = v; imgData.data[i + 2] = v; imgData.data[i + 3] = 255;
      }
    }
    outCtx.putImageData(imgData, 0, 0);
  }

  function loadGrayFromOrig() {
    const d = oCtx.getImageData(0, 0, N, N);
    for (let i = 0; i < N * N; i++) {
      const lum = 0.299 * d.data[i * 4] + 0.587 * d.data[i * 4 + 1] + 0.114 * d.data[i * 4 + 2];
      grayImg[i] = lum;
      d.data[i * 4] = lum; d.data[i * 4 + 1] = lum; d.data[i * 4 + 2] = lum;
    }
    oCtx.putImageData(d, 0, 0);
    applyImageConvolution();
    renderPatchGrids();
  }

  function drawFallback() {
    const grad = oCtx.createLinearGradient(0, 0, 0, N);
    grad.addColorStop(0, '#1e293b'); grad.addColorStop(1, '#0f172a');
    oCtx.fillStyle = grad; oCtx.fillRect(0, 0, N, N);
    oCtx.fillStyle = '#ffffff'; oCtx.beginPath(); oCtx.arc(20, 20, 9, 0, Math.PI * 2); oCtx.fill();
    oCtx.fillStyle = '#f8fafc'; oCtx.fillRect(36, 18, 16, 46);
    oCtx.fillStyle = '#e2e8f0'; oCtx.fillRect(10, 54, 60, 10);
    loadGrayFromOrig();
  }

  const probe = new Image();
  probe.onload = () => { oCtx.drawImage(probe, 0, 0, N, N); loadGrayFromOrig(); };
  probe.onerror = drawFallback;
  probe.src = './assets/svd-sample.jpg';

  lhs.querySelector('#ck-step').addEventListener('click', () => { stepIdx = (stepIdx + 1) % 25; renderPatchGrids(); });
  lhs.querySelector('#ck-play').addEventListener('click', (e) => { playing = !playing; e.target.textContent = playing ? 'Pause' : 'Play'; });
  revNameBtn.addEventListener('click', () => {
    namesRevealed = !namesRevealed;
    revNameBtn.textContent = namesRevealed ? 'Hide Name' : 'Reveal Kernel Name';
    renderKernelButtons();
  });
  revKernBtn.addEventListener('click', () => {
    kernelRevealed = !kernelRevealed;
    revKernBtn.textContent = kernelRevealed ? 'Hide 3×3 Kernel' : 'Reveal 3×3 Kernel';
    renderPatchGrids();
  });

  renderKernelButtons();
  renderPatchGrids();
  timerId = setInterval(() => {
    if (playing) { stepIdx = (stepIdx + 1) % 25; renderPatchGrids(); }
  }, 450);
}

export function unmount() {
  if (timerId) clearInterval(timerId);
  timerId = null;
  if (container) {
    const l = container.querySelector('#sec2-s10b-lhs');
    const r = container.querySelector('#sec2-s10b-rhs');
    if (l) l.innerHTML = '';
    if (r) r.innerHTML = '';
  }
  container = null;
}
