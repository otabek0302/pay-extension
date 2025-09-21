# API Documentation

## Pay-Verify API Integration

### Endpoint

**URL**: `https://192.168.31.135/medical_access/api/create-appointment/`
**Method**: `POST`
**Content-Type**: `application/json`

### Authentication

The API uses token-based authentication. Include your API token in the request body.

### Request Format

```json
{
  "token": "776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8",
  "patient": {
    "first_name": "GULBAXOR SINDOR QIZI",
    "last_name": "JABBOROVA",
    "medical_card_number": "YO9056"
  },
  "appointment_duration_hours": 24
}
```

### Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `token` | string | Yes | API authentication token |
| `patient` | object | Yes | Patient information |
| `patient.first_name` | string | Yes | Patient's first name |
| `patient.last_name` | string | Yes | Patient's last name |
| `patient.medical_card_number` | string | Yes | Medical card number |
| `appointment_duration_hours` | number | Yes | Appointment duration (default: 24) |

### Response Format

#### Success Response (200 OK)

```json
{
  "success": true,
  "appointment_id": 11,
  "qr_code": "M99V84VAH4IG",
  "expires_at": "2025-09-22T10:10:53.048553+00:00",
  "patient_name": "GULBAXOR SINDOR QIZI JABBOROVA",
  "patient_medical_card": "YO9056",
  "message": "Appointment created successfully"
}
```

#### Error Response (4xx/5xx)

```json
{
  "success": false,
  "error": "Error message description"
}
```

### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `success` | boolean | Indicates if request was successful |
| `appointment_id` | number | Unique appointment identifier |
| `qr_code` | string | QR code for the appointment |
| `expires_at` | string | ISO 8601 expiration timestamp |
| `patient_name` | string | Full patient name |
| `patient_medical_card` | string | Medical card number |
| `message` | string | Success/error message |

## Error Codes

### HTTP Status Codes

| Code | Description | Action |
|------|-------------|---------|
| 200 | Success | Continue processing |
| 400 | Bad Request | Check request format |
| 401 | Unauthorized | Verify API token |
| 404 | Not Found | Check API endpoint |
| 405 | Method Not Allowed | Use POST method |
| 500 | Internal Server Error | Contact support |

### Common Error Messages

| Error | Cause | Solution |
|-------|-------|----------|
| `Invalid token` | Wrong API token | Verify token in extension options |
| `Patient data required` | Missing patient info | Check data extraction |
| `Server error` | Pay-Verify server issue | Check server status |
| `Network error` | Connection issue | Verify network connectivity |

## Extension API Usage

### Content Script Integration

The extension automatically makes API calls when print events are detected:

```javascript
// Automatic API call
const result = await fetch('https://192.168.31.135/medical_access/api/create-appointment/', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'User-Agent': 'PayVerify-Extension/1.0.0'
  },
  body: JSON.stringify({
    token: apiToken,
    patient: {
      first_name: extractedFirstName,
      last_name: extractedLastName,
      medical_card_number: extractedCardNumber
    },
    appointment_duration_hours: 24
  })
});
```

### Data Extraction

The extension extracts patient data from DMED web pages:

```javascript
// Extracted data format
const payload = {
  patient_first_name: "GULBAXOR SINDOR QIZI",
  patient_last_name: "JABBOROVA",
  patient_medical_card: "YO9056",
  passport: "",
  phone: "",
  source: "mis.dmed.uz",
  printed_via: "DMED"
};
```

### QR Code Integration

After successful API call, the extension replaces QR codes:

```javascript
// QR code replacement
if (result.success && result.qr_code) {
  await this.replaceDMEDQR(result.qr_code);
}
```

## Configuration

### API Settings

Configure the API in extension options:

```javascript
// Default configuration
const API = {
  DEFAULT_URL: 'https://192.168.31.135',
  DEFAULT_TOKEN: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
  ENDPOINT: '/medical_access/api/create-appointment/',
  TIMEOUT: 15000,
  MAX_RETRIES: 2
};
```

### Storage

API credentials are stored securely in Chrome storage:

```javascript
// Store API config
await chrome.storage.sync.set({
  apiToken: 'your-api-token',
  apiUrl: 'https://your-server.com'
});

// Retrieve API config
const config = await chrome.storage.sync.get(['apiToken', 'apiUrl']);
```

## Testing

### Manual API Testing

Test the API endpoint directly:

```bash
# Using curl
curl -X POST https://192.168.31.135/medical_access/api/create-appointment/ \
  -H "Content-Type: application/json" \
  -d '{
    "token": "776b7cfae1908878f78ba5a9084f78ba5a9084f660498feea87bb0c679492e97de3529a16a8",
    "patient": {
      "first_name": "TEST",
      "last_name": "CONNECTION",
      "medical_card_number": "TEST123"
    },
    "appointment_duration_hours": 24
  }'
```

### Extension Testing

Use the "Test Connection" feature in extension options:

1. Open extension options
2. Click "Test Connection"
3. Verify success response
4. Check appointment creation in Pay-Verify system

## Security

### API Token Security

- Store tokens securely in Chrome storage
- Never log tokens in console
- Use HTTPS for all communications
- Rotate tokens regularly

### Network Security

- Verify SSL certificates
- Check for man-in-the-middle attacks
- Monitor API usage
- Implement rate limiting

### Data Privacy

- Patient data is only transmitted to Pay-Verify API
- No data is stored locally except API credentials
- All communications are encrypted
- Follow HIPAA compliance guidelines

## Monitoring

### API Health Checks

Monitor API endpoint health:

```bash
# Health check endpoint
curl https://192.168.31.135/medical_access/api/health/
```

### Usage Monitoring

Track API usage and performance:

- Monitor response times
- Check error rates
- Track appointment creation success
- Monitor QR code generation

### Logging

The extension logs important events:

```javascript
// Success logging
console.log('[PV] API response:', result);

// Error logging
console.error('[PV] API call failed:', error);
```
