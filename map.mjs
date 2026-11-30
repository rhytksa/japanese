import { createCamera } from './camera.mjs?v=28';
import { worldBounds, cityBounds, regionBounds, worldCenters } from './world.mjs?v=26';
import { stationLots, lotArt } from './amenities.mjs?v=58';
import { districtOf, drawDistrict } from './districts.mjs?v=34';
import { affectedTargets } from './response.mjs?v=58';
import { passengerMotion } from './platforms.mjs?v=58';
import { railwayMotion, trackPoint } from './motion.mjs?v=58';
import { riverAt, coastAt, offshoreIslands, crossRiverAt, siteVisible } from './city.mjs?v=58';
import { areas, kinds, serviceInfo, lineSegments, occupancyBand, routePath, hourLength, simulateHour } from './model.mjs?v=58';

const map = document.getElementById('map');
const terrain = document.getElementById('terrain');
const tracks = document.getElementById('tracks');
const geography = terrain.getContext('2d');
const rails = tracks.getContext('2d');
const vehicles = document.getElementById('trains');
const cab = vehicles.getContext('2d');
let width = 1;
let height = 1;
let ratio = 1;
export const camera = createCamera();
let routes = [];
let runningServices = [];
let drawing = [];
let crowding = null;
const mapStyle = getComputedStyle(map);
let state;
let terrainState = null;
let motion = railwayMotion();
let passengers = passengerMotion();
let flows;
let waiting = new Map();
let tracksDirty = true;
let congestionLineId = null;

function road(context, points) {
  context.beginPath();
  points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
}

