/**
 * Lab 2: Dashcam Vision Recovery & Edge Compression — Pure DOM-Free Engine
 * 64 x 40 grayscale Float64Array pipeline: Alignment -> Conv Stack -> Truncated SVD
 */

export const W = 64;
export const H = 40;

const FONT_5X7 = {
  'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  'H': [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  'T': [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  'S': [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  'O': [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  'P': [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  'E': [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  'X': [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x1c]
};

export const SCENARIOS = [
  {
    id: 'S1',
    title: 'Scenario 1 • NH-44 Highway Gantry (Daylight)',
    shortTitle: 'S1: NH-44 Gantry',
    label: 'NH-44',
    tiltDeg: -12,
    blurType: 'horiz',
    noiseStd: 0,
    seed: 101,
    targetPsnr: 14.5,
    maxStoragePct: 50.0,
    maxParams: 49,
    hint: 'Level the -12° tilt, apply a Sharpen/Deblur kernel, and compress with SVD.'
  },
  {
    id: 'S2',
    title: 'Scenario 2 • Night Toll-Booth Plate',
    shortTitle: 'S2: Night Toll Plate',
    label: 'TN-01',
    tiltDeg: -12,
    blurType: 'horiz',
    noiseStd: 14,
    seed: 202,
    targetPsnr: 14.5,
    maxStoragePct: 45.0,
    maxParams: 49,
    hint: 'Sharpening noise amplifies grain! Chain Layer 1 (Denoise) → Layer 2 (Sharpen).'
  },
  {
    id: 'S3',
    title: 'Scenario 3 • Ghat Curve Signboard',
    shortTitle: 'S3: Ghat Curve',
    label: 'STOP',
    tiltDeg: -12,
    blurType: 'diag',
    noiseStd: 4,
    seed: 303,
    targetPsnr: 14.0,
    maxStoragePct: 45.0,
    maxParams: 27,
    hint: 'Tight parameter budget (≤ 27)! Chain two 3×3 kernels (18 params) instead of one 7×7 (49).'
  },
  {
    id: 'S4',
    title: 'Scenario 4 • Low-Signal 4G Edge Upload',
    shortTitle: 'S4: 4G Edge Upload',
    label: 'EX-09',
    tiltDeg: -12,
    blurType: 'horiz',
    noiseStd: 10,
    seed: 404,
    targetPsnr: 11.5,
    maxStoragePct: 22.0,
    maxParams: 36,
    hint: 'Strict ≤ 22% storage! Clean alignment + denoising collapses singular values for tiny rank k.'
  }
];

export const KERNEL_PRESETS = {
  identity: {
    label: 'Identity',
    3: [0, 0, 0, 0, 1, 0, 0, 0, 0],
    5: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },
  box: {
    label: 'Box Denoise',
    3: Array(9).fill(1 / 9),
    5: Array(25).fill(1 / 25)
  },
  gaussian: {
    label: 'Gaussian Smooth',
    3: [1 / 16, 2 / 16, 1 / 16, 2 / 16, 4 / 16, 2 / 16, 1 / 16, 2 / 16, 1 / 16],
    5: [
      1, 4, 6, 4, 1,
      4, 16, 24, 16, 4,
      6, 24, 36, 24, 6,
      4, 16, 24, 16, 4,
      1, 4, 6, 4, 1
    ].map((v) => v / 256)
  },
  sharpen: {
    label: 'Sharpen',
    3: [0, -1, 0, -1, 5, -1, 0, -1, 0],
    5: [
      0, 0, 0, 0, 0,
      0, 0, -1, 0, 0,
      0, -1, 5, -1, 0,
      0, 0, -1, 0, 0,
      0, 0, 0, 0, 0
    ]
  },
  horizDeblur: {
    label: 'Horizontal Deblur',
    3: [0, 0, 0, -0.5, 2.0, -0.5, 0, 0, 0],
    5: [
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      -0.25, -0.5, 2.5, -0.5, -0.25,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0
    ]
  },
  diagDeblur: {
    label: 'Diagonal Deblur',
    3: [-0.4, 0, 0, 0, 1.8, 0, 0, 0, -0.4],
    5: [
      -0.2, 0, 0, 0, 0,
      0, -0.3, 0, 0, 0,
      0, 0, 2.0, 0, 0,
      0, 0, 0, -0.3, 0,
      0, 0, 0, 0, -0.2
    ]
  }
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawText(img, text, startX, startY) {
  let cx = startX;
  for (const ch of text) {
    const glyph = FONT_5X7[ch];
    if (glyph) {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (glyph[r] & (1 << (4 - c))) {
            // 2x scale for crisp legibility on 64x40
            for (let dy = 0; dy < 2; dy++) {
              for (let dx = 0; dx < 2; dx++) {
                const px = cx + c * 2 + dx;
                const py = startY + r * 2 + dy;
                if (px >= 0 && px < W && py >= 0 && py < H) img[py * W + px] = 245;
              }
            }
          }
        }
      }
    }
    cx += 11;
  }
}

