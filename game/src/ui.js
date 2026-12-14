import { MAPS, TERRAIN, tileAt } from './maps.js';
import { abilitiesFor, ARTS, previewAttack } from './abilities.js';
import { definitionOf, HEROES, FOES, statusNames } from './units.js';
import { selectedUnit, livingUnits, unitAt } from './state.js';

const byId=(id)=>document.getElementById(id);
const ui={
  phase:byId('phase-label'),turn:byId('turn-label'),round:byId('round-label'),missionKicker:byId('mission-kicker'),
  missionTitle:byId('mission-title'),stamp:byId('map-stamp'),objectiveTitle:byId('objective-title'),
  objectiveCopy:byId('objective-copy'),progress:byId('objective-progress'),unitCard:byId('unit-card'),
  abilities:byId('ability-list'),combo:byId('combo-hint'),enemyCount:byId('enemy-count'),
  enemyList:byId('enemy-list'),preview:byId('combat-preview'),timeline:byId('initiative-track'),
  timelineCaption:byId('timeline-caption'),status:byId('footer-status'),log:byId('battle-log'),
  endTurn:byId('end-turn-button'),overlay:byId('overlay'),terrain:byId('terrain-legend'),
  mute:byId('mute-button'),screenReader:byId('screen-reader-status'),
};

const STATUS_LABELS={burn:'Burn',root:'Root',wet:'Wet',mark:'Marked',shield:'Shield',guard:'Guard'};

export function createUI(actions) {
  ui.terrain.innerHTML=Object.entries(TERRAIN).filter(([code])=>code!=='.').map(([code,terrain])=>
    `<span class="legend-item"><i class="legend-swatch" style="background:${terrain.color}"></i>${terrain.name}</span>`).join('');
  document.addEventListener('click',(event)=>{
    const button=event.target.closest('[data-action]');
    if(button) actions.action(button.dataset.action);
    const art=event.target.closest('[data-art]');
    if(art) actions.art(art.dataset.art);
  });
  byId('end-turn-button').addEventListener('click',()=>actions.action('end-turn'));
  byId('help-button').addEventListener('click',()=>actions.action('help'));
  byId('mute-button').addEventListener('click',()=>actions.action('mute'));
  ui.overlay.addEventListener('click',(event)=>{if(event.target===ui.overlay)actions.action('close-overlay');});
  return {
    update(state,now=performance.now()) { updateUI(state,now); },
    announce(text) { ui.screenReader.textContent=text; },
  };
}

function updateUI(state,now) {
  ui.phase.textContent=state.phase==='hero'?'OATHBOUND PHASE':state.phase==='enemy'?'HOLLOW COURT PHASE':'CAMPAIGN ENDED';
  ui.turn.textContent=`TURN ${String(state.round).padStart(2,'0')}`;
  ui.round.textContent=`TIDE CYCLE ${String(state.round).padStart(2,'0')}`;
  ui.missionKicker.textContent=state.map.kicker;ui.missionTitle.textContent=state.map.name;ui.stamp.textContent=state.map.stamp;
  ui.objectiveTitle.textContent=state.map.objective;ui.objectiveCopy.textContent=state.map.description;
  renderObjective(state);
  const selected=selectedUnit(state);
  renderUnit(selected);
  renderAbilities(state,selected);
  renderEnemies(state);
  renderPreview(state,selected);
  renderTimeline(state);
  const currentLog=state.log[0];
  ui.log.innerHTML=currentLog?`<b>${escapeHtml(currentLog.tone==='danger'?'DANGER':currentLog.tone==='good'?'OATH LOG':'FIELD LOG')}</b> · ${escapeHtml(currentLog.message)}`:'The tide is still.';
  ui.status.textContent=state.screen==='victory'?(state.mission<2?'The shrine is reclaimed. Press Next Mission to continue.':'The Sunken Crown is yours. Campaign complete.'):
    state.screen==='defeat'?'The oath has fallen. Restart the mission to try again.':
    state.phase==='enemy'?'The Hollow Court is taking its turn…':
    selected?`${definitionOf(selected).name} · ${selected.ap} action${selected.ap===1?'':'s'} remain. Choose a tile or Oath Art.`:'Choose an oathbound hero.';
  ui.endTurn.disabled=state.phase!=='hero'||state.screen!=='battle';
  if(state.screen==='victory') {ui.endTurn.disabled=false;ui.endTurn.innerHTML=state.mission<2?'NEXT MISSION <span>ENTER</span>':'CAMPAIGN COMPLETE <span>R</span>';}
  else if(state.screen==='defeat') {ui.endTurn.disabled=false;ui.endTurn.innerHTML='RESTART MISSION <span>R</span>';}
  else if(state.phase==='enemy') ui.endTurn.innerHTML='COURT ACTS <span>…</span>';
  else ui.endTurn.innerHTML='END TURN <span>SPACE</span>';
  ui.mute.textContent=state.muted?'♫':'♪';ui.mute.setAttribute('aria-label',state.muted?'Enable generated audio':'Mute generated audio');
  renderOverlay(state);
}

