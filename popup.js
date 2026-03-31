const statusBar = document.getElementById('status');
const exportBtn = document.getElementById('export-btn');
const resultDiv = document.getElementById('result');

let activeTabId = null;

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab) {
    setStatus('not-ready', 'No active tab found.');
    return;
  }

  if (!tab.url || !tab.url.startsWith('https://claude.ai/')) {
    setStatus('not-ready', 'Navigate to a claude.ai conversation to export.');
    return;
  }

  activeTabId = tab.id;
  setStatus('ready', 'Ready to export this conversation.');
  exportBtn.disabled = false;
}

function setStatus(type, message) {
  statusBar.className = `status-bar ${type}`;
  statusBar.querySelector('span').textContent = message;
}

function showResult(type, message) {
  resultDiv.className = type;
  resultDiv.textContent = message;
}

exportBtn.addEventListener('click', async () => {
  if (!activeTabId) return;

  exportBtn.disabled = true;
  exportBtn.textContent = 'Exporting…';
  resultDiv.className = '';

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      files: ['content.js']
    });

    const result = results?.[0]?.result;

    if (!result) {
      showResult('error', 'No response from the export script. Try refreshing the page.');
    } else if (result.success) {
      showResult('success', `Exported "${result.title}" — ${result.messageCount} messages, ${result.sizeKB} KB`);
    } else {
      showResult('error', result.error || 'Export failed for an unknown reason.');
    }
  } catch (err) {
    showResult('error', `Export failed: ${err.message}`);
  } finally {
    exportBtn.disabled = false;
    exportBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px;height:16px">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="7 10 12 15 17 10"/>
        <line x1="12" y1="15" x2="12" y2="3"/>
      </svg>
      Export to Markdown
    `;
  }
});

init();
