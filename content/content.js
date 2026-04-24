/**
 * Content script for Feed Extractor.
 * Runs on Twitter/X and LinkedIn pages.
 * Listens for messages from the popup and extracts visible post text from the DOM.
 *
 * Twitter: Uses stable `data-testid` attributes to locate tweet text.
 * LinkedIn: Uses ARIA roles (`[role="list"]`, `[role="listitem"]`) since
 *   LinkedIn employs fully obfuscated CSS class names. Post body text is
 *   extracted via text-parsing heuristics on each listitem's innerText.
 */

(() => {
  "use strict";

  /**
   * Detects which platform the current page belongs to.
   * @returns {"twitter" | "linkedin" | null}
   */
  function detectPlatform() {
    const hostname = window.location.hostname;
    if (hostname === "twitter.com" || hostname === "x.com") return "twitter";
    if (hostname === "www.linkedin.com" || hostname === "linkedin.com")
      return "linkedin";
    return null;
  }

  // ── Twitter/X Extraction ──────────────────────────────────────────────

  /**
   * Extracts up to `limit` visible post texts from Twitter/X.
   * Twitter renders tweets inside <article> elements with data-testid="tweet".
   * @param {number} limit
   * @returns {string[]}
   */
  function extractTwitterPosts(limit) {
    const articles = document.querySelectorAll('article[data-testid="tweet"]');
    const posts = [];

    for (const article of articles) {
      if (posts.length >= limit) break;

      const tweetTextEl = article.querySelector('[data-testid="tweetText"]');
      if (!tweetTextEl) continue;

      const text = tweetTextEl.innerText.trim();
      if (text.length > 0) {
        posts.push(text);
      }
    }

    return posts;
  }

  // ── LinkedIn Extraction ───────────────────────────────────────────────

  /**
   * Patterns matching UI metadata lines (not post body text).
   * Covers: header labels, action buttons, engagement footer,
   * timestamps, connection markers, and reaction counts.
   */
  const METADATA_PATTERNS = [
    /^Feed post$/i,
    /^Suggested$/i,
    /^Promoted$/i,
    /^New posts?$/i,
    /^Load more$/i,
    /^Start a post$/i,
    /^Follow$/i,
    /^Following$/i,
    /^Connect$/i,
    /^Message$/i,
    /^Subscribe$/i,
    /^Visit my website$/i,
    /^Post a free job$/i,
    /^Like$/i,
    /^Comment$/i,
    /^Repost$/i,
    /^Share$/i,
    /^Send$/i,
    /^Reply$/i,
    /^Love$/i,
    /^Celebrate$/i,
    /^Support$/i,
    /^Insightful$/i,
    /^Funny$/i,
    /^Photo$/i,
    /^Video$/i,
    /^Write article$/i,
    /^•\s+\d/,
    /^\d+(st|nd|rd|th)\+?$/,
    /^\d+[hdwm]o?\s*•?\s*$/,
    /^\d+[hdwm]o?\s+ago/i,
    /^\d+$/,
    /^\d+\s*(like|comment|repost|reaction|share|view)s?$/i,
    /^\d+\s*other(s)?$/i,
    /^\d+,?\d*\s*followers?$/i,
    /^\w.+\s+(like|love|celebrate|support|repost|follow)s?\s+this$/i,
    /^and\s+\d+\s+other/i,
    /connections?\s+follow/i,
    /^Sort by/i,
    /^Top$/i,
    /^Recent$/i,
  ];

  /**
   * Checks if a line is UI metadata rather than post body text.
   * @param {string} line - Trimmed line of text
   * @returns {boolean}
   */
  function isMetadataLine(line) {
    if (line.length <= 2) return true;
    return METADATA_PATTERNS.some((p) => p.test(line));
  }

  /**
   * Extracts the post body from a LinkedIn post element's full innerText.
   *
   * LinkedIn posts follow a consistent innerText structure:
   *   "Feed post" → social context → author info → timestamp →
   *   Follow → [POST BODY] → reaction counts → engagement buttons
   *
   * Strategy:
   *   1. Find the header-end marker ("Follow"/"Following" or a timestamp).
   *   2. Collect all non-metadata lines until we hit footer markers.
   *   3. Fallback: collect all lines > 40 chars that aren't metadata.
   *
   * @param {string} fullText
   * @returns {string|null}
   */
  function extractPostBody(fullText) {
    const lines = fullText.split("\n");
    const bodyLines = [];
    let passedHeader = false;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();

      // Detect end of header section
      if (!passedHeader) {
        if (
          /^Follow$/i.test(trimmed) ||
          /^Following$/i.test(trimmed) ||
          /^\d+[hdwm]o?\s*•?\s*$/.test(trimmed)
        ) {
          passedHeader = true;
          continue;
        }
        continue;
      }

      // Skip metadata; break on footer markers if we already have body text
      if (isMetadataLine(trimmed)) {
        if (bodyLines.length > 0) {
          if (/^(Like|Comment|Repost|Send|Reply|Share)$/i.test(trimmed)) break;
          if (/^\d+\s*(like|comment|repost)s?/i.test(trimmed)) break;
          if (/^\d+$/.test(trimmed) && bodyLines.length > 2) break;
        }
        continue;
      }

      bodyLines.push(trimmed);
    }

    if (bodyLines.length > 0) {
      return bodyLines.join("\n").trim();
    }

    // Fallback: header marker not found (page posts, already-followed users)
    const fallbackLines = lines
      .map((l) => l.trim())
      .filter((l) => l.length > 40 && !isMetadataLine(l));

    return fallbackLines.length > 0 ? fallbackLines.join("\n").trim() : null;
  }

  /**
   * Extracts up to `limit` visible post texts from LinkedIn.
   *
   * Uses stable ARIA roles as DOM anchors:
   *   - Feed container:  main [role="list"]
   *   - Individual posts: [role="listitem"] inside the list
   *
   * @param {number} limit
   * @returns {string[]}
   */
  function extractLinkedInPosts(limit) {
    const posts = [];
    const seen = new Set();

    // Step 1: Find the feed list
    const feedList = document.querySelector('main [role="list"]');
    if (!feedList) return posts;

    // Step 2: Find individual post items
    let items = feedList.querySelectorAll('[role="listitem"]');

    // Fallback: use direct children if no listitems found
    if (items.length === 0) {
      items = feedList.children;
    }

    // Step 3: Extract text from each item
    for (const item of items) {
      if (posts.length >= limit) break;

      const fullText = item.innerText;
      if (fullText.length < 100) continue;

      // Skip non-post items
      const start = fullText.substring(0, 20);
      if (start.startsWith("Start a post") || start.startsWith("Sort by")) {
        continue;
      }
      if (fullText.trim() === "Load more" || fullText.trim() === "New posts") {
        continue;
      }

      const body = extractPostBody(fullText);
      if (body && body.length >= 20 && !seen.has(body)) {
        seen.add(body);
        posts.push(body);
      }
    }

    return posts;
  }

  // ── Main ──────────────────────────────────────────────────────────────

  /**
   * Detects the platform and extracts visible posts.
   * @param {number} limit - Maximum number of posts to extract
   * @returns {{ platform: string, posts: string[] } | { error: string }}
   */
  function extractPosts(limit = 10) {
    const platform = detectPlatform();

    if (!platform) {
      return { error: "This page is not Twitter/X or LinkedIn." };
    }

    const posts =
      platform === "twitter"
        ? extractTwitterPosts(limit)
        : extractLinkedInPosts(limit);

    return { platform, posts };
  }

  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === "extractPosts") {
      sendResponse(extractPosts(message.limit || 10));
    }
    return true;
  });
})();
