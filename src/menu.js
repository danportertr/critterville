// The corner menu: one button that opens the rest (towns, share, journal,
// sound, radio, new town). It stays open until its own button is pressed again.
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
  if (typeof MutationObserver === 'function') new MutationObserver(mark).observe($journal, { attributes: true, attributeFilter: ['class'] });
}
