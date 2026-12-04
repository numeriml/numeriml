let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="sim-controls" style="border-bottom:1px solid var(--border-color);padding-bottom:0.5rem;">
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
        <button class="btn active preset-btn" data-n="1" data-t="3" type="button">1B Model (Default)</button>
        <button class="btn preset-btn" data-n="8" data-t="15" type="button">8B (Llama-class)</button>
        <button class="btn preset-btn" data-n="70" data-t="15" type="button">70B Model</button>
        <button class="btn preset-btn" data-n="175" data-t="0.3" type="button">175B (GPT-3)</button>
      </div>
      <div class="mono" style="font-size:0.95rem;font-weight:700;color:var(--accent-primary);">Compute ≈ 6 · N · T</div>
    </div>

    <div class="grid-45-55" style="gap:1.25rem;align-items:stretch;">
      <!-- LEFT: Compact Sliders -->
      <div class="card-white" style="display:flex;flex-direction:column;gap:0.5rem;padding:0.85rem;justify-content:center;">
        <div class="slider-group">
          <div class="slider-label"><span>Parameters (N)</span><span class="mono" id="out-n">1.0 B</span></div>
          <input type="range" id="in-n" min="0.5" max="200" step="0.5" value="1" />
        </div>
        <div class="slider-group">
          <div class="slider-label"><span>Training Tokens (T)</span><span class="mono" id="out-t">3.0 T</span></div>
          <input type="range" id="in-t" min="0.5" max="15" step="0.5" value="3" />
        </div>
        <div class="slider-group">
          <div class="slider-label"><span>Hardware Peak</span></div>
          <select id="in-hw" class="btn" style="width:100%;justify-content:flex-start;">
            <option value="989" selected>H100 BF16 Dense (989 TFLOPs)</option>
            <option value="1979">H100 FP8 / Sparse (1979 TFLOPs)</option>
            <option value="312">A100 BF16 (312 TFLOPs)</option>
          </select>
        </div>
        <div class="slider-group">
          <div class="slider-label"><span>Model FLOPs Utilization (MFU)</span><span class="mono" id="out-mfu">30%</span></div>
          <input type="range" id="in-mfu" min="15" max="60" step="1" value="30" />
        </div>
        <div class="slider-group">
          <div class="slider-label"><span>GPU Cluster Size</span><span class="mono" id="out-gpus">1 GPU</span></div>
          <input type="range" id="in-gpus" min="0" max="10" step="1" value="0" />
        </div>
        <div class="slider-group">
          <div class="slider-label"><span>Rental Cost / GPU-Hour</span><span class="mono" id="out-cost">₹250/hr</span></div>
          <input type="range" id="in-cost" min="150" max="500" step="10" value="250" />
        </div>
      </div>

      <!-- RIGHT: Strict Visual Hierarchy (2 Hero KPIs Top, 4 Compact Metrics Bottom) -->
      <div style="display:flex;flex-direction:column;gap:0.85rem;justify-content:center;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.85rem;flex:1.2;">
          <div class="card-white" style="background:var(--bg-tint-amber);border-color:#fdd663;border-top:4px solid var(--accent-amber);display:flex;flex-direction:column;justify-content:center;padding:1.1rem;">
            <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Estimated Training Cost (INR)</div>
            <div class="mono" id="kpi-inr" style="font-size:clamp(1.7rem,2.5vw,2.3rem);font-weight:700;color:var(--accent-amber);margin-top:0.3rem;">—</div>
          </div>

          <div class="card-white" style="background:var(--bg-tint-green);border-color:#a8dab5;border-top:4px solid var(--accent-green);display:flex;flex-direction:column;justify-content:center;padding:1.1rem;">
            <div style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">Total Training Time (Wall-Clock)</div>
            <div class="mono" id="kpi-time" style="font-size:clamp(1.7rem,2.5vw,2.3rem);font-weight:700;color:var(--accent-green);margin-top:0.3rem;">—</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
          <div class="card-white" style="padding:0.65rem 0.85rem;">
            <div style="font-size:0.82rem;color:var(--text-secondary);">Total Compute (6·N·T)</div>
            <div class="mono" id="kpi-flops" style="font-size:1rem;font-weight:700;color:var(--accent-primary);margin-top:0.15rem;">—</div>
          </div>
          <div class="card-white" style="padding:0.65rem 0.85rem;">
            <div style="font-size:0.82rem;color:var(--text-secondary);">Effective Speed / GPU</div>
            <div class="mono" id="kpi-eff" style="font-size:1rem;font-weight:700;color:var(--text-primary);margin-top:0.15rem;">—</div>
          </div>
          <div class="card-white" style="padding:0.65rem 0.85rem;">
            <div style="font-size:0.82rem;color:var(--text-secondary);">Memory (FP16 / Train)</div>
            <div class="mono" id="kpi-mem" style="font-size:0.95rem;font-weight:700;color:var(--accent-red);margin-top:0.15rem;">—</div>
          </div>
          <div class="card-white" style="padding:0.65rem 0.85rem;">
            <div style="font-size:0.82rem;color:var(--text-secondary);">Total GPU-Hours</div>
            <div class="mono" id="kpi-gpuh" style="font-size:1rem;font-weight:700;color:var(--text-primary);margin-top:0.15rem;">—</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const inN = container.querySelector('#in-n');
  const inT = container.querySelector('#in-t');
  const inHw = container.querySelector('#in-hw');
  const inMfu = container.querySelector('#in-mfu');
  const inGpus = container.querySelector('#in-gpus');
  const inCost = container.querySelector('#in-cost');

  const outN = container.querySelector('#out-n');
  const outT = container.querySelector('#out-t');
  const outMfu = container.querySelector('#out-mfu');
  const outGpus = container.querySelector('#out-gpus');
  const outCost = container.querySelector('#out-cost');

  const kpiFlops = container.querySelector('#kpi-flops');
  const kpiEff = container.querySelector('#kpi-eff');
  const kpiMem = container.querySelector('#kpi-mem');
  const kpiGpuh = container.querySelector('#kpi-gpuh');
  const kpiTime = container.querySelector('#kpi-time');
  const kpiInr = container.querySelector('#kpi-inr');

  function formatSci(num) {
    const exp = Math.floor(Math.log10(num));
    const mant = num / Math.pow(10, exp);
    return `${mant.toFixed(2)} × 10^${exp}`;
  }

  function formatTime(hours) {
    if (hours >= 8760) return `${(hours / 8760).toFixed(2)} Years`;
    if (hours >= 24) return `${(hours / 24).toFixed(1)} Days`;
    return `${hours.toFixed(1)} Hours`;
  }

  function formatINR(inr) {
    if (inr >= 1e7) return `₹${(inr / 1e7).toFixed(2)} Crores`;
    if (inr >= 1e5) return `₹${(inr / 1e5).toFixed(2)} Lakhs`;
    return `₹${Math.round(inr).toLocaleString('en-IN')}`;
  }

  function update() {
    const N_b = parseFloat(inN.value);
    const T_t = parseFloat(inT.value);
    const peakTflops = parseFloat(inHw.value);
    const mfu = parseFloat(inMfu.value) / 100;
    const numGpus = Math.pow(2, parseInt(inGpus.value, 10));
    const costPerHr = parseFloat(inCost.value);

    outN.textContent = `${N_b.toFixed(1)} B`;
    outT.textContent = `${T_t.toFixed(1)} T`;
    outMfu.textContent = `${Math.round(mfu * 100)}%`;
    outGpus.textContent = `${numGpus} ${numGpus === 1 ? 'GPU' : 'GPUs'}`;
    outCost.textContent = `₹${costPerHr}/hr`;

    const N = N_b * 1e9;
    const T = T_t * 1e12;
    const totalFlops = 6 * N * T;
    const effTflops = peakTflops * mfu;
    const gpuHours = totalFlops / (effTflops * 1e12 * 3600);
    const wallHours = gpuHours / numGpus;
    const totalINR = gpuHours * costPerHr;

    const weightsGB = 2 * N_b;
    const trainGB = 16 * N_b;
    const min80Gpus = Math.ceil(trainGB / 80);

    kpiFlops.textContent = `${formatSci(totalFlops)} FLOPs`;
    kpiEff.textContent = `${effTflops.toFixed(1)} TFLOPs`;
    kpiMem.textContent = `${weightsGB.toFixed(0)} GB / ${trainGB.toFixed(0)} GB (${min80Gpus}×80GB)`;
    kpiGpuh.textContent = `${Math.round(gpuHours).toLocaleString('en-IN')} hrs`;
    kpiTime.textContent = formatTime(wallHours);
    kpiInr.textContent = formatINR(totalINR);
  }

  [inN, inT, inHw, inMfu, inGpus, inCost].forEach((el) => {
    el.addEventListener('input', update);
  });

  container.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      inN.value = btn.dataset.n;
      inT.value = btn.dataset.t;
      update();
    });
  });

  update();
}

export function unmount() {
  if (container) container.innerHTML = '';
  container = null;
}
