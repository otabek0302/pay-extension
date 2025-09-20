// service_worker.js (MV3) - Service worker for API calls and badge management

console.log('[PV SW] Service worker script loaded');

const URLS = [
  'https://192.168.31.135/medical_access/api/create-appointment/',
  'http://192.168.31.135/medical_access/api/create-appointment/'
];

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  console.log('[PV SW] Message received:', msg);
  
  // Handle test messages
  if (msg?.type === 'test') {
    console.log('[PV SW] Test message received - service worker is working!');
    sendResponse({ success: true, message: 'Service worker is working!' });
    return;
  }
  
  // Handle API calls
  if (msg?.type === 'pv:createAppointment') {
    (async () => {
      try {
        console.log('[PV SW] ===== CREATING APPOINTMENT =====');
        console.log('[PV SW] Payload:', msg.payload);
        
        const body = {
          token: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
          patient: {
            first_name: msg.payload.patient_first_name || '',
            last_name: msg.payload.patient_last_name || '',
            medical_card_number: msg.payload.patient_medical_card || ''
          },
          appointment_duration_hours: 24
        };

        console.log('[PV SW] Request body:', body);

        let lastErr;
        for (const url of URLS) {
          try {
            console.log('[PV SW] Attempting:', url);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);
            
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
              signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            console.log('[PV SW] Response received:', res.status, res.statusText);
            
            if (!res.ok) {
              const errorText = await res.text().catch(() => '');
              lastErr = `HTTP ${res.status}: ${errorText}`;
              console.log('[PV SW] Request failed:', lastErr);
              continue;
            }
            
            const json = await res.json();
            console.log('[PV SW] Response JSON:', json);
            
            if (json.success && json.qr_code) {
              console.log('[PV SW] ✅ APPOINTMENT CREATED SUCCESSFULLY:', json);
              sendResponse({ success: true, ...json });
              return;
            } else {
              lastErr = `Invalid response: ${JSON.stringify(json)}`;
              console.log('[PV SW] Invalid response:', lastErr);
              continue;
            }
          } catch (e) {
            lastErr = String(e?.message || e);
            console.log('[PV SW] Request error:', lastErr);
            console.log('[PV SW] Error details:', e);
          }
        }
        
        console.log('[PV SW] ❌ ALL ATTEMPTS FAILED:', lastErr);
        sendResponse({ success: false, error: lastErr || 'Network error' });
      } catch (e) {
        const error = String(e?.message || e);
        console.log('[PV SW] ❌ SERVICE WORKER ERROR:', error);
        sendResponse({ success: false, error });
      }
    })();
    
    return true; // Keep channel open for async response
  }
  
  sendResponse({ success: false, error: 'Unknown message type' });
});

// Badge management
chrome.runtime.onInstalled.addListener(() => {
  try {
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    console.log('[PV SW] Service worker installed');
  } catch (e) {
    console.log('[PV SW] Service worker installed (badge unavailable)');
  }
});

chrome.runtime.onStartup.addListener(() => {
  try {
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    console.log('[PV SW] Service worker started');
  } catch (e) {
    console.log('[PV SW] Service worker started (badge unavailable)');
  }
});

