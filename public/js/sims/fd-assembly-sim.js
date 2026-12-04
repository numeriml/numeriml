let autoTimer = null;
let container = null;

const ROWS = [
  {
    idx: 0,
    node: 'T₁',
    eqText: '−2·T₁ + 1·T₂ + 0·T₃ + 0·T₄ + 0·T₅ = 0',
    coeffs: ['-2', '1', '0', '0', '0'],
    rhs: '0'
  },
  {
    idx: 1,
    node: 'T₂',
    eqText: '1·T₁ − 2·T₂ + 1·T₃ + 0·T₄ + 0·T₅ = 0',
    coeffs: ['1', '-2', '1', '0', '0'],
    rhs: '0'
  },
  {
    idx: 2,
    node: 'T₃',
    eqText: '0·T₁ + 1·T₂ − 2·T₃ + 1·T₄ + 0·T₅ = 0',
    coeffs: ['0', '1', '-2', '1', '0'],
    rhs: '0'
  },
  {
    idx: 3,
    node: 'T₄',
    eqText: '0·T₁ + 0·T₂ + 1·T₃ − 2·T₄ + 1·T₅ = 0',
    coeffs: ['0', '0', '1', '-2', '1'],
    rhs: '0'
  },
  {
    idx: 4,
    node: 'T₅',
    eqText: '0·T₁ + 0·T₂ + 0·T₃ + 1·T₄ − 2·T₅ = 0',
    coeffs: ['0', '0', '0', '1', '-2'],
    rhs: '0'
  }
];

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white sim-panel" style="padding:0.7rem 0.85rem;justify-content:space-between;gap:0.45rem;">
      <div>
        <div style="font-size:1em;font-weight:700;color:var(--text-primary);margin-bottom:0.25rem;">
          5-Point Rod &amp; Stencil Equations
        </div>
        <svg id="fa-rod-svg" viewBox="0 0 460 66" style="width:100%;height:74px;display:block;background:#f8f9fa;border:1px solid #dadce0;border-radius:8px;">
          <line x1="46" y1="36" x2="414" y2="36" stroke="#aecbfa" stroke-width="6" stroke-linecap="round"/>
          ${[0, 1, 2, 3, 4].map((i) => {
            const cx = 46 + i * 92;
            return `
              <g class="fa-node" data-idx="${i}" style="cursor:pointer;">
                <circle id="fa-dot-${i}" cx="${cx}" cy="36" r="11" fill="#ffffff" stroke="#5f6368" stroke-width="2.2"/>
                <text x="${cx}" y="17" text-anchor="middle" font-size="13" font-weight="700" fill="#202124" font-family="DM Sans, sans-serif">T${i + 1}</text>
              </g>
            `;
          }).join('')}
        </svg>
      </div>

      <div id="fa-eq-list" style="display:flex;flex-direction:column;gap:0.35rem;flex:1;justify-content:center;">
        ${ROWS.map((r) => `
          <div id="fa-eq-${r.idx}" data-idx="${r.idx}" style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;padding:0.48em 0.75em;border-radius:8px;border:1px solid #dadce0;background:#f8f9fa;opacity:0.35;cursor:pointer;transition:all 0.2s;font-size:1.05em;">
            <span class="mono" style="font-weight:700;color:#1a73e8;flex-shrink:0;">${r.node}</span>
            <span class="mono" style="font-weight:600;color:#202124;white-space:nowrap;">${r.eqText}</span>
          </div>
        `).join('')}
      </div>

      <div class="sim-controls" style="gap:0.4rem;">
        <div style="display:flex;gap:0.4rem;">
          <button type="button" class="btn btn-primary" id="fa-next">Next Row (0/5)</button>
          <button type="button" class="btn" id="fa-auto">Auto-Assemble</button>
          <button type="button" class="btn" id="fa-reset">Reset</button>
        </div>
        <span class="mono badge" id="fa-status">Click Next Row</span>
      </div>
    </div>

    <div class="card sim-panel" style="padding:0.7rem 0.85rem;justify-content:space-between;gap:0.45rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:1em;font-weight:700;color:var(--text-primary);">Assembled Matrix: A · T = b</span>
        <span class="mono badge" id="fa-band-badge">5 × 5 Tridiagonal</span>
      </div>

      <div style="display:flex;align-items:center;justify-content:center;gap:0.55rem;flex:1;">
        <!-- 5x5 Matrix A -->
        <div style="display:flex;flex-direction:column;gap:0.24em;font-size:1.15em;">
          <div style="display:grid;grid-template-columns:2.8em repeat(5, 2.3em);gap:0.22rem;text-align:center;">
            <span></span>
            ${['T₁', 'T₂', 'T₃', 'T₄', 'T₅'].map((h) => `<span class="mono" style="font-size:0.85em;font-weight:700;color:var(--text-secondary);">${h}</span>`).join('')}
          </div>
          ${ROWS.map((r) => `
            <div id="fa-mat-row-${r.idx}" style="display:grid;grid-template-columns:2.8em repeat(5, 2.3em);gap:0.22rem;align-items:center;">
              <span class="mono" style="font-size:0.82em;font-weight:700;color:var(--text-secondary);">Eq ${r.idx + 1}</span>
              ${r.coeffs.map((_, cIdx) => `
                <div id="fa-cell-${r.idx}-${cIdx}" class="mono" style="height:2.05em;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid #dadce0;background:#ffffff;font-weight:700;color:transparent;transition:all 0.2s;">
                  ·
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>

        <span class="mono" style="font-size:var(--fs-main);font-weight:700;color:var(--text-secondary);margin-top:1.3em;">·</span>

        <!-- Vector T -->
        <div style="display:flex;flex-direction:column;gap:0.24em;margin-top:1.3em;font-size:1.15em;">
          ${['T₁', 'T₂', 'T₃', 'T₄', 'T₅'].map((t) => `
            <div class="mono" style="width:2.2em;height:2.05em;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid #aecbfa;background:#e8f0fe;font-weight:700;color:#174ea6;">${t}</div>
          `).join('')}
        </div>

        <span class="mono" style="font-size:var(--fs-main);font-weight:700;color:var(--text-secondary);margin-top:1.3em;">=</span>

        <!-- Vector b -->
        <div style="display:flex;flex-direction:column;gap:0.24em;margin-top:1.3em;font-size:1.15em;">
          ${ROWS.map((r) => `
            <div id="fa-rhs-${r.idx}" class="mono" style="width:2.1em;height:2.05em;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid #dadce0;background:#ffffff;font-weight:700;color:transparent;transition:all 0.2s;">·</div>
          `).join('')}
        </div>
      </div>

      <div class="card" style="padding:0.42rem 0.65rem;background:#ffffff;font-size:0.92em;color:var(--text-secondary);text-align:center;">
        Notice the clean <strong style="color:#1a73e8;">1</strong> · <strong style="color:#d93025;">−2</strong> · <strong style="color:#1a73e8;">1</strong> tridiagonal stencil across all 5 rows!
      </div>
    </div>
  `;

  let revealedCount = 0;
  const nextBtn = container.querySelector('#fa-next');
  const autoBtn = container.querySelector('#fa-auto');
  const resetBtn = container.querySelector('#fa-reset');
  const statusEl = container.querySelector('#fa-status');

  function render() {
    ROWS.forEach((r) => {
      const shown = r.idx < revealedCount;
      const isCurrent = r.idx === revealedCount - 1;
      const eqEl = container.querySelector(`#fa-eq-${r.idx}`);
      const dotEl = container.querySelector(`#fa-dot-${r.idx}`);
      const rhsEl = container.querySelector(`#fa-rhs-${r.idx}`);

      eqEl.style.opacity = shown ? '1' : '0.32';
      eqEl.style.background = isCurrent ? '#e8f0fe' : '#f8f9fa';
      eqEl.style.borderColor = isCurrent ? '#1a73e8' : '#dadce0';

      if (shown) {
        dotEl.setAttribute('fill', '#1a73e8');
        dotEl.setAttribute('stroke', '#ffffff');
      } else {
        dotEl.setAttribute('fill', '#ffffff');
        dotEl.setAttribute('stroke', '#5f6368');
      }

      r.coeffs.forEach((val, cIdx) => {
        const cell = container.querySelector(`#fa-cell-${r.idx}-${cIdx}`);
        if (!shown) {
          cell.textContent = '·';
          cell.style.color = 'transparent';
          cell.style.background = '#ffffff';
          cell.style.borderColor = '#dadce0';
        } else {
          cell.textContent = val;
          if (val === '-2') {
            cell.style.color = '#c5221f';
            cell.style.background = '#fce8e6';
            cell.style.borderColor = '#f6aea9';
          } else if (val === '1') {
            cell.style.color = '#174ea6';
            cell.style.background = '#e8f0fe';
            cell.style.borderColor = '#aecbfa';
          } else {
            cell.style.color = '#9aa0a6';
            cell.style.background = '#f8f9fa';
            cell.style.borderColor = '#dadce0';
          }
        }
      });

      if (!shown) {
        rhsEl.textContent = '·';
        rhsEl.style.color = 'transparent';
        rhsEl.style.background = '#ffffff';
        rhsEl.style.borderColor = '#dadce0';
      } else {
        rhsEl.textContent = r.rhs;
        rhsEl.style.color = '#202124';
        rhsEl.style.background = '#f8f9fa';
        rhsEl.style.borderColor = '#dadce0';
      }
    });

    nextBtn.textContent = `Next Row (${revealedCount}/5)`;
    statusEl.textContent = revealedCount === 5 ? '5×5 Matrix Assembled!' : `Row ${revealedCount} of 5`;
  }

  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    autoBtn.textContent = 'Auto-Assemble';
  }

  nextBtn.addEventListener('click', () => {
    stopAuto();
    revealedCount = revealedCount >= 5 ? 1 : revealedCount + 1;
    render();
  });

  autoBtn.addEventListener('click', () => {
    if (autoTimer) { stopAuto(); return; }
    revealedCount = 0;
    render();
    autoBtn.textContent = 'Pause';
    autoTimer = setInterval(() => {
      revealedCount += 1;
      render();
      if (revealedCount >= 5) stopAuto();
    }, 600);
  });

  resetBtn.addEventListener('click', () => {
    stopAuto();
    revealedCount = 0;
    render();
  });

  container.querySelectorAll('.fa-node, [id^="fa-eq-"]').forEach((el) => {
    el.addEventListener('click', () => {
      stopAuto();
      const idx = parseInt(el.dataset.idx, 10);
      revealedCount = Math.max(revealedCount, idx + 1);
      render();
    });
  });

  render();
}

export function unmount() {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
