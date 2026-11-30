import { quoteTrack, distanceBetween } from './city.mjs?v=49';

const keyOf = (from,to) => Math.min(from,to)+':'+Math.max(from,to);

export function trackWork(state,path,mode,original,remove = false) {
  const registry = new Map((state.spareTracks ?? []).map(seg => [keyOf(seg.from,seg.to),seg]));
  for (const line of state.lines) for (const seg of line.track) registry.set(keyOf(seg.from,seg.to),seg);
  const quote = { segments:[], cost:original ? 0 : 105, base:original ? 0 : 105, extra:0,
    bridges:0, tunnels:0, waterTunnels:0, risk:0, reused:0, removed:[] };
  for (const [index,from] of path.slice(0,-1).entries()) {
    const to = path[index+1];
    const old = registry.get(keyOf(from,to));
    if (old) {
      quote.segments.push({ ...old, from,to });
      quote.reused++;
      continue;
    }
    const addition = quoteTrack(state,[from,to],mode,false);
    quote.segments.push(addition.segments[0]);
    quote.base += addition.base-55;
    for (const field of ['extra','bridges','tunnels','waterTunnels']) quote[field] += addition[field];
    quote.risk = Math.max(quote.risk,addition.risk);
  }
  const used = new Set(quote.segments.map(seg => keyOf(seg.from,seg.to)));
  for (const line of state.lines.filter(line => line !== original)) {
    for (const seg of line.track) used.add(keyOf(seg.from,seg.to));
  }
  quote.removed = (original?.track ?? []).filter(seg => !used.has(keyOf(seg.from,seg.to)));
  quote.demolition = remove ? quote.removed.reduce((sum,seg) =>
    sum + Math.ceil(distanceBetween(state.city.sites[seg.from],state.city.sites[seg.to])*8),0) : 0;
  quote.cost = quote.base+quote.extra+quote.demolition;
  return quote;
}

export function keepOrRemoveTracks(state,quote,remove) {
  const removed = new Set(quote.removed.map(seg => keyOf(seg.from,seg.to)));
  const used = new Set(state.lines.flatMap(line => line.track).map(seg => keyOf(seg.from,seg.to)));
  const unused = (state.spareTracks ?? []).filter(seg => !used.has(keyOf(seg.from,seg.to)) &&
    (!remove || !removed.has(keyOf(seg.from,seg.to))));
  const spare = new Map(unused.map(seg => [keyOf(seg.from,seg.to),seg]));
  if (!remove) for (const seg of quote.removed) spare.set(keyOf(seg.from,seg.to),seg);
  state.spareTracks = [...spare.values()];
}