function drawTerrain() {
  const ctx = geography;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.fillStyle='#e6eddc';
  ctx.fillRect(0,0,width,height);
  if (!state) return;
  const extent = cityBounds(state.city);
  const visible = camera.visible();
  const left = Math.max(extent.left,visible.left-12);
  const right = Math.min(extent.right,visible.right+12);
  const top = Math.max(extent.top,visible.top-12);
  const bottom = Math.min(extent.bottom,visible.bottom+12);
  const scale = camera.pixels();
  const p = camera.project;
  ctx.fillStyle='#d8e5ce';
  for (let i=0;i<32;i++) {
    const [x,y]=p(9+i*37%282,worldBounds.top+10+i*67%280);
    ctx.beginPath();
    ctx.ellipse(x,y,(9+i%12)*scale,(5+i%8)*scale,.3,0,2*Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle='#f7f9ec';
  ctx.lineCap='round';
  const spacing = 9*Math.max(1,Math.ceil(Math.max(right-left,bottom-top)/360));
  const sample = (min,max,step) => Array.from({length:Math.ceil((max-min)/step)+1},(_,i)=>Math.min(max,min+i*step));
  const columns = sample(left,right,spacing);
  const rows = sample(top,bottom,spacing);
  for (let y=Math.ceil(top/spacing)*spacing;y<=bottom;y+=spacing) {
    ctx.lineWidth=(y%(4*spacing)===0?.83:.4)*scale;
    road(ctx,columns.map(x=>p(x,y+Math.sin(x/24+y*.047)*2)));
    ctx.stroke();
  }
  for (let x=Math.ceil(left/spacing)*spacing;x<=right;x+=spacing) {
    ctx.lineWidth=(x%(4*spacing)===0?.83:.4)*scale;
    road(ctx,rows.map(y=>p(x+Math.sin(y/27+x*.034)*2,y)));
    ctx.stroke();
  }
  for(let i=0;i<325;i++) {
    const [x,y]=p(4+i*83%293,worldBounds.top+6+i*79%284);
    if(x<-10||x>width+10||y<-10||y>height+10) continue;
    ctx.fillStyle=['#bdcbb7','#cbd4bd','#d2d7bc'][i%3];
    ctx.fillRect(x,y,(.7+i%4*.24)*scale,(.7+i%6*.18)*scale);
  }
  for(const [key,{hill}] of Object.entries(state.city.map)) {
    if (!worldCenters[key]) continue;
    const [x,y]=p(hill.x,hill.y);
    ctx.beginPath();
    ctx.ellipse(x,y,hill.rx*scale,hill.ry*scale,0,0,2*Math.PI);
    ctx.fillStyle='#b8cda4';ctx.fill();
    ctx.strokeStyle='#97ad88';ctx.lineWidth=1;ctx.stroke();
  }
  for (const district of ['west','core','east']) {
    const water=state.city.map[district].water;
    if(!water.width)continue;
    road(ctx,sample(top,bottom,Math.max(4,spacing/2)).map(y=>p(riverAt(state.city,district,y),y)));
    ctx.lineWidth=(water.width+1)*scale;
    ctx.strokeStyle='#f4f8ee';ctx.stroke();
    ctx.lineWidth=water.width*scale;
    ctx.strokeStyle='#a2cfd8';ctx.stroke();
    ctx.lineWidth=Math.max(.6,scale*.2);
    ctx.strokeStyle='#c4e4e9';ctx.stroke();
  }
  if(state.city.crossRiver){const r=state.city.crossRiver;road(ctx,sample(left,right,Math.max(2,spacing/3)).map(x=>p(x,crossRiverAt(state.city,x))));ctx.lineWidth=r.width*scale;ctx.strokeStyle='#a2cfd8';ctx.stroke();}
  if (state.city.coast) {
    const shore = sample(left,right,Math.max(2,spacing/3)).map(x=>p(x,Math.min(visible.bottom+15,coastAt(state.city,x))));
    road(ctx,[...shore,p(right,visible.bottom+16),p(left,visible.bottom+16)]);
    ctx.closePath();
    ctx.fillStyle='#a2cfd8';
    ctx.fill();
    road(ctx,shore);
    ctx.lineWidth=Math.max(2,scale*.75);
    ctx.strokeStyle='#ecf4e3';
    ctx.stroke();
    ctx.fillStyle='#36697a';
    ctx.font='700 12px system-ui, sans-serif';
    ctx.fillText('바다',...p(218,109));
    for(const island of offshoreIslands(state.city)) {
    const [islandX,islandY] = p(island.x,island.y);
    ctx.beginPath();
    ctx.ellipse(islandX,islandY,island.rx*scale,island.ry*scale,0,0,2*Math.PI);
    ctx.fillStyle='#daead0';
    ctx.fill();
    ctx.strokeStyle='#f4eed5';
    ctx.lineWidth=Math.max(1,scale*.8);
    ctx.stroke();
    ctx.fillStyle='#456454';
    ctx.textAlign='center';
    ctx.fillText(island.name,islandX,islandY-island.ry*scale*.70);
    ctx.textAlign='start';
    }
  }
  if(state.city.lake){const l=state.city.lake;const [x,y]=p(l.x,l.y);ctx.beginPath();ctx.ellipse(x,y,l.rx*scale,l.ry*scale,0,0,2*Math.PI);ctx.fillStyle='#a2cfd8';ctx.fill();ctx.strokeStyle='#ecf4e3';ctx.lineWidth=2;ctx.stroke();}
  for(const key of Object.keys(worldCenters)) {
    const bounds=regionBounds(key);
    const [x,y]=p(bounds.left,bounds.top);
    const locked=!state.unlocked.includes(key);
    if(locked) {
      ctx.fillStyle='#e9eee3af';
      ctx.fillRect(x,y,bounds.width*scale,bounds.height*scale);
      ctx.strokeStyle='#a8b9a9';ctx.lineWidth=1;ctx.setLineDash([4,5]);
      ctx.strokeRect(x+.5,y+.5,bounds.width*scale-1,bounds.height*scale-1);ctx.setLineDash([]);
    }
    const [cx,cy]=p(worldCenters[key][0],bounds.top+9);
    ctx.font='700 12px system-ui, sans-serif';
    ctx.textAlign='center';
    ctx.fillStyle=locked?'#61736a':'#52695b';
    ctx.fillText(areas[key].name + (locked ? ' · '+areas[key].unlockDay+'일차 이후' : ''),cx,cy);
  }
}
function point(index) {
  const place = state.city.sites[index];
  return camera.project(place.x,place.y);
}
export function refreshCamera() {
  drawTerrain();
  tracksDirty = true;
}

function drawRoute(stops, color, dash = [], size = 4.5) {
  if (stops.length < 2) return;
  const path = stops.map(point);
  rails.lineCap = 'round';
  rails.lineJoin = 'round';
  rails.setLineDash(dash);
  road(rails, path);
  rails.strokeStyle = '#fafff2';
  rails.lineWidth = size + 3;
  rails.stroke();
  rails.strokeStyle = color;
  rails.lineWidth = size;
  rails.stroke();
  rails.setLineDash([]);
}

function drawSidings(line) {
  const stops = line.stops;
  for (const id of line.sidings ?? []) {
    const index = stops.indexOf(id);
    if (index <= 0 || index >= stops.length-1) continue;
    const here = point(id);
    const before = point(stops[index-1]);
    const after = point(stops[index+1]);
    const angle = Math.atan2(after[1]-before[1],after[0]-before[0]);
    rails.save();
    rails.translate(...here);
    rails.rotate(angle);
    rails.lineWidth = 2.5;
    rails.strokeStyle = '#756038';
    rails.lineCap = 'round';
    for (const side of [-1,1]) {
      rails.beginPath();
      rails.moveTo(-24,0);
      rails.quadraticCurveTo(-12,14*side,-6,14*side);
      rails.lineTo(6,14*side);
      rails.quadraticCurveTo(12,14*side,24,0);
      rails.stroke();
    }
    rails.restore();
  }
}

function drawTrain(train) {
  const { track,kind,color } = train.plan;
  const [x,y] = trackPoint(track,train.s,point);
  const tail = trackPoint(track,train.s-train.dir*.8,point);
  const nose = trackPoint(track,train.s+train.dir*.8,point);
  const angle = Math.atan2(nose[1]-tail[1],nose[0]-tail[0]);
  const offset = 14 * train.side;
  const left = x-Math.sin(angle)*offset;
  const top = y+Math.cos(angle)*offset;
  if (left < -28 || left > width+28 || top < -28 || top > height+28) return;
  cab.save();
  cab.translate(left,top);
  cab.rotate(angle);
  const half = 10+train.cars;
  cab.lineWidth = 4;
  cab.strokeStyle = train.side >= .7 ? '#ffcf69' : '#fff';
  cab.fillStyle = '#172b33';
  cab.beginPath();
  cab.roundRect(-half,-7,2*half,14,[4,6,6,4]);
  cab.stroke();
  cab.fill();
  cab.fillStyle = color;
  cab.fillRect(-half+3,3,2*half-7,2);
  cab.fillStyle = kind === 'express' ? '#ffda7e' : '#d9f4f2';
  for (let window = -half+4; window < half-9; window += 6) cab.fillRect(window,-3.5,4,3.5);
  cab.beginPath();
  cab.moveTo(half-8,-4);
  cab.lineTo(half-3,0);
  cab.lineTo(half-8,4);
  cab.closePath();
  cab.fill();
  cab.restore();
}

export function resizeMap(onResize) {
  const resize = () => {
    width = map.clientWidth;
    height = map.clientHeight;
    if (!width || !height) return;
    camera.resize(width,height);
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [terrain, tracks, vehicles]) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    drawTerrain();
    onResize();
  };
  new ResizeObserver(resize).observe(map);
}

export function resetTraffic() {
  motion = railwayMotion();
  passengers = passengerMotion();
  waiting = new Map();
}

export function expectedHourlyRiders() {
  return flows?.riders ?? 0;
}

export function setMap(nextState, stops, congestionLines) {
  if (terrainState !== nextState.city) resetTraffic();
  camera.setBounds(cityBounds(nextState.city));
  state = nextState;
  tracksDirty = true;
  congestionLineId = congestionLines?.length === 1 ? congestionLines[0].id : null;
  routes = nextState.lines;
  drawing = stops;
  const bySegment = new Map();
  for (const line of congestionLines ?? []) {
    for (const seg of lineSegments(nextState,line)) {
      const key = [seg.from,seg.to].sort((a,b)=>a-b).join(':');
      const previous = bySegment.get(key);
      if (!previous || (seg.load ?? -1) > (previous.load ?? -1)) bySegment.set(key,seg);
    }
  }
  crowding = congestionLines ? [...bySegment.values()].map(segment => {
    const band = segment.load !== null && segment.load >= 1.5 ? 'extreme' : segment.load !== null && segment.load >= 1 ? 'overload' : occupancyBand(segment.load);
    return { ...segment, color:mapStyle.getPropertyValue('--load-' + band).trim(), dash:band === 'unknown' ? [3,5] : [] };
  }) : null;
  terrainState = state.city;
  drawTerrain();
  runningServices = routes.flatMap(line => Object.keys(kinds).map(kind => serviceInfo(nextState,line,kind)))
    .filter(service => service.active);
  motion.configure(nextState,runningServices);
  flows = simulateHour(nextState);
  passengers.configure(flows,runningServices,affectedTargets(nextState,'station'),[100,125,150,175,200].includes(nextState.maxCrowding) ? nextState.maxCrowding/100 : nextState.allowOvercapacity ? 2 : 1);
}

function building(x,y,w,h,kind,index) {
  const [face,roof,side] = { home:['#bb674b','#f2d2ae','#975742'], shop:['#26756a','#b2e1cb','#235750'], office:['#476c92','#c4d9ec','#345476'] }[kind];
  const d = Math.max(4,w*.32);
  const v = 3;
  const polygon = (points,color) => {
    road(rails,points);
    rails.closePath();
    rails.fillStyle=color;
    rails.fill();
  };
  polygon([[x,y],[x+w+d+5,y-5],[x+w+d+2,y+3],[x+4,y+6]],'#36544b36');
  rails.fillStyle=face;
  rails.fillRect(x,y-h,w,h);
  polygon([[x,y-h],[x+d,y-h-v],[x+w+d,y-h-v],[x+w,y-h]],roof);
  polygon([[x+w,y-h],[x+w+d,y-h-v],[x+w+d,y-v],[x+w,y]],side);
  rails.fillStyle=index%2 ? '#ffefd3' : '#e8f0dc';
  for (let row=5; row<h-3; row+=5) {
    for (let col=3; col<w-3; col+=5) rails.fillRect(x+col,y-h+row,2.5,2.1);
  }
}
function showBuildings() {
  const size = Math.max(.45,Math.min(1.18,camera.pixels()/5.3));
  state.city.sites.forEach((site,id) => {
    if (!siteVisible(state,id)) return;
    const [x,y]=point(id);
    if (x<-55||x>width+55||y<-60||y>height+55) return;
    drawDistrict(rails,x+20*size,y-20*size,districtOf(id,site).kind,size);
    for(const lot of stationLots(state,id)) {
      const art = lotArt(lot.key);
      if(!art) continue;
      const [px,py]=camera.project(lot.x,lot.y);
      drawDistrict(rails,px,py,art,size*(art === 'landmark' ? 1.05 : .82));
    }
  });
  for (const plot of state.city.plots) {
    const entry = state.urban[plot.id];
    if (!entry) continue;
    const [x,y]=camera.project(plot.x,plot.y);
    if (x<-55||x>width+55||y<-55||y>height+55) continue;
    const scale = .65 + .35 * Math.min(1, entry.kind === 'office' ? .75 : entry.residents / entry.target);
    for (let index=0; index<entry.level+1; index+=1) {
      const height=({ home:20,shop:14,office:30 }[entry.kind] + index*3) * scale*size;
      building(x+(-18+index*10)*size,y+(index%2)*5*size,9*size,height,entry.kind,index);
    }
  }
}
function drawCrowdingSide({from,to,color,dash,load}) {
  const a = point(Math.min(from,to)), b = point(Math.max(from,to));
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<9) return;
  const ux=dx/length,uy=dy/length,offset=8,trim=Math.min(10,length*.22);
  const p=[a[0]+ux*trim-uy*offset,a[1]+uy*trim+ux*offset];
  const q=[b[0]-ux*trim-uy*offset,b[1]-uy*trim+ux*offset];
  rails.save();
  rails.lineCap='round';
  rails.setLineDash(dash);
  road(rails,[p,q]);
  rails.strokeStyle='#fafff2';rails.lineWidth=5.5;rails.stroke();
  rails.strokeStyle=color;rails.lineWidth=3.5;rails.stroke();
  rails.restore();
}
function drawTracks() {
  rails.setTransform(ratio, 0, 0, ratio, 0, 0);
  rails.clearRect(0, 0, width, height);
  if (!state) return;
  showBuildings();
  for (const seg of state.spareTracks ?? []) drawRoute([seg.from,seg.to],'#8b8075',[2,4],2);
  for (const line of routes) {
    const active = runningServices.some(service => service.line.id === line.id);
    drawRoute(routePath(line),line.color,active ? [] : [7,5]);
    for (const segment of line.track) {
      if (segment.mode === 'underground') drawRoute([segment.from,segment.to],'#394659',[2,5],1.3);
    }
    if (runningServices.some(service => service.line.id === line.id && service.kind === 'express')) drawRoute(line.stops.slice(line.stops.indexOf(line.expressStops[0]),line.stops.indexOf(line.expressStops.at(-1))+1),'#fff',[2,9],.8);
    drawSidings(line);
  }
  if (crowding) for (const seg of crowding) drawCrowdingSide(seg);
  if (drawing.length > 1) drawRoute(drawing,'#273e64',[3,7]);
}

