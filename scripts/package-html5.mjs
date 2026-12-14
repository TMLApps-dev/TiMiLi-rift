import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist-html5');
const exportsDir = path.join(rootDir, 'exports');
const zipPath = path.join(exportsDir, 'timili-rift-itchio.zip');

console.log('Building standalone HTML5 portal bundle...');
execFileSync('npx', ['vite', 'build', '--config', 'vite.html5.config.ts'], {
  cwd: rootDir,
  stdio: 'inherit',
});

// Audit generated dist-html5 before packaging
const indexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  throw new Error('dist-html5/index.html was not generated.');
}

const indexHtml = fs.readFileSync(indexPath, 'utf8');
if (indexHtml.includes('"/assets/') || indexHtml.includes("'/assets/")) {
  throw new Error('Absolute /assets/ path found in dist-html5/index.html.');
}
if (indexHtml.includes('manifest.webmanifest') || indexHtml.includes('registerSW')) {
  throw new Error('PWA manifest or service worker reference found in HTML5 export.');
}

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

const builtFiles = walkFiles(distDir);
for (const file of builtFiles) {
  if (file.endsWith('.map')) {
    throw new Error(`Unexpected source map in HTML5 export: ${file}`);
  }
  if (path.basename(file) === 'sw.js') {
    throw new Error(`Unexpected service worker in HTML5 export: ${file}`);
  }
  if (/\.(html|js|css)$/.test(file)) {
    const content = fs.readFileSync(file, 'utf8');
    if (/https?:\/\/(localhost|127\.0\.0\.1)/i.test(content)) {
      throw new Error(`Hardcoded localhost URL found in ${file}`);
    }
  }
}

fs.mkdirSync(exportsDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

// Package dist-html5 contents with index.html directly at ZIP root
const pyScript = `
import os, sys, zipfile
dist_dir = sys.argv[1]
zip_path = sys.argv[2]
with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, _, files in os.walk(dist_dir):
        for fn in sorted(files):
            full_path = os.path.join(root, fn)
            rel_path = os.path.relpath(full_path, dist_dir).replace('\\\\', '/')
            zf.write(full_path, rel_path)
`;
execFileSync('python3', ['-c', pyScript, distDir, zipPath], { stdio: 'inherit' });

const stats = fs.statSync(zipPath);
console.log(
  `Created ${path.relative(rootDir, zipPath)} (${(stats.size / 1024).toFixed(1)} KB, ${builtFiles.length} files)`
);
