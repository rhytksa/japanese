import { durability, repairQuotes } from './maintenance.mjs?v=60';
import { maintenance, upkeep, inspectionRiskFactor, nightInspectionFactor, nightInspectionOffers } from './maintenance.mjs?v=60';
import { trackWork } from './track-work.mjs?v=62';
import { goals, expansionFees, scoreCard, modeShare, cityNews } from './career.mjs?v=60';
import { contractCompanies, contractDays, contractProducts, activeContract, contractOffer } from './contracts.mjs?v=60';
import { incidentResponse, responsePrices, majorPenalty, minorIncidentPenalty, affectedTargets } from './response.mjs?v=60';
import { amenities, facilityTiers, facilityAvailability, facilitySatisfactionRate, stationLots } from './amenities.mjs?v=60';
import { averageFare, minFare, maxFare, maxExpressFare, fareStep, currentFare, currentExpressFare, fareDemand, fareExpectations, satisfactionDemand } from './economy.mjs?v=60';
import { districtOf } from './districts.mjs?v=34';
import { modes, development, developmentOffer, cityPopulation, distanceBetween } from './city.mjs?v=60';
import {
  areas, vehicles, kinds, intervals, colors,
  stationName, potential, serviceInfo, serviceKey, trainAssignments, lineSegments, peakOccupancy, occupancyBand,
  expressReady, passingSections, sidingCost, routePath, usedTrainOffer, prepareRouteDraft, dailyForecast
} from './model.mjs?v=60';

export const fmt = new Intl.NumberFormat('ko-KR', { maximumFractionDigits:1 }).format;
export function moneyParts(value, withSign = false) {
  return [(withSign ? signed : fmt)(value),'만 원'];
}
export const money = (value, withSign = false) => moneyParts(value,withSign).join('');
export const signed = value => (value > 0 ? '+' : '') + fmt(value || 0);
export const signClass = value => value > 0 ? 'positive' : value < 0 ? 'negative' : '';
export const percent = value => Math.round(value * 100) + '%';
export const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[character]);
const checked = value => value ? ' checked' : '';
const disabled = value => value ? ' disabled' : '';
const selected = value => value ? ' selected' : '';
const heading = (title, subtitle) => (subtitle ? '<p class="eyebrow">' + subtitle + '</p>' : '') + '<h2>' + title + '</h2>';
const copy = text => '<p class="body-copy">' + text + '</p>';
const hint = text => '<p class="hint">' + text + '</p>';
const bankable = (value,id) => '<strong' + (id ? ' id="' + id + '"' : '') + ' class="' +
  signClass(value) + '">' + money(value,true) + '</strong>';
const row = (label, value) => '<div class="money-row"><span>' + label + '</span>' + value + '</div>';
const facts = (a, av, b, bv) => '<div class="fact-grid"><div><span>' + a + '</span><strong>' + av +
  '</strong></div><div><span>' + b + '</span><strong>' + bv + '</strong></div></div>';
const button = (text, action, value = '', className = 'secondary', off = false) =>
  '<button class="' + className + '" type="button" data-action="' + action + '" data-value="' +
  value + '"' + disabled(off) + '>' + text + '</button>';

export function trainLabel(train) {
  return '차량 ' + String(train.id).padStart(3, '0') + ' · ' + train.cars + '량';
}

export function lotView(state,lot) {
  const group = escapeHtml(stationName(state,lot.id,false)) + ' 주변';
  if (lot.key) {
    const item = amenities[lot.key];
    return (lot.key === 'landmark' ? '<div class="landmark-heading">'+heading(item.name,group)+'</div>' : heading(item.name,group)) +
      facts('상태','운영 중','잠재 수요','+' + item.demand + '명/시간') +
      copy('최종 하차 100명당 만족도 +'+item.arrivalBonus+'점') +
      button('연결 역 보기','return-station','','secondary full');
  }
  const population = cityPopulation(state);
  const sections = Object.entries(facilityTiers).map(([tier,section]) => {
    const tiles = Object.entries(amenities).filter(([,item])=>item.tier===tier).map(([key,item])=>{
      const { count,limit,matches,here,requiredPopulation } = facilityAvailability(state,key,population,lot.id);
      const unique = tier === 'landmark';
      const unavailable = !matches ? item.at.label+'에서만 건설 가능' :
        here ? '이 역에 이미 건설됨' :
        unique && count ? '이 도시에 이미 건설됨' :
        count >= limit ? '인구 '+fmt(requiredPopulation)+'명부터 건설 가능' :
        state.cash < item.cost ? '보유 자금 부족' : '';
      const details = unique ? '도시당 1곳' : '도시 '+count+'/'+limit+'곳';
      return '<button type="button" class="facility-tile'+(unique ? ' landmark-tile' : '')+'" data-action="build-on-lot" data-value="'+key+'"'+
        disabled(Boolean(unavailable) || state.gameOver)+'><span class="facility-tile-heading">'+
        '<span class="facility-symbol" aria-hidden="true">'+item.icon+'</span><strong>'+item.name+'</strong>'+
        '<span class="facility-price">'+money(item.cost)+'</span></span>'+
        '<small class="facility-tile-meta"><span>수요 +'+item.demand+'명/시간</span><span>'+details+'</span></small>'+
        '<small>하차 만족도 +'+item.arrivalBonus+'점/100명</small>'+
        (unavailable ? '<small>'+unavailable+'</small>' : '')+'</button>';
    });
    return '<section class="facility-section"><h3>'+section.label+'</h3><div class="facility-grid">'+tiles.join('')+'</div></section>';
  });
  return heading('주변 시설 건설',group) + copy('선택한 시설은 이 역의 빈 부지에 자동 배치됩니다.') + button('연결 역 보기','return-station','','secondary full') + sections.join('');
}

export function stationContracts(state,id,selections={}) {
  return Object.entries(contractProducts).map(([key,product]) => {
    const current = activeContract(state,id,key);
    const companies = contractCompanies(state,id,key);
    let body;
    if (current) {
      const day = Math.floor(current.expires/24)+1;
      const time = String(current.expires%24).padStart(2,'0') + ':00';
      body = '<strong class="contract-brand">' + escapeHtml(current.company) + '</strong>' +
        copy('계약 중 · ' + fmt(day) + '일차 ' + time + ' 만료' +
          (current.value === null ? '' : ' · 선지급 ' + money(current.value)));
    } else if (key === 'naming' && !companies.length) {
      body = hint('공원, 아파트 단지 등 주변 시설과 계약할 수 있습니다. 공항·버스터미널·철도역 자체는 병기권 대상에서 제외됩니다.');
    } else if (key === 'ads' && !companies.length) {
      body = hint('이 역을 지하철 노선에 연결하면 역사 광고를 계약할 수 있습니다.');
    } else {
      const demand = potential(state,id);
      const choice = selections[key] ?? {};
      const index = companies[choice.company] ? choice.company : 0;
      const days = contractDays.includes(choice.days) ? choice.days : contractDays[0];
      const sponsor = companies[index];
      body = '<div class="contract-sponsors">'+(key==='naming' ? companies.map((item,i)=>
        '<button type="button" class="secondary contract-sponsor" data-action="contract-company" data-value="'+key+':'+i+'" aria-pressed="'+(i===index)+'">'+escapeHtml(item.name)+'</button>').join('') : '<strong class="contract-brand">'+escapeHtml(sponsor.name)+'</strong>')+'</div>'+
        '<div class="contract-duration-grid">'+contractDays.map(d=>{
          const offer = contractOffer(state,id,key,index,d,demand);
          return offer ? '<button type="button" class="secondary contract-duration" data-action="contract-duration" data-value="'+key+':'+index+':'+d+'" aria-pressed="'+(d===days)+'"'+disabled(state.gameOver)+'><strong>'+d+'일</strong><b>+'+money(offer.value)+'</b><small>'+money(offer.value/d)+'/일</small></button>' : '';
        }).join('')+'</div>'+
        '<form class="contract-form contract-inline-confirm" data-form="station-contract" data-product="'+key+'"><input type="hidden" name="offer" value="'+index+':'+days+'"><button type="submit" class="secondary full"'+disabled(state.gameOver)+'>'+ (key==='naming' ? escapeHtml(sponsor.name)+' · ' : '')+days+'일 '+(key==='ads'?'광고 ':'')+'계약 체결</button></form>';

    }
    return '<section class="contract-card"><h3>' + product.title + '</h3>' + copy(product.description) + body + '</section>';
  }).join('');
}

