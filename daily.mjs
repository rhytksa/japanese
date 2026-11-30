const dayNumber = hour => Math.floor(hour/24) + 1;
const rounded = value => Math.round(value*1000)/1000;

export function startDay(state, partial = false) {
  return {
    day:dayNumber(state.hours), partial,
    cashBefore:state.cash, satisfactionBefore:state.satisfaction, responseBefore:state.responseCost ?? 0,
    riders:0, revenue:0, cost:0, maintenanceCost:0, peak:null, operatingHours:0
  };
}

export function dayReport(state) {
  const day = state.today;
  const cost = rounded(day.cost + (state.responseCost ?? 0) - day.responseBefore);
  return {
    day:day.day, partial:day.partial, riders:day.riders, revenue:day.revenue, cost, maintenanceCost:day.maintenanceCost ?? 0,
    inspectionCost:day.inspectionCost ?? 0,
    profit:rounded(day.revenue-cost), peak:day.peak, operatingHours:day.operatingHours,
    cashChange:rounded(state.cash-day.cashBefore),
    satisfactionChange:rounded(state.satisfaction-day.satisfactionBefore)
  };
}

export function recordOperatingHour(state, hour) {
  const day = state.today;
  day.riders += hour.riders;
  day.revenue = rounded(day.revenue+hour.revenue);
  day.cost = rounded(day.cost+hour.cost);
  if (Object.keys(hour.services).length) {
    day.peak = Math.max(day.peak ?? 0,hour.load);
    day.operatingHours += 1;
  }
}

export function rollDay(state) {
  if (state.today.day === dayNumber(state.hours)) return;
  state.previousDay = dayReport(state);
  state.profitStreak = state.previousDay.operatingHours>0&&state.previousDay.profit>0?(state.profitStreak??0)+1:0;
  state.today = startDay(state);
}
