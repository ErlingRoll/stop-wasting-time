"use strict";

const form = document.getElementById("add-site");
const feedback = document.getElementById("feedback");
const input = document.getElementById("new-site");
const list = document.getElementById("domains");

function showFeedback(message) {
  feedback.textContent = message;
  feedback.hidden = !message;
}

function drawSites({ sites }) {
  list.replaceChildren();
  for (const site of sites) {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    const time = document.createElement("span");
    const remove = document.createElement("button");
    name.textContent = site.domain;
    time.textContent = site.remaining ? `${formatDuration(site.remaining)} left` : "Blocked";
    remove.type = "button";
    remove.className = "quiet-button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${site.domain}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      showFeedback("");
      try {
        drawSites(await browser.runtime.sendMessage({ type: "remove", domain: site.domain }));
        input.focus();
      } catch (error) {
        showFeedback(error.message);
        remove.disabled = false;
      }
    });
    item.append(name, time, remove);
    list.append(item);
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const domain = parseDomain(input.value);
  if (!domain) {
    showFeedback("Enter a domain, such as example.com.");
    return;
  }
  const submit = form.querySelector("button");
  submit.disabled = true;
  showFeedback("");
  try {
    const granted = await browser.permissions.request({ origins: [sitePattern(domain)] });
    if (!granted) {
      showFeedback("Firefox site access is needed to track this domain.");
      return;
    }
    drawSites(await browser.runtime.sendMessage({ type: "add", domain }));
    input.value = "";
    input.focus();
  } catch (error) {
    showFeedback(error.message);
  } finally {
    submit.disabled = false;
  }
});

browser.runtime.sendMessage({ type: "status" }).then(drawSites, error => showFeedback(error.message));
