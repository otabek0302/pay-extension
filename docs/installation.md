# Installation Guide

## Quick Start

### 1. Prerequisites

- **Chrome Browser**: Version 88 or higher
- **Pay-Verify Server**: Running and accessible
- **API Token**: Valid Pay-Verify API token
- **Network Access**: Connection to both DMED and Pay-Verify systems

### 2. Download and Build

```bash
# Clone the repository
git clone <repository-url>
cd chrome-extension

# Install dependencies
npm install

# Build the extension
npm run build
```

### 3. Install in Chrome

1. **Open Chrome Extensions**:
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right corner)

2. **Load Extension**:
   - Click "Load unpacked"
   - Select the `dist` folder from the project directory
   - Extension should appear in your extensions list

3. **Pin Extension** (Optional):
   - Click the puzzle piece icon in Chrome toolbar
   - Pin the PayVerify extension for easy access

## Configuration

### 1. Open Extension Options

- Right-click the PayVerify extension icon
- Select "Options" from the context menu

### 2. Configure API Settings

**API Token**:
```
776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8
```

**API Base URL**:
```
https://192.168.31.135
```

### 3. Test Configuration

1. Click "Test Connection" button
2. Should see "✅ Connection successful!"
3. Click "Save Settings"

## Verification

### 1. Check Extension Status

- Extension icon should show "ON" badge
- No error messages in Chrome extensions page

### 2. Test on DMED Website

1. Navigate to DMED system: `https://mis.dmed.uz/appointments/active`
2. Try to print any patient record
3. Check browser console for success messages
4. Verify QR code is replaced with Pay-Verify QR

## Troubleshooting Installation

### Extension Won't Load

**Symptoms**: Extension doesn't appear in Chrome extensions list

**Solutions**:
- Verify Chrome version is 88+
- Check that "Developer mode" is enabled
- Ensure `dist` folder contains `manifest.json`
- Try reloading the extension

### Build Errors

**Symptoms**: `npm run build` fails

**Solutions**:
- Run `npm install` to ensure dependencies are installed
- Check Node.js version (requires 14+)
- Clear `node_modules` and reinstall: `rm -rf node_modules && npm install`

### API Connection Issues

**Symptoms**: "Test Connection" fails

**Solutions**:
- Verify API URL is correct and accessible
- Check API token is valid
- Ensure Pay-Verify server is running
- Test API endpoint manually in browser

## Advanced Installation

### Production Deployment

For production deployment:

```bash
# Build and package
npm run package

# This creates a zip file in package/ folder
# Upload to Chrome Web Store or distribute manually
```

### Multiple Environments

To configure for different environments:

1. **Development**: Use local Pay-Verify server
2. **Staging**: Use staging server URL
3. **Production**: Use production server URL

Update API Base URL in extension options for each environment.

## Security Considerations

### API Token Security

- Store API tokens securely
- Use environment-specific tokens
- Rotate tokens regularly
- Never commit tokens to version control

### Network Security

- Use HTTPS for all API communications
- Verify SSL certificates
- Monitor network traffic for anomalies

## Support

If you encounter issues during installation:

1. Check the [troubleshooting guide](troubleshooting.md)
2. Review browser console for error messages
3. Verify all prerequisites are met
4. Contact support team with detailed error information