function stationFacilityGrid(state,id) {
  const lots = stationLots(state,id);
  const used = lots.filter(lot=>lot.key).length;
  const demand = lots.reduce((sum,lot)=>sum+(amenities[lot.key]?.demand ?? 0),0);
  const bonus = Number((facilitySatisfactionRate(state.stations[id])*100).toFixed(3));
  return '<section class="station-facilities"><h3>주변 시설 <small>'+used+' / '+lots.length+'개</small></h3><div class="station-facility-grid">'+lots.map(lot=>{
    const item = amenities[lot.key];
    return '<button type="button" class="secondary station-facility-slot'+(item?' occupied':' empty')+'" data-action="'+(item?'view-station-facility':'open-lots')+'" data-value="'+lot.index+'">'+
      (item?'<strong><span aria-hidden="true">'+item.icon+'</span> '+escapeHtml(item.name)+'</strong><small>수요 +'+item.demand+'명/시간</small><small>하차 +'+item.arrivalBonus+'점/100명</small>':'<strong>＋</strong><small>빈 부지 · 시설 배치</small>')+'</button>';
  }).join('')+'</div><p class="station-facility-total">수요 +'+fmt(demand)+'명/시간 · 하차 만족도 +'+bonus+'점/100명</p>'+
  '</section>';
}

export function buildView(state,id,waiting=0,selections={}) {
  const place = state.city.sites[id];
  const station = state.stations[id];
  const district = districtOf(id,place);
  const title = heading(station ? escapeHtml(stationName(state,id,false)) : escapeHtml(place.name),district.label) +
    copy(district.detail);
  const extension = extendableLines(state,id).length ?
    button('노선 연장하기','extend-from-site','','secondary full') : '';
  if (!station) {
    return title + facts('기본 수요', place.demand + '명/시간', '역 건설비', money(place.cost)) +
      button('역 건설','build-station','','primary full') +
      extension + button('새 노선 만들기','start-draft-from-site','','secondary full',state.lines.length >= colors.length) +
      hint('주거지에서 상권, 업무지구, 대학가 등 목적지로 갈 수 있어야 수요가 생깁니다.');
  }
  const proposed = button('새 노선 만들기','start-draft-from-site','','secondary full',state.lines.length >= colors.length);
  const linked = state.lines.filter(line => line.stops.includes(id));
  const identity = '<form data-form="station-name" class="fare-form"><label>역 이름<input name="station-name" maxlength="24" required value="' +
    escapeHtml(stationName(state,id,false)) + '"></label><button type="submit" class="secondary">이름 저장</button></form>';
  return title + identity + facts('잠재 수요','<span id="station-potential">' + potential(state,id) + '명/시간</span>','승강장 대기',
    '<span id="station-waiting">' + fmt(waiting) + '명</span>') +
    '<div class="station-route-heading"><h3>연결 노선' + (linked.length > 1 ? ' · 환승역' : '') + '</h3>' +
    (linked.length ? '<div class="station-route-inline">'+extension+proposed+'</div>' : '') + '</div>' +
    '<div id="station-lines">' + stationLines(state,id,linked) + '</div>' + (!linked.length ? '<div class="station-route-actions">'+extension+proposed+'</div>' : '') +
    stationFacilityGrid(state,id) +
    '<div id="station-contracts">' + stationContracts(state,id,selections) + '</div>';
}

export function stationLines(state,id,linked=state.lines.filter(line => line.stops.includes(id))) {
  if (!linked.length) return hint('연결된 노선이 없습니다.');
  return '<div class="line-list station-line-list">' + linked.map(line => {
    const services = ['local',...(line.expressStops.includes(id) ? ['express'] : [])];
    const summary = services.map(kind => {
      const info = serviceInfo(state,line,kind);
      const status = info.active ? '배차 ' + fmt(info.headway) + '분' :
        !line.services[kind].enabled ? '운휴' :
        kind === 'express' && !expressReady(line) ? '대피선 필요' : '운행 대기';
      return kinds[kind] + ' ' + status;
    }).join(' · ');
    const endpoints = line.circular ? '순환선' : escapeHtml(stationName(state,line.stops[0],false)) + ' – ' + escapeHtml(stationName(state,line.stops.at(-1),false));
    return '<button class="line-choice" type="button" data-action="station-line" data-value="' + line.id + '">' +
      '<span class="line-summary"><i class="line-dot" style="--route:' + line.color + '"></i>' + escapeHtml(line.name) +
      '<span class="line-tag">' + endpoints + '</span></span><small>' + summary +
      ' · <span class="line-crowding">' + lineCrowdingBadge(state,line) + '</span>'+'</small></button>';
  }).join('') + '</div>';
}

function stopsHtml(state, stops, editing = false, reorder = false) {
  return '<ol class="route-stops">' + stops.map((id, i) => '<li>' + (i + 1) + ' ' + escapeHtml(stationName(state,id,false)) +
    (reorder ? '<button type="button" aria-label="앞으로 이동" data-action="move-stop" data-value="' + id + '"' + disabled(i === 0) + '>앞으로</button>' : '') +
    (editing ? '<button type="button" aria-label="' + escapeHtml(stationName(state,id,false)) + ' 제외" data-action="remove-stop" data-value="' +
      id + '">×</button>' : '') + '</li>').join('') + '</ol>';
}

export function lineCrowdingBadge(state,line) {
  const load = peakOccupancy(lineSegments(state,line));
  return load === null ? '혼잡도 기록 없음' : '최고 혼잡 ' + percent(load);
}

export function crowdingView(state,line) {
  const segments = lineSegments(state,line);
  const peak = peakOccupancy(segments);
  const value = load => load === null ? '—' : percent(load);
  return '<p>지난 1시간' + (peak === null ? ' · 운행 기록을 집계하면 구간별 수치가 표시됩니다.' :
    ' · ' + escapeHtml(line.name) + ' 최고 ' + percent(peak) + ' · 지도는 두 방향 중 높은 값') + '</p>' +
    '<table><thead><tr><th scope="col">역 사이 구간</th><th scope="col">순방향 →</th><th scope="col">← 역방향</th></tr></thead>' +
    '<tbody>' + segments.map(segment =>
      '<tr><th scope="row"><i class="load-' + (segment.load !== null && segment.load >= 1.5 ? 'extreme' : segment.load !== null && segment.load >= 1 ? 'overload' : occupancyBand(segment.load)) + '"></i>' +
      escapeHtml(stationName(state,segment.from,false)) + ' – ' + escapeHtml(stationName(state,segment.to,false)) + '</th><td>' + value(segment.outbound) +
      '</td><td>' + value(segment.inbound) + '</td></tr>'
    ).join('') + '</tbody></table>';
}

export function networkCrowdingView(state,lines) {
  if (!lines.length) return copy('노선을 지으면 이곳에 혼잡도가 표시됩니다.');
  return copy('지난 1시간 동안의 전체 노선 혼잡도입니다. 선로가 겹치는 구간은 가장 높은 값으로 표시합니다.') +
    lines.map(line => '<details class="crowding-line"><summary><i class="line-dot" style="--route:' + line.color +
      '"></i>' + escapeHtml(line.name) + ' · ' + lineCrowdingBadge(state,line) + '</summary>' +
      crowdingView(state,line) + '</details>').join('');
}

