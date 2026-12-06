"use strict";

const HOUR = 60 * 60 * 1000;
const DAILY = HOUR;
const MAX_ROLLOVER = HOUR;
const DEFAULT_DOMAIN = "youtube.com";

function dayKey(time) {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function nextMidnight(time) {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
}

function previousDayKey(time) {
  const date = new Date(time);
  return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
}

function remaining(site) {
  return Math.max(0, DAILY + site.rollover - site.used);
}

function rollToDay(site, time) {
  const day = dayKey(time);
  if (day <= site.day) return false;

  // One fully unused day between checkpoints already fills the rollover cap.
  site.rollover = site.day === previousDayKey(time)
    ? Math.min(MAX_ROLLOVER, remaining(site))
    : MAX_ROLLOVER;
  site.day = day;
  site.used = 0;
  return true;
}

function newSite(time) {
  return { day: dayKey(time), used: 0, rollover: 0, enabled: true };
}

function parseDomain(input) {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    const domain = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
    const labels = domain.split(".");
    if (url.username || url.password || url.port || domain.length > 253
        || labels.length < 2 || /^\d+$/.test(labels.at(-1))
        || labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
      return null;
    }
    return domain;
  } catch {
    return null;
  }
}

function includesDomain(domain, host) {
  return host === domain || host.endsWith(`.${domain}`);
}

function urlHost(url) {
  try {
    const address = new URL(url);
    return ["http:", "https:"].includes(address.protocol)
      ? address.hostname.replace(/\.$/, "")
      : null;
  } catch {
    return null;
  }
}

function sitePattern(domain) {
  return `*://*.${domain}/*`;
}
