import { MAPS, tileAt } from './maps.js';
import { createUnit, definitionOf } from './units.js';

export function createGame() {
  const state = {
    mission: 0, map: null, units: [], round: 1, phase: 'hero', screen: 'battle',
    selectedId: null, cursor: {x: 4, y: 3}, hover: null, actionMode: null,
    moveTiles: [], attackTiles: [], previewPath: [], undoMove: null, targetPreview: null,
    log: [], floaters: [], particles: [], shake: 0, animation: null, turnBanner: null,
    captured: [], escortReached: false, escortHold: 0, relicHp: 3, enemyReserve: 0,
    helpOpen: false, muted: true, combatSerial: 0, missionWon: false,
  };
  startMission(state, 0);
  return state;
}

export function startMission(state, index) {
  const map = MAPS[index];
  state.mission = index;
  state.map = map;
  state.units = [
    ...map.heroes.map(([key,x,y]) => createUnit(key,x,y,'hero')),
    ...map.enemies.map(([key,x,y]) => createUnit(key,x,y,'enemy')),
  ];
  state.round = 1; state.phase = 'hero'; state.screen = 'battle';
  state.selectedId = state.units.find((unit) => unit.team === 'hero')?.id ?? null;
  state.cursor = {x: map.objectiveTiles[0]?.[0] ?? 4, y: map.objectiveTiles[0]?.[1] ?? 3};
  state.actionMode = null; state.moveTiles = []; state.attackTiles = []; state.previewPath = [];
  state.undoMove = null; state.targetPreview = null; state.captured = []; state.escortReached = false;
  state.escortHold = 0; state.relicHp = 3; state.enemyReserve = map.enemyReserve;
  state.helpOpen = false; state.missionWon = false; state.log = [];
  state.floaters = []; state.particles = []; state.shake = 0; state.animation = null;
  state.turnBanner = {text:'THE OATHBOUND RISE', until: performance.now()+1600};
  state.units.filter((unit) => unit.team === 'hero').forEach((unit) => { unit.ap = 2; unit.moved = false; unit.acted = false; });
  addLog(state, 'The tide is low. Choose your first oathbound move.');
  return state;
}

export function addLog(state, message, tone = 'normal') {
  state.log.unshift({message, tone, serial: ++state.combatSerial});
  state.log = state.log.slice(0, 7);
}

export function selectedUnit(state) {
  return state.units.find((unit) => unit.id === state.selectedId && unit.alive) ?? null;
}

export function livingUnits(state, team = null) {
  return state.units.filter((unit) => unit.alive && (team === null || unit.team === team));
}

export function unitAt(state, x, y) {
  return state.units.find((unit) => unit.alive && unit.x === x && unit.y === y) ?? null;
}

export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function walkable(state, x, y, mover) {
  if (x < 0 || y < 0 || x >= state.map.cols || y >= state.map.rows || tileAt(state.map,x,y) === '#') return false;
  const occupant = unitAt(state,x,y);
  return !occupant || occupant.id === mover.id;
}

export function findPath(state, mover, tx, ty, maxCost = Infinity) {
  const frontier = [{x:mover.x,y:mover.y,cost:0,path:[]}];
  const best = new Map([[`${mover.x},${mover.y}`,0]]);
  while (frontier.length) {
    frontier.sort((a,b) => a.cost-b.cost);
    const node = frontier.shift();
    if (node.x === tx && node.y === ty) return node.path;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x=node.x+dx,y=node.y+dy;
      if (!walkable(state,x,y,mover)) continue;
      const terrain=tileAt(state.map,x,y);
      const cost = node.cost + (terrain === '~' && mover.key !== 'nereid' ? 2 : 1);
      const key=`${x},${y}`;
      if (cost > maxCost || cost >= (best.get(key) ?? Infinity)) continue;
      best.set(key,cost); frontier.push({x,y,cost,path:[...node.path,{x,y}]});
    }
  }
  return null;
}

