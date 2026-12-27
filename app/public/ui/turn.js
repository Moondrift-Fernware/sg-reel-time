// Moving between pages: a wave washes up the screen and the new page is there when it passes.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let running = 0;
export function turn(change) {
  const sheet = document.querySelector('#turn');
  if (!sheet || still()) return change();
  const mine = ++running;
  sheet.classList.remove('go');
  void sheet.offsetWidth; // starts the wave again if it was already moving
  sheet.classList.add('go');
  setTimeout(() => {
    if (mine !== running) return; // a newer tap has taken over
    change();
    document.body.classList.add('arriving');
    setTimeout(() => mine === running && document.body.classList.remove('arriving'), 700);
  }, 250);
  setTimeout(() => mine === running && sheet.classList.remove('go'), 640);
}