export function lineOperations(state,line) {
  const services = Object.keys(kinds).map(kind => serviceInfo(state,line,kind));
  const running = services.reduce((total,info) => total + (info.active ? info.fleet.length : 0),0);
  const statuses = services.map(info => {
    const { kind } = info;
    const status = info.active ? '운행' :
      kind === 'express' && line.circular ? '없음' :
      !line.services[kind].enabled ? '운휴' :
      kind === 'express' && !expressReady(line) ? '대피선 필요' :
      !info.assigned.length ? '미배정' : !info.fleet.length ? '운행 불가' : '대기';
    return kinds[kind] + ' ' + status;
  });
  return '운행 ' + running + '대 · ' + statuses.join(' · ');
}

export function extendableLines(state,id) {
  return state.lines.filter(line => !line.circular && !line.stops.includes(id));
}

export function lineHourlyNet(state,line) {
  const entries=Object.entries(state.last?.services??{}).filter(([key])=>key.startsWith(line.id+':'));
  return entries.length?'순익 '+money(entries.reduce((sum,[,s])=>sum+(s.revenue??0)-(s.cost??0),0),true)+'/h':'순익 —';
}

export function lineChoices(state,lines,action,currentLine) {
  return '<div class="line-list operating-lines" role="group" aria-label="' +
    (currentLine === undefined ? '연장 가능한 노선' : '운행 노선') + '">' + lines.map(line => {
    const pressed = currentLine === undefined ? '' : ' aria-pressed="' + (line.id === currentLine) + '"';
    return '<button class="line-choice" type="button" data-action="' + action + '" data-value="' + line.id +
      '"' + pressed + '><span class="line-summary"><i class="line-dot" style="--route:' + line.color +
      '"></i><strong class="line-name">' + escapeHtml(line.name) + '</strong><span class="line-tag">' +
      (line.circular ? '순환선' : '일반 노선') + ' · ' + line.stops.length + '역</span></span>' +
      '<small><span class="line-operations">' + lineOperations(state,line) + '</span> · ' +
      '<span class="line-crowding">' + lineCrowdingBadge(state,line) + '</span>'+(currentLine===undefined?'':' · <span class="line-net">'+lineHourlyNet(state,line)+'</span>')+'</small></button>';
  }).join('') + '</div>';
}

function routeIdentity(line) {
  return '<form data-form="line-identity" class="identity-form"><label>노선 이름<input name="name" maxlength="24" required value="' +
    escapeHtml(line.name) + '"></label><label>색상<input name="color" type="color" value="' + line.color +
    '"></label><button class="secondary" type="submit">이름·색 저장</button></form>';
}

function expressStopsForm(state,line) {
  if (line.stops.length < 3) return hint('급행을 설정하려면 이 노선에 정차역이 세 곳 이상 필요합니다.');
  return '<details class="express-pick"><summary>급행 종착·정차역 선택</summary>' +
    copy('선택한 첫 역과 마지막 역이 급행 종착역입니다. 그 사이에서 한 역 이상을 통과해야 합니다.') +
    '<form data-form="express-stops"><div class="choice-list">' + line.stops.map(id =>
      '<label><input name="stop" type="checkbox" value="' + id + '"' +
      checked(line.expressStops.includes(id)) + '>' + escapeHtml(stationName(state,id,false)) + '</label>').join('') +
    '</div><button class="secondary full" type="submit">급행 정차역 저장</button></form></details>';
}

function passingTrackView(state,line) {
  const sections = passingSections(line);
  if (!sections.length) return '';
  return '<section class="passing-build" aria-label="대피선 공사"><h3>대피선</h3>' +
    copy('급행이 중간역을 통과하는 구간마다 완행이 비켜설 수 있는 대피선이 한 곳 이상 필요합니다.') +
    sections.map(section => {
      const title = escapeHtml(stationName(state,section.from,false)) + ' – ' + escapeHtml(stationName(state,section.to,false));
      const options = section.stations.map(id => (line.sidings ?? []).includes(id)
        ? '<span class="installed-siding">' + escapeHtml(stationName(state,id,false)) + ' 설치 완료</span>'
        : button(escapeHtml(stationName(state,id,false)) + ' 대피선 설치 · ' + money(sidingCost),'build-siding',id)).join('');
      return '<div class="passing-row"><strong>' + title + '</strong><span class="passing-status">' +
        (section.siding === undefined ? '설치 필요' : '설치 완료') + '</span><div class="button-row">' +
        options + '</div></div>';
    }).join('') + '</section>';
}

export function capacitySummary(info) {
  const timing = ' · ' + (info.line.circular ? '한 바퀴 ' : '왕복 ') + fmt(info.roundTrip) + '분'+' · 배정 '+info.assigned.length+'대 / 운행 투입 '+info.fleet.length+'대'+(info.blocked?.length?' · 운행 불가 '+info.blocked.length+'대':'')+(info.reserve?.length?' · 예비 '+info.reserve.length+'대':'')+' · 필요 '+info.required+'대'+(info.delayFactor>1?' · 장애·공사 지연 +'+Math.round((info.delayFactor-1)*100)+'%':'');
  if (info.directions) {
    return [1,-1].map(dir => {
      const entry = info.directions[dir];
      const label = dir === info.clockwise ? '시계' : '반시계';
      return label + (entry.headway ? ' ' + fmt(entry.headway) + '분 · ' + fmt(entry.capacity) + '명/시간' : ' 미배정');
    }).join(' / ') + timing;
  }
  return (info.headway ? '실제 배차 ' + fmt(info.headway) + '분 · 방향당 최대 ' + fmt(info.capacity) + '명/시간' :
    '운행하기 전에 차량을 배정하세요.') + timing +
    (info.passingDelay ? ' · 대피 대기 약 ' + info.passingDelay + '분 포함' : '');
}

function serviceForm(state,line,kind) {
  const config = line.services[kind];
  const badExpress = kind === 'express' && !expressReady(line);
  const key = serviceKey(line.id,kind);
  const assigned = trainAssignments(state);
  const choices = state.fleet.filter(train => !assigned.has(train.id) || assigned.get(train.id) === key);
  const availableIntervals = intervals.includes(config.interval) ? intervals : [...intervals,config.interval];
  const intervalsHtml = availableIntervals.map(interval => '<option value="' + interval + '"' + selected(interval === config.interval) +
    '>' + interval + '분</option>').join('');
  const fleet = '<fieldset><legend>배정 차량</legend>' +
    (choices.length ? '<div class="choice-list fleet-picker">' + choices.map(train =>
      '<label><input name="train" type="checkbox" value="' + train.id + '"' + checked(config.trains.includes(train.id)) +
      '>' + trainLabel(train) + (affectedTargets(state,'train').has(train.id) ? ' <small>고장</small>' : durability(train)<=0?' <small>내구도 0%</small>':(train.repairUntil??0)>state.hours?' <small>정비 중</small>':'') + '</label>'
    ).join('') + '</div>' : hint('배정할 수 있는 차량이 없습니다. 차량을 구매하세요.')) + '</fieldset>';
  return '<form data-form="service" class="service-form" novalidate><label class="check-label"><input name="enabled" type="checkbox"' +
    checked(config.enabled) + disabled(badExpress && !config.enabled) + '> ' + kinds[kind] + ' 운행</label>' +
    fleet + (kind==='express' ? copy('급행 추가 운임 '+fmt(currentExpressFare(state))+'원 · 재정 메뉴에서 변경') : '') +
    '<div class="schedule-fields"><label>첫차 시각<input name="start" type="number" inputmode="numeric" min="0" max="23" required value="' +
    config.start + '"></label><label>운행 종료<input name="end" type="number" inputmode="numeric" min="0" max="24" required value="' +
    config.end + '"></label><label>목표 배차<select name="interval">' + intervalsHtml + '</select></label></div>' +
    copy('시간 단위로 설정합니다. 예를 들어 22시부터 2시까지는 자정을 넘겨 운행합니다.') +
    (line.circular ? '<label class="train-settings">순환 방향<select name="loop-direction">' +
      [['both','양방향'],['cw','시계 방향'],['ccw','반시계 방향']].map(([value,label]) =>
        '<option value="'+value+'"'+selected((line.loopDirection ?? 'both') === value)+'>'+label+'</option>').join('') +
      '</select></label>' + copy('양방향은 차량을 번갈아 배정합니다. 차량 한 대로 원하는 방향을 운행하려면 그 방향을 선택하세요.') : '') +
    '<p id="service-preview" class="hint"></p><p id="service-error" role="alert" tabindex="-1" hidden></p>' +
    '<div class="button-row"><button class="primary" id="submit-service" type="submit">운행 시작</button>' +
    '<button class="secondary" id="stop-service" type="button" data-action="stop-service" hidden>운행 정지</button>' +
    button('차량 구매','go-tab','fleet') + '</div></form>';
}

