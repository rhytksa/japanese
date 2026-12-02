import { durability, durabilityRisk, wearFactor } from './maintenance.mjs?v=60';
import { upkeep, inspectionRiskFactor, nightInspectionItems, nightInspectionRisk, defaultMaintenance } from './maintenance.mjs?v=60';
import { majorPenalty, minorIncidentPenalty, reportMajor, reportMinor, normalizeIncidents, affectedTargets, majorCooldown, stationIncidentScale } from './response.mjs?v=64';
import { activeFestival, planFestival } from './festival.mjs?v=60';
import { recordFinancePressure, dailyStationRequest, expireStationRewards, recordMetricHistory } from './career.mjs?v=60';
import { activeContract, normalizeContracts, expireContracts } from './contracts.mjs?v=60';
import { startDay, recordOperatingHour, rollDay } from './daily.mjs?v=60';
import { amenities, facilityKeys, facilitySatisfactionBonus } from './amenities.mjs?v=60';
import { averageFare, currentFare, currentExpressFare, fareDemand, satisfactionDemand, migrateSatisfaction, adjustSatisfaction, initialSatisfaction, recordServiceQuality, severeCongestion } from './economy.mjs?v=64';
import { districtTraffic } from './districts.mjs?v=34';
import { makeCity, randomSeed, distanceBetween, cityDemand, cityPopulation, growCity, takeComplaint, extendCity, coastAt, nameCitySites, revealCitySites, expandOutskirts, fillOlderOutskirts } from './city.mjs?v=60';

const site = (name, zone, type, x, y, demand, cost, area = 'core') =>
  ({ name, zone, type, x, y, demand, cost, area });

export const places = [
  site('솔마루','주거지','home',115,19,52,380),
  site('북문','업무지구','office',136,23,65,460),
  site('수목원','공원','leisure',167,17,38,360),
  site('동산','주거지','home',186,32,56,400),
  site('서시장','상권','shop',118,44,72,490),
  site('시청','도심','office',140,47,87,560),
  site('해온대','대학가','college',166,47,76,490),
  site('테크노밸리','업무지구','office',185,57,75,470),
  site('서호공원','공원','leisure',111,71,34,340),
  site('남부터미널','교통 중심지','hub',135,75,81,520),
  site('한빛마을','주거지','home',163,73,64,400),
  site('항구','상권','shop',184,79,51,410),
  site('새봄마을','주거지','home',22,23,82,425,'west'),
  site('서해온','업무지구','office',64,24,90,545,'west'),
  site('가람시장','상권','shop',30,52,86,465,'west'),
  site('메디컬타운','병원가','hub',72,49,92,570,'west'),
  site('호수마을','주거지','home',17,74,68,390,'west'),
  site('콘서트파크','문화지구','leisure',70,77,65,490,'west'),
  site('한울신도시','주거지','home',222,23,96,500,'east'),
  site('해온공항','교통 중심지','hub',273,24,128,660,'east'),
  site('센트럴몰','상권','shop',229,50,115,580,'east'),
  site('디지털단지','업무지구','office',273,48,110,590,'east'),
  site('별빛마을','주거지','home',223,73,85,435,'east'),
  site('아쿠아파크','문화지구','leisure',275,77,79,515,'east'),
  site('북해온역전','철도 거점','hub',136,-20,92,505,'north'),
  site('청솔마을','주거지','home',177,-24,58,340,'north'),
  site('숲빛수목원','관광지','leisure',121,-55,73,430,'north'),
  site('푸른산업단지','공장단지','office',178,-67,81,455,'north'),
  site('북쪽신도시','주거지','home',139,-84,78,385,'north'),
  site('해안광장','관광지','leisure',148,125,78,440,'south'),
  site('남빛주거지','주거지','home',181,125,72,365,'south'),
  site('남해온시장','상업지구','shop',123,155,89,460,'south'),
  site('물류항','항구','hub',176,163,84,490,'south'),
  site('해안공원','공원','leisure',144,183,63,380,'south')
];

export const areas = {
 core:{name:'도심'},
 south:{name:'남부',unlockDay:3,stations:4,riders:5000,desc:'역 4개 · 누적 승객 5,000명'},
 west:{name:'서부',unlockDay:7,stations:6,riders:15000,desc:'역 6개 · 누적 승객 15,000명'},
 east:{name:'동부',unlockDay:20,stations:10,transfers:500,desc:'역 10개 · 누적 환승 500명'},
 north:{name:'북부',unlockDay:15,stations:8,riders:30000,desc:'역 8개 · 누적 승객 30,000명'}
};

export const vehicles = {
  2: { cost:95, capacity:36 },
  4: { cost:165, capacity:72 },
  6: { cost:235, capacity:108 },
  8: { cost:300, capacity:144 }
};
export const kinds = { local:'완행', express:'급행' };
export const intervals = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
export const colors = ['#176ab1','#bf4532','#19725f','#8150a4','#8b5b0d','#b03a72','#216c8c','#508034','#a05429','#554db4'];
export const startCash = 4200;
export const gameMinutesPerSecond = 4;
export const capacityMultiplier = state => [100,125,150,175,200].includes(state.maxCrowding) ? state.maxCrowding/100 : state.allowOvercapacity ? 2 : 1;
export const minuteLength = 1000 / gameMinutesPerSecond;
export const hourLength = 60 * minuteLength;
export const sidingCost = 120;
export const platformDwell = 2.3;
export const roundMoney = value => Math.round(value * 1000) / 1000;
export const serviceKey = (id, kind) => id + ':' + kind;

const defaultService = (kind = 'local') => ({
  enabled:kind === 'local', interval:6, start:6, end:22, trains:[]
});
export const tutorialReward = 25;

export function tutorialStage(state) {
  if (Object.keys(state.stations).length<2) return 0;
  if (!state.lines.length) return 1;
  if (!state.lines.some(line=>line.services.local.trains.some(id=>state.fleet.some(train=>train.id===id)))) return 2;
  return state.riders>0 ? 4 : 3;
}

export function awardTutorialProgress(state) {
  const stage = tutorialStage(state);
  const advanced = stage-(state.tutorialMilestone ?? 0);
  if (advanced<=0) return;
  state.tutorialMilestone = stage;
  state.tutorialPoints = (state.tutorialPoints ?? 0)+advanced*tutorialReward;
}

