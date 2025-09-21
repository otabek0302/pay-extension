# Troubleshooting Guide

## Common Issues and Solutions

### 1. Extension Not Loading

**Symptoms**:
- Extension doesn't appear in Chrome extensions list
- "Failed to load extension" error
- Extension icon missing from toolbar

**Solutions**:
```bash
# Check Chrome version
chrome://version/

# Verify manifest.json exists
ls dist/manifest.json

# Rebuild extension
npm run build

# Reload extension in Chrome
chrome://extensions/ → Reload button
```

### 2. API Connection Failures

**Symptoms**:
- "Test Connection" fails
- "Network error" in console
- "Failed to fetch" errors

**Solutions**:

**Check API URL**:
```bash
# Test API endpoint manually
curl -X GET https://192.168.31.135/medical_access/dashboard/

# Verify Pay-Verify server is running
docker ps | grep payverify
```

**Check API Token**:
```bash
# Verify token format (64 characters)
echo "776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8" | wc -c
```

**Network Issues**:
- Check firewall settings
- Verify DNS resolution
- Test from different network

### 3. QR Code Issues

**Symptoms**:
- QR codes not replacing
- "QR library failed to load" errors
- Original QR codes still showing

**Solutions**:

**Check QR Library Loading**:
```javascript
// Open browser console and check
console.log(window.__pvQRReady);
```

**Verify QR Elements**:
```javascript
// Check if QR elements are found
console.log(document.querySelectorAll('img, canvas, svg'));
```

**Manual QR Test**:
- Try printing different pages
- Check if patient data is extracted
- Verify API response contains QR code

### 4. Print Detection Issues

**Symptoms**:
- Extension not triggering on print
- No console messages when printing
- Patient data not extracted

**Solutions**:

**Check Page Context**:
```javascript
// Verify extension is active
console.log('Extension active:', window.__pvHookInstalled);
```

**Test Print Events**:
```javascript
// Manually trigger print
window.print();
```

**Verify Patient Data**:
```javascript
// Check if patient data is captured
console.log('Packets:', window.__pvPackets);
```

### 5. Patient Data Extraction Issues

**Symptoms**:
- "No payload found" errors
- Empty patient information
- API calls with missing data

**Solutions**:

**Check Network Traffic**:
```javascript
// Open DevTools → Network tab
// Look for API calls with patient data
```

**Verify Page Structure**:
```javascript
// Check if page contains patient information
console.log(document.body.innerHTML.includes('patient'));
```

**Manual Data Check**:
- Verify DMED page contains patient data
- Check if data is in expected format
- Test with different patient records

## Debug Mode

### Enable Detailed Logging

1. **Open Chrome DevTools** (F12)
2. **Go to Console tab**
3. **Filter by extension**:
   - Type `[PV]` in filter
   - Look for extension-specific messages

### Common Debug Messages

**Success Messages**:
```
[PV] Making direct API call from content script
[PV] API response: {success: true, ...}
[PV] QR code replaced successfully
```

**Error Messages**:
```
[PV] API call failed: Network error
[PV] Appointment creation failed: Invalid token
[PV] No DMED QR to replace
```

### Network Debugging

**Check API Requests**:
1. Open DevTools → Network tab
2. Filter by "create-appointment"
3. Look for POST requests to Pay-Verify API
4. Check request/response details

**Verify CORS**:
- Look for OPTIONS requests
- Check for CORS error messages
- Verify response headers

## Performance Issues

### Slow Response Times

**Symptoms**:
- Extension takes long to respond
- Timeout errors
- Slow QR code replacement

**Solutions**:

**Check Network Latency**:
```bash
# Test API response time
curl -w "@curl-format.txt" -o /dev/null -s https://192.168.31.135/medical_access/api/create-appointment/
```

**Optimize Extension**:
- Clear browser cache
- Restart Chrome
- Update extension to latest version

### Memory Issues

**Symptoms**:
- Chrome becomes slow
- High memory usage
- Extension crashes

**Solutions**:
- Close unused tabs
- Restart Chrome
- Check for extension conflicts

## Environment-Specific Issues

### Development Environment

**Common Issues**:
- Self-signed certificates
- Local network restrictions
- Development server not running

**Solutions**:
```bash
# Start Pay-Verify server
docker-compose up -d

# Check server status
curl http://localhost:8000/health
```

### Production Environment

**Common Issues**:
- SSL certificate problems
- Network security policies
- Load balancer configurations

**Solutions**:
- Verify SSL certificates
- Check firewall rules
- Test from production network

## Getting Help

### Collect Debug Information

When reporting issues, include:

1. **Chrome Version**:
   ```
   chrome://version/
   ```

2. **Extension Version**:
   ```
   chrome://extensions/
   ```

3. **Console Logs**:
   - Copy all `[PV]` messages
   - Include error stack traces

4. **Network Logs**:
   - Screenshot of Network tab
   - API request/response details

5. **System Information**:
   - Operating system
   - Browser version
   - Network environment

### Contact Support

- **GitHub Issues**: Create detailed issue report
- **Email**: Include debug information
- **Documentation**: Check this guide first

### Self-Help Resources

- [Installation Guide](installation.md)
- [API Documentation](api.md)
- [Architecture Overview](architecture.md)
- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
