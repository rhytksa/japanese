import { distance, platformDwell, routePath } from './model.mjs?v=49';

const stepMinutes = .05;
const separation = .675;
const approach = 7;
const terminalDwell = 1.5;

function trackFor(state,service) {
  const { line,kind } = service;
  const stops = kind === 'express' ? line.stops.slice(line.stops.indexOf(service.stops[0]),
    line.stops.indexOf(service.stops.at(-1))+1) : routePath(line);
  const positions = [0];
  stops.slice(1).forEach((id,i) => positions.push(positions[i] + 1.4 * distance(state,stops[i],id)));
  return { stops,positions,circular:Boolean(line.circular) };
}

function makePlan(service,track,train,index) {
  const line = service.line;
  const through = new Set(line.expressStops.length ? line.stops.filter(id => !line.expressStops.includes(id)) : []);
  const sidings = new Set((line.sidings ?? []).filter(id => through.has(id)));
  const dir = service.directions
    ? (service.directions[1].fleet.includes(train) ? 1 : -1) : (index%2 === 0 ? 1 : -1);
  const direction = service.directions?.[dir];
  const lap = direction ? direction.headway*direction.fleet.length : 0;
  return { track,dir,lap,lineId:line.id,kind:service.kind, color:line.color, regularStops:new Set(service.stops),sidings,
    offset:direction ? direction.fleet.indexOf(train) : Math.floor(index/2), headway:direction?.headway ?? service.headway, rest:terminalDwell + Math.max(0,(service.headway * service.fleet.length - service.roundTrip) / 2) };
}

function startVehicle(train,plan,now) {
  const dir = plan.dir;
  const station = dir === 1 ? 0 : plan.track.stops.length-1;
  const offset = (plan.track.circular ? plan.headway : Math.min(plan.headway,4)) * plan.offset + (plan.kind === 'express' ? 1.2 : 0);
  return { ...train,plan,dir,station,s:plan.track.positions[station],side:0,
    readyAt:now+offset,parked:true,retiring:false,yieldTo:null,visible:false };
}

function updatePlan(train,next) {
  if (!next || next.lineId !== train.plan.lineId || next.kind !== train.plan.kind) return false;
  const old = train.plan.track;
  if (old.circular !== next.track.circular || old.circular && train.dir !== next.dir) return false;
  const shift = next.track.stops.indexOf(old.stops[0]);
  if (shift < 0 || old.stops.some((id,i) => next.track.stops[shift+i] !== id)) return false;
  train.s += next.track.positions[shift];
  if (train.station !== null) train.station += shift;
  train.plan = next;
  return true;
}

function nextPlatform(train) {
  const { positions } = train.plan.track;
  if (train.dir === 1) return positions.findIndex(position => position > train.s + 1e-7);
  return positions.findLastIndex(position => position < train.s - 1e-7);
}

function mainTrack(train) {
  return !train.parked && train.side < .9;
}

function sameTrack(a,b) {
  return a.id !== b.id && a.plan.lineId === b.plan.lineId && a.dir === b.dir;
}

function nextExpress(train,others) {
  return others.find(other => sameTrack(train,other) && other.plan.kind === 'express' && !other.parked &&
    (train.s-other.s)*train.dir > .075 && (train.s-other.s)*train.dir < approach);
}

function platformHold(train,others,now) {
  const id = train.plan.track.stops[train.station];
  const freeSiding = !others.some(other => sameTrack(train,other) && other.station !== null &&
    other.plan.track.stops[other.station] === id && (other.yieldTo !== null || other.side > 0));
  if (train.plan.kind === 'local' && train.yieldTo === null && train.side === 0 && train.plan.sidings.has(id) && freeSiding) {
    train.yieldTo = nextExpress(train,others)?.id ?? null;
  }
  if (train.yieldTo !== null) {
    const express = others.find(other => other.id === train.yieldTo);
    if (express && sameTrack(train,express) && !express.parked && (express.s-train.s)*train.dir < separation) {
      train.side = Math.min(1,train.side + stepMinutes/.325);
      return true;
    }
    train.yieldTo = null;
  }
  if (train.side > 0) {
    const occupied = others.some(other => sameTrack(train,other) && mainTrack(other) && Math.abs(other.s-train.s) < separation);
    if (!occupied) train.side = Math.max(0,train.side - stepMinutes/.325);
    return true;
  }
  return now < train.readyAt;
}

