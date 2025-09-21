const MessageHandler = {
  sendMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          return reject(chrome.runtime.lastError);
        }
        resolve(response);
      });
    });
  },

  setupMessageListener(handlers) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const handler = handlers[message.type];
      if (handler) {
        handler(message, sender, sendResponse);
        return true;
      }
      sendResponse({ success: false, error: 'Unknown message type' });
      return false;
    });
  }
};