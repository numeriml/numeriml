let timerId = null;
let physSlot = null;
let mlSlot = null;

export function mount(containerEl) {
  physSlot = containerEl.querySelector('#sec1-s11-phys-slot') || containerEl;
  mlSlot = containerEl.querySelector('#sec1-s11-ml-slot');

  const pairs = [
    { c: '0°C', f: '32°F' },
    { c: '20°C', f: '68°F' },
    { c: '37°C', f: '98.6°F' },
    { c: '100°C', f: '212°F' }
  ];

  const physHTML = `
    <div class="card-white" style="width:100%;display:flex;flex-direction:column;justify-content:space-between;padding:0;overflow:hidden;border-top:4px solid var(--accent-primary);">
      <div style="background:var(--bg-tint-blue);padding:0.75rem 1.15rem;border-bottom:1px solid #aecbfa;">
        <h3 style="color:var(--accent-primary);font-size:1.25rem;">Classical Physics</h3>
        <div style="font-size:var(--fs-notes);color:var(--text-secondary);">Known rule $\\rightarrow$ Compute output</div>
      </div>
      <div style="padding:1rem 1.15rem;display:flex;flex-direction:column;gap:0.85rem;flex:1;justify-content:center;">
        <div style="display:grid;grid-template-columns:1fr auto 1.4fr auto 1fr;align-items:center;gap:0.55rem;text-align:center;">
          <div class="card" style="padding:0.75rem;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">Input</div>
            <div class="mono" id="phys-in" style="font-size:2rem;font-weight:700;color:var(--accent-primary);margin-top:0.2rem;">0°C</div>
          </div>
          <span style="font-size:1.6rem;font-weight:700;color:var(--accent-primary);">→</span>
          <div class="card" style="padding:0.75rem;background:var(--bg-tint-blue);border-color:#aecbfa;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">Known Formula</div>
            <div class="mono" style="font-size:1.55rem;font-weight:700;color:var(--text-primary);margin-top:0.2rem;">F = (9/5)C + 32</div>
          </div>
          <span style="font-size:1.6rem;font-weight:700;color:var(--accent-primary);">→</span>
          <div class="card" style="padding:0.75rem;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">Output</div>
            <div class="mono" id="phys-out" style="font-size:2rem;font-weight:700;color:var(--text-primary);margin-top:0.2rem;">32°F</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-around;font-size:1.2rem;color:var(--text-secondary);background:var(--bg-surface);padding:0.65rem;border-radius:8px;border:1px solid var(--border-color);" id="phys-table"></div>
      </div>
    </div>
  `;

  const mlHTML = `
    <div class="card-white" style="width:100%;display:flex;flex-direction:column;justify-content:space-between;padding:0;overflow:hidden;border-top:4px solid var(--accent-green);">
      <div style="background:var(--bg-tint-green);padding:0.75rem 1.15rem;border-bottom:1px solid #a8dab5;">
        <h3 style="color:var(--accent-green);font-size:1.25rem;">Machine Learning</h3>
        <div style="font-size:var(--fs-notes);color:var(--text-secondary);">Input + Output data $\\rightarrow$ Learn function $f_\\theta(x)$</div>
      </div>
      <div style="padding:1rem 1.15rem;display:flex;flex-direction:column;gap:0.85rem;flex:1;justify-content:center;">
        <div style="display:grid;grid-template-columns:1.1fr auto 1.3fr auto 1.1fr;align-items:center;gap:0.55rem;text-align:center;">
          <div class="card" style="padding:0.75rem;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">Data Pairs</div>
            <div class="mono" id="ml-pair" style="font-size:1.7rem;font-weight:700;color:var(--text-primary);margin-top:0.2rem;">0°C, 32°F</div>
          </div>
          <span style="font-size:1.6rem;font-weight:700;color:var(--accent-green);">→</span>
          <div class="card" style="padding:0.75rem;background:var(--bg-tint-green);border-color:#a8dab5;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">ML Training</div>
            <div class="mono" id="ml-weights" style="font-size:1.5rem;font-weight:700;color:var(--accent-green);margin-top:0.2rem;">w→1.80, b→32.0</div>
          </div>
          <span style="font-size:1.6rem;font-weight:700;color:var(--accent-green);">→</span>
          <div class="card" style="padding:0.75rem;">
            <div style="font-size:1.25rem;font-weight:700;color:var(--text-secondary);">Learned Rule</div>
            <div class="mono" style="font-size:1.55rem;font-weight:700;color:var(--accent-green);margin-top:0.2rem;">f(x) = wx + b</div>
          </div>
        </div>
        <div style="text-align:center;font-size:1.15rem;color:var(--text-secondary);background:var(--bg-surface);padding:0.65rem;border-radius:8px;border:1px solid var(--border-color);">
          Gradient Descent minimizes error across all pairs until <span class="mono" style="color:var(--text-primary);font-weight:600;">w ≈ 1.80, b ≈ 32.0</span>
        </div>
      </div>
    </div>
  `;

  if (mlSlot) {
    physSlot.innerHTML = physHTML;
    mlSlot.innerHTML = mlHTML;
  } else {
    containerEl.innerHTML = physHTML + mlHTML;
  }

  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(containerEl, {
      delimiters: [{ left: '$', right: '$', display: false }],
      throwOnError: false
    });
  }

  const physIn = containerEl.querySelector('#phys-in');
  const physOut = containerEl.querySelector('#phys-out');
  const physTable = containerEl.querySelector('#phys-table');
  const mlPair = containerEl.querySelector('#ml-pair');
  const mlWeights = containerEl.querySelector('#ml-weights');

  let step = 0;
  const weightSteps = [
    'w=1.20, b=18.0',
    'w=1.55, b=26.5',
    'w=1.74, b=30.8',
    'w=1.80, b=32.0'
  ];

  function tick() {
    const p = pairs[step % pairs.length];
    physIn.textContent = p.c;
    physOut.textContent = p.f;
    mlPair.textContent = `${p.c}, ${p.f}`;
    mlWeights.textContent = weightSteps[step % weightSteps.length];

    physTable.innerHTML = pairs
      .map((item, i) =>
        `<span class="mono" style="${i === step % pairs.length ? 'color:var(--accent-primary);font-weight:700;' : ''}">${item.c} → ${item.f}</span>`
      )
      .join('');
    step++;
  }

  tick();
  timerId = setInterval(tick, 1400);
}

export function unmount() {
  if (timerId) clearInterval(timerId);
  timerId = null;
  if (physSlot) physSlot.innerHTML = '';
  if (mlSlot) mlSlot.innerHTML = '';
  physSlot = null;
  mlSlot = null;
}
