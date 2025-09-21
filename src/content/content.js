// PayVerify Content Script - Bundled for Chrome Extensions
// All common modules are inlined here to avoid import/export issues

// ===== CONSTANTS =====
const API = {
  DEFAULT_URL: 'https://192.168.31.135',
  DEFAULT_TOKEN: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
  ENDPOINT: '/medical_access/api/create-appointment/',
  TIMEOUT: 15000,
  MAX_RETRIES: 2
};

const QR = {
  GLOBAL_LIB_PATH: 'vendor/qrcodejs.global.min.js',
  ESM_LIB_PATH: 'vendor/qrcode.esm.js',
  LOAD_TIMEOUT: 10000,
  MIN_SIZE: 140,
  DEFAULT_SIZE: 240,
  MAX_SIZE: 300,
  ERROR_CORRECTION_LEVEL: 'M'
};

const PAYLOAD = {
  MAX_PACKETS: 50,
  MAX_WAIT_ATTEMPTS: 12,
  WAIT_INTERVAL: 250,
  HINT_KEYS: ['patient','first','last','name','passport','phone','medical','card','invoice','appointment'],
  URL_HINTS: ['patient','patients','invoice','print','ticket','check','appointment']
};

const PRINT = {
  BUTTON_REGEX: /a4|термо|терм|thermal|печать|print/i
};

// ===== UTILITIES =====
const Utils = {
  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
};

const MessageHandler = {
  sendMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          return reject(chrome.runtime.lastError);
        }
        resolve(response);
      });
    });
  }
};

const ElementDetector = {
  findDMEDQRElements() {
    const elements = [];
    const root = document.querySelector('.el-dialog, .print, [role="dialog"]') || document.body;

    // Look for QR codes near "Скачайте приложение" text
    const downloadTexts = root.querySelectorAll('*');
    for (const element of downloadTexts) {
      if (element.textContent && element.textContent.includes('Скачайте приложение')) {
        const qrElements = element.querySelectorAll('img, canvas, svg');
        qrElements.forEach(el => {
          const rect = el.getBoundingClientRect();
          const isSquare = Math.abs(rect.width - rect.height) < 20;
          const isReasonableSize = rect.width > 50 && rect.width < 300;
          if (isSquare && isReasonableSize) {
            elements.push(el);
          }
        });
      }
    }

    // Fallback selectors
    if (elements.length === 0) {
      const selectors = [
        'img[src*="qr"]', 'img[class*="qr"]', 'canvas[class*="qr"]',
        'img[alt*="QR"]', 'img[alt*="qr"]', '.el-dialog img'
      ];

      for (const selector of selectors) {
        try {
          const found = document.querySelectorAll(selector);
          found.forEach(el => {
            const rect = el.getBoundingClientRect();
            const isSquare = Math.abs(rect.width - rect.height) < 20;
            const isReasonableSize = rect.width > 50 && rect.width < 300;
            if (isSquare && isReasonableSize && !elements.includes(el)) {
              elements.push(el);
            }
          });
        } catch (e) {
          // Ignore selector errors
        }
      }
    }

    return elements;
  }
};

// ===== MAIN EXTENSION CLASS =====
class PayVerifyExtension {
  constructor() {
    if (!location.hostname.endsWith('dmed.uz')) {
      return;
    }

    this.active = true;
    this.packets = [];
    this.maxPackets = PAYLOAD.MAX_PACKETS;
    this.printLock = false;
    this.qrPreparedThisDoc = false;
    this.prepPromise = null;
    this.lastInvoiceId = null;
    this.lastPatientHash = null;

    this.injectPageHook();
    this.listenApiData();
    this.interceptPrint();
  }

  injectPageHook() {
    if (window.__pvHookInjected) return;
    window.__pvHookInjected = true;
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('content/page_hook.js');
    s.async = false;
    (document.head || document.documentElement).appendChild(s);
    s.onload = () => s.remove();
  }