function renderObjective(state) {
  if(state.map.type==='shrines') {
    const captain=state.units.find((unit)=>unit.key==='captain');
    ui.progress.innerHTML=`<i class="progress-seal ${state.captured.length>0?'done':''}"></i><i class="progress-seal ${state.captured.length>1?'done':''}"></i><span style="font-size:8px;color:#b1a77f">${state.captured.length}/2 SHRINES · ${captain?.alive?'CAPTAIN ACTIVE':'CAPTAIN ROUTED'}</span>`;
  } else if(state.map.type==='escort') {
    const onGate=state.units.some((unit)=>unit.alive&&unit.team==='hero'&&state.map.objectiveTiles.some(([x,y])=>x===unit.x&&y===unit.y));
    if(onGate)state.escortReached=true;
    ui.progress.innerHTML=`<i class="progress-seal ${state.escortReached?'done':''}"></i><i class="progress-seal ${state.escortHold>1?'done':''}"></i><i class="progress-seal ${state.escortHold>2?'done':''}"></i><span style="font-size:8px;color:#b1a77f">GATE ${state.escortReached?'REACHED':'A9'} · RELIC ${state.relicHp}/3</span>`;
  } else {
    const boss=state.units.find((unit)=>unit.key==='regent');
    ui.progress.innerHTML=`<i class="progress-seal ${boss?.hp<boss?.maxHp?'done':''}"></i><span style="font-size:8px;color:#b1a77f">${boss?.alive?`REGENT VARKESH · ${boss.hp}/${boss.maxHp} VITALITY`:'THE REGENT IS DEFEATED'}</span>`;
  }
}

function renderUnit(unit) {
  if(!unit) {
    ui.unitCard.innerHTML='<div class="section-label">NO HERO SELECTED</div><div class="unit-subtitle">Choose one of the oathbound on the field.</div>';
    return;
  }
  const def=definitionOf(unit),status=statusNames(unit);
  const energy=unit.energy,percent=Math.max(0,unit.hp/unit.maxHp*100);
  ui.unitCard.innerHTML=`<div class="unit-card-head"><span class="portrait-medallion" style="--portrait:${def.color}">${iconSvg(def.class,def.color)}</span><div><div class="unit-name">${def.name}</div><div class="unit-subtitle">${def.title} · ${unit.ap} AP · ${energy} ✦</div></div></div>
    <div class="unit-vitals"><div class="vital-track"><div class="vital-fill" style="width:${percent}%"></div></div><span class="vital-meta">${unit.hp} / ${unit.maxHp}</span></div>
    <div class="unit-tags">${status.map((name)=>`<span class="status-chip ${name==='burn'?'burn':name==='root'?'root':name==='wet'?'wet':name==='mark'?'mark':name==='shield'?'shield':''}">${STATUS_LABELS[name]??name}</span>`).join('')||'<span class="unit-subtitle">No afflictions · Move 4 · Strike ready</span>'}</div>`;
}

