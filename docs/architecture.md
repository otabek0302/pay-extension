# Architecture Overview

## System Architecture

The PayVerify Chrome Extension follows a modular architecture designed for reliability, maintainability, and security.

## High-Level Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   DMED Website  │    │  Chrome Extension │    │ Pay-Verify API  │
│                 │    │                  │    │                 │
│  ┌───────────┐  │    │  ┌─────────────┐ │    │  ┌───────────┐  │
│  │   Print   │──┼────┼──│ Content     │ │    │  │           │  │
│  │  Button   │  │    │  │ Script      │ │    │  │           │  │
│  └───────────┘  │    │  └─────────────┘ │    │  │           │  │
│                 │    │        │         │    │  │           │  │
│  ┌───────────┐  │    │        ▼         │    │  │           │  │
│  │  Patient  │──┼────┼──┌─────────────┐ │    │  │           │  │
│  │   Data    │  │    │  │  API Call   │─┼────┼──│ Create    │  │
│  └───────────┘  │    │  │             │ │    │  │Appointment│  │
│                 │    │  └─────────────┘ │    │  │           │  │
│  ┌───────────┐  │    │        │         │    │  │           │  │
│  │ QR Code   │◄─┼────┼────────▼─────────┼────┼──│ QR Code   │  │
│  │ (DMED)    │  │    │  ┌─────────────┐ │    │  │ Response  │  │
│  └───────────┘  │    │  │ QR Replace  │ │    │  │           │  │
│                 │    │  └─────────────┘ │    │  │           │  │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Component Architecture

### 1. Content Script (`src/content/content.js`)

**Purpose**: Main extension logic that runs in the context of DMED web pages.

**Responsibilities**:
- Detect print events (button clicks, keyboard shortcuts, iframe prints)
- Extract patient data from network requests and DOM
- Make API calls to Pay-Verify
- Replace QR codes with Pay-Verify QR codes
- Handle QR code generation and display

**Key Methods**:
```javascript
class PayVerifyExtension {
  constructor()           // Initialize extension
  injectPageHook()        // Inject network monitoring script
  interceptPrint()        // Set up print event detection
  ensureQRPrepared()      // Ensure QR code is ready
  buildPayload()          // Extract patient data
  makeApiCall()           // Call Pay-Verify API
  replaceDMEDQR()         // Replace QR codes
  loadQRLib()            // Load QR code libraries
}
```

### 2. Page Hook (`src/content/page_hook.js`)

**Purpose**: Injected script that monitors network requests to capture patient data.

**Responsibilities**:
- Intercept `fetch` and `XMLHttpRequest` calls
- Capture request/response data
- Emit custom events with captured data
- Run in page context (not extension context)

**Key Features**:
```javascript
// Intercept fetch requests
window.fetch = async function(input, init = {}) {
  // ... capture and emit data
};

// Intercept XMLHttpRequest
XMLHttpRequest.prototype.send = function(body) {
  // ... capture and emit data
};
```

### 3. Service Worker (`src/background/service-worker.js`)

**Purpose**: Background script for handling API calls and extension lifecycle.

**Responsibilities**:
- Handle messages from content scripts
- Manage API calls to Pay-Verify
- Implement retry logic and error handling
- Set extension badge and status

**Key Methods**:
```javascript
class PayVerifyServiceWorker {
  setupMessageHandlers()           // Set up message listeners
  handleCreateAppointment()        // Process appointment creation
  setupInstallationHandlers()      // Handle extension lifecycle
  setBadge()                      // Update extension badge
}
```

### 4. Options Page (`src/options/`)

**Purpose**: Configuration interface for API settings.

**Components**:
- `options.html` - Configuration form
- `options.js` - Configuration logic

**Features**:
- API token and URL configuration
- Connection testing
- Settings validation
- Secure storage integration

### 5. Common Modules (`src/common/`)

**Purpose**: Shared utilities and constants.

**Modules**:
- `constants.js` - API endpoints, timeouts, default values
- `storage.js` - Chrome storage wrapper
- `messaging.js` - Extension messaging utilities
- `selectors.js` - DOM element selectors
- `utils.js` - General utility functions

## Data Flow

### 1. Print Event Detection

