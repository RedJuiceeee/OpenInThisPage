(function keepLinksInCurrentTab() {
  "use strict";

  const Utils = globalThis.StayCurrentTab;
  const ORIGINAL_TARGET_ATTR = "data-stct-original-target";
  const TARGETED_LINK_SELECTOR = "a[target], area[target]";
  const CLICKABLE_LINK_SELECTOR = "a[href], area[href]";
  const NAVIGABLE_PROTOCOLS = new Set(["http:", "https:", "ftp:", "file:"]);

  let settings = Utils.getSettings(Utils.DEFAULTS);
  let active = false;
  let observer = null;

  function closestLink(event) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];

    for (const node of path) {
      if (node && node.nodeType === Node.ELEMENT_NODE && node.matches?.(CLICKABLE_LINK_SELECTOR)) {
        return node;
      }
    }

    return event.target?.closest?.(CLICKABLE_LINK_SELECTOR) || null;
  }

  function rememberAndRewriteTarget(link) {
    const target = link.getAttribute("target");

    if (!target || target.toLowerCase() === "_self") {
      return target || "";
    }

    if (!link.hasAttribute(ORIGINAL_TARGET_ATTR)) {
      link.setAttribute(ORIGINAL_TARGET_ATTR, target);
    }

    link.setAttribute("target", "_self");
    return target;
  }

  function restoreTarget(link) {
    if (!link.hasAttribute(ORIGINAL_TARGET_ATTR)) {
      return;
    }

    const originalTarget = link.getAttribute(ORIGINAL_TARGET_ATTR);
    link.setAttribute("target", originalTarget);
    link.removeAttribute(ORIGINAL_TARGET_ATTR);
  }

  function rewriteAllTargets(root) {
    const scope = root?.querySelectorAll ? root : document;
    scope.querySelectorAll(TARGETED_LINK_SELECTOR).forEach(rememberAndRewriteTarget);

    if (scope.matches?.(TARGETED_LINK_SELECTOR)) {
      rememberAndRewriteTarget(scope);
    }
  }

  function restoreAllTargets() {
    document.querySelectorAll(`[${ORIGINAL_TARGET_ATTR}]`).forEach(restoreTarget);
  }

  function startObserver() {
    if (observer || !document.documentElement) {
      return;
    }

    observer = new MutationObserver((mutations) => {
      if (!active) {
        return;
      }

      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          rewriteAllTargets(mutation.target);
        } else {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              rewriteAllTargets(node);
            }
          });
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["target"],
      childList: true,
      subtree: true
    });
  }

  function stopObserver() {
    observer?.disconnect();
    observer = null;
  }

  function refreshActiveState() {
    const shouldBeActive = Utils.isActiveForUrl(location.href, settings);

    if (shouldBeActive === active) {
      if (active) {
        rewriteAllTargets(document);
        startObserver();
      }
      return;
    }

    active = shouldBeActive;

    if (active) {
      rewriteAllTargets(document);
      startObserver();
    } else {
      stopObserver();
      restoreAllTargets();
    }
  }

  function isNavigableLink(link) {
    if (link.hasAttribute("download")) {
      return false;
    }

    const href = link.getAttribute("href");
    if (!href || !href.trim()) {
      return false;
    }

    try {
      return NAVIGABLE_PROTOCOLS.has(new URL(link.href, document.baseURI).protocol);
    } catch (_error) {
      return false;
    }
  }

  function targetMayLeaveCurrentContext(target) {
    const normalized = String(target || "").toLowerCase();
    return normalized && !["_self", "_top", "_parent"].includes(normalized);
  }

  function hasNewTabGesture(event) {
    return event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
  }

  function shouldForceCurrentTab(event, link, originalTarget) {
    if (!isNavigableLink(link)) {
      return false;
    }

    if (event.type === "auxclick" && event.button !== 1) {
      return false;
    }

    return hasNewTabGesture(event) || targetMayLeaveCurrentContext(originalTarget);
  }

  function navigateCurrentTab(url) {
    try {
      if (window.top && window.top !== window) {
        window.top.location.assign(url);
        return;
      }
    } catch (_error) {
      // Cross-origin frames can reject top navigation. Fall back to the frame.
    }

    window.location.assign(url);
  }

  function prepareLink(event) {
    if (!active) {
      return;
    }

    const link = closestLink(event);
    if (link) {
      rememberAndRewriteTarget(link);
    }
  }

  function handleClick(event) {
    if (!active) {
      return;
    }

    const link = closestLink(event);
    if (!link) {
      return;
    }

    const originalTarget = link.getAttribute(ORIGINAL_TARGET_ATTR) || link.getAttribute("target") || "";
    rememberAndRewriteTarget(link);

    if (!shouldForceCurrentTab(event, link, originalTarget)) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    navigateCurrentTab(link.href);
  }

  chrome.storage.sync.get(Utils.DEFAULTS, (value) => {
    settings = Utils.getSettings(value);
    refreshActiveState();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") {
      return;
    }

    const nextSettings = { ...settings };
    for (const key of Object.keys(Utils.DEFAULTS)) {
      if (changes[key]) {
        nextSettings[key] = changes[key].newValue;
      }
    }

    settings = Utils.getSettings(nextSettings);
    refreshActiveState();
  });

  document.addEventListener("pointerdown", prepareLink, true);
  document.addEventListener("mousedown", prepareLink, true);
  document.addEventListener("touchstart", prepareLink, true);
  document.addEventListener("click", handleClick, true);
  document.addEventListener("auxclick", handleClick, true);
  document.addEventListener("DOMContentLoaded", refreshActiveState, { once: true });
})();
