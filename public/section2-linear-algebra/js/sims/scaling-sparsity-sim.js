let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const calcHost = container.querySelector('#s04-calc-panel') || container;
  const spyHost = container.querySelector('#s04-spy-panel') || container;

  calcHost.innerHTML = `
    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;">
      <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Matrix Size N:</span>
      <button class="btn n-btn" data-n="1000" type="button">1,000</button>
      <button class="btn n-btn" data-n="10000" type="button">10,000</button>
      <button class="btn n-btn" data-n="100000" type="button">100,000</button>
      <button class="btn active n-btn" data-n="1000000" type="button">1,000,000</button>
    </div>

    <div class="slider-group" style="margin-top:0.35rem;">
      <div class="slider-label"><span>Unknowns N (1 CPU @ 20 GFLOP/s FP64)</span><span class="mono" id="ss-n-out">1,000,000</span></div>
      <input type="range" id="ss-n-sl" min="3" max="6" step="0.1" value="6" />
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;flex:1;align-items:stretch;">
      <div class="card" style="background:var(--bg-tint-red);border-color:#f6aea9;border-top:4px solid var(--accent-red);display:flex;flex-direction:column;justify-content:center;gap:0.35rem;">
        <div style="font-size:var(--fs-notes);font-weight:700;color:var(--accent-red);">Dense LU (2/3 N³)</div>
        <div class="mono" id="ss-dense-time" style="font-size:clamp(1.3rem,2vw,1.8rem);font-weight:700;color:var(--text-primary);">—</div>
        <div class="mono" id="ss-dense-ram" style="font-size:var(--fs-notes);color:var(--text-secondary);">RAM: —</div>
      </div>

      <div class="card" style="background:var(--bg-tint-green);border-color:#a8dab5;border-top:4px solid var(--accent-green);display:flex;flex-direction:column;justify-content:center;gap:0.35rem;">
        <div style="font-size:var(--fs-notes);font-weight:700;color:var(--accent-green);">Sparse 3D Mesh (7 nnz/row)</div>
        <div class="mono" id="ss-sparse-time" style="font-size:clamp(1.3rem,2vw,1.8rem);font-weight:700;color:var(--text-primary);">—</div>
        <div class="mono" id="ss-sparse-ram" style="font-size:var(--fs-notes);color:var(--text-secondary);">RAM: —</div>
      </div>
    </div>
  `;

  spyHost.innerHTML = `
    <div class="sim-controls">
      <div style="display:flex;gap:0.4rem;">
        <button class="btn" id="btn-spy-dense" type="button">Dense (100% Full)</button>
        <button class="btn active" id="btn-spy-sparse" type="button">Physics Sparse (Banded)</button>
      </div>
      <span class="badge badge-green" id="spy-badge">99.999% Zeros</span>
    </div>
    <div class="canvas-wrap">
      <canvas id="spy-canvas"></canvas>
    </div>
    <div style="font-size:0.88rem;color:var(--text-secondary);text-align:center;">
      In physical meshes, each node only interacts with its immediate neighbors!
    </div>
  `;

  const nSl = calcHost.querySelector('#ss-n-sl');
  const nOut = calcHost.querySelector('#ss-n-out');
  const dTimeEl = calcHost.querySelector('#ss-dense-time');
  const dRamEl = calcHost.querySelector('#ss-dense-ram');
  const sTimeEl = calcHost.querySelector('#ss-sparse-time');
  const sRamEl = calcHost.querySelector('#ss-sparse-ram');
  const nBtns = calcHost.querySelectorAll('.n-btn');

  const canvas = spyHost.querySelector('#spy-canvas');
  const ctx = canvas.getContext('2d');
  const btnDense = spyHost.querySelector('#btn-spy-dense');
  const btnSparse = spyHost.querySelector('#btn-spy-sparse');
  const spyBadge = spyHost.querySelector('#spy-badge');

  let isSparse = true;

  function formatTime(sec) {
    if (sec >= 31536000) return `${(sec / 31536000).toFixed(2)} years`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(1)} days`;
    if (sec >= 3600) return `${(sec / 3600).toFixed(1)} hrs`;
    return `${sec.toFixed(2)} s`;
  }

  function formatBytes(bytes) {
    if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)} TB`;
    if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
    if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
    return `${(bytes / 1e3).toFixed(1)} KB`;
  }

  function updateCalc(N) {
    nOut.textContent = Math.round(N).toLocaleString('en-US');

    const denseFlops = (2 / 3) * Math.pow(N, 3);
    const denseSec = denseFlops / 20e9;
    const denseRam = 8 * N * N;

    const sparseRam = 88 * N; // (12 * 7 + 4) * N
    const sparseSec = (500 * 24 * N) / 10e9;

    dTimeEl.textContent = formatTime(denseSec);
    dRamEl.textContent = `RAM: ${formatBytes(denseRam)}`;
    sTimeEl.textContent = formatTime(sparseSec);
    sRamEl.textContent = `RAM: ${formatBytes(sparseRam)}`;
  }

  nBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      nBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const N = parseInt(btn.dataset.n, 10);
      nSl.value = Math.log10(N);
      updateCalc(N);
    });
  });

  nSl.addEventListener('input', () => {
    nBtns.forEach((b) => b.classList.remove('active'));
    const N = Math.pow(10, parseFloat(nSl.value));
    updateCalc(N);
  });

  let width = 0, height = 0, dpr = 1;
  function drawSpy() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (width <= 0 || height <= 0) return;

    const size = Math.min(width, height) - 36;
    const ox = (width - size) / 2;
    const oy = (height - size) / 2;
    const M = 32;
    const cell = size / M;

    ctx.strokeStyle = '#dadce0';
    ctx.strokeRect(ox, oy, size, size);

    for (let r = 0; r < M; r++) {
      for (let c = 0; c < M; c++) {
        const nz = !isSparse || Math.abs(r - c) <= 1 || Math.abs(r - c) === 6;
        if (nz) {
          ctx.fillStyle = isSparse ? '#1a73e8' : '#d93025';
          ctx.fillRect(ox + c * cell + 0.5, oy + r * cell + 0.5, cell - 1, cell - 1);
        }
      }
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSpy();
  }

  btnDense.addEventListener('click', () => {
    isSparse = false;
    btnDense.classList.add('active');
    btnSparse.classList.remove('active');
    spyBadge.textContent = '0% Zeros (Dense)';
    spyBadge.className = 'badge badge-red';
    drawSpy();
  });

  btnSparse.addEventListener('click', () => {
    isSparse = true;
    btnSparse.classList.add('active');
    btnDense.classList.remove('active');
    spyBadge.textContent = '99.999% Zeros';
    spyBadge.className = 'badge badge-green';
    drawSpy();
  });

  updateCalc(1000000);
  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement);
  resize();
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) {
    const c = container.querySelector('#s04-calc-panel');
    const s = container.querySelector('#s04-spy-panel');
    if (c) c.innerHTML = '';
    if (s) s.innerHTML = '';
  }
  container = null;
}
