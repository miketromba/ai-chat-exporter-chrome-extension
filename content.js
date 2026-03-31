(function () {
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
      case 'ol':
        return Array.from(node.children)
          .map((li, i) => `${i + 1}. ${htmlToMd(li).trim()}`)
          .join('\n') + '\n\n';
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

  function extractUserMessage(turnEl) {
    const msgEl = turnEl.querySelector('[data-testid="user-message"]');
    if (!msgEl) return '';
    const paras = Array.from(msgEl.querySelectorAll('p.whitespace-pre-wrap'));
    return paras.length
      ? paras.map(p => p.textContent.trim()).filter(Boolean).join('\n\n')
      : msgEl.textContent.trim();
  }

  function extractAssistantMessage(turnEl) {
    const mdEl = turnEl.querySelector('.standard-markdown');
    return mdEl ? htmlToMd(mdEl).trim() : turnEl.textContent.trim();
  }

  const container = document.querySelector(
    '.flex-1.flex.flex-col.px-4.max-w-3xl.mx-auto.w-full.pt-1'
  );

  if (!container) {
    return { success: false, error: 'Could not find the conversation container. Make sure you have a Claude conversation open.' };
  }

  const turns = Array.from(container.children);
  if (!turns.length) {
    return { success: false, error: 'No messages found in the conversation.' };
  }

  const titleEl = document.querySelector('[data-testid="chat-title-button"]');
  const title = titleEl ? titleEl.textContent.trim() : 'Claude Conversation';
  const date = new Date().toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  let md = `# ${title}\n\n`;
  md += `*Exported on ${date}*\n`;
  md += `*URL: ${location.href}*\n\n`;
  md += `---\n\n`;

  let messageCount = 0;

  for (const turn of turns) {
    const isUser = !!turn.querySelector('[data-testid="user-message"]');
    const text = isUser ? extractUserMessage(turn) : extractAssistantMessage(turn);
    if (!text) continue;
    messageCount++;
    md += isUser
      ? `## 🧑 Human\n\n${text}\n\n---\n\n`
      : `## 🤖 Claude\n\n${text}\n\n---\n\n`;
  }

  if (messageCount === 0) {
    return { success: false, error: 'No message content could be extracted.' };
  }

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.md';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);

  return {
    success: true,
    title: title,
    messageCount: messageCount,
    sizeKB: parseFloat((md.length / 1024).toFixed(1))
  };
})();