function pedestrian(x,y,color,step=0) {
  cab.strokeStyle = '#f5f6e7';
  cab.lineWidth = 1.5;
  cab.beginPath();
  cab.moveTo(x-1,y+3);
  cab.lineTo(x-1.6-step,y+5);
  cab.moveTo(x+1,y+3);
  cab.lineTo(x+1.6+step,y+5);
  cab.stroke();
  cab.fillStyle = color;
  cab.fillRect(x-2,y-1,4,4.6);
  cab.fillStyle = '#f6c69f';
  cab.beginPath();
  cab.arc(x,y-2.4,2,0,Math.PI*2);
  cab.stroke();
  cab.fill();
}
const peopleColors = ['#a64f39','#2d627a','#675293','#2f7051','#a25f2d'];
const shownPeople = count => Math.min(8,Math.ceil(count/8));
function drawWaiting() {
  for (const [id,count] of waiting.entries()) {
    if (count < 1) continue;
    const [x,y] = point(id);
    if(x<-25||x>width+25||y<-25||y>height+25) continue;
    for (let i=0;i<shownPeople(Math.floor(count));i++) {
      pedestrian(x-14+(i%4)*6,y-12-Math.floor(i/4)*7,peopleColors[i%5]);
    }
  }
}
function drawBoarding(minutes) {
  for (const event of passengers.events()) {
    if (congestionLineId !== null && event.lineId !== congestionLineId) continue;
    const [x,y] = point(event.id);
    for (const [leaving,count] of [[false,event.boarding],[true,event.exiting]]) {
      for (let i=0;i<shownPeople(count);i++) {
        const progress = (minutes-event.when-i*.2)/3.1;
        if (progress < 0 || progress > 1) continue;
        const fraction = leaving ? 1-progress : progress;
        const horizontal = -19+(i%4)*8;
        const far = leaving ? 20 : -19-Math.floor(i/4)*7;
        pedestrian(x+horizontal*(1-fraction),y+far*(1-fraction),
          peopleColors[(i+(leaving ? 2 : 0))%5],Math.sin(progress*13)*.6);
      }
    }
  }
}

