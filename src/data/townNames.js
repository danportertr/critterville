// Town names: 100 beginnings x 50 endings = 5,000 of them, every one made of
// two harmless words. A new town picks from 25 drawn at random.
//
// A town never stores its name as text, only its number in this list (and,
// if the prankster has repainted the sign, the number of the silly name).
// Every name anybody sees is looked up here, on their own copy of the game
// or on the server (server/towns.mjs uses this same file), so there is no
// way to share a town with a name of your own invention.
const FIRST = [
  'Mossy', 'Bramble', 'Clover', 'Willow', 'Pebble', 'Acorn', 'Honey', 'Maple', 'Fern', 'Thistle',
  'Juniper', 'Hazel', 'Poppy', 'Daisy', 'Bluebell', 'Butter', 'Apple', 'Plum', 'Cherry', 'Peach',
  'Berry', 'Nettle', 'Sorrel', 'Tansy', 'Mallow', 'Heather', 'Rowan', 'Alder', 'Aspen', 'Birch',
  'Cedar', 'Elder', 'Holly', 'Ivy', 'Linden', 'Myrtle', 'Olive', 'Pine', 'Sage', 'Thyme',
  'Basil', 'Mint', 'Pepper', 'Ginger', 'Nutmeg', 'Cocoa', 'Toffee', 'Biscuit', 'Crumpet', 'Muffin',
  'Pudding', 'Custard', 'Marmalade', 'Pickle', 'Noodle', 'Dumpling', 'Turnip', 'Parsnip', 'Radish', 'Pumpkin',
  'Mushroom', 'Toadstool', 'Puddle', 'Drizzle', 'Misty', 'Breezy', 'Sunny', 'Dewy', 'Frosty', 'Snowy',
  'Starry', 'Moonlit', 'Cloudy', 'Rainy', 'Windy', 'Dusty', 'Sandy', 'Rocky', 'Grassy', 'Leafy',
  'Twiggy', 'Feather', 'Button', 'Thimble', 'Ribbon', 'Tuppence', 'Wobble', 'Tumble', 'Bumble', 'Fumble',
  'Snuggle', 'Waddle', 'Wiggle', 'Giggle', 'Doodle', 'Scribble', 'Squiggle', 'Bobbin', 'Lantern', 'Kettle',
];
// Endings starting with a space are a word of their own ("Mossy Hollow"); the rest join on ("Mossyville").
const LAST = [
  'ville', 'ton', 'wick', 'ford', 'field', 'dale', 'brook', 'bury', 'stead', 'haven',
  ' Hollow', ' Meadow', ' Glen', ' Marsh', ' Wood', ' Mere', ' Moor', ' Cove', ' Nook', ' Burrow',
  ' Patch', ' Corner', ' Crossing', ' Bridge', ' Hill', ' Valley', ' Green', ' Garden', ' Grove', ' Thicket',
  ' Pond', ' Springs', ' Falls', ' Landing', ' Rest', ' Row', ' Lane', ' Way', ' Gate', ' Mill',
  ' Well', ' Den', ' Nest', ' Perch', ' Roost', ' Hideaway', ' Wallow', ' Orchard', ' Common', ' Heath',
];
// What the prankster paints over the town's sign (%s is the real name).
const SILLY = ['Goofyville', 'Sillytown', 'Wobbleton', 'Bananaville', 'Stinkytown', 'Pranksville', 'Bottomsville', '%s?', 'Not %s', 'Mooseville'];
export const NAME_COUNT = FIRST.length * LAST.length, SILLY_COUNT = SILLY.length;
/** Is this a town's number (0 <= n < NAME_COUNT)? */
export const isNameId = n => Number.isInteger(n) && n >= 0 && n < NAME_COUNT;
/** The name with that number. A town with no number is one from before names were chosen: those are all Critterville. */
export const townName = n => isNameId(n) ? FIRST[Math.floor(n / LAST.length)] + LAST[n % LAST.length] : 'Critterville';
/** What the sign says: the town's name, unless the prankster has painted silly name number `sign` over it. */
export const signText = (n, sign) => Number.isInteger(sign) && sign >= 0 && sign < SILLY.length ? SILLY[sign].replace('%s', townName(n)) : townName(n);
/** `count` different town numbers, drawn at random. */
export function someNameIds(count = 25) {
  const picked = new Set();
  while (picked.size < count) picked.add(Math.floor(Math.random() * NAME_COUNT));
  return [...picked];
}
/** The number of a name written out in full (saves from a few early builds kept the text), or null. */
export function nameIdOf(name) {
  if (typeof name !== 'string') return null;
  for (let f = 0; f < FIRST.length; f++) if (name.startsWith(FIRST[f])) { const l = LAST.indexOf(name.slice(FIRST[f].length)); if (l >= 0) return f * LAST.length + l; }
  return null;
}
