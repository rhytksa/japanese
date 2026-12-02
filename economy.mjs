export const averageFare = 1500;
export const minFare = 800;
export const maxFare = 3000;
export const fareStep = 100;
export const maxExpressFare = 1000;
export const initialSatisfaction = 75;

export function validFare(value) {
  return Number.isInteger(value) && value >= minFare && value <= maxFare && value % fareStep === 0;
}

export function currentFare(state) {
  return validFare(state.fare) ? state.fare : averageFare;
}

export function validExpressFare(value) {
  return Number.isInteger(value) && value >= 0 && value <= maxExpressFare && value % fareStep === 0;
}

export function currentExpressFare(state) {
  return validExpressFare(state.expressFare) ? state.expressFare : 300;
}

export function fareDemand(state) {
  const fare = currentFare(state);
  const premium = Math.max(0,Math.log(fare/1800));
  return (averageFare/fare)**.42 * Math.exp(-2.8*premium**2);
}

export function satisfactionDemand(state) {
  return .70 + (state.satisfaction ?? initialSatisfaction)*.004;
}

export function migrateSatisfaction(state) {
  if (state.satisfactionRules === 3) return;
  state.satisfaction ??= initialSatisfaction;
  if (!state.gameOver && state.satisfaction <= 5) {
    const recovery = 35-state.satisfaction;
    adjustSatisfaction(state,recovery,'만족도 규칙 개편에 따른 회복');
    if (Number.isFinite(state.today?.satisfactionBefore)) state.today.satisfactionBefore += recovery;
  }
  state.satisfactionRules = 3;
}

export function adjustSatisfaction(state,delta,reason) {
  const prior = state.satisfaction ?? initialSatisfaction;
  const bonus = (state.stationRequestBonuses ?? []).reduce((sum,entry)=>sum+entry.points,0);
  const base = Math.round(Math.max(-bonus,Math.min(100,(state.satisfactionBase ?? prior)+delta))*10)/10;
  if (bonus) state.satisfactionBase = base;
  else delete state.satisfactionBase;
  state.satisfaction = Math.round(Math.max(0,Math.min(100,base+bonus))*10)/10;
  state.satisfactionChange = Math.round((state.satisfaction-prior)*10)/10;
  state.satisfactionReason = reason;
  if (state.satisfactionChange !== 0 && reason) {
    const logs = (state.satisfactionLogs ??= []);
    const day = Math.floor((state.hours ?? 6)/24)+1;
    const hour = String((state.hours ?? 6)%24).padStart(2,'0')+':00';
    logs.unshift({ day, time:hour, change:state.satisfactionChange, reason });
    if (logs.length > 20) logs.length = 20;
  }
  if (state.satisfaction === 0 && !state.gameOver && !state.freeMode) {
    state.gameOver = true;
    state.gameOverReason = 'satisfaction';
  }
}

export function severeCongestion({ load, waiting, riders }) {
  return load >= 1.5 || (load >= .95 && waiting >= 8 && waiting >= (riders+waiting)*.1);
}

export function fareExpectations(state) {
  const strictness = Math.max(-1,Math.min(1,(currentFare(state)-averageFare)/1000));
  return {
    strictness,
    crowding: .90-.06*strictness,
    wait: 25-4*strictness,
    targetGap: 7-2*strictness,
    delayMinutes: 2-.4*strictness,
    delayRatio: .10-.02*strictness
  };
}

export function recordServiceQuality(state,services,facilityBonus = 0,journeyBonus = 0) {
  const standard = fareExpectations(state);
  let total = 0;
  let weight = 0;
  for (const service of services) {
    const { headway,planned,target,load,riders,waiting } = service;
    const passengers = riders+waiting;
    if (!passengers) continue;
    const delayed = headway-planned > Math.max(standard.delayMinutes,planned*standard.delayRatio);
    const longWait = headway > standard.wait || headway-target > Math.max(standard.targetGap,target*.45);
    const score = delayed ? -.95 :
      severeCongestion(service) && !service.crowdManaged ? -.60 :
      longWait ? -.45 : load >= standard.crowding ? -.15 : .55;
    const overloadPenalty = Math.max(0,load-1)*1.5;
    const waitingPenalty = .40*waiting/passengers*(service.crowdManaged?.5:1);
    total += (score-overloadPenalty-waitingPenalty)*passengers-.18*standard.strictness*riders;
    weight += passengers;
  }
  if (!weight) return;
  const change = total/weight+facilityBonus+journeyBonus;
  const reason = change<0 ? '혼잡·대기·운임을 고려한 승객 평가' :
    facilityBonus || journeyBonus ? '이동 시간과 역 주변 시설 이용 반영' : '노선별 수송 실적 반영';
  adjustSatisfaction(state,change,reason);
}