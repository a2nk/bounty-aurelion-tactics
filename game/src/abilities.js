import { tileAt, terrainAt } from './maps.js';
import { definitionOf, HEROES } from './units.js';
import { addLog, applyDamage, checkVictory, distance, livingUnits, selectedUnit, unitAt } from './state.js';

export const ARTS = {
  solarArc: { name:'Solar Arc', icon:'sun', cost:2, cooldown:2, range:1, target:'enemy', detail:'8 dmg · cleave · burn', description:'A sweeping blade fans through all enemies beside the target.' },
  cinderRush: { name:'Cinder Rush', icon:'flare', cost:2, cooldown:3, range:3, target:'enemy', detail:'charge · 9 dmg · burn', description:'Rush to a foe; root-bound foes take an extra 3 damage.' },
  briarPin: { name:'Briar Pin', icon:'thorn', cost:2, cooldown:2, range:4, target:'enemy', detail:'5 dmg · root 2 turns', description:'Pin a foe in place with a thornline.' },
  glassline: { name:'Glassline', icon:'arrow', cost:2, cooldown:3, range:5, target:'enemy', detail:'7 dmg · mark · keen aim', description:'A long shot marks its target; marked foes are easier to finish.' },
  undertow: { name:'Undertow', icon:'wave', cost:2, cooldown:2, range:3, target:'enemy', detail:'6 dmg · pull or push', description:'Drag a target one tile toward Neris and leave it wet.' },
  risingBreak: { name:'Rising Break', icon:'tide', cost:3, cooldown:3, range:3, target:'enemy', detail:'5 wave dmg · wet · 3-tile arc', description:'A crescent wave washes a short line of foes.' },
  bastion: { name:'Bastion', icon:'shield', cost:2, cooldown:3, range:2, target:'ally', detail:'shield 8 · guard link', description:'Raise a shield; Brann redirects the next nearby hit.' },
  stonewake: { name:'Stonewake', icon:'quake', cost:2, cooldown:2, range:2, target:'enemy', detail:'5 dmg · taunt · stagger', description:'Crack the ground, drawing nearby foes to Brann.' },
  mendingLight: { name:'Mending Light', icon:'cross', cost:2, cooldown:2, range:3, target:'ally', detail:'heal 9 · cleanse', description:'Restore health and cleanse burn or root.' },
  dawnbrand: { name:'Dawnbrand', icon:'star', cost:2, cooldown:2, range:3, target:'enemy', detail:'6 radiant · +4 vs marked', description:'Smite a foe; marked shadows make the light bite deeper.' },
};

export function abilitiesFor(unit) {
  if(unit.team!=='hero') return [];
  return HEROES[unit.key].abilities.map((key)=>({key,...ARTS[key]}));
}

export function attackRange(state, unit, ability = null) {
  const range=ability?.range ?? unit.range;
  const tiles=[];
  for(let y=0;y<state.map.rows;y++) for(let x=0;x<state.map.cols;x++) {
    if(Math.abs(x-unit.x)+Math.abs(y-unit.y)<=range) tiles.push({x,y});
  }
  return tiles;
}

export function rangeForAction(state, unit, ability) {
  return attackRange(state,unit,ability);
}

export function hitChance(state, attacker, target) {
  let chance=85, reason=[];
  if(tileAt(state.map,target.x,target.y)==='f') { chance-=20; reason.push('saltwood cover −20'); }
  if(tileAt(state.map,attacker.x,attacker.y)==='^') { chance+=10; reason.push('high ground +10'); }
  const ally=state.units.find((unit)=>unit.alive&&unit.team===attacker.team&&unit.id!==attacker.id&&distance(unit,target)===1);
  if(ally) { chance+=10; reason.push('flank +10'); }
  if(attacker.key==='vesper'&&target.statuses.mark>0) { chance+=10; reason.push('marked +10'); }
  if(target.statuses.root>0) { chance+=5; reason.push('rooted +5'); }
  return {chance:Math.max(45,Math.min(100,chance)),reason};
}

