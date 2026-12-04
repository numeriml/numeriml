let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="sim-controls" style="border-bottom:1px solid var(--border-color);padding-bottom:0.45rem;gap:0.5rem;">
      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-secondary);">Rank k:</span>
        <button class="btn svd-k-btn" data-k="2" type="button">k=2</button>
        <button class="btn svd-k-btn" data-k="5" type="button">k=5</button>
        <button class="btn active svd-k-btn" data-k="10" type="button">k=10</button>
        <button class="btn svd-k-btn" data-k="20" type="button">k=20</button>
        <button class="btn svd-k-btn" data-k="40" type="button">k=40</button>
      </div>
      <div style="display:flex;align-items:center;gap:0.65rem;flex:1;max-width:260px;">
        <input type="range" id="svd-k-sl" min="1" max="40" step="1" value="10" />
        <button class="btn btn-primary" id="svd-upload-btn" type="button" style="white-space:nowrap;">Upload Any Photo</button>
        <input type="file" id="svd-file-in" accept="image/*" style="display:none;" />
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.65rem;flex-shrink:0;">
      <div class="card" style="padding:0.45rem 0.75rem;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:0.85rem;color:var(--text-secondary);">Rank Kept</span>
        <span class="mono" id="svd-kpi-k" style="font-weight:700;color:var(--accent-primary);">10 / 80</span>
      </div>
      <div class="card" style="padding:0.45rem 0.75rem;background:var(--bg-tint-green);border-color:#a8dab5;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:0.85rem;color:var(--text-primary);font-weight:600;">Storage Saved</span>
        <span class="mono" id="svd-kpi-save" style="font-weight:700;color:var(--accent-green);">74.8%</span>
      </div>
      <div class="card" style="padding:0.45rem 0.75rem;display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:0.85rem;color:var(--text-secondary);">Energy Retained</span>
        <span class="mono" id="svd-kpi-eng" style="font-weight:700;color:var(--accent-amber);">—</span>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr 0.9fr;gap:0.75rem;flex:1;min-height:0;align-items:stretch;">
      <div class="card" data-asset-name="svd-sample" style="position:relative;overflow:hidden;padding:0.4rem;display:flex;flex-direction:column;gap:0.25rem;align-items:center;justify-content:center;">
        <span style="font-size:0.85rem;font-weight:700;color:var(--text-primary);">Original (80×80)</span>
        <canvas id="svd-orig-canvas" style="width:100%;height:100%;max-height:100%;object-fit:contain;image-rendering:pixelated;"></canvas>
      </div>
      <div class="card" style="padding:0.4rem;display:flex;flex-direction:column;gap:0.25rem;align-items:center;justify-content:center;">
        <span style="font-size:0.85rem;font-weight:700;color:var(--accent-primary);" id="svd-recon-title">Rank-10 Compressed</span>
        <canvas id="svd-recon-canvas" style="width:100%;height:100%;max-height:100%;object-fit:contain;image-rendering:pixelated;"></canvas>
      </div>
      <div class="card" style="padding:0.4rem;display:flex;flex-direction:column;gap:0.25rem;">
        <span style="font-size:0.85rem;font-weight:700;color:var(--text-secondary);text-align:center;">Singular Values σ_i</span>
        <div class="canvas-wrap" style="border:none;">
          <canvas id="svd-decay-canvas"></canvas>
        </div>
      </div>
    </div>
  `;

  const origCanvas = container.querySelector('#svd-orig-canvas');
  const reconCanvas = container.querySelector('#svd-recon-canvas');
  const decayCanvas = container.querySelector('#svd-decay-canvas');
  const oCtx = origCanvas.getContext('2d');
  const rCtx = reconCanvas.getContext('2d');
  const dCtx = decayCanvas.getContext('2d');

  const kSl = container.querySelector('#svd-k-sl');
  const kpiK = container.querySelector('#svd-kpi-k');
  const kpiSave = container.querySelector('#svd-kpi-save');
  const kpiEng = container.querySelector('#svd-kpi-eng');
  const reconTitle = container.querySelector('#svd-recon-title');
  const fileIn = container.querySelector('#svd-file-in');
  const uploadBtn = container.querySelector('#svd-upload-btn');

  const N = 80;
  origCanvas.width = N;
  origCanvas.height = N;
  reconCanvas.width = N;
  reconCanvas.height = N;

  let svdData = null; // { U, S, V, totalEnergy }
  let currentK = 10;

  // Compute real Jacobi SVD of square N x N matrix A (row-major Float64Array)
  function computeSVD(A) {
    // Form G = A^T * A (symmetric N x N)
    const G = new Float64Array(N * N);
    for (let i = 0; i < N; i++) {
      for (let j = i; j < N; j++) {
        let sum = 0;
        for (let r = 0; r < N; r++) sum += A[r * N + i] * A[r * N + j];
        G[i * N + j] = sum;
        G[j * N + i] = sum;
      }
    }

    // Jacobi eigen-decomposition of G = V * diag(S^2) * V^T
    const V = new Float64Array(N * N);
    for (let i = 0; i < N; i++) V[i * N + i] = 1;

    const sweeps = 8;
    for (let sw = 0; sw < sweeps; sw++) {
      for (let p = 0; p < N - 1; p++) {
        for (let q = p + 1; q < N; q++) {
          const gpq = G[p * N + q];
          if (Math.abs(gpq) < 1e-6) continue;
          const tau = (G[q * N + q] - G[p * N + p]) / (2 * gpq);
          const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
          const c = 1 / Math.sqrt(1 + t * t);
          const s = t * c;

          const app = G[p * N + p], aqq = G[q * N + q];
          G[p * N + p] = c * c * app - 2 * s * c * gpq + s * s * aqq;
          G[q * N + q] = s * s * app + 2 * s * c * gpq + c * c * aqq;
          G[p * N + q] = 0;
          G[q * N + p] = 0;

          for (let r = 0; r < N; r++) {
            if (r !== p && r !== q) {
              const grp = G[r * N + p], grq = G[r * N + q];
              G[r * N + p] = c * grp - s * grq;
              G[p * N + r] = G[r * N + p];
              G[r * N + q] = s * grp + c * grq;
              G[q * N + r] = G[r * N + q];
            }
            const vrp = V[r * N + p], vrq = V[r * N + q];
            V[r * N + p] = c * vrp - s * vrq;
            V[r * N + q] = s * vrp + c * vrq;
          }
        }
      }
    }

    // Extract & sort singular values descending
    const pairs = Array.from({ length: N }, (_, i) => ({
      idx: i,
      s: Math.sqrt(Math.max(0, G[i * N + i]))
    })).sort((a, b) => b.s - a.s);

    const S = new Float64Array(N);
    const Vsorted = new Float64Array(N * N);
    const U = new Float64Array(N * N);
    let totalEnergy = 0;

    for (let k = 0; k < N; k++) {
      const srcIdx = pairs[k].idx;
      S[k] = pairs[k].s;
      totalEnergy += S[k] * S[k];
      for (let r = 0; r < N; r++) Vsorted[r * N + k] = V[r * N + srcIdx];

      if (S[k] > 1e-6) {
        for (let r = 0; r < N; r++) {
          let sum = 0;
          for (let c = 0; c < N; c++) sum += A[r * N + c] * Vsorted[c * N + k];
          U[r * N + k] = sum / S[k];
        }
      }
    }

    return { U, S, V: Vsorted, totalEnergy };
  }

  function renderRank(k) {
    if (!svdData) return;
    currentK = k;
    const { U, S, V, totalEnergy } = svdData;

    const imgData = rCtx.createImageData(N, N);
    const R = new Float64Array(N * N);
    for (let comp = 0; comp < k; comp++) {
      const sig = S[comp];
      for (let r = 0; r < N; r++) {
        const uVal = U[r * N + comp] * sig;
        for (let c = 0; c < N; c++) {
          R[r * N + c] += uVal * V[c * N + comp];
        }
      }
    }

    for (let i = 0; i < N * N; i++) {
      const v = Math.max(0, Math.min(255, Math.round(R[i])));
      imgData.data[i * 4] = v;
      imgData.data[i * 4 + 1] = v;
      imgData.data[i * 4 + 2] = v;
      imgData.data[i * 4 + 3] = 255;
    }
    rCtx.putImageData(imgData, 0, 0);

    let keptEnergy = 0;
    for (let i = 0; i < k; i++) keptEnergy += S[i] * S[i];
    const pctSaved = (1 - (k * (N + N + 1)) / (N * N)) * 100;
    const pctEng = totalEnergy > 0 ? (keptEnergy / totalEnergy) * 100 : 100;

    kpiK.textContent = `${k} / ${N}`;
    kpiSave.textContent = `${pctSaved.toFixed(1)}%`;
    kpiEng.textContent = `${pctEng.toFixed(1)}%`;
    reconTitle.textContent = `Rank-${k} Compressed`;
    drawDecay();
  }

  function drawDecay() {
    if (!svdData) return;
    const rect = decayCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width, h = rect.height;
    decayCanvas.width = Math.floor(w * dpr);
    decayCanvas.height = Math.floor(h * dpr);
    dCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    dCtx.fillStyle = '#ffffff';
    dCtx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const padL = 32, padR = 10, padT = 10, padB = 24;
    const pw = w - padL - padR;
    const ph = Math.max(40, h - padT - padB);
    const maxS = svdData.S[0] || 1;

    dCtx.strokeStyle = '#5f6368';
    dCtx.beginPath(); dCtx.moveTo(padL, padT); dCtx.lineTo(padL, padT + ph); dCtx.lineTo(padL + pw, padT + ph); dCtx.stroke();

    for (let i = 0; i < 40; i++) {
      const bx = padL + (i / 40) * pw;
      const bh = (svdData.S[i] / maxS) * ph;
      dCtx.fillStyle = i < currentK ? '#1a73e8' : '#dadce0';
      dCtx.fillRect(bx, padT + ph - bh, Math.max(2, pw / 44), bh);
    }

    dCtx.font = '600 11px "Roboto", sans-serif';
    dCtx.fillStyle = '#5f6368';
    dCtx.textAlign = 'center';
    dCtx.fillText('Component Index i (1–40)', padL + pw / 2, padT + ph + 18);
  }

  function loadMatrixFromCanvas() {
    const imgData = oCtx.getImageData(0, 0, N, N);
    const A = new Float64Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const lum = 0.299 * imgData.data[i * 4] + 0.587 * imgData.data[i * 4 + 1] + 0.114 * imgData.data[i * 4 + 2];
      A[i] = lum;
      imgData.data[i * 4] = lum;
      imgData.data[i * 4 + 1] = lum;
      imgData.data[i * 4 + 2] = lum;
    }
    oCtx.putImageData(imgData, 0, 0);
    svdData = computeSVD(A);
    renderRank(currentK);
  }

  function drawFallbackSample() {
    // Rich high-contrast built-in geometric campus/lighthouse scene
    const grad = oCtx.createLinearGradient(0, 0, 0, N);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.65, '#94a3b8');
    grad.addColorStop(1, '#0f172a');
    oCtx.fillStyle = grad;
    oCtx.fillRect(0, 0, N, N);

    oCtx.fillStyle = '#ffffff';
    oCtx.beginPath(); oCtx.arc(20, 20, 9, 0, Math.PI * 2); oCtx.fill();

    // Campus clock tower / lighthouse
    oCtx.fillStyle = '#f8fafc';
    oCtx.fillRect(36, 18, 16, 46);
    oCtx.fillStyle = '#334155';
    oCtx.beginPath(); oCtx.moveTo(32, 18); oCtx.lineTo(44, 6); oCtx.lineTo(56, 18); oCtx.closePath(); oCtx.fill();
    oCtx.fillStyle = '#0f172a';
    oCtx.fillRect(41, 24, 6, 8);
    oCtx.fillRect(41, 38, 6, 8);
    oCtx.fillStyle = '#e2e8f0';
    oCtx.fillRect(10, 52, 60, 12);
    loadMatrixFromCanvas();
  }

  // Try ./assets/svd-sample.jpg first, else fallback
  const probe = new Image();
  probe.onload = () => {
    oCtx.drawImage(probe, 0, 0, N, N);
    loadMatrixFromCanvas();
  };
  probe.onerror = drawFallbackSample;
  probe.src = './assets/svd-sample.jpg';

  uploadBtn.addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', () => {
    const f = fileIn.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      oCtx.drawImage(img, 0, 0, N, N);
      loadMatrixFromCanvas();
    };
    img.src = URL.createObjectURL(f);
  });

  kSl.addEventListener('input', () => {
    container.querySelectorAll('.svd-k-btn').forEach((b) => b.classList.remove('active'));
    renderRank(parseInt(kSl.value, 10));
  });

  container.querySelectorAll('.svd-k-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.svd-k-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const k = parseInt(btn.dataset.k, 10);
      kSl.value = k;
      renderRank(k);
    });
  });

  resizeObserver = new ResizeObserver(drawDecay);
  resizeObserver.observe(decayCanvas.parentElement);
}

export function unmount() {
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) container.innerHTML = '';
  container = null;
}
