import { BOARD } from './render.js';
import { abilitiesFor, basicAttack, castAbility, availableTargets, abilityByKey, attackRange } from './abilities.js';
import { tileAt } from './maps.js';
import { definitionOf } from './units.js';
import { addLog, applyDamage, checkVictory, reachableTiles, selectedUnit, unitAt } from './state.js';

export function createInput(canvas,state,actions) {
  const position=(event)=>{
    const rect=canvas.getBoundingClientRect();
    const px=(event.clientX-rect.left)*canvas.width/rect.width;
    const py=(event.clientY-rect.top)*canvas.height/rect.height;
    return {x:Math.floor((px-BOARD.x)/BOARD.tile),y:Math.floor((py-BOARD.y)/BOARD.tile)};
  };
  canvas.addEventListener('pointermove',(event)=>{
    const point=position(event);
    state.hover=inside(state,point)?point:null;
    state.cursor=state.hover??state.cursor;
    const actor=selectedUnit(state);
    if(actor&&state.hover&&state.moveTiles.length) {
      const tile=state.moveTiles.find((item)=>item.x===state.hover.x&&item.y===state.hover.y);
      state.previewPath=tile?.path??[];
    } else state.previewPath=[];
    actions.refresh();
  });
  canvas.addEventListener('pointerleave',()=>{state.hover=null;state.previewPath=[];actions.refresh();});
  canvas.addEventListener('click',(event)=>{
    if(state.phase!=='hero'||state.screen!=='battle'||state.helpOpen)return;
    const point=position(event);if(!inside(state,point))return;
    state.cursor=point;
    handleTile(state,point,actions);
  });
  canvas.addEventListener('contextmenu',(event)=>{event.preventDefault();cancel(state,actions);});
  window.addEventListener('keydown',(event)=>{
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(event.key))event.preventDefault();
    const key=event.key.toLowerCase();
    if(key==='escape'){if(state.helpOpen||state.screen==='paused')actions.action('close-overlay');else cancel(state,actions);return;}
    if(key==='h'||key==='?'){actions.action('help');return;}
    if(key===' '||key==='enter'){if(state.screen==='battle')actions.action('end-turn');return;}
    if(key==='u'){undoMove(state,actions);return;}
    if(key==='r'&&(state.screen==='defeat'||state.screen==='victory')){actions.action('restart');return;}
    if(key>='1'&&key<='3'){const unit=selectedUnit(state);const ability=unit&&[...abilitiesFor(unit)][Number(key)-1];if(ability)chooseArt(state,ability.key,actions);return;}
    if(key==='q'){if(selectedUnit(state))chooseArt(state,'basic',actions);return;}
    const move={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]}[key];
    if(move){state.cursor.x=(state.cursor.x+move[0]+state.map.cols)%state.map.cols;state.cursor.y=(state.cursor.y+move[1]+state.map.rows)%state.map.rows;state.hover={...state.cursor};state.previewPath=[];actions.refresh();}
  });
  return {chooseArt:(key)=>chooseArt(state,key,actions),undo:()=>undoMove(state,actions),cancel:()=>cancel(state,actions)};
}

function handleTile(state,point,actions) {
  const actor=selectedUnit(state),occupant=unitAt(state,point.x,point.y);
  if(state.actionMode&&state.actionMode!=='attack') {
    const ability=abilityByKey(state.actionMode);
    if(occupant&&ability) {
      if(castAbility(state,actor,occupant,ability,actions.random)) {actions.audio('cast');afterAction(state,actions);}
      else {addLog(state,'That Oath Art cannot reach or affect this target.','warning');actions.refresh();}
    } else actions.refresh();
    return;
  }
  if(state.actionMode==='attack') {
    if(occupant?.team==='enemy'&&basicAttack(state,actor,occupant,actions.random)){actions.audio('strike');afterAction(state,actions);}
    else if(occupant?.team==='hero')selectHero(state,occupant,actions);
    return;
  }
  if(occupant?.team==='hero'){selectHero(state,occupant,actions);return;}
  if(occupant?.team==='enemy') {
    if(actor&&actor.ap>0&&basicAttack(state,actor,occupant,actions.random)){actions.audio('strike');afterAction(state,actions);}
    else {state.actionMode='attack';state.attackTiles=[{x:occupant.x,y:occupant.y}];actions.refresh();}
    return;
  }
  if(actor) {
    const reachable=state.moveTiles.find((tile)=>tile.x===point.x&&tile.y===point.y);
    if(reachable)moveHero(state,actor,reachable,actions);
    else {state.cursor=point;actions.refresh();}
  }
}