const startingAreas = ['core'];
const emptyHour = () => ({ revenue:0, cost:0, riders:0, transfers:0, waiting:0, load:0, services:{}, segments:{}, boardings:{}, alightings:{}, arrivals:{}, unserved:{} });
export function newGame(seed = randomSeed(), name = '해온시', terrain='random') {
  const state = { version:3, fare:averageFare, satisfaction:initialSatisfaction, satisfactionRules:3, city:makeCity(places,seed,terrain), urban:{}, growth:{}, populationAreas:[...startingAreas], complaints:[], cash:startCash, hours:6, riders:0, transfers:0, waiting:0, revenue:0, cost:0,
    stations:{}, lines:[], fleet:[{ id:1,cars:2,purchasedAt:6 }], nextTrain:2, tutorialMilestone:0, responseCost:0, last:emptyHour(), ledger:[], unlocked:[...startingAreas],
    incidents:[], nextIncidentId:1, revealedSites:[], random:Math.floor(Math.random() * 2147483647) };
  state.city.name = name.replace(/[\p{Cc}\p{Cf}]/gu,'').trim() || '해온시';
  state.maintenance = {...defaultMaintenance};
  nameCitySites(state.city);
  state.initialPopulation = cityPopulation(state);
  state.today = startDay(state);
  dailyStationRequest(state);
  return state;
}

export function newLine(id, stops, track = [], circular = false, builtAt = 6) {
  return { id, circular, track, builtAt, sidings:[], name:(id + 1) + '호선', color:colors[id % colors.length], stops,
    expressStops:[], services:{ local:defaultService(), express:defaultService('express') } };
}

export function migrate(saved) {
  if (!saved?.stations || !Array.isArray(saved.lines) || !Array.isArray(saved.ledger)) return newGame();
  if (saved.version === 3) {
    saved.maintenance = saved.maintenance ? {trainInspections:Boolean(saved.maintenance.inspections),...saved.maintenance} : {...defaultMaintenance};
    saved.city = extendCity(saved.city,places);
    saved.city.name ??= '해온시';
    saved.unlocked = [...new Set([...(saved.unlocked??[]),'core',...Object.keys(saved.stations).map(id=>saved.city.sites[id]?.area).filter(Boolean)])];
    saved.populationAreas ??= [...saved.unlocked];
    saved.fare = currentFare(saved);
    migrateSatisfaction(saved);
    dateFleet(saved);
    normalizeContracts(saved);
    normalizeIncidents(saved);
    normalizeGrowth(saved);
    saved.today ??= startDay(saved,saved.hours%24 !== 0 || Boolean(saved.minute));
    return saved;
  }
  const state = { ...newGame(null), fleet:[], nextTrain:1, tutorialMilestone:undefined, ...saved, version:3, last:{ ...emptyHour(), ...saved.last } };
  state.city.name ??= '해온시';
  state.satisfactionRules = saved.satisfactionRules;
  migrateSatisfaction(state);
  state.today = startDay(state,state.hours%24 !== 0 || Boolean(state.minute));
  state.lines = saved.lines.map(old => {
    const track = old.stops.slice(0,-1).map((from,i) => ({ from,to:old.stops[i+1],mode:'surface' }));
    if (saved.version === 2) return { ...old, track };
    const line = newLine(old.id,old.stops,track);
    const local = line.services.local;
    local.enabled = Boolean(old.open);
    local.interval = old.interval;
    if (local.enabled) {
      const count = Math.max(1, Math.ceil(serviceMinutes(state,line,'local') / local.interval));
      for (let n = 0; n < count; n += 1) {
        const id = state.nextTrain++;
        state.fleet.push({ id, cars:4 });
        local.trains.push(id);
      }
    }
    return line;
  });
  dateFleet(state);
  normalizeContracts(state);
  state.incidents = saved.incidents;
  normalizeIncidents(state);
  normalizeGrowth(state);
  unlockAreas(state);
  state.populationAreas = [...state.unlocked];
  return state;
}

function normalizeGrowth(state) {
  state.city = extendCity(state.city,places);
  nameCitySites(state.city);
  fillOlderOutskirts(state.city);
  state.tutorialMilestone ??= tutorialStage(state);
  state.initialPopulation ??= startingAreas.reduce((sum,id)=>sum+state.city.map[id].base,0);
  for (const line of state.lines) line.builtAt ??= 6;
  state.lastMajorHour ??= Math.max(-24,...state.incidents.filter(event=>!event.minor).map(event=>event.startedAt));
  revealCitySites(state);
  dailyStationRequest(state);
}

function dateFleet(state) {
  for (const train of state.fleet) train.purchasedAt ??= state.hours;
}

export function usedTrainOffer(state,train) {
  const age = Math.max(0,Math.floor((state.hours-(train.purchasedAt ?? state.hours))/24));
  const rate = Math.max(20,80-age*2.5);
  const value = roundMoney(vehicles[train.cars].cost*rate/100);
  const assigned = trainAssignments(state).has(train.id);
  const broken = affectedTargets(state,'train').has(train.id);
  return { age,rate,value,assigned,broken };
}

export function stationName(state, id, includeSponsor = true) {
  const station = state.stations[id];
  const base = station?.name ?? (state.city.sites[id].name + '역');
  const sponsor = activeContract(state,id,'naming')?.company;
  return includeSponsor && sponsor ? base + ' · ' + sponsor : base;
}


export function unlockAreas(state) {
  const unlocked = [];
  const day = Math.floor(state.hours/24)+1;
  for (const [key, area] of Object.entries(areas)) {
    if (state.unlocked.includes(key) || day < (area.unlockDay ?? 1) || state.revenue < (area.revenue ?? 0) ||
      Object.keys(state.stations).length < (area.stations ?? 0) || state.transfers < (area.transfers ?? 0) || state.riders < (area.riders ?? 0)) continue;
    state.unlocked.push(key);
    unlocked.push(area.name);
  }
  return unlocked;
}

export function potential(state,id) {
  return stationMix(state,id).reduce((sum,[,weight]) => sum+weight,0);
}

export function distance(state,from,to) {
  return distanceBetween(state.city.sites[from],state.city.sites[to]);
}
function lengthOf(state,stops) {
  return stops.slice(1).reduce((length,id,i) => length + distance(state,stops[i],id),0);
}
export const routePath = line => line.circular ? [...line.stops,line.stops[0]] : line.stops;

export function duplicateRoute(state, stops, except = null, circular = false) {
  return state.lines.some(line => {
    if (line.id === except || Boolean(line.circular) !== circular || line.stops.length !== stops.length) return false;
    const length = stops.length;
    const offset = circular ? line.stops.indexOf(stops[0]) : 0;
    if (!circular) {
      return stops.every((id,i) => line.stops[i] === id) || stops.every((id,i) => line.stops[length-1-i] === id);
    }
    return offset >= 0 && [1,-1].some(dir =>
      stops.every((id,i) => line.stops[(offset+dir*i+length)%length] === id));
  });
}

export function extendedStops(line,side,additions) {
  return side === 'first' ? [...additions].reverse().concat(line.stops) : line.stops.concat(additions);
}

