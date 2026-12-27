// Dates and places in plain words.
import { PLACES } from '../places.js';

export const sgNow = () => new Date(Date.now() + 288e5).toISOString();
export const place = (id) => PLACES.find((p) => p.id === id)?.name;
export const nice = (d) =>
  new Intl.DateTimeFormat('en-SG', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: d.slice(0, 4) === sgNow().slice(0, 4) ? undefined : 'numeric',
  }).format(Date.parse(d));
