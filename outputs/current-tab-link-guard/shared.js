(function exposeSharedHelpers(global) {
  "use strict";

  const DEFAULTS = Object.freeze({
    enabled: false,
    whitelist: [],
    blacklist: []
  });

  function normalizeList(value) {
    const rawItems = Array.isArray(value)
      ? value
      : String(value || "").split(/\r?\n/);

    return rawItems
      .map((item) => String(item || "").trim())
      .filter((item) => item && !item.startsWith("#"));
  }

  function getSettings(input) {
    const value = input || {};

    return {
      enabled: Boolean(value.enabled),
      whitelist: normalizeList(value.whitelist),
      blacklist: normalizeList(value.blacklist)
    };
  }

  function wildcardToRegExp(pattern) {
    const escaped = pattern.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
    return new RegExp(`^${escaped.replace(/\*/g, ".*")}$`, "i");
  }

  function matchHost(urlHost, urlHostWithPort, hostPattern) {
    const pattern = hostPattern.toLowerCase();

    if (!pattern || pattern === "*") {
      return true;
    }

    const usesPort = pattern.includes(":") && !pattern.startsWith("[");
    const targetHost = usesPort ? urlHostWithPort : urlHost;

    if (pattern.includes("*") && !pattern.startsWith("*.")) {
      return wildcardToRegExp(pattern).test(targetHost);
    }

    const barePattern = pattern.replace(/^\*\./, "");
    return targetHost === barePattern || targetHost.endsWith(`.${barePattern}`);
  }

  function matchPath(url, pathPattern) {
    if (!pathPattern || pathPattern === "/" || pathPattern === "/*") {
      return true;
    }

    const expected = pathPattern.toLowerCase().replace(/\*$/, "");
    const actual = `${url.pathname}${url.search}`.toLowerCase();
    return actual.startsWith(expected);
  }

  function matchRegex(urlText, pattern) {
    const regexMatch = pattern.match(/^\/(.+)\/([a-z]*)$/i);

    if (!regexMatch) {
      return null;
    }

    try {
      return new RegExp(regexMatch[1], regexMatch[2]).test(urlText);
    } catch (_error) {
      return false;
    }
  }

  function matchPatternForUrl(urlText, rawPattern) {
    const pattern = String(rawPattern || "").trim();

    if (!pattern) {
      return false;
    }

    if (pattern === "*" || pattern === "<all_urls>") {
      return true;
    }

    const regexResult = matchRegex(urlText, pattern);
    if (regexResult !== null) {
      return regexResult;
    }

    let url;
    try {
      url = new URL(urlText);
    } catch (_error) {
      return false;
    }

    let rest = pattern.toLowerCase();
    const schemeMatch = rest.match(/^([a-z][a-z0-9+.-]*|\*):\/\//);

    if (schemeMatch) {
      const scheme = schemeMatch[1];
      rest = rest.slice(schemeMatch[0].length);

      if (scheme !== "*" && `${scheme}:` !== url.protocol.toLowerCase()) {
        return false;
      }
    } else if (rest.startsWith("//")) {
      rest = rest.slice(2);
    }

    const slashIndex = rest.indexOf("/");
    const hostPattern = slashIndex >= 0 ? rest.slice(0, slashIndex) : rest;
    const pathPattern = slashIndex >= 0 ? rest.slice(slashIndex) : "";

    return (
      matchHost(url.hostname.toLowerCase(), url.host.toLowerCase(), hostPattern) &&
      matchPath(url, pathPattern)
    );
  }

  function matchesAny(urlText, list) {
    return normalizeList(list).some((pattern) => matchPatternForUrl(urlText, pattern));
  }

  function isActiveForUrl(urlText, rawSettings) {
    const settings = getSettings(rawSettings);

    if (!settings.enabled) {
      return false;
    }

    if (matchesAny(urlText, settings.blacklist)) {
      return false;
    }

    return settings.whitelist.length === 0 || matchesAny(urlText, settings.whitelist);
  }

  function hostFromUrl(urlText) {
    try {
      const url = new URL(urlText);
      return url.protocol === "http:" || url.protocol === "https:" ? url.hostname : "";
    } catch (_error) {
      return "";
    }
  }

  global.StayCurrentTab = {
    DEFAULTS,
    getSettings,
    hostFromUrl,
    isActiveForUrl,
    matchPatternForUrl,
    matchesAny,
    normalizeList
  };
})(globalThis);
