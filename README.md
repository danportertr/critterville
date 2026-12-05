# Critterville

<img src="assets/critter.png" width="180" alt="A critter: pink head, yellow body, big smile">

A tiny town of little guys who walk around and do things. There isn't much to do except watch — it's something to leave running.

The town starts as an empty meadow: trees, a pond, a few flowers. The critters build everything else themselves — first a campfire, then houses (no two quite alike), a swing set and a pool — and a few more move in until it's a small, settled town. There are no scores. The **journal** button opens the town's diary (who moved in, what got built, what was painted) a shows page (the town's songs, each with a play button, and the playbills of its plays), a fish book (a picture and a few true facts about each kind of fish the critters have caught), and a night-sky page for what the night owls find through the telescope.

The critters:

- talk to each other, and not just noises: news of what's happened spreads from critter to critter, along with fish stories that grow in the telling, last night's dreams, and compliments
- make friends with whoever they talk to most, and sometimes go off to swim, fish or swing together
- swing on the swing set
- swim in the pool
- make sculptures: stone and wooden statues that gather moss, ones carved from a fallen star that glow, sandcastles that the next rain washes away, piles of found things, and working pieces (a sundial, a weathervane, a birdbath that fills in the rain, a bench to sit on)
- hang hats on statues, lean on them, leave flowers at their feet, and strike the same pose
- add stones to a cairn by the water, clip trees into shapes, and chip away for weeks at one big shared monument
- sometimes paint over an old picture, or take old art down, so the town doesn't silt up
- occasionally move away (everyone comes to wave them off), or set off on an adventure with a knapsack and come back days later with stories to tell and paint
- let what's on their mind into what they make: last night's dream or something seen through the telescope can turn up as a painting, a carving, or the hat they ask the hatmaker for
- make paintings of what they can see from the easel: sometimes the whole view, sometimes a close-up or portrait, a colour-washed version, or something abstract (and go admire each other's)
- dance, sometimes in groups
- play with the ball: pass it round a ring and count, keep it up with their heads, whack it with a stick, push it along, balance on it, juggle; once in a while a good game gets a name and a silly rule and becomes one of the town's own, played again and again (they're listed on the journal's shows page)
- fish in the pond or the stream (a town has one or the other, sometimes both), plant flowers, pick apples
- build the campfire, houses (and later add chimneys, side rooms and upstairs; a bigger house has room for a friend or two to move in), a bridge, the swing set, a fish tank and the pool
- jump the stream until there's a bridge, then mostly use that
- keep a few of the fish they catch in the tank for a while, and come by to watch them
- string a hammock between two trees, two houses, or a house and a tree, if a pair happens to be the right distance apart, and take turns lying in it
- include one prankster, who now and then puts on a jester's hat and fills the pool with apples, paints a house in zigzags or zebra stripes, draws moustaches on statues, throws the ball onto a roof or changes the town's name; the others good-naturedly put it all right (the ball comes down when someone lobs apples at it)
- go mushroom picking after rain (leaving the red spotty toadstools alone), jump in the puddles until they dry up, and have tea by the fire: once there's a well somebody has to fill the kettle from it during the day (or there's none, and it gets remarked on), one critter takes the kettle round filling cups, and if anybody picked mint, sage or thyme that day, that's the tea
- dig a well and fetch water from it, keep bees for honey, and grow pumpkins, turnips, radishes and carrots in a vegetable patch (now and then an enormous pumpkin)
- pick blackberries off the brambles (it shows round the mouth), collect acorns, hunt for a four-leaf clover, and watch the bird's nest in one of the trees go from eggs to chicks
- draw on the ground with chalk until the rain washes it off, and hang a lantern outside each house that lights at dusk
- build a windmill once the town is well settled (its sails turn faster in a wind), toast crumpets and muffins over the fire, keep a pot of herbs by each door, put up garden gates at the end of the paths that wear in, and sew ribbons for their friends
- share the meadow with a squirrel who is after the acorns and a rabbit who looks out of its burrow when nobody is near
- use what they make: flour ground at the windmill becomes the crumpets toasted at the fire (with honey, if the hive's been robbed), the vegetables go into a pot of soup, an enormous pumpkin gets carved into a lantern, and now and then an acorn is planted and grows into an oak
- go round at dusk lighting the lanterns, slide on the pond when it freezes on a frosty morning, carry lights and call to each other in the mist, and deal with the rabbit, who raids the vegetable patch until enough carrots have been left by its burrow to win it round
- make themselves instruments (no two sound alike), make up tunes that become the town's songs (waltzes, jigs, marches, shuffles, rounds, lullabies, lopsided dances in five and seven, and more, each in its own scale and time), and play them in the evening, alone or together in parts, while the others listen and dance
- gather at the campfire in the evening and go home to sleep at night, except for the one or two night owls, who set up a telescope, fish in the dark, follow fireflies, and sleep in

Every day or three something rare happens that leaves the town a little different: a shower brings up flowers (and a rainbow), a shooting star lands and stays as a glowing stone, a windy spell leaves a seedling that grows into a new tree, a duck family moves onto the water, a ring of mushrooms appears and everyone dances in it, or a bag of extra balls turns up for a day. Sometimes they string up lights for a few days (strands between trees and houses, glass globes in the branches) that glow at night, and then take them down again. Every few days they build a stage and put on a play about something that really happened in town, with a twist added (a dragon, a ghost, a duel), in costume, in front of everyone; then they take the stage down again. Now and then there's a picnic, a hat blows away and gets brought back, a postcard arrives from someone who left, or a rumour goes round about something big in the water. Sometimes a traveller wheels a cart into town for a few days: a hatmaker (critters keep their hats), a balloon seller, or an ice cream cart.

You can tap a critter to say hi, tap a house to see who lives there, tap a painting to see it up close, or tap the ground to drop a snack. There's also a little ♪ radio button that plays internet radio (the critters dance more when it's on). There are twenty stations to flick through with the ‹ › buttons, from lofi and jazzhop to rain and birdsong; they're listed in `src/config.js`. The town is saved in your browser, so it's still there when you come back. A new town starts by picking its name from 25 on offer (there are 5,000, all made of two harmless words; see `src/data/townNames.js`. A town only ever stores its name's number in that list, never the text, so a shared town can't carry a name somebody made up). The **share** button asks you to sign in with Google, then puts your town on the **towns** page and gives you a short link to it (like `critterville.town/#t=k3x9pq`). Anyone can visit a shared town, from the towns button or the link: they see it as it was when it was shared, and it carries on by itself while they watch, without disturbing their own. The first time you share, you also choose one of your critters to be mayor: they wear a sash from then on, and their picture and name go beside the town's on the towns page ("Olive Patch, Mayor Kib"), which helps tell towns apart. A shared town comes without its journal (the diary, fish book and plays stay at home), which keeps it small. When you visit one, a critter from your own town comes along too, your mayor if you have one, and goes round shaking hands. Each person has one town on the page. After the first share it keeps itself up to date, about once a day while the game is open; pressing share again does it straight away, and says so. Nothing about the person is kept or shown, and a shared town stays until its owner takes it down.

## Which build am I looking at?

Click the "Critterville" title to show a small `build N`: the version the page is actually running. GitHub Pages lets browsers cache files for about ten minutes, so after an update the page checks for itself and shows a "build N is out: reload" button if it's behind. In the console, `critterville.version` gives the same number.

The number lives in `src/version.js`. Bump it by one whenever you commit a change.

## Running it

No build step and no dependencies: it's plain ES modules drawn on a canvas. Serve the folder with anything, for example:

```bash
python3 -m http.server 8000
```

then open http://localhost:8000. Add `?speed=10` to the URL to fast-forward time.

A few things are there to poke at from the browser console:

- `critterville.trigger('rain')` makes a rare event happen now. The ids are `rain`, `star`, `wind`, `ducks`, `ring`, `cart`, `farewell`, `adventure`, `picnic`, `rumour`, `theatre`, `balls` and `lights`.
- `critterville.status()` says what's being built, how far along the monument is, and what each critter is doing.
- `critterville.version` is the build number.

## Checking it still works

The game needs no install, but the checks do (Node 24):

```
npm install
npm run check
```

- `npm run lint` looks for plain mistakes: a name that doesn't exist, an import nobody uses.
- `npm test` boots the real game against a pretend browser and fast-forwards three brand new towns (phone, laptop and tablet sized) through 30 days each. It fails if anything throws, a critter gets stuck for two days or wanders off somewhere impossible, or a town doesn't survive being saved and loaded. `node test/smoke.mjs 60 7` runs 60 days with random seed 7.

Both run on every push (`.github/workflows/check.yml`). The test can't see the screen, so it catches crashes and stuck logic, not things that only look wrong.

## How the code is laid out

```
index.html
css/style.css
src/
  main.js            boot, resize, frame loop
  config.js          tunables, palettes, names
  state.js           the one shared world object + time of day
  util.js            maths and random helpers
  ui.js              stats line, event log, hint, the build number
  version.js         which build this is
  talk.js            news, friendships, plans, dreams: what critters say to each other
  puffs.js           little puffs of dust and sawdust
  input.js           tapping critters, dropping snacks
  journal.js         the town's diary and fish records
  journalPanel.js    the journal you open and read
  data/fish.js       fish species and their facts
  data/sky.js        planets and constellations and their facts
  data/plays.js      the plots, parts and twists plays are made from
  radio.js           the lofi radio button, and the sound on/off button
  audio.js           the synthesiser behind the critters' instruments
  share.js           sharing, the towns page, and visiting somebody else's town
  menu.js            the corner menu that the buttons live in
  splash.js          the front door, for somebody without a town yet
  dialog.js          the pop-up used for picking names, signing in, and the towns list
  data/music.js      making up instruments and songs
  draw/
    primitives.js    wobbly hand-drawn shapes ("line boil")
    critter.js       drawing a critter and its speech bubble
    scenery.js       houses, trees, pond, stream, pool, swing set, artworks...
    fish.js          fish doodles
    sky.js           pictures of planets and constellations for the journal
    sculpture.js     statues, topiary, the monument
    site.js          the pile of materials beside a building site
    stage.js         the theatre and its backdrops
    costume.js       what the cast wears
    instrument.js    the critters' home-made instruments
    cart.js          travellers' carts, hats and balloons
    props.js         things events leave behind, and hammocks
    lights.js        string lights and hanging globes
    render.js        one frame: depth sort, day/night wash, glows
  world/
    geometry.js      obstacles and finding empty spots
    town.js          generating a town; factories for houses and critters
    save.js          localStorage save/load
  sim/
    core.js          the critter brain: states, activities, walking
    world.js         clock, ball, growth, new arrivals
  activities/        one module per thing a critter can do
  events/            one module per rare event (rain, a shooting star, a cart, a play...)
test/smoke.mjs       fast-forwards whole towns to check nothing breaks
```

### Adding something for critters to do

Each file in `src/activities/` exports an activity:

```js
export default {
  id: 'nap',
  weight: c => 1,                 // how appealing right now (0 = not possible)
  start(c) { goTo(c, x, y, () => setAct(c, 'nap', 10)); },
  states: {
    nap: {
      pose(c, p) { p.eyesClosed = true; },   // optional hooks: update, finish, pose, props, transform, after
    },
  },
};
```

Register it in `src/activities/index.js` and critters will start doing it. The hooks are documented at the top of `src/sim/core.js`.

## The server

The game is plain files and runs anywhere. The one thing that needs a server is sharing: `server/towns.mjs` is a small Node program (no packages; it needs Node 22.5 or newer for the built-in SQLite) that keeps shared towns in one database file, `/var/lib/critterville/towns.db`, checks the Google sign-in, and serves the list of towns to visit. On critterville.town it runs as a systemd service (`server/critterville-api.service`) behind Apache (`server/apache.conf`), which also serves the game's files.

Sharing needs a Google OAuth client ID (Google Cloud console, "Web application", with the site's address as an authorised JavaScript origin). It goes in two places: `GOOGLE_CLIENT_ID` in `src/config.js`, and `GOOGLE_CLIENT_ID=...` in `/etc/critterville-api.env` on the server. It isn't a secret.

A shared town is data from somebody's browser, so the server doesn't trust it: it has to be a plausible town (only the parts a town has, sensible numbers of everything, nothing miles off the edge, nothing enormous), each person can have only one, and there's a limit on how often anyone can share; the town's name is only ever a number in the list, and every piece of text in it (the diary, critters' names, songs, plays) has to be made of words the game itself can write. That list of words, `server/words.txt`, is built from the game's own source by `npm run words`; the tests fail if it's out of date, and also run whole simulated towns through the same check.

`./deploy.sh` copies the game to the server; `./deploy.sh api` also updates the towns service and restarts it.
