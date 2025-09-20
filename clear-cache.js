// clear-cache.js - Run this in browser console to clear old cache
// This ensures no old cached data interferes with fresh appointments

console.log('🧹 Clearing Pay-Verify extension cache...');

chrome.storage.local.remove(['pvApptCache', 'pvLastSig', 'pvLastAt'], () => {
  console.log('✅ Cache cleared successfully!');
  console.log('📝 Old cached data removed:');
  console.log('   - pvApptCache (appointment cache)');
  console.log('   - pvLastSig (last signature)');
  console.log('   - pvLastAt (last attempt time)');
  console.log('');
  console.log('🚀 Extension is now ready for fresh appointments!');
  console.log('   Every print will create a new appointment with a unique QR code.');
  console.log('');
  console.log('📋 Next steps:');
  console.log('   1. Reload the extension in chrome://extensions/');
  console.log('   2. Go to DMED and open a patient record');
  console.log('   3. Click Print button');
  console.log('   4. Check console for: "Replaced DMED QR with Pay-Verify QR: [CODE]"');
  console.log('   5. Scan the QR - it should read exactly the [CODE] value');
});

// Also clear any in-memory cache
if (window.pvExtension) {
  window.pvExtension.invoiceCache = {};
  window.pvExtension.qrPreparedThisDoc = false;
  window.pvExtension.lastInvoiceId = null;
  console.log('✅ In-memory cache also cleared!');
}
