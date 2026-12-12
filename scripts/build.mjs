import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'public');
const outDir = path.join(rootDir, 'dist');

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(srcDir, outDir, { recursive: true });

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectJsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) results.push(full);
  }
  return results;
}

const jsFiles = [
  ...collectJsFiles(path.join(outDir, 'js')),
  ...collectJsFiles(path.join(outDir, 'labs'))
];

await build({
  entryPoints: jsFiles,
  outdir: outDir,
  outbase: outDir,
  allowOverwrite: true,
  bundle: false,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none'
});

console.log(`Minified ${jsFiles.length} JS files into dist/`);
