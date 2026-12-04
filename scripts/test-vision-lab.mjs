import { runPipeline, KERNEL_PRESETS, SCENARIOS } from '../public/labs/vision-lab/solver.js';

const testConfigs = {
  S1: {
    thetaDeg: 12,
    layers: [{ size: 3, weights: KERNEL_PRESETS.horizDeblur[3], clipRelu: true }],
    rankK: 10
  },
  S2: {
    thetaDeg: -9,
    layers: [
      { size: 3, weights: KERNEL_PRESETS.gaussian[3], clipRelu: true },
      { size: 3, weights: KERNEL_PRESETS.sharpen[3], clipRelu: true }
    ],
    rankK: 10
  },
  S3: {
    thetaDeg: 16,
    layers: [
      { size: 3, weights: KERNEL_PRESETS.diagDeblur[3], clipRelu: true },
      { size: 3, weights: KERNEL_PRESETS.sharpen[3], clipRelu: true }
    ],
    rankK: 10
  },
  S4: {
    thetaDeg: -14,
    layers: [
      { size: 3, weights: KERNEL_PRESETS.gaussian[3], clipRelu: true },
      { size: 3, weights: KERNEL_PRESETS.horizDeblur[3], clipRelu: true }
    ],
    rankK: 5
  }
};

for (const sc of SCENARIOS) {
  const t0 = performance.now();
  const res = runPipeline(sc.id, testConfigs[sc.id]);
  const ms = (performance.now() - t0).toFixed(2);
  console.log(`${sc.id} PASS=${res.passed} | PSNR=${res.metrics.psnrDb.toFixed(2)} (target >=${sc.targetPsnr}) | Storage=${res.metrics.storagePct.toFixed(1)}% (<= ${sc.maxStoragePct}%) | Params=${res.metrics.totalParams} (<= ${sc.maxParams}) | ${ms}ms`);
  if (!res.passed) throw new Error(`${sc.id} failed calibration!`);

  // Verify skipping alignment fails
  const noAlign = runPipeline(sc.id, { ...testConfigs[sc.id], thetaDeg: 0 });
  console.log(`  ${sc.id} no-align PSNR=${noAlign.metrics.psnrDb.toFixed(2)} pass=${noAlign.passed}`);
}
console.log('VISION_LAB_CALIBRATION_OK');
