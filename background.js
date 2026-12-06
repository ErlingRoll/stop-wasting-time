"use strict";

const KEY = "afterglow.sites";
const DEFAULTS_KEY = "afterglow.defaults";
const CHECKPOINT = 5000;
const SLEEP_GAP = 10000;

let sites;
let defaults;
let active = new Set();
let lastSample = 0;
let lastSave = 0;
let dirty = false;
let storageQueue = Promise.resolve();
let refreshQueue = Promise.resolve();
let refreshQueued = false;
const redirecting = new Set();
const expired = new Set();

function domainFor(url) {
  const host = urlHost(url);
  if (!host) return null;
  return Object.keys(sites).find(domain => sites[domain].enabled && includesDomain(domain, host)) ?? null;
}

function blockPage(domain) {
  return browser.runtime.getURL(`blocked.html?site=${encodeURIComponent(domain)}`);
}

function save(now = Date.now()) {
  if (!dirty) return storageQueue;
  dirty = false;
  lastSave = now;
  const snapshot = structuredClone({ [KEY]: sites, [DEFAULTS_KEY]: defaults });
  storageQueue = storageQueue.catch(() => {}).then(() => browser.storage.local.set(snapshot));
  storageQueue.catch(error => {
    dirty = true;
    console.error("Stop wasting time could not save its budgets", error);
  });
  return storageQueue;
}

function advance(now = Date.now()) {
  // Large gaps can occur when the computer sleeps or Firefox is suspended.
  const elapsed = now - lastSample;
  const count = elapsed >= 0 && elapsed <= SLEEP_GAP;
  const crossedMidnight = dayKey(lastSample) !== dayKey(now);
  const midnight = crossedMidnight ? nextMidnight(lastSample) : now;
  let saveNow = false;

  for (const [domain, site] of Object.entries(sites)) {
    if (!site.enabled) continue;
    const limits = site.limits ?? defaults;
    if (count && active.has(domain)) {
      const beforeReset = Math.max(0, Math.min(now, midnight) - lastSample);
      const increment = Math.min(beforeReset, remaining(site, limits));
      site.used += increment;
      dirty ||= increment > 0;
    }
    const reset = rollToDay(site, now, limits);
    if (reset && count && active.has(domain)) {
      site.used = Math.min(remaining(site, limits), Math.max(0, now - midnight));
    }
    if (reset) {
      dirty = true;
      saveNow = true;
    }
    const blocked = remaining(site, limits) === 0;
    if (blocked !== expired.has(domain)) {
      if (blocked) expired.add(domain);
      else expired.delete(domain);
      saveNow = true;
      queueRefresh();
    }
  }
  lastSample = now;
  if (saveNow || now - lastSave >= CHECKPOINT || now < lastSave) save(now);
}

async function redirectTab(tabId, domain) {
  if (redirecting.has(tabId)) return;
  redirecting.add(tabId);
  try {
    const tab = await browser.tabs.get(tabId);
    if (domainFor(tab.url) === domain && expired.has(domain)) {
      await browser.tabs.update(tabId, { url: blockPage(domain) });
    }
  } catch (error) {
    // A tab may be closed or replaced before the redirect runs.
    if (await browser.tabs.get(tabId).catch(() => null)) console.warn("Stop wasting time could not redirect a tab", error);
  } finally {
    redirecting.delete(tabId);
  }
}

async function refreshTabs() {
  const [tabs, windows] = await Promise.all([
    browser.tabs.query({}),
    browser.windows.getAll({ windowTypes: ["normal"] })
  ]);
  advance();
  const focusedWindow = windows.find(window => window.focused)?.id;
  const next = new Set();
  for (const tab of tabs) {
    const domain = domainFor(tab.url);
    if (!domain) continue;
    if (expired.has(domain)) {
      if (!tab.discarded) void redirectTab(tab.id, domain);
    } else if (!tab.discarded && (
      (tab.active && tab.windowId === focusedWindow) || (tab.audible && !tab.mutedInfo?.muted)
    )) {
      next.add(domain);
    }
  }
  active = next;
}

