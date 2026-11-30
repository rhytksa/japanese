export const inspectionRiskFactor = .84;
export const nightInspectionFactor = .72;
const wearReliefPerInspection = .02;
const maxWearRelief = .20;

export const maintenance = {
  stationCleaning:{label:'역사 청소', cost:1.2, quality:.40},
  trainCleaning:{label:'차량 청소', cost:1.1, quality:.35},
  elevators:{label:'엘리베이터 운행', cost:1.6, quality:.35},
  escalators:{label:'에스컬레이터 운행', cost:1.4, quality:.30},
  accessible:{label:'장애인 편의시설 운영', cost:1, quality:.40},
  shops:{label:'역사 내 매점', cost:.7, quality:.20},
  conveniences:{label:'역사 내 편의시설 운영', cost:.8, quality:.25},
  inspections:{label:'역사·선로 점검', cost:1.5, quality:0},
  trainInspections:{label:'차량 점검', cost:1, quality:0}
};

export const defaultMaintenance = Object.fromEntries(Object.keys(maintenance).map(key=>[key,key!=='trainInspections']));

export const nightInspectionItems = {
  stations:{label:'역사·선로 점검', cost:({stations,lines})=>3*stations+4*lines},
  trains:{label:'차량 점검', cost:({lines,trains})=>trains ? 8*lines+3*trains : 0},
  elevators:{
    label:'엘리베이터 점검', cost:({stations})=>2*stations, equipment:'엘리베이터 고장',
    detail:'일부 엘리베이터를 정지하고 계단과 우회 동선을 안내하고 있습니다.',
    action:'승강기 정비반 파견', repair:34, duration:3, chance:.003
  },
  escalators:{
    label:'에스컬레이터 점검', cost:({stations})=>1.5*stations, equipment:'에스컬레이터 고장',
    detail:'고장 설비의 진입을 막고 계단을 안내하고 있습니다.',
    action:'구동부 긴급 정비', repair:27, duration:2, chance:.0035
  },
  conveniences:{
    label:'화장실 점검', cost:({stations})=>stations, equipment:'역사 화장실 고장',
    detail:'고장 난 화장실을 폐쇄하고 다른 화장실을 안내하고 있습니다.',
    action:'배관·위생 설비 수리', repair:18, duration:2, chance:.002
  }
};

export function nightInspectionOffers(state,day) {
  const scope = {stations:Object.keys(state.stations).length,lines:state.lines.length,trains:state.fleet.length};
  return Object.entries(nightInspectionItems).flatMap(([key,item])=>{
    if (item.equipment && !state.maintenance?.[key]) return [];
    const cost = item.cost(scope);
    return cost ? [{key,label:item.label,cost,done:state.nightInspections?.[key]?.day===day}] : [];
  });
}

export function nightInspectionRisk(state,key,hour,wear = 0) {
  const history = state.nightInspections?.[key];
  if (!history) return 1;
  const sameDay = history.day === Math.floor(hour/24)+1;
  const relief = Math.min(maxWearRelief,history.count*wearReliefPerInspection);
  return (sameDay ? nightInspectionFactor : 1)*(1-relief*wear);
}

export function recordNightInspection(state,offers,day) {
  const inspections = state.nightInspections ??= {};
  for (const {key} of offers) {
    inspections[key] = {day,count:(inspections[key]?.count ?? 0)+1};
  }
}

export function upkeep(state) {
  const stations = Object.keys(state.stations).length;
  let cost = 0;
  let quality = 0;
  for (const [key,item] of Object.entries(maintenance)) {
    if (state.maintenance?.[key]) {
      cost += item.cost*stations;
      quality += item.quality;
    }
  }
  return { stations, cost, quality:stations ? quality-1.25 : 0 };
}

export const durability = asset => Math.max(0,Math.min(100,Number.isFinite(asset.durability)?asset.durability:100));
export const durabilityRisk = asset => 1+9*Math.pow(1-durability(asset)/100,2);
export const wearFactor = (state,key,hour) => (state.maintenance?.[key==='trains'?'trainInspections':'inspections']?.valueOf() ? .7 : 1)*(state.nightInspections?.[key]?.day===Math.floor(hour/24)+1 ? .8 : 1);
export function repairQuotes(state,kind,id='all',night=false) {
 const assets=kind==='train'?state.fleet:state.lines;
 return assets.filter(a=>(id==='all'||String(a.id)===String(id))&&durability(a)<99.999).map(asset=>({asset,cost:Math.max(.1,Math.round((100-durability(asset))*(kind==='train'?asset.cars*1.5:Math.max(2,asset.track.length*2))*(night ? .8 : 1)*10)/10)}));
}