  listenApiData() {
    window.addEventListener('pv:net', (e) => {
      const pkt = e.detail;
      this.packets.push(pkt);
      if (this.packets.length > this.maxPackets) this.packets.shift();
    });
  }

  interceptPrint() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('button,[role="button"],input[type="button"],input[type="submit"]');
      if (!btn) return;
      const label = `${btn.textContent||''} ${btn.title||''} ${btn.getAttribute('aria-label')||''}`.toLowerCase();
      if (PRINT.BUTTON_REGEX.test(label)) {
        this.kickoffPrepSoon();
      }
    }, { capture: true });

    const origPrint = window.print.bind(window);
    window.print = async (...args) => {
      if (this.printLock) return;
      this.printLock = true;
      try {
        await (this.prepPromise || this.ensureQRPrepared());
        await new Promise(r => setTimeout(r, 50));
      } catch (e) {
        console.warn('[PV] Proceeding without prep due to error:', e);
      } finally {
        this.printLock = false;
      }
      return origPrint(...args);
    };
  }

  async waitForPackets(ms = 250) {
    await new Promise(r => setTimeout(r, ms));
  }

  kickoffPrepSoon() {
    // Always create fresh promise for each print action
    this.prepPromise = (async () => {
      try {
        await this.ensureQRPrepared(true); // Force fresh QR generation
      } finally {
        // Keep promise for reuse
      }
    })();
    return this.prepPromise;
  }

  async ensureQRPrepared(forceFresh = false) {
    const currentInvoiceId = this.extractInvoiceId();
    const currentPayload = this.buildPayload();
    const currentPatientHash = currentPayload ? Utils.simpleHash(JSON.stringify(currentPayload)) : null;

    if (forceFresh || (this.lastInvoiceId && this.lastInvoiceId !== currentInvoiceId) || (this.lastPatientHash && this.lastPatientHash !== currentPatientHash)) {
      this.qrPreparedThisDoc = false;
    }

    if (this.qrPreparedThisDoc && !forceFresh) {
      return;
    }

    let payload = null;
    for (let i = 0; i < PAYLOAD.MAX_WAIT_ATTEMPTS && !payload; i++) {
      await this.waitForPackets(PAYLOAD.WAIT_INTERVAL);
      payload = this.buildPayload();
      if (payload) {
        break;
      }
    }
    if (!payload) {
      return;
    }

    const invoiceId = currentInvoiceId || Utils.simpleHash(JSON.stringify(payload));
    const patientHash = Utils.simpleHash(JSON.stringify(payload));
    this.lastInvoiceId = invoiceId;
    this.lastPatientHash = patientHash;

    let result;
    try {
      result = await this.makeApiCall(payload);
    } catch (err) {
      console.error('[PV] API call failed:', err);
      return;
    }

    if (!result?.success || !result.qr_code) {
      console.error('[PV] Appointment creation failed:', result?.error);
      return;
    }

    await this.replaceDMEDQR(result.qr_code);
    this.qrPreparedThisDoc = true;
  }

  extractInvoiceId() {
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const u = String(this.packets[i].url || '').toLowerCase();
      const m = u.match(/\/invoices\/(\d+)/);
      if (m) return m[1];
    }
    return null;
  }

  buildPayload() {
    const HINT_KEYS = PAYLOAD.HINT_KEYS;
    const URL_HINTS = PAYLOAD.URL_HINTS;

    const flat = (obj, pfx='') => Object.entries(obj || {}).reduce((acc,[k,v])=>{
      const key = pfx ? `${pfx}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(acc, flat(v, key));
      else acc[key] = v;
      return acc;
    }, {});

    const firstObject = (v) => {
      if (!v) return null;
      if (Array.isArray(v)) return v.find(x => x && typeof x === 'object') || null;
      return (typeof v === 'object') ? v : null;
    };

    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      const url = (p.url || '').toLowerCase();
      const urlHit = URL_HINTS.some(h => url.includes(h));
      const src0 = p.body || p.response;
      const src = firstObject(src0) || src0;
      if (!src || typeof src !== 'object') continue;

      const f = flat(src);
      const keys = Object.keys(f).map(k => k.toLowerCase());
      const keyHit = keys.some(k => HINT_KEYS.some(h => k.includes(h)));
      if (!urlHit && !keyHit) continue;

      const fullName = f['data.user.name'] || f['name'] || f['patient.name'] || f['full_name'] || '';
      let firstName = '', lastName = '';
      if (fullName) {
        const nameParts = fullName.trim().split(/\s+/);
        if (nameParts.length >= 2) {
          lastName = nameParts[0];
          firstName = nameParts.slice(1).join(' ');
        } else if (nameParts.length === 1) {
          firstName = nameParts[0];
        }
      }

      const out = {
        patient_first_name   : firstName || f['first_name'] || f['patient.first_name'] || f['patient.firstName'] || f['name.first'] || f['data.user.first_name'] || f['data.user.firstName'] || '',
        patient_last_name    : lastName  || f['last_name']  || f['patient.last_name']  || f['patient.lastName']  || f['name.last']  || f['data.user.last_name'] || f['data.user.lastName'] || '',
        patient_medical_card : f['medical_card'] || f['patient.medical_card'] || f['card.number'] || f['patient.card'] || f['data.user.number_med_card'] || f['data.user.medical_card'] || '',
        passport             : f['passport'] || f['id.passport'] || f['patient.passport'] || f['data.user.passport'] || '',
        phone                : f['data.user.phone'] || f['phone'] || f['patient.phone'] || f['contact.phone'] || '',
        source               : location.hostname,
        printed_via          : 'DMED'
      };

      if (out.patient_first_name || out.patient_last_name || out.phone || out.passport || out.patient_medical_card) {
        return out;
      }
    }
    return null;
  }

  async loadQRLib() {
    if (window.__pvQRReady) return;

    const tryGlobal = () => new Promise((resolve, reject) => {
      const existingScript = document.querySelector(`script[src*="${QR.GLOBAL_LIB_PATH}"]`);
      if (existingScript) {
        existingScript.remove();
      }

      const s = document.createElement('script');
      s.type = 'text/javascript';
      s.src = chrome.runtime.getURL(QR.GLOBAL_LIB_PATH);

      const timeoutId = setTimeout(() => {
        reject(new Error('Global QR library load timeout'));
      }, QR.LOAD_TIMEOUT);

      s.onload = () => {
        clearTimeout(timeoutId);
        const hasGlobal = !!(window.QRCode || window.qrcode);
        if (hasGlobal) {
          window.__pvQRReady = { kind: 'global' };
          resolve();
        } else {
          reject(new Error('Global build loaded, but no window.QRCode/qrcode'));
        }
      };
      s.onerror = () => {
        clearTimeout(timeoutId);
        reject(new Error('Failed to load global QR build'));
      };
      document.documentElement.appendChild(s);
    });

    const tryESM = async () => {
      const url = chrome.runtime.getURL(QR.ESM_LIB_PATH);
      try {
        const mod = await import(url);
        const api = (mod && (mod.toCanvas || mod.toDataURL)) ? mod
                 : (mod?.default && (mod.default.toCanvas || mod.default.toDataURL)) ? mod.default
                 : null;
        
        if (!api) {
          throw new Error('ESM bundle missing toCanvas/toDataURL');
        }
        
        window.__pvQRReady = { kind: 'esm', mod: api };
      } catch (e) {
        throw new Error('Failed to import ESM QR build: ' + (e && e.message));
      }
    };

    try {
      await tryGlobal();
    } catch (e1) {
      try {
        await tryESM();
      } catch (e2) {
        console.error('[PV] Both QR libraries failed to load:', e1.message, e2.message);
        throw new Error('All QR libraries failed to load. Global: ' + e1.message + ', ESM: ' + e2.message);
      }
    }
  }

  async replaceDMEDQR(codeText) {
    await this.loadQRLib();
    const targets = ElementDetector.findDMEDQRElements();
    if (!targets.length) {
      console.warn('[PV] No DMED QR to replace.');
      return;
    }

    const code = String(codeText || '').trim();

    for (const el of targets) {
      // Use fixed smaller size for both A4 and Thermal printers
      const size = QR.DEFAULT_SIZE;
      const holder = document.createElement('div');
      holder.style.display = 'inline-block';
      holder.style.width = holder.style.height = size + 'px';

      try {
        if (window.__pvQRReady?.kind === 'global' && (window.QRCode || window.qrcode)) {
          const inner = document.createElement('div');
          holder.appendChild(inner);
          if (window.QRCode) {
            new window.QRCode(inner, {
              text: code,
              width: size,
              height: size,
              correctLevel: window.QRCode.CorrectLevel.M
            });
          } else {
            const qr = window.qrcode(0, 'M');
            qr.addData(code);
            qr.make();
            inner.innerHTML = qr.createImgTag(4);
          }
        } else if (window.__pvQRReady?.kind === 'esm') {
          const api = window.__pvQRReady.mod;
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          await api.toCanvas(canvas, code, { errorCorrectionLevel: QR.ERROR_CORRECTION_LEVEL, width: size });
          holder.appendChild(canvas);
        } else {
          throw new Error('No QR runtime available');
        }
      } catch (e) {
        console.error('[PV] QR render failed, falling back to text:', e);
        holder.innerHTML = `
          <div style="
            width:100%;height:100%;
            display:flex;align-items:center;justify-content:center;
            background:#f0f0f0;border:2px solid #333;
            font-family:monospace;font-size:12px;text-align:center;
            padding:8px;box-sizing:border-box;">
            <div>
              <div style="font-weight:bold;margin-bottom:6px;">Pay-Verify</div>
              <div style="word-break:break-all;">${code}</div>
            </div>
          </div>`;
      }

      const label = document.createElement('div');
      label.className = 'pv-qr-label';
      label.style.font = '12px/1.2 monospace';
      label.style.marginTop = '6px';
      label.style.textAlign = 'center';
      label.style.color = '#333';
      label.textContent = code;
      holder.appendChild(label);

      el.replaceWith(holder);

      this.addOnceStyle(`
        @media print {
          .pv-qr-replacement { display:inline-block !important; opacity:1 !important; }
          .pv-qr-replacement .pv-qr-label { display: none !important; }
          .pv-qr-replacement ~ img,
          .pv-qr-replacement ~ canvas,
          .pv-qr-replacement ~ svg {
            max-width: 0 !important; max-height: 0 !important; overflow: hidden !important;
            visibility: hidden !important;
          }
        }
      `);
      holder.classList.add('pv-qr-replacement');
    }
  }

  addOnceStyle(css) {
    if (document.getElementById('pv-print-style')) return;
    const s = document.createElement('style');
    s.id = 'pv-print-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  async makeApiCall(payload) {
    try {
      const config = await this.getApiConfig();
      const url = `${config.apiUrl}${API.ENDPOINT}`;
      
      const body = {
        token: config.apiToken,
        patient: {
          first_name: payload.patient_first_name || '',
          last_name: payload.patient_last_name || '',
          medical_card_number: payload.patient_medical_card || ''
        },
        appointment_duration_hours: 24
      };


      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'PayVerify-Extension/1.0.0'
        },
        body: JSON.stringify(body)
      });

      
      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('[PV] API call error:', error);
      return { success: false, error: error.message };
    }
  }

  async getApiConfig() {
    try {
      const result = await chrome.storage.sync.get(['apiToken', 'apiUrl']);
      return {
        apiToken: result.apiToken || API.DEFAULT_TOKEN,
        apiUrl: result.apiUrl || API.DEFAULT_URL
      };
    } catch (error) {
      console.error('[PV] Failed to get API config:', error);
      return {
        apiToken: API.DEFAULT_TOKEN,
        apiUrl: API.DEFAULT_URL
      };
    }
  }
}

new PayVerifyExtension();