export function extendLine(line,side,additions,segments) {
  const stops = extendedStops(line,side,additions);
  if (line.expressStops.length) {
    const express = new Set(line.expressStops);
    line.expressStops = stops.filter(id => express.has(id));
  }
  line.track = side === 'first' ? [...segments].reverse().map(segment => ({ ...segment, from:segment.to, to:segment.from })).concat(line.track) :
    line.track.concat(segments);
  line.stops = stops;
}

export function nearestRouteEnd(state,stops,id) {
  if (!stops.length) return 'last';
  return distance(state,stops[0],id) < distance(state,stops.at(-1),id) ? 'first' : 'last';
}

export function prepareRouteDraft(state,draft) {
  const { original,side,stops,circular } = draft;
  const extending = original && side !== 'edit';
  const end = extending && stops.length ? nearestRouteEnd(state,original.stops,stops[0]) : null;
  const selected = extending ? extendedStops(original,end,stops) : stops;
  const newStations = [...new Set(selected)].filter(id=>!state.stations[id]);
  return { path:routePath({ stops:selected,circular:Boolean(circular) && selected.length >= 3 }),
    stops:selected, end, newStations, stationCost:newStations.reduce((cost,id)=>cost+state.city.sites[id].cost,0),
    valid:selected.length >= (circular ? 3 : 2) && (!extending || stops.length > 0 || circular) };
}

export function clockwiseDir(state,line) {
  const sum = routePath(line).slice(1).reduce((total,id,i) => {
    const a = state.city.sites[line.stops[i]];
    const b = state.city.sites[id];
    return total+a.x*b.y-b.x*a.y;
  },0);
  return sum >= 0 ? 1 : -1;
}

export function expressValid(line) {
  const stops = line.expressStops;
  return !line.circular && stops.length >= 2 && stops.length < line.stops.length &&
    line.stops.indexOf(stops.at(-1))-line.stops.indexOf(stops[0])+1 > stops.length &&
    stops.every((id, i) => line.stops.indexOf(id) >= 0 &&
      (i === 0 || line.stops.indexOf(id) > line.stops.indexOf(stops[i - 1])));
}
export function passingSections(line) {
  if (!expressValid(line)) return [];
  const sidings = line.sidings ?? [];
  return line.expressStops.slice(1).flatMap((to,i) => {
    const from = line.expressStops[i];
    const stations = line.stops.slice(line.stops.indexOf(from)+1,line.stops.indexOf(to));
    return stations.length ? [{ from,to,stations,siding:stations.find(id => sidings.includes(id)) }] : [];
  });
}

export function expressReady(line) {
  const sections = passingSections(line);
  return sections.length > 0 && sections.every(section => section.siding !== undefined);
}

function segmentsFor(state,line,kind,passingStops = []) {
  const stops = kind === 'local' ? routePath(line) : line.expressStops;
  return stops.slice(1).map((to,i) => {
    const from = stops[i];
    const physical = kind === 'local' ? [from,to] : line.stops.slice(line.stops.indexOf(from),line.stops.indexOf(to)+1);
    const hold = passingStops.includes(from) || passingStops.includes(to) ? .75 : 0;
    return { from,to,physical,minutes:1.4 * lengthOf(state,physical) + platformDwell + hold };
  });
}
export function serviceMinutes(state,line,kind) {
  return roundTripMinutes(segmentsFor(state,line,kind),line.circular);
}
function roundTripMinutes(segments,circular) {
  const minutes = segments.reduce((sum,leg) => sum + leg.minutes,0);
  return circular ? minutes : 3 + 2 * minutes;
}
export function inWindow(hour, { start, end }) {
  return start < end ? hour >= start && hour < end : start > end && (hour >= start || hour < end);
}
export function trainAssignments(state) {
  const assigned = new Map();
  for (const line of state.lines) {
    for (const [kind, service] of Object.entries(line.services)) {
      for (const id of service.trains) assigned.set(id, serviceKey(line.id, kind));
    }
  }
  return assigned;
}

export function serviceInfo(state, line, kind, time = state.hours, ignoreIncident = false) {
  const config = line.services[kind];
  const stops = kind === 'local' ? line.stops : line.expressStops;
  const blockedTrains = ignoreIncident ? new Set() : affectedTargets(state,'train');
  for (const train of state.fleet) if (durability(train)<=0 || (train.repairUntil??0)>time) blockedTrains.add(train.id);
  const assigned = config.trains.map(id => state.fleet.find(train => train.id === id)).filter(Boolean);
  const express = line.services.express;
  const ready = expressReady(line);
  const hasExpressTrain = express.trains.some(id => !blockedTrains.has(id) && state.fleet.some(train => train.id === id));
  const shared = kind === 'local' && ready && express.enabled && hasExpressTrain &&
    inWindow(time % 24,config) && inWindow(time % 24,express);
  const passing = shared ? passingSections(line).map(section => section.siding) : [];
  const segmentTimes = kind === 'local' || expressValid(line) ? segmentsFor(state,line,kind,passing) : [];
  const roundTrip = roundTripMinutes(segmentTimes,line.circular);
  const bothWays = !line.loopDirection || line.loopDirection === 'both';
  const clockwise = line.circular ? clockwiseDir(state,line) : 1;
  const loopDir = line.loopDirection === 'cw' ? clockwise : -clockwise;
  const required = Math.ceil(roundTrip / config.interval) * (line.circular && bothWays ? 2 : 1);
  const fleet = (line.circular ? assigned.slice(0,required).filter(train => !blockedTrains.has(train.id)) :
    assigned.filter(train => !blockedTrains.has(train.id)).slice(0,required));
  const scheduledTrains = Math.min(required,assigned.length);
  const wait = count => count ? Math.max(config.interval,roundTrip/count) : 0;
  let delayFactor = 1;
  if (!ignoreIncident) {
    if (affectedTargets(state,'track').has(line.id)) delayFactor = 1.65;
    else if (affectedTargets(state,'construction').has(line.id)) delayFactor = 1.3;
  }
  const capacityFor = (trains,headway) => headway ?
    Math.floor(trains.reduce((sum,train) => sum + vehicles[train.cars].capacity,0)*60/(trains.length*headway)) : 0;
  const directions = line.circular ? Object.fromEntries([1,-1].map((dir,index) => {
    const scheduled = assigned.slice(0,required).filter((_,i) => bothWays ? i%2 === index : dir === loopDir);
    const trains = scheduled.filter(train => !blockedTrains.has(train.id));
    const planned = wait(scheduled.length);
    const headway = wait(trains.length)*delayFactor;
    return [dir,{ fleet:trains,planned,headway,capacity:capacityFor(trains,headway) }];
  })) : null;
  const headway = directions ? Math.max(...Object.values(directions).map(dir => dir.headway)) : wait(fleet.length)*delayFactor;
  const plannedHeadway = directions ? Math.max(...Object.values(directions).map(dir => dir.planned)) : wait(scheduledTrains);
  const capacity = directions ? Math.max(...Object.values(directions).map(dir => dir.capacity)) : capacityFor(fleet,headway);
  const active = durability(line)>0 && (line.repairUntil??0)<=time && config.enabled && Boolean(capacity) && (kind === 'local' || ready) && inWindow(time % 24, config);
  const cost = active ? roundMoney(3 + lengthOf(state,routePath(line)) * .34 + 3.5 * Math.sqrt(10/headway) +
    fleet.reduce((sum, train) => sum + 2.3 + train.cars * .8, 0)) : 0;
  return { active, key:serviceKey(line.id, kind), line, kind, stops, assigned, fleet, capacity, headway, plannedHeadway, roundTrip, required, cost,
    directions, clockwise, segments:segmentTimes, passingDelay:passing.length * 3, delayFactor, blocked:assigned.filter(t=>blockedTrains.has(t.id)), reserve:assigned.filter(t=>!blockedTrains.has(t.id)&&!fleet.includes(t)) };
}

