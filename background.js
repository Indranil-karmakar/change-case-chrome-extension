// Create context menu items on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "uppercase",
    title: "UPPERCASE",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "lowercase",
    title: "lowercase",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "sentencecase",
    title: "Sentence case",
    contexts: ["selection"]
  });

  console.log('✓ Context menus created');
});

// Helper function to send message with retry and injection
async function sendMessageWithRetry(tabId, message, retries = 2) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, message);
      console.log('✓ Message sent successfully', response);
      return response;
    } catch (error) {
      console.log(`Attempt ${i + 1} failed:`, error.message);

      // If content script doesn't exist, inject it
      if (error.message.includes('Receiving end does not exist') ||
        error.message.includes('Could not establish connection')) {

        if (i < retries - 1) { // Don't inject on last retry
          try {
            console.log('📌 Injecting content script...');
            await chrome.scripting.executeScript({
              target: { tabId: tabId },
              files: ['content.js']
            });

            // Wait for script to initialize
            await new Promise(resolve => setTimeout(resolve, 300));
            console.log('✓ Content script injected');

            // Continue to next retry
          } catch (injectError) {
            console.error('✗ Failed to inject content script:', injectError.message);
            throw injectError;
          }
        }
      } else {
        // Other error, don't retry
        throw error;
      }
    }
  }

  throw new Error('Failed to send message after retries');
}

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log('📋 Context menu clicked:', info.menuItemId);

  if (!tab || !tab.id) {
    console.error('✗ No valid tab found');
    return;
  }

  // Check if URL is valid for content scripts
  if (tab.url && (tab.url.startsWith('chrome://') ||
    tab.url.startsWith('chrome-extension://') ||
    tab.url.startsWith('edge://') ||
    tab.url.startsWith('about:'))) {
    console.error('✗ Cannot run on browser internal pages');
    return;
  }

  try {
    await sendMessageWithRetry(tab.id, { action: info.menuItemId });
  } catch (error) {
    console.error('✗ Error sending message:', error.message);
  }
});

// Handle keyboard shortcut Ctrl+Shift+L
let count = 0;

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "changecase") return;

  count++;
  const action = count % 3 === 1 ? "sentencecase" : count % 3 === 2 ? "uppercase" : "lowercase";

  console.log('⌨️ Keyboard shortcut triggered:', action);

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id) {
      console.error('✗ No active tab found');
      return;
    }

    // Check if URL is valid
    if (tab.url && (tab.url.startsWith('chrome://') ||
      tab.url.startsWith('chrome-extension://') ||
      tab.url.startsWith('edge://') ||
      tab.url.startsWith('about:'))) {
      console.error('✗ Cannot run on browser internal pages');
      return;
    }

    await sendMessageWithRetry(tab.id, { action });
  } catch (error) {
    console.error('✗ Error with keyboard shortcut:', error.message);
  }
});
