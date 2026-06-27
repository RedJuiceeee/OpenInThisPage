"use strict";

const Utils = globalThis.StayCurrentTab;
const state = {
  settings: Utils.getSettings(Utils.DEFAULTS),
  tabUrl: "",
  host: ""
};

const enabledInput = document.getElementById("enabled");
const siteStatus = document.getElementById("siteStatus");
const currentHost = document.getElementById("currentHost");
const addWhitelistButton = document.getElementById("addWhitelist");
const addBlacklistButton = document.getElementById("addBlacklist");
const openOptionsButton = document.getElementById("openOptions");

function describeStatus() {
  if (!state.settings.enabled) {
    return "扩展已关闭";
  }

  if (!state.tabUrl) {
    return "此页面不可匹配";
  }

  if (Utils.matchesAny(state.tabUrl, state.settings.blacklist)) {
    return "当前站点在黑名单中";
  }

  if (state.settings.whitelist.length > 0 && !Utils.matchesAny(state.tabUrl, state.settings.whitelist)) {
    return "当前站点不在白名单中";
  }

  return "当前站点已生效";
}

function render() {
  enabledInput.checked = state.settings.enabled;
  currentHost.textContent = state.host || "不可用";
  siteStatus.textContent = describeStatus();

  const canUseCurrentSite = Boolean(state.host);
  addWhitelistButton.disabled = !canUseCurrentSite;
  addBlacklistButton.disabled = !canUseCurrentSite;
}

function addCurrentHost(listName) {
  if (!state.host) {
    return;
  }

  const list = Utils.normalizeList(state.settings[listName]);
  if (!list.some((item) => item.toLowerCase() === state.host.toLowerCase())) {
    list.push(state.host);
  }

  chrome.storage.sync.set({ [listName]: list });
}

chrome.storage.sync.get(Utils.DEFAULTS, (value) => {
  state.settings = Utils.getSettings(value);
  render();
});

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  state.tabUrl = tab?.url || "";
  state.host = Utils.hostFromUrl(state.tabUrl);
  render();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") {
    return;
  }

  const nextSettings = { ...state.settings };
  for (const key of Object.keys(Utils.DEFAULTS)) {
    if (changes[key]) {
      nextSettings[key] = changes[key].newValue;
    }
  }

  state.settings = Utils.getSettings(nextSettings);
  render();
});

enabledInput.addEventListener("change", () => {
  chrome.storage.sync.set({ enabled: enabledInput.checked });
});

addWhitelistButton.addEventListener("click", () => addCurrentHost("whitelist"));
addBlacklistButton.addEventListener("click", () => addCurrentHost("blacklist"));
openOptionsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());