export function startOperation(state,preferredLine) {
  if (!state.lines.length) return { reason:'no-line' };
  const configured = state.lines.flatMap(line=>Object.keys(kinds).flatMap(kind=>{
    const config = line.services[kind];
    if (!serviceInfo(state,line,kind,config.start,true).active) return [];
    return [serviceInfo(state,line,kind,config.start)];
  }));
  if (configured.some(service=>service.active)) return {};
  if (configured.length) return {reason:'broken'};

  if (!state.fleet.length) return {reason:'no-train'};
  const broken = affectedTargets(state,'train');
  const working = state.fleet.filter(train=>!broken.has(train.id));
  if (!working.length) return {reason:'broken'};
  const assignments = trainAssignments(state);
  const available = working.find(train=>!assignments.has(train.id));
  const lines = [...state.lines].sort((a,b)=>Number(b.id===preferredLine)-Number(a.id===preferredLine));
  const eligible = lines.filter(line=>!line.services.local.manuallyStopped);
  if (!eligible.length) return {reason:'stopped'};
  const line = eligible.find(candidate=>candidate.services.local.trains.some(id=>working.some(train=>train.id===id)) || available);
  if (!line) return {reason:'assigned',line:eligible[0]};
  const config = line.services.local;
  const assigned = config.trains.some(id=>working.some(train=>train.id===id));
  if (!assigned) config.trains.unshift(available.id);
  config.enabled = true;
  return {line,train:assigned ? null : available};
}

export function scheduledService(state, time = state.hours) {
  return state.lines.some(line => Object.keys(kinds).some(kind =>
    line.services[kind].enabled && inWindow(time%24,line.services[kind]) && (kind==='local'||expressReady(line)) && line.services[kind].trains.some(id=>state.fleet.some(t=>t.id===id))));
}

export function nextServiceHour(state) {
  for (let time = state.hours+1; time < state.hours+24; time++) {
    if (scheduledService(state,time)) return time;
  }
  return null;
}

export function skipOffHours(state) {
  if (state.gameOver || scheduledService(state)) return null;
  const next = nextServiceHour(state);
  if (next === null) return null;
  const unlocked = [];
  const newSites = [];
  let alert = null;
  while (state.hours < next && !state.gameOver) {
    const result = advanceHour(state);
    unlocked.push(...result.unlocked);
    newSites.push(...result.newSites);
    alert = result.event ?? alert ?? result.minorEvent;
  }
  state.minute = 0;
  return { hour:state.hours,unlocked,newSites,alert };
}

const tripAffinity = {
  home:    { home:.05, office:1,    shop:.87, college:.84, hub:.62, leisure:.57 },
  office:  { home:.91, office:.17, shop:.62, college:.24, hub:.55, leisure:.31 },
  shop:    { home:.84, office:.49, shop:.24, college:.37, hub:.65, leisure:.40 },
  college: { home:.89, office:.34, shop:.60, college:.15, hub:.49, leisure:.46 },
  hub:     { home:.81, office:.72, shop:.65, college:.55, hub:.26, leisure:.57 },
  leisure: { home:.67, office:.31, shop:.55, college:.37, hub:.59, leisure:.20 }
};
function stationMix(state, id) {
  const place = state.city.sites[id];
  const weights = [[place.type,place.demand],...cityDemand(state,id)];
  for (const key of facilityKeys(state.stations[id])) {
    const item = amenities[key];
    if (item) weights.push([item.type,item.demand]);
  }
  for (const [otherId,other] of Object.entries(state.stations)) {
    if (Number(otherId) === id) continue;
    const proximity = 1-distance(state,id,Number(otherId))/3.2;
    if (proximity <= 0) continue;
    for (const key of facilityKeys(other)) {
      const item = amenities[key];
      if (item) weights.push([item.type,Math.round(item.demand*proximity*.55)]);
    }
  }
  return weights;
}
function affinity(from, to, hour) {
  const morning = hour >= 7 && hour < 10;
  const evening = hour >= 17 && hour < 20;
  let score = 0;
  let total = 0;
  for (const [origin, a] of from) {
    for (const [destination, b] of to) {
      const commute = (morning && origin === 'home' && ['office','college'].includes(destination)) ||
        (evening && destination === 'home' && ['office','college'].includes(origin));
      score += a * b * tripAffinity[origin][destination] * (commute ? 1.24 : 1);
      total += a * b;
    }
  }
  return score / total;
}
function timeDemand(hour) {
  if ((hour >= 7 && hour < 10) || (hour >= 17 && hour < 20)) return 1.34;
  if (hour < 6) return .16;
  if (hour >= 23) return .36;
  if (hour >= 21) return .59;
  return .93;
}

function buildGraph(services, closedStations, expressFare, multiplier = 1) {
  const nodes = [];
  const stops = new Map();
  function addEdge(from, to, minutes, leg = null) {
    nodes[from].edges.push({ to, minutes, leg });
  }
  for (const service of services) {
    const indexes = new Map();
    for (const id of service.stops) {
      const index = nodes.length;
      const waits = service.directions && Object.values(service.directions).map(entry => entry.headway).filter(Boolean);
      nodes.push({ index, id, service, wait:(waits?.length ? Math.min(...waits) : service.headway) / 2, edges:[] });
      indexes.set(id, index);
      if (!closedStations.has(id)) {
        if (!stops.has(id)) stops.set(id, []);
        stops.get(id).push(index);
      }
    }
    for (const { from, to, physical, minutes } of service.segments) {
      const forward = service.directions?.[1].capacity ?? service.capacity;
      const reverse = service.directions?.[-1].capacity ?? service.capacity;
      if (forward) addEdge(indexes.get(from), indexes.get(to), minutes, { service, capacity:forward, limit:forward*multiplier, remaining:forward*multiplier, from, to, physical, minutes });
      if (reverse) addEdge(indexes.get(to), indexes.get(from), minutes, { service, capacity:reverse, limit:reverse*multiplier, remaining:reverse*multiplier, from:to, to:from, physical:[...physical].reverse(), minutes });
    }
  }
  for (const entries of stops.values()) {
    for (const from of entries) {
      for (const to of entries) {
        if (from !== to) addEdge(from,to,6+nodes[to].wait+
          (nodes[to].service.kind==='express' && nodes[from].service.kind!=='express' ? expressFare/100 : 0));
      }
    }
  }
  return { nodes, stops, expressFare };
}