export function generateGroundTruth(scenarioId) {
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const img = new Float64Array(W * H).fill(24);

  // Crisp road-sign border
  for (let x = 4; x < W - 4; x++) {
    img[4 * W + x] = 235;
    img[5 * W + x] = 235;
    img[(H - 5) * W + x] = 235;
    img[(H - 6) * W + x] = 235;
  }
  for (let y = 4; y < H - 4; y++) {
    img[y * W + 4] = 235;
    img[y * W + 5] = 235;
    img[y * W + (W - 5)] = 235;
    img[y * W + (W - 6)] = 235;
  }

  // Sign text centered
  const textWidth = sc.label.length * 11 - 1;
  const startX = Math.floor((W - textWidth) / 2);
  drawText(img, sc.label, startX, 13);

  return img;
}

export function rotateBilinear(src, deg) {
  const out = new Float64Array(W * H);
  const rad = (deg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const sx = cx + dx * cosA + dy * sinA;
      const sy = cy - dx * sinA + dy * cosA;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;

      const sample = (px, py) => {
        const cxp = Math.max(0, Math.min(W - 1, px));
        const cyp = Math.max(0, Math.min(H - 1, py));
        return src[cyp * W + cxp];
      };

      const v00 = sample(x0, y0);
      const v10 = sample(x0 + 1, y0);
      const v01 = sample(x0, y0 + 1);
      const v11 = sample(x0 + 1, y0 + 1);
      out[y * W + x] = (1 - fy) * ((1 - fx) * v00 + fx * v10) + fy * ((1 - fx) * v01 + fx * v11);
    }
  }
  return out;
}

export function convolve2D(src, size, weights, clipRelu = true) {
  const out = new Float64Array(W * H);
  const half = Math.floor(size / 2);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let ky = 0; ky < size; ky++) {
        const sy = Math.max(0, Math.min(H - 1, y + ky - half));
        for (let kx = 0; kx < size; kx++) {
          const sx = Math.max(0, Math.min(W - 1, x + kx - half));
          sum += src[sy * W + sx] * weights[ky * size + kx];
        }
      }
      out[y * W + x] = clipRelu ? Math.max(0, Math.min(255, sum)) : sum;
    }
  }
  return out;
}

export function generateCorruptedInput(scenarioId) {
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  let img = generateGroundTruth(scenarioId);

  // Motion blur
  if (sc.blurType === 'horiz') {
    img = convolve2D(img, 3, [0, 0, 0, 0.25, 0.5, 0.25, 0, 0, 0], true);
  } else {
    img = convolve2D(img, 3, [0.25, 0, 0, 0, 0.5, 0, 0, 0, 0.25], true);
  }

  // Camera tilt
  img = rotateBilinear(img, sc.tiltDeg);

  // Optional Gaussian sensor noise
  if (sc.noiseStd > 0) {
    const rng = mulberry32(sc.seed);
    for (let i = 0; i < img.length; i++) {
      const u1 = Math.max(1e-7, rng());
      const u2 = rng();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      img[i] = Math.max(0, Math.min(255, img[i] + z * sc.noiseStd));
    }
  }
  return img;
}

/**
 * Pure-JS Jacobi Eigensolver on H x H symmetric matrix A * A^T (40x40)
 * Returns top rankK reconstruction and all 40 singular values.
 */
