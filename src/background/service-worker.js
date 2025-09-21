// PayVerify Service Worker - Bundled for Chrome Extensions

// ===== CONSTANTS =====
const API = {
  DEFAULT_URL: 'https://192.168.31.135',
  DEFAULT_TOKEN: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
  ENDPOINT: '/medical_access/api/create-appointment/',
  TIMEOUT: 15000,
  MAX_RETRIES: 2
};

const STORAGE_KEYS = {
  API_TOKEN: 'apiToken',
  API_URL: 'apiUrl'
};

// ===== STORAGE MANAGER =====
const StorageManager = {
  async getApiConfig() {
    try {
      const result = await chrome.storage.sync.get([
        STORAGE_KEYS.API_TOKEN,
        STORAGE_KEYS.API_URL
      ]);
      
      return {
        apiToken: result[STORAGE_KEYS.API_TOKEN] || API.DEFAULT_TOKEN,
        apiUrl: result[STORAGE_KEYS.API_URL] || API.DEFAULT_URL
      };
    } catch (error) {
      console.error('[Storage] Failed to get API config:', error);
      return {
        apiToken: API.DEFAULT_TOKEN,
        apiUrl: API.DEFAULT_URL
      };
    }
  }
};

// ===== MESSAGE HANDLER =====
const MessageHandler = {
  setupMessageListener(handlers) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const handler = handlers[message.type];
      if (handler) {
        handler(message, sender, sendResponse);
        return true;
      }
      sendResponse({ success: false, error: 'Unknown message type' });
      return false;
    });
  }
};

// ===== MAIN SERVICE WORKER =====
class PayVerifyServiceWorker {
  constructor() {
    this.setupMessageHandlers();
    this.setupInstallationHandlers();
  }

  setupMessageHandlers() {
    MessageHandler.setupMessageListener({
      'pv:createAppointment': this.handleCreateAppointment.bind(this)
    });
  }

  async handleCreateAppointment(msg, sender, sendResponse) {
    (async () => {
      try {
        console.log('[PV SW] Creating appointment');
        
        const config = await StorageManager.getApiConfig();
        const baseUrls = [
          `${config.apiUrl}${API.ENDPOINT}`
        ];
        
        const body = {
          token: config.apiToken,
          patient: {
            first_name: msg.payload.patient_first_name || '',
            last_name: msg.payload.patient_last_name || '',
            medical_card_number: msg.payload.patient_medical_card || ''
          },
          appointment_duration_hours: 24
        };

        let lastErr;
        let attemptCount = 0;
        const maxAttempts = baseUrls.length * API.MAX_RETRIES;
        
        for (const url of baseUrls) {
          for (let retry = 0; retry < API.MAX_RETRIES; retry++) {
            attemptCount++;
            try {
              if (retry > 0) {
                const delay = Math.min(1000 * Math.pow(2, retry - 1), 5000);
                await new Promise(resolve => setTimeout(resolve, delay));
              }
              
              
              const controller = new AbortController();
              const timeoutId = setTimeout(() => controller.abort(), API.TIMEOUT);
              
              const res = await fetch(url, {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json',
                  'User-Agent': 'PayVerify-Extension/1.0.0'
                },
                body: JSON.stringify(body),
                signal: controller.signal
              });
              
              
              clearTimeout(timeoutId);
              
              if (!res.ok) {
                const errorText = await res.text().catch(() => '');
                lastErr = `HTTP ${res.status}: ${errorText}`;
                
                if (res.status >= 400 && res.status < 500) {
                  break;
                }
                continue;
              }
              
              const json = await res.json();
              
              if (json.success && json.qr_code) {
                console.log('[PV SW] Appointment created successfully');
                sendResponse({ success: true, ...json });
                return;
              } else {
                lastErr = `Invalid response: ${JSON.stringify(json)}`;
                continue;
              }
            } catch (e) {
              lastErr = String(e?.message || e);
              console.error('[PV SW] Request failed:', e);
              
              if (e.name === 'AbortError') {
                lastErr = 'Request timeout';
                break;
              }
              
              // Handle specific error types
              if (e.message && e.message.includes('Failed to fetch')) {
                lastErr = `Network error: Cannot reach API server. Error: ${e.message}. Check if server is running and accessible from this network.`;
                break;
              }
              
              if (e.message && e.message.includes('net::ERR_CONNECTION_REFUSED')) {
                lastErr = 'Connection refused: API server is not running or not accessible on this network.';
                break;
              }
              
              if (e.message && e.message.includes('net::ERR_NAME_NOT_RESOLVED')) {
                lastErr = 'DNS resolution failed: Cannot resolve API server address.';
                break;
              }
              
              if (e.message && e.message.includes('CORS')) {
                lastErr = 'CORS error: API server may not allow extension requests. Please check API configuration.';
                break;
              }
            }
          }
        }
        
        console.log('[PV SW] All attempts failed:', lastErr);
        sendResponse({ success: false, error: lastErr || 'Network error' });
      } catch (e) {
        const error = String(e?.message || e);
        console.log('[PV SW] Service worker error:', error);
        sendResponse({ success: false, error });
      }
    })();
    
    return true;
  }

  setupInstallationHandlers() {
    chrome.runtime.onInstalled.addListener(() => {
      this.setBadge();
    });

    chrome.runtime.onStartup.addListener(() => {
      this.setBadge();
    });
  }

  setBadge() {
    try {
      chrome.action.setBadgeText({ text: 'ON' });
      chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    } catch (e) {
      // Badge unavailable
    }
  }
}

new PayVerifyServiceWorker();