function renderAbilities(state,unit) {
  if(!unit||unit.team!=='hero') {ui.abilities.innerHTML='<div class="unit-subtitle">Select an oathbound to reveal their arts.</div>';ui.combo.style.display='none';return;}
  const list=[{key:'basic',name:'Measured Strike',icon:'sword',cost:0,cooldown:0,detail:`${unit.damage} dmg · ${unit.range} range`},...abilitiesFor(unit)];
  ui.abilities.innerHTML=list.map((ability,index)=>{
    const cooldown=unit.cooldowns[ability.key]??0,disabled=unit.ap<1||(ability.cost>0&&unit.energy<ability.cost)||cooldown>0;
    const active=state.actionMode===(ability.key==='basic'?'attack':ability.key);
    return `<button class="ability-button ${disabled?'disabled':''} ${active?'active':''}" data-art="${ability.key}" title="${ability.description??'Basic attack'}">
      <span class="ability-icon" style="--ability:${ability.icon==='sword'?'#d9c37d':unit.team==='hero'?definitionOf(unit).color:'#d68569'}">${iconSvg(ability.icon,ability.icon==='sword'?'#d9c37d':definitionOf(unit).color)}</span>
      <span><span class="ability-name">${ability.name}</span><span class="ability-detail">${cooldown?`cooldown ${cooldown}`:ability.detail}</span></span><span class="ability-key">${index===0?'Q':index}</span>
    </button>`;
  }).join('');
  ui.combo.style.display='flex';
  const target=state.hover?unitAt(state,state.hover.x,state.hover.y):null;
  if(target?.team==='enemy'&&target.statuses.wet>0&&unit.key==='kael') ui.combo.innerHTML='<span class="combo-spark">✦</span><span><b>STEAM BURST READY</b><br>Kael’s flame consumes Wet for +4 damage.</span>';
  else if(target?.team==='enemy'&&target.statuses.root>0&&unit.key==='kael') ui.combo.innerHTML='<span class="combo-spark">✦</span><span><b>ROOTBOUND CLEAVE</b><br>Solar Arc gains +3 against rooted foes.</span>';
  else if(target?.team==='enemy'&&target.statuses.mark>0&&unit.key==='vesper') ui.combo.innerHTML='<span class="combo-spark">✦</span><span><b>MARKED SHOT</b><br>Vesper gains +2 damage and +10% aim.</span>';
  else ui.combo.innerHTML='<span class="combo-spark">✦</span><span><b>COMBINATION</b><br>Wet + Ember = steam · Root + cleave = +3 · Mark + Vesper = +2.</span>';
}

function renderEnemies(state) {
  const enemies=state.units.filter((unit)=>unit.team==='enemy');
  const alive=enemies.filter((unit)=>unit.alive).length;
  ui.enemyCount.textContent=`${String(alive).padStart(2,'0')} HOSTILES`;
  ui.enemyList.innerHTML=enemies.slice(0,9).map((unit)=>`<span class="enemy-token ${unit.alive?'':'dead'} ${unit.key==='regent'?'boss':''}" title="${definitionOf(unit).name} · ${unit.alive?unit.hp+' vitality':'routed'}">${iconSvg(definitionOf(unit).class,definitionOf(unit).color)}</span>`).join('');
}

function renderPreview(state,attacker) {
  const target=state.hover?unitAt(state,state.hover.x,state.hover.y):null;
  if(target&&attacker&&target.team!==attacker.team) {
    const art=state.actionMode&&state.actionMode!=='attack'?ARTS[state.actionMode]:null;
    const info=previewAttack(state,attacker,target,art);
    ui.preview.innerHTML=`<b>${info.damage}–${info.damage} DAMAGE</b> · ${info.chance}% hit${info.reason.length?`<br>${info.reason.join(' · ')}`:''}${info.combo?`<br><b>${info.combo}</b>`:''}`;
    return;
  }
  if(state.hover) {
    const t=state.hover,kind=tileAt(state.map,t.x,t.y),info=TERRAIN[kind];
    ui.preview.innerHTML=`<b>${String.fromCharCode(65+t.x)}${t.y+1}</b> · ${info?.name??'Open water'} · ${info?.note??'Impassable.'}`;
  } else ui.preview.innerHTML='Hover a target to read hit chance, cover and combo damage.';
}

function renderTimeline(state) {
  const queue=state.units.filter((unit)=>unit.alive).sort((a,b)=>b.initiative-a.initiative);
  ui.timeline.innerHTML=queue.map((unit,index)=>{
    const def=definitionOf(unit),current=state.phase==='hero'&&unit.id===state.selectedId;
    return `<div class="initiative-unit ${unit.team==='enemy'?'enemy':''} ${current?'current':''}" style="--unit-color:${def.color}">
      <span class="init-speed">${String(unit.initiative).padStart(2,'0')}</span>${iconSvg(def.class,def.color)}
      <span class="initiative-unit-name"><b>${shortName(def.name)}</b><span>${unit.team==='hero'?def.title:def.title}</span></span>
    </div>`;
  }).join('');
  ui.timelineCaption.textContent=state.phase==='hero'?'OATHBOUND · THEN COURT':state.phase==='enemy'?'HOLLOW COURT RESOLVES':'CAMPAIGN RECORD';
}

function renderOverlay(state) {
  const open=state.helpOpen||state.screen==='paused';
  if(!open){ui.overlay.classList.add('hidden');ui.overlay.innerHTML='';return;}
  ui.overlay.classList.remove('hidden');
  ui.overlay.innerHTML=`<div class="overlay-panel"><div class="overlay-badge">✧</div><div class="overlay-kicker">${state.helpOpen?'FIELD MANUAL':'THE TIDE WAITS'}</div><h2>${state.helpOpen?'An Oathbound Primer':'Battle Paused'}</h2>
    <p>Click a hero, then move to a lit tile. Choose an Oath Art or Measured Strike, then click a target. Every hero has two action points; movement and attacks each use one.</p>
    <p><b>WASD / arrows</b> move the cursor · <b>1–2</b> cast arts · <b>Space</b> ends the round<br><b>U</b> undo a move before acting · <b>Esc</b> cancel / resume · <b>H</b> help</p>
    <p>Saltwood grants cover; high ground extends reach. Shrines heal and empower. Water costs extra steps except for Neris. Kael’s fire steams Wet foes; Vesper’s marked arrows strike true.</p>
    <div class="overlay-actions"><button data-action="close-overlay">RESUME THE OATH</button></div></div>`;
}