function queueRefresh() {
  if (refreshQueued) return refreshQueue;
  refreshQueued = true;
  refreshQueue = refreshQueue.catch(() => {}).then(async () => {
    await ready;
    refreshQueued = false;
    await refreshTabs();
  });
  refreshQueue.catch(error => {
    refreshQueued = false;
    console.error("Stop wasting time could not check open tabs", error);
  });
  return refreshQueue;
}

const ready = browser.storage.local.get([KEY, DEFAULTS_KEY]).then(stored => {
  const now = Date.now();
  sites = stored[KEY] ?? { [DEFAULT_DOMAIN]: newSite(now) };
  defaults = stored[DEFAULTS_KEY] ?? DEFAULT_LIMITS;
  dirty = !stored[KEY];
  lastSample = now;
  advance(now);
});

browser.tabs.onActivated.addListener(queueRefresh);
browser.tabs.onRemoved.addListener(queueRefresh);
browser.tabs.onAttached.addListener(queueRefresh);
browser.tabs.onDetached.addListener(queueRefresh);
browser.tabs.onUpdated.addListener(queueRefresh, { properties: ["url", "audible", "discarded", "mutedInfo"] });
browser.windows.onFocusChanged.addListener(queueRefresh);
browser.permissions.onAdded.addListener(queueRefresh);
browser.permissions.onRemoved.addListener(queueRefresh);

browser.webRequest.onBeforeRequest.addListener(details => {
  return ready.then(() => {
    const domain = domainFor(details.url);
    if (!domain) return {};
    advance();
    return expired.has(domain) ? { redirectUrl: blockPage(domain) } : {};
  });
}, { urls: ["*://*/*"], types: ["main_frame"] }, ["blocking"]);

browser.runtime.onMessage.addListener(message => {
  if (!["status", "add", "remove", "setDefaults", "setSiteLimits"].includes(message?.type)) return undefined;
  return ready.then(async () => {
    advance();
    const domain = parseDomain(message.domain);
    let changed = false;
    if (message.type === "add") {
      if (!domain) throw new Error("Enter a domain, such as example.com.");
      if (!await browser.permissions.contains({ origins: [sitePattern(domain)] })) {
        throw new Error("Allow Firefox site access to track this domain.");
      }
      const overlap = Object.keys(sites).find(other => sites[other].enabled && other !== domain
        && (includesDomain(other, domain) || includesDomain(domain, other)));
      if (overlap) throw new Error(`${overlap} already covers part of this domain.`);
      sites[domain] ??= newSite(Date.now());
      sites[domain].enabled = true;
      changed = true;
    } else if (message.type === "remove" && domain && sites[domain]?.enabled) {
      sites[domain].enabled = false;
      active.delete(domain);
      expired.delete(domain);
      changed = true;
    } else if (message.type === "setDefaults" || message.type === "setSiteLimits") {
      const { limits } = message;
      const inherit = message.type === "setSiteLimits" && limits === null;
      if (!inherit && !validLimits(limits)) {
        throw new Error("Enter a daily limit from 1 to 1,440 minutes and a rollover cap from 0 to 1,440 minutes.");
      }
      if (message.type === "setDefaults") {
        defaults = limits;
      } else {
        if (!domain || !sites[domain]?.enabled) throw new Error("This site is no longer tracked.");
        if (inherit) delete sites[domain].limits;
        else sites[domain].limits = limits;
      }
      changed = true;
    }
    if (changed) {
      dirty = true;
      advance();
      await save();
      await queueRefresh();
    }
    const now = Date.now();
    return {
      resetAt: nextMidnight(now),
      defaults,
      sites: Object.entries(sites).filter(([, site]) => site.enabled).map(([domainName, site]) => {
        const limits = site.limits ?? defaults;
        const left = remaining(site, limits);
        return {
          domain: domainName,
          limits,
          usesDefaults: !site.limits,
          rollover: rolloverFor(site, limits),
          allowance: allowanceFor(site, limits),
          used: site.used,
          remaining: left,
          counting: active.has(domainName) && left > 0
        };
      })
    };
  });
});

void queueRefresh();
setInterval(() => { if (sites) advance(); }, 1000);
