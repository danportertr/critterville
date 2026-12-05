// Town names: 100 beginnings x 50 endings = 5,000 of them, every one made of
// two harmless words. A new town picks from 25 drawn at random. The server
// (server/towns.mjs) uses this same list to check that a shared town's name
// is one of ours, so nobody can put a name of their own on the towns page.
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
export const NAME_COUNT = FIRST.length * LAST.length;
/** The n-th name, 0 <= n < NAME_COUNT. */
export const townName = n => FIRST[Math.floor(n / LAST.length) % FIRST.length] + LAST[n % LAST.length];
/** `count` different names, drawn at random. */
export function someNames(count = 25) {
  const picked = new Set();
  while (picked.size < count) picked.add(Math.floor(Math.random() * NAME_COUNT));
  return [...picked].map(townName);
}
/** Is this one of the 5,000? */
export function isTownName(name) {
  if (typeof name !== 'string') return false;
  for (const f of FIRST) if (name.startsWith(f) && LAST.includes(name.slice(f.length))) return true;
  return false;
}
