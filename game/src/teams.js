// teams.js — the 8 original clubs of the Windward Derby league.
// Each club has a short name for the scoreboard, kit colours, and a one-line
// identity shown on the title screen.
export const CLUBS = [
  { id: 'ember', name: 'Ember Foxes', short: 'EMBER', color: '#ff7a1a', trim: '#ffd166', dark: '#7c2d12', line: 'Cunning wingers who hunt in packs.' },
  { id: 'ice', name: 'Ice Herons', short: 'ICE', color: '#38bdf8', trim: '#e0f2fe', dark: '#0c4a6e', line: 'Patient passers who freeze the game, then strike.' },
  { id: 'gulls', name: 'Storm Gulls', short: 'GULLS', color: '#facc15', trim: '#fef08a', dark: '#713f12', line: 'Long-ball merchants who ride the gale.' },
  { id: 'badgers', name: 'Brass Badgers', short: 'BADGERS', color: '#a16207', trim: '#fde68a', dark: '#451a03', line: 'Hard tacklers who never stop pressing.' },
  { id: 'vipers', name: 'Velvet Vipers', short: 'VIPERS', color: '#a855f7', trim: '#e9d5ff', dark: '#3b0764', line: 'Silky dribblers who slip through gaps.' },
  { id: 'kites', name: 'Copper Kites', short: 'KITES', color: '#f97316', trim: '#fed7aa', dark: '#431407', line: 'High press, high line, high drama.' },
  { id: 'wolves', name: 'Ash Wolves', short: 'WOLVES', color: '#94a3b8', trim: '#f1f5f9', dark: '#1e293b', line: 'A pack that defends as one and counters fast.' },
  { id: 'turtles', name: 'Tide Turtles', short: 'TURTLES', color: '#2dd4bf', trim: '#ccfbf1', dark: '#134e4a', line: 'Slow build, sudden tide — impossible to break down.' },
];

export function clubById(id) {
  return CLUBS.find((c) => c.id === id) ?? CLUBS[0];
}

// Player names, one per outfield role, for the scorer feed.
export const FIRST_NAMES = ['R.', 'K.', 'T.', 'M.', 'J.', 'D.', 'S.', 'A.', 'L.', 'P.'];
export const LAST_NAMES = ['Ash', 'Briar', 'Cole', 'Dune', 'Ember', 'Frost', 'Gale', 'Hale', 'Ivers', 'Jett', 'Kestrel', 'Lark', 'Marsh', 'North', 'Onyx', 'Pike', 'Quill', 'Rowan', 'Slade', 'Thorne'];

export function playerName(rng, used) {
  let name = '';
  do {
    name = `${FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]}`;
  } while (used.has(name));
  used.add(name);
  return name;
}
