// Content script loaded
console.log('✓ ChangeCase content script loaded');

// Store the last valid selection BEFORE right-click clears it
let lastSelection = null;

// Capture selection when user selects text (BEFORE right-click)
document.addEventListener('mouseup', () => {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && sel.toString().trim()) {
    try {
      lastSelection = {
        range: sel.getRangeAt(0).cloneRange(),
        text: sel.toString()
      };
      console.log('Selection stored:', lastSelection.text);
    } catch (e) {
      console.error('Error storing selection:', e);
    }
  }
}, true);

// Also capture on keyup (for keyboard selection)
document.addEventListener('keyup', () => {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0 && sel.toString().trim()) {
    try {
      lastSelection = {
        range: sel.getRangeAt(0).cloneRange(),
        text: sel.toString()
      };
      console.log('Selection stored:', lastSelection.text);
    } catch (e) {
      console.error('Error storing selection:', e);
    }
  }
}, true);

// Transform text based on action
function transformText(text, action) {
  if (action === "uppercase") {
    return text.toUpperCase();
  } else if (action === "lowercase") {
    return text.toLowerCase();
  } else if (action === "sentencecase") {
    return text.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, c => c.toUpperCase());
  }
  return text;
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request.action);

  try {
    const selection = window.getSelection();
    let range = null;
    let text = '';

    // Strategy 1: Try current selection (works for keyboard shortcuts)
    if (selection && selection.rangeCount > 0 && selection.toString().trim()) {
      console.log('Using current selection');
      range = selection.getRangeAt(0);
      text = selection.toString();
    }
    // Strategy 2: Use stored selection (needed for context menu after right-click)
    else if (lastSelection && lastSelection.range && lastSelection.text) {
      console.log('Using stored selection');
      try {
        range = lastSelection.range.cloneRange();
        text = lastSelection.text;
        // Restore the selection visually
        selection.removeAllRanges();
        selection.addRange(range);
      } catch (e) {
        console.error('Stored range invalid:', e);
        sendResponse({ success: false, error: 'Selection lost' });
        return true;
      }
    } else {
      console.error('No selection found');
      sendResponse({ success: false, error: 'No text selected' });
      return true;
    }

    if (!text || !range) {
      console.error('No text or range available');
      sendResponse({ success: false, error: 'No text selected' });
      return true;
    }

    console.log('Transforming:', text, '→', request.action);
    const newText = transformText(text, request.action);
    console.log('Result:', newText);

    // Replace the selected text with transformed text
    range.deleteContents();
    const textNode = document.createTextNode(newText);
    range.insertNode(textNode);

    // Restore selection to highlight the new text
    const newRange = document.createRange();
    newRange.setStartBefore(textNode);
    newRange.setEndAfter(textNode);
    selection.removeAllRanges();
    selection.addRange(newRange);

    // Update stored selection for next operation
    lastSelection = {
      range: newRange.cloneRange(),
      text: newText
    };

    console.log('✓ Text transformed successfully');
    sendResponse({ success: true });
  } catch (error) {
    console.error('Error:', error);
    sendResponse({ success: false, error: error.message });
  }

  return true; // Keep message channel open for async response
});
