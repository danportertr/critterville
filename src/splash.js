// The front door: what somebody sees the first time, before they have a town.
// A meadow carries on behind it (nobody's town, and not kept); "new town"
// asks for a name and then the real one begins.
import { pickName } from './dialog.js';
import { showTowns } from './share.js';

const $splash = document.getElementById('splash');
/** Show the splash; `begin(nameId)` is called once they've picked a name for their town. */
export function showSplash(begin) {
  if (!$splash) return;
  $splash.hidden = false; document.body.classList.add('splash');
  document.getElementById('splash-new').addEventListener('click', async () => {
    const name = await pickName('What shall we call your town?', 'Pick a name. A handful of critters will wander into an empty meadow and start building.');
    if (name === null) return;
    $splash.hidden = true; document.body.classList.remove('splash');
    begin(name);
  });
  document.getElementById('splash-visit').addEventListener('click', showTowns);
}
