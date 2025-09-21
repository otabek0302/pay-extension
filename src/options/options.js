// PayVerify Options Page - Bundled for Chrome Extensions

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
  },

  async saveApiConfig(config) {
    try {
      await chrome.storage.sync.set({
        [STORAGE_KEYS.API_TOKEN]: config.apiToken,
        [STORAGE_KEYS.API_URL]: config.apiUrl
      });
      return true;
    } catch (error) {
      console.error('[Storage] Failed to save API config:', error);
      return false;
    }
  }
};

// ===== OPTIONS PAGE =====
class PayVerifyOptions {
  constructor() {
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.bindEvents();
  }

  async loadSettings() {
    try {
      const config = await StorageManager.getApiConfig();
      
      document.getElementById('apiToken').value = config.apiToken;
      document.getElementById('apiUrl').value = config.apiUrl;
      
      this.showStatus('Settings loaded successfully', 'success');
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.showStatus('Failed to load settings', 'error');
    }
  }

  async saveSettings() {
    try {
      const apiToken = document.getElementById('apiToken').value.trim();
      const apiUrl = document.getElementById('apiUrl').value.trim();

      if (!apiToken) {
        this.showStatus('API Token is required', 'error');
        return false;
      }

      if (!apiUrl) {
        this.showStatus('API URL is required', 'error');
        return false;
      }

      try {
        new URL(apiUrl);
      } catch (e) {
        this.showStatus('Invalid API URL format', 'error');
        return false;
      }

      await StorageManager.saveApiConfig({ apiToken, apiUrl });

      this.showStatus('Settings saved successfully!', 'success');
      return true;
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showStatus('Failed to save settings', 'error');
      return false;
    }
  }

  async testConnection() {
    const testResults = document.getElementById('testResults');
    testResults.innerHTML = '<div class="status info">Testing connection...</div>';

    try {
      const config = await StorageManager.getApiConfig();

      const testPayload = {
        token: config.apiToken,
        patient: {
          first_name: 'TEST',
          last_name: 'CONNECTION',
          medical_card_number: 'TEST123'
        },
        appointment_duration_hours: 24
      };

      const endpoints = [`${config.apiUrl}${API.ENDPOINT}`];

      let success = false;
      let errorMessage = '';

      for (const endpoint of endpoints) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), API.TIMEOUT);
          
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(testPayload),
            signal: controller.signal
          });
          
          clearTimeout(timeoutId);

          if (response.ok) {
            const result = await response.json();
            if (result.success) {
              success = true;
              testResults.innerHTML = `
                <div class="status success">
                  ✅ Connection successful!<br>
                  Endpoint: ${endpoint}<br>
                  Response: ${JSON.stringify(result, null, 2)}
                </div>
              `;
              break;
            } else {
              errorMessage = `API Error: ${result.error || 'Unknown error'}`;
            }
          } else {
            errorMessage = `HTTP ${response.status}: ${response.statusText}`;
          }
        } catch (error) {
          errorMessage = `Network Error: ${error.message}`;
          console.error('Connection test failed for', endpoint, error);
        }
      }

      if (!success) {
        testResults.innerHTML = `
          <div class="status error">
            ❌ Connection failed<br>
            Error: ${errorMessage}<br>
            <small>Please check your API token and URL settings.</small>
          </div>
        `;
      }

    } catch (error) {
      console.error('Connection test error:', error);
      testResults.innerHTML = `
        <div class="status error">
          ❌ Test failed: ${error.message}
        </div>
      `;
    }
  }

  async resetSettings() {
    try {
      document.getElementById('apiToken').value = API.DEFAULT_TOKEN;
      document.getElementById('apiUrl').value = API.DEFAULT_URL;
      
      await chrome.storage.sync.clear();
      this.showStatus('Settings reset to defaults', 'info');
    } catch (error) {
      console.error('Failed to reset settings:', error);
      this.showStatus('Failed to reset settings', 'error');
    }
  }

  showStatus(message, type) {
    const statusDiv = document.getElementById('status');
    statusDiv.innerHTML = `<div class="status ${type}">${message}</div>`;
    
    if (type === 'success') {
      setTimeout(() => {
        statusDiv.innerHTML = '';
      }, 3000);
    }
  }

  bindEvents() {
    document.getElementById('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.saveSettings();
    });

    document.getElementById('testConnection').addEventListener('click', async () => {
      const saved = await this.saveSettings();
      if (saved) {
        await this.testConnection();
      }
    });

    document.getElementById('runTest').addEventListener('click', async () => {
      await this.testConnection();
    });

    document.getElementById('resetSettings').addEventListener('click', () => {
      if (confirm('Are you sure you want to reset all settings to defaults?')) {
        this.resetSettings();
      }
    });

    let saveTimeout;
    ['apiToken', 'apiUrl'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => {
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
          this.saveSettings();
        }, 1000);
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PayVerifyOptions();
});