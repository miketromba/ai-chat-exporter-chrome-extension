(async function () {
  function htmlToMd(node) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const tag = node.tagName.toLowerCase();
    const children = () => Array.from(node.childNodes).map(htmlToMd).join('');

    switch (tag) {
      case 'h1': return `# ${children()}\n\n`;
      case 'h2': return `## ${children()}\n\n`;
      case 'h3': return `### ${children()}\n\n`;
      case 'h4': return `#### ${children()}\n\n`;
      case 'h5': return `##### ${children()}\n\n`;
      case 'h6': return `###### ${children()}\n\n`;
      case 'p': return `${children()}\n\n`;
      case 'br': return '\n';
      case 'strong': case 'b': return `**${children()}**`;
      case 'em': case 'i': return `*${children()}*`;
      case 'code':
        return node.parentElement?.tagName.toLowerCase() === 'pre'
          ? node.textContent
          : `\`${node.textContent}\``;
      case 'pre': {
        const codeEl = node.querySelector('code');
        let lang = '';
        if (codeEl) {
          const cls = codeEl.className || '';
          const m = cls.match(/language-(\w[\w-]*)/);
          if (m) lang = m[1];
        }
        const content = children().replace(/^\n+|\n+$/g, '');
        return `\`\`\`${lang}\n${content}\n\`\`\`\n\n`;
      }
      case 'ul':
        return Array.from(node.children)
          .map(li => `- ${htmlToMd(li).trim()}`)
          .join('\n') + '\n\n';
      case 'ol': {
        const start = parseInt(node.getAttribute('start') || '1', 10);
        return Array.from(node.children)
          .map((li, i) => `${start + i}. ${htmlToMd(li).trim()}`)
          .join('\n') + '\n\n';
      }
      case 'li': return children().trim();
      case 'a': return `[${children()}](${node.getAttribute('href') || ''})`;
      case 'blockquote':
        return `> ${children().trim().replace(/\n/g, '\n> ')}\n\n`;
      case 'hr': return `---\n\n`;
      case 'table': {
        const rows = Array.from(node.querySelectorAll('tr'));
        if (!rows.length) return '';
        const headers = Array.from(rows[0].querySelectorAll('th,td'))
          .map(c => c.textContent.trim());
        let md = '| ' + headers.join(' | ') + ' |\n';
        md += '| ' + headers.map(() => '---').join(' | ') + ' |\n';
        for (let i = 1; i < rows.length; i++) {
          const cells = Array.from(rows[i].querySelectorAll('td,th'))
            .map(c => c.textContent.trim());
          md += '| ' + cells.join(' | ') + ' |\n';
        }
        return md + '\n';
      }
      default: return children();
    }
  }

  function buildResult({ title, assistantName, messages, source }) {
    const date = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    let md = `# ${title}\n\n`;
    md += `*Exported on ${date}*\n`;
    md += `*URL: ${location.href}*\n\n`;
    md += `---\n\n`;

    for (const { role, text } of messages) {
      md += role === 'user'
        ? `## 🧑 Human\n\n${text}\n\n---\n\n`
        : `## 🤖 ${assistantName}\n\n${text}\n\n---\n\n`;
    }

    return {
      success: true,
      platform: assistantName,
      source,
      title,
      messageCount: messages.length,
      sizeKB: parseFloat((md.length / 1024).toFixed(1)),
      markdown: md
    };
  }

  function extractClaudeUserMessage(turnEl) {
    const msgEl = turnEl.querySelector('[data-testid="user-message"]');
    if (!msgEl) return '';
    const paras = Array.from(msgEl.querySelectorAll('p.whitespace-pre-wrap'));
    return paras.length
      ? paras.map(p => p.textContent.trim()).filter(Boolean).join('\n\n')
      : msgEl.textContent.trim();
  }

  function extractClaudeAssistantMessage(turnEl) {
    const mdEl = turnEl.querySelector('.standard-markdown');
    return mdEl ? htmlToMd(mdEl).trim() : turnEl.textContent.trim();
  }

  function exportClaude() {
    const container = document.querySelector(
      '.flex-1.flex.flex-col.px-4.max-w-3xl.mx-auto.w-full.pt-1'
    );

    if (!container) {
      return { success: false, error: 'Could not find the Claude conversation container. Make sure you have a Claude conversation open.' };
    }

    const turns = Array.from(container.children);
    if (!turns.length) {
      return { success: false, error: 'No messages found in the Claude conversation.' };
    }

    const titleEl = document.querySelector('[data-testid="chat-title-button"]');
    const title = titleEl ? titleEl.textContent.trim() : 'Claude Conversation';
    const messages = [];

    for (const turn of turns) {
      const isUser = !!turn.querySelector('[data-testid="user-message"]');
      const text = isUser ? extractClaudeUserMessage(turn) : extractClaudeAssistantMessage(turn);
      if (!text) continue;
      messages.push({ role: isUser ? 'user' : 'assistant', text });
    }

    if (!messages.length) {
      return { success: false, error: 'No message content could be extracted from Claude.' };
    }

    return buildResult({
      title,
      assistantName: 'Claude',
      messages,
      source: 'DOM'
    });
  }

  async function exportChatGPTViaApi() {
    const match = location.pathname.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (!match) return null;

    let token;
    try {
      const session = await fetch('/api/auth/session', { credentials: 'include' }).then(response => response.json());
      token = session.accessToken;
    } catch {
      return null;
    }

    if (!token) return null;

    const response = await fetch(`/backend-api/conversation/${match[0]}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) return null;

    const conversation = await response.json();
    const map = conversation.mapping;
    if (!map) return null;

    let root = null;
    for (const id in map) {
      if (!map[id].parent) {
        root = id;
        break;
      }
    }

    const messages = [];
    let nodeId = root;

    while (nodeId) {
      const node = map[nodeId];
      const message = node.message;

      if (message?.author && ['user', 'assistant'].includes(message.author.role) && message.content) {
        const { content } = message;
        if (content.content_type === 'text' || content.content_type === 'multimodal_text') {
          const text = (content.parts || [])
            .filter(part => typeof part === 'string')
            .join('\n\n')
            .trim();

          if (text) {
            messages.push({ role: message.author.role, text });
          }
        }
      }

      const children = node.children || [];
      nodeId = children.length ? children[children.length - 1] : null;
    }

    return messages.length
      ? { title: conversation.title, messages }
      : null;
  }

  async function exportChatGPTViaScrape() {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const findScroller = () => {
      const message = document.querySelector('[data-message-author-role]');
      if (message) {
        let node = message.parentElement;
        while (node && node !== document.documentElement) {
          const style = getComputedStyle(node);
          if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 5) {
            return node;
          }
          node = node.parentElement;
        }
      }

      let best = null;
      document.querySelectorAll('div,main').forEach(node => {
        const style = getComputedStyle(node);
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 50) {
          if (!best || node.scrollHeight > best.scrollHeight) {
            best = node;
          }
        }
      });

      return best || document.scrollingElement || document.documentElement;
    };

    const scroller = findScroller();
    if (!scroller) return null;
    const scrollTo = top => {
      if (typeof scroller.scrollTo === 'function') {
        scroller.scrollTo(0, top);
      } else {
        scroller.scrollTop = top;
      }
    };
    const orderedMessages = () => [...seen.values()]
      .sort((a, b) => (a.turnNum - b.turnNum) || (a.abs - b.abs))
      .map(({ role, text }) => ({ role, text }));

    const seen = new Map();
    const harvest = () => {
      const base = scroller.scrollTop;

      for (const element of document.querySelectorAll('[data-message-author-role]')) {
        const id = element.getAttribute('data-message-id') || element.textContent.slice(0, 80);
        if (seen.has(id)) continue;

        const role = element.getAttribute('data-message-author-role');
        if (role !== 'user' && role !== 'assistant') continue;

        let text;
        if (role === 'user') {
          const paragraphs = Array.from(element.querySelectorAll('.whitespace-pre-wrap'));
          text = paragraphs.length
            ? paragraphs.map(paragraph => paragraph.textContent.trim()).filter(Boolean).join('\n\n')
            : element.textContent.trim();
        } else {
          const markdown = element.querySelector('.markdown');
          text = markdown ? htmlToMd(markdown).trim() : element.textContent.trim();
        }

        if (!text) continue;

        const turnId = element.closest('[data-testid^="conversation-turn"]')?.getAttribute('data-testid') || '';
        const turnNum = parseInt((turnId.match(/(\d+)$/) || [])[1] || '0', 10);
        const abs = base + element.getBoundingClientRect().top;

        seen.set(id, { role, text, turnNum, abs });
      }
    };

    scrollTo(0);
    await sleep(600);
    harvest();

    if (scroller.scrollHeight <= scroller.clientHeight + 5) {
      const messages = orderedMessages();
      return messages.length ? { title: null, messages } : null;
    }

    let prevTop = -1;
    let same = 0;
    let guard = 0;

    while (guard++ < 3000) {
      harvest();
      const top = scroller.scrollTop;

      if (top === prevTop) {
        if (++same >= 5) break;
      } else {
        same = 0;
      }

      prevTop = top;
      scrollTo(top + 250);
      await sleep(230);
    }

    await sleep(500);
    harvest();

    const messages = orderedMessages();

    return messages.length ? { title: null, messages } : null;
  }

  async function exportChatGPT() {
    let result = null;
    let source = 'API';

    try {
      result = await exportChatGPTViaApi();
    } catch {
      result = null;
    }

    if (!result) {
      source = 'DOM scrape';
      result = await exportChatGPTViaScrape();
    }

    if (!result || !result.messages.length) {
      return { success: false, error: 'Could not export ChatGPT: no messages found. Make sure a conversation is visible on screen.' };
    }

    const title = (result.title || document.title || 'ChatGPT Conversation')
      .replace(/\s*[-–]\s*ChatGPT$/i, '')
      .trim() || 'ChatGPT Conversation';

    return buildResult({
      title,
      assistantName: 'ChatGPT',
      messages: result.messages,
      source
    });
  }

  if (location.hostname === 'claude.ai') {
    return exportClaude();
  }

  if (location.hostname === 'chatgpt.com' || location.hostname === 'chat.openai.com') {
    return exportChatGPT();
  }

  return { success: false, error: 'Open a Claude or ChatGPT conversation before exporting.' };
})();
