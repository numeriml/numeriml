let autoTimer = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `
    <div class="card-white" style="padding:0.55rem 0.9rem;display:flex;flex-direction:column;gap:0.35rem;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">
        <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">
          Tracing One Highlighted Path from Output (L) Back to Input (x)
        </span>
        <span class="badge" style="background:#e8f0fe;color:#1a73e8;font-weight:700;">Symbolic Chain Rule</span>
      </div>

      <!-- Simple Neural Network SVG with ONE Highlighted Path -->
      <svg viewBox="0 0 920 185" style="width:100%;height:156px;display:block;" aria-label="Simple Neural Network with Highlighted Chain Rule Path">
        <defs>
          <marker id="cr-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1a73e8"/>
          </marker>
          <marker id="cr-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#dadce0"/>
          </marker>
          <marker id="cr-arr-red-bw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#d93025"/>
          </marker>
          <marker id="cr-arr-amber-bw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#e37400"/>
          </marker>
          <marker id="cr-arr-green-bw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#188038"/>
          </marker>
        </defs>

        <!-- Muted (Inactive) Path through bottom hidden node -->
        <line x1="126" y1="90" x2="306" y2="140" stroke="#dadce0" stroke-width="2" marker-end="url(#cr-arr-muted)"/>
        <line x1="428" y1="140" x2="562" y2="90" stroke="#dadce0" stroke-width="2" marker-end="url(#cr-arr-muted)"/>
        <g opacity="0.45">
          <rect x="308" y="114" width="118" height="54" rx="12" fill="#f8f9fa" stroke="#dadce0" stroke-width="1.8"/>
          <text x="367" y="136" text-anchor="middle" font-size="16" font-weight="700" fill="#5f6368" font-family="DM Sans, sans-serif">Node h₂</text>
          <text x="367" y="158" text-anchor="middle" font-size="16" font-weight="600" fill="#5f6368" font-family="Roboto Mono, monospace">(w₂, b₂)</text>
        </g>

        <!-- Highlighted Active Forward Path -->
        <line x1="126" y1="80" x2="304" y2="46" stroke="#1a73e8" stroke-width="3" marker-end="url(#cr-arr-blue)"/>
        <line x1="428" y1="46" x2="562" y2="80" stroke="#1a73e8" stroke-width="3" marker-end="url(#cr-arr-blue)"/>
        <line x1="686" y1="84" x2="770" y2="84" stroke="#1a73e8" stroke-width="3" marker-end="url(#cr-arr-blue)"/>

        <!-- Backward Chain Rule Arrows (along the highlighted path) -->
        <path id="cr-bw-1" d="M 772 104 Q 728 140 684 104" fill="none" stroke="#d93025" stroke-width="3" stroke-dasharray="5 3" opacity="0.15" marker-end="url(#cr-arr-red-bw)"/>
        <text id="cr-bw-t1" x="728" y="152" text-anchor="middle" font-size="16" font-weight="700" fill="#d93025" font-family="Roboto Mono, monospace" opacity="0.2">∂L / ∂ŷ</text>

        <path id="cr-bw-2" d="M 562 104 Q 492 132 426 66" fill="none" stroke="#e37400" stroke-width="3" stroke-dasharray="5 3" opacity="0.15" marker-end="url(#cr-arr-amber-bw)"/>
        <text id="cr-bw-t2" x="498" y="122" text-anchor="middle" font-size="16" font-weight="700" fill="#e37400" font-family="Roboto Mono, monospace" opacity="0.2">∂ŷ / ∂h₁</text>

        <path id="cr-bw-3" d="M 304 66 Q 214 122 126 100" fill="none" stroke="#188038" stroke-width="3" stroke-dasharray="5 3" opacity="0.15" marker-end="url(#cr-arr-green-bw)"/>
        <text id="cr-bw-t3" x="210" y="122" text-anchor="middle" font-size="16" font-weight="700" fill="#188038" font-family="Roboto Mono, monospace" opacity="0.2">∂h₁/∂x &amp; ∂h₁/∂w₁</text>

        <!-- Active Nodes -->
        <rect x="20" y="54" width="104" height="58" rx="12" fill="#e8f0fe" stroke="#1a73e8" stroke-width="2.4"/>
        <text x="72" y="78" text-anchor="middle" font-size="16" font-weight="700" fill="#174ea6" font-family="DM Sans, sans-serif">Input</text>
        <text x="72" y="100" text-anchor="middle" font-size="16" font-weight="700" fill="#1a73e8" font-family="Roboto Mono, monospace">x</text>

        <rect x="308" y="14" width="118" height="58" rx="12" fill="#e6f4ea" stroke="#188038" stroke-width="2.4"/>
        <text x="367" y="38" text-anchor="middle" font-size="16" font-weight="700" fill="#137333" font-family="DM Sans, sans-serif">Node h₁</text>
        <text x="367" y="60" text-anchor="middle" font-size="16" font-weight="700" fill="#188038" font-family="Roboto Mono, monospace">(w₁, b₁)</text>

        <rect x="564" y="54" width="120" height="58" rx="12" fill="#fef7e0" stroke="#e37400" stroke-width="2.4"/>
        <text x="624" y="78" text-anchor="middle" font-size="16" font-weight="700" fill="#b06000" font-family="DM Sans, sans-serif">Output ŷ</text>
        <text x="624" y="100" text-anchor="middle" font-size="16" font-weight="700" fill="#b06000" font-family="Roboto Mono, monospace">(w₃, b₃)</text>

        <rect x="774" y="54" width="128" height="58" rx="12" fill="#fce8e6" stroke="#d93025" stroke-width="2.4"/>
        <text x="838" y="78" text-anchor="middle" font-size="16" font-weight="700" fill="#c5221f" font-family="DM Sans, sans-serif">Loss L</text>
        <text x="838" y="100" text-anchor="middle" font-size="16" font-weight="700" fill="#c5221f" font-family="Roboto Mono, monospace">Error(ŷ, y)</text>
      </svg>
    </div>

    <!-- Step Controls -->
    <div class="sim-controls" style="justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="cr-step-btn">Step Backwards (0/4)</button>
        <button type="button" class="btn" id="cr-auto-btn">Animate Path</button>
        <button type="button" class="btn" id="cr-reset-btn">Reset</button>
      </div>
      <span style="font-size:0.9rem;color:var(--text-secondary);">Compute local derivatives at each stage, then <strong>multiply them together</strong> to reach the input!</span>
    </div>

    <!-- 3 Stage Cards + Final Product Card -->
    <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:0.55rem;">
      <div class="card" id="cr-card-1" style="padding:0.55rem 0.75rem;border-left:4px solid #d93025;opacity:0.32;transition:all 0.2s;">
        <div style="font-size:0.8rem;font-weight:700;color:#d93025;text-transform:uppercase;">Stage 1 • Loss → Output</div>
        <div class="mono" style="font-size:1.15rem;font-weight:700;margin:0.15rem 0;color:#202124;">∂L / ∂ŷ</div>
        <div style="font-size:0.85rem;color:var(--text-secondary);">How output ŷ affects the final Loss L</div>
      </div>

      <div class="card" id="cr-card-2" style="padding:0.55rem 0.75rem;border-left:4px solid #e37400;opacity:0.32;transition:all 0.2s;">
        <div style="font-size:0.8rem;font-weight:700;color:#e37400;text-transform:uppercase;">Stage 2 • Output → Hidden</div>
        <div class="mono" style="font-size:1.15rem;font-weight:700;margin:0.15rem 0;color:#202124;">∂ŷ / ∂h₁</div>
        <div style="font-size:0.85rem;color:var(--text-secondary);">How hidden node h₁ affects output ŷ</div>
      </div>

      <div class="card" id="cr-card-3" style="padding:0.55rem 0.75rem;border-left:4px solid #188038;opacity:0.32;transition:all 0.2s;">
        <div style="font-size:0.8rem;font-weight:700;color:#188038;text-transform:uppercase;">Stage 3 • Hidden → Input / w₁</div>
        <div class="mono" style="font-size:1.15rem;font-weight:700;margin:0.15rem 0;color:#202124;">∂h₁ / ∂x &nbsp;&amp;&nbsp; ∂h₁ / ∂w₁</div>
        <div style="font-size:0.85rem;color:var(--text-secondary);">How input x (or weight w₁) affects h₁</div>
      </div>
    </div>

    <div class="card" id="cr-card-4" style="padding:0.55rem 0.9rem;background:#e8f0fe;border:1px solid #aecbfa;border-left:4px solid #1a73e8;opacity:0.32;transition:all 0.2s;display:flex;align-items:center;justify-content:space-around;flex-wrap:wrap;gap:0.6rem;">
      <div style="font-size:0.85rem;font-weight:700;color:#174ea6;text-transform:uppercase;">Stage 4 • Multiply Along the Path:</div>
      <div class="mono" style="font-size:1.05rem;font-weight:700;color:#202124;">
        <span style="color:#1a73e8;">∂L/∂x</span> = (<span style="color:#d93025;">∂L/∂ŷ</span>) · (<span style="color:#e37400;">∂ŷ/∂h₁</span>) · (<span style="color:#188038;">∂h₁/∂x</span>)
      </div>
      <div class="mono" style="font-size:1.05rem;font-weight:700;color:#202124;">
        <span style="color:#1a73e8;">∂L/∂w₁</span> = (<span style="color:#d93025;">∂L/∂ŷ</span>) · (<span style="color:#e37400;">∂ŷ/∂h₁</span>) · (<span style="color:#188038;">∂h₁/∂w₁</span>)
      </div>
    </div>
  `;

  let bpStep = 0;
  const stepBtn = container.querySelector('#cr-step-btn');
  const autoBtn = container.querySelector('#cr-auto-btn');
  const resetBtn = container.querySelector('#cr-reset-btn');
  const bwEdges = [
    [container.querySelector('#cr-bw-1'), container.querySelector('#cr-bw-t1')],
    [container.querySelector('#cr-bw-2'), container.querySelector('#cr-bw-t2')],
    [container.querySelector('#cr-bw-3'), container.querySelector('#cr-bw-t3')]
  ];
  const cards = [1, 2, 3, 4].map((i) => container.querySelector(`#cr-card-${i}`));

  function render() {
    bwEdges.forEach(([path, txt], idx) => {
      const active = bpStep >= idx + 1;
      path.setAttribute('opacity', active ? '1' : '0.15');
      txt.setAttribute('opacity', active ? '1' : '0.2');
    });
    cards.forEach((card, idx) => {
      const active = bpStep >= idx + 1;
      const current = bpStep === idx + 1;
      card.style.opacity = active ? '1' : '0.32';
      card.style.boxShadow = current ? '0 0 0 2px rgba(26,115,232,0.28)' : 'none';
    });
    stepBtn.textContent = `Step Backwards (${bpStep}/4)`;
  }

  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    autoBtn.textContent = 'Animate Path';
  }

  stepBtn.addEventListener('click', () => {
    stopAuto();
    bpStep = bpStep >= 4 ? 1 : bpStep + 1;
    render();
  });

  autoBtn.addEventListener('click', () => {
    if (autoTimer) { stopAuto(); return; }
    bpStep = 0;
    render();
    autoBtn.textContent = 'Pause';
    autoTimer = setInterval(() => {
      bpStep += 1;
      render();
      if (bpStep >= 4) stopAuto();
    }, 650);
  });

  resetBtn.addEventListener('click', () => {
    stopAuto();
    bpStep = 0;
    render();
  });

  render();
}

export function unmount() {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