export function previewAttack(state, attacker, target, ability=null) {
  const aim=hitChance(state,attacker,target);
  let damage=ability?abilityDamage(ability,attacker,target):attacker.damage;
  if(target.statuses.wet>0&&attacker.key==='kael') damage+=4;
  if(target.statuses.mark>0&&attacker.key==='vesper') damage+=2;
  if(tileAt(state.map,attacker.x,attacker.y)==='^') damage+=1;
  const combo=target.statuses.wet>0&&attacker.key==='kael'?'steam burst · +4':target.statuses.root>0&&attacker.key==='kael'?'rooted cleave · +3':target.statuses.mark>0&&attacker.key==='vesper'?'marked shot · +2':'';
  return {chance:aim.chance,reason:aim.reason,damage,combo};
}

function abilityDamage(ability,attacker,target) {
  if(ability.key==='solarArc') return 8;
  if(ability.key==='cinderRush') return 9+(target.statuses.root>0?3:0);
  if(ability.key==='briarPin') return 5;
  if(ability.key==='glassline') return 7;
  if(ability.key==='undertow') return 6;
  if(ability.key==='risingBreak') return 5;
  if(ability.key==='stonewake') return 5;
  if(ability.key==='dawnbrand') return 6+(target.statuses.mark>0?4:0);
  return attacker.damage;
}

export function castAbility(state, actor, target, ability, random = Math.random) {
  if(!actor||!target||!ability||actor.ap<1||actor.energy<ability.cost||(actor.cooldowns[ability.key]??0)>0) return false;
  if(distance(actor,target)>ability.range+((tileAt(state.map,actor.x,actor.y)==='^')?1:0)) return false;
  if(ability.target==='enemy'&&target.team===actor.team) return false;
  if(ability.target==='ally'&&target.team!==actor.team) return false;
  actor.ap-=1; actor.acted=true; actor.energy-=ability.cost;
  actor.cooldowns[ability.key]=ability.cooldown;
  let hit=hitChance(state,actor,target).chance>=100||random()*100<hitChance(state,actor,target).chance;
  if(ability.key==='mendingLight') {
    target.hp=Math.min(target.maxHp,target.hp+9); delete target.statuses.burn; delete target.statuses.root;
    state.floaters.push({x:target.x,y:target.y,text:'+9',color:'#9fe0c0',life:1});
    addLog(state,`${definitionOf(actor).name} restores ${definitionOf(target).name}; afflictions cleansed.`, 'good');
  } else if(ability.key==='bastion') {
    target.statuses.shield=(target.statuses.shield??0)+8;
    actor.statuses.guard=2; target.statuses.guarded=2;
    state.floaters.push({x:target.x,y:target.y,text:'WARD',color:'#c6daf1',life:1});
    addLog(state,`${definitionOf(actor).name} binds a Bastion shield to ${definitionOf(target).name}.`, 'good');
  } else {
    if(ability.key==='solarArc'||ability.key==='risingBreak') {
      const victims=state.units.filter((unit)=>unit.alive&&unit.team!==actor.team&&distance(unit,target)<=1&&
        (ability.key!=='risingBreak'||Math.abs(unit.x-actor.x)+Math.abs(unit.y-actor.y)<=ability.range));
      for(const victim of victims) {
        const applies=ability.key==='risingBreak'||hitChance(state,actor,victim).chance>=100||random()*100<hitChance(state,actor,victim).chance;
        if(applies) {
          let damage=abilityDamage(ability,actor,victim);
          if(ability.key==='solarArc'&&victim.statuses.root>0) damage+=3;
          if(ability.key==='solarArc'&&victim.statuses.wet>0) { damage+=4; delete victim.statuses.wet; addLog(state,'Steam burst! Wet brine ignites into a scalding cloud.','good'); }
          applyDamage(state,victim,damage,ability.name);
          if(ability.key==='solarArc') victim.statuses.burn=2;
          if(ability.key==='risingBreak') victim.statuses.wet=2;
        } else feedbackMiss(state,victim,'saltwood cover');
      }
      addLog(state,`${definitionOf(actor).name} sweeps a ${ability.name}.`, 'good');
    } else if(!hit) feedbackMiss(state,target,hitChance(state,actor,target).reason.join(', ')||'low light');
    else {
      const damage=abilityDamage(ability,actor,target)+(tileAt(state.map,actor.x,actor.y)==='^'?1:0);
      applyDamage(state,target,damage,ability.name);
      if(ability.key==='cinderRush') { target.statuses.burn=2; actor.x=target.x+(actor.x<target.x?-1:actor.x>target.x?1:0); actor.y=target.y+(actor.y<target.y?-1:actor.y>target.y?1:0); }
      if(ability.key==='briarPin') target.statuses.root=2;
      if(ability.key==='glassline') target.statuses.mark=2;
      if(ability.key==='undertow') {
        target.statuses.wet=2;
        const dx=Math.sign(actor.x-target.x),dy=Math.sign(actor.y-target.y);
        const nx=target.x+dx,ny=target.y+dy;
        if(!unitAt(state,nx,ny)&&nx>=0&&ny>=0&&nx<state.map.cols&&ny<state.map.rows) { target.x=nx;target.y=ny; }
      }
      if(ability.key==='stonewake') {
        for(const foe of livingUnits(state,'enemy')) if(foe.id!==target.id&&distance(foe,target)<=1) foe.statuses.taunt=1;
        target.statuses.taunt=1;
      }
      if(ability.key==='dawnbrand') delete target.statuses.mark;
      addLog(state,`${definitionOf(actor).name} casts ${ability.name} on ${definitionOf(target).name}.`, 'good');
    }
  }
  state.animation={kind:'strike',from:{x:actor.x,y:actor.y},to:{x:target.x,y:target.y},until:performance.now()+360};
  state.shake=Math.max(state.shake,2);
  state.attackTiles=[];state.actionMode=null;state.targetPreview=null;
  checkVictory(state);
  return true;
}

