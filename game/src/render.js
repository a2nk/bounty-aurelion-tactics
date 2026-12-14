import { tileAt, terrainAt } from './maps.js';
import { definitionOf, statusNames } from './units.js';
import { distance, selectedUnit, unitAt } from './state.js';

export const BOARD={x:111,y:27,tile:68};
const TAU=Math.PI*2;

export function createRenderer(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('Canvas rendering is unavailable.');
  return {
    draw(state,now=performance.now()) {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#0a1a27';ctx.fillRect(0,0,canvas.width,canvas.height);
      drawAtmosphere(ctx,now);
      const selected=selectedUnit(state);
      drawMap(ctx,state,now,selected);
      drawUnits(ctx,state,now,selected);
      drawEffects(ctx,state,now);
      drawMapOrnaments(ctx,state);
      if(!state.screenshotMode&&state.turnBanner&&now<state.turnBanner.until) drawBanner(ctx,state.turnBanner.text,now);
      if(state.screen==='victory'||state.screen==='defeat') drawEndCard(ctx,state);
      if(state.helpOpen||state.screen==='paused') drawPauseCurtain(ctx,state);
    },
  };
}

function drawAtmosphere(ctx,now) {
  const wash=ctx.createRadialGradient(420,285,30,450,300,480);
  wash.addColorStop(0,'rgba(49,91,105,.17)');wash.addColorStop(1,'rgba(2,9,16,0)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,930,620);
  for(let i=0;i<38;i++) {
    const x=(i*173+42)%920,y=(i*97+Math.floor(now/1400)*(i%3+1))%615;
    ctx.fillStyle=`rgba(184,197,167,${.04+(i%4)*.018})`;
    ctx.beginPath();ctx.arc(x,y,(i%3)*.4+.5,0,TAU);ctx.fill();
  }
}

function drawMap(ctx,state,now,selected) {
  const {x,y,tile}=BOARD;
  for(let gy=0;gy<state.map.rows;gy++) for(let gx=0;gx<state.map.cols;gx++) {
    const tx=x+gx*tile,ty=y+gy*tile,code=tileAt(state.map,gx,gy),terrain=terrainAt(state.map,gx,gy);
    drawTerrain(ctx,tx,ty,tile,code,terrain,now,gx,gy);
  }
  const hovered=state.hover;
  for(const item of state.moveTiles) drawOverlay(ctx,item.x,item.y,'move',state);
  for(const item of state.attackTiles) drawOverlay(ctx,item.x,item.y,'attack',state);
  if(state.previewPath.length) drawPath(ctx,state.previewPath);
  if(hovered&&hovered.x>=0&&hovered.x<state.map.cols&&hovered.y>=0&&hovered.y<state.map.rows) {
    const tx=x+hovered.x*tile,ty=y+hovered.y*tile;
    ctx.strokeStyle='rgba(244,219,153,.86)';ctx.lineWidth=1.6;ctx.strokeRect(tx+2,ty+2,tile-4,tile-4);
    drawHoverLabel(ctx,state,hovered,tx,ty);
  }
  if(selected) {
    ctx.strokeStyle='rgba(243,209,127,.9)';ctx.lineWidth=1;
    ctx.strokeRect(x+selected.x*tile+3,y+selected.y*tile+3,tile-6,tile-6);
  }
}

function drawTerrain(ctx,x,y,size,code,terrain,now,gx,gy) {
  ctx.fillStyle=terrain.color;ctx.fillRect(x,y,size,size);
  ctx.fillStyle='rgba(4,13,20,.14)';ctx.fillRect(x,y,size,size);
  if(code==='~') {
    const phase=now/680+gx*.7+gy;
    for(let i=0;i<3;i++) {
      const sy=y+15+i*19;
      ctx.strokeStyle=`rgba(137,214,220,${.13+i*.025})`;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x+7,sy+Math.sin(phase+i)*2);
      ctx.quadraticCurveTo(x+size*.35,sy-3,x+size*.58,sy+Math.cos(phase+i)*2);
      ctx.quadraticCurveTo(x+size*.78,sy+3,x+size-7,sy+Math.sin(phase+i+1)*2);ctx.stroke();
    }
    ctx.fillStyle='rgba(144,221,218,.12)';ctx.beginPath();ctx.ellipse(x+size*.75,y+size*.25,2,1.3,0,0,TAU);ctx.fill();
  } else if(code==='f') {
    ctx.fillStyle='#284939';
    for(const [ox,oy,r] of [[20,20,12],[43,19,10],[31,39,13],[52,43,9]]) {
      ctx.beginPath();ctx.arc(x+ox,y+oy,r,0,TAU);ctx.fill();
      ctx.fillStyle='rgba(177,195,125,.18)';ctx.beginPath();ctx.arc(x+ox-3,y+oy-3,r*.48,0,TAU);ctx.fill();ctx.fillStyle='#284939';
    }
    ctx.fillStyle='#594a36';ctx.fillRect(x+32,y+40,4,19);
  } else if(code==='^') {
    ctx.fillStyle='#9a8b61';ctx.beginPath();ctx.moveTo(x+3,y+size-5);ctx.lineTo(x+20,y+19);ctx.lineTo(x+34,y+33);ctx.lineTo(x+54,y+9);ctx.lineTo(x+size-4,y+size-5);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(242,222,155,.3)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+11,y+size-8);ctx.lineTo(x+22,y+29);ctx.lineTo(x+33,y+40);ctx.stroke();
  } else if(code==='r') {
    ctx.fillStyle='#6c6d72';ctx.fillRect(x+10,y+13,22,12);ctx.fillRect(x+35,y+9,21,17);ctx.fillRect(x+17,y+29,37,13);
    ctx.fillStyle='#263a46';ctx.fillRect(x+23,y+30,9,12);ctx.fillRect(x+42,y+13,6,9);
    ctx.strokeStyle='rgba(199,195,169,.25)';ctx.strokeRect(x+10.5,y+13.5,21,11);
  } else if(code==='s') {
    const pulse=.5+Math.sin(now/500+gx)*.13;
    ctx.fillStyle=`rgba(240,202,105,${pulse*.22})`;ctx.beginPath();ctx.arc(x+size/2,y+size/2,24,0,TAU);ctx.fill();
    ctx.strokeStyle='#d5bc72';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+size/2,y+size/2,17,0,TAU);ctx.stroke();
    ctx.strokeStyle='rgba(255,235,172,.6)';ctx.beginPath();ctx.moveTo(x+size/2,y+21);ctx.lineTo(x+size/2,y+size-20);ctx.moveTo(x+21,y+size/2);ctx.lineTo(x+size-21,y+size/2);ctx.stroke();
    ctx.fillStyle='#f0d98a';ctx.beginPath();ctx.arc(x+size/2,y+size/2,4,0,TAU);ctx.fill();
  } else if(code==='!') {
    ctx.fillStyle='#602e2a';ctx.fillRect(x+6,y+6,size-12,size-12);
    ctx.fillStyle='#f1784f';ctx.beginPath();ctx.moveTo(x+35,y+49);ctx.quadraticCurveTo(x+24,y+31,x+38,y+17);ctx.quadraticCurveTo(x+42,y+32,x+48,y+35);ctx.quadraticCurveTo(x+51,y+24,x+55,y+20);ctx.quadraticCurveTo(x+64,y+45,x+45,y+53);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f3c96e';ctx.beginPath();ctx.ellipse(x+42,y+42,5,9,0,0,TAU);ctx.fill();
  } else if(code==='=') {
    ctx.fillStyle='#7d7664';ctx.fillRect(x+3,y+14,size-6,size-28);
    ctx.strokeStyle='rgba(223,204,154,.55)';ctx.lineWidth=2;
    for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+12+i*15,y+15);ctx.lineTo(x+12+i*15,y+size-15);ctx.stroke();}
    ctx.strokeStyle='rgba(12,25,34,.6)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+5,y+size/2);ctx.lineTo(x+size-5,y+size/2);ctx.stroke();
  } else {
    ctx.strokeStyle='rgba(207,206,183,.12)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x+9,y+52);ctx.lineTo(x+19,y+48);ctx.moveTo(x+49,y+12);ctx.lineTo(x+57,y+16);ctx.stroke();
  }
  ctx.strokeStyle='rgba(203,213,205,.2)';ctx.lineWidth=.8;ctx.strokeRect(x+.4,y+.4,size-.8,size-.8);
}

