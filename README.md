# AI Chat Exporter

A Chrome extension that exports Claude and ChatGPT conversations to clean Markdown files with one click.

## What it does

- Exports the full conversation with human and assistant turns clearly labeled
- Preserves formatting: bold, italics, inline code, code blocks (with language tags), headers, lists, tables, blockquotes, links
- Includes the conversation title, export date, and original URL
- Supports direct download or copy-to-clipboard

## Install

### From GitHub Release (recommended)

1. Download the latest `.zip` from [Releases](../../releases)
2. Unzip it
3. Open `chrome://extensions/` in Chrome
4. Enable **Developer mode** (toggle in the top-right)
5. Click **Load unpacked** and select the unzipped folder

### From source

1. Clone this repo
2. Open `chrome://extensions/` in Chrome
3. Enable **Developer mode**
4. Click **Load unpacked** and select the repo folder

## Usage

1. Open any conversation on [claude.ai](https://claude.ai) or [chatgpt.com](https://chatgpt.com)
2. Click the extension icon in your toolbar
3. Click **Download .md** or **Copy**
4. The extension exports the conversation as Markdown

## Compatibility

Tested on claude.ai as of March 2026 and chatgpt.com as of May 2026.

Claude selectors to check after UI updates:

- `.flex-1.flex.flex-col.px-4.max-w-3xl.mx-auto.w-full.pt-1` — conversation container
- `[data-testid="user-message"]` — human message turns

ChatGPT selectors to check after UI updates:

- `[data-message-author-role]` — user/assistant message turns
- `.markdown` — assistant message content
- `.whitespace-pre-wrap` — user message text

ChatGPT saved conversations are exported through ChatGPT's own conversation API when available. Temporary chats or API failures fall back to a DOM scrape that scrolls the page to load virtualized messages.
