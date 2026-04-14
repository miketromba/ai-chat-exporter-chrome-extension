const statusBar = document.getElementById('status');
const downloadBtn = document.getElementById('download-btn');
const copyBtn = document.getElementById('copy-btn');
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
  downloadBtn.disabled = false;
  copyBtn.disabled = false;
}

function setStatus(type, message) {
  statusBar.className = `status-bar ${type}`;
  statusBar.querySelector('span').textContent = message;
}

function showResult(type, message) {
  resultDiv.className = type;
  resultDiv.textContent = message;
}

async function extractMarkdown() {
  const results = await chrome.scripting.executeScript({
    target: { tabId: activeTabId },
    files: ['content.js']
  });

  const result = results?.[0]?.result;

  if (!result) {
    throw new Error('No response from the export script. Try refreshing the page.');
  }
  if (!result.success) {
    throw new Error(result.error || 'Export failed for an unknown reason.');
  }

  return result;
}

function setButtonLoading(btn, loading) {
  btn.disabled = loading;
  if (btn === downloadBtn) {
    btn.disabled = loading;
  }
  if (btn === copyBtn) {
    btn.disabled = loading;
  }
}

downloadBtn.addEventListener('click', async () => {
  if (!activeTabId) return;

  downloadBtn.disabled = true;
  copyBtn.disabled = true;
  resultDiv.className = '';

  try {
    const result = await extractMarkdown();

    const blob = new Blob([result.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showResult('success', `Downloaded "${result.title}" — ${result.messageCount} messages, ${result.sizeKB} KB`);
  } catch (err) {
    showResult('error', err.message);
  } finally {
    downloadBtn.disabled = false;
    copyBtn.disabled = false;
  }
});

copyBtn.addEventListener('click', async () => {
  if (!activeTabId) return;

  downloadBtn.disabled = true;
  copyBtn.disabled = true;
  resultDiv.className = '';

  try {
    const result = await extractMarkdown();
    await navigator.clipboard.writeText(result.markdown);
    showResult('success', `Copied "${result.title}" to clipboard — ${result.messageCount} messages, ${result.sizeKB} KB`);
  } catch (err) {
    showResult('error', err.message);
  } finally {
    downloadBtn.disabled = false;
    copyBtn.disabled = false;
  }
});

init();
