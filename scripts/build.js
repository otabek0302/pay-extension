const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, '../src');
const DIST_DIR = path.join(__dirname, '../dist');
const PUBLIC_DIR = path.join(__dirname, '../public');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyDir(src, dest) {
  ensureDir(dest);
  const items = fs.readdirSync(src);
  
  for (const item of items) {
    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);
    
    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      copyFile(srcPath, destPath);
    }
  }
}

function buildManifest() {
  const manifestPath = path.join(PUBLIC_DIR, 'manifest.json');
  const distManifestPath = path.join(DIST_DIR, 'manifest.json');
  
  // Copy the single source manifest to dist
  fs.copyFileSync(manifestPath, distManifestPath);
  console.log('✅ Manifest copied');
}

function buildExtension() {
  console.log('🚀 Building PayVerify extension...');
  
  // Clean dist directory
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true });
  }
  
  // Copy only necessary source files (no common/ since it's bundled)
  copyDir(path.join(SRC_DIR, 'background'), path.join(DIST_DIR, 'background'));
  copyDir(path.join(SRC_DIR, 'content'), path.join(DIST_DIR, 'content'));
  copyDir(path.join(SRC_DIR, 'options'), path.join(DIST_DIR, 'options'));
  copyDir(path.join(SRC_DIR, 'vendor'), path.join(DIST_DIR, 'vendor'));
  
  // Copy public files (manifest, assets)
  copyDir(PUBLIC_DIR, DIST_DIR);
  
  console.log('✅ Build complete!');
  console.log(`📁 Output: ${DIST_DIR}`);
}

if (require.main === module) {
  buildExtension();
}

module.exports = { buildExtension };