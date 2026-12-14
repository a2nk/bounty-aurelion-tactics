import { tileAt } from './maps.js';
import { addLog, applyDamage, beginHeroRound, checkVictory, distance, findPath, livingUnits, unitAt } from './state.js';
import { createUnit, definitionOf } from './units.js';
import { hitChance } from './abilities.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve,ms));

export async function enemyTurn(state, refresh, audio) {
  state.phase='enemy';state.actionMode=null;state.moveTiles=[];state.attackTiles=[];
  state.turnBanner={text:'THE HOLLOW COURT ANSWERS',until:performance.now()+1400};
  refresh();
  await wait(480);
  const queue=livingUnits(state,'enemy').sort((a,b)=>b.initiative-a.initiative);
  for(const enemy of queue) {
    if(state.screen!=='battle') break;
    const target=chooseTarget(state,enemy);
    if(!target) continue;
    refresh();
    await wait(330);
    if(enemy.statuses.root>0) {
      enemy.statuses.root-=1; addLog(state,`${definitionOf(enemy).name} struggles against the roots.`,'warning');
    } else {
      const range=enemy.range+(tileAt(state.map,enemy.x,enemy.y)==='^'?1:0);
      if(distance(enemy,target)>range && enemy.ap>0) {
        const path=pathToward(state,enemy,target);
        if(path&&path.length) {
          const stop=path[Math.max(0,path.length-1)];
          if(!unitAt(state,stop.x,stop.y)) {
            enemy.x=stop.x;enemy.y=stop.y;enemy.ap-=1;
            state.animation={kind:'move',unitId:enemy.id,until:performance.now()+420};
          }
        }
      }
      if(state.screen==='battle'&&target.alive&&distance(enemy,target)<=enemy.range+(tileAt(state.map,enemy.x,enemy.y)==='^'?1:0)) {
        if(enemy.key==='archer'&&enemy.energy>0) {
          enemy.energy-=1;
          enemyAttack(state,enemy,target,6,'soul arrow');
          target.statuses.mark=1;
        } else if(enemy.key==='leech') {
          enemyAttack(state,enemy,target,4,'brine bite');
          if(target.alive) enemy.hp=Math.min(enemy.maxHp,enemy.hp+3);
        } else if(enemy.key==='wraith'&&enemy.energy>0) {
          enemy.energy-=1;enemyAttack(state,enemy,target,7,'veil rush');target.statuses.wet=1;
        } else if(enemy.key==='regent'&&enemy.energy>0&&state.round%2===0) {
          enemy.energy-=1;
          for(const hero of livingUnits(state,'hero')) if(distance(enemy,hero)<=2) { enemyAttack(state,enemy,hero,8,'black tide');hero.statuses.wet=1; }
        } else enemyAttack(state,enemy,target,enemy.damage,enemy.key==='regent'?'crown strike':'a court blade');
        enemy.ap=Math.max(0,enemy.ap-1);
      }
    }
    checkVictory(state);refresh();audio('strike');
    await wait(250);
  }
  if(state.screen==='battle') {
    for(const enemy of livingUnits(state,'enemy')) enemy.ap=2;
    if(state.map.type==='escort') {
      if(state.escortReached) state.escortHold+=1;
      if(state.relicHp<3) state.relicHp=Math.min(3,state.relicHp+1);
    }
    checkVictory(state);
    if(state.screen==='battle') {
      beginHeroRound(state);
      if(state.map.type==='escort'&&state.round===3&&state.enemyReserve>0) {
        const recruit=createUnit('wraith',8,3,'enemy');
        state.units.push(recruit);state.enemyReserve-=1;
        addLog(state,'A Drowned Wraith slips from the causeway ruins.','warning');
      }
    }
  }
  state.selectedId=state.units.find((unit)=>unit.alive&&unit.team==='hero'&&unit.ap>0)?.id??state.units.find((unit)=>unit.alive&&unit.team==='hero')?.id??null;
  refresh();
}

function chooseTarget(state, enemy) {
  const heroes=livingUnits(state,'hero');
  return heroes.sort((a,b)=>scoreTarget(enemy,a)-scoreTarget(enemy,b))[0]??null;
}

function scoreTarget(enemy,hero) {
  const dist=distance(enemy,hero);
  const fraction=hero.hp/hero.maxHp;
  const taunted=hero.statuses.taunt>0?-4:enemy.statuses.taunt>0&&hero.key==='brann'?-5:0;
  return dist*1.6+fraction*4+taunted;
}

function enemyAttack(state,enemy,target,damage,name) {
  const guardian=livingUnits(state,'hero').find((hero)=>hero.key==='brann'&&hero.statuses.guard>0&&distance(hero,target)<=2);
  if(guardian&&guardian.id!==target.id) {
    target=guardian;
    addLog(state,'Brann’s Bastion redirects the strike.','good');
  }
  const chance=hitChance(state,enemy,target).chance;
  if(Math.random()*100<chance) {
    applyDamage(state,target,damage,name);
    addLog(state,`${definitionOf(enemy).name} hits ${definitionOf(target).name} for ${damage}.`,'danger');
  } else {
    state.floaters.push({x:target.x,y:target.y,text:'EVADE',color:'#aad9c8',life:1});
    addLog(state,`${definitionOf(target).name} evades ${definitionOf(enemy).name}.`,'good');
  }

  function pathToward(state,enemy,target) {
    let best=null;
    for(let y=0;y<state.map.rows;y++) for(let x=0;x<state.map.cols;x++) {
      if((x===enemy.x&&y===enemy.y)||unitAt(state,x,y))continue;
      if(Math.abs(x-target.x)+Math.abs(y-target.y)>enemy.range)continue;
      const path=findPath(state,enemy,x,y,enemy.move);
      if(path&&path.length>0&&(!best||path.length<best.length))best=path;
    }
    return best;
  }
  state.animation={kind:'strike',from:{x:enemy.x,y:enemy.y},to:{x:target.x,y:target.y},until:performance.now()+330};
}
