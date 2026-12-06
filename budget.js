"use strict";

const MINUTE = 60 * 1000;
const MINUTES_PER_DAY = 24 * 60;
const DEFAULT_LIMITS = { dailyMinutes: 60, rolloverMinutes: 60 };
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

function validLimits(limits) {
  return Number.isInteger(limits?.dailyMinutes) && limits.dailyMinutes >= 1
    && limits.dailyMinutes <= MINUTES_PER_DAY
    && Number.isInteger(limits.rolloverMinutes) && limits.rolloverMinutes >= 0
    && limits.rolloverMinutes <= MINUTES_PER_DAY;
}

function rolloverFor(site, limits) {
  return Math.min(site.rollover, limits.rolloverMinutes * MINUTE);
}

function allowanceFor(site, limits) {
  return limits.dailyMinutes * MINUTE + rolloverFor(site, limits);
}

function remaining(site, limits) {
  return Math.max(0, allowanceFor(site, limits) - site.used);
}

function rollToDay(site, time, limits) {
  const day = dayKey(time);
  if (day <= site.day) return false;

  // Count calendar dates so a daylight saving transition does not affect skipped days.
  const daysPassed = (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${site.day}T00:00:00Z`))
    / (MINUTES_PER_DAY * MINUTE);
  const unused = remaining(site, limits) + (daysPassed - 1) * limits.dailyMinutes * MINUTE;
  site.rollover = Math.min(limits.rolloverMinutes * MINUTE, unused);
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
