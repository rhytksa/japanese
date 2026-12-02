import { repairQuotes } from './maintenance.mjs?v=60';
import { maintenance, nightInspectionOffers, recordNightInspection } from './maintenance.mjs?v=60';
import { metricLabels, drawMetric } from './metrics.mjs?v=60';
import { adjustSatisfaction } from './economy.mjs?v=60';
import { activeFestival } from './festival.mjs?v=60';
import { trackWork, keepOrRemoveTracks } from './track-work.mjs?v=62';
import { recordGoals, expansionFees, scoreCard, modeShare, metricSnapshot, rewardStationRequest, requestReward, satisfactionExchangeRate, satisfactionExchangeLimit, exchangeSatisfaction } from './career.mjs?v=60';
import { activeContract, contractOffer, contractProducts } from './contracts.mjs?v=60';
import { incidentResponse, responsePrices, applyResponse, affectedTargets, reportMinor } from './response.mjs?v=61';
import { dayReport } from './daily.mjs?v=60';
import { gameAudio } from './audio.mjs?v=23';
import { amenities, facilityAvailability, stationLots } from './amenities.mjs?v=60';
import { currentFare, currentExpressFare, validFare, validExpressFare, minFare, maxFare, maxExpressFare, fareStep } from './economy.mjs?v=60';
import { districtOf } from './districts.mjs?v=34';
import { modes, development, developmentOffer, addDevelopment, cityPopulation, distanceBetween, complaint, takeComplaint, siteVisible, revealCitySites, outskirtsProgress } from './city.mjs?v=60';
import {
  areas, vehicles, kinds, intervals, colors, hourLength, minuteLength, gameMinutesPerSecond,
  migrate, newGame, newLine, tutorialStage, tutorialReward, awardTutorialProgress, duplicateRoute, prepareRouteDraft, nearestRouteEnd, startOperation, expressValid, expressReady, sidingCost, trainAssignments,
  serviceKey, serviceInfo, unlockAreas, dailyForecast, advanceHour, roundMoney, stationName, potential, routePath, scheduledService, nextServiceHour, skipOffHours, usedTrainOffer
} from './model.mjs?v=61';
import { resizeMap, setMap, drawMap, waitingAt, camera, refreshCamera, resetTraffic, expectedHourlyRiders } from './map.mjs?v=60';
import {
  fmt, money, moneyParts, signClass, percent, buildView, lineView, lineChoices, extendableLines, fleetView, financeView, financeResults, liveLine,
  metricDetailView, crowdingPolicyView, satisfactionHistoryView, incidentView, trainLabel, cityView, crowdingView, lineCrowdingBadge, lineHourlyNet, lineOperations, stationLines, lotView, capacitySummary, nightReportView, nightInspectionView, fleetInventory, stationContracts, careerView, fleetCash, purchaseBalance, networkCrowdingView, statusView, morningView, onlineRankingsView, maintenanceView
} from './views.mjs?v=63';

const FIREBASE_DB_URL = 'https://ourmetro-rank-default-rtdb.asia-southeast1.firebasedatabase.app';