function drawOverlay(ctx,gx,gy,kind,state) {
  const {x,y,tile}=BOARD,tx=x+gx*tile,ty=y+gy*tile;
  const occupied=unitAt(state,gx,gy);
  ctx.fillStyle=kind==='move'?'rgba(95,210,177,.20)':'rgba(229,105,89,.2)';
  ctx.fillRect(tx+2,ty+2,tile-4,tile-4);
  ctx.strokeStyle=kind==='move'?'rgba(116,231,193,.63)':'rgba(244,130,110,.74)';
  ctx.lineWidth=1;ctx.strokeRect(tx+3,ty+3,tile-6,tile-6);
  if(kind==='move'&&!occupied) {
    ctx.fillStyle='rgba(154,238,209,.7)';ctx.beginPath();ctx.arc(tx+tile/2,ty+tile/2,2,0,TAU);ctx.fill();
  }
}

function drawPath(ctx,path) {
  if(!path.length)return;
  const {x,y,tile}=BOARD;
  ctx.save();ctx.strokeStyle='rgba(233,214,145,.9)';ctx.lineWidth=2;ctx.setLineDash([5,4]);
  ctx.beginPath();ctx.moveTo(x+(path[0].x+.5)*tile,y+(path[0].y+.5)*tile);
  for(const point of path.slice(1))ctx.lineTo(x+(point.x+.5)*tile,y+(point.y+.5)*tile);
  ctx.stroke();ctx.restore();
}

