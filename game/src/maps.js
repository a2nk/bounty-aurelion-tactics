export const MAPS = [
  {
    name: 'The Bell Beneath', kicker: 'MISSION I · LOW TIDE', stamp: 'LOW TIDE · 06:18',
    objective: 'Rouse the drowned bells', description: 'Claim both Tide Shrines, then break the Hollow captain’s line.',
    type: 'shrines', shrineGoal: 2, cols: 10, rows: 8,
    terrain: [
      '..........', '..f...^...', '.f...r....', '...~..s...', '~~.=.f....', '...~...r..', '....s.....', '..........',
    ],
    heroes: [['kael',1,3],['vesper',1,5],['nereid',2,2],['brann',2,6],['solenne',0,4]],
    enemies: [['hollow',7,2],['hollow',8,5],['archer',7,6],['leech',5,1],['leech',6,7],['captain',8,3]],
    objectiveTiles: [[6,3],[4,6]], enemyReserve: 0,
  },
  {
    name: 'The Lantern Causeway', kicker: 'MISSION II · RISING TIDE', stamp: 'HIGH TIDE · 17:42',
    objective: 'Escort the relic to the sea gate', description: 'Guide any oathbound hero to the far gate and hold until the tide-turn (round 4).',
    type: 'escort', shrineGoal: 0, cols: 10, rows: 8,
    terrain: [
      '...f......', '..f....^..', '~~~~=~~~~~', '....r.....', '..~..s....', '....=..f..', '~~~~=~~~~~', '......f...',
    ],
    heroes: [['kael',1,3],['vesper',2,5],['nereid',1,2],['brann',2,6],['solenne',0,4]],
    enemies: [['hollow',5,1],['archer',6,3],['leech',5,6],['hollow',7,5],['wraith',7,2],['captain',8,4]],
    objectiveTiles: [[9,4]], enemyReserve: 1,
  },
  {
    name: 'The Crownless Throne', kicker: 'MISSION III · EBB OF ASH', stamp: 'DEEP EBB · 23:09',
    objective: 'End the Hollow Court', description: 'Defeat Regent Varkesh. His crown feeds on every nearby shadow.',
    type: 'boss', shrineGoal: 0, cols: 10, rows: 8,
    terrain: [
      '..f....f..', '...^......', '.r..!..r..', '....s.....', '~~~~=~~~~~', '..f...!...', '...r......', '.f.......f',
    ],
    heroes: [['kael',1,3],['vesper',1,5],['nereid',2,2],['brann',2,6],['solenne',0,4]],
    enemies: [['hollow',6,1],['archer',7,6],['wraith',6,2],['leech',6,6],['captain',8,2],['regent',8,4]],
    objectiveTiles: [[4,3]], enemyReserve: 0,
  },
];

export const TERRAIN = {
  '.': { name: 'Tidal stone', color: '#304251', cost: 1, hit: 0, note: 'Firm footing.' },
  '~': { name: 'Shallow water', color: '#1b596b', cost: 2, hit: 0, note: 'Costs 2 move; Tidecaller glides through.' },
  'f': { name: 'Saltwood', color: '#315544', cost: 1, hit: -20, note: 'Cover: ranged attacks lose 20% accuracy.' },
  '^': { name: 'High ground', color: '#8a7952', cost: 1, hit: 10, note: '+1 range and 10% hit from above.' },
  'r': { name: 'Drowned ruin', color: '#4d5260', cost: 1, hit: 0, note: 'Recover 1 energy when an oathbound ends here.' },
  's': { name: 'Tide Shrine', color: '#8c753c', cost: 1, hit: 0, note: 'Shrine: heal 2 and bank a captured seal.' },
  '!': { name: 'Ember vent', color: '#8c4334', cost: 1, hit: 0, note: 'Ember vents scorch at the start of your turn.' },
  '=': { name: 'Causeway', color: '#777064', cost: 1, hit: 0, note: 'A raised bridge over deep water.' },
};

export function tileAt(map, x, y) {
  return map.terrain[y]?.[x] ?? '#';
}

export function terrainAt(map, x, y) {
  return TERRAIN[tileAt(map, x, y)] ?? TERRAIN['.'];
}
