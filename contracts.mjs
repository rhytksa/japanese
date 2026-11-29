import { amenities, facilityKeys } from './amenities.mjs?v=37';
export const sponsors = [
  { name:'해온메디컬', factor:1 },
  { name:'한빛금융', factor:1.15 },
  { name:'라온리테일', factor:1.3 }
];
export const contractDays = [7,14,30];
export const contractProducts = {
  naming:{ title:'역명 병기권', description:'역명 옆에 이 역에 실제로 조성된 시설명을 표시합니다.' },
  ads:{ title:'역사 내 광고', description:'대합실 광고판에 기업 광고를 게시합니다.' }
};

export function stationConnected(state,id) {
  return state.lines.some(line=>line.stops.includes(Number(id)));
}

export function activeContract(state,id,product) {
  const contract = state.stations[id]?.contracts?.[product];
  if (!(contract?.expires > state.hours)) return null;
  if (product === 'ads' && !stationConnected(state,id)) return null;
  if (product === 'naming' && !contractCompanies(state,id,product,true).some(item=>item.name === contract.company)) return null;
  return contract;
}

const localSponsors = {
  homes:{ name:'아파트 단지',factor:1 },
  offices:{ name:'오피스 타워',factor:1.15 },
  mall:{ name:'쇼핑몰',factor:1.3 },
  cityhall:{ name:'시청',factor:1 }
};

export function contractCompanies(state,id,product,includeExistingDestinations = false) {
  if (product === 'ads') return stationConnected(state,id) ? sponsors : [];
  const destinationFacilities = ['airport','busTerminal','railway'];
  return [...new Set(facilityKeys(state.stations[id]))].filter(key=>includeExistingDestinations || !destinationFacilities.includes(key))
    .map(key=>localSponsors[key] ?? (Object.hasOwn(amenities,key) ? { name:amenities[key].name,factor:1 } : null)).filter(Boolean);
}

export function contractOffer(state,id,product,companyIndex,days,demand) {
  const station = state.stations[id];
  const sponsor = contractCompanies(state,id,product)[companyIndex];
  if (!station || !Object.hasOwn(contractProducts,product) || !sponsor ||
      !contractDays.includes(days) || activeContract(state,id,product)) return null;
  const weekly = product === 'naming' ? 28+.6*demand : 12+.27*demand;
  const durationFactor = (product === 'ads' ? { 7:1,14:1.75,30:3.25 } : { 7:1,14:1.85,30:3.6 })[days];
  const value = Math.round(weekly*sponsor.factor*durationFactor);
  return { company:sponsor.name, days, value, expires:state.hours+days*24 };
}

export function normalizeContracts(state) {
  for (const [id,station] of Object.entries(state.stations)) {
    const naming = station.contracts?.naming;
    const actual = contractCompanies(state,id,'naming',true);
    if (naming && !actual.some(item=>item.name === naming.company)) delete station.contracts.naming;
    delete station.sponsor;
  }
}

export function expireContracts(state) {
  let expired = false;
  for (const station of Object.values(state.stations)) {
    for (const [product,contract] of Object.entries(station.contracts ?? {})) {
      if (contract.expires > state.hours) continue;
      delete station.contracts[product];
      expired = true;
    }
  }
  return expired;
}
