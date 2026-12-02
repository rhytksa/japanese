import { adjustSatisfaction } from './economy.mjs?v=64';

const measures = {
  track:{
    title:'선로 정비반 투입', icon:'▤',
    problem:'선로 이상으로 이 노선의 운행 간격이 65% 길어졌습니다.',
    effect:'선로 점검과 긴급 보수를 마치고 정상 배차로 복귀합니다.',
    cost:() => 125
  },
  noise:{
    title:'방음 보강과 주민 협의', icon:'▥',
    problem:'열차 운행 소음에 대한 주민 신고가 접수됐습니다.',
    effect:'방음을 보강하고 민원을 종결합니다.',
    cost:() => 65
  },
  crowding:{
    title:'승강장 안전요원 투입', icon:'◎', category:'혼잡 민원',
    problem:'승객들이 열차에 타지 못해 승강장에 대기하고 있습니다.',
    effect:'3시간 동안 줄을 정리하고 탑승을 안내해 혼잡에 따른 만족도 하락을 줄입니다.',
    cost:() => 60
  },
  construction:{
    title:'임시 방음시설 설치', icon:'▥', category:'공사 소음 민원',
    problem:'소음 저감 조치가 끝날 때까지 노선의 배차 간격이 30% 길어집니다.',
    effect:'임시 방음시설을 설치하고 정상 배차로 복귀합니다.',
    cost:base => base*2
  },
  station:{
    title:'역 안전·정비반 출동', icon:'✚', category:'역 설비·안전',
    problem:'열차가 이 역을 통과합니다. 승하차와 환승은 복구 후 재개됩니다.',
    effect:'설비와 승강장을 점검하고 역을 다시 엽니다.',
    cost:() => 70
  },
  train:{
    title:'긴급 차량 정비반 투입', icon:'▣', category:'차량 고장',
    problem:'고장 난 열차가 운행에서 제외됐습니다.',
    effect:'현장 정비를 마치고 열차를 운행에 복귀시킵니다.',
    cost:() => 100
  }
};

export function incidentResponse(event) {
  if (event?.minor) return {title:event.action, icon:'!', problem:event.detail, effect:'현장 조치를 앞당겨 사건을 종료합니다.',cost:event.cost};
  const measure = measures[event?.kind];
  return measure ? { ...measure, ...(event.kind==='crowding' && event.label?.includes('과밀') ? {problem:'정원 초과로 객실 혼잡과 안전 불편 신고가 접수됐습니다.',effect:'3시간 동안 승하차 질서를 관리하고 혼잡 민원 위험을 낮춥니다.'} : {}), cost:measure.cost(event.cost) } : null;
}

export function majorPenalty(event,hour) {
  return Math.min(4,1.5+.2*Math.max(0,hour-(event.startedAt ?? hour)));
}

export function normalizeIncidents(state) {
  const events = state.incidents ?? [state.incident,state.minorIncident].filter(Boolean);
  let next = Math.max(state.nextIncidentId ?? 1,...events.map(event=>(event.id ?? 0)+1));
  for (const event of events) {
    event.id ??= next++;
    event.startedAt ??= event.minor ? Math.min(state.hours,event.expires-1) : state.hours;
  }
  state.incidents = events.sort((a,b)=>a.startedAt-b.startedAt || a.id-b.id);
  state.nextIncidentId = next;
  delete state.incident;
  delete state.minorIncident;
}

export const affectedTargets = (state,kind) => new Set(
  state.incidents.filter(event=>event.kind === kind).map(event=>event.target)
);

export function operatingStationCount(state,hour=state.hours) {
 const h=hour%24,ids=new Set();
 const blocked=affectedTargets(state,'train'),closed=affectedTargets(state,'station');
 for(const line of state.lines){
  if((line.durability??100)<=0||(line.repairUntil??0)>hour)continue;
  for(const [kind,s] of Object.entries(line.services)){
   const end=s.end===24?24:s.end;
   const inWindow=s.start<end?h>=s.start&&h<end:s.start>end&&(h>=s.start||h<end);
   if(!s.enabled||!inWindow||!s.trains.some(id=>state.fleet.some(t=>t.id===id&&!blocked.has(id)&&(t.durability??100)>0&&(t.repairUntil??0)<=hour)))continue;
   for(const id of (kind==='express'?line.expressStops:line.stops))if(!closed.has(id))ids.add(id);
  }
 }
 return ids.size;
}
export function stationIncidentScale(count){return count<=1?0:count<=3?.5:count===4?.8:1+.2*Math.floor((count-1)/5);}
export function majorCooldown(state,count=operatingStationCount(state)) {
 const last=state.lastMajorHour??-24,day=Math.floor(state.hours/24);
 const limit=Math.max(1,Math.ceil(count/10));
 const used=state.majorDay===day?(state.majorCount??0):(Math.floor(last/24)===day?1:0);
 return state.hours-last<Math.max(2,Math.floor(12/limit))||used>=limit;
}

export function reportMajor(state,event,minute=0) {
  if (affectedTargets(state,event.kind).has(event.target)) return null;
  const entry = { ...event,id:state.nextIncidentId++,startedAt:state.hours,startedMinute:minute };
  delete entry.expires;
  state.incidents.push(entry);
  const day=Math.floor(state.hours/24);
  state.majorCount=(state.majorDay===day?state.majorCount??0:0)+1;state.majorDay=day;
  state.lastMajorHour = state.hours;
  adjustSatisfaction(state,-(event.kind === 'track' ? 5 : 4),'중대 민원 접수');
  return entry;
}

export function reportMinor(state,event) {
  const entry = { ...event,id:state.nextIncidentId++,startedAt:state.hours,minor:true,penaltyOnExpiry:true };
  state.incidents.push(entry);
  adjustSatisfaction(state,-1,'소규모 민원 접수');
  return entry;
}

export const minorIncidentPenalty = 1.5;

export function responsePrices(event) {
  const cash = incidentResponse(event)?.cost ?? 0;
  return { cash, satisfaction:event.kind === 'track' ? 16 : 12, points:event.minor ? Math.round(cash*100) : Math.max(5000,Math.min(10000,Math.round(cash*100))) };
}

export function applyResponse(state,event) {
  if (event.kind === 'crowding') {
    (state.crowdStaffUntil ??= {})[event.target] = state.hours+3;
  }
  state.incidents = state.incidents.filter(entry=>entry.id !== event.id);
}