function routesFrom(graph, origin, needsSpace = false) {
  const { nodes, stops } = graph;
  const dist = Array(nodes.length).fill(Infinity);
  const previous = Array(nodes.length).fill(null);
  const done = new Uint8Array(nodes.length);
  for (const index of stops.get(origin) ?? []) {
    dist[index] = nodes[index].wait+(nodes[index].service.kind==='express' ? graph.expressFare/100 : 0);
  }
  for (let step = 0; step < nodes.length; step += 1) {
    let best = -1;
    for (let i = 0; i < nodes.length; i += 1) {
      if (!done[i] && dist[i] < (best === -1 ? Infinity : dist[best])) best = i;
    }
    if (best === -1) break;
    done[best] = 1;
    for (const edge of nodes[best].edges) {
      if (needsSpace && edge.leg?.remaining === 0) continue;
      const next = dist[best] + edge.minutes;
      if (next < dist[edge.to]) {
        dist[edge.to] = next;
        previous[edge.to] = { before:best, edge };
      }
    }
  }
  return destination => {
    let best = -1;
    for (const index of stops.get(destination) ?? []) {
      if (dist[index] < (best === -1 ? Infinity : dist[best])) best = index;
    }
    if (best === -1) return null;
    const legs = [];
    while (previous[best]) {
      const { before, edge } = previous[best];
      if (edge.leg) legs.unshift(edge.leg);
      best = before;
    }
    return legs.length ? legs : null;
  };
}

function journeyMinutes(path) {
  return path[0].service.headway/2 + path.reduce((sum,leg,i) =>
    sum + leg.minutes + (i && path[i-1].service.key !== leg.service.key ? 6+leg.service.headway/2 : 0),0);
}

function modeCompetition(state,path,origin,destination) {
  const length = distance(state,origin,destination);
  const a = state.city.sites[origin];
  const b = state.city.sites[destination];
  const busMinutes = 9+length*5.5;
  const coastal = [a,b].every(place => coastAt(state.city,place.x)-place.y <= 14);
  const alternatives = coastal ? Math.min(busMinutes,13+length*4.3) : busMinutes;
  return Math.max(.7,Math.min(1.12,1+(alternatives-journeyMinutes(path))*.006));
}

export function journeySatisfaction(km,minutes,transfers) {
  if (km>=4) return Math.max(0,Math.min(.18,(12+km*5-minutes-transfers*2)*.009));
  return -Math.min(.06,Math.max(0,minutes-(14+km*5))*.003);
}

function demandGroups(state, graph, time, ignoreFestival) {
  const hour = time%24;
  const festival = ignoreFestival ? null : activeFestival(state,time);
  const groups = [];
  const demandFactor = fareDemand(state) * satisfactionDemand(state);
  const activeStops = [...graph.stops.keys()];
  const profiles = new Map(activeStops.map(id => [id, stationMix(state,id)]));
  const potentials = new Map([...profiles].map(([id,weights]) => [id,weights.reduce((sum,[,weight]) => sum+weight,0)]));
  for (const origin of activeStops) {
    const route = routesFrom(graph, origin);
    const options = [];
    for (const destination of activeStops) {
      if (origin === destination) continue;
      const path = route(destination);
      if (!path) continue;
      const preference = affinity(profiles.get(origin), profiles.get(destination), hour);
      const weight = (festival?.station === destination ? 2 : 1) * districtTraffic(destination,hour,state.city.sites[destination]) * preference * Math.sqrt(potentials.get(destination)) / (1 + distance(state,origin,destination) * .12);
      const expressDemand = path.some(leg=>leg.service.kind==='express') ? 1/(1+graph.expressFare/2200) : 1;
      options.push({ origin, destination, path, weight, preference, competition:modeCompetition(state,path,origin,destination)*expressDemand });
    }
    if (!options.length) continue;
    const totalWeight = options.reduce((sum, option) => sum + option.weight, 0);
    const attraction = Math.max(...options.map(option => option.preference));
    const competition = options.reduce((sum,option) => sum+option.weight*option.competition,0)/totalWeight;
    const volume = (festival?.station === origin ? 2 : 1) * potentials.get(origin) * timeDemand(hour) * districtTraffic(origin,hour,state.city.sites[origin]) * Math.min(1.12, attraction) * demandFactor * competition;
    for (const option of options) {
      const wanted = Math.round(volume * option.weight * option.competition / (totalWeight*competition));
      if (wanted > 0) groups.push({ ...option, remaining:wanted });
    }
  }
  return groups;
}

function serve(state,legs,volume,totals,fare,expressFare) {
  const seats = Math.min(volume, ...legs.map(leg => leg.remaining));
  if (!seats) return 0;
  let previous;
  let lastLeg;
  const addPlatform = (records,id,leg) => {
    const key = platformKey(leg.service.line,leg.service.kind,id,leg.from,leg.to);
    records[key] = (records[key] ?? 0) + seats;
  };
  const boarded = [];
  const distinct = new Set();
  let expressService;
  for (const leg of legs) {
    leg.remaining -= seats;
    const service = totals.services[leg.service.key];
    if (leg.service.kind==='express') expressService ??= service;
    const load = (leg.limit - leg.remaining) / leg.capacity;
    if (load > service.load) {
      service.load = load;
      service.busiest = [leg.from,leg.to];
    }
    if (previous !== leg.service.key) {
      if (lastLeg) addPlatform(totals.alightings,lastLeg.to,lastLeg);
      addPlatform(totals.boardings,leg.from,leg);
      boarded.push(service);
      distinct.add(service);
      service.riders += seats;
    }
    previous = leg.service.key;
    lastLeg = leg;
  }
  addPlatform(totals.alightings,lastLeg.to,lastLeg);
  totals.arrivals[lastLeg.to] = (totals.arrivals[lastLeg.to] ?? 0)+seats;
  for (const service of distinct) service.revenue += (seats * fare / 10000) / distinct.size;
  const surcharge = expressService ? seats*expressFare/10000 : 0;
  if (expressService) expressService.revenue += surcharge;
  totals.revenue += seats*fare/10000+surcharge;
  totals.journeyQuality += seats*journeySatisfaction(distance(state,legs[0].from,lastLeg.to),journeyMinutes(legs),boarded.length-1);
  totals.riders += seats;
  totals.transfers += seats * (boarded.length - 1);
  return seats;
}