function selectHero(state,unit,actions) {
  if(state.phase!=='hero'||!unit.alive)return;
  state.selectedId=unit.id;state.actionMode=null;state.attackTiles=[];state.previewPath=[];
  state.moveTiles=unit.ap>0&&unit.moved!==true?reachableTiles(state,unit,unit.move):[];
  state.attackTiles=unit.ap>0?attackRange(state,unit):[];
  state.cursor={x:unit.x,y:unit.y};
  actions.refresh();
}

function moveHero(state,unit,destination,actions) {
  if(unit.ap<1||unit.moved||unit.statuses.root>0)return;
  const from={x:unit.x,y:unit.y,ap:unit.ap,hp:unit.hp,energy:unit.energy,captured:state.captured.map((point)=>[...point])};
  unit.x=destination.x;unit.y=destination.y;unit.ap-=1;unit.moved=true;
  state.undoMove={unitId:unit.id,from,valid:true};state.animation={kind:'move',unitId:unit.id,until:performance.now()+360};
  state.actionMode=null;state.attackTiles=[];state.previewPath=[];state.moveTiles=[];
  if(tileAt(state.map,unit.x,unit.y)==='!') {
    applyDamage(state,unit,2,'an ember vent');
  }
  if(tileAt(state.map,unit.x,unit.y)==='r')unit.energy=Math.min(unit.maxEnergy,unit.energy+1);
  if(tileAt(state.map,unit.x,unit.y)==='s') {
    unit.hp=Math.min(unit.maxHp,unit.hp+2);unit.energy=Math.min(unit.maxEnergy,unit.energy+1);
    const key=`${unit.x},${unit.y}`;
    if(!state.captured.some(([x,y])=>`${x},${y}`===key)){state.captured.push([unit.x,unit.y]);addLog(state,`${definitionOf(unit).name} claims a Tide Shrine.`,'good');}
  }
  const onGate=state.map.objectiveTiles.some(([x,y])=>x===unit.x&&y===unit.y);
  if(state.map.type==='escort'&&onGate){state.escortReached=true;addLog(state,'The relic reaches the sea gate. Hold the causeway through the tide-turn.','good');}
  state.moveTiles=reachableTiles(state,unit,unit.move);
  state.undoMove={unitId:unit.id,from,valid:true};
  checkVictory(state);
  state.selectedId=unit.id;
  state.combatSerial++;
  actions.audio('move');actions.refresh();
}

function afterAction(state,actions) {
  state.undoMove=null;
  const actor=selectedUnit(state);
  if(actor)state.moveTiles=actor.ap>0&&!actor.moved?reachableTiles(state,actor,actor.move):[];
  if(state.screen==='victory'||state.screen==='defeat')state.moveTiles=[];
  actions.refresh();
}

function chooseArt(state,key,actions) {
  if(state.phase!=='hero'||state.screen!=='battle')return;
  const actor=selectedUnit(state);if(!actor)return;
  if(key==='basic')key='attack';
  state.actionMode=state.actionMode===key?null:key;
  const ability=abilityByKey(key);
  if(key==='attack')state.attackTiles=actor.ap>0?[...Array(state.map.rows)].flatMap((_,y)=>[...Array(state.map.cols)].map((__,x)=>({x,y})).filter(({x,y})=>Math.abs(x-actor.x)+Math.abs(y-actor.y)<=actor.range)): [];
  else if(ability)state.attackTiles=availableTargets(state,actor,ability).map(({x,y})=>({x,y}));
  else state.attackTiles=[];
  state.moveTiles=[];
  actions.refresh();
}

function undoMove(state,actions) {
  const move=state.undoMove,unit=move&&state.units.find((candidate)=>candidate.id===move.unitId);
  if(!move?.valid||!unit||unit.acted)return;
  unit.x=move.from.x;unit.y=move.from.y;unit.ap=move.from.ap;unit.hp=move.from.hp;unit.energy=move.from.energy;
  state.captured=move.from.captured.map((point)=>[...point]);unit.alive=true;unit.moved=false;
  state.undoMove=null;state.moveTiles=reachableTiles(state,unit,unit.move);state.attackTiles=[];state.actionMode=null;
  addLog(state,`${definitionOf(unit).name} reconsiders the move.`);actions.refresh();
}

function cancel(state,actions) {
  if(state.helpOpen||state.screen==='paused'){actions.action('close-overlay');return;}
  if(state.actionMode){state.actionMode=null;state.attackTiles=[];state.moveTiles=[];const actor=selectedUnit(state);if(actor&&actor.ap>0&&!actor.moved)state.moveTiles=reachableTiles(state,actor,actor.move);}
  else if(state.undoMove)undoMove(state,actions);
  else {state.screen='paused';}
  actions.refresh();
}

function inside(state,point) {
  return point.x>=0&&point.y>=0&&point.x<state.map.cols&&point.y<state.map.rows;
}
