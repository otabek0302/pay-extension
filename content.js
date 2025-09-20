// content.js - Content script for DOM manipulation and print detection

class PayVerifyExtension {
  constructor() {
    // Only run on DMED domains
    if (!location.hostname.endsWith('dmed.uz')) {
      console.log('[PV] Not running on DMED domain:', location.hostname);
      return;
    }

    this.active = true;
    this.packets = [];
    this.maxPackets = 50;
    this.appointmentCooldown = 5000;
    this.printLock = false;              // guard while preparing
    this.qrPreparedThisDoc = false;      // avoid re-prep
    this.invoiceCache = {};              // in-memory (also persisted below)
    this.prepPromise = null;             // single-flight ensureQRPrepared
    this.lastInvoiceId = null;           // track invoice changes across SPA navigations

    console.log('[PV] PayVerify Extension initialized on:', location.hostname);
    this.injectPageHook();
    this.listenApiData();
    this.interceptPrint();
    this.addConsoleTest();
  }

  injectPageHook() {
    if (window.__pvHookInjected) return;
    window.__pvHookInjected = true;
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('page_hook.js');
    s.async = false;
    (document.head || document.documentElement).appendChild(s);
    s.onload = () => s.remove();
  }

  listenApiData() {
    window.addEventListener('pv:net', (e) => {
      const pkt = e.detail;
      const summary = {
        t: new Date().toISOString().slice(11, 19),
        m: pkt.method,
        url: (pkt.url || '').split('?')[0],
        body: pkt.body ? Object.keys(pkt.body).slice(0, 5) : [],
        resp: pkt.response ? Object.keys(pkt.response).slice(0, 5) : []
      };
      console.log('[PV] net:', summary);
      
      // Debug helpers
      if (pkt.response && (pkt.url.includes('invoice') || pkt.url.includes('patient') || pkt.url.includes('hospitalization'))) {
        console.log('[PV] Response data:', pkt.response);
        if (pkt.response.data) {
          console.log('[PV] Response data.data:', pkt.response.data);
          if (pkt.response.data.user) {
            console.log('[PV] Response data.data.user:', pkt.response.data.user);
          }
        }
      }

      this.packets.push(pkt);
      if (this.packets.length > this.maxPackets) this.packets.shift();
    });
  }