export function basicAttack(state, attacker, target, random=Math.random) {
  if(!attacker||!target||attacker.ap<1||target.team===attacker.team||distance(attacker,target)>attacker.range+(tileAt(state.map,attacker.x,attacker.y)==='^'?1:0)) return false;
  const aim=hitChance(state,attacker,target);
  attacker.ap-=1;attacker.acted=true;
  if(aim.chance>=100||random()*100<aim.chance) {
    let damage=attacker.damage+(tileAt(state.map,attacker.x,attacker.y)==='^'?1:0);
    if(attacker.key==='kael'&&target.statuses.wet>0) { damage+=4;delete target.statuses.wet;addLog(state,'Steam burst! Wet brine flashes to mist.','good'); }
    if(attacker.key==='kael'&&target.statuses.root>0) damage+=3;
    if(attacker.key==='vesper'&&target.statuses.mark>0) damage+=2;
    applyDamage(state,target,damage,'a basic strike');
    if(attacker.key==='kael') target.statuses.burn=2;
    addLog(state,`${definitionOf(attacker).name} strikes ${definitionOf(target).name} for ${damage}.`,'good');
  } else feedbackMiss(state,target,aim.reason.join(', ')||'distance');
  state.animation={kind:'strike',from:{x:attacker.x,y:attacker.y},to:{x:target.x,y:target.y},until:performance.now()+300};
  state.shake=Math.max(state.shake,1.5);
  checkVictory(state);
  return true;
}

function feedbackMiss(state,target,reason) {
  state.floaters.push({x:target.x,y:target.y,text:'MISS',color:'#d2c49c',life:1});
  addLog(state,`The strike misses: ${reason}.`,'warning');
}

export function availableTargets(state, actor, ability) {
  const teams=ability.target==='ally'?['hero']:['enemy'];
  return state.units.filter((unit)=>unit.alive&&teams.includes(unit.team)&&distance(actor,unit)<=ability.range);
}

export function abilityByKey(key) {
  return ARTS[key]??null;
}

export function describeTerrain(state, x, y) {
  return terrainAt(state.map,x,y);
}
