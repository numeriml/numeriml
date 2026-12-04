let timerId = null;
let pulseTimerId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  const lhs = container.querySelector('#sec3-s10-lhs') || container;
  const rhs = container.querySelector('#sec3-s10-rhs') || container;

  lhs.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:var(--fs-notes);font-weight:700;color:var(--text-primary);">1D Calculus: Slope = 0 at Extrema</span>
      <span class="badge" id="cm-1d-badge">f'(x) = —</span>
    </div>
    <div class="slider-group">
      <div class="slider-label"><span>Move x along curve</span><span class="mono" id="cm-x-val">0.60</span></div>
      <input type="range" id="cm-x-sl" min="-2.4" max="2.4" step="0.05" value="0.6" />
    </div>
    <div class="canvas-wrap">
      <canvas id="cm-1d-canvas"></canvas>
    </div>
  `;

  rhs.innerHTML = `
    <div style="background:#ffffff;border:1px solid var(--border-color);border-radius:10px;padding:0.28rem 0.45rem;">
      <svg id="cm-nn-svg" viewBox="0 0 520 96" style="width:100%;height:74px;display:block;" aria-label="Neural Network Training Loop">
        <defs>
          <marker id="cm-arr-gray" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#5f6368"/>
          </marker>
          <marker id="cm-arr-grad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path id="cm-grad-head" d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#188038"/>
          </marker>
        </defs>
        <!-- Forward edges -->
        <line x1="68" y1="36" x2="156" y2="22" stroke="#9aa0a6" stroke-width="1.8" marker-end="url(#cm-arr-gray)"/>
        <line x1="68" y1="36" x2="156" y2="54" stroke="#9aa0a6" stroke-width="1.8" marker-end="url(#cm-arr-gray)"/>
        <line x1="192" y1="22" x2="278" y2="36" stroke="#1a73e8" stroke-width="2" marker-end="url(#cm-arr-gray)"/>
        <line x1="192" y1="54" x2="278" y2="36" stroke="#1a73e8" stroke-width="2" marker-end="url(#cm-arr-gray)"/>
        <line x1="316" y1="36" x2="386" y2="36" stroke="#5f6368" stroke-width="2" marker-end="url(#cm-arr-gray)"/>

        <!-- Input node -->
        <circle cx="46" cy="36" r="19" fill="#e8f0fe" stroke="#1a73e8" stroke-width="2"/>
        <text x="46" y="40" text-anchor="middle" font-size="11" font-weight="700" fill="#1a73e8" font-family="DM Sans, sans-serif">Input x</text>

        <!-- Hidden layer nodes -->
        <circle cx="174" cy="22" r="15" fill="#ffffff" stroke="#1a73e8" stroke-width="2"/>
        <text x="174" y="26" text-anchor="middle" font-size="10" font-weight="700" fill="#202124" font-family="JetBrains Mono, monospace">w₁</text>
        <circle cx="174" cy="54" r="15" fill="#ffffff" stroke="#1a73e8" stroke-width="2"/>
        <text x="174" y="58" text-anchor="middle" font-size="10" font-weight="700" fill="#202124" font-family="JetBrains Mono, monospace">w₂, b</text>

        <!-- Output node -->
        <circle cx="298" cy="36" r="18" fill="#fef7e0" stroke="#e37400" stroke-width="2"/>
        <text x="298" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="#b06000" font-family="DM Sans, sans-serif">ŷ</text>

        <!-- Loss box -->
        <rect x="392" y="18" width="114" height="36" rx="8" fill="#fce8e6" stroke="#d93025" stroke-width="2"/>
        <text x="449" y="40" text-anchor="middle" font-size="11.5" font-weight="700" fill="#c5221f" font-family="JetBrains Mono, monospace">Loss L(w, b)</text>

        <!-- Feedback gradient arrow -->
        <path id="cm-grad-arc" d="M 449 56 Q 315 90 176 71" fill="none" stroke="#188038" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#cm-arr-grad)"/>
        <rect x="218" y="71" width="194" height="18" rx="5" fill="#e6f4ea"/>
        <text id="cm-grad-label" x="315" y="83" text-anchor="middle" font-size="10.5" font-weight="700" fill="#188038" font-family="DM Sans, sans-serif">Update Weights via Gradient (-∇L)</text>
      </svg>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;flex-wrap:wrap;">
      <div style="display:flex;gap:0.3rem;align-items:center;">
        <button type="button" class="btn active" id="cm-view-3d" style="padding:0.28rem 0.6rem;font-size:0.8rem;">3D Surface</button>
        <button type="button" class="btn" id="cm-view-2d" style="padding:0.28rem 0.6rem;font-size:0.8rem;">2D Heatmap</button>
      </div>
      <div style="display:flex;gap:0.3rem;align-items:center;">
        <button type="button" class="btn" id="cm-step" style="padding:0.28rem 0.6rem;font-size:0.8rem;">Take 1 Gradient Step</button>
        <button type="button" class="btn btn-primary" id="cm-auto" style="padding:0.28rem 0.65rem;font-size:0.8rem;">Auto-Train (Descend)</button>
        <button type="button" class="btn" id="cm-reset" style="padding:0.28rem 0.55rem;font-size:0.8rem;">Reset Point</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.45rem;">
      <div class="slider-group" style="gap:0.1rem;">
        <div class="slider-label" style="font-size:0.8rem;"><span>Weight w</span><span class="mono" id="cm-w-val">0.35</span></div>
        <input type="range" id="cm-w-sl" min="0" max="3" step="0.05" value="0.35" />
      </div>
      <div class="slider-group" style="gap:0.1rem;">
        <div class="slider-label" style="font-size:0.8rem;"><span>Bias b</span><span class="mono" id="cm-b-val">-0.30</span></div>
        <input type="range" id="cm-b-sl" min="-1" max="3" step="0.05" value="-0.3" />
      </div>
    </div>

    <div class="mono" style="display:flex;justify-content:space-between;align-items:center;background:#f8f9fa;border:1px solid #dadce0;border-radius:8px;padding:0.25rem 0.6rem;font-size:0.78rem;">
      <span>Step #<b id="cm-step-num" style="color:var(--accent-primary);">0</b></span>
      <span>w = <b id="cm-ro-w">0.35</b></span>
      <span>b = <b id="cm-ro-b">-0.30</b></span>
      <span class="badge badge-amber" id="cm-loss-badge" style="padding:0.12rem 0.45rem;">Loss L: —</span>
    </div>

    <div class="canvas-wrap" style="flex:1;min-height:165px;">
      <canvas id="cm-loss-canvas"></canvas>
    </div>
  `;

  const c1 = lhs.querySelector('#cm-1d-canvas');
  const cLoss = rhs.querySelector('#cm-loss-canvas');
  const ctx1 = c1.getContext('2d');
  const ctxL = cLoss.getContext('2d');

  const xSl = lhs.querySelector('#cm-x-sl');
  const xVal = lhs.querySelector('#cm-x-val');
  const badge1d = lhs.querySelector('#cm-1d-badge');

  const wSl = rhs.querySelector('#cm-w-sl');
  const bSl = rhs.querySelector('#cm-b-sl');
  const wVal = rhs.querySelector('#cm-w-val');
  const bVal = rhs.querySelector('#cm-b-val');
  const stepNumEl = rhs.querySelector('#cm-step-num');
  const roWEl = rhs.querySelector('#cm-ro-w');
  const roBEl = rhs.querySelector('#cm-ro-b');
  const lossBadge = rhs.querySelector('#cm-loss-badge');
  const view3dBtn = rhs.querySelector('#cm-view-3d');
  const view2dBtn = rhs.querySelector('#cm-view-2d');
  const autoBtn = rhs.querySelector('#cm-auto');
  const gradArc = rhs.querySelector('#cm-grad-arc');
  const gradHead = rhs.querySelector('#cm-grad-head');

  // 1D function: 0.25x^4 - 1.5x^2 + 0.3x + 3
  const f1d = (x) => 0.25 * Math.pow(x, 4) - 1.5 * x * x + 0.3 * x + 3;
  const df1d = (x) => Math.pow(x, 3) - 3 * x + 0.3;
  let curX = 0.6;

  // 2D Loss data: true line y = 1.8x + 1.0
  const dataPts = [
    { x: 0.2, y: 1.35 }, { x: 0.5, y: 1.92 }, { x: 0.8, y: 2.40 },
    { x: 1.2, y: 3.18 }, { x: 1.6, y: 3.85 }, { x: 2.0, y: 4.62 }
  ];

  const initW = 0.35, initB = -0.30;
  let w = initW, b = initB, stepCount = 0;
  let viewMode = '3d';
  let autoTraining = false;
  let trail = [];

  function computeLossAndGrad(pw, pb) {
    let loss = 0, dw = 0, db = 0;
    const n = dataPts.length;
    for (const p of dataPts) {
      const err = (pw * p.x + pb) - p.y;
      loss += err * err;
      dw += 2 * err * p.x;
      db += 2 * err;
    }
    return { loss: loss / n, dw: dw / n, db: db / n };
  }

  function pulseGradArrow() {
    if (pulseTimerId) clearTimeout(pulseTimerId);
    gradArc.setAttribute('stroke', '#e37400');
    gradArc.setAttribute('stroke-width', '3.6');
    gradHead.setAttribute('fill', '#e37400');
    pulseTimerId = setTimeout(() => {
      gradArc.setAttribute('stroke', '#188038');
      gradArc.setAttribute('stroke-width', '2.4');
      gradHead.setAttribute('fill', '#188038');
    }, 240);
  }

  function resetTrail() {
    const { loss } = computeLossAndGrad(w, b);
    trail = [{ w, b, loss }];
    stepCount = 0;
  }

  function draw1D() {
    const rect = c1.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const cw = rect.width, ch = rect.height;
    c1.width = Math.floor(cw * dpr); c1.height = Math.floor(ch * dpr);
    ctx1.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx1.fillStyle = '#ffffff'; ctx1.fillRect(0, 0, cw, ch);
    if (cw <= 0 || ch <= 0) return;

    const pad = 32, pw = cw - pad * 2, ph = ch - pad * 2;
    const toPx = (x, y) => [pad + ((x + 2.5) / 5) * pw, pad + ph - ((y - 0) / 6) * ph];

    ctx1.strokeStyle = '#dadce0';
    ctx1.beginPath(); ctx1.moveTo(pad, pad + ph); ctx1.lineTo(pad + pw, pad + ph); ctx1.stroke();

    ctx1.beginPath();
    for (let i = 0; i <= 80; i++) {
      const x = -2.5 + (i / 80) * 5;
      const [px, py] = toPx(x, f1d(x));
      if (i === 0) ctx1.moveTo(px, py); else ctx1.lineTo(px, py);
    }
    ctx1.strokeStyle = '#1a73e8'; ctx1.lineWidth = 2.8; ctx1.stroke();

    const y = f1d(curX);
    const slope = df1d(curX);
    const [px, py] = toPx(curX, y);
    const [tx1, ty1] = toPx(curX - 0.7, y - 0.7 * slope);
    const [tx2, ty2] = toPx(curX + 0.7, y + 0.7 * slope);

    ctx1.strokeStyle = Math.abs(slope) < 0.2 ? '#188038' : '#e37400';
    ctx1.lineWidth = 2.6;
    ctx1.beginPath(); ctx1.moveTo(tx1, ty1); ctx1.lineTo(tx2, ty2); ctx1.stroke();

    ctx1.beginPath(); ctx1.arc(px, py, 6, 0, Math.PI * 2);
    ctx1.fillStyle = Math.abs(slope) < 0.2 ? '#188038' : '#d93025'; ctx1.fill();

    if (Math.abs(slope) < 0.2) {
      badge1d.textContent = `Slope ≈ 0 (${slope.toFixed(2)}) — Extremum!`;
      badge1d.className = 'badge badge-green';
    } else {
      badge1d.textContent = `f'(${curX.toFixed(1)}) = ${slope.toFixed(2)}`;
      badge1d.className = 'badge badge-amber';
    }
  }

  function lossToColor(val, maxL) {
    const t = Math.max(0, Math.min(1, val / maxL));
    // Light Google palette: #e8f0fe (low) -> #a8dadc (mid-low) -> #fde293 (mid-high) -> #f6aea9 (high)
    let r, g, bl;
    if (t < 0.45) {
      const u = t / 0.45;
      r = Math.round(224 + u * (166 - 224));
      g = Math.round(242 + u * (222 - 242));
      bl = Math.round(254 + u * (215 - 254));
    } else {
      const u = (t - 0.45) / 0.55;
      r = Math.round(166 + u * (248 - 166));
      g = Math.round(222 + u * (196 - 222));
      bl = Math.round(215 + u * (150 - 215));
    }
    return `rgb(${r},${g},${bl})`;
  }

  function drawArrowHead(ctx, x1, y1, x2, y2, color) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - len * Math.cos(ang - 0.42), y2 - len * Math.sin(ang - 0.42));
    ctx.lineTo(x2 - len * Math.cos(ang + 0.42), y2 - len * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
  }

  function drawStar(ctx, cx, cy, r, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + rad * Math.cos(a);
      const py = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawLossSurface() {
    const { loss, dw, db } = computeLossAndGrad(w, b);
    stepNumEl.textContent = String(stepCount);
    roWEl.textContent = w.toFixed(2);
    roBEl.textContent = b.toFixed(2);
    lossBadge.textContent = `Loss L: ${loss.toFixed(3)}`;
    lossBadge.className = loss < 0.05 ? 'badge badge-green' : 'badge badge-amber';

    const rL = cLoss.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const lw = rL.width, lh = rL.height;
    cLoss.width = Math.floor(lw * dpr); cLoss.height = Math.floor(lh * dpr);
    ctxL.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxL.fillStyle = '#ffffff'; ctxL.fillRect(0, 0, lw, lh);
    if (lw <= 0 || lh <= 0) return;

    const maxL = 14;
    if (viewMode === '3d') {
      // Isometric 3D projection: w in [0, 3], b in [-1, 3], L in [0, maxL]
      const cx = lw * 0.50;
      const cy = lh * 0.72;
      const scaleX = Math.min(lw, lh * 1.45) * 0.24;
      const scaleY = scaleX * 0.46;
      const scaleZ = lh * 0.036;

      const project = (pw, pb, pl) => {
        const u = (pw - 1.5) / 1.5;   // [-1, 1]
        const v = (pb - 1.0) / 2.0;   // [-1, 1]
        const z = Math.min(maxL, pl);
        const sx = cx + (u - v) * scaleX;
        const sy = cy + (u + v) * scaleY - z * scaleZ;
        return [sx, sy];
      };

      const N = 20;
      const dwStep = 3 / N;
      const dbStep = 4 / N;

      // Painter's algorithm: draw from back (u+v smallest) to front
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const w0 = i * dwStep, w1 = (i + 1) * dwStep;
          const b0 = -1 + j * dbStep, b1 = -1 + (j + 1) * dbStep;
          const l00 = computeLossAndGrad(w0, b0).loss;
          const l10 = computeLossAndGrad(w1, b0).loss;
          const l11 = computeLossAndGrad(w1, b1).loss;
          const l01 = computeLossAndGrad(w0, b1).loss;
          const avgL = 0.25 * (l00 + l10 + l11 + l01);

          const p00 = project(w0, b0, l00);
          const p10 = project(w1, b0, l10);
          const p11 = project(w1, b1, l11);
          const p01 = project(w0, b1, l01);

          ctxL.beginPath();
          ctxL.moveTo(p00[0], p00[1]);
          ctxL.lineTo(p10[0], p10[1]);
          ctxL.lineTo(p11[0], p11[1]);
          ctxL.lineTo(p01[0], p01[1]);
          ctxL.closePath();
          ctxL.fillStyle = lossToColor(avgL, maxL);
          ctxL.fill();
          ctxL.strokeStyle = 'rgba(26, 115, 232, 0.22)';
          ctxL.lineWidth = 0.7;
          ctxL.stroke();
        }
      }

      // Axis labels
      const [axW0x, axW0y] = project(0, 3, 0);
      const [axW1x, axW1y] = project(3, 3, 0);
      const [axB0x, axB0y] = project(3, -1, 0);
      ctxL.font = '700 11px "DM Sans", sans-serif';
      ctxL.fillStyle = '#5f6368';
      ctxL.textAlign = 'center';
      ctxL.fillText('Weight w →', (axW0x + axW1x) * 0.5 - 12, (axW0y + axW1y) * 0.5 + 15);
      ctxL.fillText('← Bias b', (axW1x + axB0x) * 0.5 + 18, (axW1y + axB0y) * 0.5 + 15);

      // Minimum star
      const optL = computeLossAndGrad(1.8, 1.0).loss;
      const [optX, optY] = project(1.8, 1.0, optL);
      drawStar(ctxL, optX, optY, 8, '#fbbc04', '#188038');
      ctxL.font = '700 10.5px "DM Sans", sans-serif';
      ctxL.fillStyle = '#188038';
      ctxL.fillText('Min (w*, b*)', optX, optY + 18);

      // Trail
      if (trail.length > 1) {
        ctxL.beginPath();
        trail.forEach((pt, idx) => {
          const [tx, ty] = project(pt.w, pt.b, pt.loss + 0.15);
          if (idx === 0) ctxL.moveTo(tx, ty); else ctxL.lineTo(tx, ty);
        });
        ctxL.strokeStyle = '#d93025';
        ctxL.lineWidth = 2.2;
        ctxL.stroke();
      }

      // -∇L arrow on surface
      const gNorm = Math.hypot(dw, db) || 1;
      const stepScale = Math.min(0.45, gNorm * 0.12);
      const nw = Math.max(0, Math.min(3, w - (dw / gNorm) * stepScale));
      const nb = Math.max(-1, Math.min(3, b - (db / gNorm) * stepScale));
      const nl = computeLossAndGrad(nw, nb).loss;
      const [curX3, curY3] = project(w, b, loss + 0.15);
      const [nextX3, nextY3] = project(nw, nb, nl + 0.15);
      if (gNorm > 0.05) {
        ctxL.strokeStyle = '#188038';
        ctxL.lineWidth = 3;
        ctxL.beginPath();
        ctxL.moveTo(curX3, curY3);
        ctxL.lineTo(nextX3, nextY3);
        ctxL.stroke();
        drawArrowHead(ctxL, curX3, curY3, nextX3, nextY3, '#188038');
        ctxL.font = '700 11px "JetBrains Mono", monospace';
        ctxL.fillStyle = '#188038';
        ctxL.fillText('-∇L', nextX3 + 12, nextY3 - 4);
      }

      // Red ball
      ctxL.beginPath();
      ctxL.arc(curX3, curY3, 7, 0, Math.PI * 2);
      ctxL.fillStyle = '#d93025';
      ctxL.fill();
      ctxL.strokeStyle = '#ffffff';
      ctxL.lineWidth = 2;
      ctxL.stroke();
    } else {
      // 2D Heatmap mode
      const padL = 42, padR = 16, padT = 16, padB = 30;
      const pw = lw - padL - padR, ph = lh - padT - padB;
      const toPx = (pwVal, pbVal) => [
        padL + (pwVal / 3) * pw,
        padT + ph - ((pbVal + 1) / 4) * ph
      ];

      const cols = 30, rows = 24;
      const cwCell = pw / cols, chCell = ph / rows;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const gw = ((i + 0.5) / cols) * 3;
          const gb = -1 + ((rows - 1 - j + 0.5) / rows) * 4;
          const gl = computeLossAndGrad(gw, gb).loss;
          ctxL.fillStyle = lossToColor(gl, maxL);
          ctxL.fillRect(padL + i * cwCell, padT + j * chCell, cwCell + 0.8, chCell + 0.8);
        }
      }

      // Contour ellipses
      const [optX, optY] = toPx(1.8, 1.0);
      [0.2, 0.4, 0.65, 0.9].forEach((r) => {
        ctxL.beginPath();
        ctxL.ellipse(optX, optY, r * pw * 0.42, r * ph * 0.35, -0.35, 0, Math.PI * 2);
        ctxL.strokeStyle = 'rgba(26, 115, 232, 0.32)';
        ctxL.lineWidth = 1.2;
        ctxL.stroke();
      });

      drawStar(ctxL, optX, optY, 8, '#fbbc04', '#188038');
      ctxL.font = '700 10.5px "DM Sans", sans-serif';
      ctxL.fillStyle = '#188038';
      ctxL.textAlign = 'left';
      ctxL.fillText('Min (w*, b*)', optX + 10, optY + 4);

      // Axes
      ctxL.strokeStyle = '#5f6368';
      ctxL.lineWidth = 1.2;
      ctxL.strokeRect(padL, padT, pw, ph);
      ctxL.font = '700 11px "DM Sans", sans-serif';
      ctxL.fillStyle = '#5f6368';
      ctxL.textAlign = 'center';
      ctxL.fillText('Weight w (0 to 3)', padL + pw / 2, padT + ph + 20);
      ctxL.save();
      ctxL.translate(14, padT + ph / 2);
      ctxL.rotate(-Math.PI / 2);
      ctxL.fillText('Bias b (-1 to 3)', 0, 0);
      ctxL.restore();

      // Trail
      if (trail.length > 1) {
        ctxL.beginPath();
        trail.forEach((pt, idx) => {
          const [tx, ty] = toPx(pt.w, pt.b);
          if (idx === 0) ctxL.moveTo(tx, ty); else ctxL.lineTo(tx, ty);
        });
        ctxL.strokeStyle = '#d93025';
        ctxL.lineWidth = 2.2;
        ctxL.stroke();
      }

      // -∇L arrow
      const [curX2, curY2] = toPx(w, b);
      const gNorm = Math.hypot(dw, db) || 1;
      const [gx2, gy2] = toPx(w - (dw / gNorm) * 0.35, b - (db / gNorm) * 0.35);
      if (gNorm > 0.05) {
        ctxL.strokeStyle = '#188038';
        ctxL.lineWidth = 2.8;
        ctxL.beginPath();
        ctxL.moveTo(curX2, curY2);
        ctxL.lineTo(gx2, gy2);
        ctxL.stroke();
        drawArrowHead(ctxL, curX2, curY2, gx2, gy2, '#188038');
        ctxL.font = '700 11px "JetBrains Mono", monospace';
        ctxL.fillStyle = '#188038';
        ctxL.textAlign = 'left';
        ctxL.fillText('-∇L', gx2 + 6, gy2 - 4);
      }

      // Red ball
      ctxL.beginPath();
      ctxL.arc(curX2, curY2, 7, 0, Math.PI * 2);
      ctxL.fillStyle = '#d93025';
      ctxL.fill();
      ctxL.strokeStyle = '#ffffff';
      ctxL.lineWidth = 2;
      ctxL.stroke();
    }
  }

  function stepGradient() {
    const { dw, db } = computeLossAndGrad(w, b);
    const lr = 0.14;
    w = Math.max(0, Math.min(3, w - lr * dw));
    b = Math.max(-1, Math.min(3, b - lr * db));
    stepCount += 1;
    const { loss } = computeLossAndGrad(w, b);
    trail.push({ w, b, loss });
    if (trail.length > 80) trail.shift();

    wSl.value = w.toFixed(2);
    bSl.value = b.toFixed(2);
    wVal.textContent = w.toFixed(2);
    bVal.textContent = b.toFixed(2);
    pulseGradArrow();
    drawLossSurface();
  }

  function stopAuto() {
    autoTraining = false;
    if (timerId) { clearInterval(timerId); timerId = null; }
    autoBtn.textContent = 'Auto-Train (Descend)';
  }

  xSl.addEventListener('input', () => {
    curX = parseFloat(xSl.value);
    xVal.textContent = curX.toFixed(2);
    draw1D();
  });

  [wSl, bSl].forEach((sl) => sl.addEventListener('input', () => {
    stopAuto();
    w = parseFloat(wSl.value);
    b = parseFloat(bSl.value);
    wVal.textContent = w.toFixed(2);
    bVal.textContent = b.toFixed(2);
    resetTrail();
    drawLossSurface();
  }));

  view3dBtn.addEventListener('click', () => {
    viewMode = '3d';
    view3dBtn.classList.add('active');
    view2dBtn.classList.remove('active');
    drawLossSurface();
  });

  view2dBtn.addEventListener('click', () => {
    viewMode = '2d';
    view2dBtn.classList.add('active');
    view3dBtn.classList.remove('active');
    drawLossSurface();
  });

  rhs.querySelector('#cm-step').addEventListener('click', () => {
    stopAuto();
    stepGradient();
  });

  rhs.querySelector('#cm-reset').addEventListener('click', () => {
    stopAuto();
    w = initW;
    b = initB;
    wSl.value = w.toFixed(2);
    bSl.value = b.toFixed(2);
    wVal.textContent = w.toFixed(2);
    bVal.textContent = b.toFixed(2);
    resetTrail();
    drawLossSurface();
  });

  autoBtn.addEventListener('click', () => {
    if (autoTraining) {
      stopAuto();
    } else {
      autoTraining = true;
      autoBtn.textContent = 'Stop Training';
      timerId = setInterval(() => {
        const { dw, db } = computeLossAndGrad(w, b);
        if (Math.hypot(dw, db) < 0.03) {
          stopAuto();
          return;
        }
        stepGradient();
      }, 95);
    }
  });

  resizeObserver = new ResizeObserver(() => { draw1D(); drawLossSurface(); });
  resizeObserver.observe(container);
  wVal.textContent = w.toFixed(2);
  bVal.textContent = b.toFixed(2);
  resetTrail();
  draw1D();
  drawLossSurface();
}

export function unmount() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (pulseTimerId) { clearTimeout(pulseTimerId); pulseTimerId = null; }
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
  if (container) { container.innerHTML = ''; container = null; }
}
