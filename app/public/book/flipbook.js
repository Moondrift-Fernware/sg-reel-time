// Turns the leaves of the fish book like paper. StPageFlip bends the page; this file sizes it and handles fingers.
import { PageFlip } from '../vendor/page-flip.mjs';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLOP = 9, // how far a finger moves before it is a drag and not a tap
  ENOUGH = 45; // how far it has to go for the page to turn

/** box: an empty element already on the page. leaves: elements, covers first and last. */
export function flipbook(box, leaves, { start, turned, sound }) {
  const room = box.clientWidth,
    wide = room >= 540,
    width = Math.floor(wide ? room / 2 : room),
    height = tallest(box, leaves, width),
    pages = new PageFlip(box, {
      width,
      height,
      size: 'fixed',
      usePortrait: !wide,
      startPage: start,
      showCover: true,
      useMouseEvents: false,
      flippingTime: 850,
      maxShadowOpacity: 0.3,
    });
  pages.loadFromHTML(leaves);
  Object.assign(box.style, { minWidth: '', maxWidth: '' }); // or it could never get narrower again
  const render = pages.getRender(),
    turner = pages.getFlipController(),
    block = pages.getUI().getDistElement();

  // The library redraws 60 times a second for ever. Only let it while something is moving.
  const draw = render.render.bind(render);
  let until = 0;
  const wake = () => (until = performance.now() + 1200);
  render.render = (t) => (render.animation || performance.now() < until) && draw(t);
  wake();

  pages.on('flip', (e) => turned(e.data));
  const go = (n) => {
    wake();
    if (calm()) pages.turnToPage(n);
    else pages.flip(n, 'bottom');
  };
  const step = (n) => {
    wake();
    if (calm()) return n > 0 ? pages.turnToNextPage() : pages.turnToPrevPage();
    n > 0 ? pages.flipNext('bottom') : pages.flipPrev('bottom');
  };

  let drag = null;
  const point = (e) => {
    const r = block.getBoundingClientRect(),
      dx = e.clientX - drag.x;
    // the paper starts at its outer edge wherever the finger is, so a page can be pulled from the middle
    return {
      x: drag.way < 0 ? r.width - 6 + dx : 6 + dx,
      y: Math.min(r.height - 2, Math.max(2, e.clientY - r.top)),
    };
  };
  block.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) drag = { x: e.clientX, y: e.clientY, id: e.pointerId, way: 0 };
  });
  block.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.way) {
      if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(e.clientY - drag.y) * 1.3) return;
      drag.way = Math.sign(dx);
      block.setPointerCapture(e.pointerId);
      if (render.animation) render.finishAnimation();
    }
    wake();
    if (!calm()) turner.fold(point(e));
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { way, x } = drag,
      far = (e.clientX - x) * way;
    drag = null;
    if (!way) return;
    wake();
    addEventListener('click', stop, { capture: true, once: true }); // the end of a drag is not a tap on a fish
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 60);
    const turns = e.type === 'pointerup' && far > ENOUGH;
    if (calm()) return void (turns && step(-way));
    if (!turner.calc) return;
    const from = turner.calc.getPosition();
    if (turns) sound();
    turner.setState('flipping');
    turner.animateFlippingTo(
      from,
      { x: turns ? -width : width, y: turner.calc.getCorner() === 'bottom' ? height : 0 },
      turns,
    );
  };
  block.addEventListener('pointerup', drop);
  block.addEventListener('pointercancel', drop);
  block.addEventListener('dragstart', (e) => e.preventDefault());

  return {
    wide,
    go,
    step,
    at: () => pages.getCurrentPageIndex(),
    close() {
      render.off = true;
      pages.getUI().removeHandlers();
    },
  };
}
const stop = (e) => {
  e.stopPropagation();
  e.preventDefault();
};
// Every leaf of a book is the same size, so take the one that needs the most room.
function tallest(box, leaves, width) {
  const ruler = document.createElement('div');
  ruler.className = 'ruler';
  ruler.style.width = `${width}px`;
  ruler.append(...leaves);
  box.append(ruler);
  const h = Math.max(520, ...leaves.map((l) => l.scrollHeight));
  ruler.remove();
  return Math.ceil(h);
}
