// One small pop-up, used for anything that needs an answer: picking a town's
// name, signing in, the list of towns to visit.
import { someNameIds, townName } from './data/townNames.js';

const $dialog = document.getElementById('dialog'), $title = document.getElementById('dialog-title'), $body = document.getElementById('dialog-body');
let onClose = null;

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
/** Close whatever is open (telling it so). */
export function closeDialog() {
  if (!$dialog || $dialog.hidden) return;
  $dialog.hidden = true; $body.textContent = '';
  const fn = onClose; onClose = null;
  if (fn) fn();
}
/** Open the pop-up with a title; returns its (empty) body to fill in. `closed` is called however it gets closed. */
export function openDialog(title, closed) {
  closeDialog();
  $title.textContent = title; $dialog.hidden = false; onClose = closed || null;
  return $body;
}
if ($dialog) {
  document.getElementById('dialog-close').addEventListener('click', closeDialog);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog(); });
}

/** Ask for a town name: 25 to choose from (and 25 more, as often as you like). Resolves to the name's number (see data/townNames.js), or null if they close it. */
export function pickName(title, lede) {
  return new Promise(resolve => {
    let chosen = null;
    const $b = openDialog(title, () => resolve(chosen));
    $b.append(el('p', 'lede', lede));
    const grid = el('div', 'names'), more = el('button', '', 'show me 25 others');
    const deal = () => {
      grid.textContent = '';
      for (const id of someNameIds(25)) {
        const b = el('button', '', townName(id));
        b.addEventListener('click', () => { chosen = id; closeDialog(); });
        grid.append(b);
      }
    };
    more.addEventListener('click', deal);
    deal(); $b.append(grid, more);
  });
}
