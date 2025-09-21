
import { STORAGE_KEYS, API } from './constants.js';

export class StorageManager {
  static async getApiConfig() {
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

  static async saveApiConfig(config) {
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

  static async clearApiConfig() {
    try {
      await chrome.storage.sync.clear();
      return true;
    } catch (error) {
      console.error('[Storage] Failed to clear API config:', error);
      return false;
    }
  }

  static validateConfig(config) {
    const errors = [];
    
    if (!config.apiToken || typeof config.apiToken !== 'string') {
      errors.push('API token is required');
    }
    
    if (!config.apiUrl || typeof config.apiUrl !== 'string') {
      errors.push('API URL is required');
    } else {
      try {
        new URL(config.apiUrl);
      } catch (e) {
        errors.push('API URL must be valid');
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }
}
