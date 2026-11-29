import { adjustSatisfaction } from './economy.mjs?v=37';
import { cityPopulation, siteVisible } from './city.mjs?v=37';

export const expansionFees = { west:950, east:1700 };

export function goals(state) {
  return [
    ['첫 노선 개통',state.lines.length,1],
    ['철도역 5곳 건설',Object.keys(state.stations).length,5],
    ['누적 승객 3,000명',state.riders,3000],
    ['누적 환승 100명',state.transfers,100],
    ['서부·동부 개발',Object.keys(expansionFees).filter(key => state.unlocked.includes(key)).length,2]
  ];
}

export function recordFinancePressure(state,hour) {
  if (state.cash > -500) state.lossStreak = 0;
  else if (hour.cost > 0) {
    state.lossStreak = hour.revenue < hour.cost ? (state.lossStreak ?? 0)+1 : 0;
    if (state.lossStreak >= 3 && !state.gameOver && !state.freeMode) {
      state.gameOver = true;
      state.gameOverReason = 'finance';
    }
  }
}

export function scoreCard(state) {
  const stations = Object.keys(state.stations).length;
  const lines = state.lines.length;
  const reached = goals(state).filter(([,value,target]) => value >= target).length;
  const share = state.previousDay ? dailyShare(state.previousDay.riders,state.scorePopulation ?? cityPopulation(state)) : 0;
  return {
    goalPoints:reached*200, sharePoints:Math.round(share*1500),
    city:state.city.name, day:Math.floor(state.hours/24)+1, hour:state.hours%24, minute:state.minute ?? 0,
    playedSeconds:Math.floor((state.playedMs ?? 0)/1000), cash:state.cash, satisfaction:state.satisfaction, stations, lines,
    score:Math.max(0,Math.round(stations*100+lines*150+state.riders/10+state.transfers/4+
      state.satisfaction*5+state.cash/20+reached*200+share*1500+(state.tutorialPoints ?? 0)-(state.scoreSpent ?? 0)))
  };
}

export const satisfactionExchangeRate = 10000;

export function canResumeWithPoints(state) {
  return state.gameOver && state.gameOverReason === 'satisfaction' && !state.revivalUsed && !state.rankChoice && !state.rankKey;
}

export function satisfactionExchangeLimit(state) {
  return Number(Boolean(canResumeWithPoints(state) && scoreCard(state).score >= satisfactionExchangeRate));
}

export function exchangeSatisfaction(state,gain) {
  if (!Number.isInteger(gain) || gain<1 || gain>satisfactionExchangeLimit(state)) return false;
  state.scoreSpent = (state.scoreSpent ?? 0)+gain*satisfactionExchangeRate;
  state.revivalUsed = true;
  adjustSatisfaction(state,gain,'운영점수로 한 차례 운영 재개');
  state.gameOver = false;
  delete state.gameOverReason;
  delete state.finalScore;
  return true;
}

const dailyShare = (riders,population) => riders/Math.max(1,riders,Math.round(population*.32));

export function modeShare(state,population,metro=state.today.riders,minute=state.minute ?? 0) {
  const hours = state.hours%24 + minute/60;
  const transitTrips = Math.round(population*.32*hours/24);
  const competing = Math.max(0,transitTrips-metro);
  const ferry = state.city.coast ? Math.round(competing*.14) : 0;
  return { metro, bus:competing-ferry, ferry, share:metro ? metro/(metro+competing) : 0, perResident:population ? metro/population : 0 };
}

export function metricSnapshot(state) {
  return {hour:state.hours,satisfaction:state.satisfaction,cash:state.cash,
    net:state.last.revenue-state.last.cost,riders:state.riders,load:state.last.load*100,
    score:scoreCard(state).score,share:modeShare(state,cityPopulation(state),state.today.riders,0).share*100};
}

export function recordMetricHistory(state) {
  const history = (state.metricHistory ??= []);
  history.push(metricSnapshot(state));
  if (history.length>168) history.splice(0,history.length-168);
}

export const requestReward = { points:1, hours:0 };

export function dailyStationRequest(state) {
  const day = Math.floor(state.hours/24)+1;
  if (state.stationRequest?.day === day) return state.stationRequest;
  const sites = state.city.sites.flatMap((site,id)=>
    !state.stations[id] && siteVisible(state,id) && state.unlocked.includes(site.area) ? [id] : []);
  state.stationRequest = { day, id:sites.length ? sites[(day-1)%sites.length] : null, fulfilled:false };
  return state.stationRequest;
}

export function rewardStationRequest(state,id) {
  const request = dailyStationRequest(state);
  if (id !== request.id || request.fulfilled) return 0;
  request.fulfilled = true;
  const before = state.satisfaction;
  adjustSatisfaction(state,requestReward.points,'시민일보 역 신설 요청 달성 (+1점 영구 반영)');
  return Math.round((state.satisfaction-before)*10)/10;
}

export function expireStationRewards(state) {
  if (!state.stationRequestBonuses?.length) return;
  delete state.stationRequestBonuses;
}

export function expireStationRewards(state) {
  const bonuses = state.stationRequestBonuses ?? [];
  const expired = bonuses.filter(bonus=>bonus.expires<=state.hours);
  if (!expired.length) return;
  state.stationRequestBonuses = bonuses.filter(bonus=>bonus.expires>state.hours);
  adjustSatisfaction(state,0,'역 신설 만족도 보너스 종료');
}

export function cityNews(state) {
  const request = dailyStationRequest(state);
  const day = request.day;
  const candidate = state.city.sites[request.id];
  const stories = [];
  if (state.gameOver) stories.push(['철도 운영 중단', state.gameOverReason === 'satisfaction' ? '승객 만족도가 0점에 도달해 운영을 중단했습니다.' : '운영 적자와 누적 부채로 운영을 중단했습니다.']);
  if (state.festival) {
    const event = state.festival;
    stories.push([(state.stations[event.station]?.name ?? state.city.sites[event.station].name+'역')+' 주변 '+event.title,
      event.start%24+':00–'+event.end%24+':00. 행사 시간에 방문객과 승강장 혼잡이 늘어날 전망입니다.']);
  }
  for (const event of state.incidents) {
    stories.push([event.label,event.minor ? '현장 대응이 진행 중입니다.' : '시민들이 조치를 기다리고 있습니다.']);
  }
  if (candidate) stories.unshift([
    candidate.name+(request.fulfilled ? '역 신설 · 주민 요청 달성' : ' 주민들, 지하철역 신설 요청'),
    request.fulfilled ? '주민들이 역 신설을 반기고 있습니다.' :
      '오늘 이곳에 역을 지으면 만족도가 '+requestReward.points+'점 오릅니다.'
  ]);
  if (state.riders) stories.push(['시민들 “지하철이 생겨 이동이 편해졌어요”','누적 '+state.riders.toLocaleString('ko-KR')+'명이 지하철을 이용했습니다.']);
  if (!stories.length) stories.push(['새 철도 운영 계획 발표','시민들이 첫 노선을 기다리고 있습니다.']);
  return { day, stories, request };
}
