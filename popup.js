"use strict";

let selection;
let refreshing = false;
const byId = id => document.getElementById(id);
const switchButtons = new Map();

function drawSiteList(sites) {
  const multiple = sites.length > 1;
  byId("other-sites").hidden = !multiple;
  if (!multiple) return;
  for (const [domain, button] of switchButtons) {
    if (sites.some(site => site.domain === domain)) continue;
    button.remove();
    switchButtons.delete(domain);
  }
  for (const site of sites) {
    let button = switchButtons.get(site.domain);
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "site-row";
      const name = document.createElement("span");
      name.textContent = site.domain;
      button.append(name, document.createElement("strong"));
      button.addEventListener("click", () => {
        selection = site.domain;
        void refresh();
      });
      switchButtons.set(site.domain, button);
      byId("site-list").append(button);
    }
    button.setAttribute("aria-pressed", String(site.domain === selection));
    button.lastElementChild.textContent = site.remaining ? formatDuration(site.remaining) : "Blocked";
  }
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const { sites } = await browser.runtime.sendMessage({ type: "status" });
    const site = sites.find(entry => entry.domain === selection)
      ?? sites.find(entry => entry.counting) ?? sites[0];
    byId("error").hidden = true;
    byId("empty").hidden = Boolean(site);
    byId("budget").hidden = !site;
    if (!site) {
      drawSiteList([]);
      return;
    }
    selection = site.domain;
    const state = site.remaining === 0 ? "blocked" : site.counting ? "counting" : "ready";
    const statusLabels = { blocked: "Blocked", counting: "Counting", ready: "Ready" };
    byId("domain").textContent = site.domain;
    byId("status").dataset.state = state;
    byId("status").textContent = statusLabels[state];
    byId("remaining").textContent = formatClock(site.remaining);
    byId("used").textContent = formatDuration(site.allowance - site.remaining);
    byId("rollover").textContent = site.rollover ? `+${formatDuration(site.rollover)}` : "0m";
    byId("budget").dataset.state = state;
    setProgress(byId("dial"), site.remaining / site.allowance);
    drawSiteList(sites);
  } catch {
    byId("error").hidden = false;
  } finally {
    refreshing = false;
  }
}

function openSettings() {
  browser.runtime.openOptionsPage();
}

byId("manage").addEventListener("click", openSettings);
byId("empty-manage").addEventListener("click", openSettings);
void refresh();
setInterval(refresh, 1000);
