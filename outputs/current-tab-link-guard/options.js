"use strict";

const Utils = globalThis.StayCurrentTab;

const enabledInput = document.getElementById("enabled");
const whitelistInput = document.getElementById("whitelist");
const blacklistInput = document.getElementById("blacklist");
const saveButton = document.getElementById("save");
const resetButton = document.getElementById("reset");
const status = document.getElementById("status");

function showStatus(message) {
  status.textContent = message;
  window.clearTimeout(showStatus.timer);
  showStatus.timer = window.setTimeout(() => {
    status.textContent = "";
  }, 1800);
}

function listToText(list) {
  return Utils.normalizeList(list).join("\n");
}

function loadSettings() {
  chrome.storage.sync.get(Utils.DEFAULTS, (value) => {
    const settings = Utils.getSettings(value);
    enabledInput.checked = settings.enabled;
    whitelistInput.value = listToText(settings.whitelist);
    blacklistInput.value = listToText(settings.blacklist);
  });
}

function saveSettings() {
  chrome.storage.sync.set(
    {
      enabled: enabledInput.checked,
      whitelist: Utils.normalizeList(whitelistInput.value),
      blacklist: Utils.normalizeList(blacklistInput.value)
    },
    () => showStatus("已保存")
  );
}

function resetSettings() {
  chrome.storage.sync.set(
    {
      enabled: false,
      whitelist: [],
      blacklist: []
    },
    () => {
      loadSettings();
      showStatus("已恢复默认");
    }
  );
}

loadSettings();

saveButton.addEventListener("click", saveSettings);
resetButton.addEventListener("click", resetSettings);