export function liveLine(state, lineId, kind) {
  const entry = state.last.services[serviceKey(lineId,kind)];
  if (!entry) return '<p class="body-copy">지난 1시간 실적이 없습니다.</p>';
  const segment = entry.busiest?.map(id => escapeHtml(stationName(state,id,false))).join(' → ');
  return '<div class="line-results">' + row('최고 혼잡 구간','<strong>' +
    (segment ? segment + ' · ' : '') + percent(entry.load) + '</strong>') +
    row('탑승 / 미수송','<strong>' + fmt(entry.riders) + ' / ' + fmt(entry.waiting) + '명</strong>') +
    row('운임 / 운영비','<strong>' + money(entry.revenue) + ' / ' + money(entry.cost) + '</strong>') +
    row('지난 1시간 손익',bankable(entry.revenue - entry.cost)) + '</div>';
}

function draftView(state,draft) {
  const { stops, mode, original, side, circular } = draft;
  const plan = prepareRouteDraft(state,draft);
  const tooShort = !plan.valid;
  const quote = tooShort ? null : trackWork(state,plan.path,mode,original,draft.demolish,Boolean(original&&draft.side!=='edit'));
  const totalCost = (quote?.cost ?? 0)+plan.stationCost;
  const currentModes=[...new Set((original?.track??[]).map(s=>s.mode??'surface'))];
  const currentLabel=currentModes.length>1?'혼합':(modes[currentModes[0]]??'지상');
  const editing=Boolean(original&&side==='edit');
  const choices=editing?{preserve:'기존 공법 유지 ('+currentLabel+')',...Object.fromEntries(Object.entries(modes).filter(([id])=>currentModes.length!==1||id!==currentModes[0]).map(([id,label])=>[id,'변경 → '+label]))}:modes;
  const toggle = '<div class="service-tabs" aria-label="선로 공법" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + Object.entries(choices).map(([id,label]) =>
    '<button type="button" data-action="track-mode" data-value="' + id + '" aria-pressed="' + (mode === id) + '"'+(id==='preserve'&&currentModes.length>1?' style="grid-column:1/-1"':'')+'>' + label + '</button>').join('') + '</div>';
  const detail = quote ? row('기본 공사비','<strong>' + money(quote.base) + '</strong>') +
    row('교량 / 하저터널','<strong>' + quote.bridges + ' / ' + quote.waterTunnels + '곳</strong>') +
    row('산지 터널','<strong>' + quote.tunnels + '곳</strong>') +
    row('교량·터널 추가 비용','<strong>' + money(quote.extra) + '</strong>') +
    row('기존 선로 재사용','<strong>' + quote.reused + '구간</strong>') +
    (quote.removed.length ? row('미사용 선로 '+quote.removed.length+'구간',
      button(draft.demolish ? '철거 선택 · 무료 (민원 발생)' : '보존 선택 · 무료','toggle-demolition')) : '') +
    (plan.newStations.length ? row('새 역 '+plan.newStations.length+'곳 건설비','<strong>'+money(plan.stationCost)+'</strong>') : '') +
    row('공사비 합계','<strong>' + money(totalCost) + '</strong>') +
    row('공사 후 잔액',bankable(state.cash-totalCost,'draft-balance')) +
    (quote.risk ? hint('주거지·개발지 인근 지상 구간에서 소음 민원이 발생할 수 있습니다.') :
      copy(mode === 'underground' ? '지하 공법은 지상 소음 민원이 없습니다.' : '현재 경로에 지상 소음 민원 예상 구간이 없습니다.')) :
    hint(original && side !== 'edit' ? '종점에 이어 붙일 역을 하나 이상 선택하세요.' : circular ? '최소 3개 역을 선택하세요.' : '최소 2개 역을 선택하세요.');
  const shape = original ? '' : '<div class="service-tabs" aria-label="노선 형태">' +
    ['일반 노선','순환선'].map((label,i) => '<button type="button" data-action="route-shape" data-value="' + i +
      '" aria-pressed="' + (Boolean(i) === Boolean(circular)) + '">' + label + '</button>').join('') + '</div>';
  const confirm = original ? (side === 'edit' ? '노선 수정 적용' : '노선 연장 공사') : circular ? '순환선 건설' : '노선 건설';
  return '<div class="button-row draft-actions">' +
    button(confirm+(quote ? ' · '+money(totalCost) : ''),'save-line','','primary',tooShort || totalCost>0 && totalCost>state.cash) +
    button('취소','cancel-draft') + '</div>' +
    heading(original ? escapeHtml(original.name) + (side === 'edit' ? ' 수정' : ' 연장') : '새 노선','정차 순서 지정') + shape +
    copy(original && side !== 'edit' ? '첫 역과 가까운 종점에 연결합니다. 연장할 역을 이어서 누르세요.' : side === 'edit' ?
      (circular ? '지도에서 기존 역을 누르면 빼고, 다른 역을 누르면 추가합니다.' : '기존 역을 누르면 빼고, 새 역을 누르면 가까운 종점에 추가합니다.') :
      circular ? '역을 순서대로 고르면 마지막 역과 첫 역을 연결합니다.' :
      '지도에서 정차 순서대로 역을 누르세요.') +
    (plan.end ? row('연장하는 종점','<strong>'+escapeHtml(stationName(state,plan.end==='first' ? original.stops[0] : original.stops.at(-1),false))+'</strong>') : '') +
    stopsHtml(state,stops,true,side === 'edit') + toggle + detail;
}

export function lineView(state, lineId, kind, draft, forecast) {
  if (draft) return draftView(state,draft);
  const build = button('새 노선 만들기','start-draft','','secondary full',Object.keys(state.stations).length < 2 || state.lines.length >= colors.length);
  if (!state.lines.length) return heading('노선 운영') + copy('역을 두 곳 이상 지은 뒤 정차 순서를 정해 노선을 만드세요.') + build;
  const line = state.lines.find(item => item.id === lineId) ?? state.lines[0];
  const report = forecast.lines[line.id] ?? { revenue:0,cost:0 };
  return '<div class="line-top">' + heading('노선 운영') + build + '</div>' + lineChoices(state,state.lines,'show-line',line.id) +
    '<div class="button-row">' + button('노선 수정','edit-line') +
    (line.circular ? '' : button('노선 연장','extend-line')) + '</div>' +
    (line.circular ? '' :
    '<div class="service-tabs" aria-label="운행 계통">' + Object.entries(kinds).map(([id,label]) =>
      '<button type="button" data-action="show-service" data-value="' + id + '" aria-pressed="' + (kind === id) + '">' + label +
      '</button>').join('') + '</div>' +
    (kind === 'express' ? expressStopsForm(state,line) + passingTrackView(state,line) : '')) + serviceForm(state,line,kind) + trackMaintenanceView(state,line) +
    '<div class="button-row">' + button('지도에서 혼잡도 보기','show-crowding',line.id) + '</div>' + routeIdentity(line) +
    '<h3>정차 순서</h3>'+stopsHtml(state,routePath(line))+
    '<h3>실적과 일일 예상</h3><div id="line-live">' + liveLine(state,line.id,kind) + '</div>' +
    row('노선 하루 예상 운영비','<strong id="line-forecast-cost">' + money(report.cost) + '</strong>') +
    row('노선 하루 예상 손익',bankable(report.revenue - report.cost,'line-forecast')) +
    copy('하루 예상은 장애가 없는 시간표 기준입니다. 실제 배차가 촘촘할수록 운행비가 늘어납니다.');
}

