# Pay-Verify Chrome Extension

A Chrome extension for medical access management that automatically creates appointments in Pay-Verify when printing patient records.

## Features

- **Automatic Appointment Creation**: Creates appointments in Pay-Verify system when printing patient records
- **Patient Data Extraction**: Automatically extracts patient information from DMED API calls
- **Print Event Detection**: Detects print events (Ctrl+P, print buttons) on patient records
- **QR Code Replacement**: Replaces DMED QR codes with Pay-Verify QR codes in print preview
- **Fresh Appointments**: Creates a new appointment for every print (no caching)
- **Visual Indicator**: Green "ON" badge on toolbar icon when active

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked" and select this directory
4. The extension will appear in your toolbar

## Usage

1. **Install Extension**: Load the extension in Chrome (see Installation section)
2. **Navigate to DMED**: Go to `https://mis.dmed.uz/` and open a patient record
3. **Print Patient Record**: Click the print button or press Ctrl+P
4. **Automatic Appointment**: The extension will automatically:
   - Extract patient data (name, medical card number)
   - Create a fresh appointment in Pay-Verify system
   - Generate a unique QR code for the appointment
   - Replace DMED's QR code with the Pay-Verify QR code
   - Show the QR code value for verification

## Files Structure

- `manifest.json` - MV3 extension configuration
- `background.js` - Service worker for API communication with Pay-Verify
- `content.js` - Content script that detects print events, extracts patient data, and replaces QR codes
- `page_hook.js` - Injects into page context to intercept API calls
- `lib/qrcodejs.global.min.js` - QR code generation library (davidshimjs/qrcodejs)
- `lib/qrcode.esm.js` - QR code generation library (npm qrcode ESM build)
- `icons/` - Extension icons (placeholder)

## Technical Details

- **API Integration**: Communicates with Pay-Verify API at `https://192.168.31.135/medical_access/api/create-appointment/` (with HTTP fallback)
- **Patient Data Extraction**: Monitors DMED API calls to extract patient information
- **Print Event Detection**: Listens for print button clicks and `window.print()` calls
- **QR Code Generation**: Uses dual QR libraries (davidshimjs/qrcodejs and npm qrcode) for maximum compatibility
- **QR Code Replacement**: Replaces DMED QR codes with Pay-Verify QR codes in print preview
- **Fresh Appointments**: Creates a new appointment for every print (no caching)
- **Message Passing**: Uses Chrome's message passing API between content and background scripts
- **Error Handling**: Comprehensive logging and error handling for debugging

## Development

The extension is built with Chrome Manifest V3 and includes:
- Modern ES6+ JavaScript
- Comprehensive error handling and logging
- Clean separation of concerns between components
- No external dependencies

## Notes

- The extension automatically activates when visiting DMED (`https://mis.dmed.uz/`)
- Appointments are created only when printing patient records
- Every print creates a fresh appointment with a unique QR code
- QR codes encode exactly the server's `qr_code` value (e.g., `TFZOVIO96CAJ`)
- Visual QR code labels show the exact encoded value for verification
- All API communication is logged to the browser console for debugging
- The extension respects Chrome's security model and permissions