export const platformId = (lineId,kind,station,dir) => lineId + ':' + kind + ':' + station + ':' + dir;
function platformKey(line,kind,station,from,to) {
  const first = line.stops.indexOf(from);
  const last = line.stops.indexOf(to);
  const dir = line.circular ? ((first+1)%line.stops.length === last ? 1 : -1) : Math.sign(last-first);
  return platformId(line.id,kind,station,dir);
}

const segmentKey = (from,to) => from + ':' + to;

function recordSegments(graph) {
  const lines = {};
  for (const node of graph.nodes) {
    for (const { leg } of node.edges) {
      if (!leg) continue;
      const segments = lines[leg.service.line.id] ??= {};
      for (const [index,from] of leg.physical.slice(0,-1).entries()) {
        const key = segmentKey(from,leg.physical[index+1]);
        const direction = segments[key] ??= { count:0, capacity:0 };
        direction.count += leg.limit - leg.remaining;
        direction.capacity += leg.capacity;
      }
    }
  }
  return lines;
}

export function lineSegments(state,line) {
  const measured = state.last.segments?.[line.id];
  const rate = data => data?.capacity ? data.count / data.capacity : null;
  const path = routePath(line);
  return path.slice(0,-1).map((from,i) => {
    const to = path[i+1];
    const outbound = rate(measured?.[segmentKey(from,to)]);
    const inbound = rate(measured?.[segmentKey(to,from)]);
    const load = outbound === null ? inbound : inbound === null ? outbound : Math.max(outbound,inbound);
    return { from,to,outbound,inbound,load };
  });
}

export function peakOccupancy(segments) {
  return segments.reduce((peak,segment) => segment.load !== null && (peak === null || segment.load > peak) ? segment.load : peak,null);
}

export function occupancyBand(load) {
  if (load === null) return 'unknown';
  if (Math.round(load * 100) >= 90) return 'crowded';
  if (Math.round(load * 100) >= 60) return 'busy';
  return 'clear';
}

export function simulateHour(state, time = state.hours, ignoreIncident = false) {
  const totals = { ...emptyHour(),journeyQuality:0 };
  const fare = currentFare(state);
  const expressFare = currentExpressFare(state);
  const actives = state.lines.flatMap(line => Object.keys(kinds).map(kind => serviceInfo(state, line, kind, time, ignoreIncident)))
    .filter(service => service.active);
  for (const service of actives) {
    totals.services[service.key] = { riders:0, load:0, waiting:0, revenue:0, cost:service.cost, headway:service.headway, planned:service.plannedHeadway, target:service.line.services[service.kind].interval, crowdManaged:(state.crowdStaffUntil?.[service.line.id] ?? 0) > time };
    totals.cost += service.cost;
  }
  const closed = ignoreIncident ? new Set() : affectedTargets(state,'station');
  const graph = buildGraph(actives,closed,expressFare,capacityMultiplier(state));
  const groups = demandGroups(state,graph,time,ignoreIncident);

  // Give each origin–destination group one partial allocation before filling remaining space.
  for (const group of groups) group.remaining -= serve(state,group.path,Math.ceil(group.remaining/2),totals,fare,expressFare);
  for (const group of groups) {
    if (!group.remaining) continue;
    group.remaining -= serve(state,group.path,group.remaining,totals,fare,expressFare);
    if (group.remaining) {
      const alternate = routesFrom(graph, group.origin, true)(group.destination);
      if (alternate) group.remaining -= serve(state,alternate,group.remaining,totals,fare,expressFare);
    }
    totals.waiting += group.remaining;
    const first = group.path[0];
    totals.services[first.service.key].waiting += group.remaining;
    if (group.remaining > 0) {
      const key = platformKey(first.service.line,first.service.kind,first.from,first.from,first.to);
      totals.unserved[key] = (totals.unserved[key] ?? 0)+group.remaining;
    }
  }
  totals.segments = recordSegments(graph);
  totals.load = Math.max(0, ...Object.values(totals.services).map(service => service.load));
  totals.revenue = roundMoney(totals.revenue);
  totals.cost = roundMoney(totals.cost);
  return totals;
}

export function dailyForecast(state) {
  const daily = { ...emptyHour(), lines:{} };
  for (let hour = 0; hour < 24; hour += 1) {
    const result = simulateHour(state, hour, true);
    for (const field of ['riders','waiting','transfers','revenue','cost']) daily[field] += result[field];
    daily.load = Math.max(daily.load, result.load);
    for (const [key, stats] of Object.entries(result.services)) {
      const id = key.split(':')[0];
      const line = daily.lines[id] ??= { revenue:0, cost:0, riders:0, waiting:0, load:0 };
      for (const field of ['riders','waiting','revenue','cost']) line[field] += stats[field];
      line.load = Math.max(line.load, stats.load);
    }
  }
  daily.cost += upkeep(state).cost;
  return daily;
}
function random(state) {
  state.random = (Math.imul(state.random, 1664525) + 1013904223) >>> 0;
  return state.random / 4294967296;
}
function assetWear(state,asset,startedAt) {
  const age = Math.max(0,state.hours-startedAt)/24;
  return Math.min(1,age/90 + (asset.operatingHours ?? 0)/1500);
}

