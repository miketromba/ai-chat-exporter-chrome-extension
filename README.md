# Claude Chat Exporter

A Chrome extension that exports Claude AI conversations to clean Markdown files with one click.

## What it does

- Exports the full conversation with human and Claude turns clearly labeled
- Preserves formatting: bold, italics, inline code, code blocks (with language tags), headers, lists, tables, blockquotes, links
- Includes the conversation title, export date, and original URL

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

1. Open any conversation on [claude.ai](https://claude.ai)
2. Click the extension icon in your toolbar
3. Click **Export to Markdown**
4. A `.md` file downloads automatically, named after the conversation title

## Compatibility

Tested on claude.ai as of March 2026. If the extension breaks after a Claude UI update, the two selectors to check are:

- `.flex-1.flex.flex-col.px-4.max-w-3xl.mx-auto.w-full.pt-1` — conversation container
- `[data-testid="user-message"]` — human message turns
