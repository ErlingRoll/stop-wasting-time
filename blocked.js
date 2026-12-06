"use strict";

const domain = new URLSearchParams(location.search).get("site");
const byId = id => document.getElementById(id);
let refreshing = false;

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const status = await browser.runtime.sendMessage({ type: "status" });
    const site = status.sites.find(entry => entry.domain === domain);
    if (!site || site.remaining > 0) {
      const title = site ? "Time restored." : "Site available.";
      byId("block-title").textContent = title;
      byId("block-domain").textContent = site?.domain ?? "No active limit";
      byId("block-domain").dataset.state = "ready";
      byId("block-copy").textContent = site
        ? "Your daily budget is available again."
        : "This page has no active time limit.";
      byId("countdown").textContent = site ? formatClock(site.remaining) : "—";
      byId("next-caption").textContent = site ? "TIME LEFT TODAY" : "";
      if (site) {
        byId("reopen").href = `https://${site.domain}/`;
        byId("reopen").hidden = false;
        byId("leave").hidden = true;
      }
      setProgress(byId("reset-dial"), 1);
      return;
    }
    const left = status.resetAt - Date.now();
    const dayStart = new Date(status.resetAt - 1).setHours(0, 0, 0, 0);
    byId("block-title").textContent = "Time’s up.";
    byId("block-domain").textContent = site.domain;
    byId("block-domain").dataset.state = "blocked";
    byId("block-copy").textContent = "You’ve used today’s budget. Your timer resets at local midnight.";
    byId("countdown").textContent = formatClock(left, true);
    byId("next-caption").textContent = "UNTIL RESET";
    byId("reopen").hidden = true;
    byId("leave").hidden = false;
    setProgress(byId("reset-dial"), 1 - left / Math.max(1, status.resetAt - dayStart));
  } catch {
    byId("block-copy").textContent = "The budget refreshes at local midnight.";
  } finally {
    refreshing = false;
  }
}

byId("leave").addEventListener("click", async () => {
  const tab = await browser.tabs.getCurrent();
  if (tab) await browser.tabs.remove(tab.id);
});

void refresh();
setInterval(refresh, 1000);
