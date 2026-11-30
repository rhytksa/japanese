import { platformId, vehicles } from './model.mjs?v=49';

export function passengerMotion() {
  let queues = new Map();
  let events = [];
  let previous = null;

  let multiplier = 1;
  function configure(flows,services,closedStations,boardingMultiplier = 1) {
    multiplier = boardingMultiplier;
    const slots = new Map();
    for (const service of services) {
      for (const [index,id] of service.stops.entries()) {
        if (closedStations.has(id)) continue;
        for (const dir of [1,-1]) {
          if (service.directions ? !service.directions[dir].capacity :
              index+dir < 0 || index+dir >= service.stops.length) continue;
          const key = platformId(service.line.id,service.kind,id,dir);
          const existing = queues.get(key);
          const rate = ((flows.boardings[key] ?? 0) + (flows.unserved?.[key] ?? 0)) / 60;
          // Seed the platform with passengers who arrived before the first visible train.
          const count = existing?.count ?? Math.min(70,rate * Math.min(18,(service.directions?.[dir].headway ?? service.headway)/2));
          slots.set(key,{ id,rate,count });
        }
      }
    }
    queues = slots;
  }

  function advance(to) {
    const elapsed = Math.max(0,to-(previous ?? to));
    previous = Math.max(previous ?? to,to);
    for (const queue of queues.values()) queue.count = Math.min(999,queue.count+queue.rate*elapsed);
    events = events.filter(event => to-event.when < 6);
  }

  function arrive(train,id,arrivalDir,when,flows) {
    advance(when);
    const { lineId,kind } = train.plan;
    const key = platformId(lineId,kind,id,train.dir);
    const exitKey = platformId(lineId,kind,id,arrivalDir);
    const queue = queues.get(key);
    const exiting = arrivalDir === null ? 0 : Math.min(train.passengers ?? 0,
      Math.round((flows.alightings[exitKey] ?? 0) * train.plan.headway / 60));
    train.passengers = (train.passengers ?? 0)-exiting;
    if (train.parked && arrivalDir !== null) train.passengers = 0;
    const boarding = train.retiring || !queue ? 0 :
      Math.min(Math.floor(queue.count), Math.max(0,vehicles[train.cars].capacity*multiplier-train.passengers));
    if (queue) queue.count -= boarding;
    train.passengers += boarding;
    if (boarding || exiting) events.push({ id,when,lineId,boarding,exiting });
    return { boarding,exiting };
  }

  function waiting() {
    const result = new Map();
    for (const { id,count } of queues.values()) result.set(id,(result.get(id) ?? 0)+count);
    return result;
  }

  return { configure,advance,arrive,waiting,events:() => events };
}
