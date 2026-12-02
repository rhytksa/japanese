import { quoteTrack, distanceBetween } from './city.mjs?v=60';

const keyOf = (from,to,mode) => Math.min(from,to)+':'+Math.max(from,to)+':'+(mode??'surface');
const trackKey=seg=>keyOf(seg.from,seg.to,seg.mode);

export function trackWork(state,path,mode,original,remove = false,extension = false) {
  const existingModes=new Set((original?.track??[]).map(s=>s.mode??'surface'));
  const defaultMode=existingModes.size===1?[...existingModes][0]:'surface';
  const registry = new Map((state.spareTracks ?? []).map(seg => [trackKey(seg),seg]));
  for (const line of state.lines) for (const seg of line.track) registry.set(trackKey(seg),seg);
  const quote = { segments:[], cost:original ? 0 : 105, base:original ? 0 : 105, extra:0,
    bridges:0, tunnels:0, waterTunnels:0, risk:0, reused:0, removed:[] };
  for (const [index,from] of path.slice(0,-1).entries()) {
    const to = path[index+1];
    const retained=extension?original?.track.find(s=>Math.min(s.from,s.to)===Math.min(from,to)&&Math.max(s.from,s.to)===Math.max(from,to)):null;
    const old = retained ?? (mode==='preserve' ? original?.track.find(s=>Math.min(s.from,s.to)===Math.min(from,to)&&Math.max(s.from,s.to)===Math.max(from,to)) ?? registry.get(keyOf(from,to,defaultMode)) : registry.get(keyOf(from,to,mode)));
    if (old) {
      quote.segments.push({ ...old, from,to });
      quote.reused++;
      continue;
    }
    const addition = quoteTrack(state,[from,to],mode==='preserve'?defaultMode:mode,false);
    quote.segments.push(addition.segments[0]);
    quote.base += addition.base-55;
    for (const field of ['extra','bridges','tunnels','waterTunnels']) quote[field] += addition[field];
    quote.risk = Math.max(quote.risk,addition.risk);
  }
  const used = new Set(quote.segments.map(seg => trackKey(seg)));
  for (const line of state.lines.filter(line => line !== original)) {
    for (const seg of line.track) used.add(trackKey(seg));
  }
  quote.removed = (original?.track ?? []).filter(seg => !used.has(trackKey(seg)));
  quote.demolition = 0;
  quote.cost = quote.base+quote.extra+quote.demolition;
  return quote;
}

export function keepOrRemoveTracks(state,quote,remove) {
  const removed = new Set(quote.removed.map(seg => trackKey(seg)));
  const used = new Set(state.lines.flatMap(line => line.track).map(seg => trackKey(seg)));
  const unused = (state.spareTracks ?? []).filter(seg => !used.has(trackKey(seg)) &&
    (!remove || !removed.has(trackKey(seg))));
  const spare = new Map(unused.map(seg => [trackKey(seg),seg]));
  if (!remove) for (const seg of quote.removed) spare.set(trackKey(seg),seg);
  state.spareTracks = [...spare.values()];
}