function durabilityBar(asset) {
  const d=durability(asset);
  return '<span class="durability-row"><small>내구도</small><span class="durability-track"><i style="width:'+d+'%;background:'+(d>=80?'#398568':d>=50?'#c49b39':'#c64c42')+'"></i></span><b>'+fmt(d)+'%</b></span>';
}
function trackMaintenanceView(state,line) {
  const running=Object.values(line.services).some(s=>s.enabled);
  const q=repairQuotes(state,'line',line.id)[0];
  return '<section class="track-maintenance"><h3>선로 관리</h3><div class="track-maintenance-row">'+durabilityBar(line)+button(q?'수리 '+money(q.cost):'수리','repair-line',line.id,'secondary',!q||running||state.gameOver)+'</div><small>'+ (running?'완행·급행 운행을 모두 중지하면 수리할 수 있습니다.':'운행 중단 상태 · 수리 가능')+'</small></section>';
}

export function fleetInventory(state) {
  if (!state.fleet.length) return copy('보유 차량이 없습니다.');
  const assigned = trainAssignments(state);
  return state.fleet.map(train => {
    const [id,kind] = (assigned.get(train.id) ?? '').split(':');
    const line = state.lines.find(entry => String(entry.id) === id);
    const assignment = line ? escapeHtml(line.name) + ' ' + kinds[kind] : '기지 대기';
    const offer = usedTrainOffer(state,train);
    const q=repairQuotes(state,'train',train.id)[0];
    return '<article class="fleet-vehicle compact-vehicle"><div class="vehicle-head"><strong>'+String(train.id).padStart(3,'0')+' · '+train.cars+'량</strong><div class="vehicle-buttons">'+button(q?'수리 '+money(q.cost):'수리','repair-train',train.id,'secondary',!q||state.gameOver)+button('판매 '+money(offer.value),'sell-train',train.id,'secondary',offer.assigned||offer.broken||state.gameOver)+'</div></div><small>'+assignment+(offer.broken?' · 고장':'')+' · '+fmt(offer.age)+'일</small>'+durabilityBar(train)+'</article>';
  }).join('');
}

export const fleetCash = state => '보유 자금 ' + money(state.cash);
export const purchaseBalance = (state,vehicle) => state.cash >= vehicle.cost
  ? '구매 후 '+money(state.cash-vehicle.cost) : money(vehicle.cost-state.cash)+' 부족';

export function fleetView(state) {
  return heading('차량기지') + '<p id="fleet-cash">' + fleetCash(state) + '</p>' +
    (state.lines.length ? button('노선에 차량 배정','assign-fleet','','primary full') : '') +
    '<div class="options vehicle-purchase-grid">' + Object.entries(vehicles).map(([cars,vehicle]) =>
      '<button class="option" type="button" data-action="buy-train" data-value="' + cars + '"' + disabled(state.cash < vehicle.cost) + '><span>' +
      cars + '량<small>'+vehicle.capacity+'명/회</small></span><b>' + money(vehicle.cost) + '</b></button>').join('') +
    '</div><h3>보유 차량 ' + state.fleet.length + '대</h3>'+button('전체 차량 수리 · '+money(repairQuotes(state,'train').reduce((s,x)=>s+x.cost,0)),'repair-train','all','secondary full',!repairQuotes(state,'train').length||state.gameOver)+'<div class="fleet-inventory" id="fleet-inventory">' +
    fleetInventory(state) + '</div>';
}

export function cityView(state,plot,baseline) {
  const area = areas[plot.area];
  const current = state.urban[plot.id];
  const choices = current ? [current.kind] : Object.keys(development);
  const nearby = Object.keys(state.stations).map(Number).filter(id=>distanceBetween(state.city.sites[id],plot)<=4.8);
  const connected = nearby.filter(id=>state.lines.some(line=>line.stops.includes(id)));
  const before = baseline ?? dailyForecast(state);
  const options = choices.map(kind => {
    const offer = developmentOffer(state,plot,kind);
    if (!offer) return hint('최대 개발 단계입니다.');
    const item = development[kind];
    const trial = {...state,urban:{...state.urban,[plot.id]:{kind,level:offer.level,target:offer.target,jobs:offer.jobs,residents:offer.target}}};
    const after = connected.length ? dailyForecast(trial) : before;
    return '<button class="option city-development-option" type="button" data-action="develop-city" data-value="' + kind + '"><span>' +
      item.name + (current ? ' 확장' : ' 개발') + '<small>' + offer.level + '단계 · 정원 ' + fmt(offer.target) +
      '명 · 일자리 ' + fmt(offer.jobs) + '개</small><small>예상 일일 승객 '+fmt(before.riders)+' → '+fmt(after.riders)+'명 ('+signed(after.riders-before.riders)+'명)</small>'+
      '<small>예상 일일 운임 수입 '+money(before.revenue)+' → '+money(after.revenue)+' ('+money(after.revenue-before.revenue,true)+')</small><small>주변 역 생성 촉진 +'+(offer.level*20)+'%p</small></span><b>' + money(offer.cost) + '</b></button>';
  }).join('');
  return heading(plot.name,area.name + ' 도시 개발') +
    copy('주거단지·상업거리·업무지구에 투자하면 인구와 일자리가 늘어 가까운 역의 이용 수요가 증가합니다. 필수 건설은 아닙니다.') +
    facts('구역 인구',fmt(cityPopulation(state,plot.area)) + '명','부지 상태',
    current ? development[current.kind].label + ' ' + current.level + '단계' : '미개발') +
    (current ? facts('입주 인구',fmt(current.residents) + ' / ' + fmt(current.target) + '명','일자리',fmt(current.jobs) + '개') : '') +
    '<h3>개발 영향권 · 4.8km</h3>'+copy(nearby.length ? '지도에서 금색으로 강조된 역 '+nearby.length+'개 · '+nearby.map(id=>escapeHtml(stationName(state,id,false))).join(', ') : '영향권 안에 건설된 역이 없습니다.') +
    (connected.length ? '' : hint('영향권에 노선 연결 역이 없으므로 현재 예상 수입 증가는 없습니다.')) +
    '<h3>개발할 시설</h3><div class="options">' + options + '</div>' +
    copy('예상치는 개발 후 정원까지 입주한 상태에서 현재 노선·운임·차량으로 정상 운행할 때의 전체 네트워크 하루 실적입니다. 실제 입주는 매일 자정에 점진적으로 진행되며, 수송 여력에 따라 증가폭이 제한될 수 있습니다.');
}

function goalRows(state) {
 const day=Math.floor(state.hours/24)+1,stations=Object.keys(state.stations).length;
 return ['south','west','north','east'].map(key=>{
 const a=areas[key],open=state.unlocked.includes(key);
 return '<section class="goal-group"><strong>'+a.name+' · '+(open?'개방 완료':a.unlockDay+'일차부터')+'</strong>'+(open?'':row('운영 일수',fmt(day)+' / '+a.unlockDay)+row('건설 역',fmt(stations)+' / '+a.stations)+(a.riders?row('누적 승객',fmt(state.riders)+' / '+fmt(a.riders)):row('누적 환승',fmt(state.transfers)+' / '+fmt(a.transfers))))+'</section>';
 }).join('');
}

