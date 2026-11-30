import { facilityKeys } from './amenities.mjs?v=58';
import { riverRegion, worldRegion } from './world.mjs?v=26';
import { reportMajor, majorCooldown } from './response.mjs?v=58';
const offsets = { west:0, core:100, east:200 };
const kinds = ['west','core','east'];
const plotLayout = [[22,34],[72,35],[26,59],[71,64],[43,13],[45,86]];
const plotNames = {
  west:['호숫가','서부 중앙','가람 남부','문화광장','서북 주거지','호수 남쪽'],
  core:['솔마루 남쪽','해온 동부','서시장 남쪽','강변 지구','북부 지구','남부 지구'],
  east:['한울 남쪽','공항 앞','센트럴 남쪽','동부 신도시','동북 지구','해안 지구']
};

export const development = {
  home:{ name:'주거단지', label:'주거', cost:155, population:760, jobs:25 },
  shop:{ name:'상업거리', label:'상업', cost:210, population:185, jobs:355 },
  office:{ name:'업무지구', label:'업무', cost:245, population:90, jobs:540 }
};
export const modes = { surface:'지상', underground:'지하' };

export function randomSeed() {
  return Math.floor(Math.random() * 4294967296);
}
function generator(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525,value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export const terrainTypes = ['하천','해안','군도','산악','평야','호수'];
export function makeCity(base, seed = null, requestedTerrain = 'random') {
  const random = generator(seed ?? 20261124);
  const integer = (minimum,maximum) => Math.floor(random() * (maximum - minimum + 1)) + minimum;
  const legacy = seed === null;
  const terrain = legacy ? '기존 지도' : terrainTypes.includes(requestedTerrain) ? requestedTerrain : terrainTypes[integer(0,terrainTypes.length-1)];
  const map = {};
  const plots = [];
  for (const area of kinds) {
    const offset = offsets[area];
    map[area] = {
      water:{ x:offset + (legacy ? {west:40,core:57,east:89}[area] : integer(23,77)),
        wave:legacy ? 6 : integer(terrain==='하천'?9:3,terrain==='하천'?20:12), phase:legacy ? .45 : random() * Math.PI * 2, width:legacy ? 4.8 : terrain==='평야'||terrain==='산악' ? integer(1,3) : integer(4,terrain==='하천'?12:8) },
      hill:{ x:offset + integer(27,74), y:integer(8,22), rx:terrain==='산악'?integer(20,33):terrain==='평야'?integer(3,7):integer(9,22), ry:terrain==='산악'?integer(17,28):terrain==='평야'?integer(3,6):integer(7,17) },
      base:legacy ? {west:13500,core:28000,east:16300}[area] : integer(16,32) * 1000
    };
    for (const [index,[x,y]] of plotLayout.entries()) {
      plots.push({ id:area + '-' + (index + 1), area, name:plotNames[area][index], x:offset + x + integer(-3,3), y:y + integer(-3,3) });
    }
  }
  const sites = base.filter(place => kinds.includes(place.area)).map(place => legacy ? { ...place } : ({
    ...place, x:Math.max(offsets[place.area]+8,Math.min(offsets[place.area]+92,place.x + integer(-17,17))), y:Math.max(7,Math.min(93,place.y + integer(-16,16))),
    demand:Math.round(place.demand * integer(88,115) / 100)
  }));
  const city = { seed, terrain, map, sites, plots, coast:legacy ? null : { offset:integer(-12,18), wave:integer(3,11), phase:random()*Math.PI*2, edge:integer(145,215), depth:terrain==='군도'?integer(152,175):terrain==='해안'?integer(165,192):integer(190,230), drop:terrain==='평야'||terrain==='산악'?integer(35,65):integer(80,115), islandX:integer(205,280), islandGap:integer(35,65), islandRx:integer(15,28), islandRy:integer(13,24) } };
  for (const point of [...plots,...(legacy ? [] : sites)]) {
    const river = riverAt(city,point.area,point.y);
    const margin = map[point.area].water.width ? map[point.area].water.width/2 + 3.1 : 0;
    const delta = point.x-river;
    if (Math.abs(delta) < margin) point.x = Math.round(river + (delta < 0 ? -margin : margin));
  }
  if(!legacy){
    const inland=['평야','산악','호수','하천'].includes(terrain);
    if(inland) city.coast=null;
    if(city.coast) city.coast.mirror=random()<.5;
    if(terrain==='하천') city.crossRiver={y:integer(35,65),wave:integer(12,25),phase:random()*6.28,width:integer(8,15)};
    if(terrain==='평야'&&random()<.5) city.crossRiver={y:integer(15,80),wave:integer(3,8),phase:random()*6.28,width:3};
    for(const area of kinds) if(terrain==='하천'||terrain==='평야'||terrain==='호수'||(terrain==='산악'&&area!=='core')||(terrain==='해안'&&area!=='core')) map[area].water.width=0;
  }
  if (!legacy && terrain==='호수') city.lake={x:integer(135,165),y:integer(35,65),rx:integer(11,18),ry:integer(10,17)};
  if (!legacy && terrain==='군도') city.extraIslands=[{x:integer(205,225),gap:integer(28,38),rx:11,ry:10,name:'해솔섬'},{x:integer(275,295),gap:integer(75,90),rx:13,ry:11,name:'별섬'}];
  const expanded = extendCity(city,base);
  if (!legacy) {
    for (const point of [...expanded.sites,...expanded.plots]) {
      const port = ['항구','물류항'].includes(point.name);
      if (point.area === 'south' && point.y > 132) point.x = Math.min(point.x,164);
      if (port && expanded.coast) point.y = Math.max(point.area==='south'?105:5,Math.min(point.area==='south'?195:95,Math.floor(coastAt(expanded,point.x))-3));
      else point.y = Math.min(point.y,Math.floor(coastAt(expanded,point.x))-5);
    }
  }
  if (!legacy) {
    const placed=[];
    for (const site of expanded.sites) {
      const original={x:site.x,y:site.y};
      const minX=site.area==='west'?5:site.area==='east'?205:105;
      const maxX=minX+90;
      const minY=site.area==='north'?-95:site.area==='south'?105:5;
      const maxY=minY+90;
      for(let tries=0;tries<60;tries++){
        const bank=riverAt(expanded,riverRegion(site.x),site.y);
        const valid=site.x>=minX&&site.x<=maxX&&site.y>=minY&&site.y<=maxY&&!isSea(expanded,site)&&Math.abs(site.x-bank)>expanded.map[riverRegion(site.x)].water.width/2+2&&placed.every(p=>Math.hypot(p.x-site.x,p.y-site.y)>10);
        if(valid)break;
        site.x=Math.max(minX,Math.min(maxX,original.x+integer(-26,26)));
        site.y=Math.max(minY,Math.min(maxY,original.y+integer(-24,24),Math.floor(coastAt(expanded,site.x))-4));
      }
      const valid=(x,y)=>!isSea(expanded,{x,y})&&Math.abs(x-riverAt(expanded,riverRegion(x),y))>expanded.map[riverRegion(x)].water.width/2+2&&placed.every(p=>Math.hypot(p.x-x,p.y-y)>8);
      if(!valid(site.x,site.y)) {
        let found=false;
        for(let y=minY;y<=maxY&&!found;y+=3)for(let x=minX;x<=maxX;x+=3)if(valid(x,y)){site.x=x;site.y=y;found=true;break;}
      }
      placed.push(site);
    }
  }
  if (!legacy) for(const plot of expanded.plots){
    if(!isSea(expanded,plot))continue;
    const low=plot.area==='south'?105:plot.area==='north'?-95:5;
    const high=low+90;
    const left=plot.area==='west'?5:plot.area==='east'?205:105;
    let found=false;
    for(let y=low;y<=high&&!found;y+=5)for(let x=left;x<=left+90;x+=5)if(!isSea(expanded,{x,y})){plot.x=x;plot.y=y;found=true;break;}
  }
  return expanded;
}

// Existing station IDs and coordinates stay fixed when the city gains its northern and southern districts.
export function extendCity(city,base) {
  if (city.map.north && city.map.south && city.sites.length >= base.length) return city;
  const random = generator((city.seed ?? 20261124) ^ 0x1340736);
  const integer = (minimum,maximum) => Math.floor(random() * (maximum-minimum+1))+minimum;
  const map = { ...city.map };
  const plots = [...city.plots];
  for (const [area,top,names] of [
    ['north',-100,['북역전 부지','청솔 언덕','숲빛 광장','북산업 부지','북서 공터','청솔 공터']],
    ['south',100,['해안광장 부지','남빛 주거 부지','시장 공터','항만 부지','남쪽 초지','해안 지구']]
  ]) {
    if (map[area]) continue;
    map[area] = { water:map.core.water, hill:{ x:integer(127,174),y:top+integer(14,36),rx:integer(10,16),ry:integer(9,15) },base:integer(12,21)*1000 };
    plotLayout.forEach(([x,y],i) => plots.push({ id:area+'-'+(i+1),area,name:names[i],
      x:100+x+integer(-3,3),y:top+y+integer(-3,3) }));
  }
  const expanded = { ...city,map,plots,sites:[...city.sites] };
  for (const place of base.slice(city.sites.length)) {
    const y=place.y+integer(-13,13);
    const bank=riverAt(expanded,'core',y);
    const x=Math.max(108,Math.min(192,place.x+integer(-15,15)));
    const offset=x-bank;
    expanded.sites.push({ ...place,y,x:Math.abs(offset)<6 ? Math.round(bank+(offset<0?-6:6)) : x });
  }
  return expanded;
}

export function coastAt(city,x) {
  if (!city.coast) return Infinity;
  if(city.coast.mirror)x=300-x;
  const slope = Math.max(0,Math.min(1,(x-(city.coast.edge??166))/20));
  const depth = (city.coast.depth??195)-(city.coast.drop??107)*slope+Math.max(0,-x)*1.4;
  return depth+city.coast.offset+Math.sin(x/13+city.coast.phase)*city.coast.wave;
}

export function offshoreIsland(city) {
  if (!city.coast) return null;
  const rawX = city.coast.islandX ?? 220+Math.round(city.coast.offset);
  const x=city.coast.mirror?300-rawX:rawX;
  return { x,y:Math.round(coastAt(city,x))+(city.coast.islandGap??52),rx:city.coast.islandRx??23,ry:city.coast.islandRy??18,name:'솔섬' };
}

export function offshoreIslands(city) { const main=offshoreIsland(city); return main?[main,...(city.extraIslands??[]).map(i=>{const x=city.coast.mirror?300-i.x:i.x;return {...i,x,y:coastAt(city,x)+i.gap};})]:[]; }

export const crossRiverAt=(city,x)=>city.crossRiver.y+Math.sin(x/36+city.crossRiver.phase)*city.crossRiver.wave;
export function isSea(city,point) {
  if(city.crossRiver&&Math.abs(point.y-crossRiverAt(city,point.x))<city.crossRiver.width/2)return true;
  if (city.lake && ((point.x-city.lake.x)/city.lake.rx)**2+((point.y-city.lake.y)/city.lake.ry)**2<=1) return true;
  if (point.y<coastAt(city,point.x)) return false;
  return !offshoreIslands(city).some(island=>((point.x-island.x)/island.rx)**2+((point.y-island.y)/island.ry)**2<=1);
}

export function riverAt(city, area, y) {
  const water = city.map[area].water;
  return water.x + Math.sin(y / 29 + water.phase) * water.wave;
}

export function distanceBetween(a,b) {
  return Math.hypot((a.x - b.x) * 1.2, a.y - b.y) / 10;
}
function sampleSegment(a,b,count) {
  return Array.from({ length:count + 1 },(_,i) => ({ x:a.x + (b.x-a.x)*i/count, y:a.y + (b.y-a.y)*i/count }));
}
function within(a,b,radius) {
  return distanceBetween(a,b) <= radius;
}

export function cityPopulation(state, area) {
  const districts = area ? [area] : (state.populationAreas ?? state.unlocked);
  return districts.reduce((sum,id) => sum + state.city.map[id].base + (state.growth[id] ?? 0),0) +
    state.city.plots.filter(plot => districts.includes(plot.area)).reduce((sum,plot) => sum + (state.urban[plot.id]?.residents ?? 0),0);
}

export function developmentOffer(state,plot,kind) {
  const current = state.urban[plot.id];
  const level = (current?.level ?? 0) + 1;
  if (!development[kind] || current && current.kind !== kind || level > 3) return null;
  const profile = development[kind];
  return { level, cost:Math.round(profile.cost * (1 + (level - 1) * .55)),
    target:profile.population * level, jobs:profile.jobs * level };
}

export function addDevelopment(state,plot,kind,offer) {
  const old = state.urban[plot.id];
  state.urban[plot.id] = {
    kind, level:offer.level, target:offer.target, jobs:offer.jobs,
    residents:old?.residents ?? 0
  };
}

const peripheralWaves = [
  { day:3, population:450, sites:[14,21,26,31] },
  { day:6, population:1300, sites:[16,22,27,32] },
  { day:10, population:2600, sites:[17,23,28,33] }
];
const stationGrowthSlowdown = 7;
const siteGrowthMultiplier=(state,point)=>Math.min(2,(point.area==='core'?1:1.2)+.2*Math.max(0,...state.city.plots.filter(p=>distanceBetween(p,point)<=4.8).map(p=>state.urban[p.id]?.level??0)));
const laterSites = new Set(peripheralWaves.flatMap(wave=>wave.sites));
const publicNames = {
  4:'서시장',6:'대학교',11:'항',13:'서부업무지구',14:'가람시장',
  19:'공항',24:'북부역전',31:'남부시장',32:'물류항'
};

export function nameCitySites(city) {
  const prefix = city.name.length > 1 ? city.name.replace(/시$/,'') : city.name;
  for (const [id,suffix] of Object.entries(publicNames)) {
    city.sites[id].name = prefix + suffix;
  }
}

export function siteVisible(state,id) {
  return Boolean(state.stations[id]) || !laterSites.has(id) || Boolean(state.revealedSites?.includes(id));
}

export function revealCitySites(state) {
  state.revealedSites ??= [];
  const day = Math.floor(state.hours/24)+1;
  const growth = cityPopulation(state)-state.initialPopulation;
  const newlyVisible = peripheralWaves.flatMap(wave=>wave.sites.filter(id=>{const point=state.city.sites[id],factor=siteGrowthMultiplier(state,point);return day-1>=(wave.day-1)*stationGrowthSlowdown/factor && growth>=wave.population*stationGrowthSlowdown/factor;})).filter(id=>state.unlocked.includes(state.city.sites[id].area) && !state.revealedSites.includes(id));
  state.revealedSites.push(...newlyVisible);
  return newlyVisible.filter(id=>!state.stations[id]);
}

const innerOrigins = [
  [
    {key:'inner-north',area:'core',name:'북도심',x:134,y:7},
    {key:'inner-east',area:'core',name:'동도심',x:163,y:92},
    {key:'inner-west',area:'core',name:'서도심',x:104,y:58},
    {key:'inner-south',area:'core',name:'남도심',x:124,y:88}
  ],
  [
    {key:'outer-north',area:'north',name:'북부',x:154,y:-11},
    {key:'outer-east',area:'east',name:'동부',x:207,y:56},
    {key:'outer-west',area:'west',name:'서부',x:86,y:56},
    {key:'outer-south',area:'south',name:'남부',x:122,y:115}
  ],
  [
    {key:'outer-north',area:'north',name:'북부',x:158,y:-49},
    {key:'outer-east',area:'east',name:'동부',x:246,y:77},
    {key:'outer-west',area:'west',name:'서부',x:62,y:91},
    {key:'outer-south',area:'south',name:'남부',x:119,y:145}
  ]
];
const frontierOrigins = [
  {area:'north',name:'북부',x:148,y:-122,dx:0,dy:-42},
  {area:'east',name:'동부',x:319,y:42,dx:42,dy:0},
  {area:'west',name:'서부',x:-19,y:55,dx:-42,dy:0},
  {area:'south',name:'남부',x:150,y:218,dx:0,dy:42}
];
const diagonalOrigins=[
 {key:'nw',area:'west',requires:['west','north'],name:'서북부',x:56,y:-45,dx:-32,dy:-32},
 {key:'ne',area:'east',requires:['east','north'],name:'동북부',x:245,y:-45,dx:32,dy:-32},
 {key:'sw',area:'west',requires:['west','south'],name:'서남부',x:56,y:145,dx:-32,dy:32},
 {key:'se',area:'east',requires:['east','south'],name:'동남부',x:245,y:145,dx:32,dy:32}
];
const frontierTypes = [
  {district:'home',type:'home',zone:'주거지',name:'신도시',demand:87},
  {district:'shop',type:'shop',zone:'상업지구',name:'시장',demand:96},
  {district:'office',type:'office',zone:'업무지구',name:'업무지구',demand:105},
  {district:'factory',type:'office',zone:'공장단지',name:'산업단지',demand:92}
];

export function outskirtsProgress(state) {
  const previous = state.city.sites.reduce((tier,site)=>Math.max(tier,site.frontier ?? 0),0);
  const population = cityPopulation(state);
  const baseline = (state.populationAreas ?? state.unlocked).reduce((sum,area)=>sum+state.city.map[area].base,0);
  const threshold = (100+previous*1600)*stationGrowthSlowdown/(previous===0?1:1.2);
  return { previous, remaining:Math.max(0,threshold-(population-baseline)) };
}

function addFrontierSites(city,tier,origins) {
  const random = generator((city.seed ?? 20261124) ^ Math.imul(tier,0x913afe3));
  const prefix = city.name.length>1 ? city.name.replace(/시$/,'') : city.name;
  return origins.flatMap((origin,index)=>{
    const type = origin.island
      ? {district:origin.port ? 'port' : 'tourist',type:origin.port ? 'hub' : 'leisure',zone:origin.port ? '항구' : '관광지구',demand:96}
      : frontierTypes[(index+Math.floor((tier-1)/2))%frontierTypes.length];
    let x = origin.x+Math.floor(random()*7)-3;
    let y = origin.y+Math.floor(random()*7)-3;
    if (!origin.island) {
      const bank = riverAt(city,riverRegion(x),y);
      if (Math.abs(x-bank)<5) x = Math.round(bank+(x<bank ? -5 : 5));
      y = Math.min(y,Math.floor(coastAt(city,x))-8);
    }
    if(!origin.island){
      const valid=(a,b)=>!isSea(city,{x:a,y:b})&&(!city.map[riverRegion(a)].water.width||Math.abs(a-riverAt(city,riverRegion(a),b))>city.map[riverRegion(a)].water.width/2+2)&&city.sites.every(p=>Math.hypot(p.x-a,p.y-b)>9);
      if(!valid(x,y)){let found=false;for(let radius=5;radius<=30&&!found;radius+=5)for(let j=0;j<16;j++){const a=origin.x+Math.cos(j*Math.PI/8)*radius,b=origin.y+Math.sin(j*Math.PI/8)*radius;if(valid(a,b)){x=a;y=b;found=true;break;}}if(!found)return [];}
    }
    const id = city.sites.length;
    const name = origin.island ? prefix+' '+origin.name : prefix+' '+origin.name+' '+tier+'지구 '+type.name;
    city.sites.push({ ...type,name,x,y,area:origin.area,frontier:tier,
      island:Boolean(origin.island),frontierKey:origin.key ?? origin.area,cost:440+Math.min(260,12*(tier-1)) });
    city.plots.push({ id:'frontier-'+tier+'-'+(origin.key ?? origin.area)+'-'+id,area:origin.area,
      x:x+(origin.island ? -1 : 9),y:y-9,name:origin.name+(origin.island ? '' : ' '+tier+'지구')+' 개발 부지' });
    return [id];
  });
}

export function fillOlderOutskirts(city) {
  if (city.sites.some(site=>site.frontier) && !city.sites.some(site=>site.frontierKey?.startsWith('inner-'))) {
    addFrontierSites(city,1,innerOrigins[0]);
  }
  // Older saves may already be beyond the island's opening stage.
  const tier = city.sites.reduce((latest,site)=>Math.max(latest,site.frontier ?? 0),0);
  const island = offshoreIsland(city);
  if (!island) return;
  for (const stage of [4,6]) {
    if (tier>=stage && !city.sites.some(site=>site.island && site.frontier===stage)) {
      addFrontierSites(city,stage,[islandOrigin(island,stage)]);
    }
  }
}

function islandOrigin(island,tier) {
  const port = tier===4;
  return { key:port ? 'island-port' : 'island-park',area:'south',name:island.name+(port ? '항' : ' 해양공원'),
    x:island.x+(port ? -8 : 9),y:island.y,island:true,port };
}

export function expandOutskirts(state) {
 const {city}=state, {previous,remaining}=outskirtsProgress(state),created=[];
 const growth=cityPopulation(state)-(state.populationAreas??state.unlocked).reduce((sum,k)=>sum+city.map[k].base,0);
 if(!remaining){
  const tier=previous+1, distance=Math.max(0,tier-4);
  const origins=[...(innerOrigins[previous]??frontierOrigins.map(o=>({...o,x:o.x+distance*o.dx,y:o.y+distance*o.dy})))];
  const island=offshoreIsland(city);
  if(island&&(tier===4||tier===6))origins.push(islandOrigin(island,tier));
  created.push(...addFrontierSites(city,tier,origins));
 }
 for(const origin of diagonalOrigins){
  if(!origin.requires.every(k=>state.unlocked.includes(k)))continue;
  const count=city.sites.filter(s=>s.frontierKey===origin.key).length;
  const point={...origin,x:origin.x+count*origin.dx,y:origin.y+count*origin.dy};
  if(growth>=(1000+count*1600)*stationGrowthSlowdown/siteGrowthMultiplier(state,point))created.push(...addFrontierSites(city,Math.max(1,previous),[point]));
 }
 for(const plot of [...city.plots]){
  const level=state.urban[plot.id]?.level??0;if(!level||!state.unlocked.includes(plot.area))continue;
  const key='development-'+plot.id;
  const count=city.sites.filter(s=>s.frontierKey===key).length;
  if(count>=level)continue;
  const progress=state.developmentStationProgress??={};
  progress[key]=(progress[key]??0)+1+.2*level;
  if(progress[key]<5)continue;
  const angle=(count+1)*2.4;
  const ids=addFrontierSites(city,Math.max(1,previous),[{key,area:plot.area,name:plot.name,x:plot.x+Math.cos(angle)*13,y:plot.y+Math.sin(angle)*13}]);
  if(ids.length){progress[key]=0;created.push(...ids);}
 }
 return created;
}

export function growCity(state) {
  for (const area of state.unlocked) {
    const built = state.city.sites.filter((site,id) => site.area === area && facilityKeys(state.stations[id]).length).length;
    const growth = state.growth[area] ?? 0;
    const connected = new Set(state.lines.flatMap(line=>line.stops).filter(id=>state.city.sites[id].area === area)).size;
    const base = state.city.map[area].base;
    const outskirts = state.city.sites.filter(site=>site.area===area && site.frontier).length;
    const growthLimit = Math.round(base*.18)+built*330+connected*180+outskirts*950;
    state.growth[area] = Math.min(growth+Math.round(base*.0025)+built*42+connected*24+outskirts*18,Math.max(growth,growthLimit));
  }
  for (const entry of Object.values(state.urban)) {
    const remaining = entry.target - entry.residents;
    if (remaining > 0) entry.residents += Math.min(remaining, Math.max(25, Math.round(remaining * .22)));
  }
}

export function cityDemand(state,id) {
  const site = state.city.sites[id];
  const baseGrowth = Math.min(16, Math.round((state.growth[site.area] ?? 0) / 115));
  const additions = baseGrowth ? [[site.type,baseGrowth]] : [];
  for (const plot of state.city.plots) {
    const current = state.urban[plot.id];
    const distance = distanceBetween(site,plot);
    if (!current || distance > 4.8) continue;
    const proximity = Math.max(.18,1 - distance / 5.5);
    const residents = Math.round(current.residents / 11 * proximity);
    const jobs = Math.round(current.jobs / 9 * proximity);
    if (residents) additions.push(['home',residents]);
    if (jobs) additions.push([current.kind === 'shop' ? 'shop' : 'office',jobs]);
  }
  return additions;
}

export function quoteTrack(state,stops,mode,permit = true) {
  const result = { mode, distance:0, base:permit ? 105 : 55, bridges:0, tunnels:0, waterTunnels:0, risk:0, segments:[] };
  for (const [index,from] of stops.slice(0,-1).entries()) {
    const to = stops[index+1];
    const a = state.city.sites[from];
    const b = state.city.sites[to];
    const distance = distanceBetween(a,b);
    const samples = sampleSegment(a,b,Math.max(12,Math.ceil(distance*8)));
    let crossing = 0;
    let hill = false;
    let residents = 0;
    const riverSides = new Map();
    let atSea = false;
    for (const point of samples) {
      const sea = isSea(state.city,point);
      if (sea && !atSea) crossing += 1;
      atSea = sea;
      const district = worldRegion(point.x,point.y);
      const river = riverRegion(point.x);
      const hillArea = state.city.map[district].hill;
      const bank = point.x - riverAt(state.city,river,point.y);
      const side = bank >= 0 ? 1 : -1;
      if (sea || !state.city.map[river].water.width) riverSides.clear();
      else {
        if (riverSides.has(river) && riverSides.get(river) !== side) crossing += 1;
        riverSides.set(river,side);
      }
      if (((point.x-hillArea.x)/hillArea.rx)**2 + ((point.y-hillArea.y)/hillArea.ry)**2 <= 1) hill = true;
      if (mode === 'surface') {
        const homes = state.city.sites.filter((site,id) => (site.type === 'home' || facilityKeys(state.stations[id]).includes('homes')) && within(site,point,.9)).length;
        const developed = state.city.plots.filter(plot => state.urban[plot.id] && within(plot,point,1.35))
          .reduce((total,plot) => total + state.urban[plot.id].level,0);
        residents = Math.max(residents,homes + developed);
      }
    }
    result.distance += distance;
    result.base += Math.round(distance * (mode === 'surface' ? 20 : 39));
    if (mode === 'surface') result.bridges += crossing;
    else result.waterTunnels += crossing;
    if (hill) result.tunnels += 1;
    result.risk = Math.max(result.risk,residents);
    result.segments.push({ from,to,mode,bridges:mode === 'surface' ? crossing : 0,waterTunnels:mode === 'underground' ? crossing : 0,tunnels:Number(hill) });
  }
  result.extra = result.bridges*80 + result.waterTunnels*105 + result.tunnels*(mode === 'surface' ? 95 : 65);
  result.cost = result.base + result.extra;
  return result;
}

export function complaint(state,line,quote) {
  if (!quote.risk) return;
  state.complaints.push({ kind:'construction', target:line.id, label:line.name + ' 지상 구간 소음 민원',
    cost:20 + 10 * quote.risk, duration:Math.min(6,2+quote.risk) });
}

export function takeComplaint(state,minute=0) {
  while (state.complaints.length && !state.gameOver && !majorCooldown(state)) {
    const event = reportMajor(state,state.complaints.shift(),minute);
    if (event) return event;
  }
  return null;
}
