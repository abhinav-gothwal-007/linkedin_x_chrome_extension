/**
 * Popup script for Feed Extractor.
 * Sends a message to the content script on the active tab to extract posts,
 * then renders the results in the popup UI.
 */

(() => {
  "use strict";

  const extractBtn = document.getElementById("extract-btn");
  const platformBadge = document.getElementById("platform-badge");
  const postCountEl = document.getElementById("post-count");
  const statusEl = document.getElementById("status");
  const postsList = document.getElementById("posts-list");

  function showPlatformBadge(platform) {
    platformBadge.textContent =
      platform === "twitter" ? "X / Twitter" : "LinkedIn";
    platformBadge.className = `badge badge--${platform}`;
  }

  function setLoading(loading) {
    if (loading) {
      extractBtn.classList.add("btn--loading");
      extractBtn.innerHTML = `
        <svg class="btn__icon spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
        </svg>
        Extracting…`;
    } else {
      extractBtn.classList.remove("btn--loading");
      extractBtn.innerHTML = `
        <svg class="btn__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
        Extract Posts`;
    }
  }

  function showError(message) {
    statusEl.classList.remove("status--hidden");
    postsList.classList.add("posts-list--hidden");
    postCountEl.textContent = "";
    statusEl.innerHTML = `
      <div class="status__error">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:1px">
          <circle cx="12" cy="12" r="10"/>
          <line x1="15" y1="9" x2="9" y2="15"/>
          <line x1="9" y1="9" x2="15" y2="15"/>
        </svg>
        <span>${message}</span>
      </div>`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  async function handleCopy(btn, posts) {
    const index = parseInt(btn.getAttribute("data-post-index"), 10);
    const text = posts[index];
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }

    btn.classList.add("copy-btn--copied");
    setTimeout(() => btn.classList.remove("copy-btn--copied"), 1500);
  }

  function renderPosts(posts) {
    if (posts.length === 0) {
      showError("No posts found. Make sure the feed is loaded and visible.");
      return;
    }

    statusEl.classList.add("status--hidden");
    postsList.classList.remove("posts-list--hidden");
    postCountEl.textContent = `${posts.length} post${posts.length !== 1 ? "s" : ""} found`;

    postsList.innerHTML = posts
      .map((text, i) => {
        const chars = text.length;
        return `
          <li class="post-card" style="animation-delay:${i * 0.04}s" id="post-${i + 1}">
            <div class="post-card__header">
              <span class="post-card__index">${i + 1}</span>
              <div class="post-card__actions">
                <span class="post-card__chars">${chars.toLocaleString()} char${chars !== 1 ? "s" : ""}</span>
                <button class="copy-btn" data-post-index="${i}" aria-label="Copy post text" title="Copy to clipboard">
                  <svg class="copy-btn__icon copy-btn__icon--copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  </svg>
                  <svg class="copy-btn__icon copy-btn__icon--check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </button>
              </div>
            </div>
            <p class="post-card__text">${escapeHtml(text)}</p>
          </li>`;
      })
      .join("");

    postsList.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleCopy(btn, posts));
    });
  }

  async function handleExtract() {
    setLoading(true);

    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        showError("Unable to access the current tab.");
        setLoading(false);
        return;
      }

      const url = tab.url || "";
      const isSupported =
        url.includes("twitter.com") ||
        url.includes("x.com") ||
        url.includes("linkedin.com");

      if (!isSupported) {
        showError(
          "This extension only works on <strong>Twitter/X</strong> and <strong>LinkedIn</strong>."
        );
        setLoading(false);
        return;
      }

      chrome.tabs.sendMessage(
        tab.id,
        { action: "extractPosts", limit: 10 },
        (response) => {
          setLoading(false);

          if (chrome.runtime.lastError) {
            showError("Could not connect to the page. Try refreshing first.");
            return;
          }
          if (!response) {
            showError("No response from the page. Try refreshing.");
            return;
          }
          if (response.error) {
            showError(response.error);
            return;
          }

          showPlatformBadge(response.platform);
          renderPosts(response.posts);
        }
      );
    } catch (err) {
      setLoading(false);
      showError(`Unexpected error: ${escapeHtml(err.message)}`);
    }
  }

  extractBtn.addEventListener("click", handleExtract);
})();
