import { MAPS } from './maps.js';
import { createGame, addLog, startMission, selectedUnit, livingUnits, checkVictory, applyDamage } from './state.js';
import { abilityByKey, attackRange, castAbility } from './abilities.js';
import { createRenderer } from './render.js';
import { createUI } from './ui.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { definitionOf } from './units.js';
import { reachableTiles } from './state.js';
import { enemyTurn } from './ai.js';

const canvas=document.getElementById('battlefield');
const state=createGame();
const renderer=createRenderer(canvas);
const audio=createAudio();
let ui,input;

const actions={
  random:()=>Math.random(),
  audio:(name)=>audio.play(name),
  refresh:()=>{ui?.update(state);},
  art:(key)=>input?.chooseArt(key),
  action:(name)=>handleAction(name),
};
ui=createUI(actions);
input=createInput(canvas,state,actions);

function handleAction(name) {
  if(name==='end-turn') {
    if(state.screen==='victory') {nextMission();return;}
    if(state.screen==='defeat') {restartMission();return;}
    if(state.phase==='hero'&&state.screen==='battle')void enemyTurn(state,actions.refresh,actions.audio);
  } else if(name==='restart') restartMission();
  else if(name==='next-mission') nextMission();
  else if(name==='help') {state.helpOpen=!state.helpOpen;state.screen=state.helpOpen?'paused':'battle';}
  else if(name==='close-overlay') {state.helpOpen=false;state.screen='battle';}
  else if(name==='mute') {state.muted=!state.muted;audio.setMuted(state.muted);if(!state.muted)audio.start();}
  actions.refresh();
}

function restartMission() {
  startMission(state,state.mission);
  activateDefaultSelection();
  actions.refresh();
}

function nextMission() {
  if(state.mission<MAPS.length-1) {
    startMission(state,state.mission+1);
    activateDefaultSelection();
  } else {
    startMission(state,0);
    addLog(state,'A new oath begins across the Sunken Crown.','good');
    activateDefaultSelection();
  }
  actions.refresh();audio.play('turn');
}

function activateDefaultSelection() {
  const hero=state.units.find((unit)=>unit.alive&&unit.team==='hero');
  if(!hero)return;
  state.selectedId=hero.id;
  state.moveTiles=reachableTiles(state,hero,hero.move);
  state.attackTiles=attackRange(state,hero);
}

function stageShot(name) {
  if(name==='boss'||name==='victory')startMission(state,2);
  else startMission(state,0);
  if(name==='cover') {
    const ranger=state.units.find((unit)=>unit.key==='vesper');
    ranger.x=4;ranger.y=3;
    state.selectedId=ranger.id;state.cursor={x:8,y:3};state.hover={x:8,y:3};
    state.moveTiles=reachableTiles(state,ranger,ranger.move);
    state.actionMode='glassline';state.attackTiles=attackRange(state,ranger,abilityByKey('glassline'));
    addLog(state,'Vesper sets a Glassline on the captain. Saltwood takes aim from her.','good');
  } else if(name==='combo') {
    const tidecaller=state.units.find((unit)=>unit.key==='nereid');
    const knight=state.units.find((unit)=>unit.key==='kael');
    const captain=state.units.find((unit)=>unit.key==='captain');
    tidecaller.x=6;tidecaller.y=3;knight.x=7;knight.y=4;
    castAbility(state,tidecaller,captain,abilityByKey('undertow'),()=>0);
    state.selectedId=knight.id;state.hover={x:captain.x,y:captain.y};state.cursor={...state.hover};
    castAbility(state,knight,captain,abilityByKey('solarArc'),()=>0);
    state.selectedId=knight.id;state.actionMode=null;state.attackTiles=attackRange(state,knight);
    state.moveTiles=reachableTiles(state,knight,knight.move);
    state.hover={x:captain.x,y:captain.y};
    addLog(state,'Steam scalds the captain: Wet meets Ember.','good');
  } else if(name==='boss') {
    const cleric=state.units.find((unit)=>unit.key==='solenne');
    const boss=state.units.find((unit)=>unit.key==='regent');
    cleric.x=7;cleric.y=4;boss.hp=48;boss.statuses.mark=2;
    state.selectedId=cleric.id;state.hover={x:boss.x,y:boss.y};state.cursor={...state.hover};
    state.actionMode='dawnbrand';state.attackTiles=attackRange(state,cleric,abilityByKey('dawnbrand'));
    state.moveTiles=reachableTiles(state,cleric,cleric.move);
    addLog(state,'The Crownless Regent draws on the drowned throne.','warning');
  } else if(name==='victory') {
    const boss=state.units.find((unit)=>unit.key==='regent');
    const cleric=state.units.find((unit)=>unit.key==='solenne');
    cleric.x=7;cleric.y=4;boss.hp=4;boss.statuses.mark=2;
    castAbility(state,cleric,boss,abilityByKey('dawnbrand'),()=>0);
    if(state.screen!=='victory') {applyDamage(state,boss,boss.hp,'the final Dawnbrand');checkVictory(state);}
    state.selectedId=cleric.id;state.attackTiles=[];state.moveTiles=[];
    addLog(state,'The Sunken Crown is reclaimed.','good');
  }
  ui.update(state);
}

const shot=new URLSearchParams(location.search).get('shot');
if(shot) {
  state.screenshotMode=true;
  stageShot(shot);
}
else {
  activateDefaultSelection();
  ui.update(state);
}

let last=performance.now();
function frame(now) {
  const dt=Math.min(.06,(now-last)/1000);last=now;
  for(const floater of state.floaters)floater.life=Math.max(0,floater.life-dt*.72);
  state.floaters=state.floaters.filter((floater)=>floater.life>0);
  state.shake=Math.max(0,state.shake-dt*7);
  renderer.draw(state,now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if(shot) {
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    ui.update(state);
    window.__shotReady=true;
  }));
}

window.addEventListener('keydown',(event)=>{
  if(event.key===' ')audio.start();
},{once:true});