export function truncatedSVD(img, rankK) {
  const n = H; // 40
  const m = W; // 64
  // Compute G = A * A^T (40 x 40)
  const G = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0;
      const ri = i * m;
      const rj = j * m;
      for (let k = 0; k < m; k++) s += img[ri + k] * img[rj + k];
      G[i * n + j] = s;
      G[j * n + i] = s;
    }
  }

  // Jacobi rotations
  const V = new Float64Array(n * n);
  for (let i = 0; i < n; i++) V[i * n + i] = 1;

  for (let sweep = 0; sweep < 18; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const gpq = G[p * n + q];
        const absG = Math.abs(gpq);
        if (absG > maxOff) maxOff = absG;
        if (absG < 1e-6) continue;

        const app = G[p * n + p];
        const aqq = G[q * n + q];
        const tau = (aqq - app) / (2 * gpq);
        const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        G[p * n + p] = app - t * gpq;
        G[q * n + q] = aqq + t * gpq;
        G[p * n + q] = 0;
        G[q * n + p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const grp = G[r * n + p];
          const grq = G[r * n + q];
          G[r * n + p] = c * grp - s * grq;
          G[p * n + r] = G[r * n + p];
          G[r * n + q] = s * grp + c * grq;
          G[q * n + r] = G[r * n + q];
        }
        for (let r = 0; r < n; r++) {
          const vrp = V[r * n + p];
          const vrq = V[r * n + q];
          V[r * n + p] = c * vrp - s * vrq;
          V[r * n + q] = s * vrp + c * vrq;
        }
      }
    }
    if (maxOff < 1e-4) break;
  }

  const pairs = [];
  for (let i = 0; i < n; i++) {
    pairs.push({ idx: i, sigma: Math.sqrt(Math.max(0, G[i * n + i])) });
  }
  pairs.sort((a, b) => b.sigma - a.sigma);
  const singularValues = pairs.map((p) => p.sigma);

  // Reconstruct A_k = sum_{r=0..k-1} u_r (u_r^T A)
  const kEff = Math.max(1, Math.min(n, rankK));
  const out = new Float64Array(n * m);
  for (let r = 0; r < kEff; r++) {
    const col = pairs[r].idx;
    const uTA = new Float64Array(m);
    for (let x = 0; x < m; x++) {
      let dot = 0;
      for (let y = 0; y < n; y++) dot += V[y * n + col] * img[y * m + x];
      uTA[x] = dot;
    }
    for (let y = 0; y < n; y++) {
      const uy = V[y * n + col];
      for (let x = 0; x < m; x++) out[y * m + x] += uy * uTA[x];
    }
  }
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.max(0, Math.min(255, out[i]));
  }

  return { compressed: out, singularValues };
}

export function computePSNR(gt, est) {
  let mse = 0;
  let count = 0;
  for (let y = 4; y < H - 4; y++) {
    for (let x = 4; x < W - 4; x++) {
      const d = gt[y * W + x] - est[y * W + x];
      mse += d * d;
      count++;
    }
  }
  mse /= count;
  if (mse < 1e-9) return 99.0;
  return 10 * Math.log10((255 * 255) / mse);
}

export function runPipeline(scenarioId, config) {
  const sc = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const { thetaDeg = 0, layers = [], rankK = 20 } = config;

  const gt = generateGroundTruth(scenarioId);
  const raw = generateCorruptedInput(scenarioId);

  // Stage 1: Alignment (inverse rotation by +thetaDeg to undo tiltDeg)
  const aligned = rotateBilinear(raw, thetaDeg);
  const rad = (thetaDeg * Math.PI) / 180;
  const rotMatrix = [Math.cos(rad), -Math.sin(rad), Math.sin(rad), Math.cos(rad)];

  // Stage 2: Chained Convolution Stack
  let convolved = aligned;
  let totalParams = 0;
  for (const layer of layers) {
    totalParams += layer.size * layer.size;
    convolved = convolve2D(convolved, layer.size, layer.weights, layer.clipRelu !== false);
  }

  // Stage 3: Truncated SVD
  const { compressed, singularValues } = truncatedSVD(convolved, rankK);
  const storagePct = ((rankK * (W + H + 1)) / (W * H)) * 100;
  const psnrDb = computePSNR(gt, compressed);

  const passPsnr = psnrDb >= sc.targetPsnr;
  const passStorage = storagePct <= sc.maxStoragePct;
  const passParams = totalParams <= sc.maxParams;
  const passed = passPsnr && passStorage && passParams;

  return {
    gt,
    raw,
    aligned,
    convolved,
    compressed,
    singularValues,
    rotMatrix,
    metrics: { psnrDb, storagePct, totalParams },
    checks: { passPsnr, passStorage, passParams },
    passed
  };
}

export function evaluateAllScenarios(solutions) {
  let passedCount = 0;
  let scoreSum = 0;
  const details = SCENARIOS.map((sc) => {
    const cfg = solutions[sc.id] || { thetaDeg: 0, layers: [], rankK: 20 };
    const res = runPipeline(sc.id, cfg);
    if (res.passed) passedCount++;
    const scScore = res.passed ? 25 : Math.max(0, Math.min(20, Math.round(res.metrics.psnrDb)));
    scoreSum += scScore;
    return { scenarioId: sc.id, passed: res.passed, metrics: res.metrics };
  });

  return {
    labId: 'vision-lab-02',
    passed: passedCount,
    passedCount,
    totalScenarios: SCENARIOS.length,
    score: Math.min(100, scoreSum),
    solutions: details,
    timestamp: new Date().toISOString()
  };
}
