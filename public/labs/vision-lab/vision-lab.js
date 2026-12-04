import { W, H, SCENARIOS, KERNEL_PRESETS, runPipeline, evaluateAllScenarios } from './solver.js';

let hostEl = null;
let rafId = null;

function drawGrayCanvas(canvas, buf, showGuide = false) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const v = Math.max(0, Math.min(255, Math.round(buf[i])));
    imgData.data[i * 4] = v;
    imgData.data[i * 4 + 1] = v;
    imgData.data[i * 4 + 2] = v;
    imgData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  if (showGuide) {
    ctx.strokeStyle = 'rgba(217, 48, 37, 0.8)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(0, H * 0.3); ctx.lineTo(W, H * 0.3);
    ctx.moveTo(0, H * 0.7); ctx.lineTo(W, H * 0.7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function mount(containerEl, options = {}) {
  hostEl = containerEl.querySelector('#lab2-sim-slide-02') || containerEl;

  const state = {
    activeScenarioId: 'S1',
    thetaDeg: 0,
    layers: [{ size: 3, preset: 'identity', weights: [...KERNEL_PRESETS.identity[3]], clipRelu: true }],
    rankK: 12,
    showGuide: true,
    scenarioStatus: { S1: 'READY', S2: 'READY', S3: 'READY', S4: 'READY' }
  };

  let lastReport = null;

  hostEl.innerHTML = `
    <div class="lab-vis-root">
      <!-- LEFT CONTROL RACK (Mirrors Lab 01) -->
      <div class="lab-vis-rack">
        <!-- Step 1: Horizon Leveler -->
        <div class="lab-vis-step">
          <div class="lab-vis-step-title">Step 1 • Horizon Leveler (Rotation θ)</div>
          <div style="display:flex;justify-content:space-between;font-size:0.9rem;font-weight:700;">
            <span>Rotation Angle θ</span>
            <span class="mono" id="lv-theta-val">0.0°</span>
          </div>
          <input type="range" id="lv-theta" min="-25" max="25" step="0.5" value="0" style="width:100%;" />
          <div style="display:flex;gap:0.25rem;flex-wrap:wrap;">
            ${[-15, -10, -5, 0, 5, 10, 15].map((d) => `<button type="button" class="lab-vis-pill lv-tp" data-deg="${d}" style="padding:0.2rem 0.45rem;font-size:0.8rem;">${d > 0 ? '+' + d : d}°</button>`).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.84rem;">
            <label style="display:flex;align-items:center;gap:0.35rem;cursor:pointer;">
              <input type="checkbox" id="lv-guide" checked /> Horizon Guide
            </label>
            <span class="mono" id="lv-rot-mat" style="font-size:0.78rem;color:#5f6368;">[1.00, 0.00; 0.00, 1.00]</span>
          </div>
        </div>

        <!-- Step 2: Chained Convolution Stack -->
        <div class="lab-vis-step">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div class="lab-vis-step-title">Step 2 • Convolution Stack</div>
            <span class="lab-vis-badge" id="lv-params-badge">Params: 9 / 49</span>
          </div>
          <div id="lv-layers-host" style="display:flex;flex-direction:column;gap:0.4rem;"></div>
          <button type="button" class="lab-vis-pill" id="lv-add-layer">+ Add Conv Layer (Max 3)</button>
        </div>

        <!-- Step 3: SVD Compression -->
        <div class="lab-vis-step">
          <div class="lab-vis-step-title">Step 3 • Truncated SVD Compression</div>
          <div style="display:flex;justify-content:space-between;font-size:0.9rem;font-weight:700;">
            <span>Rank k</span>
            <span class="mono" id="lv-k-val">12 / 40</span>
          </div>
          <input type="range" id="lv-k" min="1" max="40" step="1" value="12" style="width:100%;" />
          <canvas id="lv-spec-canvas" width="240" height="58" style="width:100%;height:58px;border:1px solid #e8eaed;border-radius:6px;background:#ffffff;"></canvas>
        </div>

        <!-- Step 4: Road Scenarios (All Clickable!) -->
        <div class="lab-vis-step">
          <div class="lab-vis-step-title">Step 4 • Dashcam Scenarios</div>
          <div class="lab-vis-sc-list">
            ${SCENARIOS.map((sc) => `
              <div class="lab-vis-sc-row ${sc.id === 'S1' ? 'active' : ''}" data-sc-row="${sc.id}">
                <span style="font-weight:700;">${sc.shortTitle}</span>
                <span class="lab-vis-badge" id="lv-row-status-${sc.id}">READY</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Bottom Action Bar -->
        <div style="display:grid;grid-template-columns:1.1fr 1fr 0.7fr 1.1fr;gap:0.35rem;flex-shrink:0;">
          <button type="button" class="lab-vis-pill active" id="lv-run">▶ Run</button>
          <button type="button" class="lab-vis-pill" id="lv-test-all">Test All 4</button>
          <button type="button" class="lab-vis-pill" id="lv-reset">Reset</button>
          <button type="button" class="lab-vis-pill active" id="lv-submit" style="background:#188038;border-color:#188038;">Submit</button>
        </div>
      </div>

      <!-- RIGHT DASHBOARD: Telemetry + 4-Stage Visual Pipeline -->
      <div class="lab-vis-dash">
        <div class="lab-vis-band-a">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">
            <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
              <strong id="lv-active-title" style="font-family:var(--font-display,sans-serif);font-size:1.05rem;">Scenario 1 • NH-44 Highway Gantry</strong>
              <span class="lab-vis-badge" id="lv-active-badge">READY</span>
              <span class="lab-vis-badge" id="lv-pass-badge">Passed: 0 / 4</span>
            </div>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
            <span class="lab-vis-badge" id="lv-psnr-badge">PSNR: — dB (Expected ≥ 16.0)</span>
            <span class="lab-vis-badge" id="lv-stor-badge">Storage: —% (Expected ≤ 50%)</span>
            <span class="lab-vis-badge" id="lv-pbudget-badge">Params: 9 (Expected ≤ 49)</span>
          </div>
          <div id="lv-hint" style="font-size:0.9rem;font-weight:600;color:#5f6368;">—</div>
        </div>

        <div class="lab-vis-strip">
          <div class="lab-vis-frame">
            <span class="lab-vis-frame-title">1. Raw Dashcam Input</span>
            <canvas id="lv-c-raw" width="${W}" height="${H}"></canvas>
          </div>
          <div class="lab-vis-frame">
            <span class="lab-vis-frame-title">2. Stage 1: Leveled (θ)</span>
            <canvas id="lv-c-aligned" width="${W}" height="${H}"></canvas>
          </div>
          <div class="lab-vis-frame">
            <span class="lab-vis-frame-title">3. Stage 2: After Conv Stack</span>
            <canvas id="lv-c-conv" width="${W}" height="${H}"></canvas>
          </div>
          <div class="lab-vis-frame">
            <span class="lab-vis-frame-title">4. Stage 3: Final SVD Upload</span>
            <canvas id="lv-c-svd" width="${W}" height="${H}"></canvas>
          </div>
        </div>
      </div>

      <!-- Submit Modal -->
      <div class="lab-vis-modal" id="lv-modal" style="display:none;">
        <div class="lab-vis-modal-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="font-family:var(--font-display,sans-serif);font-size:1.25rem;margin:0;" id="lv-modal-title">Lab 02 Submitted</h3>
            <button type="button" class="lab-vis-pill" id="lv-modal-close">✕</button>
          </div>
          <div id="lv-modal-body" style="font-size:0.95rem;"></div>
          <pre id="lv-modal-json" class="mono" style="background:#f8f9fa;border:1px solid #dadce0;border-radius:8px;padding:0.65rem;font-size:0.8rem;max-height:160px;overflow:auto;"></pre>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="lab-vis-pill active" id="lv-copy-json">Copy Result JSON</button>
          </div>
        </div>
      </div>
    </div>
  `;

  function scheduleRender() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(renderAll);
  }

  function renderLayersUI() {
    const host = hostEl.querySelector('#lv-layers-host');
    host.innerHTML = state.layers.map((layer, idx) => `
      <div style="border:1px solid #dadce0;border-radius:8px;padding:0.4rem 0.5rem;background:#ffffff;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.25rem;margin-bottom:0.25rem;flex-wrap:wrap;">
          <strong style="font-size:0.84rem;">Layer ${idx + 1}</strong>
          <select class="lv-lsize" data-idx="${idx}" style="font-size:0.82rem;padding:0.15rem;">
            <option value="3" ${layer.size === 3 ? 'selected' : ''}>3×3</option>
            <option value="5" ${layer.size === 5 ? 'selected' : ''}>5×5</option>
          </select>
          <select class="lv-lpreset" data-idx="${idx}" style="font-size:0.82rem;padding:0.15rem;">
            <option value="" ${!layer.preset ? 'selected' : ''}>Custom</option>
            ${Object.entries(KERNEL_PRESETS).map(([k, v]) => `<option value="${k}" ${layer.preset === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
          <button type="button" class="lab-vis-pill lv-lnorm" data-idx="${idx}" style="font-size:0.75rem;padding:0.15rem 0.4rem;">Norm</button>
          ${state.layers.length > 1 ? `<button type="button" class="lab-vis-pill lv-ldel" data-idx="${idx}" style="font-size:0.75rem;padding:0.15rem 0.4rem;color:#d93025;">✕</button>` : ''}
        </div>
        <div class="lab-vis-kgrid" style="grid-template-columns:repeat(${layer.size}, 1fr);">
          ${layer.weights.map((w, wi) => `<input type="number" step="0.05" class="lv-lw" data-idx="${idx}" data-wi="${wi}" value="${Number(w.toFixed(2))}" />`).join('')}
        </div>
      </div>
    `).join('');

    host.querySelectorAll('.lv-lsize').forEach((sel) => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.idx);
        const sz = Number(sel.value);
        state.layers[i].size = sz;
        state.layers[i].preset = 'identity';
        state.layers[i].weights = [...KERNEL_PRESETS.identity[sz]];
        renderLayersUI();
        scheduleRender();
      });
    });

    host.querySelectorAll('.lv-lpreset').forEach((sel) => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.idx);
        const key = sel.value;
        if (!key || !KERNEL_PRESETS[key]) return;
        const sz = state.layers[i].size;
        state.layers[i].preset = key;
        state.layers[i].weights = [...(KERNEL_PRESETS[key][sz] || KERNEL_PRESETS.identity[sz])];
        renderLayersUI();
        scheduleRender();
      });
    });

    host.querySelectorAll('.lv-lnorm').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        const sum = state.layers[i].weights.reduce((a, b) => a + b, 0) || 1;
        state.layers[i].preset = '';
        state.layers[i].weights = state.layers[i].weights.map((w) => w / sum);
        renderLayersUI();
        scheduleRender();
      });
    });

    host.querySelectorAll('.lv-ldel').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.layers.splice(Number(btn.dataset.idx), 1);
        renderLayersUI();
        scheduleRender();
      });
    });

    host.querySelectorAll('.lv-lw').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.idx);
        state.layers[i].preset = '';
        state.layers[i].weights[Number(inp.dataset.wi)] = parseFloat(inp.value) || 0;
        scheduleRender();
      });
    });
  }

  function renderAll(testAll = false) {
    const sc = SCENARIOS.find((s) => s.id === state.activeScenarioId) || SCENARIOS[0];
    const cfg = { thetaDeg: state.thetaDeg, layers: state.layers, rankK: state.rankK };
    const res = runPipeline(sc.id, cfg);

    if (testAll) {
      SCENARIOS.forEach((s) => {
        const r = runPipeline(s.id, cfg);
        state.scenarioStatus[s.id] = r.passed ? 'PASS' : 'FAIL';
      });
    } else {
      state.scenarioStatus[sc.id] = res.passed ? 'PASS' : 'FAIL';
    }

    hostEl.querySelectorAll('[data-sc-row]').forEach((row) => {
      row.classList.toggle('active', row.dataset.scRow === state.activeScenarioId);
    });
    SCENARIOS.forEach((s) => {
      const st = state.scenarioStatus[s.id];
      const b = hostEl.querySelector(`#lv-row-status-${s.id}`);
      b.textContent = st;
      b.className = `lab-vis-badge ${st === 'PASS' ? 'pass' : st === 'FAIL' ? 'fail' : ''}`;
    });

    drawGrayCanvas(hostEl.querySelector('#lv-c-raw'), res.raw, state.showGuide);
    drawGrayCanvas(hostEl.querySelector('#lv-c-aligned'), res.aligned, false);
    drawGrayCanvas(hostEl.querySelector('#lv-c-conv'), res.convolved, false);
    drawGrayCanvas(hostEl.querySelector('#lv-c-svd'), res.compressed, false);

    hostEl.querySelector('#lv-theta-val').textContent = `${state.thetaDeg.toFixed(1)}°`;
    const m = res.rotMatrix;
    hostEl.querySelector('#lv-rot-mat').textContent = `[${m[0].toFixed(2)}, ${m[1].toFixed(2)}; ${m[2].toFixed(2)}, ${m[3].toFixed(2)}]`;
    hostEl.querySelector('#lv-k-val').textContent = `${state.rankK} / 40`;

    hostEl.querySelector('#lv-active-title').textContent = sc.title;
    const ab = hostEl.querySelector('#lv-active-badge');
    ab.textContent = res.passed ? 'PASS' : 'FAIL';
    ab.className = `lab-vis-badge ${res.passed ? 'pass' : 'fail'}`;

    const passCount = Object.values(state.scenarioStatus).filter((v) => v === 'PASS').length;
    const pb = hostEl.querySelector('#lv-pass-badge');
    pb.textContent = `Passed: ${passCount} / 4`;
    pb.className = `lab-vis-badge ${passCount === 4 ? 'pass' : 'fail'}`;

    const psnrB = hostEl.querySelector('#lv-psnr-badge');
    psnrB.textContent = `PSNR: ${res.metrics.psnrDb.toFixed(1)} dB (Expected ≥ ${sc.targetPsnr})`;
    psnrB.className = `lab-vis-badge ${res.checks.passPsnr ? 'pass' : 'fail'}`;

    const storB = hostEl.querySelector('#lv-stor-badge');
    storB.textContent = `Storage: ${res.metrics.storagePct.toFixed(1)}% (Expected ≤ ${sc.maxStoragePct}%)`;
    storB.className = `lab-vis-badge ${res.checks.passStorage ? 'pass' : 'fail'}`;

    const pB = hostEl.querySelector('#lv-pbudget-badge');
    pB.textContent = `Params: ${res.metrics.totalParams} (Expected ≤ ${sc.maxParams})`;
    pB.className = `lab-vis-badge ${res.checks.passParams ? 'pass' : 'fail'}`;

    const pRack = hostEl.querySelector('#lv-params-badge');
    pRack.textContent = `Params: ${res.metrics.totalParams} / ${sc.maxParams}`;
    pRack.className = `lab-vis-badge ${res.checks.passParams ? 'pass' : 'fail'}`;

    hostEl.querySelector('#lv-hint').textContent = sc.hint;

    // Spectrum mini-chart
    const specC = hostEl.querySelector('#lv-spec-canvas');
    const sCtx = specC.getContext('2d');
    sCtx.fillStyle = '#ffffff'; sCtx.fillRect(0, 0, specC.width, specC.height);
    const maxS = res.singularValues[0] || 1;
    const barW = specC.width / 40;
    res.singularValues.forEach((sv, i) => {
      const bh = (sv / maxS) * (specC.height - 6);
      sCtx.fillStyle = i < state.rankK ? '#1a73e8' : '#dadce0';
      sCtx.fillRect(i * barW, specC.height - bh, Math.max(1, barW - 1), bh);
    });
    sCtx.strokeStyle = '#d93025'; sCtx.lineWidth = 2;
    sCtx.beginPath(); sCtx.moveTo(state.rankK * barW, 0); sCtx.lineTo(state.rankK * barW, specC.height); sCtx.stroke();
  }

  hostEl.querySelector('#lv-theta').addEventListener('input', (e) => { state.thetaDeg = parseFloat(e.target.value); scheduleRender(); });
  hostEl.querySelectorAll('.lv-tp').forEach((b) => {
    b.addEventListener('click', () => {
      state.thetaDeg = parseFloat(b.dataset.deg);
      hostEl.querySelector('#lv-theta').value = String(state.thetaDeg);
      scheduleRender();
    });
  });
  hostEl.querySelector('#lv-guide').addEventListener('change', (e) => { state.showGuide = e.target.checked; scheduleRender(); });
  hostEl.querySelector('#lv-k').addEventListener('input', (e) => { state.rankK = parseInt(e.target.value, 10); scheduleRender(); });
  hostEl.querySelector('#lv-add-layer').addEventListener('click', () => {
    if (state.layers.length >= 3) return;
    state.layers.push({ size: 3, preset: 'identity', weights: [...KERNEL_PRESETS.identity[3]], clipRelu: true });
    renderLayersUI();
    scheduleRender();
  });

  hostEl.querySelectorAll('[data-sc-row]').forEach((row) => {
    row.addEventListener('click', () => {
      state.activeScenarioId = row.dataset.scRow;
      scheduleRender();
    });
  });

  hostEl.querySelector('#lv-run').addEventListener('click', () => renderAll(false));
  hostEl.querySelector('#lv-test-all').addEventListener('click', () => renderAll(true));
  hostEl.querySelector('#lv-reset').addEventListener('click', () => {
    state.thetaDeg = 0;
    state.layers = [{ size: 3, preset: 'identity', weights: [...KERNEL_PRESETS.identity[3]], clipRelu: true }];
    state.rankK = 12;
    state.scenarioStatus = { S1: 'READY', S2: 'READY', S3: 'READY', S4: 'READY' };
    hostEl.querySelector('#lv-theta').value = '0';
    hostEl.querySelector('#lv-k').value = '12';
    renderLayersUI();
    renderAll(false);
  });

  const modal = hostEl.querySelector('#lv-modal');
  hostEl.querySelector('#lv-submit').addEventListener('click', () => {
    renderAll(true);
    const cfg = { thetaDeg: state.thetaDeg, layers: state.layers, rankK: state.rankK };
    lastReport = evaluateAllScenarios({ S1: cfg, S2: cfg, S3: cfg, S4: cfg });
    if (typeof options.onComplete === 'function') options.onComplete(lastReport);
    hostEl.querySelector('#lv-modal-title').textContent = `Lab 02 Evaluated (${lastReport.passedCount}/4 Passed)`;
    hostEl.querySelector('#lv-modal-body').innerHTML = `<strong>Score:</strong> ${lastReport.score} / 100`;
    hostEl.querySelector('#lv-modal-json').textContent = JSON.stringify(lastReport, null, 2);
    modal.style.display = 'flex';
  });

  hostEl.querySelector('#lv-modal-close').addEventListener('click', () => { modal.style.display = 'none'; });
  hostEl.querySelector('#lv-copy-json').addEventListener('click', async () => {
    if (!lastReport) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2));
      const b = hostEl.querySelector('#lv-copy-json');
      b.textContent = 'Copied!';
      setTimeout(() => { b.textContent = 'Copy Result JSON'; }, 1400);
    } catch (_) {}
  });

  renderLayersUI();
  renderAll(false);
}

export function unmount() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (hostEl) { hostEl.innerHTML = ''; hostEl = null; }
}