function getKstInfo(ts = Date.now()) {
  const kst = new Date(ts + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  const dayStart = Date.UTC(y, kst.getUTCMonth(), kst.getUTCDate()) - 9 * 3600 * 1000;
  const dow = (kst.getUTCDay() + 6) % 7;
  const weekStart = dayStart - dow * 86400 * 1000;
  const monthStart = Date.UTC(y, kst.getUTCMonth(), 1) - 9 * 3600 * 1000;
  const yearStart = Date.UTC(y, 0, 1) - 9 * 3600 * 1000;
  const fmtDate = ms => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return { todayISO: `${y}-${m}-${d}`, dayStart, weekStart, monthStart, yearStart, fmtDate };
}

async function fetchFirebaseRankings(period = 'day', terrain='all') {
  const res = await fetch(`${FIREBASE_DB_URL}/rankings.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error();
  const raw = await res.json();
  const list = raw ? Object.values(raw).filter(v => v && typeof v.score === 'number') : [];
  const kst = getKstInfo();
  const startMap = { day: kst.dayStart, week: kst.weekStart, month: kst.monthStart, year: kst.yearStart };
  const start = startMap[period] ?? kst.dayStart;
  const filtered = list
    .filter(item => (item.timestamp ?? 0) >= start && (terrain==='all'||(item.terrain??'기존 지도')===terrain))
    .sort((a, b) => b.score - a.score || (a.timestamp ?? 0) - (b.timestamp ?? 0));
  return {
    entries: filtered.slice(0, 30),
    firstDate: kst.fmtDate(start),
    lastDate: kst.todayISO,
    hasMore: false
  };
}

const saveKey = 'haeon-metro-v3';
const previousKeys = ['haeon-metro-v2','haeon-metro-v1'];
const $ = id => document.getElementById(id);
const panel = $('panel-body');
const incidentPanel = $('incident');
const incidentDialog = $('incident-dialog');
const incidentOpen = $('incident-open');
const mapToolsToggle = $('map-tools-toggle');
const compactLayout = matchMedia('(max-width: 680px)');
const tabs = document.querySelector('.tabs');
const sheet = $('panel-sheet');
const statusSheet = $('hud-detail-content');
const tutorial = $('first-run-guide');
const nightInspectionDialog = $('night-inspection-dialog');

function moveMobilePanels() {
  const mobile = compactLayout.matches;
  const dock = $('mobile-dock');
  dock.hidden = !mobile;
  $('desktop-dock').hidden = mobile;
  const home = mobile ? dock : $('desktop-dock');
  home.append(sheet,tabs);
  (mobile ? dock : $('hud-details')).append(statusSheet);
  (mobile ? $('map-tools') : $('map')).append($('map-legend'));
  if (!mobile) {
    mapToolsToggle.setAttribute('aria-expanded','false');
    if (incidentDialog.open) incidentDialog.close();
  }
  if (mobile && !sheet.hidden && !statusSheet.hidden) closeStatusDetails();
}

const soundKey = 'haeon-metro-sound';
const sound = gameAudio(loadSound());

function loadSound() {
  try {
    const data = JSON.parse(localStorage.getItem(soundKey));
    return { music:data?.music === true, effects:data?.effects === true };
  } catch { return { music:false, effects:false }; }
}

for (const key of ['music','effects']) {
  const button = $(key);
  const update = () => button.setAttribute('aria-pressed',String(sound.settings[key]));
  update();
  button.addEventListener('click',() => {
    sound.set(key,!sound.settings[key]);
    sound.unlock();
    update();
    try { localStorage.setItem(soundKey,JSON.stringify(sound.settings)); } catch {}
  });
}

function load() {
  try {
    const data = [saveKey,...previousKeys].map(key => localStorage.getItem(key)).find(Boolean);
    return migrate(JSON.parse(data ?? 'null'));
  } catch { return newGame(); }
}
let state = load();
let tab = 'build';
let selected = 5;
let selectedPlot = state.city.plots.find(plot => plot.area === 'core')?.id;
let placement = false;
let selectedLot = null;
let currentLine = state.lines[0]?.id ?? null;
let currentKind = 'local';
let mapMode = 'routes';
let mapLine = null;
let crowdingDetails = false;
let statusPinned = false;
const onlineRanking = { period:'day',history:false,page:1,phase:'idle',entries:[],message:'' };
let draft = null;
let forecast = null;
let running = false;
let inspectionPausedRun = null;
let gameOverAnnounced = false;
let playbackSpeed = 1;
const speedControls = document.querySelector('.speed-controls');
let previousFrame = null;
let hourProgress = savedProgress();
// Account for roundoff when reconstructing elapsed time from saved clock seconds.
const elapsedGameSeconds = () => Math.min(3599,Math.floor(hourProgress*60/minuteLength+1e-9));
const currentMinute = () => Math.floor(elapsedGameSeconds()/60);
const currentSecond = () => elapsedGameSeconds()%60;
const speedCaption = '기본 속도에서 실제 1초 = 게임 '+gameMinutesPerSecond+'분';

function savedProgress() {
  const withinMinute = value => Number.isInteger(value) && value >= 0 && value < 60;
  return (withinMinute(state.minute) ? state.minute*minuteLength : 0) +
    (withinMinute(state.second) ? state.second*minuteLength/60 : 0);
}
let frameId = null;
let animationTime = 0;
let toastTimer;

function save() {
  state.minute = currentMinute();
  state.second = currentSecond();
  try { localStorage.setItem(saveKey, JSON.stringify(state)); }
  catch { document.querySelector('.game-footer > span').textContent = speedCaption+' · 이 브라우저에서 자동 저장을 사용할 수 없습니다.'; }
}
function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 3200);
}
function showFundingTip(force=false) {
 if(state.fundingTipSeen||state.gameOver||!Object.keys(state.stations).length||(!force&&state.cash>=300))return;
 state.fundingTipSeen=true;save();
 const dialog=$('funding-tip-dialog');if(!dialog.open)dialog.showModal();
}
function transact(label, amount) {
  if (amount < 0 && state.cash < -amount) {
    toast('보유 자금이 부족합니다.');
    showFundingTip(true);
    return false;
  }
  state.cash = roundMoney(state.cash + amount);
  state.ledger.unshift({ label, amount, hour:state.hours });
  state.ledger = state.ledger.slice(0,36);
  return true;
}
const lineSelected = () => state.lines.find(line => line.id === currentLine);
const daily = () => forecast ?? (forecast = dailyForecast(state));
const currentPlot = () => state.city.plots.find(plot => plot.id === selectedPlot) ?? state.city.plots.find(plot => plot.area === "core");
function draftPath() {
  return draft ? prepareRouteDraft(state,draft).path : [];
}
function position(node,point) {
  node.dataset.mapX = point.x;
  node.dataset.mapY = point.y;
  projectMarker(node);
}
function projectMarker(node) {
  const [x,y]=camera.project(Number(node.dataset.mapX),Number(node.dataset.mapY));
  const map=$('map');
  node.style.left=x+'px';
  node.style.top=y+'px';
  node.toggleAttribute('data-offscreen',x < -4 || y < -4 || x > map.clientWidth+4 || y > map.clientHeight+4);
}
function updateCamera() {
  $('map').classList.toggle('is-overview',camera.isOverview());
  for (const node of $('map').querySelectorAll('[data-map-x]')) projectMarker(node);
  refreshCamera();
  drawMap(animationTime);
}
function showPanel(show=true) {
  if (show && compactLayout.matches && !statusSheet.hidden) closeStatusDetails();
  document.body.dataset.sheet=String(show);
  $('panel-sheet').hidden = !show;
  syncMenu();
}
function syncMenu() {
  const open = !$('panel-sheet').hidden;
  for (const button of document.querySelectorAll('[data-tab]')) {
    const selectedTab = tab === 'lot' ? 'build' : tab;
    button.setAttribute('aria-pressed',String(open && button.dataset.tab === selectedTab));
    button.setAttribute('aria-controls','panel-sheet');
  }
}
function renderDraftSummary() {
  const summary=$('draft-summary');
  summary.hidden=!draft;
  if (!draft) return;
  const plan = prepareRouteDraft(state,draft);
  const quote = plan.valid ? trackWork(state,plan.path,draft.mode,draft.original,draft.demolish,Boolean(draft.original&&draft.side!=='edit')) : null;
  const cost = quote ? quote.cost+plan.stationCost : 0;
  const left = state.cash-cost;
  const balance = quote ? ' · 공사 후 '+money(left) : '';
  const estimate = $('draft-balance');
  if (estimate && quote) {
    estimate.textContent = money(left,true);
    estimate.className = signClass(left);
    panel.querySelector('[data-action="save-line"]').disabled = left < 0 && cost > 0;
  }
  summary.textContent = (draft.side === 'edit' ? '노선 수정' : draft.original ? '노선 연장' : '공사 견적') + balance;
}

const siteButtons = [];
function createSiteButton(place,id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'site';
  button.dataset.site = id;

  const marker = document.createElement('span');
  marker.className = 'site-marker';
  marker.setAttribute('aria-hidden','true');
  const label = document.createElement('em');
  label.textContent = place.name;
  button.append(marker,label);
  $('sites').append(button);
  return button;
}
function renderSites() {
  while (siteButtons.length>state.city.sites.length) siteButtons.pop().remove();
  for (let id=siteButtons.length;id<state.city.sites.length;id++) {
    siteButtons.push(createSiteButton(state.city.sites[id],id));
  }
  const highlighted = draft ? [...new Set(draftPath())] : [];
  const developmentPlot = tab === 'city' ? currentPlot() : null;
  for (const [id,button] of siteButtons.entries()) {
    const place = state.city.sites[id];
    const station = state.stations[id];
    button.hidden = (tab === 'city' && !station) || !siteVisible(state,id);
    button.classList.toggle('development-impact',Boolean(developmentPlot && station && distanceBetween(place,developmentPlot)<=4.8));
    if (button.hidden) continue;
    position(button,place);
    const district = districtOf(id,place);
    button.style.setProperty('--district-ink',district.ink);
    const order = highlighted.indexOf(id);
    const active = draft ? order !== -1 : id === selected;
    const linked = state.lines.filter(line => line.stops.includes(id));
    const express = linked.some(line => line.expressStops.includes(id));
    const siding = linked.some(line => line.sidings?.includes(id));
    const closed = affectedTargets(state,'station').has(id);
    const marker = closed ? '!' : linked.length > 1 ? '◎' : express ? '급' : '•';
    button.classList.toggle('built',Boolean(station));
    button.classList.toggle('outskirts-site',Boolean(place.frontier));
    button.classList.toggle('selected',active);
    const locked = !state.unlocked.includes(place.area);
    button.classList.toggle('unavailable',locked || Boolean(draft) && (!station || (order < 0 && draft.side !== 'edit' && draft.original?.stops.includes(id))));
    button.classList.toggle('queued',order !== -1);
    button.classList.toggle('transfer',linked.length > 1);
    button.classList.toggle('express',express);
    button.classList.toggle('closed',closed);
    button.classList.toggle('festival-site',activeFestival(state)?.station === id);
    button.firstElementChild.textContent = order !== -1 ? order + 1 : station ? marker : '+';
    const naming = activeContract(state,id,'naming');
    const ad = activeContract(state,id,'ads');
    const label = button.lastElementChild;
    label.textContent = station?.name ?? place.name;
    if (naming) {
      const sponsor = document.createElement('small');
      sponsor.className = 'map-sponsor';
      sponsor.textContent = naming.company;
      label.append(sponsor);
    }
    button.classList.toggle('has-ad',Boolean(ad));
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',station
      ? stationName(state,id) + (linked.length > 1 ? ' 환승역' : '') + (express ? ' 급행 정차' : '') + (siding ? ' 대피선' : '')
      : place.name + (locked ? ' 잠긴 건설 후보지' : ' 건설 후보지'));
    button.title = district.label + (siding ? ' · 대피선' : '') + (ad ? ' · 역사 내 광고 ' + ad.company : '') +
      (activeFestival(state)?.station === id ? ' · 축제 진행 중' : '');
    if (['air','rail','bus','port'].includes(district.kind) && !place.name.includes(district.label)) {
      label.dataset.destination = district.label;
    } else delete label.dataset.destination;
  }
  const plots = $('plots');
  plots.hidden = tab !== 'city';
  if (tab === 'city') renderPlots();
  renderLots();
  renderDraftSummary();
  $('map-hint').textContent = draft ? '지도를 이동하며 역을 순서대로 선택하세요.' :
    tab === 'city' ? '개발 부지를 선택하세요. 금색 역은 개발 영향권입니다.' :
    '지도를 밀어 이동하고, 보라색 + 부지나 역을 눌러 관리하세요.';
}
function renderPlots() {
  const container = $('plots');
  const items = state.city.plots.filter(plot=>state.unlocked.includes(plot.area)).map(plot => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'plot';
    button.dataset.plot = plot.id;
    button.setAttribute('aria-pressed',String(selectedPlot === plot.id));
    const entry = state.urban[plot.id];
    const tag = document.createElement('span');
    tag.textContent = entry ? development[entry.kind].label + ' ' + entry.level : '+';
    const caption = document.createElement('span');
    caption.textContent = plot.name;
    button.append(tag,caption);
    button.classList.toggle('developed',Boolean(entry));
    position(button,plot);
    return button;
  });
  container.replaceChildren(...items);
}
function renderLots() {
  const container=$('lots');
  const controls=[];
  if (!draft && tab !== 'city') {
    for(const id of Object.keys(state.stations).map(Number)) {
      const lots = stationLots(state,id);
      const firstEmpty = lots.find(lot => !lot.key)?.index;
      for(const lot of lots) {
        if (!placement && !lot.key && lot.index !== firstEmpty) continue;
        if (!state.unlocked.includes(lot.area)) continue;
        const building=amenities[lot.key];
        const button=document.createElement('button');
        button.type='button';
        button.className='lot-marker' + (building?' lot-built':'');
        if (lot.key === 'landmark') button.classList.add('lot-landmark');
        button.dataset.lot=lot.index;
        button.dataset.station=id;
        button.setAttribute('aria-label',stationName(state,id,false)+' '+(building?building.name:'빈 시설 부지 '+(lot.index+1)));
        button.setAttribute('aria-pressed',String(selectedLot===lot.index && selected===id && tab==='lot'));
        if (building) {
          const label=document.createElement('span');
          label.textContent=building.name;
          button.append(label);
        } else button.textContent='+';
        position(button,lot);
        controls.push(button);
      }
    }
  }
  container.replaceChildren(...controls);
}
function crowdingLines() {
  if (mapMode !== 'crowding') return null;
  const line = state.lines.find(entry => entry.id === mapLine);
  return line ? [line] : state.lines;
}

function renderMapControls() {
  const lines = crowdingLines();
  $('map-controls').hidden = false;
  $('map-line-field').hidden = !lines;
  $('crowding-toggle').hidden = !lines;
  $('crowding-toggle').setAttribute('aria-expanded',String(Boolean(lines) && crowdingDetails));
  $('crowding-report').hidden = !lines || !crowdingDetails;
  $('route-key').hidden = Boolean(lines);
  $('map-legend').hidden = Boolean(lines);
  for (const button of $('map-controls').querySelectorAll('[data-map-mode]')) {
    button.setAttribute('aria-pressed',String((lines ? 'crowding' : 'routes') === button.dataset.mapMode));
  }
  if (!lines) return;
  const select = $('map-line');
  const options = [['all','전체 노선'],...state.lines.map(entry => [String(entry.id),entry.name])];
  if (select.options.length !== options.length ||
      options.some(([id,name],index) => select.options[index].value !== id || select.options[index].text !== name)) {
    select.replaceChildren(...options.map(([id,name]) => new Option(name,id)));
  }
  select.value = mapLine !== null && state.lines.some(line => line.id === mapLine) ? String(mapLine) : 'all';
}

function redrawMap() {
  const lines = crowdingLines();
  if (lines && crowdingDetails) {
    const details = $('crowding-details');
    const expanded = [...details.querySelectorAll('details')].map(el=>el.open);
    details.innerHTML = lines.length && mapLine !== null ? crowdingView(state,lines[0]) : networkCrowdingView(state,lines);
    [...details.querySelectorAll('details')].forEach((el,i)=>{el.open=expanded[i] ?? false;});
  }
  setMap(state,draftPath(),lines);
  drawMap(animationTime);
  updateTodayRiders();
}
function setMetric(id,value,unit,style = '') {
  const node = $(id);
  node.innerHTML = value + '<small>' + unit + '</small>';
  node.className = style;
}
function todayPassengers() {
  return state.today.riders+Math.floor(expectedHourlyRiders()*currentMinute()/60);
}
function renderStatusDetails() {
  const details = $('hud-detail-body');
  const metric = details.contains(document.activeElement) ? document.activeElement.dataset.metric : null;
  details.innerHTML = statusView(state,cityPopulation(state),todayPassengers(),currentMinute());
  if (metric) details.querySelector('[data-metric="'+metric+'"]')?.focus({preventScroll:true});
}
function updateTodayRiders() {
  // Use the same network-wide passenger estimate that is settled at the hour boundary.
  const riders = todayPassengers();
  const count = fmt(riders);
  const node = $('today-riders');
  if (node.firstChild?.textContent !== count) setMetric('today-riders',count,'명');
  const share = percent(modeShare(state,cityPopulation(state),riders,currentMinute()).share).slice(0,-1);
  if ($('share').firstChild?.textContent !== share) setMetric('share',share,'%');
  if (!$('hud-detail-content').hidden) renderStatusDetails();
}
function updateTime() {
  $('time').textContent = [state.hours%24,currentMinute()].map(value=>String(value).padStart(2,'0')).join(':');
}
function updateClock() {
  updateTodayRiders();
  $('day').textContent = fmt(Math.floor(state.hours / 24) + 1) + '일차';
  updateTime();
  const event = activeFestival(state);
  const banner = $('festival-banner');
  banner.hidden = !event;
  if (event) {
    const minutes = (event.end-state.hours)*60-currentMinute();
    banner.textContent = stationName(state,event.station,false)+' · '+event.title+' · '+Math.floor(minutes/60)+'시간 '+minutes%60+'분 남음';
  }
  const events = new Map(state.incidents.map(event=>[event.id,event]));
  for (const age of document.querySelectorAll('[data-incident-age]')) {
    const event = events.get(Number(age.dataset.incidentAge));
    if (!event) continue;
    const minutes = event.minor
      ? Math.max(0,(event.expires-state.hours)*60-currentMinute())
      : Math.max(0,(state.hours-event.startedAt)*60+currentMinute()-(event.startedMinute ?? 0));
    const elapsed = Math.floor(minutes/60)+'시간 '+minutes%60+'분';
    age.textContent = (event.minor ? '자동 종료까지 ' : '미해결 ') + elapsed;
  }
}
function inspectionDay(next) {
  if (next !== null) return Math.floor(next/24)+1;
  return state.today.day + Number(Boolean(state.today.operatingHours));
}
function updateStats() {
  updateClock();
  showFundingTip();
  $('map-title').textContent = state.city.name + ' 노선도'+(state.city.terrain?' · '+state.city.terrain:'');
  $('map').setAttribute('aria-label',state.city.name+' 지도. 드래그 또는 방향키로 이동합니다.');
  $('free-mode-label').hidden = !state.freeMode;
  setMetric('score',fmt(scoreCard(state).score),'점');
  if (exchangeDialog.open) updateSatisfactionExchange();
  if ($('metric-dialog').open) renderMetrics();
  setMetric('cash',...moneyParts(state.cash),state.cash < 0 ? 'negative' : '');
  const net = state.last.revenue - state.last.cost;
  setMetric('net',...moneyParts(net,true),signClass(net));
  setMetric('riders',fmt(state.riders),'명');
  setMetric('load',percent(state.last.load).slice(0,-1),'%',state.last.load >= .9 ? 'negative' : '');
  setMetric('transfers',fmt(state.transfers),'명');
  setMetric('population',fmt(cityPopulation(state)),'명');
  setMetric('satisfaction',fmt(state.satisfaction),'점',state.satisfaction < 50 ? 'negative' : '');
  speedControls.querySelector('[data-speed="1"]').textContent = running ? '기본' : '운행 시작';
  for (const button of speedControls.querySelectorAll('[data-speed]')) {
    button.setAttribute('aria-pressed',String(Number(button.dataset.speed) === (running ? playbackSpeed : 0)));
    button.disabled = Boolean(state.gameOver);
  }
  const report = state.today.operatingHours ? dayReport(state) : state.previousDay;
  const night = !state.gameOver && Boolean(report?.operatingHours) && !scheduledService(state);
  const log = $('night-log');
  if (!night || log.hidden) log.open = night && running;
  log.hidden = $('night-label').hidden = !night;
  renderTutorial();
  const news = $('morning-news');
  const day = Math.floor(state.hours/24)+1;
  news.hidden = state.hours%24 < 4;
  news.textContent = state.newsReadDay === day ? '오늘 기사 보기' : '오늘 기사 보기 · 새 소식';
  if (night) {
    const focused = document.activeElement?.id;
    const next = nextServiceHour(state);
    $('night-report').innerHTML = nightReportView(report,next,state.hours,state);
    if (focused === 'skip-night' || focused === 'open-night-inspection') $(focused)?.focus({preventScroll:true});
    if (nightInspectionDialog.open) {
      $('night-inspection-options').innerHTML = nightInspectionView(state,inspectionDay(next));
    }
  } else if (nightInspectionDialog.open) {
    nightInspectionDialog.close();
  }
}
const stationContractSelections = new Map();
function contractSelections(id) {
  if (!stationContractSelections.has(id)) stationContractSelections.set(id,{});
  return stationContractSelections.get(id);
}
function renderPanel() {
  syncMenu();
  const views = {
    build:() => buildView(state,selected,waitingAt(selected),contractSelections(selected)),
    city:() => cityView(state,currentPlot(),daily()),
    lot:() => lotView(state,stationLots(state,selected)[selectedLot]),
    lines:() => lineView(state,currentLine,currentKind,draft,draft || !state.lines.length ? { lines:{} } : daily()),
    fleet:() => fleetView(state),
    maintenance:() => maintenanceView(state),
    finance:() => financeView(state,daily()),
    career:() => careerView(state)
  };
  panel.innerHTML = views[tab]();
  const service = panel.querySelector('[data-form="service"]');
  if (service && lineSelected()) servicePreview(lineSelected(),service);

}
let incidentMarkup;
let selectedIncidentId = null;
function renderIncidentDetail(direction = 0) {
  if (!incidentDialog.open) return;
  const events = [...state.incidents].sort((a,b)=>Number(a.minor ?? false)-Number(b.minor ?? false));
  if (!events.length || state.gameOver) {
    incidentDialog.close();
    return;
  }
  const selectedIndex = Math.max(0,events.findIndex(event=>event.id===selectedIncidentId));
  const index = Math.max(0,Math.min(events.length-1,selectedIndex+direction));
  selectedIncidentId = events[index].id;
  const detail = $('incident-detail');
  const content = incidentView(state,[events[index]]);
  if (detail.dataset.rendered !== content) {
    const focused = detail.contains(document.activeElement);
    detail.dataset.rendered = content;
    detail.innerHTML = content;
    if (focused) $('incident-title').focus({preventScroll:true});
  }
  $('incident-nav').hidden = events.length < 2;
  $('incident-page').textContent = (index+1)+' / '+events.length;
  $('incident-prev').disabled = index === 0;
  $('incident-next').disabled = index === events.length-1;
}
function openIncidentDialog() {
  if (incidentOpen.hidden || incidentDialog.open || state.gameOver) return;
  selectedIncidentId = null;
  incidentDialog.showModal();
  renderIncidentDetail();
  updateClock();
}
function renderIncident() {
  incidentPanel.hidden = !state.incidents.length;
  incidentOpen.hidden = incidentPanel.hidden;
  const major = state.incidents.filter(event=>!event.minor).length;
  incidentOpen.textContent = '민원 '+state.incidents.length+'건'+(major ? ' · 중대 '+major : '');
  incidentOpen.classList.toggle('has-major',major>0);
  const scroll = incidentPanel.scrollLeft;
  const focused = incidentPanel.contains(document.activeElement) ? document.activeElement.dataset.value : null;
  const content = incidentView(state);
  if (incidentMarkup !== content) {
    incidentMarkup = content;
    incidentPanel.innerHTML = content;
    incidentPanel.scrollLeft = scroll;
    if (focused) {
      const replacement = incidentPanel.querySelector('[data-value="'+focused+'"]');
      (replacement && !replacement.disabled ? replacement : incidentPanel).focus({preventScroll:true});
    }
  }
  renderIncidentDetail();
  updateClock();
}
function render() {
  updateStats();
  renderMapControls();
  redrawMap();
  renderSites();
  renderPanel();
  renderIncident();
}
function toggleTime(on) {
  running = on;
  previousFrame = on ? performance.now() : null;
  cancelAnimationFrame(frameId);
  if (on) frameId = requestAnimationFrame(animate);
  else sound.moving(false);
  updateStats();
}
function arrival(stopping, passengers) {
  if (stopping) sound.play('arrival');
  if (passengers) sound.play('boarding');
}
function animate(now) {
  if (!running) return;
  const elapsed = Math.max(0,now-previousFrame);
  state.playedMs = (state.playedMs ?? 0)+elapsed;
  let remaining = elapsed*playbackSpeed;
  previousFrame = now;
  const previousMinute = currentMinute();
  while (hourProgress + remaining >= hourLength) {
    const toBoundary = hourLength-hourProgress;
    remaining -= toBoundary;
    animationTime += toBoundary;
    hourProgress = 0;
    // Finish this hour's train movements before applying the next timetable.
    drawMap(animationTime,arrival);
    tick();
    if (state.gameOver || !running) return;
  }
  animationTime += remaining;
  hourProgress += remaining;
  if (currentMinute() !== previousMinute) updateClock();
  sound.moving(drawMap(animationTime,arrival));
  const label = $('station-waiting');
  if (label) {
    const amount = fmt(waitingAt(selected)) + '명';
    if (label.textContent !== amount) label.textContent = amount;
  }
  frameId = requestAnimationFrame(animate);
}
function playIncident(event) {
  sound.play(event.minor ? 'minor-incident' : 'major-incident');
}
function announceUnlocks(unlocked) {
  if (!unlocked.length) return;
  toast(unlocked.join('·') + ' 구역이 열렸습니다.');
}
function announceNewSites(ids) {
  if (!ids.length) return;
  const frontier = ids.filter(id=>state.city.sites[id].frontier);
  const buildable = ids.filter(id=>state.unlocked.includes(state.city.sites[id].area));
  if (frontier.length) toast('도시 성장 · '+(frontier.some(id=>state.city.sites[id].island) ? '솔섬을 포함해 ' : '')+'새 역 후보지 '+frontier.length+'곳이 생겼습니다.');
  else if (buildable.length) toast('도시 성장 · '+buildable.map(id=>state.city.sites[id].name).join(', ')+'에 역을 지을 수 있습니다.');
}
function tick() {
  if (document.hidden) return;
  const satisfaction = state.satisfaction;
  const festivalBefore = activeFestival(state);
  const result = advanceHour(state);
  const festival = activeFestival(state);
  if (state.gameOver) finishGame();
  if (draft) renderDraftSummary();
  const forecastChanged = result.grew || satisfaction !== state.satisfaction;
  if (forecastChanged) forecast = null;
  save();
  checkpointRank();
  updateStats();
  renderIncident();
  redrawMap();
  if (result.event) {
    playIncident(result.event);
    if (result.minorEvent) setTimeout(()=>playIncident(result.minorEvent),680);
    toast(result.event.label + ' 발생 · 지도 상단 민원 카드를 확인하세요.');
  } else if (result.minorEvent) {
    playIncident(result.minorEvent);
    toast(result.minorEvent.label+' · 현장 대응 중');
  } else if (result.minorCleared) {
    toast(result.minorPenalty ? '미해결 소규모 민원 자동 종료 · 만족도 −'+fmt(result.minorPenalty)+'점' : '소규모 민원이 종료됐습니다.');
  }
  if (result.event || result.contractsExpired || festivalBefore !== festival || result.newSites.length) renderSites();
  if (festival && !festivalBefore) toast(stationName(state,festival.station,false)+' 주변 '+festival.title+' 시작!');
  announceUnlocks(result.unlocked);
  announceNewSites(result.newSites);
  if (tab === 'finance') $('finance-results').innerHTML = financeResults(state,daily());
  else if (tab === 'fleet') {
    const inventory = $('fleet-inventory');
    $('fleet-cash').textContent = fleetCash(state);
    for (const node of panel.querySelectorAll('[data-action="buy-train"]')) {
      node.disabled = state.cash < vehicles[node.dataset.value].cost || state.gameOver;
    }
    const focused = inventory.contains(document.activeElement) ? document.activeElement.dataset.value : null;
    const content = fleetInventory(state);
    if (inventory.innerHTML !== content) {
      inventory.innerHTML = content;
      if (focused !== null) inventory.querySelector('[data-value="' + focused + '"]')?.focus({preventScroll:true});
    }
    if ($('sale-dialog').open) refreshSale();
  }
  else if (tab === 'career') {const opened=[...panel.querySelectorAll('.goal-group')].map(d=>d.open);renderPanel();panel.querySelectorAll('.goal-group').forEach((d,i)=>d.open=opened[i]??false);}
  else if (result.grew && (tab === 'city' || tab === 'build' && !state.stations[selected])) renderPanel();
  else if (tab === 'build' && $('station-lines')) {
    const cards = $('station-lines');
    const focused = document.activeElement?.dataset.action === 'station-line' ? document.activeElement.dataset.value : null;
    cards.innerHTML = stationLines(state,selected);
    if (result.grew) $('station-potential').textContent = potential(state,selected) + '명/시간';
    if (result.grew || result.contractsExpired) {
      const contracts = $('station-contracts');
      const focused = contracts.contains(document.activeElement) ? document.activeElement : null;
      const focusAction = focused?.dataset.action;
      const focusValue = focused?.dataset.value;
      const focusProduct = focused?.closest('form')?.dataset.product;
      contracts.innerHTML = stationContracts(state,selected,contractSelections(selected));
      if (focusAction) [...contracts.querySelectorAll('[data-action]')].find(node=>node.dataset.action===focusAction && node.dataset.value===focusValue)?.focus({preventScroll:true});
      else if (focusProduct) contracts.querySelector('form[data-product="'+focusProduct+'"] button')?.focus({preventScroll:true});
    }
    if (focused !== null) cards.querySelector('[data-value="' + focused + '"]')?.focus({ preventScroll:true });
  }
  if (tab === 'lines' && !draft && lineSelected()) {
    const line = lineSelected();
    const live = $('line-live');
    if (live) live.innerHTML = liveLine(state,line.id,currentKind);
    const serviceForm = panel.querySelector('[data-form="service"]');
    if (serviceForm) servicePreview(line,serviceForm);
    const forecastNode = $('line-forecast');
    if (forecastChanged && forecastNode) {
      const estimate = daily().lines[line.id];
      const net = estimate ? estimate.revenue-estimate.cost : 0;
      forecastNode.className = signClass(net);
      forecastNode.textContent = money(net,true);
      $('line-forecast-cost').textContent = money(estimate?.cost ?? 0);
    }
    for (const item of panel.querySelectorAll('[data-action="show-line"]')) {
      const itemLine = state.lines.find(entry => entry.id === Number(item.dataset.value));
      item.querySelector('.line-operations').textContent = lineOperations(state,itemLine);
      item.querySelector('.line-crowding').textContent = lineCrowdingBadge(state,itemLine);
      const net=item.querySelector('.line-net');if(net)net.textContent=lineHourlyNet(state,itemLine);
    }
  }
}
function tutorialStep(stage = tutorialStage(state)) {
  if (stage===0) return {
    text:'원하는 역을 두 곳 건설하세요. 지도에서 + 표시를 눌러 건설할 수 있습니다.',
    button:'역 후보지 보기',action:()=>{
      changeTab('build');
      showPanel(false);
      camera.focus('core');
      render();
      updateCamera();
    }
  };
  if (stage===1 && draft && draft.stops.length<2) return {
    text:'지도에서 지은 역 중 두 곳을 선택하세요.',
    button:'지은 역 자동 선택',action:()=>{
      const built = Object.keys(state.stations).map(Number);
      draft.stops = [...new Set([...draft.stops,...built])].slice(0,2);
      render();
    }
  };
  if (stage===1) return {
    text:draft ? '정차 순서를 확인한 뒤 노선 건설을 누르세요.' : '노선 메뉴에서 새 노선을 만드세요.',
    button:draft ? '공사 보기' : '새 노선 만들기',
    action:()=>{
      if (draft) {
        showPanel();
        panel.querySelector('[data-action="save-line"]')?.focus({preventScroll:true});
      } else if (actions['start-draft']()) render();
    }
  };
  if (stage===2) return {
    text:state.fleet.length ? '보유 차량을 완행에 배정하세요. 필요하면 차량 메뉴에서 더 살 수 있습니다.' :
      '차량을 구매한 뒤 완행 노선에 배정하세요.',
    button:state.fleet.length ? '차량 배정' : '차량 구매',action:()=>{
      if (state.fleet.length) {
        currentLine = state.lines[0].id;
        currentKind = 'local';
        changeTab('lines');
        render();
        const picker = panel.querySelector('.fleet-picker');
        if (picker) sheet.scrollTop += picker.getBoundingClientRect().top-sheet.getBoundingClientRect().top-16;
      } else { changeTab('fleet'); render(); }
    }
  };
  if (stage===3) return {
    text:running ? '첫 열차가 승객을 태울 때까지 지도를 살펴보세요.' : '운행 시작을 눌러 첫 열차를 출발시키세요.',
    button:'운행 시작',action:()=>speedControls.querySelector('[data-speed="1"]').click(),waiting:running
  };
  return {text:'첫 승객을 태웠습니다!',button:'안내 마치기',action:dismissTutorial};
}

function renderTutorial() {
  const stage = tutorialStage(state);
  const visible = !state.gameOver && !state.tutorialDismissed && (stage<4 || state.tutorialPoints>0);
  tutorial.hidden = !visible;
  if (!visible) return;
  const step = tutorialStep(stage);
  $('first-run-stage').textContent = stage===4 ? '첫 운행 목표 달성' : '첫 운행 목표 '+(stage+1)+'/4';
  $('first-run-reward').textContent = stage===4 ? '총 +'+fmt(state.tutorialPoints)+'점' : '보상 +'+tutorialReward+'점';
  const instruction = $('first-run-instruction');
  if (instruction.textContent!==step.text) instruction.textContent = step.text;
  $('first-run-action').textContent = step.button;
  $('first-run-action').hidden = Boolean(step.waiting);
}

function dismissTutorial() {
  state.tutorialDismissed = true;
  save();
  renderTutorial();
}
$('first-run-action').addEventListener('click',()=>tutorialStep().action());
$('first-run-dismiss').addEventListener('click',dismissTutorial);
$('first-run-help').addEventListener('click',()=>{
  if (tutorialStage(state)===4 || state.gameOver) {
    $('first-run-dialog').showModal();
    return;
  }
  state.tutorialDismissed = false;
  save();
  renderTutorial();
});

function changeTab(name) {
  if (name !== tab) sheet.scrollTop = 0;
  tab = name;
  placement = false;
  showPanel();
  if (tab !== 'lines') draft = null;
}
const routeConfirm = $('route-confirm');
const routeChoice = $('route-choice');
let confirmRouteChange;
function confirmRoute(title,description,action,accept) {
  if (routeConfirm.open) return;
  $('route-confirm-title').textContent = title;
  $('route-confirm-description').textContent = description;
  $('route-confirm-accept').textContent = action;
  confirmRouteChange = accept;
  routeConfirm.returnValue = '';
  routeConfirm.showModal();
}
routeConfirm.addEventListener('close',()=>{
  const accept = confirmRouteChange;
  confirmRouteChange = null;
  if (routeConfirm.returnValue === 'accept' && !state.gameOver) accept?.();
});

function toggleDraftStop(id) {
  const order = draft.stops.indexOf(id);
  if (order>=0) draft.stops.splice(order,1);
  else if (draft.side==='edit' && !draft.circular && nearestRouteEnd(state,draft.stops,id)==='first') draft.stops.unshift(id);
  else draft.stops.push(id);
  showPanel();
  render();
}

function pickDraftStop(id) {
  const working = draft;
  if (draft.original && draft.side !== 'edit' && draft.original.stops.includes(id)) return toast('이미 이 노선에 포함된 역입니다.');
  if (state.stations[id] || draft.stops.includes(id)) return toggleDraftStop(id);
  const site = state.city.sites[id];
  confirmRoute('역이 건설되지 않았습니다',site.name+'역도 함께 건설하시겠습니까? 역 건설비 '+money(site.cost)+'은 노선 공사 때 함께 결제합니다.','역 추가',()=>{
    if (draft===working) toggleDraftStop(id);
  });
}

function changeSite(id) {
  if (!siteVisible(state,id)) return;
  const district=state.city.sites[id].area;
  if(!state.unlocked.includes(district)) {
    return toast(areas[district].name+' '+areas[district].unlockDay+'일차부터 · '+areas[district].desc);
  }
  if (draft) return pickDraftStop(id);
  selected = id;
  selectedLot = null;
  placement = false;
  tab = 'build';
  showPanel();
  sheet.scrollTop = 0;
  renderSites();
  renderMapControls();
  redrawMap();
  renderPanel();
}
function finishDraft() {
  if (!draft) return false;
  const { original,mode,side,circular = false,demolish } = draft;
  const plan = prepareRouteDraft(state,draft);
  if (!plan.valid || !original && state.lines.length >= colors.length) return false;
  if (duplicateRoute(state,plan.stops,original?.id,circular)) {
    toast('같은 정차 순서의 노선이 이미 있습니다.');
    return false;
  }
  const quote = trackWork(state,plan.path,mode,original,demolish,Boolean(original&&side!=='edit'));
  const line = original ?? newLine(state.lines.length,plan.stops,quote.segments,circular,state.hours);
  const operation = side === 'edit' ? ' 수정' : original ? ' 연장' : ' 공사';
  if (plan.newStations.some(id=>!siteVisible(state,id) || !state.unlocked.includes(state.city.sites[id].area)) ||
      !transact(line.name+operation,-(quote.cost+plan.stationCost))) return false;
  for (const id of plan.newStations) {
    state.stations[id] = {facility:null,builtAt:state.hours};
    rewardStationRequest(state,id);
  }
  line.circular = circular;
  if (circular) line.loopDirection ??= original ? 'both' : 'cw';
  if (original) {
    line.stops = plan.stops;
    line.track = quote.segments;
    line.sidings = (line.sidings ?? []).filter(id => line.stops.slice(1,-1).includes(id));
    const former = new Set(line.expressStops);
    line.expressStops = line.stops.filter(id => former.has(id));
    if (!expressValid(line)) {
      line.expressStops = [];
      line.services.express.enabled = false;
    }
    resetTraffic();
  } else state.lines.push(line);
  keepOrRemoveTracks(state,quote,demolish);
  if(demolish&&quote.removed.length)reportMinor(state,{target:line.id,label:line.name+' 선로 철거 민원',detail:'선로 철거에 따른 소음과 통행 불편 신고입니다.',action:'주민 안내 및 현장 정리',cost:25,expires:state.hours+2});
  complaint(state,line,quote);
  const noise = takeComplaint(state,currentMinute());
  currentLine = line.id;
  currentKind = 'local';
  draft = null;
  if (noise) setTimeout(()=>playIncident(noise),510);
  toast(line.name + (original ? operation+' 완료.' : ' 건설 완료. 완행에 차량을 배정하고 운행 시작을 누르세요.') +
    (plan.newStations.length ? ' 역 '+plan.newStations.length+'곳도 건설했습니다.' : '') +
    (noise ? ' 소음 민원이 접수되었습니다.' : ''));
  return true;
}
function repairAssets(kind,id,night=false) {
  if(state.gameOver)return false;
  const quotes=repairQuotes(state,kind,id,night).filter(q=>night||kind!=='line'||!Object.values(q.asset.services).some(s=>s.enabled));
  if(kind==='line'&&!night&&!quotes.length){toast('노선 운행을 모두 중지한 후 수리하세요.');return false;}
  const cost=roundMoney(quotes.reduce((s,x)=>s+x.cost,0));
  if(!cost||!transact((night?'야간 ':'')+(kind==='train'?'차량':'선로')+' 수리',-cost))return false;
  for(const {asset} of quotes){asset.durability=100;asset.repairUntil=night?state.hours:state.hours+1;}
  state.cost=roundMoney(state.cost+cost);
  state.today.cost=roundMoney(state.today.cost+cost);
  resetTraffic();toast('수리 완료 · '+money(cost));return true;
}
function buyTrain(cars) {
  const type = vehicles[cars];
  const train = { id:state.nextTrain,cars,purchasedAt:state.hours };
  if (!type || !transact(cars + '량 편성 차량 구매',-type.cost)) return false;
  state.nextTrain += 1;
  state.fleet.push(train);
  toast(trainLabel(train) + ' 구매 완료');
  return true;
}
function buildStation() {
  const place = state.city.sites[selected];
  if (!siteVisible(state,selected) || state.stations[selected] || !state.unlocked.includes(place.area) ||
      !transact(place.name + '역 건설',-place.cost)) return false;
  state.stations[selected] = { facility:null,builtAt:state.hours };
  const gained = rewardStationRequest(state,selected);
  toast(place.name+'역 건설 완료'+(gained ? ' · 주민 요청 달성 · 만족도 +'+fmt(gained)+'점 ('+requestReward.hours+'시간)' : ''));
  return true;
}
function buildOnLot(key) {
  const station=state.stations[selected];
  if (!station || tab!=='lot') return false;
  const lots=stationLots(state,selected);
  const lot = lots[selectedLot];
  if (!lot || lot.key || !state.unlocked.includes(lot.area) || !Object.hasOwn(amenities,key)) return false;
  const item = amenities[key];
  const { count,limit,matches,here } = facilityAvailability(state,key,cityPopulation(state),selected);
  if (!matches) { toast(item.at.label+' 주변에서만 건설할 수 있습니다.'); return false; }
  if (here || key === 'landmark' && count) { toast('이미 '+item.name+'이 있습니다.'); return false; }
  if (count >= limit) { toast('도시 인구 기준 시설 한도에 도달했습니다.'); return false; }
  if (!transact(stationName(state,selected,false)+' 인근 '+item.name,-item.cost)) return false;
  station.buildings = lots.map(lot=>lot.key);
  station.buildings[selectedLot] = key;
  tab = 'build';
  selectedLot = null;
  toast(item.name+' 완공 · 잠재 수요 +'+item.demand+'명/시간');
  return true;
}
function renameStation(form) {
  const station = state.stations[selected];
  if (!station) return false;
  const input = form.elements['station-name'];
  const name = input.value.trim().replace(/\s+/g,' ');
  if (!name || name.length > 24) {
    toast('역 이름을 1~24자로 입력하세요.');
    return false;
  }
  const previous = stationName(state,selected,false);
  if (name === previous) return false;
  station.name = name;
  for (const incident of state.incidents) {
    if (incident.target === selected && (incident.kind === 'station' || incident.minor) && incident.label.startsWith(previous + ' ')) {
      incident.label = name + incident.label.slice(previous.length);
    }
  }
  toast('역 이름을 ' + name + '(으)로 바꿨습니다.');
  return true;
}
function applyFare(form) {
  const data = new FormData(form);
  const amount = Number(data.get('fare'));
  const express = data.get('express-fare');
  if (!validFare(amount)) {
    toast(fmt(minFare) + '~' + fmt(maxFare) + '원 사이에서 ' + fmt(fareStep) + '원 단위로 입력하세요.');
    return false;
  }
  if (!express?.trim() || !validExpressFare(Number(express))) {
    toast('급행 추가 운임은 0~'+fmt(maxExpressFare)+'원 사이에서 '+fmt(fareStep)+'원 단위로 입력하세요.');
    return false;
  }
  if (amount === currentFare(state) && Number(express) === currentExpressFare(state)) return false;
  state.fare = amount;
  state.expressFare = Number(express);
  toast('기본운임 '+fmt(amount)+'원 · 급행 추가 '+fmt(state.expressFare)+'원으로 저장했습니다.');
  return true;
}
function signStationContract(form) {
  const product = form.dataset.product;
  const [company,days] = new FormData(form).get('offer').split(':').map(Number);
  const station = state.stations[selected];
  if (!station) return false;
  const offer = contractOffer(state,selected,product,company,days,potential(state,selected));
  if (!offer) return false;
  const label = contractProducts[product].title;
  transact(stationName(state,selected,false) + ' ' + label + ' · ' + offer.company,offer.value);
  (station.contracts ??= {})[product] = offer;
  toast(label + ' ' + days + '일 계약 체결 · +' + money(offer.value));
  return true;
}
function developCity(kind) {
  const plot = currentPlot();
  const offer = developmentOffer(state,plot,kind);
  if (!offer || !state.unlocked.includes(plot.area) || !transact(plot.name + ' ' + development[kind].name,-offer.cost)) return false;
  addDevelopment(state,plot,kind,offer);
  toast(plot.name + ' 개발 ' + offer.level + '단계 완료');
  return true;
}
let saleId = null;
let saleQuote = null;
function refreshSale() {
  const train = state.fleet.find(item => item.id === saleId);
  const offer = train ? usedTrainOffer(state,train) : null;
  const eligible = offer && !offer.assigned && !offer.broken;
  $('confirm-sale').disabled = !eligible;
  $('sale-summary').textContent = eligible
    ? trainLabel(train) + ' · 차령 ' + fmt(offer.age) + '일 · 판매 대금 ' + money(offer.value)
    : '기지에 대기 중인 정상 차량을 판매할 수 있습니다.';
  saleQuote = eligible ? offer.value : null;
}
function openTrainSale(id) {
  saleId = Number(id);
  refreshSale();
  const dialog = $('sale-dialog');
  dialog.returnValue = 'cancel';
  dialog.showModal();
}
$('sale-dialog').addEventListener('close',() => {
  const train = state.fleet.find(item => item.id === saleId);
  const quoted = saleQuote;
  saleId = saleQuote = null;
  if ($('sale-dialog').returnValue !== 'sell' || !train) return;
  const offer = usedTrainOffer(state,train);
  if (offer.assigned || offer.broken || offer.value !== quoted) {
    toast('차량 상태나 시세가 바뀌었습니다. 판매 조건을 다시 확인하세요.');
    return;
  }
  transact(trainLabel(train) + ' 중고 판매',offer.value);
  state.fleet = state.fleet.filter(item => item.id !== train.id);
  commit();
  toast('차량을 판매하고 ' + money(offer.value) + '을 받았습니다.');
});
function clearIncident(choice) {
  const [id,method] = choice.split(':');
  const event = state.incidents.find(entry=>entry.id === Number(id));
  const response = incidentResponse(event);
  if (state.gameOver || !response || (event.minor && method === 'satisfaction')) return;
  const prices = responsePrices(event);
  if (method === 'cash') {
    if (!transact(event.label+' · '+response.title,-prices.cash)) return;
    state.responseCost = roundMoney((state.responseCost ?? 0)+prices.cash);
  } else if (method === 'satisfaction') {
    if (state.satisfaction <= prices.satisfaction) return;
    adjustSatisfaction(state,-prices.satisfaction,'긴급 임시 조치');
  } else if (method === 'points') {
    if (scoreCard(state).score < prices.points) return;
    state.scoreSpent = (state.scoreSpent ?? 0)+prices.points;
  } else return;
  applyResponse(state,event);
  toast(event.label+' 처리 완료'+(method === 'points' ? ' · 운영점수 '+fmt(prices.points)+'점 사용' : ''));
  commit();
}
function applyIdentity(line,data) {
  const name = data.get('name')?.trim();
  const color = data.get('color');
  if (!name || name.length > 24 || !/^#[0-9a-f]{6}$/i.test(color)) {
    toast('노선 이름과 색을 확인하세요.');
    return false;
  }
  line.name = name;
  line.color = color;
  toast('노선 이름과 색을 저장했습니다.');
  return true;
}
function applyExpress(line,data) {
  const choices = new Set(data.getAll('stop').map(Number));
  const stops = line.stops.filter(id => choices.has(id));
  if (!expressValid({ ...line, expressStops:stops })) {
    toast('급행 종착역을 두 곳 이상 고르고, 그 사이 역을 한 곳 이상 통과해야 합니다.');
    return false;
  }
  line.expressStops = stops;
  toast('급행 정차역을 저장했습니다.');
  return true;
}
function readServiceForm(form) {
  const data = new FormData(form);
  const value = key=>data.get(key)?.trim() ? Number(data.get(key)) : NaN;
  return { enabled:data.has('enabled'), start:value('start'), end:value('end'), interval:value('interval'),
    trains:[...new Set(data.getAll('train').map(Number))], direction:data.get('loop-direction') };
}

function serviceError(line,config) {
  const {enabled,start,end,interval,trains} = config;
  if (!Number.isInteger(start) || start<0 || start>23) return '첫차 시각은 0~23 사이의 정수로 입력하세요.';
  if (!Number.isInteger(end) || end<0 || end>24) return '운행 종료는 0~24 사이의 정수로 입력하세요.';
  if (start===end) return '첫차 시각과 운행 종료 시각을 다르게 입력하세요.';
  if (!intervals.includes(interval) && interval !== line.services[currentKind].interval) return '목표 배차를 선택하세요.';
  const key = serviceKey(line.id,currentKind);
  const assigned = trainAssignments(state);
  if (trains.some(id=>!state.fleet.some(train=>train.id===id) || assigned.has(id) && assigned.get(id)!==key)) {
    return '다른 계통에 배정된 차량이나 보유하지 않은 차량은 사용할 수 없습니다.';
  }
  if (!enabled) return '';
  if (currentKind==='express' && !expressReady(line)) return '급행 정차역을 저장하고 필요한 대피선을 설치하세요.';
  if (!state.fleet.length) return '보유 차량이 없습니다. 아래 차량 구매 버튼으로 차량을 구매하세요.';
  if (!trains.length) return panel.querySelector('.fleet-picker') ?
    '배정 차량에서 열차를 한 대 이상 선택하세요.' : '이 계통에 배정할 수 있는 차량이 없습니다. 차량을 추가 구매하거나 다른 계통의 배정을 해제하세요.';
  const broken = affectedTargets(state,'train');
  if (trains.every(id=>broken.has(id))) return '선택한 차량이 모두 고장 상태입니다. 차량을 수리하거나 다른 차량을 배정하세요.';
  return '';
}

function servicePreview(line,form) {
  const config = readServiceForm(form);
  const saved = line.services[currentKind];
  const scheduled = saved.enabled && saved.trains.length>0;
  const changed = ['start','end','interval'].some(key=>config[key]!==saved[key]) ||
    config.trains.length!==saved.trains.length || config.trains.some(id=>!saved.trains.includes(id)) ||
    Boolean(config.direction && config.direction!==(line.loopDirection ?? 'both'));
  const submit = form.querySelector('#submit-service');
  const stop = form.querySelector('#stop-service');
  submit.textContent = scheduled ? '변경 저장' : '운행 시작';
  submit.hidden = scheduled && (!changed || !config.enabled);
  submit.disabled = currentKind==='express' && !expressReady(line);
  stop.hidden = !scheduled;
  const preview = form.querySelector('#service-preview');
  if (scheduled && !config.enabled) {
    preview.textContent = '운행 정지를 누르면 이 계통만 멈춥니다.';
    return;
  }
  config.enabled = true;
  const error = serviceError(line,config);
  if (error) {
    preview.textContent = submit.disabled ? error : '';
    return;
  }
  const trial = { ...line,services:{ ...line.services,[currentKind]:config } };
  if (line.circular && ['both','cw','ccw'].includes(config.direction)) trial.loopDirection = config.direction;
  const info = serviceInfo(state,trial,currentKind,config.start);
  const timing = (!scheduled || changed ? '변경 후 예상' : '현재 설정')+' · ';
  preview.textContent = timing+capacitySummary(info)+' · 시간당 '+money(info.cost)+
    (info.headway>config.interval+.05 ? ' · 목표 배차에 맞추려면 차량을 더 배정하거나 노선을 점검하세요.' : '');
}

function applyService(line,form) {
  const config = { ...readServiceForm(form),enabled:true };
  const error = serviceError(line,config);
  if (error) {
    const feedback = form.querySelector('#service-error');
    feedback.hidden = false;
    feedback.textContent = error;
    feedback.focus();
    return false;
  }
  const { direction,...service } = config;
  if (line.circular && ['both','cw','ccw'].includes(direction)) line.loopDirection = direction;
  line.services[currentKind] = service;
  const next = serviceInfo(state,line,currentKind);
  toast(next.active ? '운행 시간표를 저장했습니다.' : '시간표를 저장했습니다. 운행은 첫차 시각에 시작됩니다.');
  return true;
}
function buildSiding(id) {
  const line = lineSelected();
  if (!line || !line.stops.slice(1,-1).includes(id) || line.sidings?.includes(id)) return false;
  if (!transact(line.name + ' ' + stationName(state,id,false) + ' 대피선',-sidingCost)) return false;
  (line.sidings ??= []).push(id);
  toast(stationName(state,id,false) + ' 대피선을 설치했습니다.');
  return true;
}
function commit() {
  awardTutorialProgress(state);
  recordGoals(state);
  if (state.gameOver) finishGame();
  forecast = null;
  announceUnlocks(unlockAreas(state));
  announceNewSites(revealCitySites(state));
  save();
  render();
}

$('map-controls').addEventListener('click',event => {
  const mode = event.target.closest('[data-map-mode]')?.dataset.mapMode;
  if (!mode) return;
  mapMode = mode;
  mapLine = null;
  crowdingDetails = false;
  renderMapControls();
  redrawMap();
});
$('map-line').addEventListener('change',event => {
  mapLine = event.target.value === 'all' ? null : Number(event.target.value);
  redrawMap();
});
$('crowding-toggle').addEventListener('click',()=>{
  crowdingDetails = !crowdingDetails;
  renderMapControls();
  redrawMap();
});
function showStatusDetails(show) {
  if (show && compactLayout.matches && !sheet.hidden) showPanel(false);
  statusSheet.hidden = !show;
  $('hud-toggle').setAttribute('aria-expanded',String(show));
  if (show) renderStatusDetails();
}
$('hud-detail-content').addEventListener('click',event=>{
  const metric = event.target.closest('[data-metric]')?.dataset.metric;
  if (metric) openMetrics(metric);
});
$('hud-toggle').addEventListener('click',()=>{
  statusPinned = !statusPinned;
  showStatusDetails(statusPinned);
});
function closeStatusDetails() {
  statusPinned = false;
  showStatusDetails(false);
}
$('close-status').addEventListener('click',()=>{
  closeStatusDetails();
  $('hud-toggle').focus({preventScroll:true});
});
$('hud-details').addEventListener('pointerenter',event=>{
  if (!compactLayout.matches && event.pointerType === 'mouse') showStatusDetails(true);
});
$('hud-details').addEventListener('pointerleave',()=>{
  if (!compactLayout.matches && !statusPinned) showStatusDetails(false);
});
document.addEventListener('keydown',event=>{
  if (event.key === 'Escape' && !$('hud-detail-content').hidden) {
    closeStatusDetails();
  }
});
$('morning-news').addEventListener('click',()=>{
  $('morning-content').innerHTML = morningView(state);
  state.newsReadDay = Math.floor(state.hours/24)+1;
  $('morning-dialog').showModal();
  save();
  updateStats();
});
$('morning-content').addEventListener('click',event=>{
  const target = event.target.closest('[data-request-site]');
  if (!target) return;
  const id = Number(target.dataset.requestSite);
  $('morning-dialog').close();
  changeTab('build');
  camera.focusPoint(state.city.sites[id]);
  changeSite(id);
  updateCamera();
});
$('festival-banner').addEventListener('click',()=>{
  const festival = activeFestival(state);
  if (!festival) return;
  changeTab('build');
  camera.focusPoint(state.city.sites[festival.station]);
  changeSite(festival.station);
  updateCamera();
});

$('sites').addEventListener('click',event => {
  const button = event.target.closest('[data-site]');
  if (button) changeSite(Number(button.dataset.site));
});
mapToolsToggle.addEventListener('click',()=>{
  mapToolsToggle.setAttribute('aria-expanded',String(mapToolsToggle.getAttribute('aria-expanded') === 'false'));
});
tabs.addEventListener('click',event => {
  const name = event.target.dataset.tab;
  if (!name) return;
  if (name === tab && !$('panel-sheet').hidden) { if (!draft) showPanel(false); return; }
  changeTab(name);
  render();
});
$('plots').addEventListener('click',event => {
  const button = event.target.closest('[data-plot]');
  if (!button) return;
  selectedPlot = button.dataset.plot;
  showPanel();
  renderSites();
  renderPanel();
});
$('lots').addEventListener('click',event => {
  const button=event.target.closest('[data-lot]');
  if (!button) return;
  selected=Number(button.dataset.station);
  selectedLot=Number(button.dataset.lot);
  tab='lot';
  showPanel();
  renderSites();
  renderPanel();
});
$('close-panel').addEventListener('click',()=>{
  if (draft) {
    draft = null;
    placement = false;
    render();
  }
  showPanel(false);
  $('map').focus({preventScroll:true});
});
$('draft-summary').addEventListener('click',()=>showPanel());
function togglePlacement(on) {
  placement=on;
  selectedLot=null;
  tab='build';
  showPanel(false);
  if (on) {
    if (state.stations[selected]) {
      camera.focusPoint(state.city.sites[selected]);
      updateCamera();
    }
  }
  renderSites();
  renderMapControls();
  redrawMap();
  renderPanel();
}
$('zoom-out').addEventListener('click',()=>{camera.zoomBy(1/1.25);updateCamera();});
$('zoom-in').addEventListener('click',()=>{camera.zoomBy(1.25);updateCamera();});
$('zoom-fit').addEventListener('click',()=>{camera.fit();updateCamera();});
const onlineRankDialog = $('online-rank-dialog');
let rankingRequest;

function renderOnlineRanking() {
  const active = document.activeElement;
  const containers = [null,onlineRankDialog.open ? $('online-rank-content') : null];
  for (const [index,section] of containers.entries()) {
    if (!section) continue;
    const restoreFocus = Boolean(active?.dataset.action && section.contains(active));
    section.innerHTML = onlineRankingsView(state,onlineRanking,index === 1);
    if (!restoreFocus) continue;
    const replacement = [...section.querySelectorAll('[data-action]')].find(node=>
      node.dataset.action === active.dataset.action && node.dataset.value === active.dataset.value && !node.disabled);
    replacement?.focus({preventScroll:true});
  }
}

async function refreshOnlineRanking() {
  rankingRequest?.abort();
  const request = new AbortController();
  rankingRequest = request;
  Object.assign(onlineRanking,{ phase:'loading', entries:[], message:'', firstDate:null,lastDate:null });
  renderOnlineRanking();
  try {
    if (onlineRanking.history) {
      Object.assign(onlineRanking,{ entries:[], hasMore:false, phase:'ready' });
    } else {
      const { entries, firstDate, lastDate, hasMore } = await fetchFirebaseRankings(onlineRanking.period,onlineRanking.terrain??'all');
      if (request.signal.aborted) return;
      Object.assign(onlineRanking,{ entries, firstDate, lastDate, hasMore, phase:'ready' });
    }
  } catch {
    if (request.signal.aborted) return;
    onlineRanking.phase = 'error';
    onlineRanking.message = '순위를 불러오지 못했습니다. 잠시 후 다시 시도하세요.';
  }
  renderOnlineRanking();
}

const rankingActions = {
  'rank-terrain':value=>{onlineRanking.terrain=value;onlineRanking.history=false;onlineRanking.page=1;refreshOnlineRanking();},
  'rank-period':value=>{
    if (onlineRanking.period === value && !onlineRanking.history) return;
    Object.assign(onlineRanking,{period:value,history:false,page:1});
    refreshOnlineRanking();
  },
  'rank-history':()=>{
    onlineRanking.history = !onlineRanking.history;
    onlineRanking.page = 1;
    refreshOnlineRanking();
  },
  'rank-page':value=>{
    onlineRanking.page += Number(value);
    refreshOnlineRanking();
  },
  'refresh-online-score':()=>refreshOnlineRanking()
};

function handleRankingAction(button) {
  if (!button || !Object.hasOwn(rankingActions,button.dataset.action)) return false;
  rankingActions[button.dataset.action](button.dataset.value);
  return true;
}

function openOnlineRanking() {
  if (onlineRankDialog.open) return;
  $('ranking-reset').hidden = !state.gameOver;
  onlineRankDialog.showModal();
  refreshOnlineRanking();
}

for (const button of ['open-online-rankings','game-over-rankings']) $(button).addEventListener('click',openOnlineRanking);
onlineRankDialog.addEventListener('click',event=>handleRankingAction(event.target.closest('[data-action]')));

const rankKey = 'haeon-metro-rankings';
function rankings() {
  try { return JSON.parse(localStorage.getItem(rankKey) ?? '[]'); }
  catch { return []; }
}
function saveScore() {
  if (state.freeMode) return false;
  const id = state.city.seed + ':' + state.city.name;
  const current = { ...scoreCard(state),minute:currentMinute(),id };
  const records = rankings();
  const previous = records.find(entry => entry.id === id);
  const updated = [...records.filter(entry => entry.id !== id),
    previous?.score > current.score ? previous : current].sort((a,b) => b.score-a.score).slice(0,20);
  try { localStorage.setItem(rankKey,JSON.stringify(updated)); }
  catch { toast('이 브라우저에 점수를 저장할 수 없습니다.');return false; }
  return true;
}
const finalDialog = $('game-over-dialog');
const rankingForm = $('final-ranking-form');
const finalRankingText = $('game-over-ranking');
const skipRanking = $('game-over-view');
const restartAfterGameOver = $('game-over-reset');
const recoverWithPoints = $('game-over-exchange');
const exchangeDialog = $('satisfaction-exchange-dialog');
const exchangeForm = $('satisfaction-exchange-form');
function updateSatisfactionExchange() {
  const gain = satisfactionExchangeLimit(state);
  $('satisfaction-exchange-confirm').disabled = !gain;
  $('satisfaction-exchange-confirm').textContent = gain ? '만족도 '+fmt(gain)+'점으로 환산해 재개' : '점수 부족';
  $('satisfaction-exchange-balance').textContent = '보유 운영점수 '+fmt(scoreCard(state).score)+'점 (최대 +'+fmt(gain)+'점 환산 가능)';
}

function openSatisfactionExchange() {
  if (exchangeDialog.open || !satisfactionExchangeLimit(state)) return;
  updateSatisfactionExchange();
  exchangeDialog.showModal();
}

const metricDialog = $('metric-dialog');
let activeMetric = 'satisfaction';
for (const [key,[label,,id]] of Object.entries(metricLabels)) {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'metric-trigger';
  trigger.setAttribute('aria-label',label+' 추이 보기');
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.addEventListener('click',()=>openMetrics(key));
  $(id).parentElement.append(trigger);
  const option = document.createElement('button');
  option.type = 'button';
  option.className = 'secondary';
  option.dataset.metric = key;
  option.textContent = label;
  option.addEventListener('click',()=>openMetrics(key));
  $('metric-options').append(option);
}
function renderMetrics() {
  const [label,unit] = metricLabels[activeMetric];
  const current = metricSnapshot(state);
  const points = [...(state.metricHistory ?? []).filter(point=>point.hour<current.hour),current].slice(-168);
  $('metric-title').textContent = label+' 추이';
  $('metric-value').textContent = '현재 '+fmt(current[activeMetric])+unit;
  $('metric-period').textContent = points.length>1 ? '최근 최대 7일 · 게임 시간 1시간 간격' : '운영을 진행하면 매 시간 지표가 기록됩니다.';
  for (const button of $('metric-options').children) {
    button.setAttribute('aria-pressed',String(button.dataset.metric===activeMetric));
  }
  const canvas=$('metric-chart');
  canvas.setAttribute('aria-label',label+' 그래프 · 시작 '+fmt(points[0][activeMetric])+unit+' · 현재 '+fmt(current[activeMetric])+unit);
  drawMetric(canvas,points,activeMetric);
  const history=$('metric-satisfaction-history');history.hidden=activeMetric!=='satisfaction';if(!history.hidden)history.innerHTML=satisfactionHistoryView(state);
  const policy=$('metric-crowding-policy');policy.hidden=activeMetric!=='load';if(!policy.hidden){const markup=crowdingPolicyView(state,'metric');if(policy.innerHTML!==markup)policy.innerHTML=markup;}
  const detail=$('metric-detail');const markup=metricDetailView(state,activeMetric,cityPopulation(state),state.today.riders,currentMinute());detail.hidden=!markup;if(detail.innerHTML!==markup){const expanded=[...detail.querySelectorAll('details')].map(d=>d.open);const scroll=detail.scrollTop;detail.innerHTML=markup;detail.querySelectorAll('details').forEach((d,i)=>d.open=expanded[i]??false);detail.scrollTop=scroll;}
}
function openMetrics(key) {
  activeMetric = key;
  if (!metricDialog.open) metricDialog.showModal();
  renderMetrics();
}

exchangeForm.addEventListener('submit',event=>{
  event.preventDefault();
  const gain = satisfactionExchangeLimit(state);
  if (!exchangeSatisfaction(state,gain)) return;
  exchangeDialog.close();
  gameOverAnnounced = false;
  delete state.rankChoice;
  delete state.finalRank;
  delete state.rankCheckpointDay;
  finalDialog.close();
  commit();
  toast('운영점수 '+fmt(gain * satisfactionExchangeRate)+'점 사용 · 만족도 '+fmt(gain)+'점으로 운영을 재개합니다.');
});
recoverWithPoints.addEventListener('click',openSatisfactionExchange);

// One remote record per run; serialize requests so older checkpoints cannot overwrite the final score.
const rankWrites=new WeakMap();
function ensureRunRank(run){
 run.rankKey??=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 run.rankNickname??='철도운영자'+String(Math.floor(Math.random()*100000)).padStart(5,'0');
}
function writeRunRank(run,nickname,status,keepalive=false){
 if(run.freeMode)return Promise.resolve(false);
 ensureRunRank(run);
 const score=status==='finished'?(run.finalScore??scoreCard(run)):scoreCard(run);
 const now=Date.now();
 const payload={nickname,city:score.city,terrain:run.city.terrain??'기존 지도',mapSeed:run.city.seed??null,gameVersion:63,fleet:run.fleet.length,score:score.score,day:score.day,cash:score.cash,satisfaction:score.satisfaction,stations:score.stations,lines:score.lines,timestamp:now,updatedAt:now,status};
 const send=async()=>{const response=await fetch(FIREBASE_DB_URL+'/rankings/'+run.rankKey+'.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive});if(!response.ok)throw Error('ranking write failed');return true;};
 const previous=rankWrites.get(run);
 const pending=previous?previous.catch(()=>{}).then(send):send();
 rankWrites.set(run,pending);
 pending.finally(()=>{if(rankWrites.get(run)===pending)rankWrites.delete(run);}).catch(()=>{});
 return pending;
}
function checkpointRank(status='running',force=false){
 const run=state;
 if(run.gameOver||run.freeMode||run.riders<1000||!run.lines.length)return;
 const day=Math.floor(run.hours/24);
 if(!force&&run.rankCheckpointDay===day)return;
 ensureRunRank(run);
 run.rankCheckpointDay=day;save();
 void writeRunRank(run,run.rankNickname,status,true).catch(()=>{if(state===run){delete run.rankCheckpointDay;save();}});
}
function finishGame(reopen = false) {
  if (!gameOverAnnounced) {
    gameOverAnnounced = true;
    if (exchangeDialog.open) exchangeDialog.close();
    toggleTime(false);
    state.finalScore ??= { ...scoreCard(state),minute:currentMinute() };
    state.rankNickname ??= '철도운영자'+String(Math.floor(Math.random()*100000)).padStart(5,'0');
    state.rankTimestamp ??= Date.now();
    save();
  }
  if (finalDialog.open || (!reopen && state.rankChoice)) return;
  const run = state;
  $('game-over-reason').textContent = state.gameOverReason === 'satisfaction'
    ? '승객 만족도가 0점에 도달해 운영이 중단됐습니다.'
    : '자금이 −500만 원 이하이고 운행 적자가 3시간 누적돼 운영이 중단됐습니다.';
  rankingForm.hidden = Boolean(run.freeMode);
  $('ranking-nickname').value=run.rankNickname??'';
  recoverWithPoints.hidden = !satisfactionExchangeLimit(run);
  $('play-free').hidden = state.gameOverReason === 'satisfaction' || Boolean(state.revivalUsed);
  skipRanking.textContent = '운영 기록 보기';
  finalRankingText.textContent = '최종 '+fmt(run.finalScore.score)+'점';
  finalDialog.showModal();
  if(run.rankChoice==='saved')finalRankingText.textContent+=' · '+run.rankNickname+(run.finalRank?' · 일간 '+fmt(run.finalRank)+'위':' · 등록 완료');
  else if(!run.freeMode)void registerFinalRank(run,run.rankNickname);
}

rankingForm.addEventListener('submit',event=>{
 event.preventDefault();
 const nickname=$('ranking-nickname').value.trim()||state.rankNickname;
 if(nickname)void registerFinalRank(state,nickname);
});
async function registerFinalRank(run,nickname){
 const submit=rankingForm.querySelector('[type=submit]'),input=$('ranking-nickname');
 if(!run.gameOver||run.freeMode||submit.disabled)return;
 if(!nickname||nickname.length>20||/[\p{Cc}\p{Cf}]/u.test(nickname)){
 input.setCustomValidity('랭킹에 표시할 이름을 확인하세요.');input.reportValidity();return;
 }
  submit.disabled = skipRanking.disabled = restartAfterGameOver.disabled = $('play-free').disabled = $('game-over-rankings').disabled = true;
  recoverWithPoints.hidden = true;
  try {
    ensureRunRank(run);
    save();
    await writeRunRank(run,nickname,'finished',true);
    const payload={score:run.finalScore.score};
const { entries, firstDate } = await fetchFirebaseRankings('day').catch(()=>({entries:null,firstDate:null}));
const rank = entries ? entries.filter(e => e.score > payload.score).length + 1 : null;
    if (state !== run) return;
    run.rankChoice = 'saved';
    run.finalRank = rank;
    run.finalRankDate = firstDate;
    run.rankNickname = nickname;
    saveScore();
    save();
    rankingForm.hidden = false;
    $('ranking-nickname').value=nickname;
    skipRanking.textContent = '운영 기록 보기';
    finalRankingText.textContent = nickname+' · '+(rank===null?'등록 완료':'일간 '+fmt(rank)+'위로 등록 완료');
    refreshOnlineRanking();
  } catch {
    if (state === run) finalRankingText.textContent = '등록하지 못했습니다. 잠시 후 다시 시도하세요.';
  } finally {
    submit.disabled = skipRanking.disabled = restartAfterGameOver.disabled = $('play-free').disabled = $('game-over-rankings').disabled = false;
    if(state===run)recoverWithPoints.hidden=!satisfactionExchangeLimit(run);
  }
}
$('ranking-nickname').addEventListener('input',event=>event.target.setCustomValidity(''));
finalDialog.addEventListener('cancel',event=>event.preventDefault());
skipRanking.addEventListener('click',()=>{
  state.rankChoice ??= 'skipped';
  save();
  finalDialog.close();
  changeTab('career');
  render();
});
$('play-free').addEventListener('click',()=>{
  if (state.gameOverReason === 'satisfaction' || state.revivalUsed) return;
  state.rankChoice ??= 'skipped';
  state.freeMode = true;
  state.gameOver = false;
  state.lossStreak = 0;
  if (state.cash<1200) transact('자유모드 재개 지원금',roundMoney(1200-state.cash));
  if (state.satisfaction<45) adjustSatisfaction(state,45-state.satisfaction,'자유모드 운영 재개');
  finalDialog.close();
  commit();
  playbackSpeed = 1;
  toggleTime(true);
  toast('자유모드로 전환했습니다. 이 모드의 실적은 랭킹에 반영되지 않습니다.');
});
function buyPermit(key) {
  if (!Object.hasOwn(expansionFees,key) || state.unlocked.includes(key)) return false;
  if (Math.floor(state.hours/24)+1 < areas[key].unlockDay) return false;
  if (!transact(areas[key].name+' 건설권',-expansionFees[key])) return false;
  state.unlocked.push(key);
  toast(areas[key].name+' 건설권을 취득했습니다.');
  return true;
}

const actions = {
  'open-final':() => { finishGame(true); return false; },
  'start-new-game':() => { openResetDialog(); return false; },
  'save-score':() => { if (saveScore()) renderPanel(); return false; },
  'buy-permit':buyPermit,
  'toggle-demolition':() => { if (!draft) return false; draft.demolish = !draft.demolish; return true; },
  'edit-line':() => {
    const original = lineSelected();
    if (!original) return false;
    draft = { stops:[...original.stops],mode:'preserve',original,side:'edit',circular:Boolean(original.circular) };
    placement=false;
    showPanel();
    sheet.scrollTop = 0;
    return true;
  },
  'develop-city':developCity,
  'build-siding':value => buildSiding(Number(value)),
  'build-station':buildStation,
  'build-on-lot':buildOnLot,
  'return-station':() => { tab='build'; selectedLot=null; return true; },
  'repair-train':value=>repairAssets('train',value),
  'repair-line':value=>repairAssets('line',value),
  'buy-train':value => buyTrain(Number(value)),
  'save-line':finishDraft,
  'start-draft-from-site':() => {
    if (state.lines.length >= colors.length || !siteVisible(state,selected) || !state.unlocked.includes(state.city.sites[selected].area)) return false;
    draft = { stops:[selected],mode:'surface',original:null };
    tab = 'lines';
    placement=false;
    showPanel();
    sheet.scrollTop = 0;
    return true;
  },
  'start-draft':() => {
    if (Object.keys(state.stations).length < 2 || state.lines.length >= colors.length) return false;
    draft = { stops:[],mode:'surface',original:null };
    tab = 'lines';
    placement=false;
    showPanel();
    sheet.scrollTop = 0;
    return true;
  },
  'route-shape':value => {
    if (!draft || draft.original) return false;
    draft.circular = value === '1';
    return true;
  },
  'cancel-draft':() => { draft = null; return true; },
  'extend-line':() => {
    const original = lineSelected();
    if (!original || original.circular) return false;
    draft = { stops:[],mode:original.track.at(-1)?.mode??'surface',original,side:'nearest' };
    placement=false;
    showPanel();
    sheet.scrollTop = 0;
    return true;
  },
  'track-mode':mode => {
    if (!draft || (!modes[mode] && !(mode==='preserve'&&draft.original&&draft.side==='edit'))) return false;
    if(draft.original&&draft.side==='edit'&&mode!=='preserve'&&draft.original.track.every(s=>(s.mode??'surface')===mode))return false;
    draft.mode = mode;
    return true;
  },
  'move-stop':value => {
    const index = draft?.stops.indexOf(Number(value)) ?? -1;
    if (index < 1) return false;
    [draft.stops[index-1],draft.stops[index]] = [draft.stops[index],draft.stops[index-1]];
    return true;
  },
  'remove-stop':value => { draft.stops = draft.stops.filter(id => id !== Number(value)); return true; },
  'show-line':value => {
    currentLine = Number(value);
    currentKind = 'local';
    sheet.scrollTop = 0;
    return true;
  },
  'show-service':value => {
    if (lineSelected()?.circular || !kinds[value]) return false;
    currentKind = value;
    return true;
  },
  'stop-service':() => {
    const config = lineSelected()?.services[currentKind];
    if (!config?.enabled) return false;
    config.enabled = false;
    config.manuallyStopped = true;
    resetTraffic();
    toast(kinds[currentKind]+' 운행을 정지했습니다.');
    return true;
  },
  'go-tab':value => { changeTab(value); return true; }
};
const constructionActions = new Set(['build-station','build-on-lot','develop-city','build-siding','save-line']);
panel.addEventListener('click',event => {
  sound.unlock();
  const button = event.target.closest('[data-action]');
  if (!button) return;
  if (handleRankingAction(button)) return;
  const { action,value } = button.dataset;
  if (state.gameOver && !['save-score','open-final','start-new-game','go-tab','station-line','show-line','show-service','show-crowding'].includes(action)) return;
  if (action === 'sell-train') {
    openTrainSale(value);
    return;
  }
  if (action === 'open-lots' || action === 'view-station-facility') {
    const lots = stationLots(state,selected);
    const lot = action === 'view-station-facility' ? lots[Number(value)] : lots.find(item=>!item.key);
    if (!lot) return toast('빈 시설 부지가 없습니다.');
    selectedLot = lot.index;
    tab = 'lot';
    placement = false;
    showPanel();
    sheet.scrollTop = 0;
    renderSites();
    renderPanel();
    return;
  }
  if (action === 'contract-company' || action === 'contract-duration') {
    const [product,company,days] = value.split(':');
    const choices = contractSelections(selected);
    choices[product] = {company:Number(company),days:days ? Number(days) : choices[product]?.days};
    const contracts = $('station-contracts');
    if (contracts) {
      contracts.innerHTML = stationContracts(state,selected,choices);
      const replacement = [...contracts.querySelectorAll('[data-action]')].find(node=>node.dataset.action===action && node.dataset.value===value);
      replacement?.focus({preventScroll:true});
    }
    return;
  }
  if (action === 'extend-from-site') {
    const lines = extendableLines(state,selected);
    if (!lines.length) return;
    $('extension-lines').innerHTML = lineChoices(state,lines,'choose-extension');
    routeChoice.showModal();
    return;
  }
  if (action === 'assign-fleet') {
    changeTab('lines');
    render();
    panel.querySelector('.fleet-picker input')?.focus();
    return;
  }
  if (action === 'station-line' || action === 'show-line') {
    if (action === 'station-line') changeTab('lines');
    actions['show-line'](value);
    render();
    panel.querySelector('.operating-lines [aria-pressed="true"]')?.focus({preventScroll:true});
    return;
  }
  if (action === 'show-crowding') {
    mapMode = 'crowding';
    mapLine = Number(value);
    showPanel(false);
    renderMapControls();
    redrawMap();
    $('map-line').focus();
    return;
  }
  if (actions[action]?.(value)) {
    if (constructionActions.has(action)) sound.play('build');
    commit();
  }
});
routeChoice.addEventListener('click',event=>{
  const choice = event.target.closest('[data-action="choose-extension"]');
  if (!choice || state.gameOver) return;
  const line = extendableLines(state,selected).find(item => item.id === Number(choice.dataset.value));
  if (!line) return;
  routeChoice.close();
  currentLine = line.id;
  currentKind = 'local';
  changeTab('lines');
  actions['extend-line']();
  render();
  pickDraftStop(selected);
});
const forms = { 'line-identity':applyIdentity, 'express-stops':applyExpress };
panel.addEventListener('submit',event => {
  const form = event.target;
  if (state.gameOver) { event.preventDefault(); return; }
  if (form.dataset.form === 'station-contract') {
    event.preventDefault();
    if (signStationContract(form)) commit();
    return;
  }
  if (form.dataset.form === 'station-name') {
    event.preventDefault();
    if (renameStation(form)) {
      commit();
      panel.querySelector('[name="station-name"]')?.focus({preventScroll:true});
    }
    return;
  }
  if (form.dataset.form === 'fare') {
    event.preventDefault();
    if (applyFare(form)) {
      commit();
      panel.querySelector('[name="fare"]')?.focus();
    }
    return;
  }
  if (form.dataset.form === 'service' && lineSelected()) {
    event.preventDefault();
    if (form.querySelector('#submit-service').hidden) return;
    const config = lineSelected().services[currentKind];
    const starting = !config.enabled || !config.trains.length;
    if (!applyService(lineSelected(),form)) return;
    commit();
    if (starting && !running) {
      sound.unlock();
      operationGuide.hidden = true;
      toggleTime(true);
    }
    return;
  }
  const handler = forms[form.dataset.form];
  if (!handler || !lineSelected()) return;
  event.preventDefault();
  if (handler(lineSelected(),new FormData(form))) commit();
});
panel.addEventListener('input',event=>{
  const form = event.target.closest('[data-form="service"]');
  if (!form || !lineSelected()) return;
  form.querySelector('#service-error').hidden = true;
  servicePreview(lineSelected(),form);
});
function setCrowdingCap(value) {
 const cap=Number(value);
 if(state.gameOver||![100,125,150,175,200].includes(cap))return false;
 state.maxCrowding=cap;state.allowOvercapacity=cap>100;commit();
 if(metricDialog.open)renderMetrics();
 return true;
}
$('metric-crowding-policy').addEventListener('change',event=>{
 if(event.target.name==='metric-max-crowding'&&event.target.checked)setCrowdingCap(event.target.value);
});
panel.addEventListener('change',event=>{
  const input = event.target;
  if (input.name === 'max-crowding' && !state.gameOver) {
    setCrowdingCap(input.value);return;
  }
  if (input.name === 'overcapacity' && !state.gameOver) {
    state.allowOvercapacity = input.checked;
    commit();
    panel.querySelector('[name="overcapacity"]')?.focus({preventScroll:true});
    return;
  }
  const key = input.value;
  if (input.name !== 'maintenance' || state.gameOver || !Object.hasOwn(maintenance,key)) return;
  (state.maintenance ??= {})[key] = input.checked;
  commit();
  panel.querySelector('[name="maintenance"][value="'+key+'"]')?.focus({preventScroll:true});
});
incidentPanel.addEventListener('wheel',event=>{
  if (event.ctrlKey || event.deltaX || !event.deltaY || incidentPanel.scrollWidth <= incidentPanel.clientWidth) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? incidentPanel.clientWidth : 1;
  incidentPanel.scrollLeft += event.deltaY*unit;
},{passive:false});
incidentPanel.addEventListener('click',event => {
  const button = event.target.closest('[data-action="clear-incident"]');
  if (button) clearIncident(button.dataset.value);
});
incidentOpen.addEventListener('click',openIncidentDialog);
$('incident-detail').addEventListener('click',event=>{
  const button = event.target.closest('[data-action="clear-incident"]');
  if (button) clearIncident(button.dataset.value);
});
for (const [id,direction] of [['incident-prev',-1],['incident-next',1]]) {
  $(id).addEventListener('click',()=>{
    renderIncidentDetail(direction);
    updateClock();
  });
}
incidentDialog.addEventListener('close',()=>{
  if (!incidentOpen.hidden && compactLayout.matches) incidentOpen.focus({preventScroll:true});
});
$('night-report').addEventListener('change',event=>{
  const key=event.target.dataset.nightPlan;
  if(!key||state.gameOver)return;
  const selected=new Set(state.nightPlan??[]);
  if(event.target.checked)selected.add(key);else selected.delete(key);
  state.nightPlan=[...selected];save();updateStats();
});
$('night-report').addEventListener('click',event => {
  if(event.target.closest('#toggle-night-plan')){const keys=[...$('night-report').querySelectorAll('[data-night-plan]:not(:disabled)')].map(n=>n.dataset.nightPlan);const all=keys.every(k=>(state.nightPlan??[]).includes(k));state.nightPlan=all?[]:keys;save();updateStats();return;}

  if(event.target.closest('#apply-night-plan')&&!$('night-log').hidden&&!scheduledService(state)&&!state.gameOver){
    const chosen=state.nightPlan??[];
    const day=inspectionDay(nextServiceHour(state));
    const offers=nightInspectionOffers(state,day).filter(x=>!x.done&&chosen.includes('inspect-'+x.key));
    const repairs=['train','line'].filter(k=>chosen.includes('repair-'+k));
    const total=roundMoney(offers.reduce((s,x)=>s+x.cost,0)+repairs.reduce((s,k)=>s+repairQuotes(state,k,'all',true).reduce((n,x)=>n+x.cost,0),0));
    if(!total||state.cash<total){toast('정비 비용을 확인하세요.');return;}
    for(const k of repairs)if(repairQuotes(state,k,'all',true).length)repairAssets(k,'all',true);
    const cost=roundMoney(offers.reduce((s,x)=>s+x.cost,0));
    if(cost&&transact('야간 예방 점검',-cost)){
      recordNightInspection(state,offers,day);
      state.cost=roundMoney(state.cost+cost);
      state.today.cost=roundMoney(state.today.cost+cost);
      state.today.inspectionCost=roundMoney((state.today.inspectionCost??0)+cost);
      state.nightInspectionCost=roundMoney((state.nightInspectionCost??0)+cost);
    }
    commit();toast('선택 야간 정비 완료 · '+money(total));return;
  }

  const repair=event.target.closest('[data-night-repair]')?.dataset.nightRepair;
  if(repair && !$('night-log').hidden && !scheduledService(state)){if(repairAssets(repair,'all',true))commit();return;}

  if (event.target.closest('#open-night-inspection') && !$('night-log').hidden) {
    inspectionPausedRun = running ? state : null;
    $('night-inspection-options').innerHTML = nightInspectionView(state,inspectionDay(nextServiceHour(state)));
    nightInspectionDialog.showModal();
    if (running) toggleTime(false);
    return;
  }
  if (!event.target.closest('#skip-night')) return;
  const result = skipOffHours(state);
  if (!result) return;
  hourProgress = 0;
  if (state.gameOver) finishGame();
  else checkpointRank();
  animationTime = 0;
  if (running) previousFrame = performance.now();
  sound.moving(false);
  resetTraffic();
  forecast = null;
  save();
  render();
  const activeSpeed = speedControls.querySelector('[aria-pressed="true"]');
  activeSpeed?.focus({preventScroll:true});
  if (result.unlocked.length) announceUnlocks([...new Set(result.unlocked)]);
  else if (!state.gameOver && !result.newSites.length) toast('다음 첫차 시각으로 이동했습니다.');
  announceNewSites(result.newSites);
  if (result.alert) { playIncident(result.alert); toast(result.alert.label+' · 지도 상단 민원 카드를 확인하세요.'); }
});
$('night-inspection-options').addEventListener('click',event=>{
  const choice = event.target.closest('[data-action="inspect-night"]')?.dataset.value;
  if (!choice || !nightInspectionDialog.open || $('night-log').hidden || state.gameOver) return;
  const day = inspectionDay(nextServiceHour(state));
  const offers = nightInspectionOffers(state,day).filter(offer=>!offer.done && (choice === 'all' || choice === offer.key));
  const cost = offers.reduce((sum,offer)=>sum+offer.cost,0);
  const label = choice === 'all' ? '야간 시설 일괄 점검' : offers[0]?.label;
  if (!cost || !transact(label,-cost)) return;
  recordNightInspection(state,offers,day);
  state.cost = roundMoney(state.cost+cost);
  state.nightInspectionCost = roundMoney((state.nightInspectionCost ?? 0)+cost);
  state.today.cost = roundMoney(state.today.cost+cost);
  state.today.inspectionCost = roundMoney((state.today.inspectionCost ?? 0)+cost);
  commit();
  nightInspectionDialog.querySelector('.dialog-actions button').focus({preventScroll:true});
  toast(label+' 완료 · '+money(cost));
});
nightInspectionDialog.addEventListener('close',()=>{
  const resume = inspectionPausedRun === state && !$('night-log').hidden && !document.hidden;
  inspectionPausedRun = null;
  if (resume) toggleTime(true);
  $('open-night-inspection')?.focus({preventScroll:true});
});
const operationGuide = $('operation-guide');
let requestedSpeed = 1;
const guideText = {
  'stopped': ['노선 운행이 정지돼 있습니다. 노선 메뉴에서 운행 시작을 누르세요.','노선 메뉴 열기'],
  'no-line': ['역 두 곳을 연결해 노선을 만들어야 운행할 수 있습니다.','노선 메뉴 열기'],
  'no-train': ['보유 차량이 없습니다. 차량을 구매한 뒤 운행 시작을 누르세요.','차량 구매'],
  'broken': ['운행 가능한 차량이 고장으로 빠졌습니다. 지도 위 민원 카드에서 수리하세요.','민원 보기'],
  'assigned': ['가동 가능한 차량이 다른 계통에 배정돼 있습니다. 배정을 해제하거나 차량을 추가로 구매하세요.','차량 메뉴 열기'],
  'pick-train': ['운행하려면 차량을 한 대 이상 배정하세요.','차량 배정']
};
let guideReason;

function showOperationGuide(result,speed=1) {
  requestedSpeed = speed;
  guideReason = result.reason;
  const [text,action] = guideText[guideReason];
  $('operation-reason').textContent = text;
  $('operation-next').textContent = action;
  operationGuide.hidden = false;
}

$('operation-next').addEventListener('click',()=>{
  if (guideReason === 'broken') {
    if (compactLayout.matches) openIncidentDialog();
    else if (!incidentPanel.hidden) incidentPanel.focus();
    return;
  }
  operationGuide.hidden = true;
  if (guideReason === 'pick-train' && panel.querySelector('.fleet-picker input')) {
    panel.querySelector('.fleet-picker input').focus();
    return;
  }
  changeTab(['no-line','stopped'].includes(guideReason) ? 'lines' : 'fleet');
  render();
  $('close-panel').focus();
});
$('operation-dismiss').addEventListener('click',()=>{ operationGuide.hidden = true; });
$('time-only').addEventListener('click',()=>{
  if (state.gameOver) return;
  operationGuide.hidden = true;
  playbackSpeed = requestedSpeed;
  toggleTime(true);
});

speedControls.addEventListener('click',event => {
  const button = event.target.closest('[data-speed]');
  if (!button) return;
  const speed = Number(button.dataset.speed);
  if (state.gameOver || speed === (running ? playbackSpeed : 0)) return;
  sound.unlock();
  const starting = !running && speed > 0;
  if (starting) {
    const result = startOperation(state,currentLine);
    if (result.reason) {
      showOperationGuide(result,speed);
      return;
    }
    if (result.line) {
      currentLine = result.line.id;
      currentKind = 'local';
      commit();
      toast(result.line.name+' 완행을 켰습니다.'+(result.train ? ' '+trainLabel(result.train)+'을 배정했습니다.' : ''));
    } else if (!scheduledService(state)) {
      const first = nextServiceHour(state);
      if (first !== null) toast('현재 운행 시간이 아닙니다. 다음 첫차는 '+String(first%24).padStart(2,'0')+':00입니다.');
    }
  }
  operationGuide.hidden = true;
  if (speed) playbackSpeed = speed;
  toggleTime(speed > 0);
  if (!running) save();
});
function openResetDialog() {
  const dialog = $('reset-dialog');
  dialog.returnValue = 'cancel';
  $('city-name-input').value = '해온시';
  document.querySelector('input[name="city-terrain"][value="random"]').checked=true;
  dialog.showModal();
}
for (const button of [$('reset'),restartAfterGameOver,$('ranking-reset')]) {
  button.addEventListener('click',openResetDialog);
}
$('reset-dialog').addEventListener('close',() => {
  if ($('reset-dialog').returnValue !== 'reset') return;
  toggleTime(false);
  operationGuide.hidden = true;
  if (state.lines.length && !state.gameOver && !state.freeMode) {saveScore();checkpointRank('finished',true);}
  if (onlineRankDialog.open) onlineRankDialog.close();
  if (finalDialog.open) finalDialog.close();
  closeStatusDetails();
  state = newGame(undefined,$('city-name-input').value.trim() || '해온시',document.querySelector('input[name="city-terrain"]:checked')?.value??'random');
  gameOverAnnounced = false;
  $('ranking-nickname').value = '';
  selected = 5;
  selectedPlot = state.city.plots.find(plot=>plot.area==='core')?.id;
  selectedLot = null;
  placement = false;
  camera.focus('core');
  showPanel(false);
  tab = 'build';
  currentLine = null;
  currentKind = 'local';
  mapMode = 'routes';
  mapLine = null;
  crowdingDetails = false;
  $('night-log').open = false;
  mapToolsToggle.setAttribute('aria-expanded','false');
  draft = null;
  animationTime = 0;
  hourProgress = 0;
  commit();
  updateCamera();
  toast('새 게임을 시작했습니다.');
});
document.addEventListener('visibilitychange',() => {
  sound.visible(!document.hidden);
  if (document.hidden) inspectionPausedRun = null;
  if (document.hidden && running) {
    toggleTime(false);
    save();
  }
  if(document.hidden)checkpointRank('paused',true);
  else checkpointRank('running',true);
});
window.addEventListener('pagehide',()=>{save();checkpointRank('paused',true);});
window.addEventListener('storage',event => {
  if (event.key !== saveKey || !event.newValue) return;
  toggleTime(false);
  state = load();
  gameOverAnnounced = false;
  if (onlineRankDialog.open) onlineRankDialog.close();
  if (exchangeDialog.open) exchangeDialog.close();
  if (finalDialog.open) finalDialog.close();
  if (nightInspectionDialog.open) nightInspectionDialog.close();
  if (incidentDialog.open) incidentDialog.close();
  animationTime = 0;
  hourProgress = savedProgress();
  forecast = null;
  draft = null;
  if (!lineSelected()) {
    currentLine = state.lines[0]?.id ?? null;
    currentKind = 'local';
  }
  if (tab==='lot') tab='build';
  selectedLot = null;
  placement = false;
  if (!state.city.plots.some(plot=>plot.id===selectedPlot && state.unlocked.includes(plot.area))) {
    selectedPlot = state.city.plots.find(plot=>plot.area==='core')?.id;
    camera.focus('core');
    showPanel(false);
    selected = 5;
  }
  render();
  updateCamera();
  if (state.gameOver) finishGame();
});
moveMobilePanels();
compactLayout.addEventListener('change',moveMobilePanels);
resizeMap(()=>{ redrawMap(); updateCamera(); });
render();
if (state.gameOver) finishGame();
try {
  if (!localStorage.getItem(saveKey)) {
    save();
    if (!state.lines.length && !Object.keys(state.stations).length) $('reset').click();
  }
} catch { /* Local storage is optional. */ }

const mapSurface = $('map');
const pointers = new Map();
const mapControls = '.map-hud,#incident,.edge-panel,.night-log,.map-legend,.crowding-report,#festival-banner';
let moved = false;
let ignoreTap = false;
function pointersCenter() {
  const [a,b]=[...pointers.values()];
  return { x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y) };
}
mapSurface.addEventListener('pointerdown',event=>{
  if (event.target.closest(mapControls)) return;
  if (compactLayout.matches) mapToolsToggle.setAttribute('aria-expanded','false');
  if (pointers.size === 0) { moved=false; ignoreTap=false; }
  if (event.pointerType === 'mouse' && (event.button !== 0 || event.target.closest('[data-site],[data-lot],[data-plot]'))) return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY});
  if (pointers.size >= 2) {
    moved=true;
    ignoreTap=true;
    for(const id of pointers.keys()) mapSurface.setPointerCapture(id);
  }
});
mapSurface.addEventListener('pointermove',event=>{
  const old=pointers.get(event.pointerId);
  if(!old) return;
  if (event.pointerType === 'mouse' && !(event.buttons&1)) return releasePointer(event);
  const before=pointers.size>=2?pointersCenter():null;
  const next={...old,x:event.clientX,y:event.clientY};
  if(!moved && Math.hypot(next.x-next.startX,next.y-next.startY)>6) {
    moved=true;
    ignoreTap=true;
    mapSurface.setPointerCapture(event.pointerId);
  }
  pointers.set(event.pointerId,next);
  if(!moved) return;
  if(before) {
    const after=pointersCenter();
    const bounds=mapSurface.getBoundingClientRect();
    if(before.distance>0) camera.zoomBy(after.distance/before.distance,before.x-bounds.left,before.y-bounds.top);
    camera.pan(after.x-before.x,after.y-before.y);
  } else camera.pan(next.x-old.x,next.y-old.y);
  updateCamera();
});
function releasePointer(event) {
  pointers.delete(event.pointerId);
}
mapSurface.addEventListener('pointerup',releasePointer);
mapSurface.addEventListener('pointercancel',releasePointer);
mapSurface.addEventListener('lostpointercapture',releasePointer);
mapSurface.addEventListener('pointerleave',event=>{
  if(!mapSurface.hasPointerCapture(event.pointerId)) releasePointer(event);
});
mapSurface.addEventListener('click',event=>{
  if(!ignoreTap || event.target.closest(mapControls)) return;
  ignoreTap=false;
  if(event.detail!==0) { event.preventDefault();event.stopPropagation(); }
},true);
mapSurface.addEventListener('click',event=>{
  if (placement && !event.target.closest(mapControls+',button')) togglePlacement(false);
});
mapSurface.addEventListener('dragstart',event=>{
  if (!event.target.closest(mapControls)) event.preventDefault();
});
mapSurface.addEventListener('wheel',event=>{
  if (event.target.closest(mapControls)) return;
  event.preventDefault();
  const bounds=mapSurface.getBoundingClientRect();
  camera.zoomBy(Math.exp(-event.deltaY*.0012),event.clientX-bounds.left,event.clientY-bounds.top);
  updateCamera();
},{passive:false});
mapSurface.addEventListener('keydown',event=>{
  if(event.target!==mapSurface) return;
  const moves={ ArrowLeft:[75,0],ArrowRight:[-75,0],ArrowUp:[0,75],ArrowDown:[0,-75] };
  if (!moves[event.key]) return;
  event.preventDefault();
  camera.pan(...moves[event.key]);
  updateCamera();
});