function majorEvent(state,active,services,population,hour) {
  const lines = [...new Set(active.map(service=>service.line))];
  const trains = [...new Set(active.flatMap(service=>service.fleet))];
  for (const line of lines) line.operatingHours = (line.operatingHours ?? 0)+1;
  for (const train of trains) train.operatingHours = (train.operatingHours ?? 0)+1;

  const streaks = {};
  const pendingCrowding = affectedTargets(state,'crowding');
  let worst = null;
  for (const service of active) {
    const result = services[service.key];
    if (!result || result.crowdManaged || !(severeCongestion(result) || result.load > 1) || pendingCrowding.has(service.line.id)) continue;
    streaks[service.key] = (state.congestionHours?.[service.key] ?? 0)+1;
    const severity = result.waiting + Math.max(0,result.load-1)*100;
    if (streaks[service.key]>=3 && (!worst || severity>worst.severity)) worst = { service,waiting:result.waiting,load:result.load,severity };
  }
  state.congestionHours = streaks;
  const stationCount=new Set(active.flatMap(service=>service.stops).filter(id=>!affectedTargets(state,'station').has(id))).size;
  if (!active.length || stationCount<2 || majorCooldown(state,stationCount)) return null;

  const lineWear = lines.map(line=>1-durability(line)/100);
  const trainWear = trains.map(train=>1-durability(train)/100);
  const wear = (Math.max(0,...lineWear)+Math.max(0,...trainWear))/2;
  const inspection = state.maintenance?.inspections ? inspectionRiskFactor : 1;
  const overload = capacityMultiplier(state)>1 ? Math.max(0,...Object.values(services).map(r=>r.crowdManaged ? 0 : r.load-1)) : 0;
  const crowding = worst ? Math.min(1,worst.severity/70) : 0;
  const populationRisk = Math.min(1.5,population/100000);
  const chance = Math.min(.40,Math.min(.056,.017+.010*populationRisk+.017*wear+.014*crowding)*(1+2.5*overload)*stationIncidentScale(stationCount));
  if (random(state)>=chance) return null;

  const candidate = (kind,target,label,weight,risk = 1) => ({kind,target,label,weight,risk});
  const pick = list => list[Math.floor(random(state)*list.length)];
  const events = lines.flatMap((line,i)=>{
    const tracks = line.track ?? [];
    const surface = tracks.filter(track=>track.mode === 'surface').length/Math.max(1,tracks.length);
    return [
      candidate('track',line.id,line.name+' '+pick(['선로 장애','신호기 작동 불량','분기기 장애','선로 이물질 발견']),durabilityRisk(line),
        inspection*nightInspectionRisk(state,'stations',hour,lineWear[i])),
      candidate('noise',line.id,line.name+' '+pick(['주민 소음 민원','심야 진동 민원','곡선구간 마찰음 신고']),(.04+surface*.65)*populationRisk)
    ];
  });
  for (const [i,train] of trains.entries()) {
    events.push(candidate('train',train.id,'차량 '+train.id+' '+pick(['고장','출입문 고장','제동장치 이상','전력장치 이상']),.8*durabilityRisk(train),
      (state.maintenance?.trainInspections ? inspectionRiskFactor : 1)*nightInspectionRisk(state,'trains',hour,trainWear[i])));
  }
  for (const id of new Set(active.flatMap(service=>service.stops))) {
    const station = state.stations[id];
    events.push(candidate('station',id,stationName(state,id,false)+' '+pick(['역사 설비 장애','승강장 안전설비 이상','역사 누전 신고','승강장 누수']),.25,
      inspection*nightInspectionRisk(state,'stations',hour,assetWear(state,station,station.builtAt ?? 6))));
  }
  if (worst) {
    const {line} = worst.service;
    events.push(candidate('crowding',line.id,line.name+(worst.load>1 ? ' 차내 과밀·안전 민원' : ' 혼잡으로 인한 미탑승 민원'),2+crowding*4));
  }
  const pending = new Set(state.incidents.filter(event=>!event.minor).map(event=>event.kind+':'+event.target));
  const available = events.filter(event=>!pending.has(event.kind+':'+event.target));
  let roll = random(state)*available.reduce((sum,event)=>sum+event.weight,0);
  for (const {weight,risk,...event} of available) {
    roll -= weight;
    if (roll<0) return (risk===1 || random(state)<risk) ? reportMajor(state,event) : null;
  }
  return null;
}

const minorEvents = [
  ['차내 음주 소동','승객 안내와 현장 정리가 진행 중입니다.','질서요원 파견',18,1],
  ['역 앞 집회로 출입구 혼잡','통행 안내로 출입구 주변의 혼잡을 정리하고 있습니다.','안내요원 추가 배치',20,2],
  ['승강장 기물 파손','파손된 구역을 통제하고 있습니다.','시설 긴급 복구',35,2],
  ['호우로 역사 일부 침수','물을 빼고 안전을 점검하고 있습니다.','배수 장비와 정비반 투입',44,3],
  ['차량 내 소란','객실 내 불편 신고가 접수됐습니다.','차량 안내요원 파견',17,1],
  ['냉난방 불편','객실 온도가 불편하다는 신고입니다.','냉난방 점검',22,2],
  ['안내방송 음량 민원','안내방송이 지나치게 크다는 신고입니다.','방송 음량 조정',12,1],
  ['교통카드 단말기 오류','일부 개찰구에서 결제가 지연됩니다.','단말기 점검',24,2],
  ['역사 청결 불량','대합실 쓰레기와 악취 신고입니다.','긴급 청소',16,1],
  ['분실물 신고','승객이 분실물을 찾고 있습니다.','분실물 수색 지원',10,1],
  ['환승 안내 혼선','환승 안내 표지가 이해하기 어렵다는 신고입니다.','안내 표지 개선',20,2],
  ['무단 광고물 부착','출입구 주변에 불법 광고물이 붙었습니다.','광고물 철거',15,1],
  ['객실 조명 불량','일부 객실 조명이 깜빡입니다.','조명 점검',25,2],
  ['화장실 이용 불편','화장실 관리 상태에 대한 신고입니다.','시설 정비',21,2],
  ['승강장 줄서기 갈등','승객 간 탑승 순서로 갈등이 발생했습니다.','질서요원 배치',19,1],
  ['보행약자 이동 불편','승객의 역사 내 이동 지원 요청입니다.','이동 지원요원 파견',18,1],
  ['출입구 빗물 유입','출입구 바닥이 미끄럽다는 신고입니다.','미끄럼 방지 조치',26,2]
];

function equipmentIncident(state,active,hour) {
  const equipment = Object.entries(nightInspectionItems).filter(([key,item])=>item.equipment && state.maintenance?.[key]);
  if (!equipment.length || !active.length) return null;
  const pending = new Set(state.incidents.map(event=>event.kind+':'+event.target));
  const stations = new Set(active.flatMap(service=>service.stops));
  const events = [...stations].flatMap(id=>{
    if (pending.has('station:'+id)) return [];
    const station = state.stations[id];
    const wear = assetWear(state,station,station.builtAt ?? 6);
    return equipment.filter(([key])=>!pending.has(key+':'+id)).map(([key,item])=>({
      key,item,id,risk:item.chance*(1+wear)*nightInspectionRisk(state,key,hour,wear)
    }));
  });
  const total = events.reduce((sum,event)=>sum+event.risk,0);
  if (!total) return null;
  const draw = random(state);
  const chance = Math.min(.15,total);
  if (draw>=chance) return null;
  let roll = draw/chance*total;
  for (const {key,item,id,risk} of events) {
    roll -= risk;
    if (roll<0) return reportMinor(state,{kind:key,target:id,label:stationName(state,id,false)+' · '+item.equipment,
      detail:item.detail,action:item.action,cost:item.repair,expires:state.hours+item.duration});
  }
  return null;
}