export function financeResults(state,forecast) {
  const last = state.last;
  const emergency = state.responseCost ?? 0;
  const change = state.satisfactionChange ?? 0;
  return '<h3>영업 실적</h3>' + row('승객 만족도','<strong>' + fmt(state.satisfaction) + ' / 100점</strong>') +
    row(state.satisfactionReason ?? '최근 만족도 변동','<strong class="' + signClass(change) + '">' + signed(change) + '점</strong>') +
    row('만족도가 바꾸는 수요','<strong>' + signed(Math.round((satisfactionDemand(state)-1)*100)) + '%</strong>') +
    row('운임 수입 / 운영비','<strong>' + money(last.revenue) + ' / ' + money(last.cost) + '</strong>') +
    row('지난 1시간 순익',bankable(last.revenue-last.cost)) + row('누적 운영 손익',bankable(state.revenue-state.cost-emergency)) +
    row('누적 긴급 대응비','<strong>' + money(emergency) + '</strong>') +
    row('누적 시설 관리비','<strong>' + money(state.maintenanceCost ?? 0) + '</strong>') +
    row('누적 야간 점검비','<strong>' + money(state.nightInspectionCost ?? 0) + '</strong>') +
    row('하루 예상 손익',bankable(forecast.revenue-forecast.cost)) +
    facts('최고 혼잡도',percent(last.load),'지난 1시간 미수송',fmt(last.waiting) + '명') +
    facts('하루 예상 수요',fmt(forecast.riders+forecast.waiting) + '명','하루 예상 최고 혼잡',percent(forecast.load)) +
    '<h3>최근 거래</h3><div class="ledger">' +
    (state.ledger.length ? state.ledger.map(entry => row(escapeHtml(entry.label),bankable(entry.amount))).join('') : copy('아직 거래가 없습니다.')) + '</div>';
}

export function statusView(state,population,metro,minute) {
  const score = scoreCard(state);
  const modes = modeShare(state,population,metro,minute);
  return facts('운영 점수',fmt(score.score)+'점','지하철 분담률',percent(modes.share)) +
    row('보유 자금','<strong>'+money(state.cash)+'</strong>') +
    row('승객 만족도','<strong>'+fmt(state.satisfaction)+'점</strong>') +
    row('오늘 / 누적 승객','<strong>'+fmt(metro)+' / '+fmt(state.riders)+'명</strong>') +
    row('누적 환승 / 도시 인구','<strong>'+fmt(state.transfers)+' / '+fmt(population)+'명</strong>') +
    row('최근 1시간 최고 혼잡도','<strong>'+percent(state.last.load)+'</strong>') +
    row('최근 1시간 하차 시설 보너스','<strong>'+signed(state.last.facilityBonus ?? 0)+'점</strong>') +
    row('최근 1시간 이동 시간 효과','<strong>'+signed(Math.round((state.last.journeyBonus ?? 0)*100)/100)+'점</strong>') +
    row('오늘 버스 / 페리 추정','<strong>'+fmt(modes.bus)+' / '+fmt(modes.ferry)+'명</strong>') +
    row('지난 1시간 손익',bankable(state.last.revenue-state.last.cost)) +
    row('목표 달성 / 전날 분담률 보너스','<strong>'+fmt(score.goalPoints)+' / '+fmt(score.sharePoints)+'점</strong>') +
    '<div class="button-row metric-links">'+Object.entries({satisfaction:'만족도',cash:'자금',net:'손익',riders:'승객',load:'혼잡도',score:'운영점수',share:'분담률'})
      .map(([key,label])=>'<button type="button" class="secondary" data-metric="'+key+'">'+label+' 추이</button>').join('')+'</div>';
}

export function satisfactionHistoryView(state) {
  const logs = state.satisfactionLogs ?? [];
  const logHtml = logs.length
    ? logs.map(entry => row(
        escapeHtml(entry.day + '일차 ' + entry.time + ' · ' + entry.reason),
        '<strong class="' + signClass(entry.change) + '">' + signed(entry.change) + '점</strong>'
      )).join('')
    : row(
        escapeHtml(state.satisfactionReason ?? '운행 시작 후 매 시간 승객 평가가 반영됩니다.'),
        '<strong class="' + signClass(state.satisfactionChange ?? 0) + '">' + signed(state.satisfactionChange ?? 0) + '점</strong>'
      );


 return '<div class="satisfaction-history"><h3>만족도 상승·하락 사유</h3>'+logHtml+'</div>';
}

export function morningView(state) {
  const news = cityNews(state);
  const report = state.previousDay;
  return '<h2 id="morning-title">'+escapeHtml(state.city.name)+' 시민일보</h2>' +
    copy(fmt(news.day)+'일차 · 아침 운영일지') +
    (report ? '<div class="morning-report"><h3>전날 운영 실적</h3>' +
      row('승객 / 운영 손익','<strong>'+fmt(report.riders)+'명 · '+money(report.profit,true)+'</strong>') +
      row('만족도 변화 / 최고 혼잡도','<strong>'+signed(report.satisfactionChange)+'점 · '+
        (report.peak === null ? '기록 없음' : percent(report.peak))+'</strong>') + '</div>' : '') +
    news.stories.map(([title,body],index)=>{
      const requested = index === 0 && news.request.id !== null && !news.request.fulfilled;
      return '<article class="news-story'+(requested ? ' station-request' : '')+'"><strong>'+escapeHtml(title)+'</strong>'+
        copy(escapeHtml(body))+(requested ? '<button type="button" class="secondary" data-request-site="'+news.request.id+'">지도에서 위치 보기</button>' : '')+'</article>';
    }).join('');
}

const rankingPeriods = {day:'일간',week:'주간',month:'월간',year:'연간'};
const archiveLabel = {month:'월별',year:'연도별'};
function rankingRows(ranking) {
  if (!ranking.entries.length) {
    if (ranking.phase === 'loading') return '<p role="status">기록을 불러오고 있습니다.</p>';
    if (ranking.phase !== 'ready') return '';
    return copy(ranking.history ? '종료된 기간에 등록된 기록이 없습니다.' : '이 기간에 등록된 기록이 없습니다.');
  }
  return '<div class="rank-scroll"><table><thead><tr>' +
    [ranking.history ? '기간' : '순위','이름','도시','총점','일차','자금','만족도','역','노선','상태'].map(label=>'<th scope="col">'+label+'</th>').join('') +
    '</tr></thead><tbody>' + ranking.entries.map((entry,i) => {
      const period = entry.periodKey?.replace('-', '년 ');
      const first = ranking.history ? escapeHtml(period+(ranking.period === 'month' ? '월' : '년')) : i+1;
      return '<tr>' + [
        first,escapeHtml(entry.nickname || '—'),escapeHtml(entry.city)+' · '+escapeHtml(entry.terrain || '기존 지도'),fmt(entry.score),fmt(entry.day),money(entry.cash),fmt(entry.satisfaction)+'점',entry.stations,entry.lines,entry.status==='finished'?'운영 종료':entry.status==='paused'?'미접속':entry.status==='running'?(Date.now()-(entry.updatedAt??0)<30*60*1000?'최근 운영':'미접속'):'기존 기록'
      ].map(value=>'<td>'+value+'</td>').join('')+'</tr>';
    }).join('')+'</tbody></table></div>';
}

