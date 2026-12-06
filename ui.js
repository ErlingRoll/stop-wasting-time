"use strict";

function formatClock(milliseconds, showHours = false) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return parts.slice(showHours || parts[0] ? 0 : 1).map(part => String(part).padStart(2, "0")).join(":");
}

function formatDuration(milliseconds) {
  const minutes = Math.floor(milliseconds / 60000);
  if (milliseconds > 0 && minutes === 0) return "<1m";
  if (minutes < 60) return `${minutes}m`;
  const remainder = minutes % 60;
  return `${Math.floor(minutes / 60)}h${remainder ? ` ${remainder}m` : ""}`;
}

function setProgress(element, fraction) {
  const sweep = Math.max(0, Math.min(fraction, 1)) * 360;
  element.style.setProperty("--sweep", `${sweep}deg`);
}