function assessDay(state,last) {
  const daily = upkeep(state);
  let quality = 0;
  let lines = 0;
  for (const line of state.lines) {
    const hours = Array.from({length:24},(_,hour)=>Object.keys(kinds).some(kind=>serviceInfo(state,line,kind,hour,true).active));
    const duration = hours.filter(Boolean).length;
    if (!duration) continue;
    const early = [5,6,7].filter(hour=>hours[hour]).length;
    const late = [21,22,23,0].filter(hour=>hours[hour]).length;
    quality += Math.max(-4,Math.min(2,(duration-16)*.30 + (early+late-4)*.30));
    lines++;
  }
  if ((lines || daily.stations) && !state.gameOver) adjustSatisfaction(state,(lines ? quality/lines : 0)+daily.quality,'첫차·막차 및 시설 관리 일일 평가');
  last.cost = roundMoney(last.cost+daily.cost);
  state.today.maintenanceCost = roundMoney(daily.cost);
  state.maintenanceCost = roundMoney((state.maintenanceCost ?? 0)+daily.cost);
}

export function advanceHour(state) {
  const hour = state.hours;
  const last = simulateHour(state);
  const active = Object.keys(last.services).length ? state.lines.flatMap(line => Object.keys(kinds)
    .map(kind=>serviceInfo(state,line,kind))).filter(service=>service.active) : [];
  for (const service of active) {
    const load=last.services[service.key]?.load??0;
    for (const train of service.fleet) train.durability=Math.max(0,durability(train)-(.2+.5*Math.max(0,load-1))*wearFactor(state,'trains',hour));
    service.line.durability=Math.max(0,durability(service.line)-.10*(6/Math.max(2,service.headway))*Math.max(1,service.fleet.reduce((s,t)=>s+t.cars,0)/Math.max(1,service.fleet.length)/2)*wearFactor(state,'stations',hour));
  }
  last.facilityBonus = facilitySatisfactionBonus(state,last.arrivals);
  last.journeyBonus = last.riders ? last.journeyQuality/last.riders : 0;
  recordServiceQuality(state,Object.values(last.services),last.facilityBonus,last.journeyBonus);
  if ((state.hours+1)%24 === 0) assessDay(state,last);
  const operating = scheduledService(state,hour);
  if (!operating) for (const event of state.incidents) {
    if (event.minor && Number.isFinite(event.expires)) event.expires += 1;
    if (!event.minor) event.startedAt = (event.startedAt ?? hour)+1;
  }
  const penalty = operating ? state.incidents.reduce((sum,event)=>event.minor ? sum : sum+majorPenalty(event,state.hours),0) : 0;
  if (penalty && !state.gameOver) adjustSatisfaction(state,-penalty,'미해결 중대 민원 누적');
  const expiredMinor = operating ? state.incidents.filter(entry=>entry.minor && entry.expires<=hour+1) : [];
  const minorPenalty = state.gameOver ? 0 : expiredMinor.filter(entry=>entry.penaltyOnExpiry).length*minorIncidentPenalty;
  if (expiredMinor.length) state.incidents = state.incidents.filter(entry=>!expiredMinor.includes(entry));
  if (minorPenalty) adjustSatisfaction(state,-minorPenalty,'미해결 소규모 민원 자동 종료');
  state.cash = roundMoney(state.cash + last.revenue - last.cost);
  state.revenue = roundMoney(state.revenue + last.revenue);
  state.cost = roundMoney(state.cost + last.cost);
  state.riders += last.riders;
  awardTutorialProgress(state);
  state.transfers += last.transfers;
  state.waiting += last.waiting;
  state.last = last;
  recordOperatingHour(state,last);
  recordFinancePressure(state,last);
  state.hours += 1;
  if (!state.gameOver) expireStationRewards(state);
  const contractsExpired = expireContracts(state);
  if (state.today.day !== Math.floor(state.hours/24)+1) state.scorePopulation = cityPopulation(state);
  rollDay(state);
  const unlocked = unlockAreas(state);
  const grew = state.hours % 24 === 0;
  if (grew) {
    growCity(state);
    planFestival(state);
    state.populationAreas = [...state.unlocked];
  }

  const newSites = grew || unlocked.length ? revealCitySites(state) : [];
  if (grew && !state.gameOver) newSites.push(...expandOutskirts(state));
  if (grew) dailyStationRequest(state);
  let event = null;
  let minorEvent = null;
  if (!state.gameOver && active.length && scheduledService(state,state.hours)) {
    const population = Math.max(0,cityPopulation(state));
    event = takeComplaint(state);
    if (!state.gameOver) event ??= majorEvent(state,active,last.services,population,hour);
    if (!state.gameOver && active.length) {
      minorEvent = equipmentIncident(state,active,hour);
      const overloaded = active.filter(s=>capacityMultiplier(state)>1 && last.services[s.key]?.load>1);
      const excess = Math.max(0,...overloaded.map(s=>last.services[s.key].load-1));
      const stationCount=new Set(active.flatMap(s=>s.stops)).size,trainCount=new Set(active.flatMap(s=>s.fleet.map(t=>t.id))).size;
      const baseMinor = Math.min(.80,.046*population/55000*(1+.065*Math.max(0,stationCount-4)+.015*Math.max(0,trainCount-2)));
      const minorRoll = minorEvent ? 1 : random(state);
      if (!minorEvent && minorRoll < baseMinor) {
        const excessEvent = false;
        const pool = excessEvent ? overloaded : active;
        const service = pool[Math.floor(random(state)*pool.length)];
        const station = service.stops[Math.floor(random(state)*service.stops.length)];
        const choices = excessEvent ? [
          ['차내 압박 불편','정원 초과로 승객 불편 신고가 접수됐습니다.','혼잡 안내요원 배치',28,2],
          ['출입문 주변 과밀','출입문 주변 승객 집중으로 안전 신고가 접수됐습니다.','승하차 질서 안내',30,2],
          ['혼잡으로 인한 승객 갈등','과밀 객실에서 승객 간 갈등이 발생했습니다.','질서요원 파견',24,1]
        ] : minorEvents;
        const [title,detail,action,cost,duration] = choices[Math.floor(random(state)*choices.length)];
        minorEvent = reportMinor(state,{target:station,label:stationName(state,station,false)+' · '+title,detail,action,cost,expires:state.hours+duration});
      }
      if (overloaded.length && random(state)<.4*excess) {
        const service=overloaded.sort((a,b)=>last.services[b.key].load-last.services[a.key].load)[0];
        const station=service.stops[Math.floor(random(state)*service.stops.length)];
        const title=['차내 압박 불편','출입문 주변 과밀','과밀 승객 갈등','과밀로 인한 승하차 지연'][Math.floor(random(state)*4)];
        const extra=reportMinor(state,{target:station,label:stationName(state,station,false)+' · '+title,detail:'정원 초과 객실의 안전 및 불편 신고입니다.',action:'혼잡 안내요원 배치',cost:28,expires:state.hours+2});
        minorEvent ??= extra;
      }
    }
  }
  recordMetricHistory(state);
  return { event, minorEvent, minorCleared:expiredMinor.length>0, minorPenalty, grew, unlocked, newSites, contractsExpired };
}
