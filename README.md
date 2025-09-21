# PayVerify Chrome Extension

A Chrome extension that automatically integrates with DMED medical systems to create Pay-Verify appointments and replace QR codes when printing patient records.

## 🚀 Features

- **Automatic Integration**: Works seamlessly with DMED medical systems
- **Patient Data Extraction**: Automatically extracts patient information from web pages
- **Pay-Verify API Integration**: Creates appointments in Pay-Verify system
- **QR Code Replacement**: Replaces DMED QR codes with Pay-Verify QR codes
- **Print Event Detection**: Automatically triggers on print actions
- **Secure Configuration**: Stores API credentials securely in Chrome storage
- **Error Handling**: Robust error handling with fallback mechanisms

## 📋 Prerequisites

- Chrome browser (version 88+)
- Pay-Verify API server running
- Valid Pay-Verify API token
- Access to DMED medical system

## 🔧 Installation

### Option 1: Load Unpacked Extension (Development)

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd chrome-extension
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Build the extension**:
   ```bash
   npm run build
   ```

4. **Load in Chrome**:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist` folder

### Option 2: Package Extension (Production)

1. **Build and package**:
   ```bash
   npm run package
   ```

2. **Install from zip**:
   - The zip file will be created in the `package` folder
   - Extract and load as unpacked extension

## ⚙️ Configuration

1. **Open Extension Options**:
   - Right-click the extension icon
   - Select "Options"

2. **Configure API Settings**:
   - **API Token**: Enter your Pay-Verify API token
   - **API Base URL**: Enter your Pay-Verify server URL (e.g., `https://192.168.31.135`)

3. **Test Connection**:
   - Click "Test Connection" to verify settings
   - Should show "Connection successful!"

## 📖 Usage

1. **Navigate to DMED System**:
   - Go to any DMED medical system page (e.g., `https://mis.dmed.uz/appointments/active`)

2. **Print Patient Records**:
   - Click any print button
   - Press Ctrl+P (or Cmd+P on Mac)
   - Use any print functionality

3. **Automatic Processing**:
   - Extension detects print event
   - Extracts patient data automatically
   - Creates Pay-Verify appointment
   - Replaces QR code with Pay-Verify QR code

## 🏗️ Project Structure

```
chrome-extention/
├── public/                 # Static files and manifest
│   ├── manifest.json      # Extension manifest
│   └── assets/           # Icons and static assets
├── src/                  # Source code
│   ├── background/       # Service worker
│   ├── content/         # Content scripts
│   ├── options/         # Options page
│   └── vendor/          # Third-party libraries
├── dist/                # Built extension (for loading)
├── package/             # Packaged extension (for distribution)
├── scripts/             # Build and utility scripts
└── docs/               # Documentation
```

## 🛠️ Development

### Available Scripts

- `npm run build` - Build the extension
- `npm run package` - Build and package for distribution
- `npm run icons` - Generate extension icons
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier
- `npm run clean` - Clean build directories

### Building

```bash
# Install dependencies
npm install

# Build extension
npm run build

# Package for distribution
npm run package
```

## 🔒 Security

- API tokens are stored securely in Chrome's sync storage
- No sensitive data is transmitted to external servers except Pay-Verify API
- Extension only works on authorized DMED domains
- All network requests use HTTPS

## 🐛 Troubleshooting

### Common Issues

1. **Extension not loading**:
   - Check Chrome version (requires 88+)
   - Ensure "Developer mode" is enabled
   - Verify `dist` folder contains all files

2. **API connection fails**:
   - Verify API URL and token in options
   - Check network connectivity to Pay-Verify server
   - Test connection using "Test Connection" button

3. **QR codes not replacing**:
   - Check browser console for errors
   - Verify patient data is being extracted
   - Ensure Pay-Verify API is responding correctly

4. **Print detection not working**:
   - Check if extension is active on the page
   - Verify page is on authorized DMED domain
   - Check browser console for error messages

### Debug Mode

Enable debug logging by opening Chrome DevTools and checking the console for detailed error messages.

## 📄 License

This project is licensed under the ISC License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

For support and questions:
- Check the [documentation](docs/)
- Review [troubleshooting guide](docs/troubleshooting.md)
- Open an issue on GitHub

## 🔄 Version History

- **v1.0.0** - Initial release
  - Basic DMED integration
  - Pay-Verify API integration
  - QR code replacement
  - Print event detection
