const API = {
  DEFAULT_URL: 'https://192.168.31.135',
  DEFAULT_TOKEN: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
  ENDPOINT: '/medical_access/api/create-appointment/',
  TIMEOUT: 15000,
  MAX_RETRIES: 2
};

const QR = {
  GLOBAL_LIB_PATH: 'src/content/qr/qrcodejs.global.min.js',
  ESM_LIB_PATH: 'src/content/qr/qrcode.esm.js',
  LOAD_TIMEOUT: 10000,
  MIN_SIZE: 140,
  DEFAULT_SIZE: 200,
  MAX_SIZE: 240,
  ERROR_CORRECTION_LEVEL: 'M'
};

const PAYLOAD = {
  MAX_PACKETS: 50,
  MAX_WAIT_ATTEMPTS: 12,
  WAIT_INTERVAL: 250,
  HINT_KEYS: ['patient','first','last','name','passport','phone','medical','card','invoice','appointment'],
  URL_HINTS: ['patient','patients','invoice','print','ticket','check','appointment']
};

const PRINT = {
  BUTTON_REGEX: /a4|термо|терм|thermal|печать|print/
};

const MESSAGES = {
  CREATE_APPOINTMENT: 'pv:createAppointment',
  TEST_SW: 'test'
};

const STORAGE_KEYS = {
  API_TOKEN: 'apiToken',
  API_URL: 'apiUrl'
};