```
User clicks print button
         ↓
Content script detects click
         ↓
Triggers ensureQRPrepared()
         ↓
Waits for patient data
```

### 2. Patient Data Extraction

```
Page hook captures network requests
         ↓
Emits pv:net events
         ↓
Content script collects data
         ↓
buildPayload() extracts patient info
```

### 3. API Call Flow

```
Content script makes API call
         ↓
Pay-Verify API processes request
         ↓
Returns appointment + QR code
         ↓
Content script receives response
```

### 4. QR Code Replacement

```
Content script finds DMED QR elements
         ↓
Loads QR code library
         ↓
Generates new QR code
         ↓
Replaces original QR code
```

## Security Architecture

### 1. Content Security Policy (CSP)

The extension respects Chrome's CSP requirements:
- No inline scripts
- All resources loaded from extension URLs
- Secure communication protocols only

### 2. Permission Model

**Host Permissions**:
```json
{
  "host_permissions": [
    "*://*.dmed.uz/*",
    "*://mis.dmed.uz/*",
    "https://192.168.31.135/*"
  ]
}
```

**Storage Permissions**:
- `storage` - For secure API credential storage
- Uses `chrome.storage.sync` for cross-device sync

### 3. Network Security

- All API calls use HTTPS
- API tokens stored securely in Chrome storage
- No sensitive data logged in console
- Request validation and sanitization

## Error Handling Architecture

### 1. Retry Logic

```javascript
// Exponential backoff retry
for (let retry = 0; retry < API.MAX_RETRIES; retry++) {
  try {
    const response = await fetch(url, options);
    if (response.ok) break;
  } catch (error) {
    if (retry === API.MAX_RETRIES - 1) throw error;
    await delay(Math.pow(2, retry) * 1000);
  }
}
```

### 2. Fallback Mechanisms

- **QR Library Fallback**: Try global library first, then ESM
- **API Endpoint Fallback**: Try HTTPS first, then HTTP (if configured)
- **Data Extraction Fallback**: Multiple extraction strategies
- **Print Detection Fallback**: Multiple event types and selectors

### 3. Error Reporting

```javascript
// Structured error logging
console.error('[PV] Operation failed:', {
  operation: 'API_CALL',
  error: error.message,
  context: { url, method, payload }
});
```

## Performance Architecture

### 1. Lazy Loading

- QR libraries loaded only when needed
- Patient data extracted on demand
- API calls made only during print events

### 2. Caching

- QR library state cached (`window.__pvQRReady`)
- Patient data cached per document
- API configuration cached in storage

### 3. Optimization

- Minimal DOM queries
- Efficient event delegation
- Debounced print event handling
- Timeout-based cleanup

## Build Architecture

### 1. Build Pipeline

```
Source Code (src/)
         ↓
npm run build
         ↓
Bundle & Optimize
         ↓
Output (dist/)
```

### 2. Bundling Strategy

- **Content Scripts**: Bundled to avoid import/export issues
- **Background Scripts**: Bundled for Chrome compatibility
- **Options Page**: Bundled for consistency
- **Vendor Libraries**: Copied as-is for QR code generation

### 3. Asset Management

```
public/
├── manifest.json      # Extension manifest
└── assets/
    └── icons/         # Extension icons

src/
├── background/        # Service worker
├── content/          # Content scripts
├── options/          # Options page
└── vendor/           # Third-party libraries
```

## Deployment Architecture

### 1. Development

```bash
npm run build          # Build extension
# Load unpacked extension in Chrome
```

### 2. Production

```bash
npm run package        # Build and package
# Distribute zip file or upload to Chrome Web Store
```

### 3. Version Management

- Semantic versioning (1.0.0)
- Chrome Web Store compatibility
- Backward compatibility considerations
- Update notification system

## Monitoring and Debugging

### 1. Logging Strategy

- **Error Logs**: All errors logged with context
- **Warning Logs**: Non-critical issues and fallbacks
- **Info Logs**: Key operations and state changes
- **Debug Logs**: Detailed debugging information (development only)

### 2. Performance Monitoring

- API response times
- QR code generation performance
- Memory usage tracking
- Error rate monitoring

### 3. Debug Tools

- Chrome DevTools integration
- Extension-specific console filtering
- Network request inspection
- State inspection utilities