function movementRoom(train,others) {
  let room = Infinity;
  for (const other of others) {
    if (!sameTrack(train,other) || !mainTrack(other)) continue;
    let gap = (other.s-train.s)*train.dir;
    if (train.plan.track.circular && gap < -1e-7) gap += train.plan.track.positions.at(-1);
    if (gap >= -1e-7) room = Math.min(room,Math.max(0,gap-separation));
  }
  return room;
}

function moveTrain(train,others,now,arrive) {
  if (train.parked) {
    if (train.retiring || now < train.readyAt || movementRoom(train,others) < stepMinutes) return;
    train.parked = false;
    if (!train.visible) {
      train.visible = true;
      train.readyAt = now + platformDwell;
      train.departAt = train.readyAt;
      if (train.plan.track.circular) train.anchorDepartAt = train.readyAt;
      arrive?.(train,train.plan.track.stops[train.station],null,now);
      return;
    }
    train.departAt = now;
  } else if (train.station !== null && platformHold(train,others,now)) return;

  const next = nextPlatform(train);
  if (next < 0) return;
  train.station = null;
  const { positions,stops,circular } = train.plan.track;
  const far = Math.abs(positions[next]-train.s);
  const boundary = next === 0 || next === stops.length-1;
  const terminal = !circular && boundary;
  const stopping = terminal || train.plan.regularStops.has(stops[next]);
  if (!train.departAt) train.departAt = now-1;
  const accelerate = Math.min(1,.35+(now-train.departAt)*3.4);
  const brake = stopping ? Math.min(1,.32+far*3.4) : 1;
  const span = Math.min(far,Math.min(movementRoom(train,others),stepMinutes * Math.min(accelerate,brake)));
  train.s += span * train.dir;
  if (stopping && span >= far-1e-7) {
    train.s = positions[next];
    train.station = next;
    train.readyAt = now + (terminal ? train.plan.rest : platformDwell);
    train.departAt = train.readyAt;
    const arrivalDir = train.dir;
    if (terminal) train.dir *= -1;
    if (circular && boundary) {
      train.station = next === 0 ? stops.length-1 : 0;
      train.s = positions[train.station];
      train.readyAt = Math.max(train.readyAt,train.anchorDepartAt+train.plan.lap);
      train.anchorDepartAt = train.readyAt;
      train.departAt = train.readyAt;
    }
    if (terminal || (circular && train.retiring)) train.parked = true;
    arrive?.(train,stops[next],arrivalDir,now);
  } else if (!stopping && span >= far-1e-7) train.s = positions[next];
}

export function railwayMotion() {
  let time = null;
  const trains = new Map();
  let desired = new Map();

  function configure(state,services) {
    desired = new Map();
    for (const service of services) {
      const track = trackFor(state,service);
      service.fleet.forEach((train,i) => {
        desired.set(train.id,{ train,plan:makePlan(service,track,train,i) });
      });
    }
    for (const [id,train] of trains) {
      const entry = desired.get(id);
      train.retiring = !updatePlan(train,entry?.plan);
      if (train.retiring && train.parked) trains.delete(id);
    }
  }

  function advance(to,arrive) {
    time ??= to;
    for (const [id,{ train,plan }] of desired) {
      if (!trains.has(id)) trains.set(id,startVehicle(train,plan,time));
    }
    while (time + stepMinutes <= to + 1e-7) {
      time += stepMinutes;
      const ordered = [...trains.values()].sort((a,b) => a.dir-b.dir || (b.s-a.s)*a.dir || a.readyAt-b.readyAt);
      for (const train of ordered) {
        moveTrain(train,ordered,time,arrive);
        if (train.retiring && train.parked) trains.delete(train.id);
      }
    }
    return [...trains.values()].filter(train => train.visible);
  }

  return { configure,advance };
}

export function trackPoint(track,progress,point) {
  const { stops,positions } = track;
  const length = positions.at(-1);
  const value = track.circular ? (progress%length+length)%length : Math.max(0,Math.min(length,progress));
  const index = Math.min(positions.length-2,positions.findLastIndex(pos => pos <= value));
  const a = point(stops[index]);
  const b = point(stops[index+1]);
  const part = (value-positions[index])/(positions[index+1]-positions[index]);
  return [a[0]+(b[0]-a[0])*part,a[1]+(b[1]-a[1])*part];
}