export function waitingAt(id) {
  return Math.floor(waiting.get(id) ?? 0);
}

export function drawMap(animationTime, onArrival) {
  if (tracksDirty) {
    drawTracks();
    tracksDirty = false;
  }
  cab.setTransform(ratio,0,0,ratio,0,0);
  cab.clearRect(0,0,width,height);
  if (!state) return;
  const minutes = animationTime / (hourLength/60);
  const inView = ([x,y]) => x >= 0 && x <= width && y >= 0 && y <= height;
  const lineVisible = id => congestionLineId === null || id === congestionLineId;
  const fleet = motion.advance(minutes,(train,id,dir,at) => {
    const { boarding,exiting } = passengers.arrive(train,id,dir,at,flows);
    if (lineVisible(train.plan.lineId) && inView(point(id))) onArrival?.(dir !== null,boarding || exiting);
  });
  passengers.advance(minutes);
  waiting = passengers.waiting();
  drawWaiting();
  let trainMoving = false;
  for (const train of fleet) {
    if (!lineVisible(train.plan.lineId)) continue;
    drawTrain(train);
    if (!trainMoving && train.station === null && inView(trackPoint(train.plan.track,train.s,point))) trainMoving = true;
  }
  drawBoarding(minutes);
  return trainMoving;
}
