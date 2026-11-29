export function planFestival(state) {
  const day = Math.floor(state.hours/24);
  if (state.festivalDay === day) return;
  state.festivalDay = day;
  state.festival = null;
  if (day === 0) return;
  let seed = Math.imul((state.city.seed ?? 20261124)^day,0x45d9f3b);
  seed = Math.imul(seed^(seed>>>16),0x45d9f3b);
  if (((seed^(seed>>>16))>>>0)%100 >= 38) return;
  const served = new Set(state.lines.flatMap(line => line.stops));
  const candidates = Object.keys(state.stations).map(Number).filter(id => served.has(id));
  if (!candidates.length) return;
  const station = candidates[(seed>>>8)%candidates.length];
  const start = day*24+9+(seed>>>21)%6;
  const duration = 3+(seed>>>27)%3;
  const title = ['거리문화 축제','지역 먹거리 축제','시민 음악 축제'][(seed>>>13)%3];
  state.festival = { station,start,end:start+duration,title };
}

export function activeFestival(state,time=state.hours) {
  const event = state.festival;
  return event && event.start <= time && time < event.end ? event : null;
}
