import { coastAt, isSea } from './city.mjs?v=37';
import { districtOf } from './districts.mjs?v=34';

export const facilityTiers = {
  basic:{ label:'생활시설', first:0, initial:2, step:25000 },
  civic:{ label:'공공·상업·문화시설', first:40000, initial:1, step:50000 },
  regional:{ label:'대형 시설', first:80000, initial:1, step:100000 },
  landmark:{ label:'도시 랜드마크', first:120000, initial:1 }
};

export const amenities = {
  park:{ name:'공원', cost:130, demand:28, type:'leisure', art:'park', icon:'♧', tier:'basic', arrivalBonus:.045 },
  homes:{ name:'아파트 단지', cost:230, demand:35, type:'home', art:'home', icon:'⌂', tier:'basic', arrivalBonus:.035 },
  offices:{ name:'오피스 타워', cost:310, demand:48, type:'office', art:'office', icon:'▥', tier:'basic', arrivalBonus:.055 },
  hospital:{ name:'병원', cost:460, demand:60, type:'hub', art:'hospital', icon:'✚', tier:'civic', arrivalBonus:.105 },
  agency:{ name:'관공서', cost:365, demand:38, type:'office', art:'agency', icon:'▦', tier:'civic', arrivalBonus:.075 },
  fire:{ name:'소방서', cost:330, demand:16, type:'office', art:'fire', icon:'✦', tier:'civic', arrivalBonus:.065 },
  police:{ name:'경찰서', cost:350, demand:24, type:'office', art:'police', icon:'◇', tier:'civic', arrivalBonus:.07 },
  stadium:{ name:'경기장', cost:535, demand:82, type:'leisure', art:'stadium', icon:'◎', tier:'civic', arrivalBonus:.12 },
  mall:{ name:'쇼핑몰', cost:400, demand:64, type:'shop', art:'shop', icon:'▤', tier:'civic', arrivalBonus:.10 },
  busTerminal:{ name:'버스터미널', cost:920, demand:94, type:'hub', art:'bus', icon:'▣', tier:'regional', arrivalBonus:.14,
    at:{ id:9, label:'남부터미널역' } },
  railway:{ name:'철도역', cost:1400, demand:116, type:'hub', art:'rail', icon:'▤', tier:'regional', arrivalBonus:.16,
    at:{ district:'rail', label:'철도 환승 거점역' } },
  airport:{ name:'공항', cost:2600, demand:142, type:'hub', art:'air', icon:'✈', tier:'regional', arrivalBonus:.20,
    at:{ district:'air', label:'공항역' } },
  amusement:{ name:'놀이공원', cost:1250, demand:96, type:'leisure', art:'amusement', icon:'◎', tier:'regional', arrivalBonus:.18,
    at:{ id:23, label:'아쿠아파크역' } },
  cityhall:{ name:'시청 청사', cost:850, demand:64, type:'office', art:'cityhall', icon:'⚑', tier:'regional', arrivalBonus:.14,
    at:{ id:5, label:'시청역' } },
  harbor:{ name:'항구', cost:1650, demand:110, type:'hub', art:'port', icon:'⚓', tier:'regional', arrivalBonus:.16,
    at:{ district:'port', label:'항구역' } },
  landmark:{ name:'랜드마크', cost:12000, demand:175, type:'leisure', art:'landmark', icon:'✦', tier:'landmark', arrivalBonus:.32 }
};

export function facilityKeys(station) {
  return station?.buildings ? station.buildings.filter(Boolean) :
    [station?.facility,...(station?.amenities ?? [])].filter(Boolean);
}

export function facilitySatisfactionRate(station) {
  const bonus = facilityKeys(station).reduce((total,key)=>total+(amenities[key]?.arrivalBonus ?? 0),0);
  return Math.min(.50,bonus)/100;
}

export function facilitySatisfactionBonus(state,arrivals) {
  return Math.min(.45,Object.entries(arrivals).reduce((total,[id,riders])=>
    total+riders*facilitySatisfactionRate(state.stations[id]),0));
}

export function facilityAvailability(state,key,population,id) {
  const item = amenities[key];
  const tier = facilityTiers[item.tier];
  const count = Object.values(state.stations).reduce((sum,station) =>
    sum+facilityKeys(station).filter(name=>name === key).length,0);
  const limit = population < tier.first ? 0 : tier.initial + (tier.step ? Math.floor((population-tier.first)/tier.step) : 0);
  const at = item.at;
  const matches = !at || (at.id !== undefined ? id === at.id : districtOf(id,state.city.sites[id]).kind === at.district);
  const here = Boolean(at && facilityKeys(state.stations[id]).includes(key));
  const requiredPopulation = tier.step ? tier.first+Math.max(0,count-tier.initial+1)*tier.step : tier.first;
  return { count,limit,matches,here,requiredPopulation };
}

const lotOffsets = [[-7,7],[1,8],[8,6],[-8,-6],[-1,-9],[8,-7]];
export function lotArt(key) {
  return amenities[key]?.art;
}

export function stationLots(state,id) {
  const place = state.city.sites[id];
  const station = state.stations[id];
  if (!station) return [];
  const allocation = Array.from({length:lotOffsets.length},(_,i)=>station.buildings?.[i] ?? null);
  if (!station.buildings) {
    const kinds = facilityKeys(station);
    for (const key of kinds) {
      const slot = station.lots?.[key];
      if (Number.isInteger(slot) && slot >= 0 && slot < allocation.length && !allocation[slot]) allocation[slot]=key;
    }
    for (const key of kinds) {
      const index = allocation.indexOf(null);
      if (index >= 0 && !allocation.includes(key)) allocation[index]=key;
    }
  }
  return lotOffsets.map(([dx,dy],index) => {
    const x = place.x+dx;
    const shore = coastAt(state.city,x);
    if (place.island) {
      const point = { x,y:place.y+dy };
      const land = isSea(state.city,point) ? { x:place.x+dx/2,y:place.y+dy/2 } : point;
      return { id,index,key:allocation[index],...land,area:place.area };
    }
    const y = place.y+dy >= shore ? Math.min(place.y,shore)-4-index*2.3 : place.y+dy;
    return { id,index,key:allocation[index],x,y,area:place.area };
  });
}
