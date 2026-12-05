// The corner menu: one button that opens the rest (towns, share, journal,
// sound, radio, new town). It closes again when you pick something that
// opens a box of its own; the sound and radio switches leave it open.
const $btn = document.getElementById('menu-btn'), $items = document.getElementById('menu-items'), $journal = document.getElementById('journal-btn');

function set(open) {
  $items.hidden = !open;
  $btn.classList.toggle('open', open); $btn.setAttribute('aria-expanded', String(open));
  $btn.textContent = open ? '✕ close' : '☰ menu';
  mark();
}
/** While it's shut, the menu button itself says when the journal has something new. */
function mark() { $btn.classList.toggle('new', $items.hidden && $journal.classList.contains('new')); }

if ($btn && $items) {
  $btn.addEventListener('click', () => set($items.hidden));
  for (const id of ['towns-btn', 'share-btn', 'journal-btn', 'reset']) document.getElementById(id).addEventListener('click', () => set(false));
  document.getElementById('c').addEventListener('pointerdown', () => { if (!$items.hidden) set(false); });   // tapping the town puts it away
  if (typeof MutationObserver === 'function') new MutationObserver(mark).observe($journal, { attributes: true, attributeFilter: ['class'] });
}
