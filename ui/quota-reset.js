// Relative times describe the instant the CLI was read. Ignore absolute dates
// and other status text instead of treating them as a duration.
function quotaResetSeconds(win, fetchedAt, now) {
  const at = Date.parse(fetchedAt);
  const raw = String(win?.resets_in || "").trim() ||
    String(win?.status_text || "").trim().match(/^(?:Refreshes|Resets)\s+in\s+(.+)$/i)?.[1] || "";
  if (!Number.isFinite(at) || !/^(?:\d{1,5}\s*[dhms]\s*){1,4}$/i.test(raw)) return null;

  const units = { d: 86400, h: 3600, m: 60, s: 1 };
  let seconds = 0;
  for (const [, amount, unit] of raw.toLowerCase().matchAll(/(\d+)\s*([dhms])/g)) {
    seconds += Number(amount) * units[unit];
  }
  return { seconds, left: seconds - Math.max(0, now - at) / 1000 };
}

window.compactQuotaReset = (win, fetchedAt, now = Date.now()) => {
  const reset = quotaResetSeconds(win, fetchedAt, now);
  if (!reset) return "";
  const remaining = Math.ceil(reset.left / 60);
  if (remaining <= 0) return "";
  const days = Math.floor(remaining / 1440);
  const hours = Math.floor(remaining / 60) % 24;
  const minutes = remaining % 60;
  if (days) return days + "d" + (hours ? hours + "h" : "");
  if (hours) return hours + "h" + (minutes ? minutes + "m" : "");
  return minutes + "m";
};

// Compare the displayed percentage with time left in that same window.
// A named role without a duration does not imply a five-hour or weekly limit.
window.quotaTimeFraction = (win, fetchedAt, metric, provider, now = Date.now()) => {
  if (!win || win.stale || win.status_text === "Unlimited") return null;
  if (metric === "Weekly" && (provider === "qoder" || /month|30d/i.test(win.status_text))) return null;
  const fallback = metric === "Weekly" ? 10080 : metric === "Session" ? 300 : null;
  const minutes = win.window_minutes ?? (win.window_role ? null : fallback);
  if (!Number.isInteger(minutes) || minutes <= 0) return null;
  const reset = quotaResetSeconds(win, fetchedAt, now);
  if (!reset || reset.left <= 0 || reset.seconds > minutes * 60) return null;
  return reset.left / (minutes * 60);
};

window.quotaLevel = (pct, fraction) => {
  if (pct < 20) return "crit";
  return pct < (fraction == null ? 50 : fraction * 100) ? "warn" : "ok";
};

// Compact rings already have a 130° CSS rotation. The gauge starts at the left.
window.quotaMarker = (fraction, size) => {
  if (fraction == null) return "";
  const gauge = size === "gauge";
  const pivot = gauge ? "112 108" : size === "dock" ? "15 15" : "13 13";
  const angle = gauge ? 180 + fraction * 180 : fraction * 280.8;
  const path = gauge ? "M183 108h29" : size === "dock" ? "M26 15h4" : "M22 13h4";
  return `<g class="quota-marker" transform="rotate(${angle} ${pivot})" stroke-linecap="round" aria-hidden="true">
    <path d="${path}" stroke="var(--surface, #fff)" stroke-width="${gauge ? 7 : 2.6}"/>
    <path d="${path}" stroke="var(--quota-marker, #666)" stroke-width="${gauge ? 4 : 1.5}"/>
  </g>`;
};