export function reachableTiles(state, mover, maxCost = mover.move) {
  const tiles=[];
  for(let y=0;y<state.map.rows;y++) for(let x=0;x<state.map.cols;x++) {
    if ((x===mover.x&&y===mover.y)||!walkable(state,x,y,mover)) continue;
    const path=findPath(state,mover,x,y,maxCost);
    if(path) tiles.push({x,y,path,cost:path.reduce((n,step)=>n+(tileAt(state.map,step.x,step.y)==='~'&&mover.key!=='nereid'?2:1),0)});
  }
  return tiles;
}

export function beginHeroRound(state) {
  state.phase='hero';
  state.round += 1;
  state.turnBanner={text:`TIDE CYCLE ${String(state.round).padStart(2,'0')}`,until:performance.now()+1200};
  for(const unit of livingUnits(state,'hero')) {
    unit.ap=2; unit.moved=false; unit.acted=false;
    for(const key of Object.keys(unit.cooldowns)) if(unit.cooldowns[key]>0) unit.cooldowns[key]-=1;
    if(unit.statuses.burn>0) applyDamage(state,unit,2,'ember scorch');
    if(unit.statuses.burn>0) unit.statuses.burn-=1;
    if(unit.statuses.root>0) unit.statuses.root-=1;
    if(tileAt(state.map,unit.x,unit.y)==='!') applyDamage(state,unit,2,'ember vent');
    if(tileAt(state.map,unit.x,unit.y)==='r') unit.energy=Math.min(unit.maxEnergy,unit.energy+1);
    if(tileAt(state.map,unit.x,unit.y)==='s') {
      unit.hp=Math.min(unit.maxHp,unit.hp+2); unit.energy=Math.min(unit.maxEnergy,unit.energy+1);
      if(!state.captured.some(([x,y])=>x===unit.x&&y===unit.y)) state.captured.push([unit.x,unit.y]);
      addLog(state,`${definitionOf(unit).name} attunes a Tide Shrine.`, 'good');
    }
  }
  checkVictory(state);
}

export function applyDamage(state, target, amount, reason = 'strike') {
  if(!target.alive) return 0;
  let remaining=Math.max(0,Math.round(amount));
  const shield=target.statuses.shield ?? 0;
  if(shield>0) {
    const absorbed=Math.min(shield,remaining);
    target.statuses.shield-=absorbed; remaining-=absorbed;
  }
  target.hp=Math.max(0,target.hp-remaining);
  state.floaters.push({x:target.x,y:target.y,text:remaining===0?'BLOCK':`−${remaining}`,color:remaining===0?'#b9d1e4':target.team==='enemy'?'#ffbf83':'#ff8b79',life:1});
  if(target.hp===0) {
    target.alive=false;
    addLog(state,`${definitionOf(target).name} falls to ${reason}.`, target.team==='enemy'?'good':'danger');
    state.shake=Math.max(state.shake,5);
  }
  return remaining;
}

export function checkVictory(state) {
  if(state.screen!=='battle') return;
  if(!livingUnits(state,'hero').length || state.relicHp<=0) {
    state.screen='defeat'; state.turnBanner={text:'THE TIDE TAKES ALL',until:performance.now()+3000};
    return;
  }
  const enemies=livingUnits(state,'enemy');
  if(state.map.type==='shrines' && state.captured.length>=state.map.shrineGoal && !enemies.some((u)=>u.key==='captain')) {
    state.screen='victory';
  } else if(state.map.type==='escort' && state.escortReached && state.escortHold>=4) {
    state.screen='victory';
  } else if(state.map.type==='boss' && !enemies.some((u)=>u.key==='regent')) {
    state.screen='victory';
  }
  if(state.screen==='victory') {
    state.missionWon=true;
    state.turnBanner={text:'AN OATH REMEMBERED',until:performance.now()+3000};
    addLog(state,`${state.map.name} is reclaimed.`, 'good');
  }
}