export function onlineRankingsView(state,ranking,standalone=false) {
  const own = state.finalRank && state.finalScore ? copy('내 기록 · '+(state.rankNickname ? escapeHtml(state.rankNickname)+' · ' : '')+
    fmt(state.finalScore.score)+'점 · '+(state.finalRankDate ? escapeHtml(state.finalRankDate)+' 일간 ' : '등록 당시 ')+fmt(state.finalRank)+'위') : '';
  const date = dateISO=>dateISO.replaceAll('-','.');
  const range = ranking.firstDate ? date(ranking.firstDate)+(ranking.firstDate !== ranking.lastDate ? ' – '+date(ranking.lastDate) : '') : '';
  const title = ranking.history ? '지난 '+archiveLabel[ranking.period]+' 1위 기록' : range;
  const toggles = '<div class="rank-periods" aria-label="랭킹 기간" role="group">'+
    Object.entries(rankingPeriods).map(([period,label])=>
      '<button type="button" class="secondary" data-action="rank-period" data-value="'+period+'" aria-pressed="'+(period===ranking.period)+'">'+label+'</button>').join('')+'</div>';
  const historyToggle = archiveLabel[ranking.period] ? button(ranking.history ? '현재 순위 보기' : archiveLabel[ranking.period]+' 1위 기록 보기','rank-history','','secondary') : '';
  const pages = ranking.history && (ranking.page>1 || ranking.hasMore) ? '<div class="button-row rank-pages">'+
    button('이전','rank-page','-1','secondary',ranking.page<2 || ranking.phase==='loading')+
    '<span>'+fmt(ranking.page)+'쪽</span>'+
    button('다음','rank-page','1','secondary',!ranking.hasMore || ranking.phase==='loading')+'</div>' : '';
  return (standalone ? '' : '<h3>온라인 도시 랭킹</h3>') + toggles + '<div class="button-row rank-terrain">'+['all','하천','해안','군도','산악','평야','호수','기존 지도'].map(t=>'<button type="button" class="secondary" data-action="rank-terrain" data-value="'+t+'" aria-pressed="'+(t===(ranking.terrain??'all'))+'">'+(t==='all'?'전체 지형':t)+'</button>').join('')+'</div>'+
    (title ? '<p class="rank-period-title">'+escapeHtml(title)+'</p>' : '') +
    (ranking.history ? '' : copy('한국 시간 기준 · 상위 30개 기록')) + own +
    '<div class="button-row">'+historyToggle+(state.gameOver && !standalone ?
      button('운영 종료 결과 보기','open-final','','secondary')+button('새 게임','start-new-game','','secondary') : '') +
    button('순위 새로고침','refresh-online-score','','secondary',ranking.phase === 'loading')+'</div>'+
    (ranking.message ? '<p class="hint" role="status">'+escapeHtml(ranking.message)+'</p>' : '')+rankingRows(ranking)+pages;
}

function goalGroupsView(state) {
 const list=goals(state), done=g=>!!state.achievedGoals?.[g[0]]||g[1]>=g[2];
 return '<p>달성 '+list.filter(done).length+' / '+list.length+'개</p>'+[...new Set(list.map(g=>g[4]))].map(group=>{const entries=list.filter(g=>g[4]===group);return '<details class="goal-group"><summary>'+group+' · '+entries.filter(done).length+'/'+entries.length+'</summary>'+entries.map(g=>row(g[0]+' · '+fmt(g[3])+'점','<strong>'+(done(g)?'달성':fmt(g[1])+' / '+fmt(g[2]))+'</strong>')).join('')+'</details>';}).join('');
}
export function careerView(state) {
 return heading('목표 달성')+goalGroupsView(state)+copy('최초 달성 시 운영점수에 반영됩니다.')+'<h3>지역 개방</h3>'+goalRows(state);
}

export function metricDetailView(state,key,population,metro,minute) {
 if(key==='cash')return '<h3>최근 거래</h3><div class="ledger">'+((state.ledger??[]).length?state.ledger.map(e=>row(escapeHtml(e.label),bankable(e.amount))).join(''):copy('아직 거래가 없습니다.'))+'</div>';
 if(key==='net')return '<h3>노선별 최근 1시간 손익</h3>'+(!state.lines.length?copy('운행 노선이 없습니다.'):state.lines.map(line=>{
 const entries=Object.entries(state.last?.services??{}).filter(([k])=>k.startsWith(line.id+':'));
 const net=entries.reduce((s,[,v])=>s+(v.revenue??0)-(v.cost??0),0);
 return row('<i class="line-dot" style="--route:'+line.color+'"></i> '+escapeHtml(line.name),entries.length?bankable(net):'운행 기록 없음');
 }).join(''));
 if(key==='score'){const score=scoreCard(state);return '<h3>목표 달성</h3>'+row('목표 보상',fmt(score.goalPoints)+'점')+row('전날 분담률 보너스',fmt(score.sharePoints)+'점')+goalGroupsView(state);}
 if(key==='share'){const m=modeShare(state,population,metro,minute),total=m.metro+m.bus+m.ferry;return '<h3>오늘 교통수단별 수송 분담률</h3>'+row('도시 인구',fmt(population)+'명')+[['지하철',m.metro],['버스 (추정)',m.bus],['페리 (추정)',m.ferry]].map(([label,n])=>row(label,'<strong>'+fmt(n)+'명 · '+percent(total?n/total:0)+'</strong>')).join('')+copy('수송 인원은 오늘 누적 이용 건수이며 고유 인구수가 아닙니다. 버스·페리는 게임 내 추정치입니다.');}
 return '';
}
export function crowdingPolicyView(state,scope='facility') {
 const name=scope==='metric'?'metric-max-crowding':'max-crowding';
 const cap=state.maxCrowding??(state.allowOvercapacity?200:100);
 return '<section class="compact-maint-group crowding-policy"><h3>수송 정책 관리 · 최대 혼잡도 설정</h3><div class="crowding-cap-buttons" role="group" aria-label="최대 허용 혼잡도">'+[100,125,150,175,200].map(n=>'<label><input type="radio" name="'+name+'" value="'+n+'"'+checked(n===cap)+disabled(state.gameOver)+'><span>'+n+'%</span></label>').join('')+'</div><small>열차 정원 대비 최대 탑승 허용 비율입니다. 실제 과밀도에 따라 만족도·내구도 감소 및 민원 증가</small></section>';
}
export function maintenanceView(state) {
  const daily = upkeep(state);
  const group = (title,keys) => '<section class="compact-maint-group"><h3>'+title+'</h3><fieldset class="maintenance-form"><legend class="visually-hidden">'+title+'</legend><div class="choice-list">' +
    keys.map(key => {
      const item = maintenance[key];
      return '<label title="역당 하루 '+money(item.cost)+'"><input type="checkbox" name="maintenance" value="'+key+'"'+checked(state.maintenance?.[key])+(state.gameOver ? ' disabled' : '')+'><span>'+item.label+'<small>'+money(item.cost*daily.stations)+'/일'+
        (item.quality ? ' · +'+fmt(item.quality)+'점' : '')+'</small></span></label>';
    }).join('') + '</div></fieldset></section>';
  return '<div class="compact-maint">'+heading('시설 관리','')+
    '<div class="compact-maint-summary"><span>관리 '+fmt(daily.stations)+'역</span><strong>'+money(daily.cost)+'/일</strong><span>만족도 '+signed(daily.quality)+'점/일</span></div>'+
    group('편의시설 관리',['elevators','escalators','accessible','shops','conveniences'])+
    group('청소 관리',['stationCleaning','trainCleaning'])+
    group('정비 관리',['inspections','trainInspections'])+
    '<p class="compact-maint-note">점검 시 마모 −30% · 해당 장애 위험 −'+Math.round((1-inspectionRiskFactor)*100)+'%</p>'+
    crowdingPolicyView(state,'facility')+


    '<p class="compact-maint-note">설정 즉시 적용 · 관리비 자정 정산 · 비용은 역 수에 비례</p></div>';
}

