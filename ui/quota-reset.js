// Relative times describe the instant the CLI was read. Ignore absolute dates
// and other status text instead of treating them as a duration.
window.compactQuotaReset = (win, fetchedAt, now = Date.now()) => {
  const at = Date.parse(fetchedAt);
  const raw = String(win?.resets_in || "").trim() ||
    String(win?.status_text || "").trim().match(/^(?:Refreshes|Resets)\s+in\s+(.+)$/i)?.[1] || "";
  if (!Number.isFinite(at) || !/^(?:\d{1,5}\s*[dhms]\s*){1,4}$/i.test(raw)) return "";

  const units = { d: 86400, h: 3600, m: 60, s: 1 };
  let seconds = 0;
  for (const [, amount, unit] of raw.toLowerCase().matchAll(/(\d+)\s*([dhms])/g)) {
    seconds += Number(amount) * units[unit];
  }
  const remaining = Math.ceil((seconds - Math.max(0, now - at) / 1000) / 60);
  if (remaining <= 0) return "";
  const days = Math.floor(remaining / 1440);
  const hours = Math.floor(remaining / 60) % 24;
  const minutes = remaining % 60;
  if (days) return days + "d" + (hours ? hours + "h" : "");
  if (hours) return hours + "h" + (minutes ? minutes + "m" : "");
  return minutes + "m";
};
