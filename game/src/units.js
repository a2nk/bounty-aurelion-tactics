export const HEROES = {
  kael: { name: 'Kael Veyr', title: 'Ember Knight', class: 'knight', color: '#f0a35f', hp: 34, move: 4, range: 1, damage: 8, initiative: 9, energy: 3, abilities: ['solarArc','cinderRush'], lore: 'The last blade of the Sunward Oath.' },
  vesper: { name: 'Vesper Thorne', title: 'Thorn Ranger', class: 'ranger', color: '#a8cf83', hp: 27, move: 4, range: 4, damage: 6, initiative: 12, energy: 4, abilities: ['briarPin','glassline'], lore: 'A pathfinder who hears roots remember.' },
  nereid: { name: 'Neris Vale', title: 'Tidecaller', class: 'tidecaller', color: '#72c7d8', hp: 28, move: 4, range: 3, damage: 6, initiative: 11, energy: 4, abilities: ['undertow','risingBreak'], lore: 'She borrows the sea’s oldest names.' },
  brann: { name: 'Brann Oathstone', title: 'Stone Warden', class: 'warden', color: '#b7b9cc', hp: 40, move: 3, range: 1, damage: 6, initiative: 6, energy: 3, abilities: ['bastion','stonewake'], lore: 'A wall that learned to walk.' },
  solenne: { name: 'Solenne Ardent', title: 'Dawn Cleric', class: 'cleric', color: '#f0d68e', hp: 29, move: 3, range: 3, damage: 5, initiative: 8, energy: 5, abilities: ['mendingLight','dawnbrand'], lore: 'She keeps a sunrise for the drowned.' },
};

export const FOES = {
  hollow: { name: 'Hollow Guard', title: 'Court shield', class: 'guard', color: '#c27b68', hp: 22, move: 3, range: 1, damage: 5, initiative: 7, energy: 1, abilities: ['shardLunge'] },
  archer: { name: 'Gloam Archer', title: 'Court bow', class: 'archer', color: '#bd8b75', hp: 17, move: 3, range: 4, damage: 5, initiative: 10, energy: 2, abilities: ['soulArrow'] },
  leech: { name: 'Brine Leech', title: 'Tide parasite', class: 'leech', color: '#8d9f75', hp: 19, move: 3, range: 1, damage: 4, initiative: 8, energy: 1, abilities: ['drinkDeep'] },
  wraith: { name: 'Drowned Wraith', title: 'Veil stalker', class: 'wraith', color: '#a28bb9', hp: 20, move: 4, range: 2, damage: 6, initiative: 13, energy: 2, abilities: ['veilRush'] },
  captain: { name: 'Hollow Captain', title: 'Court vanguard', class: 'captain', color: '#d38b65', hp: 35, move: 3, range: 1, damage: 7, initiative: 7, energy: 2, abilities: ['shardLunge','warCry'] },
  regent: { name: 'Regent Varkesh', title: 'The Crownless', class: 'regent', color: '#e3bd67', hp: 68, move: 3, range: 2, damage: 9, initiative: 9, energy: 4, abilities: ['crownOfDusk','blackTide'] },
};

export function createUnit(key, x, y, team) {
  const definition = (team === 'hero' ? HEROES : FOES)[key];
  return {
    id: `${key}-${x}-${y}`, key, team, x, y, hp: definition.hp, maxHp: definition.hp,
    move: definition.move, range: definition.range, damage: definition.damage,
    initiative: definition.initiative, energy: definition.energy, maxEnergy: definition.energy,
    ap: team === 'hero' ? 2 : 2, moved: false, acted: false, alive: true,
    cooldowns: {}, statuses: {}, facing: team === 'hero' ? 1 : -1,
  };
}

export function definitionOf(unit) {
  return (unit.team === 'hero' ? HEROES : FOES)[unit.key];
}

export function statusNames(unit) {
  return Object.keys(unit.statuses).filter((name) => unit.statuses[name] > 0);
}
