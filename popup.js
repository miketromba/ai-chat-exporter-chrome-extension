const statusBar = document.getElementById('status');
const downloadBtn = document.getElementById('download-btn');
const copyBtn = document.getElementById('copy-btn');
const resultDiv = document.getElementById('result');

let activeTabId = null;
let activePlatform = null;

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab) {
    setStatus('not-ready', 'No active tab found.');
    return;
  }

  if (!tab.url) {
    setStatus('not-ready', 'No page URL found.');
    return;
  }

  const url = new URL(tab.url);
  if (url.hostname === 'claude.ai') {
    activePlatform = 'Claude';
  } else if (url.hostname === 'chatgpt.com' || url.hostname === 'chat.openai.com') {
    activePlatform = 'ChatGPT';
  } else {
    setStatus('not-ready', 'Open a Claude or ChatGPT conversation to export.');
    return;
  }

  activeTabId = tab.id;
  setStatus('ready', `Ready to export this ${activePlatform} conversation.`);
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

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to execCommand for cases where the popup loses focus.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    const copied = document.execCommand('copy');
    if (!copied) {
      throw new Error('Browser refused clipboard access.');
    }
  } finally {
    document.body.removeChild(textarea);
  }
}

downloadBtn.addEventListener('click', async () => {
  if (!activeTabId) return;

  downloadBtn.disabled = true;
  copyBtn.disabled = true;
  setStatus('ready', `Preparing ${activePlatform} markdown...`);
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
    setStatus('ready', `Ready to export this ${activePlatform} conversation.`);
    downloadBtn.disabled = false;
    copyBtn.disabled = false;
  }
});

copyBtn.addEventListener('click', async () => {
  if (!activeTabId) return;

  downloadBtn.disabled = true;
  copyBtn.disabled = true;
  setStatus('ready', `Preparing ${activePlatform} markdown...`);
  resultDiv.className = '';

  try {
    const result = await extractMarkdown();
    await copyTextToClipboard(result.markdown);
    showResult('success', `Copied "${result.title}" to clipboard — ${result.messageCount} messages, ${result.sizeKB} KB`);
  } catch (err) {
    showResult('error', err.message);
  } finally {
    setStatus('ready', `Ready to export this ${activePlatform} conversation.`);
    downloadBtn.disabled = false;
    copyBtn.disabled = false;
  }
});

init();
