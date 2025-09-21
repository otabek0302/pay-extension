
export const SELECTORS = {
  QR_ELEMENTS: [
    'img[src*="qr"]',
    'img[class*="qr"]',
    'canvas[class*="qr"]',
    'svg[class*="qr"]',
    'img[src*="dmed"]',
    'img[alt*="QR"]',
    'img[alt*="qr"]',
    'img[width="200"]',
    'img[height="200"]',
    'canvas[width="200"]',
    'canvas[height="200"]',
    '.el-dialog img',
    '.el-dialog canvas',
    '.el-dialog svg',
    'main img',
    'main canvas',
    'main svg'
  ],
  
  PRINT_CONTAINERS: [
    '.el-dialog',
    '.print',
    '[role="dialog"]'
  ],
  
  DOWNLOAD_TEXT: 'Скачайте приложение'
};

export class ElementDetector {
  static findQRElements() {
    const elements = [];
    const root = this.getPrintContainer() || document.body;
    
    const downloadElements = this.findElementsNearDownloadText(root);
    if (downloadElements.length > 0) {
      return downloadElements;
    }
    
    for (const selector of SELECTORS.QR_ELEMENTS) {
      try {
        const found = document.querySelectorAll(selector);
        found.forEach(el => {
          if (this.isQRElement(el) && !elements.includes(el)) {
            elements.push(el);
          }
        });
      } catch (e) {
        console.log('[Selectors] Selector failed:', selector, e.message);
      }
    }
    
    const allImages = document.querySelectorAll('img, canvas, svg');
    allImages.forEach(el => {
      if (this.isQRElement(el) && !elements.includes(el)) {
        elements.push(el);
      }
    });
    
    console.log('[Selectors] Found QR elements:', elements.length);
    return elements;
  }
  
  static getPrintContainer() {
    for (const selector of SELECTORS.PRINT_CONTAINERS) {
      const container = document.querySelector(selector);
      if (container) return container;
    }
    return null;
  }
  
  static findElementsNearDownloadText(root) {
    const elements = [];
    const downloadTexts = root.querySelectorAll('*');
    
    for (const element of downloadTexts) {
      if (element.textContent && element.textContent.includes(SELECTORS.DOWNLOAD_TEXT)) {
        const qrElements = element.querySelectorAll('img, canvas, svg');
        qrElements.forEach(el => {
          if (this.isQRElement(el)) {
            elements.push(el);
          }
        });
        
        const siblings = element.parentElement?.querySelectorAll('img, canvas, svg') || [];
        siblings.forEach(el => {
          if (this.isQRElement(el) && !elements.includes(el)) {
            elements.push(el);
          }
        });
      }
    }
    
    return elements;
  }
  
  static isQRElement(el) {
    const rect = el.getBoundingClientRect();
    const isSquare = Math.abs(rect.width - rect.height) < 20;
    const isReasonableSize = rect.width > 50 && rect.width < 300;
    const hasQRHints = el.src?.includes('qr') || 
                      (el.className && typeof el.className === 'string' && el.className.toLowerCase().includes('qr')) ||
                      el.alt?.toLowerCase().includes('qr') ||
                      el.id?.toLowerCase().includes('qr');
    
    return (isSquare && isReasonableSize) || hasQRHints;
  }
}
