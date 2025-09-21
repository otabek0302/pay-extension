const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '../public/assets/icons');
const iconSizes = [16, 32, 48, 128];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createSvgIcon(size, filePath) {
  const svgContent = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="24" height="24" fill="#4CAF50"/>
  <path d="M12 4V20M4 12H20" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="15" y="15" width="4" height="4" fill="white"/>
  <rect x="5" y="5" width="4" height="4" fill="white"/>
</svg>`.trim();
  
  fs.writeFileSync(filePath, svgContent);
  console.log(`Created icon${size}.svg`);
}

function generateIcons() {
  console.log('Generating icons...');
  ensureDir(ICONS_DIR);
  
  iconSizes.forEach(size => {
    createSvgIcon(size, path.join(ICONS_DIR, `icon${size}.svg`));
  });
  
  console.log('Icons generated successfully');
}

if (require.main === module) {
  generateIcons();
}

module.exports = { generateIcons };
