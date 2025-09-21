const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BUILD_DIR = path.join(__dirname, '../dist');
const PACKAGE_DIR = path.join(__dirname, '../package');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getVersion() {
  const manifestPath = path.join(__dirname, '../public/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  return manifest.version;
}

function packageExtension() {
  console.log('📦 Packaging PayVerify extension...');
  
  ensureDir(PACKAGE_DIR);

  const version = getVersion();
  const zipName = `payverify-extension-v${version}.zip`;
  const zipPath = path.join(PACKAGE_DIR, zipName);
  
  // Remove existing zip
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }
  
  // Create zip
  try {
    execSync(`cd "${BUILD_DIR}" && zip -r "${zipPath}" .`, { stdio: 'inherit' });
    console.log(`✅ Extension packaged: ${zipName}`);
    console.log(`📁 Location: ${zipPath}`);
  } catch (error) {
    console.error('❌ Failed to create zip:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  packageExtension();
}

module.exports = { packageExtension };
