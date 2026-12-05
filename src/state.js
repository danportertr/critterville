// The one shared, mutable world. Everything else reads and writes this.
import { DAY_LEN } from './config.js';
import { smoothstep } from './util.js';

export const S = {
  W: 0, H: 0, zoom: 1, dpr: 1,     // world size (in world units) and view scale
  now: 0, boil: 0, clock: 0,       // real seconds, line-boil frame, in-game seconds
  critters: [], houses: [], trees: [], flowers: [], apples: [], arts: [], tufts: [], flies: [],
  pond: null, stream: null,        // nature: a town has a pond, a stream, or both
  bridge: null,                    // over the stream, once the critters build one
  mayor: null,                     // the seed of the critter who is mayor (chosen when the town is first shared)
  nameId: null, silly: null,       // the town's name, as its number in data/townNames.js, and the silly name on the sign if the prankster has been at it
  name: 'Critterville',            // ...and those two looked up: the real name,
  townName: 'Critterville',        // and what the corner says
  plays: [],                       // playbills of plays that have been put on: {title, day, cast, twist, ending}
  flour: 0, honeyJar: 0, larder: 0, soupDay: 0, jack: null, rabbit: null,   // see activities/chain.js
  kettleDay: 0, teaHerb: null, pouring: null,   // the kettle: the day it was last filled, what herb went in, who has it (activities/tea.js)
  mill: null, burrow: null, squirrel: null,   // see activities/more.js
  well: null, hive: null, patch: null, veg: [], brambles: [], acorns: [], nest: null, doodles: [], sprigs: [],   // see activities/meadow.js
  shrooms: [], puddles: [],        // mushrooms, toadstools and puddles: what the rain leaves (activities/wild.js)
  songs: [], songId: 0, band: null, // the town's tunes, and whoever is playing right now (activities/music.js)
  sound: true,                     // may the critters' instruments be heard?
  news: [], newsId: 0,             // what there is to talk about (talk.js)
  mail: [],                        // postcards on their way: {from, to, line, due}
  lights: null,                         // string lights and globes, up for a few days (events/lights.js)
  lostHat: null, picnic: null, rumour: null,   // (events/ and activities/errands.js)
  away: [],                        // critters off on an adventure: {who, place, back} (events/journeys.js)
  theatre: null,                   // a stage, while there's a play on (events/theatre.js)
  cairns: [],                      // piles of stones by the water: {x, y, seed, n}
  monument: null,                  // the big thing everyone builds together: {form: 'circle' | 'giant', progress}
  hammocks: [],                    // strung between pairs of trees: {a, b: tree indexes, progress, user}
  tank: null,                      // fish tank: {progress, fish: [{id, from, seed}]}
  journal: { fish: {}, sky: {}, diary: [] },   // see journal.js
  fire: null, pool: null, swing: null, ball: null,   // made by the critters; null until someone starts on them
  obs: [],                         // ellipses critters walk around
  // Rare events (src/events/) and what they leave behind:
  recent: null,                         // the last event: {id, kind, clock}
  event: null, nextEvent: 0, wind: 0,   // what's happening now, when the next one is due, how hard it's blowing (-1..1)
  stones: [], rings: [], ducks: null,   // fallen stars, mushroom rings, the duck family
  visitor: null, lastCart: null,        // a traveller with a cart, in town for a few days (events/cart.js)
  shots: [],                            // apples in the air (thrown at the ball on the roof)
  extraBalls: [], ballsUntil: 0, ballGames: [],   // spare balls, and games in progress (activities/ballgames.js)
  games: [],                            // games the town has invented: {name, kind, by, day, rule}
  puffs: [],                            // dust, chips, confetti (puffs.js)
  floaters: [],                         // balloons that have got away
  viewing: null,                   // a painting you tapped, shown large: {art, until}
  sign: null,                      // a note floating over something you tapped: {x, y, text, until}
  music: false,                    // is the radio on?
  cap: 8,                          // how many critters live here once everyone has moved in
};

/** Has this thing been planned *and* finished? (Buildables carry a 0..1 progress.) */
export const built = o => !!o && o.progress >= 1;

export const phase = () => (S.clock % DAY_LEN) / DAY_LEN;      // 0 = dawn
export const dayNum = () => Math.floor(S.clock / DAY_LEN) + 1;
export const isNight = () => { const p = phase(); return p >= 0.72 && p < 0.96; };
export const isEvening = () => { const p = phase(); return p >= 0.6 && p < 0.72; };
export const nightAmt = () => { const p = phase(); return smoothstep(0.66, 0.74, p) * (1 - smoothstep(0.93, 1, p)); };
