"use strict";

const form = document.getElementById("add-site");
const feedback = document.getElementById("feedback");
const input = document.getElementById("new-site");
const list = document.getElementById("domains");
const defaultForm = document.getElementById("default-timer");
const defaultFeedback = document.getElementById("default-feedback");
const dialog = document.getElementById("site-timer-dialog");
const siteForm = document.getElementById("site-timer");
const timerFeedback = document.getElementById("timer-feedback");
const useDefaults = document.getElementById("use-defaults");
let editingDomain;

function showFeedback(element, message = "", error = false) {
  element.textContent = message;
  element.classList.toggle("error", error);
  element.hidden = !message;
}

function setFields(form, limits) {
  form.elements.dailyMinutes.value = limits.dailyMinutes;
  form.elements.rolloverMinutes.value = limits.rolloverMinutes;
}

function readFields(form) {
  return {
    dailyMinutes: form.elements.dailyMinutes.valueAsNumber,
    rolloverMinutes: form.elements.rolloverMinutes.valueAsNumber
  };
}

function openTimer(site) {
  editingDomain = site.domain;
  document.getElementById("timer-domain").textContent = site.domain;
  setFields(siteForm, site.limits);
  useDefaults.hidden = site.usesDefaults;
  showFeedback(timerFeedback);
  dialog.showModal();
}

function drawSites({ sites }) {
  const rows = sites.map(site => {
    const item = document.createElement("li");
    const description = document.createElement("div");
    const name = document.createElement("strong");
    const limit = document.createElement("span");
    const time = document.createElement("span");
    const actions = document.createElement("div");
    const edit = document.createElement("button");
    const remove = document.createElement("button");
    description.className = "domain-description";
    name.textContent = site.domain;
    const { dailyMinutes, rolloverMinutes } = site.limits;
    const source = site.usesDefaults ? "Default" : "Custom";
    limit.textContent = `${source} · ${formatDuration(dailyMinutes * MINUTE)}/day · ${formatDuration(rolloverMinutes * MINUTE)} rollover cap`;
    time.textContent = site.remaining ? `${formatDuration(site.remaining)} left` : "Blocked";
    time.className = "domain-time";
    actions.className = "domain-actions";
    edit.type = "button";
    edit.className = "quiet-button";
    edit.dataset.domain = site.domain;
    edit.textContent = "Edit timer";
    edit.setAttribute("aria-label", `Edit timer for ${site.domain}`);
    edit.addEventListener("click", () => openTimer(site));
    remove.type = "button";
    remove.className = "quiet-button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${site.domain}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      showFeedback(feedback);
      try {
        drawSites(await browser.runtime.sendMessage({ type: "remove", domain: site.domain }));
        input.focus();
      } catch (error) {
        showFeedback(feedback, error.message, true);
        remove.disabled = false;
      }
    });
    description.append(name, limit);
    actions.append(edit, remove);
    item.append(description, time, actions);
    return item;
  });
  list.replaceChildren(...rows);
}

async function saveSiteTimer(limits) {
  const { elements } = siteForm;
  for (const element of elements) element.disabled = true;
  showFeedback(timerFeedback);
  try {
    const domain = editingDomain;
    const status = await browser.runtime.sendMessage({ type: "setSiteLimits", domain, limits });
    dialog.close();
    drawSites(status);
    list.querySelector(`[data-domain="${CSS.escape(domain)}"]`)?.focus();
    showFeedback(feedback, limits ? `Timer saved for ${domain}.` : `${domain} now uses the default timer.`);
  } catch (error) {
    showFeedback(timerFeedback, error.message, true);
  } finally {
    for (const element of elements) element.disabled = false;
  }
}

defaultForm.addEventListener("submit", async event => {
  event.preventDefault();
  const limits = readFields(defaultForm);
  const { elements } = defaultForm;
  for (const element of elements) element.disabled = true;
  showFeedback(defaultFeedback);
  try {
    const status = await browser.runtime.sendMessage({ type: "setDefaults", limits });
    setFields(defaultForm, status.defaults);
    drawSites(status);
    showFeedback(defaultFeedback, "Default timer saved.");
  } catch (error) {
    showFeedback(defaultFeedback, error.message, true);
  } finally {
    for (const element of elements) element.disabled = false;
  }
});

siteForm.addEventListener("submit", event => {
  event.preventDefault();
  void saveSiteTimer(readFields(siteForm));
});
useDefaults.addEventListener("click", () => { void saveSiteTimer(null); });
document.getElementById("cancel-timer").addEventListener("click", () => dialog.close());
dialog.addEventListener("cancel", event => {
  if (siteForm.querySelector("button").disabled) event.preventDefault();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const domain = parseDomain(input.value);
  if (!domain) {
    showFeedback(feedback, "Enter a domain, such as example.com.", true);
    return;
  }
  const submit = form.querySelector("button");
  submit.disabled = true;
  showFeedback(feedback);
  try {
    const granted = await browser.permissions.request({ origins: [sitePattern(domain)] });
    if (!granted) {
      showFeedback(feedback, "Firefox site access is needed to track this domain.", true);
      return;
    }
    drawSites(await browser.runtime.sendMessage({ type: "add", domain }));
    input.value = "";
    input.focus();
  } catch (error) {
    showFeedback(feedback, error.message, true);
  } finally {
    submit.disabled = false;
  }
});

browser.runtime.sendMessage({ type: "status" }).then(status => {
  setFields(defaultForm, status.defaults);
  defaultForm.querySelector("button").disabled = false;
  drawSites(status);
}, error => showFeedback(defaultFeedback, error.message, true));