  interceptPrint() {
    // 3a) When A4/Thermal is clicked, start prep immediately (don't block)
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('button,[role="button"],input[type="button"],input[type="submit"]');
      if (!btn) return;
      const label = `${btn.textContent||''} ${btn.title||''} ${btn.getAttribute('aria-label')||''}`.toLowerCase();
      if (/a4|термо|терм|thermal|печать|print/.test(label)) {
        console.log('[PV] Print button clicked:', label.trim());
        this.kickoffPrepSoon();
      }
    }, { capture: true });

    // 3b) Patch top window.print as a fallback (when DMED uses top print)
    const origPrint = window.print.bind(window);
    window.print = async (...args) => {
      if (this.printLock) return;
      this.printLock = true;
      try {
        console.log('[PV] top window.print intercepted → awaiting prep');
        await (this.prepPromise || this.ensureQRPrepared());
        await new Promise(r => setTimeout(r, 50));
      } catch (e) {
        console.warn('[PV] Proceeding without prep due to error:', e);
      } finally {
        this.printLock = false;
      }
      return origPrint(...args);
    };

    // 3c) Patch same-origin iframe prints (DMED often prints from an iframe)
    const patchFrame = (frame) => {
      try {
        const w = frame.contentWindow;
        if (!w || w.__pvPrintPatched) return;
        if (new URL(frame.src || location.href, location.href).origin !== location.origin) {
          // cross-origin: cannot patch
          return;
        }
        const orig = w.print?.bind(w);
        if (typeof orig !== 'function') return;
        w.print = async (...args) => {
          if (this.printLock) return;
          this.printLock = true;
          try {
            console.log('[PV] iframe window.print intercepted → awaiting prep');
            await (this.prepPromise || this.ensureQRPrepared());
            await new Promise(r => setTimeout(r, 50));
          } catch (e) {
            console.warn('[PV] Proceeding (iframe) without prep due to error:', e);
          } finally {
            this.printLock = false;
          }
          return orig(...args);
        };
        w.__pvPrintPatched = true;
        console.log('[PV] Patched iframe print():', frame);
      } catch (_) {
        // cross-origin or inaccessible — ignore
      }
    };

    // initial pass
    document.querySelectorAll('iframe').forEach(patchFrame);

    // observe new iframes
    const mo = new MutationObserver((muts) => {
      muts.forEach(m => {
        m.addedNodes && m.addedNodes.forEach(n => {
          if (n.tagName === 'IFRAME') patchFrame(n);
          // sometimes frame inside container
          n.querySelectorAll && n.querySelectorAll('iframe').forEach(patchFrame);
        });
      });
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });

    window.addEventListener('beforeprint', () => console.log('[PV] beforeprint'));
    window.addEventListener('afterprint',  () => console.log('[PV] afterprint'));
  }

  async waitForPackets(ms = 500) {
    await new Promise(r => setTimeout(r, ms));
  }

  kickoffPrepSoon() {
    if (!this.prepPromise) {
      console.log('[PV] kickoffPrepSoon → starting ensureQRPrepared()');
      this.prepPromise = (async () => {
        try {
          await this.ensureQRPrepared();
        } finally {
          // keep the promise so subsequent calls can await it during this page life,
          // but don't let it explode in loops
        }
      })();
    } else {
      console.log('[PV] kickoffPrepSoon → already prepping, will reuse.');
    }
    return this.prepPromise;
  }

  async ensureQRPrepared() {
    console.log('[PV] ensureQRPrepared start (qrPreparedThisDoc=', this.qrPreparedThisDoc, ')');
    if (this.qrPreparedThisDoc) {
      console.log('[PV] QR already prepared for this DOM.');
      return;
    }

    console.log('[PV] Waiting for payload...');
    // wait up to ~2s for invoice/user packets to appear
    let payload = null;
    for (let i = 0; i < 8 && !payload; i++) {
      await this.waitForPackets(250);
      payload = this.buildPayload();
      if (payload) {
        console.log('[PV] Payload found on attempt', i + 1);
        break;
      }
    }
    if (!payload) {
      console.warn('[PV] No payload yet; cannot prep QR before print.');
      console.log('[PV] Available packets:', this.packets.length);
      return;
    }

    // Extract invoice id to dedupe per-appointment
    const invoiceId = this.extractInvoiceId() || this.simpleHash(JSON.stringify(payload));
    const cacheKey = `inv:${invoiceId}`;

    // Reset prepared flag if invoice changed (new patient/record)
    if (this.lastInvoiceId && this.lastInvoiceId !== invoiceId) {
      console.log('[PV] Invoice changed from', this.lastInvoiceId, 'to', invoiceId, '- resetting prepared flag');
      this.qrPreparedThisDoc = false;
    }
    this.lastInvoiceId = invoiceId;

    // Always create a fresh appointment on each print
    // This ensures every print generates a new appointment and QR code
    console.log('[PV] Creating fresh appointment for invoice', invoiceId);

    // Always create a fresh appointment (no cooldown reuse)

    // create the appointment via service worker (bypasses private network restrictions)
    console.log('[PV] About to call Pay-Verify API...');
    console.log('[PV] Sending message to service worker:', { type: 'pv:createAppointment', payload });
    
    let result;
    try {
      result = await chrome.runtime.sendMessage({
        type: 'pv:createAppointment',
        payload
      });
      console.log('[PV] Service worker response:', result);
    } catch (err) {
      console.error('[PV] Service worker message failed:', err);
      return;
    }
    
    if (!result?.success || !result.qr_code) {
      console.error('[PV] Appointment creation failed:', result?.error);
      return;
    }
    console.log('[PV] ✅ API call successful, about to replace QR...');

    // replace DMED QR immediately with EXACT code from server
    await this.replaceDMEDQR(result.qr_code);
    this.qrPreparedThisDoc = true;
    console.log('[PV] ✅ QR replacement completed, qrPreparedThisDoc set to true');
  }

  extractInvoiceId() {
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const u = String(this.packets[i].url || '').toLowerCase();
      // e.g., /g2g/invoices/4776010
      const m = u.match(/\/invoices\/(\d+)/);
      if (m) return m[1];
    }
    return null;
  }


  buildPayload() {
    console.log('[PV] Building payload from', this.packets.length, 'packets');
    const HINT_KEYS = ['patient','first','last','name','passport','phone','medical','card','invoice','appointment'];
    const URL_HINTS = ['patient','patients','invoice','print','ticket','check','appointment'];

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

      console.log('[PV] Processing packet:', url, 'urlHit:', urlHit, 'keyHit:', keyHit);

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
        console.log('[PV] payload candidate from:', url, out);
        return out;
      }
    }
    console.log('[PV] No valid payload found');
    return null;
  }
  
  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  // API calls are now handled by service worker to bypass private network restrictions

  async loadQRLib() {
    if (window.__pvQRReady) return;

    // 1) Try a classic global build (should create window.QRCode OR window.qrcode)
    const tryGlobal = () => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.type = 'text/javascript'; // ensure not 'module'
      s.src = chrome.runtime.getURL('lib/qrcodejs.global.min.js');
      s.onload = () => {
        const hasGlobal = !!(window.QRCode || window.qrcode);
        if (hasGlobal) {
          console.log('[PV] QR global build ready');
          window.__pvQRReady = { kind: 'global' };
          resolve();
        } else {
          reject(new Error('Global build loaded, but no window.QRCode/qrcode'));
        }
      };
      s.onerror = () => reject(new Error('Failed to load global QR build'));
      document.documentElement.appendChild(s);
    });

    // 2) Fallback to ESM (npm "qrcode")
    const tryESM = async () => {
      const url = chrome.runtime.getURL('lib/qrcode.esm.js');
      try {
        const mod = await import(url);
        // Some bundles put APIs on default:
        const api = (mod && (mod.toCanvas || mod.toDataURL)) ? mod
                 : (mod?.default && (mod.default.toCanvas || mod.default.toDataURL)) ? mod.default
                 : null;
        if (!api) throw new Error('ESM bundle missing toCanvas/toDataURL');
        console.log('[PV] QR ESM build ready');
        window.__pvQRReady = { kind: 'esm', mod: api };
      } catch (e) {
        throw new Error('Failed to import ESM QR build: ' + (e && e.message));
      }
    };

    try {
      await tryGlobal();
    } catch (e1) {
      console.warn('[PV] Global QR load failed:', e1.message, '→ trying ESM');
      await tryESM();
    }
  }


  async replaceDMEDQR(codeText) {
    await this.loadQRLib();
    // find candidate (your existing finder is fine)
    const targets = this.findDMEDQRElements();
    if (!targets.length) {
      console.warn('[PV] No DMED QR to replace.');
      return;
    }
    
    // MUST be exactly the server qr_code
    const code = String(codeText || '').trim();

    for (const el of targets) {
      const size = Math.max(140, Math.min(el.getBoundingClientRect().width || 200, 240));
      const holder = document.createElement('div');
      holder.style.display = 'inline-block';
      holder.style.width = holder.style.height = size + 'px';

        // generate SVG/Canvas QR (support both builds)
        try {
          if (window.__pvQRReady?.kind === 'global' && (window.QRCode || window.qrcode)) {
            // davidshimjs-style API via <div> container
            const inner = document.createElement('div');
            holder.appendChild(inner);
            // window.QRCode is the common name; some forks use window.qrcode()
            if (window.QRCode) {
              new window.QRCode(inner, {
                text: code,
                width: size,
                height: size,
                correctLevel: window.QRCode.CorrectLevel.M
              });
            } else {
              // very rare older API: qrcode(typeNumber, errorCorrectLevel)
              const qr = window.qrcode(0, 'M');
              qr.addData(code);
              qr.make();
              inner.innerHTML = qr.createImgTag(4);
            }
          } else if (window.__pvQRReady?.kind === 'esm') {
            // npm "qrcode" API
            const api = window.__pvQRReady.mod; // may be the module or module.default
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = size;
            await api.toCanvas(canvas, code, { errorCorrectionLevel: 'M', width: size });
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

        // Add visual label showing the QR code value for verification
        const label = document.createElement('div');
        label.className = 'pv-qr-label';
        label.style.font = '12px/1.2 monospace';
        label.style.marginTop = '6px';
        label.style.textAlign = 'center';
        label.style.color = '#333';
        label.textContent = code; // e.g., TFZOVIO96CAJ
        holder.appendChild(label);

        // swap in DOM
        el.replaceWith(holder);

      // print-only CSS to be extra safe
      this.addOnceStyle(`
        @media print {
          .pv-qr-replacement { display:inline-block !important; opacity:1 !important; }
          .pv-qr-replacement .pv-qr-label { display: none !important; }
          /* extra safety: hide sibling square imgs/canvas 100–260px near our box */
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

      console.log('[PV] Replaced DMED QR with Pay-Verify QR:', code);
  }

  addOnceStyle(css) {
    if (document.getElementById('pv-print-style')) return;
    const s = document.createElement('style');
    s.id = 'pv-print-style'; 
    s.textContent = css;
    document.head.appendChild(s);
  }

  findDMEDQRElements() {
    const elements = [];
    
    // Scope search to print/dialog container if it exists (faster & less false positives)
    const root = document.querySelector('.el-dialog, .print, [role="dialog"]') || document.body;
    
    // First, try to find QR codes near "Скачайте приложение" text
    const downloadTexts = root.querySelectorAll('*');
    for (const element of downloadTexts) {
      if (element.textContent && element.textContent.includes('Скачайте приложение')) {
        console.log('[PV] Found download text element:', element);
        // Look for images, canvas, or svg elements within or near this element
        const qrElements = element.querySelectorAll('img, canvas, svg');
        qrElements.forEach(el => {
          const rect = el.getBoundingClientRect();
          const isSquare = Math.abs(rect.width - rect.height) < 20;
          const isReasonableSize = rect.width > 50 && rect.width < 300;
          if (isSquare && isReasonableSize) {
            elements.push(el);
          }
        });
        
        // Also check siblings and parent elements
        const siblings = element.parentElement?.querySelectorAll('img, canvas, svg') || [];
        siblings.forEach(el => {
          const rect = el.getBoundingClientRect();
          const isSquare = Math.abs(rect.width - rect.height) < 20;
          const isReasonableSize = rect.width > 50 && rect.width < 300;
          if (isSquare && isReasonableSize && !elements.includes(el)) {
            elements.push(el);
          }
        });
      }
    }
    
    // If no QR found near download text, use general selectors
    if (elements.length === 0) {
      const selectors = [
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
      ];
      
      for (const selector of selectors) {
        try {
          const found = document.querySelectorAll(selector);
          found.forEach(el => {
            // Check if element looks like a QR code (square-ish, reasonable size)
        const rect = el.getBoundingClientRect();
            const isSquare = Math.abs(rect.width - rect.height) < 20;
            const isReasonableSize = rect.width > 50 && rect.width < 300;
            
            if (isSquare && isReasonableSize && !elements.includes(el)) {
              elements.push(el);
            }
          });
        } catch (e) {
          // Some selectors might not work in all browsers
          console.log('[PV] Selector failed:', selector, e.message);
        }
      }
    }

    // Also look for elements by checking their visual characteristics
    const allImages = document.querySelectorAll('img, canvas, svg');
    allImages.forEach(el => {
        const rect = el.getBoundingClientRect();
      const isSquare = Math.abs(rect.width - rect.height) < 20;
      const isReasonableSize = rect.width > 100 && rect.width < 250;
      const hasQRHints = el.src?.includes('qr') || 
                        (el.className && typeof el.className === 'string' && el.className.toLowerCase().includes('qr')) ||
                        el.alt?.toLowerCase().includes('qr') ||
                        el.id?.toLowerCase().includes('qr');
      
      if ((isSquare && isReasonableSize) || hasQRHints) {
        if (!elements.includes(el)) {
          elements.push(el);
        }
      }
    });

    console.log('[PV] Found QR elements:', elements.length, elements);
    return elements;
  }



  addConsoleTest() {
    // Add a simple test function to the content script context
    // This will be available in the content script console, not page console
    console.log('[PV] Extension ready! To test:');
    console.log('[PV] 1. Go to chrome://extensions');
    console.log('[PV] 2. Click "Service worker" next to this extension');
    console.log('[PV] 3. In the service worker console, run: testExtensionAPI()');
    
    
    // Add test function to content script context
    this.testExtensionAPI = async () => {
      console.log('[PV] ===== TESTING EXTENSION API =====');
      
      const testPayload = {
        patient_first_name: 'TEST',
        patient_last_name: 'EXTENSION',
        patient_medical_card: 'TEST123',
        passport: '',
        phone: '',
        source: location.hostname,
        printed_via: 'DMED_TEST'
      };
      
      console.log('[PV] Test payload:', testPayload);
      
      try {
        const result = await chrome.runtime.sendMessage({
          type: 'pv:createAppointment',
          payload: testPayload
        });
        
        if (result?.success) {
          console.log('[PV] ✅ EXTENSION TEST SUCCESSFUL!', result);
    } else {
          console.error('[PV] ❌ EXTENSION TEST FAILED!', result?.error);
        }
      } catch (error) {
        console.error('[PV] Extension test exception:', error);
      }
    };

    // Add simple test for API via service worker
    this.testAPI = async () => {
      console.log('[PV] Testing API via service worker...');
      try {
        const result = await chrome.runtime.sendMessage({
          type: 'pv:createAppointment',
          payload: {
            patient_first_name: 'Test',
            patient_last_name: 'API',
            patient_medical_card: 'TEST123'
          }
        });
        console.log('[PV] API test result:', result);
        return result;
      } catch (err) {
        console.error('[PV] API test failed:', err);
        return { success: false, error: err.message };
      }
    };

    // Add simple test for service worker communication
    this.testServiceWorker = async () => {
      console.log('[PV] Testing service worker communication...');
      try {
        const result = await chrome.runtime.sendMessage({
          type: 'test'
        });
        console.log('[PV] Service worker test result:', result);
        return result;
      } catch (err) {
        console.error('[PV] Service worker test failed:', err);
        return { success: false, error: err.message };
      }
    };
  }
}

new PayVerifyExtension();