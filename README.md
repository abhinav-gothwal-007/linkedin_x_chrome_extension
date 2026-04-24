# 📰 Feed Extractor

A Chrome extension that extracts the text of the first 10 visible posts from your **Twitter/X** or **LinkedIn** feed — with character counts and one-click copy.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Multi-platform** | Works on Twitter/X and LinkedIn feeds |
| **One-click extraction** | Click the popup button to grab up to 10 visible posts |
| **Character count** | Each extracted post shows its character count |
| **Copy to clipboard** | Copy any individual post with a single click |
| **Platform badge** | Automatically detects and displays the current platform |
| **Dark-mode UI** | Premium dark interface with glassmorphism accents |

---

## 🚀 Installation

Since this extension is not published on the Chrome Web Store, you need to load it manually as an unpacked extension.

### Steps

1. **Clone or download** this repository to your local machine:
   ```bash
   git clone <repo-url>
   # — or download and extract the ZIP
   ```

2. **Open Chrome** and navigate to:
   ```
   chrome://extensions
   ```

3. **Enable Developer Mode** using the toggle in the top-right corner.

4. Click **"Load unpacked"** and select the `Chrome_Extension` folder (the one containing `manifest.json`).

5. The **Feed Extractor** icon will appear in your Chrome toolbar. You may need to click the puzzle-piece icon (🧩) and pin it for easy access.

---

## 📖 Usage

1. Navigate to one of the supported sites:
   - `https://twitter.com` / `https://x.com`
   - `https://www.linkedin.com`

2. **Scroll through your feed** so that posts are loaded and visible on the page.

3. Click the **Feed Extractor** icon in the toolbar to open the popup.

4. Click the **"Extract Posts"** button.

5. The extension will scan the page and display up to **10 posts** with:
   - A numbered index
   - The post text (up to 5 lines, with overflow hidden)
   - A character count
   - A **copy button** — click it to copy the full post text to your clipboard

> **Tip:** If no posts appear, try refreshing the page and scrolling down to make sure posts are rendered in the DOM before extracting.

---

## 🗂 Project Structure

```
Chrome_Extension/
├── manifest.json          # Extension manifest (Manifest V3)
├── content/
│   └── content.js         # Content script injected into Twitter/X & LinkedIn
├── popup/
│   ├── popup.html         # Popup UI markup
│   ├── popup.js           # Popup logic (sends messages, renders results)
│   └── popup.css          # Dark-mode styles with glassmorphism
├── icons/
│   ├── icon16.png         # Toolbar icon (16×16)
│   ├── icon48.png         # Extensions page icon (48×48)
│   └── icon128.png        # Chrome Web Store icon (128×128)
└── README.md
```

---

## ⚙️ How It Works

### Architecture

The extension uses Chrome's **Manifest V3** messaging model:

```
Popup (popup.js)  ──sendMessage──▶  Content Script (content.js)
                  ◀──sendResponse──
```

1. When you click **"Extract Posts"**, the popup sends a message (`{ action: "extractPosts", limit: 10 }`) to the content script running on the active tab.
2. The content script parses the DOM, extracts post text, and sends the results back.
3. The popup renders the posts as cards with copy functionality.

### Twitter/X Extraction

Twitter uses stable `data-testid` attributes, making extraction straightforward:

- Posts are found via `article[data-testid="tweet"]`
- Text content is extracted from `[data-testid="tweetText"]` within each article

### LinkedIn Extraction

LinkedIn uses fully **obfuscated CSS class names** that change frequently, so the extension relies on **ARIA roles** as stable DOM anchors:

- The feed container is located via `main [role="list"]`
- Individual posts are found via `[role="listitem"]`
- Post body text is separated from UI metadata (buttons, timestamps, reaction counts, etc.) using text-parsing heuristics and regex-based filtering

---

## 🔒 Permissions

| Permission | Why |
|---|---|
| `activeTab` | Allows the extension to interact with the currently active tab when you click the popup. No background access to browsing data. |

This extension **does not** collect, store, or transmit any data. All extraction happens locally in your browser.

---

## 🛠 Troubleshooting

| Problem | Solution |
|---|---|
| "Could not connect to the page" | Refresh the page and try again. The content script may not have loaded yet. |
| "No posts found" | Scroll down to load posts into the DOM before extracting. |
| Extension icon not visible | Click the puzzle-piece icon (🧩) in Chrome's toolbar and pin **Feed Extractor**. |
| LinkedIn posts look incomplete | LinkedIn uses complex lazy-loading; scroll slowly to let posts fully render before extracting. |
| Extension stopped working after a Chrome update | Go to `chrome://extensions`, remove the extension, and re-load it as unpacked. |

---

## 📝 License

This project is provided as-is for personal use.