export function financeView(state,forecast) {
  const response = Math.round((fareDemand(state)-1)*100);
  const standard = fareExpectations(state);
  return heading('운임·재정') + facts('현재 기본운임',fmt(currentFare(state)) + '원','게임 내 평균',fmt(averageFare) + '원') +
    '<form class="fare-form" data-form="fare"><label>기본운임 (원)<input name="fare" type="number" inputmode="numeric" min="' + minFare +
    '" max="' + maxFare + '" step="' + fareStep + '" required value="' + currentFare(state) +
    '"></label><label>급행 추가 운임 (원)<input name="express-fare" type="number" inputmode="numeric" min="0" max="'+maxExpressFare+
    '" step="'+fareStep+'" required value="'+currentExpressFare(state)+'"></label><button class="primary" type="submit">운임 적용</button></form>' +
    copy('기본운임과 급행 추가 운임은 환승해도 각각 한 번만 받습니다. 기본운임에 따른 평균 대비 수요 '+signed(response)+'%. 급행 추가 운임이 높을수록 급행 수요가 줄어듭니다.') +
    copy('현재 운임의 승객 평가 기준 · 혼잡도 '+percent(standard.crowding)+'부터 혼잡 감점 · 실제 배차 '+fmt(standard.wait)+'분 초과 시 대기 감점 가능. 운임이 높을수록 승객의 기준이 까다로워집니다.') +
    button('시설 관리 열기','go-tab','maintenance','secondary') + '<div id="finance-results">' + financeResults(state,forecast) + '</div>';
}

export function nightReportView(report, next, hour, state) {
  const metric = (label,value,style = '') => '<div><dt>' + label + '</dt><dd class="' + style + '">' + value + '</dd></div>';
  const nextDay = next !== null && Math.floor(next/24) > Math.floor(hour/24);
  const nextTime = next === null ? '' : (nextDay ? '다음 날 ' : '') + String(next%24).padStart(2,'0') + ':00';
  const skip = nextTime ? '<button type="button" class="secondary" id="skip-night">다음 첫차로 건너뛰기 · ' + nextTime + '</button>' : '';
  const plan=state?nightPlanView(state,next,skip):'';
  const split=plan.indexOf('<section');
  return '<header><h2>' + fmt(report.day) + '일차 운영 정산</h2></header>'+ (split>=0?plan.slice(0,split):'')+'<dl class="night-metrics">' +
    metric('승객',fmt(report.riders) + '명') +
    metric('만족도 변화',signed(report.satisfactionChange) + '점',signClass(report.satisfactionChange)) +
    metric('자금 변화',money(report.cashChange,true),signClass(report.cashChange)) +
    metric('운영 손익',money(report.profit,true),signClass(report.profit)) +
    metric('운임 수입',money(report.revenue)) + metric('운영비',money(report.cost)) +
    metric('시설 관리비',money(report.maintenanceCost ?? 0)) +
    metric('최고 혼잡도',report.peak === null ? '—' : percent(report.peak)) +
    '</dl><p class="night-hours">운행 '+fmt(report.operatingHours)+'시간'+(report.inspectionCost?' · 야간 점검비 '+money(report.inspectionCost):'')+'</p>' + (split>=0?plan.slice(split):'') + (report.partial ? copy('업데이트 이후 집계된 실적입니다.') : '');
}

export function nightPlanView(state,next,skip='') {
  const day=next===null?Math.floor(state.hours/24)+2:Math.floor(next/24)+1;
  const offers=nightInspectionOffers(state,day);
  const repairs=['train','line'].map(kind=>({key:'repair-'+kind,label:kind==='train'?'차량 수리':'선로 수리',assets:kind==='train'?state.fleet:state.lines,cost:repairQuotes(state,kind,'all',true).reduce((s,x)=>s+x.cost,0)}));
  const inspections=[['stations','역사·선로'],['trains','차량'],['elevators','엘리베이터'],['escalators','에스컬레이터'],['conveniences','화장실']].map(([key,label])=>{const o=offers.find(x=>x.key===key);return {key:'inspect-'+key,label,cost:o&&!o.done?o.cost:0,done:o?.done,available:!!o};});
  const items=[...repairs,...inspections],selected=state.nightPlan??[],available=items.filter(x=>x.cost>0);
  const total=available.filter(x=>selected.includes(x.key)).reduce((s,x)=>s+x.cost,0);
  const all=available.length>0&&available.every(x=>selected.includes(x.key));
  const check=x=>'<input type="checkbox" data-night-plan="'+x.key+'"'+checked(selected.includes(x.key)&&x.cost>0)+disabled(!x.cost)+'>';
  return '<div class="night-bottom night-top-actions"><button type="button" class="primary" id="apply-night-plan"'+disabled(!total||total>state.cash)+'>선택 정비 실행</button>'+skip+'</div><section class="night-repair compact-night"><div class="night-plan-head"><h3>야간 정비 계획</h3><button type="button" class="secondary" id="toggle-night-plan"'+disabled(!available.length)+'>'+(all?'전체 해제':'전체 선택')+'</button></div>'+
    '<div class="night-repair-grid">'+repairs.map(x=>{const d=x.assets.length?x.assets.reduce((s,a)=>s+durability(a),0)/x.assets.length:100;return '<label class="night-plan-card"><span class="night-card-head">'+check(x)+'<strong>'+x.label+'</strong><small>20% 할인</small></span>'+durabilityBar({durability:d})+'<span class="night-card-cost">'+(x.cost?money(x.cost):'수리')+'</span></label>';}).join('')+'</div>'+
    '<div class="night-inspect-grid">'+inspections.map(x=>'<label class="night-plan-card">'+check(x)+'<span><strong>'+x.label+'</strong><small>'+(x.done?'완료':x.available?money(x.cost):'대상 없음')+'</small></span></label>').join('')+'</div>'+
    '<p>총 정비 비용 <strong>'+money(total)+'</strong></p></section>';
}

export function nightInspectionView(state,day) {
  const offers = nightInspectionOffers(state,day);
  const total = offers.filter(offer=>!offer.done).reduce((sum,offer)=>sum+offer.cost,0);
  return facts('점검 적용일',fmt(day)+'일차','보유 자금',money(state.cash)) +
    copy('점검한 항목의 해당일 고장 확률이 '+percent(1-nightInspectionFactor)+' 감소합니다. 반복 점검은 노후에 따른 위험도 서서히 낮춥니다.') +
    '<div class="inspection-options">'+offers.map(({key,label,cost,done})=>
      button(label+' · '+(done ? '완료' : money(cost)),'inspect-night',key,'secondary',done || cost>state.cash)).join('') +
    button('모두 점검 · '+(total ? money(total) : '완료'),'inspect-night','all','primary',!total || total>state.cash)+'</div>';
}

export function incidentView(state,events=state.incidents) {
  if (!events.length) return '';
  const points = scoreCard(state).score;
  return events.map(event=>{
    const response = incidentResponse(event);
    if (!response) return '';
    const kind = event.minor ? 'minor' : 'major';
    const prices = responsePrices(event);
    const cash = button(response.title+' · '+money(prices.cash),'clear-incident',event.id+':cash','secondary',state.gameOver || state.cash<prices.cash);
    const alternatives = event.minor ? '' :
      button('임시 조치 · 만족도 −'+prices.satisfaction+'점','clear-incident',event.id+':satisfaction','secondary',state.gameOver || state.satisfaction<=prices.satisfaction);
    const payPoints = button('운영점수 '+fmt(prices.points)+'점 사용','clear-incident',event.id+':points','secondary',state.gameOver || points<prices.points);
    const terms = event.minor ? (event.penaltyOnExpiry ? '미해결로 자동 종료 시 만족도 −'+minorIncidentPenalty+'점' : '접수 시 만족도 차감 · 현장 대응 중') :
      '직접 해결 필요 · 미해결 시 시간당 −'+fmt(majorPenalty(event,state.hours))+'점';
    return '<article class="incident-card '+kind+'"><div class="incident-meta"><span>'+
      (event.minor ? '소규모 민원' : '중대 민원')+'</span><time data-incident-age="'+event.id+'"></time></div>'+
      '<h3>'+escapeHtml(event.label)+'</h3><p>'+escapeHtml(response.problem)+'</p><p class="incident-terms">'+terms+'</p>'+
      '<div class="response-options">'+cash+alternatives+payPoints+'</div></article>';
  }).join('');
}
