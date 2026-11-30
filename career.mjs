import { adjustSatisfaction } from './economy.mjs?v=49';
import { cityPopulation, siteVisible } from './city.mjs?v=49';

export const expansionFees = { west:950, east:1700 };

export function goals(state) {
 const stations=Object.keys(state.stations).length, lines=state.lines.length;
 const connected=area=>Number(state.lines.some(l=>l.stops.some(id=>state.city.sites[id]?.area===area)));
 const facilities=Object.values(state.stations).reduce((s,a)=>s+(Array.isArray(a.buildings)?a.buildings.filter(Boolean).length:Number(!!a.facility)),0);
 const share=state.previousDay?dailyShare(state.previousDay.riders,state.scorePopulation??cityPopulation(state))*100:0;
 return [
 ['첫 노선 개통',lines,1,200,'건설'],['철도역 5곳 건설',stations,5,200,'건설'],['철도역 10곳 건설',stations,10,400,'건설'],['철도역 20곳 건설',stations,20,800,'건설'],['노선 5개 개통',lines,5,500,'건설'],
 ['누적 승객 3,000명',state.riders,3000,200,'수송·환승'],['누적 승객 10만 명',state.riders,100000,500,'수송·환승'],['누적 승객 100만 명',state.riders,1000000,1500,'수송·환승'],['누적 환승 100명',state.transfers,100,200,'수송·환승'],['누적 환승 10,000명',state.transfers,10000,500,'수송·환승'],
 ['첫 급행 운행',Number(!!state.goalExpress||Object.keys(state.last?.services??{}).some(k=>k.endsWith(':express'))),1,300,'운행·서비스'],['첫 순환선 운행',Number(!!state.goalLoop||state.lines.some(l=>l.circular&&Object.keys(state.last?.services??{}).some(k=>k.startsWith(l.id+':')))),1,300,'운행·서비스'],
 ['만족도 80점',state.satisfaction,80,300,'운행·서비스'],['만족도 95점',state.satisfaction,95,700,'운행·서비스'],['분담률 30%',share,30,400,'운행·서비스'],['분담률 50%',share,50,800,'운행·서비스'],
 ['누적 운영 순익 1억 원',Math.max(0,state.revenue-state.cost),10000,500,'재정'],['7일 연속 운영 흑자',state.profitStreak??0,7,500,'재정'],
 ...[['west','서부'],['east','동부'],['north','북부'],['south','남부']].map(([key,label])=>[label+' 개발',connected(key),1,200,'도시 개발']),
 ['전 지역 개발',['west','east','north','south'].reduce((s,k)=>s+connected(k),0),4,1000,'도시 개발'],
 ['주변 시설 10개',facilities,10,300,'시설·차량'],['주변 시설 30개',facilities,30,700,'시설·차량'],['차량 10대 보유',state.fleet.length,10,300,'시설·차량'],['차량 30대 보유',state.fleet.length,30,700,'시설·차량']
 ];
}
export function recordGoals(state) {
 const reached=state.achievedGoals??={};
 for(const [label,value,target,points] of goals(state))if(value>=target)reached[label]=points;
 if(Object.keys(state.last?.services??{}).some(k=>k.endsWith(':express')))state.goalExpress=true;
 if(state.lines.some(l=>l.circular&&Object.keys(state.last?.services??{}).some(k=>k.startsWith(l.id+':'))))state.goalLoop=true;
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
  const reached = goals(state).reduce((sum,[label,value,target,points])=>sum+((state.achievedGoals?.[label]||value>=target)?points:0),0);
  const share = state.previousDay ? dailyShare(state.previousDay.riders,state.scorePopulation ?? cityPopulation(state)) : 0;
  return {
    goalPoints:reached, sharePoints:Math.round(share*1500),
    city:state.city.name, day:Math.floor(state.hours/24)+1, hour:state.hours%24, minute:state.minute ?? 0,
    playedSeconds:Math.floor((state.playedMs ?? 0)/1000), cash:state.cash, satisfaction:state.satisfaction, stations, lines,
    score:Math.max(0,Math.round(stations*100+lines*150+state.riders/10+state.transfers/4+
      state.satisfaction*5+state.cash/20+reached+share*1500+(state.tutorialPoints ?? 0)-(state.scoreSpent ?? 0)))
  };
}

export const satisfactionExchangeRate = 10000;

export function canResumeWithPoints(state) {
  return state.gameOver && state.gameOverReason === 'satisfaction' && !state.revivalUsed && !state.rankChoice && !state.rankKey;
}

export function satisfactionExchangeLimit(state) {
  if (!canResumeWithPoints(state)) return 0;
  return Math.min(100, Math.floor(scoreCard(state).score / satisfactionExchangeRate));
}

export function exchangeSatisfaction(state,gain) {
  if (!Number.isInteger(gain) || gain<1 || gain>satisfactionExchangeLimit(state)) return false;
  state.scoreSpent = (state.scoreSpent ?? 0)+gain*satisfactionExchangeRate;
  state.revivalUsed = true;
  adjustSatisfaction(state,gain,'운영점수 '+gain+'만 점 환산으로 운영 재개');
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
  recordGoals(state);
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
