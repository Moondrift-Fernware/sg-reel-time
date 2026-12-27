// The picture at the top follows the real time in Singapore: morning, day, evening and night.
export const skyAt = (t) => {
  const h = (((t / 3600e3 + 8) % 24) + 24) % 24;
  return h < 6.25 || h >= 19.5 ? 'night' : h < 7.75 ? 'dawn' : h < 18 ? 'day' : 'dusk';
};
export function followSky() {
  const set = () => (document.body.dataset.sky = skyAt(Date.now()));
  set();
  setInterval(set, 60e3);
}
