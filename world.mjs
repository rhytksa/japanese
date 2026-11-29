export const worldBounds = { left:0,right:300,top:-100,bottom:200 };
export const worldCenters = { west:[50,50],core:[150,50],east:[250,50],north:[150,-50],south:[150,150] };

export function riverRegion(x) {
  return x < 100 ? 'west' : x < 200 ? 'core' : 'east';
}
export function worldRegion(x,y) {
  if (x >= 100 && x < 200) {
    if (y < 0) return 'north';
    if (y >= 100) return 'south';
  }
  return riverRegion(x);
}
export function regionBounds(region) {
  const [x,y] = worldCenters[region];
  return { left:x-50,top:y-50,width:100,height:100 };
}

export function cityBounds(city) {
  const bounds = { ...worldBounds };
  for (const {x,y,frontier} of city.sites) {
    if (!frontier) continue;
    bounds.left = Math.min(bounds.left,x-25);
    bounds.right = Math.max(bounds.right,x+25);
    bounds.top = Math.min(bounds.top,y-25);
    bounds.bottom = Math.max(bounds.bottom,y+25);
  }
  return bounds;
}
