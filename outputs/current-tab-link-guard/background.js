const DEFAULTS = {
  enabled: false,
  whitelist: [],
  blacklist: []
};

function ensureDefaults() {
  chrome.storage.sync.get(null, (current) => {
    const next = {};

    for (const [key, value] of Object.entries(DEFAULTS)) {
      if (current[key] === undefined) {
        next[key] = value;
      }
    }

    if (Object.keys(next).length > 0) {
      chrome.storage.sync.set(next);
    }
  });
}

chrome.runtime.onInstalled.addListener(ensureDefaults);
chrome.runtime.onStartup.addListener(ensureDefaults);
