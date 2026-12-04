let rafId = null;
let resizeObserver = null;
let container = null;

export function mount(containerEl) {
  container = containerEl;
  container.innerHTML = `<canvas id="hero-canvas"></canvas>`;
  const canvas = container.querySelector('#hero-canvas');
  const ctx = canvas.getContext('2d');

  let width = 0, height = 0, dpr = 1, t = 0;

  function resize() {
    const rect = container.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    t += 0.02;
    const cs = getComputedStyle(document.documentElement);
    const blue = cs.getPropertyValue('--accent-primary').trim() || '#1a73e8';
    const green = cs.getPropertyValue('--accent-green').trim() || '#188038';
    const amber = cs.getPropertyValue('--accent-amber').trim() || '#e37400';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (width > 0 && height > 0) {
      // 1. Top Motif: Smooth ODE Trajectory Curve (Slightly Larger)
      const padX = 28;
      const w = width - padX * 2;
      const waveY = height * 0.24;
      ctx.strokeStyle = '#dadce0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padX, waveY);
      ctx.lineTo(padX + w, waveY);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const u = i / 100;
        const px = padX + u * w;
        const env = Math.exp(-1.5 * u);
        const py = waveY - env * Math.sin(u * 10 - t * 1.4) * (height * 0.14);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = blue;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.font = '700 18px "DM Sans", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.fillText('Differential Equations: dy/dt = f(t, y)', padX, waveY - height * 0.16);

      // 2. Bottom-Left Motif: Tridiagonal Sparse Matrix Grid
      const matSize = Math.min(width * 0.34, height * 0.36);
      const mx = padX;
      const my = height * 0.50;
      const N = 6;
      const cell = matSize / N;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const isDiag = Math.abs(r - c) <= 1;
          const pulse = 0.55 + 0.35 * Math.sin(t * 2 + r * 0.7);
          ctx.fillStyle = isDiag ? (r === c ? `rgba(26,115,232,${pulse})` : 'rgba(227,116,0,0.28)') : '#f8f9fa';
          ctx.fillRect(mx + c * cell + 1, my + r * cell + 1, cell - 2, cell - 2);
          ctx.strokeStyle = '#dadce0';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(mx + c * cell + 1, my + r * cell + 1, cell - 2, cell - 2);
        }
      }
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.fillText('Sparse Linear Algebra: Ax = b', mx, my - 12);

      // 3. Bottom-Right Motif: Minimal Neural Network Graph
      const nx = width * 0.54;
      const nw = width - nx - padX;
      const ny = height * 0.50;
      const nh = matSize;
      const layers = [
        [0.2, 0.5, 0.8],
        [0.15, 0.38, 0.62, 0.85],
        [0.35, 0.65]
      ];
      const lx = [nx + nw * 0.15, nx + nw * 0.52, nx + nw * 0.88];

      // Edges
      for (let l = 0; l < 2; l++) {
        layers[l].forEach((y1) => {
          layers[l + 1].forEach((y2) => {
            ctx.strokeStyle = '#dadce0';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(lx[l], ny + y1 * nh);
            ctx.lineTo(lx[l + 1], ny + y2 * nh);
            ctx.stroke();
          });
        });
      }
      // Nodes
      layers.forEach((ys, l) => {
        ys.forEach((yf, idx) => {
          const cy = ny + yf * nh;
          const active = Math.sin(t * 2.2 - l * 1.1 + idx) > 0.3;
          ctx.beginPath();
          ctx.arc(lx[l], cy, 8, 0, Math.PI * 2);
          ctx.fillStyle = active ? (l === 2 ? green : blue) : '#ffffff';
          ctx.fill();
          ctx.strokeStyle = l === 2 ? green : (l === 1 ? amber : blue);
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      });
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillStyle = '#202124';
      ctx.fillText('Modern AI & SciML', nx, ny - 12);
    }

    rafId = requestAnimationFrame(draw);
  }

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  draw();
}

export function unmount() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  if (resizeObserver) resizeObserver.disconnect();
  resizeObserver = null;
  if (container) container.innerHTML = '';
  container = null;
}
