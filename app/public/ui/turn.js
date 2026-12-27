// Moving between pages: the new page is there at once and its cards slide in.
let timer = 0;
export function turn(change) {
  const { classList } = document.body;
  clearTimeout(timer);
  classList.remove('arriving');
  change();
  void document.body.offsetWidth; // starts the slide again after a quick second tap
  classList.add('arriving');
  timer = setTimeout(() => classList.remove('arriving'), 700);
}
