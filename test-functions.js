// test-functions.js - Test functions for debugging

window.pvTestExtension = async function() {
  console.log('[PV] ===== TESTING EXTENSION API CALL =====');
  
  const testPayload = {
    patient_first_name: 'TEST',
    patient_last_name: 'EXTENSION',
    patient_medical_card: 'TEST123',
    passport: '',
    phone: '',
    source: location.hostname,
    printed_via: 'DMED_TEST'
  };
  
  console.log('[PV] Test payload:', testPayload);
  
  try {
    const result = await new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { action: 'createAppointment', appointmentData: testPayload },
        (resp) => {
          console.log('[PV] Test response:', resp);
          resolve(resp);
        }
      );
    });
    
    if (result?.success) {
      console.log('[PV] ✅ EXTENSION TEST SUCCESSFUL!', result);
      alert('✅ Extension test successful!\nAppointment ID: ' + result.appointment_id);
    } else {
      console.error('[PV] ❌ EXTENSION TEST FAILED!', result?.error);
      alert('❌ Extension test failed!\nError: ' + (result?.error || 'Unknown error'));
    }
  } catch (error) {
    console.error('[PV] Extension test exception:', error);
    alert('❌ Extension test exception: ' + error.message);
  }
};

window.pvTestDirect = async function() {
  console.log('[PV] ===== TESTING DIRECT API CALL =====');
  
  const testPayload = {
    token: '776b7cfae1908878f78ba5a9084f660498feea87bb0c679492e97de3529a16a8',
    patient: {
      first_name: 'TEST',
      last_name: 'DIRECT',
      medical_card_number: 'TEST123'
    },
    appointment_duration_hours: 24
  };
  
  console.log('[PV] Direct test payload:', testPayload);
  
  try {
    // Try HTTPS first
    console.log('[PV] Trying HTTPS...');
    let response = await fetch('https://192.168.31.135/medical_access/api/create-appointment/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testPayload)
    });
    
    if (!response.ok) {
      console.log('[PV] HTTPS failed, trying HTTP...');
      response = await fetch('http://192.168.31.135/medical_access/api/create-appointment/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(testPayload)
      });
    }
    
    const result = await response.json();
    
    if (result.success) {
      console.log('[PV] ✅ DIRECT TEST SUCCESSFUL!', result);
      alert('✅ Direct test successful!\nAppointment ID: ' + result.appointment_id);
    } else {
      console.error('[PV] ❌ DIRECT TEST FAILED!', result);
      alert('❌ Direct test failed!\nError: ' + (result.error || 'Unknown error'));
    }
  } catch (error) {
    console.error('[PV] Direct test exception:', error);
    alert('❌ Direct test exception: ' + error.message);
  }
};

console.log('[PV] Test functions loaded: pvTestExtension() and pvTestDirect()');