function drawUnits(ctx,state,now,selected) {
  for(const unit of state.units) {
    if(!unit.alive)continue;
    const {x,y,tile}=BOARD,px=x+unit.x*tile+tile/2,py=y+unit.y*tile+tile/2;
    const def=definitionOf(unit),isSelected=unit.id===selected?.id;
    const bob=Math.sin(now/270+unit.x*3+unit.y)*1.5;
    if(isSelected) {
      ctx.strokeStyle='rgba(255,225,145,.9)';ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(px,py+20,22+Math.sin(now/250)*1.5,8,0,0,TAU);ctx.stroke();
      ctx.fillStyle='rgba(245,207,110,.12)';ctx.beginPath();ctx.arc(px,py,29,0,TAU);ctx.fill();
    }
    ctx.fillStyle='rgba(1,8,12,.55)';ctx.beginPath();ctx.ellipse(px,py+20,18,6,0,0,TAU);ctx.fill();
    if(unit.team==='hero')drawHero(ctx,px,py+bob,unit,def,now);
    else drawEnemy(ctx,px,py+bob,unit,def,now);
    drawHealth(ctx,px,py,unit);
    drawStatusMarks(ctx,px,py,unit);
  }
}

function drawHero(ctx,x,y,unit,def,now) {
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='rgba(5,13,19,.7)';ctx.beginPath();ctx.ellipse(0,12,16,8,0,0,TAU);ctx.fill();
  const coat=def.color;
  if(unit.key==='kael') {
    ctx.fillStyle='#734b3c';ctx.beginPath();ctx.moveTo(-12,10);ctx.lineTo(-14,-4);ctx.lineTo(-7,-15);ctx.lineTo(7,-15);ctx.lineTo(13,-3);ctx.lineTo(11,10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#d49b5b';ctx.beginPath();ctx.moveTo(-9,-7);ctx.lineTo(0,-11);ctx.lineTo(9,-7);ctx.lineTo(7,7);ctx.lineTo(-8,7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#e7d4a0';ctx.beginPath();ctx.arc(0,-16,6.5,0,TAU);ctx.fill();
    ctx.fillStyle='#a4513e';ctx.beginPath();ctx.moveTo(-7,-20);ctx.lineTo(-2,-30);ctx.lineTo(2,-23);ctx.lineTo(8,-29);ctx.lineTo(8,-18);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#f0ca75';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(13,-13);ctx.lineTo(22,9);ctx.stroke();
    ctx.strokeStyle='#fff0c1';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(15,-9);ctx.lineTo(23,8);ctx.stroke();
  } else if(unit.key==='vesper') {
    ctx.fillStyle='#426048';ctx.beginPath();ctx.moveTo(-11,11);ctx.lineTo(-13,-6);ctx.lineTo(-5,-17);ctx.lineTo(5,-16);ctx.lineTo(13,-4);ctx.lineTo(9,11);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a6c38b';ctx.beginPath();ctx.arc(0,-16,6,0,TAU);ctx.fill();
    ctx.fillStyle='#354a3e';ctx.beginPath();ctx.moveTo(-7,-17);ctx.lineTo(-4,-28);ctx.lineTo(4,-27);ctx.lineTo(8,-17);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#c9d6a5';ctx.lineWidth=2;ctx.beginPath();ctx.arc(17,-4,13,-1.2,1.2);ctx.stroke();ctx.beginPath();ctx.moveTo(9,-15);ctx.lineTo(25,8);ctx.stroke();
    ctx.fillStyle='#e0edb1';ctx.beginPath();ctx.ellipse(-11,-1,4,7,-.7,0,TAU);ctx.fill();
  } else if(unit.key==='nereid') {
    ctx.fillStyle='#37647a';ctx.beginPath();ctx.moveTo(-13,10);ctx.lineTo(-10,-8);ctx.lineTo(-5,-15);ctx.lineTo(7,-15);ctx.lineTo(13,-2);ctx.lineTo(8,10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#96d7dc';ctx.beginPath();ctx.arc(0,-16,6,0,TAU);ctx.fill();
    ctx.fillStyle='#286080';ctx.beginPath();ctx.moveTo(-6,-19);ctx.quadraticCurveTo(-15,-29,-7,-31);ctx.quadraticCurveTo(-3,-25,0,-22);ctx.quadraticCurveTo(8,-31,10,-26);ctx.lineTo(5,-17);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#8de4e4';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(16,-18);ctx.lineTo(16,12);ctx.moveTo(11,-12);ctx.lineTo(21,-12);ctx.moveTo(12,5);ctx.quadraticCurveTo(16,0,20,5);ctx.stroke();
    ctx.fillStyle='rgba(111,213,218,.7)';ctx.beginPath();ctx.arc(17,-21,3,0,TAU);ctx.fill();
  } else if(unit.key==='brann') {
    ctx.fillStyle='#5e6572';ctx.beginPath();ctx.moveTo(-15,11);ctx.lineTo(-16,-7);ctx.lineTo(-10,-16);ctx.lineTo(9,-16);ctx.lineTo(16,-6);ctx.lineTo(14,11);ctx.closePath();ctx.fill();
    ctx.fillStyle='#aeb5bf';ctx.beginPath();ctx.arc(0,-17,7,0,TAU);ctx.fill();
    ctx.fillStyle='#828b98';ctx.fillRect(-10,-4,20,5);ctx.fillRect(-13,2,26,4);
    ctx.strokeStyle='#c5cccf';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,-13);ctx.lineTo(-20,12);ctx.lineTo(-11,12);ctx.stroke();
    ctx.strokeStyle='#e3d09a';ctx.beginPath();ctx.moveTo(15,-13);ctx.lineTo(15,9);ctx.stroke();
  } else {
    ctx.fillStyle='#9f824b';ctx.beginPath();ctx.moveTo(-12,11);ctx.lineTo(-11,-8);ctx.lineTo(-5,-15);ctx.lineTo(5,-15);ctx.lineTo(12,-5);ctx.lineTo(9,11);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f0d98e';ctx.beginPath();ctx.arc(0,-16,6.5,0,TAU);ctx.fill();
    ctx.fillStyle='#fff0be';ctx.beginPath();ctx.moveTo(-5,-18);ctx.lineTo(0,-28);ctx.lineTo(5,-18);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#fff0bb';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(17,-14);ctx.lineTo(17,9);ctx.moveTo(10,-2);ctx.lineTo(24,-2);ctx.stroke();
    ctx.fillStyle='rgba(248,221,137,.32)';ctx.beginPath();ctx.arc(0,-1,17,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx,x,y,unit,def,now) {
  ctx.save();ctx.translate(x,y);const pulse=.85+Math.sin(now/240+unit.y)*.08;
  if(unit.key==='regent') {
    ctx.fillStyle='rgba(139,53,57,.2)';ctx.beginPath();ctx.arc(0,-5,24,0,TAU);ctx.fill();
    ctx.fillStyle='#4b2937';ctx.beginPath();ctx.moveTo(-16,14);ctx.lineTo(-18,-12);ctx.lineTo(-11,-24);ctx.lineTo(11,-24);ctx.lineTo(18,-12);ctx.lineTo(14,14);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a9514e';ctx.beginPath();ctx.arc(0,-21,9,0,TAU);ctx.fill();
    ctx.fillStyle='#dfbd6c';ctx.beginPath();ctx.moveTo(-10,-26);ctx.lineTo(-13,-37);ctx.lineTo(-4,-31);ctx.lineTo(0,-41);ctx.lineTo(5,-31);ctx.lineTo(14,-36);ctx.lineTo(10,-25);ctx.closePath();ctx.fill();
    ctx.fillStyle='#ffd38a';ctx.fillRect(-6,-22,4,2);ctx.fillRect(3,-22,4,2);
    ctx.strokeStyle='#edbd68';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(15,-12);ctx.lineTo(22,13);ctx.stroke();
  } else if(unit.key==='archer') {
    ctx.fillStyle='#5a3941';ctx.beginPath();ctx.moveTo(-10,11);ctx.lineTo(-14,-4);ctx.lineTo(-7,-16);ctx.lineTo(7,-16);ctx.lineTo(13,-3);ctx.lineTo(9,11);ctx.closePath();ctx.fill();
    ctx.fillStyle='#bf856d';ctx.beginPath();ctx.arc(0,-17,6,0,TAU);ctx.fill();
    ctx.fillStyle='#282d38';ctx.beginPath();ctx.moveTo(-7,-17);ctx.lineTo(-4,-26);ctx.lineTo(6,-26);ctx.lineTo(8,-17);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#dfb295';ctx.lineWidth=2;ctx.beginPath();ctx.arc(17,-4,12,-1.2,1.2);ctx.moveTo(9,-15);ctx.lineTo(25,7);ctx.stroke();
  } else if(unit.key==='leech') {
    ctx.fillStyle='#71835e';ctx.beginPath();ctx.ellipse(0,-1,13,19,.2,0,TAU);ctx.fill();
    ctx.fillStyle='#c5b07a';ctx.beginPath();ctx.ellipse(0,-15,8,6,0,0,TAU);ctx.fill();
    ctx.fillStyle='#392d39';ctx.fillRect(-4,-17,2,2);ctx.fillRect(3,-17,2,2);
    ctx.strokeStyle='#b8aa76';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-8,6);ctx.lineTo(-16,13);ctx.moveTo(8,6);ctx.lineTo(16,13);ctx.stroke();
  } else if(unit.key==='wraith') {
    ctx.globalAlpha=pulse;ctx.fillStyle='#746087';ctx.beginPath();ctx.moveTo(0,-29);ctx.quadraticCurveTo(17,-18,12,-2);ctx.lineTo(20,12);ctx.lineTo(5,8);ctx.lineTo(0,15);ctx.lineTo(-6,8);ctx.lineTo(-20,12);ctx.lineTo(-12,-2);ctx.quadraticCurveTo(-18,-20,0,-29);ctx.fill();
    ctx.fillStyle='#ead8e1';ctx.fillRect(-6,-15,4,2);ctx.fillRect(3,-15,4,2);
    ctx.strokeStyle='#bb9bc7';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-12,2);ctx.lineTo(-20,16);ctx.moveTo(12,2);ctx.lineTo(20,16);ctx.stroke();
  } else {
    ctx.fillStyle=unit.key==='captain'?'#764245':'#65424b';ctx.beginPath();ctx.moveTo(-13,10);ctx.lineTo(-15,-5);ctx.lineTo(-9,-17);ctx.lineTo(8,-17);ctx.lineTo(14,-5);ctx.lineTo(11,10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#bf7965';ctx.beginPath();ctx.arc(0,-17,7,0,TAU);ctx.fill();
    ctx.fillStyle='#432e3a';ctx.beginPath();ctx.moveTo(-8,-19);ctx.lineTo(-5,-28);ctx.lineTo(3,-24);ctx.lineTo(9,-28);ctx.lineTo(8,-17);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f1c17b';ctx.fillRect(-5,-18,3,2);ctx.fillRect(3,-18,3,2);
    if(unit.key==='captain') {ctx.strokeStyle='#d39c62';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(14,-14);ctx.lineTo(22,11);ctx.stroke();}
  }
  ctx.restore();
}

function drawHealth(ctx,x,y,unit) {
  const width=35,left=x-width/2,top=y+24;
  ctx.fillStyle='rgba(4,10,14,.83)';ctx.fillRect(left,top,width,4);
  ctx.fillStyle=unit.team==='hero'?'#77c8a9':'#cb7b68';ctx.fillRect(left,top,width*Math.max(0,unit.hp/unit.maxHp),4);
  if(unit.team==='hero'&&unit.ap>0) {
    for(let i=0;i<unit.ap;i++){ctx.fillStyle='#e3c36f';ctx.beginPath();ctx.arc(x-4+(i*8),top+9,2,0,TAU);ctx.fill();}
  }
}

function drawStatusMarks(ctx,x,y,unit) {
  const status=statusNames(unit);if(!status.length)return;
  let sx=x-12,sy=y-31;
  for(const name of status.slice(0,3)) {
    const colors={burn:'#ff905c',root:'#9fc97c',wet:'#75d1e5',mark:'#d39ce6',shield:'#bdd1e5',guard:'#e5ce84'};
    ctx.fillStyle=colors[name]??'#ddd';ctx.beginPath();ctx.arc(sx,sy,4,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(5,14,21,.85)';ctx.lineWidth=1;ctx.stroke();sx+=9;
  }
}

function drawHoverLabel(ctx,state,hover,x,y) {
  const occupant=unitAt(state,hover.x,hover.y),terrain=terrainAt(state.map,hover.x,hover.y);
  const content=occupant?definitionOf(occupant).name:terrain.name;
  ctx.font='9px "Segoe UI", Arial';const w=ctx.measureText(content).width+14;
  const left=Math.max(8,Math.min(920-w,x+4)),top=Math.max(5,y-20);
  ctx.fillStyle='rgba(5,15,23,.9)';ctx.fillRect(left,top,w,16);
  ctx.strokeStyle='rgba(220,192,126,.38)';ctx.strokeRect(left+.5,top+.5,w-1,15);
  ctx.fillStyle='#ded1a6';ctx.fillText(content,left+7,top+11);
}

function drawEffects(ctx,state,now) {
  const remain=state.floaters.filter((f)=>f.life>0);
  for(const f of remain) {
    const age=1-f.life,px=BOARD.x+(f.x+.5)*BOARD.tile,py=BOARD.y+(f.y+.5)*BOARD.tile-28-age*31;
    ctx.globalAlpha=Math.min(1,f.life*1.5);ctx.font='bold 12px "Segoe UI", Arial';ctx.textAlign='center';
    ctx.fillStyle='rgba(8,15,19,.78)';ctx.fillText(f.text,px+1,py+1);ctx.fillStyle=f.color;ctx.fillText(f.text,px,py);ctx.globalAlpha=1;
  }
}

function drawMapOrnaments(ctx,state) {
  const x=BOARD.x,y=BOARD.y,t=BOARD.tile;
  ctx.strokeStyle='rgba(222,198,135,.4)';ctx.lineWidth=1;
  const corners=[[x-5,y-5,1,1],[x+state.map.cols*t+5,y-5,-1,1],[x-5,y+state.map.rows*t+5,1,-1],[x+state.map.cols*t+5,y+state.map.rows*t+5,-1,-1]];
  for(const [cx,cy,dx,dy] of corners){ctx.beginPath();ctx.moveTo(cx+dx*16,cy);ctx.lineTo(cx,cy);ctx.lineTo(cx,cy+dy*16);ctx.stroke();}
  ctx.fillStyle='rgba(211,194,149,.55)';ctx.font='8px Georgia';ctx.textAlign='center';
  for(let col=0;col<state.map.cols;col++)ctx.fillText(String.fromCharCode(65+col),x+(col+.5)*t,y-10);
  for(let row=0;row<state.map.rows;row++){ctx.textAlign='right';ctx.fillText(String(row+1),x-9,y+(row+.5)*t+3);}
}

function drawBanner(ctx,text,now) {
  const alpha=Math.min(1,(now-(performance.now()-1800))/180);
  ctx.save();ctx.globalAlpha=Math.max(.35,alpha)*.88;
  const grad=ctx.createLinearGradient(170,0,760,0);grad.addColorStop(0,'rgba(10,20,28,0)');grad.addColorStop(.2,'rgba(10,20,28,.9)');grad.addColorStop(.8,'rgba(10,20,28,.9)');grad.addColorStop(1,'rgba(10,20,28,0)');
  ctx.fillStyle=grad;ctx.fillRect(155,278,620,48);
  ctx.strokeStyle='rgba(221,193,122,.35)';ctx.beginPath();ctx.moveTo(250,278);ctx.lineTo(680,278);ctx.moveTo(250,326);ctx.lineTo(680,326);ctx.stroke();
  ctx.fillStyle='#e6d294';ctx.textAlign='center';ctx.font='11px "Segoe UI",Arial';ctx.letterSpacing='3px';ctx.fillText(text,465,307);
  ctx.restore();
}

function drawEndCard(ctx,state) {
  ctx.fillStyle='rgba(3,10,16,.68)';ctx.fillRect(0,0,930,620);
  ctx.strokeStyle='rgba(221,194,124,.58)';ctx.strokeRect(267,208,396,198);
  ctx.fillStyle='rgba(11,24,35,.95)';ctx.fillRect(271,212,388,190);
  ctx.fillStyle='#d9bf76';ctx.font='9px "Segoe UI",Arial';ctx.textAlign='center';ctx.fillText(state.screen==='victory'?'OATH KEPT':'THE SEA CLAIMS ITS DUE',465,250);
  ctx.fillStyle='#f0e5c9';ctx.font='30px Georgia';ctx.fillText(state.screen==='victory'?'A Crown Reclaimed':'The Drowned Oath',465,293);
  ctx.fillStyle='#aeb3a9';ctx.font='11px "Segoe UI",Arial';ctx.fillText(state.screen==='victory'?'The archipelago remembers your names.':'Five lights remain, somewhere below.',465,325);
  ctx.fillStyle='#dfc87f';ctx.font='9px "Segoe UI",Arial';ctx.fillText('USE THE FIELD ORDERS TO CONTINUE',465,367);
}

function drawPauseCurtain(ctx,state) {
  ctx.fillStyle='rgba(3,9,15,.58)';ctx.fillRect(0,0,930,620);
  ctx.fillStyle='#e7d5a5';ctx.textAlign='center';ctx.font='28px Georgia';ctx.fillText(state.helpOpen?'Field Manual':'The tide waits',465,270);
  ctx.fillStyle='#c1c5b9';ctx.font='12px "Segoe UI",Arial';
  if(state.helpOpen) {
    ctx.fillText('Click a hero, move to a lit tile, then strike or cast an Oath Art.',465,308);
    ctx.fillText('WASD / arrows move the cursor · 1–3 cast · Space ends the round',465,332);
    ctx.fillText('Esc cancels · U undoes an unspent move · H opens this manual',465,356);
  } else ctx.fillText('Press Esc or choose Resume to return to the battle.',465,316);
}