function iconSvg(kind,color) {
  const shapes={
    knight:'<path d="M12 2 20 9 17 21H7L4 9z"/><path d="m8 12 4 3 4-3M9 8h6"/>',
    ranger:'<path d="M12 3c-7 5-7 12 0 18 7-6 7-13 0-18Z"/><path d="M12 5v15M12 12 7 9m5 7 5-4"/>',
    tidecaller:'<path d="M3 9c3-4 5 4 9 0s6 4 9 0M3 15c3-4 5 4 9 0s6 4 9 0M12 2c-2 3-3 5-3 7a3 3 0 0 0 6 0c0-2-1-4-3-7Z"/>',
    warden:'<path d="M12 2 20 5v6c0 5-3 8-8 11-5-3-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/>',
    cleric:'<path d="M12 2 19 5v6c0 5-3 8-7 11-4-3-7-6-7-11V5z"/><path d="M12 7v9m-4-4h8"/>',
    guard:'<path d="M12 2 20 6v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="M8 11h8"/>',
    archer:'<path d="M5 4c9 3 9 13 0 16M5 4v16M7 12h13m-4-4 4 4-4 4"/>',
    leech:'<path d="M5 18c-2-8 2-13 7-13s9 5 7 13c-4 3-10 3-14 0Z"/><path d="M9 11h.1M15 11h.1m-5 4 2 1 2-1"/>',
    wraith:'<path d="M12 2c8 5 7 11 8 18l-5-3-3 4-3-4-5 3c1-7 0-13 8-18Z"/><path d="M8 11h2m4 0h2"/>',
    captain:'<path d="m4 20 2-14 6 4 6-4 2 14z"/><path d="M8 13h8m-4-9v5"/>',
    regent:'<path d="m3 8 4 4 5-9 5 9 4-4-2 13H5z"/><path d="M9 15h6"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3m0-16-3 3M7 17l-3 3"/>',
    flare:'<path d="M12 2 14 9l7-3-4 7 5 4-8-1-2 7-2-7-8 1 5-5-4-6 7 3z"/>',
    thorn:'<path d="M12 22V3m0 7c-5 0-7-3-8-6 5 0 8 2 8 6Zm0 5c5 0 7-3 8-6-5 0-8 2-8 6Zm-4 4 4-4 4 4"/>',
    arrow:'<path d="M3 12h16m-6-6 6 6-6 6M4 7l4 5-4 5"/>',
    wave:'<path d="M2 14c3-4 5 4 9 0s6 4 11 0M2 8c3-4 5 4 9 0s6 4 11 0M2 20c3-4 5 4 9 0s6 4 11 0"/>',
    tide:'<path d="M3 17c4-8 7 6 11-2s7 3 7 3M3 10c4-8 7 6 11-2s7 3 7 3M12 2v5m-3-2 3 2 3-2"/>',
    shield:'<path d="M12 2 20 5v6c0 5-3 8-8 11-5-3-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/>',
    quake:'<path d="m3 17 5-5-3-3 7-7 2 7 6-2-5 8 4 3-8 4-1-5z"/>',
    cross:'<path d="M12 2v20M2 12h20"/><circle cx="12" cy="12" r="9"/>',
    star:'<path d="m12 2 2.8 6.1 6.7.7-5 4.5 1.4 6.6-5.9-3.4-5.9 3.4 1.4-6.6-5-4.5 6.7-.7z"/>',
    sword:'<path d="m17 3 4 4-12 12-4 1 1-4zM5 17l2 2m-5 3 5-5"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[kind]??shapes.star}</svg>`;
}

function shortName(name) {
  const map={'Kael Veyr':'Kael','Vesper Thorne':'Vesper','Neris Vale':'Neris','Brann Oathstone':'Brann','Solenne Ardent':'Solenne','Hollow Guard':'Guard','Gloam Archer':'Archer','Brine Leech':'Leech','Drowned Wraith':'Wraith','Hollow Captain':'Captain','Regent Varkesh':'Regent'};
  return map[name]??name.split(' ')[0];
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
