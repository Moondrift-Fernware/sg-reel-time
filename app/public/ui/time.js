// Dates and times, always shown in Singapore time wherever the phone is.
export const MIN = 60e3;
export const HOUR = 3600e3;

export const fmt = (t, options) =>
  new Intl.DateTimeFormat('en-SG', { timeZone: 'Asia/Singapore', ...options }).format(t);

// 7:30pm, 7pm
export const clock = (t) =>
  fmt(Math.round(t / MIN) * MIN, { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(':00', '')
    .replace(/\s/g, '')
    .toLowerCase();

export const day = (t) => fmt(t, { weekday: 'short', day: 'numeric', month: 'short' });
